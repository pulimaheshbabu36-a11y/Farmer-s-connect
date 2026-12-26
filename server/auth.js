import crypto from 'node:crypto';

const SECRET = process.env.FC_AUTH_SECRET || 'farmers-connect-secret-key-2026-v1';
const ADMIN_SECRET = process.env.FC_ADMIN_SECRET || 'farmers-connect-admin-secret-9x7k-2026';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, originalHash] = String(storedHash || '').split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

const BLOCKED_FAKE_PHONES = new Set([
  '9876543210',
  '0123456789',
  '1234567890',
  '6789012345',
  '9999999999',
  '8888888888',
  '7777777777',
  '6666666666',
  '9898989898',
  '9090909090',
  '8080808080',
  '7070707070',
  '6060606060',
  '9988776655',
  '9123456789',
]);

function isFakeIndianMobilePattern(tenDigits) {
  if (!/^[6-9]\d{9}$/.test(tenDigits)) return true;
  if (BLOCKED_FAKE_PHONES.has(tenDigits)) return true;
  if (/^(\d)\1{9}$/.test(tenDigits)) return true;
  if (/^(\d{2})\1{4}$/.test(tenDigits)) return true;
  if (/^(\d{5})\1$/.test(tenDigits)) return true;
  return false;
}

export function normalizePhoneNumber(rawPhone, { strict = false } = {}) {
  const stripped = String(rawPhone || '').replace(/[\s\-().]/g, '').trim();
  if (!stripped || stripped.toLowerCase().startsWith('email:')) {
    return { valid: false, error: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  let match;
  let dbPhone = '';
  if ((match = stripped.match(/^\+91(\d{10})$/))) dbPhone = match[1];
  else if ((match = stripped.match(/^91(\d{10})$/))) dbPhone = match[1];
  else if ((match = stripped.match(/^0(\d{10})$/))) dbPhone = match[1];
  else if ((match = stripped.match(/^(\d{10})$/))) dbPhone = match[1];

  if (dbPhone) {
    if (strict && isFakeIndianMobilePattern(dbPhone)) {
      return {
        valid: false,
        error: 'Please enter a real 10-digit Indian mobile number starting with 6, 7, 8, or 9 (fake/test numbers are blocked).',
      };
    }
    if (!strict && !/^[6-9]\d{9}$/.test(dbPhone)) {
      return { valid: false, error: 'Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.' };
    }
    return { valid: true, dbPhone };
  }

  if (!strict && (match = stripped.match(/^\+(\d{8,15})$/))) {
    return { valid: true, dbPhone: `+${match[1]}` };
  }

  return {
    valid: false,
    error: 'Please enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).',
  };
}

export function signChallengeToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(`challenge:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyChallengeToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SECRET).update(`challenge:${encoded}`).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function hashChallengeAnswer(nonce, answer) {
  return crypto.createHmac('sha256', SECRET).update(`${nonce}:${String(answer || '').trim()}`).digest('hex');
}

export function hashOtpCode(channel, target, purpose, code) {
  return crypto
    .createHmac('sha256', SECRET)
    .update(`otp:${channel}:${target}:${purpose}:${String(code || '').trim()}`)
    .digest('hex');
}

export function signOtpVerifiedToken(payload, expiresInMs = 15 * 60 * 1000) {
  const data = { ...payload, exp: Date.now() + expiresInMs };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(`otp-token:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOtpVerifiedToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SECRET).update(`otp-token:${encoded}`).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function signToken(payload, isAdmin = false, expiresInDays = 7) {
  const days = Number.isFinite(Number(expiresInDays)) && Number(expiresInDays) > 0 ? Number(expiresInDays) : 7;
  const data = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * days,
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', isAdmin ? ADMIN_SECRET : SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token, isAdmin = false) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', isAdmin ? ADMIN_SECRET : SECRET)
    .update(encoded)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function extractBearer(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

async function getGoogleFirebaseCerts() {
  if (cachedCerts && Date.now() < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = await res.json();
  cachedCertsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

/**
 * Verifies a Firebase Auth ID token (RS256 JWT) against Google's public x509 certificates.
 */
export async function verifyFirebaseIdToken(idToken, expectedProjectId = '') {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    throw new Error('Invalid Firebase token encoding.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token header.');
  }

  const certs = await getGoogleFirebaseCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown Firebase signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureOk = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureOk) {
    throw new Error('Invalid Firebase token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase token expired. Please sign in again.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Firebase token issued-at time is invalid.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Firebase token missing subject (uid).');
  }
  if (expectedProjectId && payload.aud !== expectedProjectId) {
    throw new Error('Firebase token project mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${payload.aud}`) {
    throw new Error('Invalid Firebase token issuer.');
  }

  return {
    uid: payload.sub,
    email: payload.email || null,
    name: payload.name || null,
    phone: payload.phone_number || null,
    emailVerified: Boolean(payload.email_verified),
    projectId: payload.aud,
  };
}
