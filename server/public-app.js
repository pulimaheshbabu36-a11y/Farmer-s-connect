import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { dbAll, dbGet, dbInsert, dbRun, isPostgresMode, logActivity } from './db.js';
import {
  hashPassword,
  verifyPassword,
  normalizePhoneNumber,
  signChallengeToken,
  verifyChallengeToken,
  hashChallengeAnswer,
  hashOtpCode,
  signOtpVerifiedToken,
  verifyOtpVerifiedToken,
  signToken,
  verifyToken,
  extractBearer,
  verifyFirebaseIdToken,
} from './auth.js';
import {
  getVerificationStatusAsync,
  maskContactTarget,
  sendMobileOtp,
  sendEmailOtp,
} from './otp-service.js';
import { createAdminRouter } from './admin-routes.js';
import { sendAdminQueryEmail } from './mailer.js';
import { generateGuideResponse } from './ai-guide.js';
import { saveImageFromDataUrl, serveStoredPhoto } from './image-store.js';
import { mountMarketplaceRoutes } from './marketplace-routes.js';
import { createLocationRouter } from './location-routes.js';
import {
  bumpAppUpdatedAt,
  createNotification,
  getUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from './notifications.js';

const currentDir = import.meta?.url ? path.dirname(fileURLToPath(import.meta.url)) : path.join(process.cwd(), 'server');
const rootDir = path.resolve(currentDir, '..');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function parseJsonArray(val) {
  try {
    const parsed = JSON.parse(val || '[]');
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function formatProductRow(r) {
  if (!r) return r;
  const rawPhotos = parseJsonArray(r.product_photos_json !== undefined ? r.product_photos_json : r.photos_json);
  const productPhotos = rawPhotos.length > 0 ? rawPhotos : r.image_url ? [r.image_url] : [];
  const primaryImage = r.image_url || productPhotos[0] || null;
  const formatted = {
    ...r,
    image_url: primaryImage,
    product_photos: productPhotos,
    video_url: r.video_url || null,
  };
  if (r.shop_photos_json !== undefined) {
    formatted.photos = parseJsonArray(r.shop_photos_json);
  }
  return formatted;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null;
  }
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function requireUser(roles = []) {
  return wrap(async (req, res, next) => {
    const token = extractBearer(req);
    const decoded = verifyToken(token, false);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    const user = await dbGet(
      `SELECT id, role, name, phone, email, location_name, latitude, longitude, phone_verified, email_verified, admin_verified, status, created_at FROM users WHERE id = ?`,
      [decoded.userId]
    );
    if (!user) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    if (user.status === 'pending') {
      return res.status(403).json({
        error: 'Your account is waiting for Admin approval. You can access your portal once approved.',
      });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    }
    if (roles.length > 0 && !roles.includes(user.role)) {
      return res.status(403).json({ error: 'Access denied for your account role.' });
    }
    req.user = toSafeUser(user);
    next();
  });
}

const CHALLENGE_EXPIRY_MS = 5 * 60 * 1000;
const CHALLENGE_MIN_FILL_MS = 700;
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const AUTH_MAX_FAILURES = 5;
const AUTH_LOCKOUT_MS = 5 * 60 * 1000;
const FAKE_NAMES = new Set(['test', 'testing', 'asdf', 'qwerty', 'admin', 'fake', 'user', 'demo', 'null', 'undefined', 'abcd', 'aaaa', 'xxxx']);

function toSafeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    email: user.email,
    location_name: user.location_name,
    latitude: user.latitude,
    longitude: user.longitude,
    phone_verified: Boolean(user.phone_verified),
    email_verified: Boolean(user.email_verified),
    admin_verified: Boolean(user.admin_verified),
    status: user.status,
    created_at: user.created_at,
  };
}

function getPendingApprovalMessage(role) {
  const roleDisplay = role === 'shop_owner' ? 'Shop Owner' : 'Buyer / Merchant';
  return `Your ${roleDisplay} account is pending Admin approval. You can sign in once the administrator approves and verifies your account.`;
}

function normalizeOtpTarget({ channel, target, strictPhone = false }) {
  if (channel === 'phone') {
    const norm = normalizePhoneNumber(target, { strict: strictPhone });
    return { valid: norm.valid, target: norm.dbPhone || '', error: norm.error };
  }
  if (channel === 'email') {
    const cleanEmail = String(target || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { valid: false, target: '', error: 'Please enter a valid email address.' };
    }
    return { valid: true, target: cleanEmail };
  }
  return { valid: false, target: '', error: 'Verification channel must be phone or email.' };
}

async function verifyOtpRowMatches(row, cleanCode) {
  if (!row) {
    const err = new Error('OTP not found or expired. Please tap Send OTP again.');
    err.status = 400;
    throw err;
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    const err = new Error('OTP expired. Please tap Send OTP for a new 6-digit code.');
    err.status = 400;
    throw err;
  }
  if (Number(row.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    const err = new Error('Too many wrong OTP attempts. Please tap Send OTP for a new code.');
    err.status = 429;
    throw err;
  }
  const actualHash = hashOtpCode(row.channel, row.target, row.purpose, cleanCode);
  const expectedHash = String(row.code_hash || '');
  if (
    actualHash.length !== expectedHash.length ||
    !crypto.timingSafeEqual(Buffer.from(actualHash, 'hex'), Buffer.from(expectedHash, 'hex'))
  ) {
    await dbRun(`UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?`, [row.id]);
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - (Number(row.attempts || 0) + 1));
    const err = new Error(
      remaining > 0
        ? `Incorrect 6-digit OTP (${remaining} attempt(s) left).`
        : 'Too many wrong OTP attempts. Please tap Send OTP for a new code.'
    );
    err.status = remaining > 0 ? 400 : 429;
    throw err;
  }
}

async function verifyAndConsumeSubmissionOtp({ channel, target, purpose, otpCode, otpVerificationToken }) {
  const status = await getVerificationStatusAsync();
  const channelConfigured = channel === 'phone' ? status.smsConfigured : status.emailOtpConfigured;
  if (!channelConfigured) {
    return { verified: false, otpRequired: false };
  }

  const nowIso = new Date().toISOString();
  if (otpVerificationToken) {
    const decoded = verifyOtpVerifiedToken(otpVerificationToken);
    if (!decoded || decoded.channel !== channel || decoded.target !== target || decoded.purpose !== purpose) {
      const err = new Error('OTP verification token is invalid or expired. Please request a fresh OTP.');
      err.status = 400;
      throw err;
    }
    const row = await dbGet(
      `SELECT id, expires_at, used_at FROM otp_verifications WHERE id = ? AND channel = ? AND target = ? AND purpose = ?`,
      [decoded.otpId, channel, target, purpose]
    );
    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      const err = new Error('OTP verification already used or expired. Please request a new OTP.');
      err.status = 400;
      throw err;
    }
    await dbRun(`UPDATE otp_verifications SET used_at = ? WHERE id = ?`, [nowIso, row.id]);
    return { verified: true, otpRequired: true };
  }

  const cleanCode = String(otpCode || '').replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    const channelLabel = channel === 'phone' ? 'mobile SMS' : 'email';
    const err = new Error(`Please tap Send OTP and enter the 6-digit ${channelLabel} verification code.`);
    err.status = 400;
    throw err;
  }

  const row = await dbGet(
    `SELECT * FROM otp_verifications WHERE channel = ? AND target = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
    [channel, target, purpose]
  );
  await verifyOtpRowMatches(row, cleanCode);
  await dbRun(`UPDATE otp_verifications SET verified_at = COALESCE(verified_at, ?), used_at = ? WHERE id = ?`, [
    nowIso,
    nowIso,
    row.id,
  ]);
  return { verified: true, otpRequired: true };
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || 'unknown';
}

function validateRealPersonName(name) {
  const clean = String(name || '').trim();
  if (clean.length < 2 || clean.length > 80) {
    return { valid: false, error: 'Please enter your real full name (at least 2 letters).' };
  }
  const letters = clean.match(/\p{L}/gu) || [];
  if (letters.length < 2) {
    return { valid: false, error: 'Full name must contain letters, not just numbers or symbols.' };
  }
  if (FAKE_NAMES.has(clean.toLowerCase())) {
    return { valid: false, error: 'Please enter your real full name (placeholder names are not allowed).' };
  }
  return { valid: true, name: clean };
}

function buildCaptchaSvgDataUrl(code) {
  const palette = ['#065f46', '#92400e', '#1e3a8a', '#166534'];
  const digits = String(code).split('').map((ch, idx) => {
    const x = 22 + idx * 30 + crypto.randomInt(-2, 3);
    const y = 31 + crypto.randomInt(-4, 5);
    const rot = crypto.randomInt(-14, 15);
    const color = palette[(idx + crypto.randomInt(0, 4)) % palette.length];
    return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="ui-monospace,Consolas,monospace" font-size="25" font-weight="800" fill="${color}">${ch}</text>`;
  });
  const lines = [0, 1, 2].map(() => {
    const y1 = crypto.randomInt(8, 38);
    const y2 = crypto.randomInt(8, 38);
    const cy = crypto.randomInt(6, 40);
    return `<path d="M 4 ${y1} Q 72 ${cy} 140 ${y2}" stroke="#10b981" stroke-opacity="0.35" stroke-width="1.6" fill="none" />`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="44" viewBox="0 0 144 44"><rect width="144" height="44" rx="10" fill="#ecfdf5" />${lines.join('')}${digits.join('')}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

async function checkAuthRateLimit(bucketKey) {
  const row = await dbGet(`SELECT failures, locked_until FROM auth_rate_limits WHERE bucket_key = ?`, [bucketKey]);
  if (row?.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    const mins = Math.max(1, Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60000));
    const err = new Error(`Too many failed attempts. Please wait ${mins} minute(s) and try again.`);
    err.status = 429;
    throw err;
  }
}

async function recordAuthFailure(bucketKey) {
  const nowIso = new Date().toISOString();
  const row = await dbGet(`SELECT failures, locked_until FROM auth_rate_limits WHERE bucket_key = ?`, [bucketKey]);
  const currentlyLocked = row?.locked_until && new Date(row.locked_until).getTime() > Date.now();
  const prevFailures = currentlyLocked ? Number(row.failures || 0) : row?.locked_until ? 0 : Number(row?.failures || 0);
  const nextFailures = prevFailures + 1;
  const lockedUntil = nextFailures >= AUTH_MAX_FAILURES ? new Date(Date.now() + AUTH_LOCKOUT_MS).toISOString() : null;
  if (row) {
    await dbRun(`UPDATE auth_rate_limits SET failures = ?, locked_until = ?, updated_at = ? WHERE bucket_key = ?`, [
      nextFailures,
      lockedUntil,
      nowIso,
      bucketKey,
    ]);
  } else {
    await dbRun(`INSERT INTO auth_rate_limits (bucket_key, failures, locked_until, updated_at) VALUES (?, ?, ?, ?)`, [
      bucketKey,
      nextFailures,
      lockedUntil,
      nowIso,
    ]);
  }
}

async function clearAuthFailure(bucketKey) {
  await dbRun(`DELETE FROM auth_rate_limits WHERE bucket_key = ?`, [bucketKey]).catch(() => {});
}

async function verifyHumanChallenge(req, { challengeToken, challengeAnswer, website }) {
  if (website && String(website).trim() !== '') {
    const err = new Error('Automated submission blocked.');
    err.status = 400;
    throw err;
  }
  const ipBucket = `ip:${getClientIp(req)}`;
  await checkAuthRateLimit(ipBucket);

  const payload = verifyChallengeToken(challengeToken);
  if (!payload || !payload.nonce || !payload.answerHash || !payload.exp) {
    await recordAuthFailure(ipBucket);
    const err = new Error('Security verification expired. Please refresh the 4-digit code and try again.');
    err.status = 400;
    throw err;
  }
  if (Number(payload.exp) <= Date.now()) {
    const err = new Error('Security code expired. Please tap New Code and try again.');
    err.status = 400;
    throw err;
  }
  if (Date.now() - Number(payload.iat || 0) < CHALLENGE_MIN_FILL_MS) {
    await recordAuthFailure(ipBucket);
    const err = new Error('Please wait a moment and enter the 4-digit security code.');
    err.status = 400;
    throw err;
  }

  const cleanAnswer = String(challengeAnswer || '').replace(/\s+/g, '').trim();
  if (!/^\d{4}$/.test(cleanAnswer)) {
    const err = new Error('Please enter the 4-digit security code shown above.');
    err.status = 400;
    throw err;
  }

  const actualHash = hashChallengeAnswer(payload.nonce, cleanAnswer);
  const expectedHash = String(payload.answerHash);
  if (
    actualHash.length !== expectedHash.length ||
    !crypto.timingSafeEqual(Buffer.from(actualHash, 'hex'), Buffer.from(expectedHash, 'hex'))
  ) {
    await recordAuthFailure(ipBucket);
    const err = new Error('Incorrect 4-digit security code. Please check the image and try again.');
    err.status = 400;
    throw err;
  }

  const alreadyUsed = await dbGet(`SELECT nonce FROM auth_challenges WHERE nonce = ?`, [payload.nonce]);
  if (alreadyUsed) {
    const err = new Error('Security code was already used. Please tap New Code and try again.');
    err.status = 400;
    throw err;
  }
  const nowIso = new Date().toISOString();
  await dbRun(`INSERT INTO auth_challenges (nonce, expires_at, used_at) VALUES (?, ?, ?)`, [
    payload.nonce,
    new Date(Number(payload.exp)).toISOString(),
    nowIso,
  ]);
  await dbRun(`DELETE FROM auth_challenges WHERE expires_at < ?`, [nowIso]).catch(() => {});
}

export function createPublicApp({ isServerless = false } = {}) {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  if (!isServerless) {
    const imagesDir = path.join(rootDir, 'public', 'images');
    const uploadsDir = path.join(rootDir, 'public', 'uploads');
    if (fs.existsSync(imagesDir)) app.use('/images', express.static(imagesDir));
    if (fs.existsSync(uploadsDir)) app.use('/uploads', express.static(uploadsDir));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: "Farmer's Connect Public Portal",
      database: isPostgresMode() ? 'neon-postgres' : 'sqlite-local',
    });
  });

  app.get(
    '/api/site-status',
    wrap(async (_req, res) => {
      const rows = await dbAll(`SELECT key, value FROM site_settings`);
      const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      res.json({
        maintenance_mode: settings.maintenance_mode === 'true',
        announcement: settings.announcement || '',
        app_updated_at: settings.app_updated_at || '',
      });
    })
  );

  // Notification Center for signed-in Farmers & Shop Owners
  app.get(
    '/api/notifications',
    requireUser(),
    wrap(async (req, res) => {
      const [{ notifications, unreadCount }, settingsRows] = await Promise.all([
        getUserNotifications(req.user),
        dbAll(`SELECT key, value FROM site_settings WHERE key IN ('announcement', 'app_updated_at')`),
      ]);
      const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
      res.json({
        notifications,
        unreadCount,
        appUpdatedAt: settings.app_updated_at || '',
        announcement: settings.announcement || '',
      });
    })
  );

  app.post(
    '/api/notifications/:id/read',
    requireUser(),
    wrap(async (req, res) => {
      await markUserNotificationRead(req.user, req.params.id);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/notifications/read-all',
    requireUser(),
    wrap(async (req, res) => {
      await markAllUserNotificationsRead(req.user);
      res.json({ ok: true });
    })
  );

  // Serve shop/product photos stored in DB (works across Netlify serverless & Neon Postgres)
  app.get('/api/photos/:id', wrap(serveStoredPhoto));

  // All-India State/District/Village & GPS Geocoding APIs
  app.use('/api/locations', createLocationRouter());

  // Private owner-only control API (unlisted in public UI; requires secret code + admin mail/password)
  app.use('/api/private-control', createAdminRouter());

  // Public Firebase Web SDK config (safe client config from env vars)
  app.get('/api/auth/firebase-config', (_req, res) => {
    const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
    const authDomain = process.env.FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || '';
    const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
    const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET || '';
    const messagingSenderId = process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '';
    const appId = process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || '';
    const enabled = Boolean(apiKey && authDomain && projectId && appId);
    res.json({
      enabled,
      config: enabled
        ? { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId }
        : null,
    });
  });

  // Public Verification Capabilities Status (SMS OTP / Email OTP / Firebase / Security Code)
  app.get(
    '/api/auth/verification-status',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await getVerificationStatusAsync());
    })
  );

  // Public Security Verification Challenge (4-digit SVG code)
  app.get('/api/auth/challenge', (_req, res) => {
    const code = String(crypto.randomInt(1000, 10000));
    const nonce = crypto.randomBytes(12).toString('hex');
    const iat = Date.now();
    const exp = iat + CHALLENGE_EXPIRY_MS;
    const challengeToken = signChallengeToken({
      nonce,
      answerHash: hashChallengeAnswer(nonce, code),
      iat,
      exp,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      challengeToken,
      imageDataUrl: buildCaptchaSvgDataUrl(code),
      expiresInSeconds: Math.floor(CHALLENGE_EXPIRY_MS / 1000),
    });
  });

  // Send 6-digit OTP for Mobile Phone or Email (register / login / reset)
  app.post(
    '/api/auth/otp/send',
    wrap(async (req, res) => {
      const { channel, target, purpose, role, name, website } = req.body || {};
      if (website && String(website).trim() !== '') {
        return res.status(400).json({ error: 'Automated submission blocked.' });
      }
      if (!['phone', 'email'].includes(channel)) {
        return res.status(400).json({ error: 'Verification channel must be phone or email.' });
      }
      if (!['register', 'login', 'reset'].includes(purpose)) {
        return res.status(400).json({ error: 'Verification purpose must be register, login, or reset.' });
      }

      const norm = normalizeOtpTarget({ channel, target, strictPhone: purpose === 'register' });
      if (!norm.valid) {
        return res.status(400).json({ error: norm.error });
      }

      const ipBucket = `otp:ip:${getClientIp(req)}`;
      const targetBucket = `otp:${channel}:${norm.target}`;
      try {
        await checkAuthRateLimit(ipBucket);
        await checkAuthRateLimit(targetBucket);
      } catch (err) {
        return res.status(err.status || 429).json({ error: err.message });
      }

      if (purpose === 'register') {
        if (name && String(name).trim()) {
          const nameCheck = validateRealPersonName(name);
          if (!nameCheck.valid) {
            return res.status(400).json({ error: nameCheck.error });
          }
        }
        const conflict =
          channel === 'phone'
            ? await dbGet(`SELECT id FROM users WHERE phone = ?`, [norm.target])
            : await dbGet(`SELECT id FROM users WHERE LOWER(email) = ? OR phone = ?`, [
                norm.target,
                `email:${norm.target}`,
              ]);
        if (conflict) {
          return res.status(409).json({
            error:
              channel === 'phone'
                ? 'An account with this mobile number already exists. Switch to Login instead.'
                : 'An account with this email address already exists. Switch to Login instead.',
          });
        }
      } else {
        const user =
          channel === 'phone'
            ? await dbGet(`SELECT id, role, status FROM users WHERE phone = ?`, [norm.target])
            : await dbGet(`SELECT id, role, status FROM users WHERE LOWER(email) = ?`, [norm.target]);
        if (!user) {
          return res.status(404).json({
            error:
              channel === 'phone'
                ? 'No account found with this mobile number.'
                : 'No account found with this email address.',
          });
        }
        if (role && user.role !== role) {
          const regLabel = user.role === 'shop_owner' ? 'Shop Owner' : user.role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';
          return res.status(403).json({
            error: `This account is registered under the ${regLabel} tab. Please switch tabs.`,
          });
        }
        if (user.status !== 'active') {
          return res.status(403).json({ error: 'This account is currently suspended.' });
        }
      }

      const recent = await dbGet(
        `SELECT created_at FROM otp_verifications WHERE channel = ? AND target = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
        [channel, norm.target, purpose]
      );
      if (recent?.created_at) {
        const elapsed = Date.now() - new Date(recent.created_at).getTime();
        if (elapsed < OTP_RESEND_COOLDOWN_MS) {
          const waitSec = Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000));
          return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
        }
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();
      await dbRun(
        `UPDATE otp_verifications SET used_at = ? WHERE channel = ? AND target = ? AND purpose = ? AND used_at IS NULL`,
        [nowIso, channel, norm.target, purpose]
      );
      const otpId = await dbInsert(
        `INSERT INTO otp_verifications (channel, target, purpose, code_hash, attempts, expires_at, created_at)
         VALUES (?, ?, ?, ?, 0, ?, ?) RETURNING id`,
        [channel, norm.target, purpose, hashOtpCode(channel, norm.target, purpose, code), expiresIso, nowIso]
      );

      try {
        const delivery =
          channel === 'phone'
            ? await sendMobileOtp({ phone: norm.target, code, purpose })
            : await sendEmailOtp({ email: norm.target, code, purpose });
        await recordAuthFailure(targetBucket);
        await recordAuthFailure(ipBucket);
        await dbRun(`DELETE FROM otp_verifications WHERE expires_at < ?`, [nowIso]).catch(() => {});
        res.json({
          ok: true,
          channel,
          provider: delivery.provider,
          maskedTarget: maskContactTarget(channel, norm.target),
          expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
          cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
        });
      } catch (err) {
        await dbRun(`DELETE FROM otp_verifications WHERE id = ?`, [otpId]).catch(() => {});
        return res.status(err.status || 502).json({
          error: err.message,
          code: err.code || undefined,
          gatewayError: Boolean(err.gatewayError),
        });
      }
    })
  );

  // Verify 6-digit OTP and issue short-lived verificationToken
  app.post(
    '/api/auth/otp/verify',
    wrap(async (req, res) => {
      const { channel, target, purpose, code } = req.body || {};
      if (!['phone', 'email'].includes(channel) || !['register', 'login', 'reset'].includes(purpose)) {
        return res.status(400).json({ error: 'Invalid verification channel or purpose.' });
      }
      const norm = normalizeOtpTarget({ channel, target, strictPhone: purpose === 'register' });
      if (!norm.valid) {
        return res.status(400).json({ error: norm.error });
      }
      const cleanCode = String(code || '').replace(/\s+/g, '').trim();
      if (!/^\d{6}$/.test(cleanCode)) {
        return res.status(400).json({ error: 'Please enter the 6-digit OTP.' });
      }
      const row = await dbGet(
        `SELECT * FROM otp_verifications WHERE channel = ? AND target = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
        [channel, norm.target, purpose]
      );
      try {
        await verifyOtpRowMatches(row, cleanCode);
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }
      const nowIso = new Date().toISOString();
      await dbRun(`UPDATE otp_verifications SET verified_at = ? WHERE id = ?`, [nowIso, row.id]);
      const verificationToken = signOtpVerifiedToken({
        otpId: row.id,
        channel,
        target: norm.target,
        purpose,
      });
      res.json({
        ok: true,
        verified: true,
        channel,
        maskedTarget: maskContactTarget(channel, norm.target),
        verificationToken,
      });
    })
  );

  // Check maintenance mode for non-status APIs
  app.use(
    '/api',
    wrap(async (req, res, next) => {
      if (
        req.path === '/health' ||
        req.path === '/site-status' ||
        req.path === '/auth/firebase-config' ||
        req.path === '/auth/verification-status' ||
        req.path === '/auth/challenge' ||
        req.path.startsWith('/photos/')
      ) {
        return next();
      }
      const row = await dbGet(`SELECT value FROM site_settings WHERE key = 'maintenance_mode'`);
      if (row?.value === 'true') {
        return res.status(503).json({
          error: "Farmer's Connect is temporarily under maintenance by the administrator. Please check back shortly.",
          maintenance: true,
        });
      }
      next();
    })
  );

  // Auth: Register (farmer, shop_owner, or merchant/buyer)
  app.post(
    '/api/auth/register',
    wrap(async (req, res) => {
      const {
        role,
        name,
        phone,
        email,
        password,
        location_name,
        latitude,
        longitude,
        rememberMe,
        challengeToken,
        challengeAnswer,
        website,
        otpCode,
        otpVerificationToken,
      } = req.body || {};

      try {
        await verifyHumanChallenge(req, { challengeToken, challengeAnswer, website });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      if (!['farmer', 'shop_owner', 'merchant'].includes(role)) {
        return res.status(400).json({ error: 'Role must be farmer, shop_owner, or merchant.' });
      }
      const rawPhone = phone ? String(phone).trim() : '';
      const cleanEmail = email ? String(email).trim().toLowerCase() : '';
      if (!name || !password || (!rawPhone && !cleanEmail)) {
        return res.status(400).json({ error: 'Name, password, and either mobile number or email are required.' });
      }

      const nameCheck = validateRealPersonName(name);
      if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      let finalPhone = '';
      if (rawPhone) {
        const norm = normalizePhoneNumber(rawPhone, { strict: true });
        if (!norm.valid) {
          return res.status(400).json({ error: norm.error });
        }
        finalPhone = norm.dbPhone;
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
          return res.status(400).json({ error: 'Please enter a valid email address.' });
        }
        finalPhone = `email:${cleanEmail}`;
      }

      const existingPhone = await dbGet(`SELECT id FROM users WHERE phone = ?`, [finalPhone]);
      if (existingPhone) {
        return res.status(409).json({ error: 'An account with this mobile number or email already exists.' });
      }
      if (cleanEmail) {
        const existingEmail = await dbGet(`SELECT id FROM users WHERE LOWER(email) = ?`, [cleanEmail]);
        if (existingEmail) {
          return res.status(409).json({ error: 'An account with this email address already exists.' });
        }
      }

      const verStatus = await getVerificationStatusAsync();
      let otpChannel = rawPhone ? 'phone' : 'email';
      let otpTarget = rawPhone ? finalPhone : cleanEmail;
      if (rawPhone && !verStatus.smsConfigured && verStatus.emailOtpConfigured) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
          return res.status(400).json({
            error: 'Please enter your Gmail / email address to receive the 6-digit verification OTP.',
          });
        }
        otpChannel = 'email';
        otpTarget = cleanEmail;
      }
      let otpResult;
      try {
        otpResult = await verifyAndConsumeSubmissionOtp({
          channel: otpChannel,
          target: otpTarget,
          purpose: 'register',
          otpCode,
          otpVerificationToken,
        });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      const phoneVerifiedFlag = otpChannel === 'phone' && otpResult.verified ? 1 : 0;
      const emailVerifiedFlag = otpChannel === 'email' && otpResult.verified ? 1 : 0;
      const requiresAdminApproval = role === 'shop_owner' || role === 'merchant';
      const initialStatus = requiresAdminApproval ? 'pending' : 'active';
      const now = new Date().toISOString();
      const lat = typeof latitude === 'number' ? latitude : (latitude ? Number(latitude) : 16.4307);
      const lng = typeof longitude === 'number' ? longitude : (longitude ? Number(longitude) : 80.5683);

      const userId = await dbInsert(
        `INSERT INTO users (role, name, phone, email, password_hash, location_name, latitude, longitude, phone_verified, email_verified, admin_verified, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?) RETURNING id`,
        [
          role,
          nameCheck.name,
          finalPhone,
          cleanEmail || null,
          hashPassword(String(password)),
          location_name ? String(location_name).trim() : 'Guntur Region',
          Number.isFinite(lat) ? lat : 16.4307,
          Number.isFinite(lng) ? lng : 80.5683,
          phoneVerifiedFlag,
          emailVerifiedFlag,
          initialStatus,
          now,
        ]
      );

      await clearAuthFailure(`ip:${getClientIp(req)}`);
      await clearAuthFailure(`otp:${otpChannel}:${otpTarget}`);

      const userRow = await dbGet(
        `SELECT id, role, name, phone, email, location_name, latitude, longitude, phone_verified, email_verified, admin_verified, status, created_at FROM users WHERE id = ?`,
        [userId]
      );
      const user = toSafeUser(userRow);
      const roleDisplay = role === 'shop_owner' ? 'Shop Owner' : role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';

      if (requiresAdminApproval) {
        await createNotification({
          recipientRole: 'admin',
          recipientUserId: null,
          eventType: 'account_approval',
          title: `Approval Needed: New ${roleDisplay}`,
          message: `${user.name} (${cleanEmail || finalPhone}) registered as ${roleDisplay} and awaits Admin approval & verification.`,
          linkTab: 'users',
          referenceId: user.id,
        });
        await logActivity(role, user.name, 'account_pending_approval', `${roleDisplay} awaiting Admin approval (${cleanEmail || finalPhone})`);
        return res.status(202).json({
          pendingApproval: true,
          message: `${roleDisplay} account submitted! Admin must approve and verify your account before you can sign in.`,
          user,
        });
      }

      const rememberDays = rememberMe === false ? 1 : 30;
      const token = signToken({ userId: user.id, role: user.role }, false, rememberDays);

      await logActivity(role, user.name, 'user_registered', `${roleDisplay} registered (${cleanEmail || finalPhone})`);
      res.status(201).json({
        token,
        user,
        rememberDays,
        expiresAt: Date.now() + rememberDays * 24 * 60 * 60 * 1000,
      });
    })
  );

  // Auth: Login
  app.post(
    '/api/auth/login',
    wrap(async (req, res) => {
      const { phone, email, password, role, rememberMe, challengeToken, challengeAnswer, website, otpCode, otpVerificationToken } =
        req.body || {};

      try {
        await verifyHumanChallenge(req, { challengeToken, challengeAnswer, website });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      const rawPhone = phone ? String(phone).replace(/\s+/g, '') : '';
      const normPhone = rawPhone ? normalizePhoneNumber(rawPhone, { strict: false }) : { valid: false };
      if (rawPhone && !normPhone.valid) {
        return res.status(400).json({ error: normPhone.error });
      }
      const cleanPhone = normPhone.valid ? normPhone.dbPhone : '';
      const cleanEmail = email ? String(email).trim().toLowerCase() : '';
      if ((!cleanPhone && !cleanEmail) || !password) {
        return res.status(400).json({ error: 'Mobile number or email and password are required.' });
      }

      const accountBucket = `acct:${cleanEmail || cleanPhone}`;
      try {
        await checkAuthRateLimit(accountBucket);
      } catch (err) {
        return res.status(err.status || 429).json({ error: err.message });
      }

      const user = cleanEmail
        ? await dbGet(`SELECT * FROM users WHERE LOWER(email) = ?`, [cleanEmail])
        : await dbGet(`SELECT * FROM users WHERE phone = ?`, [cleanPhone]);
      if (!user || !verifyPassword(String(password), user.password_hash)) {
        await recordAuthFailure(accountBucket);
        await recordAuthFailure(`ip:${getClientIp(req)}`);
        return res.status(401).json({ error: 'Invalid credentials or password.' });
      }
      if (role && user.role !== role) {
        const regLabel = user.role === 'shop_owner' ? 'Shop Owner' : user.role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';
        return res.status(403).json({
          error: `This account is registered as a ${regLabel}. Please switch to the correct login tab.`,
        });
      }
      if (user.status === 'pending') {
        return res.status(403).json({ error: getPendingApprovalMessage(user.role) });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Your account is currently suspended. Please contact support.' });
      }

      const otpChannel = cleanEmail ? 'email' : 'phone';
      const otpTarget = cleanEmail || cleanPhone;
      let otpResult;
      try {
        otpResult = await verifyAndConsumeSubmissionOtp({
          channel: otpChannel,
          target: otpTarget,
          purpose: 'login',
          otpCode,
          otpVerificationToken,
        });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      if (otpResult.verified) {
        if (otpChannel === 'phone' && !user.phone_verified) {
          await dbRun(`UPDATE users SET phone_verified = 1 WHERE id = ?`, [user.id]);
          user.phone_verified = 1;
        }
        if (otpChannel === 'email' && !user.email_verified) {
          await dbRun(`UPDATE users SET email_verified = 1 WHERE id = ?`, [user.id]);
          user.email_verified = 1;
        }
      }

      await clearAuthFailure(accountBucket);
      await clearAuthFailure(`ip:${getClientIp(req)}`);
      await clearAuthFailure(`otp:${otpChannel}:${otpTarget}`);

      const rememberDays = rememberMe ? 30 : 1;
      const token = signToken({ userId: user.id, role: user.role }, false, rememberDays);
      res.json({
        token,
        user: toSafeUser(user),
        rememberDays,
        expiresAt: Date.now() + rememberDays * 24 * 60 * 60 * 1000,
      });
    })
  );

  // Auth: Reset password for mobile-phone or email accounts (verifies human challenge + OTP or registered name)
  app.post(
    '/api/auth/reset-password',
    wrap(async (req, res) => {
      const { phone, email, role, verifyValue, newPassword, challengeToken, challengeAnswer, website, otpCode, otpVerificationToken } =
        req.body || {};

      try {
        await verifyHumanChallenge(req, { challengeToken, challengeAnswer, website });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      const rawPhone = phone ? String(phone).trim() : '';
      const normPhone = rawPhone ? normalizePhoneNumber(rawPhone, { strict: false }) : { valid: false };
      if (rawPhone && !normPhone.valid) {
        return res.status(400).json({ error: normPhone.error });
      }
      const cleanPhone = normPhone.valid ? normPhone.dbPhone : '';
      const cleanEmail = email ? String(email).trim().toLowerCase() : '';
      if ((!cleanPhone && !cleanEmail) || !newPassword) {
        return res.status(400).json({
          error: 'Registered mobile/email and new password are required.',
        });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      }
      const user = cleanEmail
        ? await dbGet(`SELECT * FROM users WHERE LOWER(email) = ?`, [cleanEmail])
        : await dbGet(`SELECT * FROM users WHERE phone = ?`, [cleanPhone]);
      if (!user) {
        return res.status(404).json({ error: 'No account found with that mobile number or email.' });
      }
      if (role && user.role !== role) {
        const regLabel = user.role === 'shop_owner' ? 'Shop Owner' : user.role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';
        return res.status(403).json({
          error: `This account is registered under the ${regLabel} section.`,
        });
      }
      if (user.status === 'pending') {
        return res.status(403).json({ error: getPendingApprovalMessage(user.role) });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Account is suspended. Please contact support.' });
      }

      const otpChannel = cleanEmail ? 'email' : 'phone';
      const otpTarget = cleanEmail || cleanPhone;
      let otpResult;
      try {
        otpResult = await verifyAndConsumeSubmissionOtp({
          channel: otpChannel,
          target: otpTarget,
          purpose: 'reset',
          otpCode,
          otpVerificationToken,
        });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }

      if (!otpResult.verified) {
        if (!verifyValue || !String(verifyValue).trim()) {
          return res.status(400).json({ error: 'Registered full name is required to verify your account.' });
        }
        const verifyNorm = String(verifyValue).trim().toLowerCase();
        const nameMatch = user.name && user.name.trim().toLowerCase() === verifyNorm;
        const emailMatch = user.email && user.email.trim().toLowerCase() === verifyNorm;
        const phoneMatch = user.phone && user.phone.trim().toLowerCase() === verifyNorm;
        if (!nameMatch && !emailMatch && !phoneMatch) {
          return res.status(403).json({
            error: 'Registered full name or contact info did not match our records.',
          });
        }
      }

      const verifyCol = otpChannel === 'phone' ? 'phone_verified' : 'email_verified';
      if (otpResult.verified) {
        await dbRun(`UPDATE users SET password_hash = ?, ${verifyCol} = 1 WHERE id = ?`, [
          hashPassword(String(newPassword)),
          user.id,
        ]);
      } else {
        await dbRun(`UPDATE users SET password_hash = ? WHERE id = ?`, [
          hashPassword(String(newPassword)),
          user.id,
        ]);
      }
      await clearAuthFailure(`otp:${otpChannel}:${otpTarget}`);
      await logActivity(user.role, user.name, 'password_reset', `Password changed for ${user.email || user.phone}`);
      res.json({ ok: true, message: 'Password updated successfully! You can now sign in with your new password.' });
    })
  );

  // Auth: Firebase Authentication (Google Sign-In / Email & Password -> exchange verified ID token)
  app.post(
    '/api/auth/firebase',
    wrap(async (req, res) => {
      const { idToken, role, name, phone, location_name, latitude, longitude, rememberMe } = req.body || {};
      const expectedProjectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
      let decoded;
      try {
        decoded = await verifyFirebaseIdToken(idToken, expectedProjectId);
      } catch (err) {
        return res.status(401).json({ error: err.message || 'Invalid Firebase authentication token.' });
      }

      let user = await dbGet(`SELECT * FROM users WHERE firebase_uid = ?`, [decoded.uid]);
      if (!user && decoded.email) {
        user = await dbGet(`SELECT * FROM users WHERE LOWER(email) = LOWER(?)`, [decoded.email]);
        if (user) {
          await dbRun(`UPDATE users SET firebase_uid = ? WHERE id = ?`, [decoded.uid, user.id]);
          user.firebase_uid = decoded.uid;
        }
      }

      if (user) {
        if (role && user.role !== role) {
          const regLabel = user.role === 'shop_owner' ? 'Shop Owner' : user.role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';
          return res.status(403).json({
            error: `This account is already registered as a ${regLabel}. Please switch to the ${regLabel} tab.`,
          });
        }
        if (user.status === 'pending') {
          return res.status(403).json({ error: getPendingApprovalMessage(user.role) });
        }
        if (user.status !== 'active') {
          return res.status(403).json({ error: 'Your account is currently suspended. Please contact support.' });
        }
      } else {
        if (!['farmer', 'shop_owner', 'merchant'].includes(role)) {
          return res.status(400).json({ error: 'Please select Farmer, Shop Owner, or Buyer / Merchant before continuing.' });
        }
        const now = new Date().toISOString();
        const cleanPhoneInput = phone ? String(phone).replace(/\s+/g, '') : '';
        const cleanPhone =
          cleanPhoneInput.length >= 8
            ? cleanPhoneInput
            : decoded.phone || `fb-${decoded.uid.slice(0, 12)}`;

        const phoneConflict = await dbGet(`SELECT id FROM users WHERE phone = ?`, [cleanPhone]);
        if (phoneConflict) {
          return res.status(409).json({
            error: 'This phone number is already linked to another account. Please sign in or use a different mobile number.',
          });
        }

        const displayName =
          (name && String(name).trim()) ||
          decoded.name ||
          (decoded.email ? decoded.email.split('@')[0] : 'Farmer User');
        const lat = typeof latitude === 'number' ? latitude : latitude ? Number(latitude) : 16.4307;
        const lng = typeof longitude === 'number' ? longitude : longitude ? Number(longitude) : 80.5683;
        const requiresAdminApproval = role === 'shop_owner' || role === 'merchant';

        const userId = await dbInsert(
          `INSERT INTO users (role, name, phone, email, firebase_uid, password_hash, location_name, latitude, longitude, email_verified, admin_verified, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?) RETURNING id`,
          [
            role,
            displayName,
            cleanPhone,
            decoded.email || null,
            decoded.uid,
            hashPassword(crypto.randomBytes(24).toString('hex')),
            location_name ? String(location_name).trim() : 'Guntur Region',
            Number.isFinite(lat) ? lat : 16.4307,
            Number.isFinite(lng) ? lng : 80.5683,
            decoded.email_verified ? 1 : 0,
            requiresAdminApproval ? 'pending' : 'active',
            now,
          ]
        );
        user = await dbGet(`SELECT * FROM users WHERE id = ?`, [userId]);
        const fbRoleLabel = role === 'shop_owner' ? 'Shop Owner' : role === 'merchant' ? 'Buyer / Merchant' : 'Farmer';
        if (requiresAdminApproval) {
          await createNotification({
            recipientRole: 'admin',
            recipientUserId: null,
            eventType: 'account_approval',
            title: `Approval Needed: New ${fbRoleLabel}`,
            message: `${user.name} (${decoded.email || cleanPhone}) signed up as ${fbRoleLabel} and awaits Admin approval.`,
            linkTab: 'users',
            referenceId: user.id,
          });
          await logActivity(role, user.name, 'account_pending_approval', `${fbRoleLabel} awaiting Admin approval (${decoded.email || decoded.uid})`);
          return res.status(202).json({
            pendingApproval: true,
            message: `${fbRoleLabel} account submitted! Admin must approve and verify your account before you can sign in.`,
            user: toSafeUser(user),
          });
        }
        await logActivity(
          role,
          user.name,
          'user_registered_firebase',
          `${fbRoleLabel} signed up via Firebase (${decoded.email || decoded.uid})`
        );
      }

      const rememberDays = rememberMe === false ? 1 : 30;
      const token = signToken({ userId: user.id, role: user.role }, false, rememberDays);
      res.json({
        token,
        user: toSafeUser(user),
        rememberDays,
        expiresAt: Date.now() + rememberDays * 24 * 60 * 60 * 1000,
      });
    })
  );

  app.get('/api/auth/me', requireUser(), (req, res) => {
    res.json({ user: req.user });
  });

  // Signed-in users: Send Email OTP to verify / attach an email address for free (Gmail SMTP / Brevo / Resend)
  app.post(
    '/api/auth/email-otp/send',
    requireUser(),
    wrap(async (req, res) => {
      const cleanEmail = String(req.body?.email || req.user.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const conflict = await dbGet(`SELECT id FROM users WHERE LOWER(email) = ? AND id != ?`, [cleanEmail, req.user.id]);
      if (conflict) {
        return res.status(409).json({ error: 'This email address is already linked to another account.' });
      }
      const targetBucket = `otp:email:${cleanEmail}`;
      try {
        await checkAuthRateLimit(targetBucket);
      } catch (err) {
        return res.status(err.status || 429).json({ error: err.message });
      }
      const recent = await dbGet(
        `SELECT created_at FROM otp_verifications WHERE channel = 'email' AND target = ? AND purpose = 'register' AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
        [cleanEmail]
      );
      if (recent?.created_at) {
        const elapsed = Date.now() - new Date(recent.created_at).getTime();
        if (elapsed < OTP_RESEND_COOLDOWN_MS) {
          const waitSec = Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000));
          return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
        }
      }
      const code = String(crypto.randomInt(100000, 1000000));
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();
      await dbRun(
        `UPDATE otp_verifications SET used_at = ? WHERE channel = 'email' AND target = ? AND purpose = 'register' AND used_at IS NULL`,
        [nowIso, cleanEmail]
      );
      const otpId = await dbInsert(
        `INSERT INTO otp_verifications (channel, target, purpose, code_hash, attempts, expires_at, created_at)
         VALUES ('email', ?, 'register', ?, 0, ?, ?) RETURNING id`,
        [cleanEmail, hashOtpCode('email', cleanEmail, 'register', code), expiresIso, nowIso]
      );
      try {
        const delivery = await sendEmailOtp({ email: cleanEmail, code, purpose: 'register' });
        await recordAuthFailure(targetBucket);
        res.json({
          ok: true,
          provider: delivery.provider,
          maskedTarget: maskContactTarget('email', cleanEmail),
          cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
        });
      } catch (err) {
        await dbRun(`DELETE FROM otp_verifications WHERE id = ?`, [otpId]).catch(() => {});
        return res.status(err.status || 502).json({ error: err.message });
      }
    })
  );

  // Signed-in users: Verify 6-digit Email OTP and mark email_verified = 1
  app.post(
    '/api/auth/email-otp/verify',
    requireUser(),
    wrap(async (req, res) => {
      const cleanEmail = String(req.body?.email || req.user.email || '').trim().toLowerCase();
      const cleanCode = String(req.body?.code || '').replace(/\s+/g, '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || !/^\d{6}$/.test(cleanCode)) {
        return res.status(400).json({ error: 'Valid email address and 6-digit OTP are required.' });
      }
      const conflict = await dbGet(`SELECT id FROM users WHERE LOWER(email) = ? AND id != ?`, [cleanEmail, req.user.id]);
      if (conflict) {
        return res.status(409).json({ error: 'This email address is already linked to another account.' });
      }
      const row = await dbGet(
        `SELECT * FROM otp_verifications WHERE channel = 'email' AND target = ? AND purpose = 'register' AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
        [cleanEmail]
      );
      try {
        await verifyOtpRowMatches(row, cleanCode);
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }
      const nowIso = new Date().toISOString();
      await dbRun(`UPDATE otp_verifications SET verified_at = ?, used_at = ? WHERE id = ?`, [nowIso, nowIso, row.id]);
      await dbRun(`UPDATE users SET email = ?, email_verified = 1 WHERE id = ?`, [cleanEmail, req.user.id]);
      await clearAuthFailure(`otp:email:${cleanEmail}`);
      const updatedUser = await dbGet(
        `SELECT id, role, name, phone, email, location_name, latitude, longitude, phone_verified, email_verified, admin_verified, status, created_at FROM users WHERE id = ?`,
        [req.user.id]
      );
      res.json({ ok: true, user: toSafeUser(updatedUser) });
    })
  );

  // Self-service account deletion (required by Google Play Store policy)
  app.delete(
    '/api/auth/account',
    requireUser(),
    wrap(async (req, res) => {
      const userId = req.user.id;
      const userName = req.user.name;
      const userRole = req.user.role;
      await dbRun(`DELETE FROM users WHERE id = ?`, [userId]);
      await logActivity(userRole, userName, 'account_deleted', `User deleted their own account (#${userId})`);
      res.json({ deleted: true });
    })
  );

  app.put(
    '/api/auth/profile',
    requireUser(),
    wrap(async (req, res) => {
      const { name, email, location_name, latitude, longitude } = req.body || {};
      const lat = latitude !== undefined && latitude !== null ? Number(latitude) : req.user.latitude;
      const lng = longitude !== undefined && longitude !== null ? Number(longitude) : req.user.longitude;
      await dbRun(
        `UPDATE users SET name = ?, email = ?, location_name = ?, latitude = ?, longitude = ? WHERE id = ?`,
        [
          name ? String(name).trim() : req.user.name,
          email !== undefined ? String(email || '').trim() : req.user.email,
          location_name !== undefined ? String(location_name || '').trim() : req.user.location_name,
          Number.isFinite(lat) ? lat : req.user.latitude,
          Number.isFinite(lng) ? lng : req.user.longitude,
          req.user.id,
        ]
      );
      const updated = await dbGet(
        `SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE id = ?`,
        [req.user.id]
      );
      res.json({ user: updated });
    })
  );

  // Image upload for Shop & Product Photos (saved in DB so it works on serverless Neon + local SQLite)
  app.post(
    '/api/upload',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      try {
        const result = await saveImageFromDataUrl(req.body || {});
        res.json(result);
      } catch (err) {
        res.status(err.status || 400).json({ error: err.message });
      }
    })
  );

  // Barcode Lookup
  app.get(
    '/api/barcode/:code',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const code = String(req.params.code || '').trim();
      const catalogItem = await dbGet(`SELECT * FROM barcode_catalog WHERE barcode = ?`, [code]);
      if (catalogItem) {
        return res.json({ found: true, source: 'catalog', product: catalogItem });
      }
      const existingProduct = await dbGet(
        `SELECT barcode, name, brand, category, net_weight, price AS mrp, description, dosage, image_url
         FROM products WHERE barcode = ? ORDER BY id DESC LIMIT 1`,
        [code]
      );
      if (existingProduct) {
        return res.json({ found: true, source: 'existing', product: existingProduct });
      }
      res.json({ found: false, barcode: code });
    })
  );

  app.get(
    '/api/barcode-catalog',
    requireUser(['shop_owner']),
    wrap(async (_req, res) => {
      const items = await dbAll(`SELECT * FROM barcode_catalog ORDER BY category, name`);
      res.json({ items });
    })
  );

  // Shop Owner: Get my shop, products, inquiries
  app.get(
    '/api/shop/my',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) {
        return res.json({ shop: null, products: [], inquiries: [] });
      }
      const [products, inquiries] = await Promise.all([
        dbAll(`SELECT * FROM products WHERE shop_id = ? ORDER BY updated_at DESC, id DESC`, [shop.id]),
        dbAll(
          `SELECT i.*, u.name AS farmer_name, u.phone AS farmer_phone, u.location_name AS farmer_location,
                  p.name AS product_name, p.net_weight AS product_net_weight
           FROM inquiries i
           JOIN users u ON u.id = i.farmer_id
           LEFT JOIN products p ON p.id = i.product_id
           WHERE i.shop_id = ?
           ORDER BY i.created_at DESC`,
          [shop.id]
        ),
      ]);

      res.json({
        shop: { ...shop, photos: JSON.parse(shop.photos_json || '[]') },
        products: products.map(formatProductRow),
        inquiries,
      });
    })
  );

  // Shop Owner: Create or update shop profile
  app.put(
    '/api/shop/my',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const {
        shop_name,
        contact_number,
        whatsapp_number,
        address,
        city,
        district,
        pincode,
        latitude,
        longitude,
        delivery_available,
        delivery_notes,
        photos,
      } = req.body || {};

      if (!shop_name || !contact_number || !address || !city) {
        return res.status(400).json({ error: 'Shop name, contact number, address, and city are required.' });
      }

      const lat = Number(latitude);
      const lng = Number(longitude);
      const safeLat = Number.isFinite(lat) ? lat : 16.4307;
      const safeLng = Number.isFinite(lng) ? lng : 80.5683;
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${safeLat},${safeLng}`;
      const photosJson = JSON.stringify(Array.isArray(photos) ? photos : []);
      const now = new Date().toISOString();

      const existing = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (existing) {
        await dbRun(
          `UPDATE shops
           SET shop_name = ?, contact_number = ?, whatsapp_number = ?, address = ?, city = ?, district = ?, pincode = ?,
               latitude = ?, longitude = ?, google_maps_url = ?, delivery_available = ?, delivery_notes = ?, photos_json = ?, updated_at = ?
           WHERE id = ?`,
          [
            String(shop_name).trim(),
            String(contact_number).trim(),
            whatsapp_number ? String(whatsapp_number).trim() : String(contact_number).trim(),
            String(address).trim(),
            String(city).trim(),
            district ? String(district).trim() : '',
            pincode ? String(pincode).trim() : '',
            safeLat,
            safeLng,
            mapsUrl,
            delivery_available ? 1 : 0,
            delivery_notes ? String(delivery_notes).trim() : '',
            photosJson,
            now,
            existing.id,
          ]
        );
        await logActivity('shop_owner', req.user.name, 'shop_updated', `Updated shop profile: ${shop_name}`);
      } else {
        await dbInsert(
          `INSERT INTO shops (owner_id, shop_name, contact_number, whatsapp_number, address, city, district, pincode, latitude, longitude, google_maps_url, delivery_available, delivery_notes, photos_json, status, verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?) RETURNING id`,
          [
            req.user.id,
            String(shop_name).trim(),
            String(contact_number).trim(),
            whatsapp_number ? String(whatsapp_number).trim() : String(contact_number).trim(),
            String(address).trim(),
            String(city).trim(),
            district ? String(district).trim() : '',
            pincode ? String(pincode).trim() : '',
            safeLat,
            safeLng,
            mapsUrl,
            delivery_available ? 1 : 0,
            delivery_notes ? String(delivery_notes).trim() : '',
            photosJson,
            req.user.admin_verified ? 1 : 0,
            now,
            now,
          ]
        );
        await logActivity('shop_owner', req.user.name, 'shop_created', `Registered new shop: ${shop_name} (${city})`);
      }

      const updated = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      res.json({ shop: { ...updated, photos: JSON.parse(updated.photos_json || '[]') } });
    })
  );

  // Shop Owner: Add product
  app.post(
    '/api/shop/products',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) {
        return res.status(400).json({ error: 'Please complete your shop profile before adding products.' });
      }
      const { barcode, name, brand, category, net_weight, price, quantity, description, dosage, image_url, photos, video_url, is_published } = req.body || {};
      if (!name || !brand || !['fertilizers', 'pesticides', 'insecticides'].includes(category) || !net_weight) {
        return res.status(400).json({ error: 'Product name, brand, category, and net weight are required.' });
      }
      const numPrice = Number(price);
      const numQty = Math.max(0, Math.floor(Number(quantity ?? 1)));
      if (!Number.isFinite(numPrice) || numPrice <= 0) {
        return res.status(400).json({ error: 'Please enter a valid price.' });
      }

      const now = new Date().toISOString();
      const cleanBarcode = barcode ? String(barcode).trim() : null;
      const cleanPhotos = Array.isArray(photos)
        ? photos.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 6)
        : [];
      const cleanImageUrl = image_url ? String(image_url).trim() : cleanPhotos[0] || null;
      if (cleanImageUrl && !cleanPhotos.includes(cleanImageUrl)) {
        cleanPhotos.unshift(cleanImageUrl);
      }
      const cleanVideoUrl = video_url ? String(video_url).trim() : null;
      const isAvail = numQty > 0 ? 1 : 0;

      const productId = await dbInsert(
        `INSERT INTO products (shop_id, barcode, name, brand, category, net_weight, price, quantity, description, dosage, image_url, photos_json, video_url, is_available, is_published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        [
          shop.id,
          cleanBarcode,
          String(name).trim(),
          String(brand).trim(),
          category,
          String(net_weight).trim(),
          numPrice,
          numQty,
          description ? String(description).trim() : '',
          dosage ? String(dosage).trim() : '',
          cleanImageUrl,
          JSON.stringify(cleanPhotos.slice(0, 6)),
          cleanVideoUrl,
          isAvail,
          is_published ? 1 : 0,
          now,
          now,
        ]
      );

      if (cleanBarcode) {
        await dbRun(
          `INSERT INTO barcode_catalog (barcode, name, brand, category, net_weight, mrp, description, dosage)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (barcode) DO NOTHING`,
          [
            cleanBarcode,
            String(name).trim(),
            String(brand).trim(),
            category,
            String(net_weight).trim(),
            numPrice,
            description ? String(description).trim() : 'Agricultural product',
            dosage ? String(dosage).trim() : '',
          ]
        );
      }

      const product = await dbGet(`SELECT * FROM products WHERE id = ?`, [productId]);
      await logActivity('shop_owner', req.user.name, 'product_added', `Added ${product.name} (${product.category}) to ${shop.shop_name}`);
      res.status(201).json({ product: formatProductRow(product) });
    })
  );

  // Shop Owner: Update product
  app.put(
    '/api/shop/products/:id',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });

      const existing = await dbGet(`SELECT * FROM products WHERE id = ? AND shop_id = ?`, [Number(req.params.id), shop.id]);
      if (!existing) return res.status(404).json({ error: 'Product not found.' });

      const { name, brand, category, net_weight, price, quantity, description, dosage, image_url, photos, video_url, is_available, is_published } = req.body || {};
      const nextQty = quantity !== undefined ? Math.max(0, Math.floor(Number(quantity))) : existing.quantity;
      const nextAvail = is_available !== undefined ? (is_available ? 1 : 0) : (nextQty > 0 ? 1 : 0);
      const nextPub = is_published !== undefined ? (is_published ? 1 : 0) : existing.is_published;
      const nextCat = category && ['fertilizers', 'pesticides', 'insecticides'].includes(category) ? category : existing.category;
      const nextPrice = price !== undefined && Number(price) > 0 ? Number(price) : existing.price;

      const existingPhotos = parseJsonArray(existing.photos_json);
      let nextPhotos = existingPhotos;
      let nextImage = existing.image_url;
      if (photos !== undefined) {
        nextPhotos = Array.isArray(photos)
          ? photos.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 6)
          : [];
        nextImage = image_url !== undefined ? (image_url ? String(image_url).trim() : nextPhotos[0] || null) : nextPhotos[0] || null;
        if (nextImage && !nextPhotos.includes(nextImage)) {
          nextPhotos = [nextImage, ...nextPhotos].slice(0, 6);
        }
      } else if (image_url !== undefined) {
        nextImage = image_url ? String(image_url).trim() : null;
        if (nextImage) {
          nextPhotos = [nextImage, ...existingPhotos.filter((u) => u !== nextImage && u !== existing.image_url)].slice(0, 6);
        } else {
          nextPhotos = existingPhotos.filter((u) => u !== existing.image_url);
          nextImage = nextPhotos[0] || null;
        }
      }
      const nextVideo = video_url !== undefined ? (video_url ? String(video_url).trim() : null) : existing.video_url;

      await dbRun(
        `UPDATE products
         SET name = ?, brand = ?, category = ?, net_weight = ?, price = ?, quantity = ?, description = ?, dosage = ?, image_url = ?, photos_json = ?, video_url = ?, is_available = ?, is_published = ?, updated_at = ?
         WHERE id = ?`,
        [
          name ? String(name).trim() : existing.name,
          brand ? String(brand).trim() : existing.brand,
          nextCat,
          net_weight ? String(net_weight).trim() : existing.net_weight,
          nextPrice,
          nextQty,
          description !== undefined ? String(description || '').trim() : existing.description,
          dosage !== undefined ? String(dosage || '').trim() : existing.dosage,
          nextImage,
          JSON.stringify(nextPhotos),
          nextVideo,
          nextAvail,
          nextPub,
          new Date().toISOString(),
          existing.id,
        ]
      );

      const updated = await dbGet(`SELECT * FROM products WHERE id = ?`, [existing.id]);
      await bumpAppUpdatedAt();
      res.json({ product: formatProductRow(updated) });
    })
  );

  // Shop Owner: Save & Publish product list
  app.post(
    '/api/shop/products/publish',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) return res.status(400).json({ error: 'Shop profile is required first.' });

      const { productIds } = req.body || {};
      const now = new Date().toISOString();
      if (Array.isArray(productIds) && productIds.length > 0) {
        for (const pid of productIds) {
          await dbRun(`UPDATE products SET is_published = 1, updated_at = ? WHERE id = ? AND shop_id = ?`, [
            now,
            Number(pid),
            shop.id,
          ]);
        }
      } else {
        await dbRun(`UPDATE products SET is_published = 1, updated_at = ? WHERE shop_id = ?`, [now, shop.id]);
      }

      const products = await dbAll(`SELECT * FROM products WHERE shop_id = ? ORDER BY updated_at DESC`, [shop.id]);
      const pubCount = products.filter((p) => p.is_published).length;
      await bumpAppUpdatedAt();
      await createNotification({
        recipientRole: 'farmer',
        recipientUserId: null,
        eventType: 'stock_update',
        title: `Stock Updated: ${shop.shop_name}`,
        message: `${shop.shop_name} (${shop.city}) published ${pubCount} live product(s). Check nearby availability!`,
        linkTab: 'shops',
        referenceId: shop.id,
      });
      await logActivity(
        'shop_owner',
        req.user.name,
        'products_published',
        `Published ${pubCount} products for ${shop.shop_name}`
      );
      res.json({ products, message: 'Product list saved and published to farmers!' });
    })
  );

  app.delete(
    '/api/shop/products/:id',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });
      const info = await dbRun(`DELETE FROM products WHERE id = ? AND shop_id = ?`, [Number(req.params.id), shop.id]);
      if (info.changes === 0) return res.status(404).json({ error: 'Product not found.' });
      res.json({ deleted: true });
    })
  );

  app.put(
    '/api/shop/inquiries/:id',
    requireUser(['shop_owner']),
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE owner_id = ?`, [req.user.id]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });
      const existing = await dbGet(
        `SELECT i.*, p.name AS product_name
         FROM inquiries i
         LEFT JOIN products p ON p.id = i.product_id
         WHERE i.id = ? AND i.shop_id = ?`,
        [Number(req.params.id), shop.id]
      );
      if (!existing) return res.status(404).json({ error: 'Order or inquiry not found.' });

      const allowedStatuses = ['new', 'accepted', 'ready', 'delivered', 'unavailable', 'responded'];
      const status = allowedStatuses.includes(req.body?.status) ? req.body.status : 'responded';
      const ownerReply =
        req.body?.owner_reply !== undefined ? String(req.body.owner_reply || '').trim() : existing.owner_reply;
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE inquiries
         SET status = ?, owner_reply = ?, responded_at = ?, updated_at = ?
         WHERE id = ? AND shop_id = ?`,
        [status, ownerReply || null, now, now, existing.id, shop.id]
      );

      const statusLabels = {
        accepted: 'Order Accepted',
        ready: 'Ready for Pickup / Delivery',
        delivered: 'Order Delivered',
        unavailable: 'Currently Unavailable',
        responded: 'Shop Owner Replied',
      };
      const label = statusLabels[status] || 'Shop Response';
      const itemLabel = existing.product_name ? ` for ${existing.product_name}` : '';
      const alertMsg = ownerReply
        ? `${shop.shop_name}${itemLabel}: "${ownerReply}"`
        : `${shop.shop_name} marked your request${itemLabel} as ${label}.`;

      await createNotification({
        recipientRole: 'farmer',
        recipientUserId: existing.farmer_id,
        eventType: 'shop_response',
        title: `${label} — ${shop.shop_name}`,
        message: alertMsg,
        linkTab: 'orders',
        referenceId: existing.id,
      });

      await logActivity(
        'shop_owner',
        req.user.name,
        'shop_responded_farmer',
        `Responded to farmer request #${existing.id} (${status})`
      );

      const updated = await dbGet(
        `SELECT i.*, u.name AS farmer_name, u.phone AS farmer_phone, u.location_name AS farmer_location,
                p.name AS product_name, p.net_weight AS product_net_weight
         FROM inquiries i
         JOIN users u ON u.id = i.farmer_id
         LEFT JOIN products p ON p.id = i.product_id
         WHERE i.id = ?`,
        [existing.id]
      );
      res.json({ ok: true, inquiry: updated });
    })
  );

  // Farmer: Categories summary
  app.get(
    '/api/farmer/categories',
    requireUser(['farmer']),
    wrap(async (_req, res) => {
      const rows = await dbAll(`
        SELECT p.category, COUNT(*) AS total_products,
               SUM(CASE WHEN p.is_available = 1 AND p.quantity > 0 THEN 1 ELSE 0 END) AS available_products,
               COUNT(DISTINCT p.shop_id) AS shop_count
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        JOIN users u ON u.id = s.owner_id
        WHERE p.is_published = 1 AND s.status = 'active' AND u.status = 'active'
        GROUP BY p.category
      `);
      res.json({
        categories: rows.map((r) => ({
          ...r,
          total_products: Number(r.total_products || 0),
          available_products: Number(r.available_products || 0),
          shop_count: Number(r.shop_count || 0),
        })),
      });
    })
  );

  // Farmer: Browse products by category / search with shop distance
  app.get(
    '/api/farmer/products',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const category = req.query.category ? String(req.query.category).toLowerCase() : null;
      const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;

      let sql = `
        SELECT p.*, p.photos_json AS product_photos_json,
               s.shop_name, s.contact_number, s.whatsapp_number, s.address, s.city, s.district, s.pincode,
               s.latitude AS shop_lat, s.longitude AS shop_lng, s.google_maps_url, s.delivery_available, s.delivery_notes, s.photos_json AS shop_photos_json, s.verified
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        JOIN users u ON u.id = s.owner_id
        WHERE p.is_published = 1 AND s.status = 'active' AND u.status = 'active'
      `;
      const params = [];
      if (category && ['fertilizers', 'pesticides', 'insecticides'].includes(category)) {
        sql += ` AND p.category = ?`;
        params.push(category);
      }
      const rows = await dbAll(sql, params);

      const enriched = rows
        .filter((r) => {
          if (!search) return true;
          return (
            r.name.toLowerCase().includes(search) ||
            r.brand.toLowerCase().includes(search) ||
            (r.description || '').toLowerCase().includes(search) ||
            r.shop_name.toLowerCase().includes(search) ||
            r.city.toLowerCase().includes(search)
          );
        })
        .map((r) => ({
          ...formatProductRow(r),
          distance_km: haversineKm(lat, lng, Number(r.shop_lat), Number(r.shop_lng)),
        }))
        .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));

      res.json({ products: enriched });
    })
  );

  // Farmer: Single product details
  app.get(
    '/api/farmer/products/:id',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
      const row = await dbGet(
        `SELECT p.*, p.photos_json AS product_photos_json,
                s.shop_name, s.contact_number, s.whatsapp_number, s.address, s.city, s.district, s.pincode,
                s.latitude AS shop_lat, s.longitude AS shop_lng, s.google_maps_url, s.delivery_available, s.delivery_notes, s.photos_json AS shop_photos_json, s.verified
         FROM products p
         JOIN shops s ON s.id = p.shop_id
         JOIN users u ON u.id = s.owner_id
         WHERE p.id = ? AND p.is_published = 1 AND s.status = 'active' AND u.status = 'active'`,
        [Number(req.params.id)]
      );

      if (!row) return res.status(404).json({ error: 'Product not found or currently unavailable.' });
      res.json({
        product: {
          ...formatProductRow(row),
          distance_km: haversineKm(lat, lng, Number(row.shop_lat), Number(row.shop_lng)),
        },
      });
    })
  );

  // Farmer: Find nearby shops
  app.get(
    '/api/farmer/nearby-shops',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
      const category = req.query.category ? String(req.query.category).toLowerCase() : '';
      const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
      const deliveryOnly = req.query.deliveryOnly === 'true';

      const [shops, publishedProducts] = await Promise.all([
        dbAll(`
          SELECT s.*, u.name AS owner_name, u.admin_verified AS owner_admin_verified, u.email_verified AS owner_email_verified, u.phone_verified AS owner_phone_verified
          FROM shops s
          JOIN users u ON u.id = s.owner_id
          WHERE s.status = 'active' AND u.status = 'active'
        `),
        dbAll(`SELECT * FROM products WHERE is_published = 1`),
      ]);

      const byShop = new Map();
      for (const p of publishedProducts) {
        if (!byShop.has(p.shop_id)) byShop.set(p.shop_id, []);
        byShop.get(p.shop_id).push(formatProductRow(p));
      }

      const results = shops
        .filter((s) => !deliveryOnly || s.delivery_available === 1)
        .map((s) => {
          const allProds = byShop.get(s.id) || [];
          const matchingProds = allProds.filter((p) => {
            const catMatch = !category || p.category === category;
            const searchMatch =
              !search ||
              p.name.toLowerCase().includes(search) ||
              p.brand.toLowerCase().includes(search) ||
              s.shop_name.toLowerCase().includes(search) ||
              s.city.toLowerCase().includes(search);
            return catMatch && searchMatch;
          });

          const availableCount = matchingProds.filter((p) => p.is_available === 1 && p.quantity > 0).length;
          return {
            ...s,
            photos: JSON.parse(s.photos_json || '[]'),
            distance_km: haversineKm(lat, lng, Number(s.latitude), Number(s.longitude)),
            matching_products: matchingProds,
            total_published: allProds.length,
            available_count: availableCount,
          };
        })
        .filter((s) => !category || s.matching_products.length > 0)
        .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));

      res.json({ shops: results, searchLocation: { lat, lng } });
    })
  );

  // Farmer: Shop details
  app.get(
    '/api/farmer/shops/:id',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
      const shop = await dbGet(
        `SELECT s.*, u.name AS owner_name, u.admin_verified AS owner_admin_verified, u.email_verified AS owner_email_verified, u.phone_verified AS owner_phone_verified
         FROM shops s
         JOIN users u ON u.id = s.owner_id
         WHERE s.id = ? AND s.status = 'active' AND u.status = 'active'`,
        [Number(req.params.id)]
      );

      if (!shop) return res.status(404).json({ error: 'Shop not found.' });
      const products = await dbAll(
        `SELECT * FROM products WHERE shop_id = ? AND is_published = 1 ORDER BY category, name`,
        [shop.id]
      );
      res.json({
        shop: {
          ...shop,
          photos: JSON.parse(shop.photos_json || '[]'),
          distance_km: haversineKm(lat, lng, Number(shop.latitude), Number(shop.longitude)),
        },
        products: products.map(formatProductRow),
      });
    })
  );

  // Farmer: Place order / delivery request / inquiry / call log
  app.post(
    '/api/farmer/inquiries',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const { shop_id, product_id, contact_type, requested_quantity, message, needs_delivery } = req.body || {};
      if (!shop_id) return res.status(400).json({ error: 'Shop ID is required.' });
      const shop = await dbGet(`SELECT id, owner_id, shop_name FROM shops WHERE id = ?`, [Number(shop_id)]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });

      const cleanType = ['order', 'delivery_check', 'call', 'inquiry', 'query'].includes(contact_type)
        ? contact_type
        : 'inquiry';
      const qty = Math.max(1, Math.floor(Number(requested_quantity || 1)));
      const now = new Date().toISOString();
      const prod = product_id ? await dbGet(`SELECT id, name, net_weight FROM products WHERE id = ?`, [Number(product_id)]) : null;
      const finalMsg = message ? String(message).trim() : 'Requested product & delivery availability';

      const id = await dbInsert(
        `INSERT INTO inquiries (farmer_id, shop_id, product_id, contact_type, requested_quantity, message, needs_delivery, status, updated_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?) RETURNING id`,
        [
          req.user.id,
          shop.id,
          prod ? prod.id : null,
          cleanType,
          qty,
          finalMsg,
          needs_delivery ? 1 : 0,
          now,
          now,
        ]
      );

      const typeLabel =
        cleanType === 'order'
          ? 'New Farmer Order'
          : cleanType === 'query'
          ? 'Farmer Doubt / Question'
          : cleanType === 'delivery_check'
          ? 'Delivery Request'
          : cleanType === 'call'
          ? 'Farmer Call Alert'
          : 'New Farmer Inquiry';
      const itemText = prod ? ` (${qty} × ${prod.name})` : '';
      const deliveryText = needs_delivery ? ' • Delivery needed' : ' • Shop pickup';

      await createNotification({
        recipientRole: 'shop_owner',
        recipientUserId: shop.owner_id,
        eventType: 'farmer_order',
        title: `${typeLabel} from ${req.user.name}`,
        message: `${req.user.name} (${req.user.location_name || 'Farmer'})${itemText}${deliveryText}: "${finalMsg}"`,
        linkTab: 'inquiries',
        referenceId: id,
      });

      await createNotification({
        recipientRole: 'admin',
        recipientUserId: null,
        eventType: 'farmer_order',
        title: `${typeLabel}: ${req.user.name} → ${shop.shop_name}`,
        message: `${req.user.name} sent a ${cleanType}${itemText} to ${shop.shop_name}.`,
        linkTab: 'inquiries',
        referenceId: id,
      });

      await logActivity(
        'farmer',
        req.user.name,
        'farmer_contacted_shop',
        `Farmer sent ${cleanType}${itemText} to ${shop.shop_name}${needs_delivery ? ' (requested delivery)' : ''}`
      );
      const inquiry = await dbGet(
        `SELECT i.*, s.shop_name, s.contact_number, s.whatsapp_number,
                p.name AS product_name, p.net_weight AS product_net_weight, p.price AS product_price
         FROM inquiries i
         JOIN shops s ON s.id = i.shop_id
         LEFT JOIN products p ON p.id = i.product_id
         WHERE i.id = ?`,
        [id]
      );
      res.status(201).json({ id, ok: true, inquiry });
    })
  );

  app.get(
    '/api/farmer/inquiries',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const rows = await dbAll(
        `SELECT i.*, s.shop_name, s.contact_number, s.whatsapp_number,
                p.name AS product_name, p.net_weight AS product_net_weight, p.price AS product_price
         FROM inquiries i
         JOIN shops s ON s.id = i.shop_id
         LEFT JOIN products p ON p.id = i.product_id
         WHERE i.farmer_id = ?
         ORDER BY COALESCE(i.updated_at, i.created_at) DESC, i.id DESC`,
        [req.user.id]
      );
      res.json({ inquiries: rows });
    })
  );

  // User Queries & Feedback -> Saved in DB for Admin clarification + emailed directly to Admin
  app.post(
    '/api/feedback',
    requireUser(),
    wrap(async (req, res) => {
      const { type, rating, subject, message } = req.body || {};
      const cleanType = type === 'feedback' ? 'feedback' : 'query';
      if (!subject || !message) {
        return res.status(400).json({ error: 'Subject and message are required.' });
      }
      const cleanRating =
        cleanType === 'feedback' && rating ? Math.min(5, Math.max(1, Number(rating))) : null;
      const now = new Date().toISOString();

      const emailRes = await sendAdminQueryEmail({
        type: cleanType,
        userName: req.user.name,
        userRole: req.user.role,
        userPhone: req.user.phone,
        userEmail: req.user.email,
        rating: cleanRating,
        subject: String(subject).trim(),
        message: String(message).trim(),
      });

      const id = await dbInsert(
        `INSERT INTO feedback_queries (user_id, user_role, user_name, user_phone, user_email, type, rating, subject, message, status, email_sent, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?) RETURNING id`,
        [
          req.user.id,
          req.user.role,
          req.user.name,
          req.user.phone || null,
          req.user.email || null,
          cleanType,
          cleanRating,
          String(subject).trim(),
          String(message).trim(),
          emailRes.sent ? 1 : 0,
          now,
        ]
      );

      const item = await dbGet(`SELECT * FROM feedback_queries WHERE id = ?`, [id]);
      await createNotification({
        recipientRole: 'admin',
        recipientUserId: null,
        eventType: 'query_submitted',
        title: `New ${cleanType === 'query' ? 'Query / Doubt' : 'Feedback'} from ${req.user.name}`,
        message: `${req.user.role === 'shop_owner' ? 'Shop Owner' : 'Farmer'} (${req.user.name}): "${String(subject).trim()}"`,
        linkTab: 'feedback',
        referenceId: id,
      });
      await logActivity(
        req.user.role,
        req.user.name,
        `submitted_${cleanType}`,
        `Submitted ${cleanType}: "${String(subject).trim()}"`
      );
      res.status(201).json({
        item,
        emailSent: emailRes.sent,
        emailProvider: emailRes.provider,
      });
    })
  );

  app.get(
    '/api/feedback/my',
    requireUser(),
    wrap(async (req, res) => {
      const items = await dbAll(
        `SELECT * FROM feedback_queries WHERE user_id = ? ORDER BY id DESC`,
        [req.user.id]
      );
      res.json({ items });
    })
  );

  // Crop Yield Marketplace (Farmer <-> Buyer/Merchant) & Equipment/Livestock (1st/2nd hand)
  mountMarketplaceRoutes(app, { requireUser, haversineKm });

  // Public AI Guide endpoint (instructs farmers, shop owners & merchants in Indian languages)
  app.post(
    '/api/ai-guide',
    wrap(async (req, res) => {
      const { message = '', language = 'en', role = 'guest', currentView = 'portal', history = [] } = req.body || {};
      const result = await generateGuideResponse({ message, language, role, currentView, history });
      res.json(result);
    })
  );

  // Clean JSON error handler
  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(500).json({ error: err?.message || 'Internal server error.' });
  });

  if (!isServerless) {
    const distDir = path.join(rootDir, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}
