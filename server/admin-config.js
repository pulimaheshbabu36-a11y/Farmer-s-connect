import crypto from 'node:crypto';

export const ADMIN_CREDENTIALS = {
  username: process.env.FC_ADMIN_USER || 'pulimaheshbabu77@gmail.com',
  password: process.env.FC_ADMIN_PASSWORD || 'Mahesh@FC2026',
  accessKey: process.env.FC_ADMIN_KEY || 'FC-9X7K-2026',
};

export function checkAdminCode(accessKey) {
  return timingSafeEqualStr(String(accessKey || '').trim(), ADMIN_CREDENTIALS.accessKey);
}

export function checkAdminCredentials(username, password, accessKey) {
  const uOk = timingSafeEqualStr(
    String(username || '').trim().toLowerCase(),
    ADMIN_CREDENTIALS.username.toLowerCase()
  );
  const pOk = timingSafeEqualStr(String(password || ''), ADMIN_CREDENTIALS.password);
  const kOk = checkAdminCode(accessKey);
  return uOk && pOk && kOk;
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
