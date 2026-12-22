const TOKEN_KEY = 'fc_user_token';
const TOKEN_EXP_KEY = 'fc_user_token_exp';
const REMEMBERED_KEY = 'fc_remembered_account';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function getToken() {
  const sessionTok = sessionStorage.getItem(TOKEN_KEY);
  if (sessionTok) return sessionTok;

  const localTok = localStorage.getItem(TOKEN_KEY) || '';
  if (!localTok) return '';
  const exp = Number(localStorage.getItem(TOKEN_EXP_KEY) || 0);
  if (exp && Date.now() > exp) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXP_KEY);
    return '';
  }
  return localTok;
}

export function setToken(token, rememberMe = true) {
  if (!token) {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXP_KEY);
    return;
  }
  if (rememberMe) {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(TOKEN_EXP_KEY, String(Date.now() + THIRTY_DAYS_MS));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXP_KEY);
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function saveRememberedAccount(account) {
  if (!account) return;
  localStorage.setItem(
    REMEMBERED_KEY,
    JSON.stringify({
      ...account,
      expiresAt: Date.now() + THIRTY_DAYS_MS,
    })
  );
}

export function getRememberedAccount() {
  try {
    const raw = localStorage.getItem(REMEMBERED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(REMEMBERED_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearRememberedAccount() {
  localStorage.removeItem(REMEMBERED_KEY);
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.maintenance = data.maintenance;
    throw err;
  }
  return data;
}

export const CATEGORY_META = {
  fertilizers: {
    label: 'Fertilizers',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    accentBg: 'from-emerald-600 to-green-700',
    desc: 'Urea, DAP, NPK, Potash, micronutrients, and soil boosters',
  },
  pesticides: {
    label: 'Pesticides',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    accentBg: 'from-amber-600 to-orange-700',
    desc: 'Herbicides, fungicides, weedicides, and crop disease protection',
  },
  insecticides: {
    label: 'Insecticides',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    accentBg: 'from-sky-600 to-teal-700',
    desc: 'Sucking-pest sprays, larvicides, and botanical neem protection',
  },
};

export const REGIONAL_PRESETS = [
  { label: 'Mangalagiri, Guntur', lat: 16.4307, lng: 80.5683 },
  { label: 'Pedakakani, Guntur', lat: 16.3489, lng: 80.4912 },
  { label: 'Tenali, Guntur', lat: 16.2428, lng: 80.6400 },
  { label: 'Guntur City Center', lat: 16.3067, lng: 80.4365 },
  { label: 'Vijayawada', lat: 16.5062, lng: 80.6480 },
];

export async function compressImageFile(file, maxDim = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImageToServer(file) {
  const dataUrl = await compressImageFile(file);
  return apiFetch('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataUrl }),
  });
}

export async function uploadMediaToServer(file) {
  const isVideo = file.type.startsWith('video/');
  if (isVideo) {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Sample video must be under 3 MB (or paste a video link below).');
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read video file.'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    return apiFetch('/api/media/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
  }
  const dataUrl = await compressImageFile(file);
  return apiFetch('/api/media/upload', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataUrl }),
  });
}
