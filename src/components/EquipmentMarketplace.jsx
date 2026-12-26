import React, { useEffect, useState } from 'react';
import {
  Tractor,
  Plus,
  Search,
  Upload,
  Video,
  Image as ImageIcon,
  Phone,
  Send,
  CheckCircle2,
  X,
  Trash2,
  MapPin,
} from 'lucide-react';
import { apiFetch, uploadMediaToServer } from '../api';
import { EQUIPMENT_CATEGORIES, getEquipmentCategoryMeta } from '../cropCatalog';
import IndiaLocationPicker from './IndiaLocationPicker';
import { VerificationBadges } from './AccountBadges';
import { useBackHandler } from '../backNav';

export default function EquipmentMarketplace({ user, location }) {
  const [items, setItems] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPostForm, setShowPostForm] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState(''); // '' | 'first_hand' | 'second_hand'
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);

  useBackHandler(showPostForm, () => setShowPostForm(false));
  useBackHandler(Boolean(selectedItem), () => setSelectedItem(null));
  const [buyQty, setBuyQty] = useState(1);
  const [offerPrice, setOfferPrice] = useState('');
  const [buyMessage, setBuyMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const defaultCat = EQUIPMENT_CATEGORIES[0];
  const [form, setForm] = useState({
    category: defaultCat.id,
    sub_type: defaultCat.items[0],
    title: '',
    brand_or_breed: '',
    condition: 'second_hand',
    price: '',
    negotiable: true,
    quantity: 1,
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
    loadAll();
  }, [categoryFilter, conditionFilter, location?.lat, location?.lng]);

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ...(location?.lat ? { lat: String(location.lat), lng: String(location.lng) } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
        ...(conditionFilter ? { condition: conditionFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const [eqRes, inqRes] = await Promise.all([
        apiFetch(`/api/equipment?${qs.toString()}`),
        apiFetch('/api/equipment/inquiries/my').catch(() => ({ incoming: [], outgoing: [] })),
      ]);
      setItems(eqRes.items || []);
      setIncoming(inqRes.incoming || []);
      setOutgoing(inqRes.outgoing || []);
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

  async function handlePhotoUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const uploaded = [];
      for (const file of files.slice(0, 6)) {
        const res = await uploadMediaToServer(file);
        uploaded.push(res.url);
      }
      setForm((p) => ({ ...p, photos: [...p.photos, ...uploaded].slice(0, 6) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handleRemovePhoto(idx) {
    setForm((p) => ({ ...p, photos: p.photos.filter((_, i) => i !== idx) }));
  }

  async function handleVideoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    try {
      const res = await uploadMediaToServer(file);
      setForm((p) => ({ ...p, video_url: res.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleCreateListing(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/api/equipment', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          price: Number(form.price),
          quantity: Number(form.quantity),
        }),
      });
      setItems((prev) => [res.item, ...prev]);
      setShowPostForm(false);
      setForm((p) => ({ ...p, title: '', brand_or_breed: '', price: '', description: '', photos: [], video_url: '' }));
      flash('Farming product / livestock listed live!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/api/equipment/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      flash('Listing deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBuyRequest(e) {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      const res = await apiFetch(`/api/equipment/${selectedItem.id}/inquire`, {
        method: 'POST',
        body: JSON.stringify({
          requested_quantity: buyQty,
          offered_price: offerPrice !== '' ? Number(offerPrice) : selectedItem.price,
          message: buyMessage || `Interested in buying ${selectedItem.title}`,
        }),
      });
      setOutgoing((prev) => [res.inquiry, ...prev]);
      setSelectedItem(null);
      setBuyMessage('');
      setOfferPrice('');
      flash('Buy request sent! Seller has been notified immediately.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSellerReply(inq, status) {
    try {
      const res = await apiFetch(`/api/equipment/inquiries/${inq.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          seller_reply: (replyDrafts[inq.id] || '').trim() || inq.seller_reply || '',
        }),
      });
      setIncoming((prev) => prev.map((x) => (x.id === inq.id ? res.inquiry : x)));
      setReplyDrafts((p) => ({ ...p, [inq.id]: '' }));
      flash(`Reply sent to ${inq.buyer_name}!`);
    } catch (err) {
      setError(err.message);
    }
  }

  const activeCatMeta = getEquipmentCategoryMeta(form.category);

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

      {/* Header + Filter Bar */}
      <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Tractor className="h-5 w-5 text-emerald-700" />
              First-Hand &amp; Second-Hand Farming Products, Machinery &amp; Livestock
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Buy or sell tractors, tractor gadgets, water pumps, irrigation pipes, cows, buffaloes, bull carts, and farm tools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPostForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            {showPostForm ? 'Close Form' : 'Sell New / Used Farm Product'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['', 'All Conditions'],
            ['first_hand', '✨ First-Hand (Brand New)'],
            ['second_hand', '♻️ Second-Hand (Used)'],
          ].map(([val, label]) => (
            <button
              key={val || 'all'}
              type="button"
              onClick={() => setConditionFilter(val)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition ${
                conditionFilter === val
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`rounded-full px-3 py-1 text-[11px] font-bold border ${
              categoryFilter === '' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            All Items
          </button>
          {EQUIPMENT_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryFilter(c.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold border ${
                categoryFilter === c.id
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-400'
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
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tractor, water pump, HDPE pipe, cow, buffalo, bull cart..."
              className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
            Search
          </button>
        </form>
      </div>

      {/* Sell / List Equipment Form */}
      {showPostForm && (
        <form onSubmit={handleCreateListing} className="rounded-3xl bg-white border border-emerald-300 p-4 shadow-md space-y-3.5">
          <h4 className="text-sm font-extrabold text-emerald-950">List Farming Equipment, Irrigation Item, or Livestock</h4>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Condition *</label>
              <select
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
              >
                <option value="first_hand">First-Hand (Brand New)</option>
                <option value="second_hand">Second-Hand (Used)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => {
                  const meta = getEquipmentCategoryMeta(e.target.value);
                  setForm({ ...form, category: meta.id, sub_type: meta.items[0] || '' });
                }}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
              >
                {EQUIPMENT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Product / Animal Type</label>
              <select
                value={form.sub_type}
                onChange={(e) => setForm({ ...form, sub_type: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
              >
                {activeCatMeta.items.map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Title / Model Name *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Mahindra 575 Tractor / Kirloskar 5HP Pump / Murrah Buffalo"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Brand / Breed</label>
              <input
                value={form.brand_or_breed}
                onChange={(e) => setForm({ ...form, brand_or_breed: e.target.value })}
                placeholder="e.g., John Deere / Gir / Jain"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Price (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Quantity Available</label>
              <input
                type="number"
                min="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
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
          </div>

          <IndiaLocationPicker
            mode="card"
            title="Item Location (Live GPS or State → District → Village)"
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

          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-3">
            <div className="flex flex-wrap gap-3 items-center">
              <label className="cursor-pointer rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 inline-flex items-center gap-1">
                <ImageIcon className="h-3.5 w-3.5" />
                {uploadingPhoto ? 'Uploading...' : `Upload Photos (${form.photos.length}/6)`}
                <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
              </label>
              <label className="cursor-pointer rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 inline-flex items-center gap-1">
                <Video className="h-3.5 w-3.5" />
                {uploadingVideo ? 'Uploading...' : 'Upload Sample Video (<=3 MB)'}
                <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={handleVideoUpload} />
              </label>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <input
                  type="checkbox"
                  checked={form.negotiable}
                  onChange={(e) => setForm({ ...form, negotiable: e.target.checked })}
                  className="h-4 w-4 accent-emerald-700"
                />
                Price Negotiable
              </label>
            </div>

            {form.photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {form.photos.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative inline-block">
                    <img
                      src={url}
                      alt={`Product preview ${idx + 1}`}
                      className="h-16 w-16 rounded-xl object-cover border border-stone-300 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  value={form.video_url}
                  onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                  placeholder="Or paste equipment / livestock demo video link (YouTube / Drive / MP4)"
                  className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                />
                {form.video_url && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, video_url: '' }))}
                    className="rounded-lg bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-200"
                  >
                    Remove Video
                  </button>
                )}
              </div>
              {form.video_url && form.video_url.startsWith('/api/') && (
                <video
                  src={form.video_url}
                  controls
                  className="w-full max-h-44 rounded-xl bg-black border border-stone-300"
                />
              )}
            </div>
          </div>

          <textarea
            rows="2"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Age, condition, warranty, milk capacity (for cow/buffalo), pipe length/HP details..."
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />

          <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
            Publish Equipment / Livestock Listing
          </button>
        </form>
      )}

      {/* Marketplace Cards */}
      {loading ? (
        <div className="py-10 text-center text-xs text-stone-500">Loading farming equipment &amp; livestock...</div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200 p-8 text-center text-xs text-stone-500">
          No matching farming products found. Try clearing filters or post a new listing!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((it) => {
            const catMeta = getEquipmentCategoryMeta(it.category);
            const isMine = it.seller_id === user.id;
            return (
              <div key={it.id} className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        it.condition === 'first_hand'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {it.condition === 'first_hand' ? '✨ First-Hand (New)' : '♻️ Second-Hand (Used)'}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-bold text-stone-700">
                      {catMeta.label}
                    </span>
                  </div>

                  {it.photos?.[0] ? (
                    <img src={it.photos[0]} alt={it.title} className="h-44 w-full rounded-2xl object-cover border border-stone-200" />
                  ) : (
                    <div className="h-44 w-full rounded-2xl border border-dashed border-stone-300 bg-gradient-to-br from-stone-50 to-emerald-50/50 flex flex-col items-center justify-center text-stone-400 gap-1.5">
                      <Tractor className="h-8 w-8 text-emerald-700/40" />
                      <span className="text-[11px] font-semibold">{catMeta.label}</span>
                    </div>
                  )}
                  {(it.photos?.length > 1 || it.video_url) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {it.photos?.length > 1 && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800 inline-flex items-center gap-1">
                          <ImageIcon className="h-3 w-3" /> {it.photos.length} Photos
                        </span>
                      )}
                      {it.video_url && (
                        <span className="rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-800 inline-flex items-center gap-1">
                          <Video className="h-3 w-3" /> Video Sample
                        </span>
                      )}
                    </div>
                  )}

                  <h4 className="text-sm font-extrabold text-stone-900">{it.title}</h4>
                  <div className="text-xs text-stone-500">
                    {it.sub_type} {it.brand_or_breed ? `• ${it.brand_or_breed}` : ''}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-stone-50 border border-stone-200 px-3 py-2">
                    <span className="text-base font-extrabold text-emerald-800">
                      ₹{Number(it.price).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] font-bold text-stone-600">
                      {it.negotiable ? 'Negotiable' : 'Fixed'} • Qty: {it.quantity}
                    </span>
                  </div>
                  {it.description && <p className="text-xs text-stone-600 line-clamp-2">{it.description}</p>}
                  <div className="text-[11px] text-stone-500 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-emerald-700" />
                      {it.seller_name} • {it.location_name}
                      {it.distance_km !== null && ` (${it.distance_km} km)`}
                    </span>
                    <VerificationBadges
                      compact
                      adminVerified={Boolean(it.seller_admin_verified)}
                      emailVerified={Boolean(it.seller_email_verified)}
                      phoneVerified={Boolean(it.seller_phone_verified)}
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <a
                    href={`tel:${it.contact_number}`}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-700" /> Call
                  </a>
                  {isMine ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(it.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove My Listing
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItem(it);
                        setBuyQty(1);
                        setOfferPrice(String(it.price));
                        setBuyMessage('');
                      }}
                      className="flex-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      Buy / Inspect Media &amp; Offer
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Incoming Seller Requests & My Outgoing Requests */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <div className="grid grid-cols-1 gap-4">
          {outgoing.length > 0 && (
            <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-extrabold text-stone-900">My Equipment / Livestock Buy Requests ({outgoing.length})</h4>
              {outgoing.map((o) => (
                <div key={o.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>{o.item_title}</span>
                    <span className="uppercase text-emerald-800">{o.status}</span>
                  </div>
                  <div className="text-stone-600">
                    Seller: {o.seller_name} ({o.seller_phone}) • Offer: ₹{Number(o.offered_price).toLocaleString('en-IN')}
                  </div>
                  {o.seller_reply && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2 text-emerald-950">
                      <strong>Seller Reply:</strong> {o.seller_reply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {incoming.length > 0 && (
            <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-extrabold text-stone-900">Incoming Requests on My Listings ({incoming.length})</h4>
              {incoming.map((inq) => (
                <div key={inq.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs space-y-2">
                  <div className="flex justify-between font-bold">
                    <span>{inq.item_title} — {inq.buyer_name}</span>
                    <span className="uppercase text-sky-800">{inq.status}</span>
                  </div>
                  <div className="text-stone-600">{inq.message} • Call: {inq.buyer_phone}</div>
                  <input
                    value={replyDrafts[inq.id] ?? ''}
                    onChange={(e) => setReplyDrafts((p) => ({ ...p, [inq.id]: e.target.value }))}
                    placeholder="Reply to buyer..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => handleSellerReply(inq, 'accepted')} className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white">Accept</button>
                    <button type="button" onClick={() => handleSellerReply(inq, 'completed')} className="rounded-lg bg-green-800 px-2.5 py-1 font-bold text-white">Sold</button>
                    <button type="button" onClick={() => handleSellerReply(inq, 'responded')} className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-bold">Send Reply</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detail & Buy Offer Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl bg-white shadow-2xl border border-stone-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between bg-emerald-800 px-6 py-4 text-white">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-200">
                  {selectedItem.condition === 'first_hand' ? 'First-Hand (New)' : 'Second-Hand (Used)'}
                </div>
                <h3 className="text-base font-extrabold">{selectedItem.title}</h3>
              </div>
              <button type="button" onClick={() => setSelectedItem(null)} className="rounded-lg p-1 hover:bg-emerald-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto">
              {selectedItem.photos?.length > 0 && (
                <div className="flex gap-2 overflow-x-auto">
                  {selectedItem.photos.map((url, idx) => (
                    <img key={idx} src={url} alt={selectedItem.title} className="h-44 rounded-2xl object-cover border border-stone-200" />
                  ))}
                </div>
              )}
              {selectedItem.video_url && (
                selectedItem.video_url.startsWith('/api/') || /\.(mp4|webm|mov)(\?|$)/i.test(selectedItem.video_url) ? (
                  <video src={selectedItem.video_url} controls className="w-full max-h-56 rounded-2xl bg-black border border-stone-200" />
                ) : (
                  <a
                    href={selectedItem.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100"
                  >
                    <Video className="h-4 w-4 text-sky-700" />
                    Watch Product Demo Video
                  </a>
                )
              )}
              <div className="text-sm font-extrabold text-emerald-800">
                Price: ₹{Number(selectedItem.price).toLocaleString('en-IN')} • Seller: {selectedItem.seller_name} ({selectedItem.contact_number})
              </div>
              {selectedItem.description && <p className="text-xs text-stone-700">{selectedItem.description}</p>}

              <form onSubmit={handleBuyRequest} className="space-y-3 border-t border-stone-200 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Quantity</label>
                    <input type="number" min="1" value={buyQty} onChange={(e) => setBuyQty(Number(e.target.value))} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Your Offer Price (₹)</label>
                    <input type="number" min="1" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold" />
                  </div>
                </div>
                <input
                  value={buyMessage}
                  onChange={(e) => setBuyMessage(e.target.value)}
                  placeholder="Ask seller about inspection, transport, or condition..."
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
                />
                <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300">
                  <Send className="h-3.5 w-3.5" /> Send Buy Request (Alerts Seller)
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
