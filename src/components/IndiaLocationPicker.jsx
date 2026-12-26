import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Navigation, Search, Loader2, ChevronDown, ChevronUp, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  getIndianStates,
  getDistrictsForState,
  getCuratedVillagesForDistrict,
  getStateCenter,
  matchIndianStateAndDistrict,
} from '../indiaLocations';
import { detectAccurateGps } from '../locationUtils';
import { useLanguage } from '../i18n';

/**
 * Unified All-India GPS + Hierarchical Location Picker (State -> District -> Village + Pincode Search)
 * Modes:
 * - "card": Always-open card for Registration, Shop Profile, Sell Yield, Equipment forms
 * - "bar": Compact single-bar display with Live GPS button + expandable State -> District -> Village drawer
 */
export default function IndiaLocationPicker({
  value = {},
  onChange,
  mode = 'card',
  darkHeader = false,
  title = '',
}) {
  const { t } = useLanguage();
  const resolvedTitle = title || t('selectLocationAllIndia');
  const states = useMemo(() => getIndianStates(), []);

  const [expanded, setExpanded] = useState(mode === 'card');
  const [selectedState, setSelectedState] = useState(value.state || '');
  const [selectedDistrict, setSelectedDistrict] = useState(value.district || '');
  const [selectedVillage, setSelectedVillage] = useState(value.village || '');
  const [customVillage, setCustomVillage] = useState('');
  const [isCustomVillage, setIsCustomVillage] = useState(false);

  const [remoteVillages, setRemoteVillages] = useState([]);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [resolvingCoords, setResolvingCoords] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const [pinSearch, setPinSearch] = useState('');
  const [searchingPin, setSearchingPin] = useState(false);

  // Sync external state/district if parent passes updated value
  useEffect(() => {
    if (value.state && value.state !== selectedState) {
      setSelectedState(value.state);
    }
    if (value.district && value.district !== selectedDistrict) {
      setSelectedDistrict(value.district);
    }
    if (value.village && value.village !== selectedVillage) {
      setSelectedVillage(value.village);
    }
  }, [value.state, value.district, value.village]);

  const districts = useMemo(
    () => (selectedState ? getDistrictsForState(selectedState) : []),
    [selectedState]
  );

  const curatedVillages = useMemo(
    () => (selectedState && selectedDistrict ? getCuratedVillagesForDistrict(selectedState, selectedDistrict) : []),
    [selectedState, selectedDistrict]
  );

  const mergedVillages = useMemo(() => {
    const map = new Map();
    for (const v of curatedVillages) {
      map.set(v.name.toLowerCase(), { name: v.name, lat: v.lat, lng: v.lng, pincode: v.pincode || '' });
    }
    for (const rv of remoteVillages) {
      const key = String(rv.name || '').toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, { name: rv.name, lat: null, lng: null, pincode: rv.pincode || '' });
      }
    }
    if (selectedVillage && !isCustomVillage && !map.has(selectedVillage.toLowerCase())) {
      map.set(selectedVillage.toLowerCase(), {
        name: selectedVillage,
        lat: value.lat || null,
        lng: value.lng || null,
        pincode: value.pincode || '',
      });
    }
    return Array.from(map.values());
  }, [curatedVillages, remoteVillages, selectedVillage, isCustomVillage, value.lat, value.lng, value.pincode]);

  // Dynamically load India Post villages whenever State + District change
  useEffect(() => {
    let cancelled = false;
    if (!selectedState || !selectedDistrict) {
      setRemoteVillages([]);
      return;
    }
    setLoadingVillages(true);
    fetch(
      `/api/locations/villages?state=${encodeURIComponent(selectedState)}&district=${encodeURIComponent(selectedDistrict)}`
    )
      .then((r) => (r.ok ? r.json() : { villages: [] }))
      .then((data) => {
        if (!cancelled) setRemoteVillages(Array.isArray(data?.villages) ? data.villages : []);
      })
      .catch(() => {
        if (!cancelled) setRemoteVillages([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVillages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedState, selectedDistrict]);

  async function resolveAndEmit({ state, district, village, pincode = '', fallbackLat = null, fallbackLng = null }) {
    const cleanState = state || selectedState;
    const cleanDist = district || selectedDistrict;
    const cleanVil = village || cleanDist;
    const label = [cleanVil, cleanDist !== cleanVil ? cleanDist : '', cleanState]
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');

    // First check if curated preset already has exact coords
    const matchedCurated = curatedVillages.find((c) => c.name.toLowerCase() === String(cleanVil).toLowerCase());
    if (matchedCurated && matchedCurated.lat && matchedCurated.lng) {
      onChange?.({
        state: cleanState,
        district: cleanDist,
        village: cleanVil,
        pincode,
        label,
        lat: matchedCurated.lat,
        lng: matchedCurated.lng,
      });
      return;
    }

    // Otherwise resolve accurate coordinates via backend Nominatim geocoder
    setResolvingCoords(true);
    try {
      const qs = new URLSearchParams({
        village: cleanVil,
        district: cleanDist,
        state: cleanState,
      });
      const res = await fetch(`/api/locations/geocode?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const first = data?.results?.[0];
        if (first && Number.isFinite(first.lat) && Number.isFinite(first.lng)) {
          onChange?.({
            state: cleanState,
            district: cleanDist,
            village: cleanVil,
            pincode: pincode || first.pincode || '',
            label,
            lat: first.lat,
            lng: first.lng,
          });
          return;
        }
      }
    } catch {
      // ignore network timeout, fall back cleanly below
    } finally {
      setResolvingCoords(false);
    }

    const [stLat, stLng] = getStateCenter(cleanState);
    onChange?.({
      state: cleanState,
      district: cleanDist,
      village: cleanVil,
      pincode,
      label,
      lat: fallbackLat ?? stLat,
      lng: fallbackLng ?? stLng,
    });
  }

  function handleStateChange(nextState) {
    setErrMsg('');
    setStatusMsg('');
    setSelectedState(nextState);
    setSelectedDistrict('');
    setSelectedVillage('');
    setCustomVillage('');
    setIsCustomVillage(false);
    setRemoteVillages([]);
    if (!nextState) return;
    const dists = getDistrictsForState(nextState);
    const firstDist = dists[0] || '';
    if (firstDist) {
      setSelectedDistrict(firstDist);
      const curated = getCuratedVillagesForDistrict(nextState, firstDist);
      const firstVil = curated[0]?.name || firstDist;
      setSelectedVillage(firstVil);
      resolveAndEmit({ state: nextState, district: firstDist, village: firstVil });
    }
  }

  function handleDistrictChange(nextDistrict) {
    setErrMsg('');
    setStatusMsg('');
    setSelectedDistrict(nextDistrict);
    setSelectedVillage('');
    setCustomVillage('');
    setIsCustomVillage(false);
    if (!nextDistrict) return;
    const curated = getCuratedVillagesForDistrict(selectedState, nextDistrict);
    const firstVil = curated[0]?.name || nextDistrict;
    setSelectedVillage(firstVil);
    resolveAndEmit({ state: selectedState, district: nextDistrict, village: firstVil });
  }

  function handleVillageChange(val) {
    setErrMsg('');
    setStatusMsg('');
    if (val === '__custom__') {
      setIsCustomVillage(true);
      setSelectedVillage('');
      return;
    }
    setIsCustomVillage(false);
    setSelectedVillage(val);
    const found = mergedVillages.find((v) => v.name === val);
    resolveAndEmit({
      state: selectedState,
      district: selectedDistrict,
      village: val,
      pincode: found?.pincode || '',
      fallbackLat: found?.lat,
      fallbackLng: found?.lng,
    });
  }

  function handleApplyCustomVillage() {
    const clean = customVillage.trim();
    if (!clean) return;
    setSelectedVillage(clean);
    setIsCustomVillage(false);
    resolveAndEmit({
      state: selectedState,
      district: selectedDistrict,
      village: clean,
    });
    setStatusMsg(`Selected ${clean}, ${selectedDistrict}`);
  }

  async function handleDetectGps() {
    setErrMsg('');
    setStatusMsg('');
    setGpsLoading(true);
    try {
      const gps = await detectAccurateGps();
      setAccuracy(gps.accuracy);
      if (gps.state) setSelectedState(gps.state);
      if (gps.district) setSelectedDistrict(gps.district);
      if (gps.village) {
        setSelectedVillage(gps.village);
        setIsCustomVillage(false);
      }
      setStatusMsg(
        `GPS Detected: ${gps.label}${gps.pincode ? ` (${gps.pincode})` : ''}${gps.accuracy ? ` • ±${gps.accuracy}m` : ''}`
      );
      onChange?.({
        state: gps.state,
        district: gps.district,
        village: gps.village,
        pincode: gps.pincode,
        label: gps.label,
        lat: gps.lat,
        lng: gps.lng,
      });
    } catch (err) {
      setErrMsg(err.message || 'Could not detect GPS location.');
      if (mode === 'bar') setExpanded(true);
    } finally {
      setGpsLoading(false);
    }
  }

  async function handleSearchPinOrVillage(e) {
    if (e?.preventDefault) e.preventDefault();
    const q = pinSearch.trim();
    if (!q) return;
    setErrMsg('');
    setStatusMsg('');
    setSearchingPin(true);
    try {
      const res = await fetch(`/api/locations/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const first = data?.results?.[0];
      if (!first) {
        setErrMsg(`No Indian place or pincode found for "${q}". Try selecting State → District → Village.`);
        return;
      }
      const matched = matchIndianStateAndDistrict(first.state || '', first.district || '');
      const nextState = matched.state || first.state || selectedState;
      const nextDist = matched.district || first.district || selectedDistrict;
      const nextVil = first.village || nextDist;

      if (nextState) setSelectedState(nextState);
      if (nextDist) setSelectedDistrict(nextDist);
      if (nextVil) {
        setSelectedVillage(nextVil);
        setIsCustomVillage(false);
      }

      const [stLat, stLng] = getStateCenter(nextState);
      const lat = Number.isFinite(first.lat) ? first.lat : stLat;
      const lng = Number.isFinite(first.lng) ? first.lng : stLng;
      const label = [nextVil, nextDist !== nextVil ? nextDist : '', nextState]
        .filter(Boolean)
        .slice(0, 2)
        .join(', ');

      setStatusMsg(`Selected: ${label}${first.pincode ? ` (${first.pincode})` : ''}`);
      onChange?.({
        state: nextState,
        district: nextDist,
        village: nextVil,
        pincode: first.pincode || '',
        label,
        lat,
        lng,
      });
    } catch {
      setErrMsg('Could not search place right now. Select State → District → Village manually.');
    } finally {
      setSearchingPin(false);
    }
  }

  const displayLabel = value.label || [selectedVillage, selectedDistrict, selectedState].filter(Boolean).slice(0, 2).join(', ') || 'Select Indian Location';

  return (
    <div className={mode === 'bar' ? 'space-y-2' : 'rounded-2xl border border-stone-200 bg-stone-50/90 p-3 space-y-2.5'}>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold min-w-0 max-w-full ${
            darkHeader
              ? 'bg-white/15 border border-white/20 text-white'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-950'
          }`}
        >
          <MapPin className={`h-3.5 w-3.5 shrink-0 ${darkHeader ? 'text-amber-300' : 'text-emerald-700'}`} />
          <span className="truncate">{displayLabel}</span>
          {accuracy && (
            <span className={`text-[10px] shrink-0 ${darkHeader ? 'text-amber-200' : 'text-emerald-700'}`}>
              ±{accuracy}m
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={gpsLoading}
            onClick={handleDetectGps}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition disabled:opacity-60 ${
              darkHeader
                ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            {gpsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
            {gpsLoading ? t('detectingGps') : t('useLiveGps')}
          </button>

          {mode === 'bar' && (
            <button
              type="button"
              onClick={() => setExpanded((p) => !p)}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                darkHeader
                  ? 'bg-white/15 border border-white/25 text-white hover:bg-white/25'
                  : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
              }`}
            >
              <span>{t('stateVillageBtn')}</span>
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {statusMsg && (
        <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="flex items-start gap-1.5 rounded-xl bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-800">
          <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Expandable / Always-Visible All-India Selector */}
      {expanded && (
        <div className="rounded-2xl border border-stone-200 bg-white p-3 space-y-2.5 text-stone-900 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-stone-700">{resolvedTitle}</span>
            {resolvingCoords && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                <Loader2 className="h-3 w-3 animate-spin" /> Syncing GPS coords...
              </span>
            )}
          </div>

          {/* Search Any Village or 6-Digit Pincode in India */}
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={pinSearch}
                onChange={(e) => setPinSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchPinOrVillage(e);
                  }
                }}
                placeholder={t('pinSearchPlaceholder')}
                className="w-full rounded-xl border border-stone-300 bg-stone-50 pl-8 pr-2.5 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={searchingPin}
              onClick={handleSearchPinOrVillage}
              className="rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60 shrink-0"
            >
              {searchingPin ? '...' : t('findBtn')}
            </button>
          </div>

          {/* Step 1: State -> Step 2: District -> Step 3: Village */}
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-bold text-stone-600 mb-1">{t('stateUtLabel')}</label>
              <select
                value={selectedState}
                onChange={(e) => handleStateChange(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">Select State / UT...</option>
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-600 mb-1">{t('districtLabel')}</label>
              <select
                value={selectedDistrict}
                disabled={!selectedState}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 disabled:bg-stone-100 disabled:text-stone-400 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">{selectedState ? 'Select District...' : 'First select State above'}</option>
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-stone-600">
                  {t('villageMandalLabel')} {loadingVillages ? '(...)' : ''}
                </label>
                {mergedVillages.length > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-700">{mergedVillages.length} {t('placesWord')}</span>
                )}
              </div>
              <select
                value={isCustomVillage ? '__custom__' : selectedVillage}
                disabled={!selectedDistrict}
                onChange={(e) => handleVillageChange(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 disabled:bg-stone-100 disabled:text-stone-400 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">{selectedDistrict ? 'Select Village / Town...' : 'First select District above'}</option>
                {mergedVillages.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}{v.pincode ? ` (${v.pincode})` : ''}
                  </option>
                ))}
                <option value="__custom__">+ Type Other Village / Hamlet Name</option>
              </select>
            </div>

            {isCustomVillage && (
              <div className="flex gap-1.5 pt-0.5">
                <input
                  type="text"
                  value={customVillage}
                  onChange={(e) => setCustomVillage(e.target.value)}
                  placeholder="Enter your village / hamlet name..."
                  className="flex-1 rounded-xl border border-emerald-400 px-3 py-2 text-xs text-stone-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomVillage}
                  className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 shrink-0"
                >
                  Apply
                </button>
              </div>
            )}
          </div>

          {Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng)) && (
            <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100">
              <span>
                Coordinates: {Number(value.lat).toFixed(4)}, {Number(value.lng).toFixed(4)}
              </span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${Number(value.lat)},${Number(value.lng)}`}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-emerald-700 hover:underline"
              >
                {t('verifyOnMaps')} ↗
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
