import React, { useEffect, useState } from 'react';
import {
  Sprout,
  Upload,
  Video,
  Plus,
  Minus,
  Trash2,
  Phone,
  CheckCircle2,
  PackageCheck,
  X,
  Image as ImageIcon,
  MapPin,
} from 'lucide-react';
import { apiFetch, uploadMediaToServer } from '../api';
import { CROP_CATEGORIES, YIELD_UNITS, getCropCategoryMeta } from '../cropCatalog';
import IndiaLocationPicker from './IndiaLocationPicker';
import { VerificationBadges } from './AccountBadges';

const OFFER_STATUS_META = {
  new: { label: 'New Buyer Offer', cls: 'bg-sky-100 text-sky-800' },
  accepted: { label: 'Accepted', cls: 'bg-emerald-100 text-emerald-800' },
  ready: { label: 'Ready for Pickup', cls: 'bg-amber-100 text-amber-900' },
  completed: { label: 'Sold / Completed', cls: 'bg-green-100 text-green-900' },
  declined: { label: 'Declined', cls: 'bg-red-100 text-red-700' },
  responded: { label: 'Replied', cls: 'bg-emerald-100 text-emerald-800' },
};

export default function FarmerYieldSellPanel({ user, location }) {
  const [myYields, setMyYields] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});

  const defaultCat = CROP_CATEGORIES[0];
  const [form, setForm] = useState({
    crop_category: defaultCat.id,
    variety_type: defaultCat.varieties[0],
    custom_variety: '',
    quantity: 25,
    unit: defaultCat.defaultUnit,
    price_per_unit: '',
    quality_grade: '',
    harvest_date: '',
    description: '',
    photos: [],
    video_url: '',
    state: location?.state || '',
    district: location?.district || '',
    village: location?.village || '',
    pincode: location?.pincode || '',
    location_name: location?.label || user.location_name || 'Mangalagiri, Guntur',
    latitude: location?.lat || user.latitude || 16.4307,
    longitude: location?.lng || user.longitude || 80.5683,
    contact_number: user.phone || '',
    delivery_available: false,
  });

  useEffect(() => {
    if (location?.lat && location?.lng) {
      setForm((prev) => ({
        ...prev,
        state: location.state || prev.state,
        district: location.district || prev.district,
        village: location.village || prev.village,
        pincode: location.pincode || prev.pincode,
        location_name: location.label || prev.location_name,
        latitude: location.lat,
        longitude: location.lng,
      }));
    }
  }, [location?.lat, location?.lng, location?.label]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [yRes, oRes] = await Promise.all([
        apiFetch('/api/yields?mine=true'),
        apiFetch('/api/yields/offers/my'),
      ]);
      setMyYields(yRes.yields || []);
      setOffers(oRes.offers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  function handleCategoryChange(catId) {
    const meta = getCropCategoryMeta(catId);
    setForm((prev) => ({
      ...prev,
      crop_category: meta.id,
      variety_type: meta.varieties[0] || 'Other / Custom Variety',
      custom_variety: '',
      unit: meta.defaultUnit || prev.unit,
    }));
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const res = await uploadMediaToServer(file);
      setForm((prev) => ({ ...prev, photos: [...prev.photos, res.url] }));
      flash('Crop sample photo uploaded!');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleVideoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    setError('');
    try {
      const res = await uploadMediaToServer(file);
      setForm((prev) => ({ ...prev, video_url: res.url }));
      flash('Crop sample video uploaded!');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleCreateYield(e) {
    e.preventDefault();
    setError('');
    const catMeta = getCropCategoryMeta(form.crop_category);
    const finalVariety =
      form.variety_type === '__custom__' ? form.custom_variety.trim() : form.variety_type;
    if (!finalVariety) {
      setError('Please select or enter the specific crop variety name.');
      return;
    }

    try {
      const res = await apiFetch('/api/yields', {
        method: 'POST',
        body: JSON.stringify({
          crop_category: catMeta.id,
          crop_name: catMeta.label,
          variety_type: finalVariety,
          quantity: Number(form.quantity),
          unit: form.unit,
          price_per_unit: Number(form.price_per_unit || 0),
          quality_grade: form.quality_grade,
          harvest_date: form.harvest_date,
          description: form.description,
          photos: form.photos,
          video_url: form.video_url,
          location_name: form.location_name,
          latitude: form.latitude,
          longitude: form.longitude,
          contact_number: form.contact_number,
          delivery_available: form.delivery_available,
        }),
      });
      setMyYields((prev) => [res.yieldItem, ...prev]);
      setForm((prev) => ({
        ...prev,
        price_per_unit: '',
        quality_grade: '',
        description: '',
        photos: [],
        video_url: '',
      }));
      flash('Crop yield published! Registered Buyers & Merchants have been alerted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function adjustYieldStock(item, delta) {
    const nextQty = Math.max(0, Number(item.quantity || 0) + delta);
    try {
      const res = await apiFetch(`/api/yields/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity: nextQty, is_available: nextQty > 0 }),
      });
      setMyYields((prev) => prev.map((y) => (y.id === item.id ? res.yieldItem : y)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleYieldAvail(item) {
    try {
      const res = await apiFetch(`/api/yields/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_available: !item.is_available }),
      });
      setMyYields((prev) => prev.map((y) => (y.id === item.id ? res.yieldItem : y)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteYield(id) {
    try {
      await apiFetch(`/api/yields/${id}`, { method: 'DELETE' });
      setMyYields((prev) => prev.filter((y) => y.id !== id));
      flash('Yield listing removed.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function respondToOffer(offer, status, deductStock = false) {
    const reply = (replyDrafts[offer.id] || '').trim();
    try {
      const res = await apiFetch(`/api/yields/offers/${offer.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          farmer_reply: reply || offer.farmer_reply || '',
          deductStock,
        }),
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
      setReplyDrafts((prev) => ({ ...prev, [offer.id]: '' }));
      flash(`Response sent to ${offer.buyer_name}! Buyer notified immediately.`);
      if (deductStock) loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const activeCategoryMeta = getCropCategoryMeta(form.crop_category);

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-1 gap-4 items-start">
        {/* LEFT: Post New Crop Yield for Merchants */}
        <form
          onSubmit={handleCreateYield}
          className="rounded-3xl bg-white border border-stone-200 p-4 shadow-sm space-y-3.5"
        >
          <div className="border-b border-stone-200 pb-3">
            <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Sprout className="h-5 w-5 text-emerald-700" />
              Sell Crop Yield Directly to Buyers / Merchants
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Choose crop &amp; variety, enter available stock, upload sample photos &amp; video, and receive direct buyer offers.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Crop Category (All India) *</label>
              <select
                value={form.crop_category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
              >
                {CROP_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.teLabel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Specific Crop Variety *</label>
              <select
                value={form.variety_type}
                onChange={(e) => setForm({ ...form, variety_type: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
              >
                {activeCategoryMeta.varieties.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
                <option value="__custom__">+ Other / Custom Variety Name</option>
              </select>
            </div>
          </div>

          {form.variety_type === '__custom__' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Enter Specific Variety Name *</label>
              <input
                required
                value={form.custom_variety}
                onChange={(e) => setForm({ ...form, custom_variety: e.target.value })}
                placeholder="e.g., BPT-2270, Desi Red Chilli, FCV Special..."
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Stock Qty *</label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Unit *</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-semibold"
              >
                {YIELD_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Price / {form.unit} (₹) *</label>
              <input
                type="number"
                min="0"
                required
                value={form.price_per_unit}
                onChange={(e) => setForm({ ...form, price_per_unit: e.target.value })}
                placeholder="e.g. 2450"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Quality Grade / Moisture</label>
              <input
                value={form.quality_grade}
                onChange={(e) => setForm({ ...form, quality_grade: e.target.value })}
                placeholder="e.g., Grade A, 12% moisture"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Harvest Date</label>
              <input
                type="date"
                value={form.harvest_date}
                onChange={(e) => setForm({ ...form, harvest_date: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Yield Sample Photos */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                Yield Sample Photos ({form.photos.length})
              </span>
              <label className="cursor-pointer rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 inline-flex items-center gap-1">
                <Upload className="h-3 w-3" />
                {uploadingPhoto ? 'Uploading...' : 'Add Sample Photo'}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            </div>
            {form.photos.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pt-1">
                {form.photos.map((url, idx) => (
                  <div key={idx} className="relative shrink-0">
                    <img src={url} alt={`Sample ${idx + 1}`} className="h-16 w-20 rounded-xl object-cover border border-stone-300" />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, photos: p.photos.filter((_, i) => i !== idx) }))}
                      className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Yield Sample Video */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <Video className="h-3.5 w-3.5 text-emerald-700" />
                Yield Sample Video (Up to 3 MB or Link)
              </span>
              <label className="cursor-pointer rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 inline-flex items-center gap-1">
                <Upload className="h-3 w-3" />
                {uploadingVideo ? 'Uploading...' : 'Upload Video'}
                <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={handleVideoUpload} />
              </label>
            </div>
            <input
              value={form.video_url}
              onChange={(e) => setForm({ ...form, video_url: e.target.value })}
              placeholder="Or paste sample video URL (MP4 / Google Drive / YouTube)..."
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
            />
            {form.video_url && form.video_url.startsWith('/api/') && (
              <video src={form.video_url} controls className="w-full max-h-40 rounded-xl border border-stone-300 bg-black" />
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Contact Phone *</label>
            <input
              required
              value={form.contact_number}
              onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
          </div>

          <IndiaLocationPicker
            mode="card"
            title="Harvest / Pickup Location (State → District → Village)"
            value={{
              state: form.state,
              district: form.district,
              village: form.village,
              pincode: form.pincode,
              label: form.location_name,
              lat: form.latitude,
              lng: form.longitude,
            }}
            onChange={(loc) =>
              setForm((prev) => ({
                ...prev,
                state: loc.state || '',
                district: loc.district || '',
                village: loc.village || '',
                pincode: loc.pincode || '',
                location_name: loc.label || prev.location_name,
                latitude: loc.lat,
                longitude: loc.lng,
              }))
            }
          />

          <textarea
            rows="2"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Packing size, moisture details, loading availability..."
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />

          <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
            <input
              type="checkbox"
              checked={form.delivery_available}
              onChange={(e) => setForm({ ...form, delivery_available: e.target.checked })}
              className="h-4 w-4 accent-emerald-700"
            />
            Local transport / delivery support available
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800"
          >
            Publish Crop Yield for Buyers &amp; Merchants
          </button>
        </form>

        {/* RIGHT: My Listed Yields + Incoming Buyer Offers */}
        <div className="space-y-4">
          {/* Buyer Offers Received */}
          <div className="rounded-3xl bg-white border border-stone-200 p-4 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">
                Buyer / Merchant Offers Received ({offers.filter((o) => o.status === 'new').length} new)
              </h3>
              <button
                type="button"
                onClick={loadData}
                className="rounded-xl border border-stone-300 px-3 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
              >
                Refresh
              </button>
            </div>

            {offers.length === 0 ? (
              <p className="text-xs text-stone-500">
                No merchant offers yet. Publish your crop yield with sample photos/videos and buyers will be alerted!
              </p>
            ) : (
              <div className="space-y-3">
                {offers.map((o) => {
                  const st = OFFER_STATUS_META[o.status] || OFFER_STATUS_META.new;
                  return (
                    <div key={o.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-stone-900">{o.buyer_name}</span>
                          <span className="text-xs text-stone-500">({o.buyer_location || 'Merchant'})</span>
                          <VerificationBadges
                            compact
                            adminVerified={Boolean(o.buyer_admin_verified)}
                            emailVerified={Boolean(o.buyer_email_verified)}
                            phoneVerified={Boolean(o.buyer_phone_verified)}
                          />
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                      </div>
                      <div className="text-xs font-bold text-emerald-900">
                        {o.crop_name} — {o.variety_type} • Wants: {o.requested_quantity} {o.unit} • Offered: ₹
                        {Number(o.offered_price || o.asking_price || 0).toLocaleString('en-IN')}/{o.unit}
                      </div>
                      {o.message && <p className="text-xs text-stone-700">{o.message}</p>}
                      {o.farmer_reply && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
                          <strong>Your Reply Sent:</strong> {o.farmer_reply}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={`tel:${o.buyer_phone}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                        >
                          <Phone className="h-3 w-3" /> Call {o.buyer_phone}
                        </a>
                        <span className="text-[10px] text-stone-400">{new Date(o.created_at).toLocaleString()}</span>
                      </div>
                      <div className="space-y-2 pt-2 border-t border-stone-200">
                        <input
                          value={replyDrafts[o.id] ?? ''}
                          onChange={(e) => setReplyDrafts((p) => ({ ...p, [o.id]: e.target.value }))}
                          placeholder="Write reply to merchant (pickup date, final rate, loading location)..."
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => respondToOffer(o, 'accepted')}
                            className="rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                          >
                            Accept Offer
                          </button>
                          <button
                            type="button"
                            onClick={() => respondToOffer(o, 'ready')}
                            className="rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-stone-950 hover:bg-amber-300"
                          >
                            Ready for Pickup
                          </button>
                          <button
                            type="button"
                            onClick={() => respondToOffer(o, 'completed', true)}
                            className="inline-flex items-center gap-1 rounded-xl bg-green-800 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-green-900"
                          >
                            <PackageCheck className="h-3 w-3" /> Sold &amp; Deduct Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => respondToOffer(o, 'declined')}
                            className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-50"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Listed Crop Yields */}
          <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-stone-900">
              My Listed Crop Yields &amp; Stock ({myYields.length})
            </h3>
            {loading ? (
              <p className="text-xs text-stone-500">Loading your crop listings...</p>
            ) : myYields.length === 0 ? (
              <p className="text-xs text-stone-500">You have not listed any crop yield yet.</p>
            ) : (
              <div className="space-y-3">
                {myYields.map((y) => (
                  <div
                    key={y.id}
                    className="rounded-2xl border border-stone-200 bg-stone-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      {y.photos?.[0] && (
                        <img src={y.photos[0]} alt={y.variety_type} className="h-16 w-16 rounded-xl object-cover border border-stone-200 shrink-0" />
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            {y.crop_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleYieldAvail(y)}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              y.is_available && y.quantity > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {y.is_available && y.quantity > 0 ? 'Available for Buyers' : 'Sold Out'}
                          </button>
                          {y.video_url && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                              Sample Video Attached
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-stone-900">{y.variety_type}</div>
                        <div className="text-xs text-stone-600">
                          Stock: <strong>{y.quantity} {y.unit}</strong> • Price:{' '}
                          <strong>₹{Number(y.price_per_unit || 0).toLocaleString('en-IN')}/{y.unit}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <div className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => adjustYieldStock(y, -5)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-100 text-stone-800 hover:bg-stone-200"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2 text-xs font-extrabold">{y.quantity}</span>
                        <button
                          type="button"
                          onClick={() => adjustYieldStock(y, 5)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteYield(y.id)}
                        className="rounded-xl border border-stone-200 bg-white p-2 text-stone-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
