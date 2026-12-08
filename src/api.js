const TOKEN_KEY = 'fc_user_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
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
