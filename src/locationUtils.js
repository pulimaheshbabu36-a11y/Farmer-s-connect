import { apiFetch, getToken } from './api';
import { matchIndianStateAndDistrict } from './indiaLocations';

const ACTIVE_LOCATION_KEY = 'fc_active_location_v1';

function getPositionPromise(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

/**
 * Reliable GPS detection:
 * 1. Tries high-accuracy GPS (satellite/Wi-Fi) first with 12s timeout
 * 2. Falls back to network/coarse location if high accuracy times out
 * 3. Reverse-geocodes coordinates via /api/locations/reverse into Indian State, District & Village
 */
export async function detectAccurateGps() {
  if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
    throw new Error('GPS requires a secure HTTPS connection.');
  }
  if (!navigator?.geolocation) {
    throw new Error('GPS is not supported on this device. Please select State, District & Village.');
  }

  let position;
  try {
    position = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  } catch (err) {
    // Code 1 = PERMISSION_DENIED -> fail immediately with clear guidance
    if (err?.code === 1) {
      throw new Error(
        'Location permission was blocked. Enable Location access in your browser/phone settings or select your State, District & Village manually.'
      );
    }
    // Code 2 (POSITION_UNAVAILABLE) or Code 3 (TIMEOUT) -> retry with standard accuracy
    try {
      position = await getPositionPromise({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
    } catch (fallbackErr) {
      if (fallbackErr?.code === 1) {
        throw new Error(
          'Location permission is denied. Allow Location in site settings or choose your State, District & Village below.'
        );
      }
      if (fallbackErr?.code === 3) {
        throw new Error('GPS signal timed out indoors. Turn on device Location / GPS or choose your State, District & Village below.');
      }
      throw new Error('Unable to read device GPS signal right now. Please select State, District & Village below.');
    }
  }

  const lat = Number(position.coords.latitude.toFixed(5));
  const lng = Number(position.coords.longitude.toFixed(5));
  const accuracy = Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null;

  let rev = null;
  try {
    const res = await fetch(`/api/locations/reverse?lat=${lat}&lng=${lng}`);
    if (res.ok) {
      const data = await res.json();
      rev = data?.location || null;
    }
  } catch {
    // Reverse geocode failed offline; still return coordinates cleanly
  }

  const matched = matchIndianStateAndDistrict(rev?.state || '', rev?.district || '');
  const state = matched.state || rev?.state || '';
  const district = matched.district || rev?.district || '';
  const village = rev?.village || rev?.taluk || district || '';
  const pincode = rev?.pincode || '';

  const label = [village, district || state].filter(Boolean).join(', ') || `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

  return {
    state,
    district,
    village,
    pincode,
    label,
    full_address: rev?.full_address || label,
    lat,
    lng,
    accuracy,
    source: 'gps',
  };
}

export function loadActiveLocation(user = null) {
  try {
    const raw = localStorage.getItem(ACTIVE_LOCATION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(Number(parsed.lat)) && Number.isFinite(Number(parsed.lng))) {
        return {
          state: parsed.state || '',
          district: parsed.district || '',
          village: parsed.village || '',
          pincode: parsed.pincode || '',
          label: parsed.label || user?.location_name || 'Mangalagiri, Guntur',
          lat: Number(parsed.lat),
          lng: Number(parsed.lng),
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    state: '',
    district: '',
    village: '',
    pincode: '',
    label: user?.location_name || 'Mangalagiri, Guntur',
    lat: Number(user?.latitude) || 16.4307,
    lng: Number(user?.longitude) || 80.5683,
  };
}

export async function saveActiveLocation(loc, { syncProfile = false } = {}) {
  if (!loc) return;
  try {
    localStorage.setItem(ACTIVE_LOCATION_KEY, JSON.stringify(loc));
  } catch {
    // ignore quota errors
  }
  if (syncProfile && getToken()) {
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          location_name: loc.label,
          latitude: loc.lat,
          longitude: loc.lng,
        }),
      });
    } catch {
      // non-fatal background sync
    }
  }
}
