import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Sprout,
  Search,
  MapPin,
  Navigation,
  Phone,
  Video,
  Send,
  X,
  CheckCircle2,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { apiFetch, REGIONAL_PRESETS } from '../api';
import { CROP_CATEGORIES, getCropCategoryMeta } from '../cropCatalog';
import EquipmentMarketplace from './EquipmentMarketplace';

const OFFER_STATUS_META = {
  new: { label: 'Sent — Waiting Farmer Reply', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  accepted: { label: 'Accepted by Farmer', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  ready: { label: 'Yield Ready for Pickup', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  completed: { label: 'Deal Completed', cls: 'bg-green-100 text-green-900 border-green-300' },
  declined: { label: 'Declined', cls: 'bg-red-100 text-red-700 border-red-200' },
  responded: { label: 'Farmer Replied', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

export default function MerchantDashboard({ user, navSignal }) {
  const [tab, setTab] = useState('yields'); // 'yields' | 'my_offers' | 'equipment'
  const [cropCategory, setCropCategory] = useState('');
  const [varietyFilter, setVarietyFilter] = useState('');
  const [search, setSearch] = useState('');
  const [availableOnly, setAvailableOnly] = useState(true);
  const [location, setLocation] = useState({
    label: user.location_name || 'Guntur Market Yard',
    lat: user.latitude || 16.3067,
    lng: user.longitude || 80.4365,
  });

  const [yields, setYields] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedYield, setSelectedYield] = useState(null);
  const [offerQty, setOfferQty] = useState(10);
  const [offerPrice, setOfferPrice] = useState('');
  const [needsTransport, setNeedsTransport] = useState(true);
  const [offerMsg, setOfferMsg] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadAll();
  }, [cropCategory, varietyFilter, availableOnly, location.lat, location.lng]);

  useEffect(() => {
    if (!navSignal?.nonce) return;
    if (navSignal.tab === 'my_offers') setTab('my_offers');
    else if (navSignal.tab === 'equipment') setTab('equipment');
    else if (navSignal.tab === 'yields') setTab('yields');
    loadAll();
  }, [navSignal?.nonce]);

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(location.lat),
        lng: String(location.lng),
        ...(cropCategory ? { crop_category: cropCategory } : {}),
        ...(varietyFilter ? { variety: varietyFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(availableOnly ? { availableOnly: 'true' } : {}),
      });
      const [yRes, oRes] = await Promise.all([
        apiFetch(`/api/yields?${qs.toString()}`),
        apiFetch('/api/yields/offers/my').catch(() => ({ offers: [] })),
      ]);
      setYields(yRes.yields || []);
      setOffers(oRes.offers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function detectGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLocation({
        label: 'My Live GPS Location',
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
      });
    });
  }

  async function submitOffer(e) {
    e.preventDefault();
    if (!selectedYield) return;
    setError('');
    try {
      const res = await apiFetch(`/api/yields/${selectedYield.id}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          requested_quantity: Number(offerQty),
          offered_price: offerPrice !== '' ? Number(offerPrice) : selectedYield.price_per_unit,
          needs_transport: needsTransport,
          message: offerMsg,
        }),
      });
      setOffers((prev) => [res.offer, ...prev]);
      setSelectedYield(null);
      setOfferMsg('');
      setToast(`Purchase offer sent to ${selectedYield.farmer_name}! Farmer notified immediately.`);
      setTimeout(() => setToast(''), 4500);
    } catch (err) {
      setError(err.message);
    }
  }

  const activeCategoryMeta = cropCategory ? getCropCategoryMeta(cropCategory) : null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-amber-600" />
              Welcome, {user.name} — Buyer / Merchant Crop Marketplace
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Inspect farmer crop yields with sample photos &amp; videos, verify available stock, and send direct buy offers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-950">
              <MapPin className="h-3.5 w-3.5 text-amber-700" />
              <span>{location.label}</span>
            </div>
            <button
              type="button"
              onClick={detectGps}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Navigation className="h-3.5 w-3.5" /> Use GPS
            </button>
            <select
              value={location.label}
              onChange={(e) => {
                const found = REGIONAL_PRESETS.find((p) => p.label === e.target.value);
                if (found) setLocation(found);
              }}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
            >
              <option value={location.label}>Change Area...</option>
              {REGIONAL_PRESETS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('yields')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'yields' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            🌾 Buy Farmer Crop Yields ({yields.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('my_offers')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'my_offers' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            📋 My Offers &amp; Farmer Replies ({offers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('equipment')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'equipment' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            🚜 Farm Equipment &amp; Livestock
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {tab === 'equipment' ? (
        <EquipmentMarketplace user={user} location={location} />
      ) : tab === 'my_offers' ? (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-extrabold text-stone-900">My Purchase Offers &amp; Farmer Responses</h3>
          {offers.length === 0 ? (
            <p className="text-xs text-stone-500">No purchase offers sent yet. Browse Crop Yields to send your first offer.</p>
          ) : (
            <div className="space-y-3">
              {offers.map((o) => {
                const st = OFFER_STATUS_META[o.status] || OFFER_STATUS_META.new;
                return (
                  <div key={o.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold text-sm text-stone-900">
                        {o.crop_name} — {o.variety_type}
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                        {o.status === 'new' ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                        {st.label}
                      </span>
                    </div>
                    <div className="text-xs text-stone-700">
                      Farmer: <strong>{o.farmer_name}</strong> ({o.farmer_location}) • Requested:{' '}
                      <strong>{o.requested_quantity} {o.unit}</strong> • Offer:{' '}
                      <strong>₹{Number(o.offered_price).toLocaleString('en-IN')}/{o.unit}</strong>
                    </div>
                    {o.farmer_reply && (
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                        <strong>Farmer Response:</strong> {o.farmer_reply}
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-stone-400">{new Date(o.created_at).toLocaleString()}</span>
                      <a
                        href={`tel:${o.farmer_phone}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        <Phone className="h-3 w-3" /> Call {o.farmer_phone}
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* TAB: BROWSE FARMER CROP YIELDS */
        <div className="space-y-5">
          {/* All-India Crop Category Filter */}
          <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCropCategory('');
                  setVarietyFilter('');
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                  cropCategory === '' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                All Indian Crops
              </button>
              {CROP_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCropCategory(c.id);
                    setVarietyFilter('');
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                    cropCategory === c.id
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-emerald-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              {activeCategoryMeta && (
                <select
                  value={varietyFilter}
                  onChange={(e) => setVarietyFilter(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">All {activeCategoryMeta.label} Varieties</option>
                  {activeCategoryMeta.varieties.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              )}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Sona Masoori, Teja S-17, FCV Tobacco, Kadiri-6, farmer name or village..."
                  className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                In-Stock Only
              </label>
              <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800">
                Search
              </button>
            </form>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-stone-500">Loading farmer crop yields...</div>
          ) : yields.length === 0 ? (
            <div className="rounded-3xl bg-white border border-stone-200 p-8 text-center text-xs text-stone-500">
              No crop yield listings match these filters right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {yields.map((y) => (
                <div key={y.id} className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        {y.crop_name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          y.is_available && y.quantity > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {y.is_available && y.quantity > 0 ? `${y.quantity} ${y.unit} Available` : 'Sold Out'}
                      </span>
                    </div>

                    {y.photos?.[0] && (
                      <img
                        src={y.photos[0]}
                        alt={y.variety_type}
                        className="h-40 w-full rounded-2xl object-cover border border-stone-200"
                      />
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-base font-extrabold text-stone-900">{y.variety_type}</h4>
                      {y.video_url && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          <Video className="h-3 w-3" /> Video
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between rounded-2xl bg-stone-50 border border-stone-200 px-3.5 py-2">
                      <span className="text-xs font-semibold text-stone-600">Asking Rate</span>
                      <span className="text-base font-extrabold text-emerald-800">
                        ₹{Number(y.price_per_unit || 0).toLocaleString('en-IN')} / {y.unit}
                      </span>
                    </div>

                    {y.quality_grade && <div className="text-xs font-semibold text-amber-800">★ {y.quality_grade}</div>}
                    {y.description && <p className="text-xs text-stone-600 line-clamp-2">{y.description}</p>}
                    <div className="text-xs text-stone-500">
                      🧑‍🌾 <strong>{y.farmer_name}</strong> • {y.location_name}
                      {y.distance_km !== null && ` (${y.distance_km} km away)`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedYield(y);
                      setOfferQty(Math.min(10, Number(y.quantity || 1)));
                      setOfferPrice(String(y.price_per_unit || ''));
                      setNeedsTransport(true);
                      setOfferMsg('');
                    }}
                    className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800"
                  >
                    Inspect Samples &amp; Buy Yield
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Inspect Crop Samples & Send Buy Offer Modal */}
      {selectedYield && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-stone-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between bg-emerald-800 px-6 py-4 text-white">
              <div>
                <div className="text-[11px] font-bold uppercase text-amber-300">{selectedYield.crop_name}</div>
                <h3 className="text-lg font-extrabold">{selectedYield.variety_type}</h3>
              </div>
              <button type="button" onClick={() => setSelectedYield(null)} className="rounded-lg p-1.5 hover:bg-emerald-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto">
              {selectedYield.photos?.length > 0 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {selectedYield.photos.map((url, idx) => (
                    <img key={idx} src={url} alt={`Sample ${idx + 1}`} className="h-44 rounded-2xl object-cover border border-stone-200 shrink-0" />
                  ))}
                </div>
              )}

              {selectedYield.video_url && (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-stone-700">Farmer Crop Sample Video:</div>
                  {selectedYield.video_url.startsWith('/api/') || /\.(mp4|webm|mov)(\?|$)/i.test(selectedYield.video_url) ? (
                    <video src={selectedYield.video_url} controls className="w-full max-h-60 rounded-2xl bg-black" />
                  ) : (
                    <a
                      href={selectedYield.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Sample Video Link
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-stone-500 font-semibold">Stock Available</div>
                  <div className="text-sm font-extrabold text-stone-900">{selectedYield.quantity} {selectedYield.unit}</div>
                </div>
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-stone-500 font-semibold">Asking Price</div>
                  <div className="text-sm font-extrabold text-emerald-800">₹{selectedYield.price_per_unit}/{selectedYield.unit}</div>
                </div>
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-stone-500 font-semibold">Grade</div>
                  <div className="text-xs font-bold text-stone-900">{selectedYield.quality_grade || 'Standard'}</div>
                </div>
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-stone-500 font-semibold">Harvest Date</div>
                  <div className="text-xs font-bold text-stone-900">{selectedYield.harvest_date || 'Recent'}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-emerald-950">
                  <div className="font-extrabold">Farmer: {selectedYield.farmer_name}</div>
                  <div>📍 {selectedYield.location_name}</div>
                </div>
                <a
                  href={`tel:${selectedYield.contact_number}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Phone className="h-3.5 w-3.5" /> Call {selectedYield.contact_number}
                </a>
              </div>

              <form onSubmit={submitOffer} className="rounded-2xl border border-stone-200 p-4 space-y-3">
                <div className="text-xs font-extrabold text-stone-900">Send Purchase Offer to Farmer</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Quantity ({selectedYield.unit}) *
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      required
                      value={offerQty}
                      onChange={(e) => setOfferQty(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Your Offer Rate (₹ / {selectedYield.unit}) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="checkbox"
                    checked={needsTransport}
                    onChange={(e) => setNeedsTransport(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  Buyer will arrange pickup / lorry transport from farm
                </label>
                <input
                  value={offerMsg}
                  onChange={(e) => setOfferMsg(e.target.value)}
                  placeholder="Message to farmer (weighing, moisture check, payment terms)..."
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
                >
                  <Send className="h-3.5 w-3.5" /> Send Purchase Offer (Alerts Farmer)
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
