import express from 'express';

const reverseCache = new Map();
const villagesCache = new Map();
const geocodeCache = new Map();
const MAX_CACHE = 400;

function setBoundedCache(map, key, value) {
  if (map.size >= MAX_CACHE) {
    const firstKey = map.keys().next().value;
    map.delete(firstKey);
  }
  map.set(key, { value, ts: Date.now() });
}

function getCached(map, key, ttlMs = 1000 * 60 * 60 * 12) {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > ttlMs) {
    map.delete(key);
    return null;
  }
  return hit.value;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'FarmersConnectApp/1.0 (https://farmersconnectapp.com)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function cleanDistrictName(raw) {
  return String(raw || '')
    .replace(/\s+district$/i, '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
}

function cleanPostOfficeName(name) {
  return String(name || '')
    .replace(/\s+(B\.O|S\.O|H\.O|BO|SO|HO)$/i, '')
    .trim();
}

async function reverseWithNominatim(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1&accept-language=en`;
  const data = await fetchJsonWithTimeout(url, {}, 7500);
  const addr = data?.address || {};
  const state = addr.state || addr['ISO3166-2-lvl4'] || '';
  const district = cleanDistrictName(addr.state_district || addr.county || addr.district || '');
  const taluk = addr.subdistrict || addr.municipality || '';
  const village =
    addr.village ||
    addr.hamlet ||
    addr.suburb ||
    addr.town ||
    addr.city ||
    addr.locality ||
    addr.neighbourhood ||
    taluk ||
    district ||
    '';
  const pincode = addr.postcode || '';
  const parts = [village, district, state].filter(Boolean);
  return {
    state,
    district,
    taluk,
    village,
    pincode,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    label: parts.length ? parts.slice(0, 2).join(', ') : data?.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    full_address: data?.display_name || parts.join(', '),
    source: 'nominatim',
  };
}

async function reverseWithBigDataCloud(lat, lng) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const data = await fetchJsonWithTimeout(url, {}, 7500);
  const admin = Array.isArray(data?.localityInfo?.administrative) ? data.localityInfo.administrative : [];
  const state = data?.principalSubdivision || '';
  const districtObj = admin.find((a) => a.adminLevel === 5 || /district/i.test(a.description || a.name || ''));
  const district = cleanDistrictName(districtObj?.name || '');
  const village = data?.locality || data?.city || district || '';
  const parts = [village, district, state].filter(Boolean);
  return {
    state,
    district,
    taluk: '',
    village,
    pincode: data?.postcode || '',
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    label: parts.length ? parts.slice(0, 2).join(', ') : `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    full_address: parts.join(', '),
    source: 'bigdatacloud',
  };
}

export function createLocationRouter() {
  const router = express.Router();

  // Reverse geocode GPS coordinates into Indian State, District, Village & Pincode
  router.get('/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }

    const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
    const cached = getCached(reverseCache, key);
    if (cached) {
      return res.json({ location: { ...cached, lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) } });
    }

    let result = null;
    try {
      result = await reverseWithNominatim(lat, lng);
    } catch {
      try {
        result = await reverseWithBigDataCloud(lat, lng);
      } catch {
        result = null;
      }
    }

    if (!result) {
      return res.json({
        location: {
          state: '',
          district: '',
          taluk: '',
          village: '',
          pincode: '',
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          label: `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          full_address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          source: 'coordinates',
        },
      });
    }

    setBoundedCache(reverseCache, key, result);
    res.json({ location: result });
  });

  // Load real villages / towns / branch post offices in an Indian district via India Post API
  router.get('/villages', async (req, res) => {
    const state = String(req.query.state || '').trim();
    const district = String(req.query.district || '').trim();
    if (!district) {
      return res.status(400).json({ error: 'District name is required.' });
    }

    const cacheKey = `${state.toLowerCase()}::${district.toLowerCase()}`;
    const cached = getCached(villagesCache, cacheKey, 1000 * 60 * 60 * 24);
    if (cached) {
      return res.json({ villages: cached, cached: true });
    }

    const namesMap = new Map();
    try {
      const cleaned = cleanDistrictName(district);
      const url = `https://api.postalpincode.in/postoffice/${encodeURIComponent(cleaned)}`;
      const payload = await fetchJsonWithTimeout(url, {}, 8500);
      const record = Array.isArray(payload) ? payload[0] : null;
      if (record?.Status === 'Success' && Array.isArray(record.PostOffice)) {
        const normState = state.toLowerCase().replace(/[^a-z]/g, '');
        const normDist = cleaned.toLowerCase().replace(/[^a-z]/g, '');
        for (const po of record.PostOffice) {
          const poState = String(po.State || '').toLowerCase().replace(/[^a-z]/g, '');
          const poDist = cleanDistrictName(po.District || '').toLowerCase().replace(/[^a-z]/g, '');
          if (normState && poState && !poState.includes(normState) && !normState.includes(poState)) {
            continue;
          }
          if (normDist && poDist && !poDist.includes(normDist) && !normDist.includes(poDist)) {
            continue;
          }
          const poName = cleanPostOfficeName(po.Name);
          const blockName = cleanPostOfficeName(po.Block);
          if (poName && poName !== 'NA') {
            namesMap.set(poName.toLowerCase(), { name: poName, pincode: po.Pincode || '', block: blockName });
          }
          if (blockName && blockName !== 'NA' && !namesMap.has(blockName.toLowerCase())) {
            namesMap.set(blockName.toLowerCase(), { name: blockName, pincode: po.Pincode || '', block: blockName });
          }
        }
      }
    } catch {
      // Fall back gracefully to curated villages on client if external API is slow
    }

    const villages = Array.from(namesMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    if (villages.length > 0) {
      setBoundedCache(villagesCache, cacheKey, villages);
    }
    res.json({ villages });
  });

  // Search or forward-geocode an Indian Pincode or Village, District, State to coordinates
  router.get('/geocode', async (req, res) => {
    const q = String(req.query.q || '').trim();
    const village = String(req.query.village || '').trim();
    const district = String(req.query.district || '').trim();
    const state = String(req.query.state || '').trim();

    const queryText = q || [village, district, state].filter(Boolean).join(', ');
    if (!queryText) {
      return res.status(400).json({ error: 'Search query or location details required.' });
    }

    const cacheKey = `${queryText.toLowerCase()}|${district.toLowerCase()}|${state.toLowerCase()}`;
    const cached = getCached(geocodeCache, cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // 1. If query is a 6-digit Indian Pincode, look up exact villages & state/district first
    if (/^\d{6}$/.test(q)) {
      try {
        const pinPayload = await fetchJsonWithTimeout(`https://api.postalpincode.in/pincode/${q}`, {}, 7500);
        const rec = Array.isArray(pinPayload) ? pinPayload[0] : null;
        if (rec?.Status === 'Success' && Array.isArray(rec.PostOffice) && rec.PostOffice.length > 0) {
          const first = rec.PostOffice[0];
          const pinState = first.State || '';
          const pinDistrict = cleanDistrictName(first.District || '');
          let lat = null;
          let lng = null;
          try {
            const nom = await fetchJsonWithTimeout(
              `https://nominatim.openstreetmap.org/search?format=jsonv2&postalcode=${q}&country=India&limit=1&accept-language=en`,
              {},
              6500
            );
            if (Array.isArray(nom) && nom[0]) {
              lat = Number(Number(nom[0].lat).toFixed(5));
              lng = Number(Number(nom[0].lon).toFixed(5));
            }
          } catch {
            // Try district+state center below if needed
          }
          if (lat === null || lng === null) {
            try {
              const nom2 = await fetchJsonWithTimeout(
                `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
                  `${cleanPostOfficeName(first.Block || first.Name)}, ${pinDistrict}, ${pinState}, India`
                )}&countrycodes=in&limit=1&accept-language=en`,
                {},
                6500
              );
              if (Array.isArray(nom2) && nom2[0]) {
                lat = Number(Number(nom2[0].lat).toFixed(5));
                lng = Number(Number(nom2[0].lon).toFixed(5));
              }
            } catch {
              // ignore
            }
          }

          const results = rec.PostOffice.map((po) => {
            const vName = cleanPostOfficeName(po.Name);
            return {
              village: vName,
              district: cleanDistrictName(po.District),
              state: po.State,
              pincode: po.Pincode || q,
              label: `${vName}, ${cleanDistrictName(po.District)}`,
              lat,
              lng,
            };
          });
          const out = { results, source: 'indiapost' };
          setBoundedCache(geocodeCache, cacheKey, out);
          return res.json(out);
        }
      } catch {
        // continue to Nominatim search
      }
    }

    // 2. Forward geocode via OpenStreetMap Nominatim (India-restricted)
    const queriesToTry = [
      queryText.toLowerCase().includes('india') ? queryText : `${queryText}, India`,
      district && state ? `${district}, ${state}, India` : '',
    ].filter(Boolean);

    let results = [];
    for (const qt of queriesToTry) {
      try {
        const nom = await fetchJsonWithTimeout(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
            qt
          )}&countrycodes=in&addressdetails=1&limit=8&accept-language=en`,
          {},
          7500
        );
        if (Array.isArray(nom) && nom.length > 0) {
          results = nom.map((item) => {
            const a = item.address || {};
            const st = a.state || state || '';
            const dist = cleanDistrictName(a.state_district || a.county || district || '');
            const vil =
              a.village ||
              a.hamlet ||
              a.town ||
              a.city ||
              a.suburb ||
              a.locality ||
              village ||
              item.name ||
              dist;
            return {
              village: vil,
              district: dist,
              state: st,
              pincode: a.postcode || '',
              label: [vil, dist || st].filter(Boolean).join(', '),
              lat: Number(Number(item.lat).toFixed(5)),
              lng: Number(Number(item.lon).toFixed(5)),
            };
          });
          break;
        }
      } catch {
        // try next fallback query
      }
    }

    const out = { results, source: 'nominatim' };
    if (results.length > 0) {
      setBoundedCache(geocodeCache, cacheKey, out);
    }
    res.json(out);
  });

  return router;
}
