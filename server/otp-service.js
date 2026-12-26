import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { dbGet, dbRun } from './db.js';

const TWILIO_CHECK_TTL_MS = 60 * 1000;
const RUNTIME_CACHE_TTL_MS = 10 * 1000;
let cachedTwilioHealth = { sig: '', ready: false, checkedAt: 0 };
let cachedRuntimeConfig = { data: null, loadedAt: 0 };

export function invalidateOtpConfigCache() {
  cachedRuntimeConfig = { data: null, loadedAt: 0 };
  cachedTwilioHealth = { sig: '', ready: false, checkedAt: 0 };
}

async function getRuntimeOtpOverrides() {
  if (cachedRuntimeConfig.data && Date.now() - cachedRuntimeConfig.loadedAt < RUNTIME_CACHE_TTL_MS) {
    return cachedRuntimeConfig.data;
  }
  try {
    const row = await dbGet(`SELECT value FROM site_settings WHERE key = 'otp_config_json'`);
    const parsed = row?.value ? JSON.parse(row.value) : {};
    const safe = parsed && typeof parsed === 'object' ? parsed : {};
    cachedRuntimeConfig = { data: safe, loadedAt: Date.now() };
    return safe;
  } catch {
    return {};
  }
}

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(10, s.length - 4))}${s.slice(-4)}`;
}

export async function getMaskedOtpSettings() {
  const db = await getRuntimeOtpOverrides();
  const sms = await getSmsProviderConfig(db);
  const email = await getEmailOtpProviderConfig(db);
  return {
    smsDisabled: Boolean(db.smsDisabled),
    emailDisabled: Boolean(db.emailDisabled),
    fast2smsApiKeyMasked: maskSecret(db.fast2smsApiKey || process.env.FAST2SMS_API_KEY),
    fast2smsRoute: db.fast2smsRoute || process.env.FAST2SMS_ROUTE || 'otp',
    msg91AuthKeyMasked: maskSecret(db.msg91AuthKey || process.env.MSG91_AUTH_KEY),
    msg91TemplateId: db.msg91TemplateId || process.env.MSG91_TEMPLATE_ID || '',
    twilioAccountSid: db.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID || '',
    twilioAuthTokenMasked: maskSecret(db.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN),
    twilioFromNumber: db.twilioFromNumber || process.env.TWILIO_FROM_NUMBER || '',
    smtpUser: db.smtpUser || process.env.SMTP_USER || '',
    smtpPassMasked: maskSecret(db.smtpPass || process.env.SMTP_PASS),
    smtpHost: db.smtpHost || process.env.SMTP_HOST || 'smtp.gmail.com',
    smtpPort: Number(db.smtpPort || process.env.SMTP_PORT || 465),
    brevoApiKeyMasked: maskSecret(db.brevoApiKey || process.env.BREVO_API_KEY),
    brevoFromEmail: db.brevoFromEmail || process.env.BREVO_FROM_EMAIL || '',
    resendApiKeyMasked: maskSecret(db.resendApiKey || process.env.RESEND_API_KEY),
    resendFromEmail: db.resendFromEmail || process.env.RESEND_FROM_EMAIL || '',
    activeSmsProvider: sms?.provider || null,
    activeEmailProvider: email?.provider || null,
  };
}

export async function saveOtpSettings(patch = {}) {
  const prev = await getRuntimeOtpOverrides();
  const next = { ...prev };

  const stringFields = [
    'fast2smsApiKey',
    'fast2smsRoute',
    'msg91AuthKey',
    'msg91TemplateId',
    'twilioAccountSid',
    'twilioAuthToken',
    'twilioFromNumber',
    'smtpUser',
    'smtpPass',
    'smtpHost',
    'brevoApiKey',
    'brevoFromEmail',
    'resendApiKey',
    'resendFromEmail',
  ];

  for (const key of stringFields) {
    if (patch[key] !== undefined) {
      const val = String(patch[key] || '').trim();
      // Ignore masked echoes like '••••1234' if unchanged in Admin form
      if (val && !val.includes('•')) {
        next[key] = key === 'smtpPass' ? val.replace(/\s+/g, '') : val;
      } else if (patch[key] === '') {
        delete next[key];
      }
    }
  }
  if (patch.smtpPort !== undefined && patch.smtpPort !== '') {
    const p = Number(patch.smtpPort);
    if (Number.isFinite(p) && p > 0) next.smtpPort = p;
  }
  if (patch.smsDisabled !== undefined) next.smsDisabled = Boolean(patch.smsDisabled);
  if (patch.emailDisabled !== undefined) next.emailDisabled = Boolean(patch.emailDisabled);

  await dbRun(
    `INSERT INTO site_settings (key, value) VALUES ('otp_config_json', ?)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(next)]
  );
  invalidateOtpConfigCache();
  return getVerificationStatusAsync();
}

const PURPOSE_LABELS = {
  register: 'Account Registration',
  login: 'Account Sign In',
  reset: 'Password Reset',
};

export async function getSmsProviderConfig(overridesArg = null) {
  const db = overridesArg || (await getRuntimeOtpOverrides());
  if (db.smsDisabled) return null;

  const fast2smsKey = String(db.fast2smsApiKey || process.env.FAST2SMS_API_KEY || '').trim();
  if (fast2smsKey) {
    return {
      provider: 'fast2sms',
      apiKey: fast2smsKey,
      route: String(db.fast2smsRoute || process.env.FAST2SMS_ROUTE || 'otp').trim(),
      senderId: String(process.env.FAST2SMS_SENDER_ID || '').trim(),
      messageId: String(process.env.FAST2SMS_MESSAGE_ID || '').trim(),
    };
  }
  const msg91Key = String(db.msg91AuthKey || process.env.MSG91_AUTH_KEY || '').trim();
  const msg91Tpl = String(db.msg91TemplateId || process.env.MSG91_TEMPLATE_ID || '').trim();
  if (msg91Key && msg91Tpl) {
    return {
      provider: 'msg91',
      authKey: msg91Key,
      templateId: msg91Tpl,
    };
  }
  const twSid = String(db.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twToken = String(db.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twFrom = String(db.twilioFromNumber || process.env.TWILIO_FROM_NUMBER || '').trim();
  if (twSid && twToken && twFrom) {
    return {
      provider: 'twilio',
      accountSid: twSid,
      authToken: twToken,
      fromNumber: twFrom,
    };
  }
  return null;
}

export async function getEmailOtpProviderConfig(overridesArg = null) {
  const db = overridesArg || (await getRuntimeOtpOverrides());
  if (db.emailDisabled) return null;

  const resendKey = String(db.resendApiKey || process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    return {
      provider: 'resend',
      apiKey: resendKey,
      fromEmail: String(db.resendFromEmail || process.env.RESEND_FROM_EMAIL || "Farmer's Connect <onboarding@resend.dev>").trim(),
    };
  }
  const brevoKey = String(db.brevoApiKey || process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    return {
      provider: 'brevo',
      apiKey: brevoKey,
      fromEmail: String(db.brevoFromEmail || process.env.BREVO_FROM_EMAIL || 'noreply@farmersconnectapp.com').trim(),
      fromName: String(process.env.BREVO_FROM_NAME || "Farmer's Connect").trim(),
    };
  }
  const smtpUser = String(db.smtpUser || process.env.SMTP_USER || '').trim();
  const rawPass = String(db.smtpPass || process.env.SMTP_PASS || '').trim();
  const host = String(db.smtpHost || process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPass = host.toLowerCase().includes('gmail') ? rawPass.replace(/\s+/g, '') : rawPass;
  if (smtpUser && smtpPass) {
    const port = Number(db.smtpPort || process.env.SMTP_PORT || 465);
    return {
      provider: 'smtp',
      host,
      port: Number.isFinite(port) ? port : 465,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      user: smtpUser,
      pass: smtpPass,
      fromEmail: String(process.env.SMTP_FROM_EMAIL || `Farmer's Connect <${smtpUser}>`).trim(),
    };
  }
  return null;
}

export function isFirebaseAuthConfigured() {
  return Boolean(
    (process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY) &&
      (process.env.FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN) &&
      (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID) &&
      (process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID)
  );
}

async function isTwilioAccountReady(cfg) {
  const sig = crypto
    .createHash('sha256')
    .update(`${cfg.accountSid}:${cfg.authToken}:${cfg.fromNumber}`)
    .digest('hex')
    .slice(0, 16);
  if (cachedTwilioHealth.sig === sig && Date.now() - cachedTwilioHealth.checkedAt < TWILIO_CHECK_TTL_MS) {
    return cachedTwilioHealth.ready;
  }
  try {
    const authHeader = `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`;
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}.json`,
      {
        method: 'GET',
        headers: { Authorization: authHeader },
        signal: AbortSignal.timeout(4000),
      }
    );
    const data = await res.json().catch(() => ({}));
    const ready = Boolean(res.ok && String(data.status || '').toLowerCase() === 'active');
    cachedTwilioHealth = { sig, ready, checkedAt: Date.now() };
    return ready;
  } catch {
    cachedTwilioHealth = { sig, ready: false, checkedAt: Date.now() };
    return false;
  }
}

export async function getVerificationStatusAsync() {
  const db = await getRuntimeOtpOverrides();
  const sms = await getSmsProviderConfig(db);
  const email = await getEmailOtpProviderConfig(db);
  let smsConfigured = Boolean(sms);
  let smsProvider = sms?.provider || null;

  if (sms?.provider === 'twilio') {
    const ready = await isTwilioAccountReady(sms);
    if (!ready) {
      smsConfigured = false;
      smsProvider = null;
    }
  }

  return {
    smsConfigured,
    smsProvider,
    emailOtpConfigured: Boolean(email),
    emailOtpProvider: email?.provider || null,
    firebaseEnabled: isFirebaseAuthConfigured(),
    securityCodeEnabled: true,
  };
}

export function maskContactTarget(channel, target) {
  const raw = String(target || '').trim();
  if (channel === 'phone') {
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 4) return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
    return '******';
  }
  const [local = '', domain = ''] = raw.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function toE164Phone(phone) {
  const clean = String(phone || '').trim();
  if (clean.startsWith('+')) return clean;
  if (/^\d{10}$/.test(clean)) return `+91${clean}`;
  return `+${clean.replace(/\D/g, '')}`;
}

/**
 * Sends a 6-digit SMS OTP using Fast2SMS, MSG91, or Twilio.
 */
export async function sendMobileOtp({ phone, code, purpose }) {
  const cfg = await getSmsProviderConfig();
  if (!cfg) {
    const err = new Error(
      'Mobile SMS OTP gateway is not configured on the server. Add FAST2SMS_API_KEY, MSG91_AUTH_KEY + MSG91_TEMPLATE_ID, or valid Twilio credentials.'
    );
    err.status = 503;
    err.code = 'GATEWAY_NOT_CONFIGURED';
    throw err;
  }

  const label = PURPOSE_LABELS[purpose] || 'Verification';
  const smsText = `Farmer's Connect: Your ${label} OTP is ${code}. Valid for 10 minutes. Never share this code.`;

  if (cfg.provider === 'fast2sms') {
    const tenDigits = String(phone).replace(/\D/g, '').slice(-10);
    const payload =
      cfg.route === 'dlt' && cfg.senderId && cfg.messageId
        ? {
            route: 'dlt',
            sender_id: cfg.senderId,
            message: cfg.messageId,
            variables_values: String(code),
            numbers: tenDigits,
          }
        : cfg.route === 'q'
          ? { route: 'q', message: smsText, language: 'english', numbers: tenDigits }
          : { route: 'otp', variables_values: String(code), numbers: tenDigits };

    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.return === false) {
      const err = new Error(data.message?.[0] || data.message || 'Fast2SMS failed to send OTP.');
      err.status = 502;
      err.gatewayError = true;
      throw err;
    }
    return { provider: 'fast2sms' };
  }

  if (cfg.provider === 'msg91') {
    const tenDigits = String(phone).replace(/\D/g, '').slice(-10);
    const mobile = `91${tenDigits}`;
    const res = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: cfg.authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: cfg.templateId,
        mobile,
        otp: String(code),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === 'error') {
      const err = new Error(data.message || 'MSG91 failed to send OTP.');
      err.status = 502;
      err.gatewayError = true;
      throw err;
    }
    return { provider: 'msg91' };
  }

  // Twilio Programmable Messaging
  const to = toE164Phone(phone);
  const authHeader = `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`;
  const body = new URLSearchParams({
    To: to,
    From: cfg.fromNumber,
    Body: smsText,
  });
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      res.status === 401 || data.code === 20003
        ? 'Twilio authentication failed (invalid or expired TWILIO_AUTH_TOKEN in hosting settings). Please update TWILIO_AUTH_TOKEN or switch to Email OTP.'
        : data.message || 'Twilio failed to deliver the SMS OTP.';
    const err = new Error(msg);
    err.status = 502;
    err.gatewayError = true;
    throw err;
  }
  return { provider: 'twilio' };
}

/**
 * Sends a 6-digit Email OTP using Resend, Brevo, or SMTP (e.g. Gmail App Password).
 */
export async function sendEmailOtp({ email, code, purpose }) {
  const cfg = await getEmailOtpProviderConfig();
  if (!cfg) {
    const err = new Error(
      'Email OTP gateway is not configured on the server. Add BREVO_API_KEY, RESEND_API_KEY, or Gmail SMTP_USER & SMTP_PASS in hosting environment variables.'
    );
    err.status = 503;
    err.code = 'GATEWAY_NOT_CONFIGURED';
    throw err;
  }

  const label = PURPOSE_LABELS[purpose] || 'Verification';
  const subject = `Farmer's Connect Verification Code: ${code}`;
  const text = [
    `Farmer's Connect — ${label}`,
    '',
    `Your 6-digit verification OTP is: ${code}`,
    '',
    'This code expires in 10 minutes. Never share this code with anyone.',
  ].join('\n');
  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #d1fae5;border-radius:16px;background:#f8fafc;">
      <h2 style="margin:0 0 8px;color:#065f46;">Farmer's Connect Verification</h2>
      <p style="margin:0 0 16px;color:#334155;font-size:14px;">Use this 6-digit code to complete your <strong>${label}</strong>:</p>
      <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#064e3b;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:14px 18px;text-align:center;">
        ${code}
      </div>
      <p style="margin:16px 0 0;color:#64748b;font-size:12px;">Valid for 10 minutes. Do not share this code with anyone.</p>
    </div>
  `;

  if (cfg.provider === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.fromEmail,
        to: [email],
        subject,
        text,
        html,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || 'Resend failed to send verification email.');
      err.status = 502;
      err.gatewayError = true;
      throw err;
    }
    return { provider: 'resend' };
  }

  if (cfg.provider === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: cfg.fromName, email: cfg.fromEmail },
        to: [{ email }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || 'Brevo failed to send verification email.');
      err.status = 502;
      err.gatewayError = true;
      throw err;
    }
    return { provider: 'brevo' };
  }

  // SMTP via nodemailer
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
    await transporter.sendMail({
      from: cfg.fromEmail,
      to: email,
      subject,
      text,
      html,
    });
    return { provider: 'smtp' };
  } catch (mailErr) {
    const rawMsg = String(mailErr?.message || '');
    const isGmailAuthErr =
      cfg.host.toLowerCase().includes('gmail') &&
      (mailErr?.code === 'EAUTH' || /535|Username and Password not accepted|Invalid login/i.test(rawMsg));
    const msg = isGmailAuthErr
      ? 'Gmail login rejected — turn ON 2-Step Verification on your Google Account and use a 16-character App Password from myaccount.google.com/apppasswords (not your normal Gmail password).'
      : rawMsg || 'SMTP failed to send verification email.';
    const err = new Error(msg);
    err.status = 502;
    err.gatewayError = true;
    throw err;
  }
}
