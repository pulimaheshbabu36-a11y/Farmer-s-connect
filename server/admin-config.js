import crypto from 'node:crypto';

export const ADMIN_CREDENTIALS = {
  username: process.env.FC_ADMIN_USER || 'admin@farmersconnect.local',
  password: process.env.FC_ADMIN_PASSWORD || 'FC_Admin@2026!',
  accessKey: process.env.FC_ADMIN_KEY || 'FC-MASTER-9X7K',
};

export function checkAdminCredentials(username, password, accessKey) {
  const uOk = timingSafeEqualStr(String(username || '').trim().toLowerCase(), ADMIN_CREDENTIALS.username.toLowerCase());
  const pOk = timingSafeEqualStr(String(password || ''), ADMIN_CREDENTIALS.password);
  const kOk = timingSafeEqualStr(String(accessKey || '').trim(), ADMIN_CREDENTIALS.accessKey);
  return uOk && pOk && kOk;
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
