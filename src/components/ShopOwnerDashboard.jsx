import React, { useEffect, useState } from 'react';
import {
  Store,
  Plus,
  Minus,
  Barcode,
  Upload,
  CheckCircle2,
  MapPin,
  Phone,
  Trash2,
  Send,
  PackageCheck,
  Image as ImageIcon,
  Video,
  Edit3,
  MessageSquare,
} from 'lucide-react';
import { apiFetch, CATEGORY_META, REGIONAL_PRESETS, uploadImageToServer, uploadMediaToServer } from '../api';
import { useLanguage } from '../i18n';
import BarcodeScannerModal from './BarcodeScannerModal';
import EquipmentMarketplace from './EquipmentMarketplace';

export default function ShopOwnerDashboard({ user, navSignal }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState('inventory'); // 'inventory' | 'profile' | 'inquiries'
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Shop Profile state
  const [profileForm, setProfileForm] = useState({
    shop_name: '',
    contact_number: user.phone || '',
    whatsapp_number: user.phone || '',
    address: '',
    city: '',
    district: '',
    pincode: '',
    latitude: user.latitude || 16.4307,
    longitude: user.longitude || 80.5683,
    delivery_available: true,
    delivery_notes: '',
    photos: [],
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingProductPhoto, setUploadingProductPhoto] = useState(false);
  const [uploadingProductVideo, setUploadingProductVideo] = useState(false);

  const emptyProductForm = (category = 'fertilizers') => ({
    barcode: '',
    name: '',
    brand: '',
    category,
    net_weight: '',
    price: '',
    quantity: 10,
    dosage: '',
    description: '',
    image_url: '',
    photos: [],
    video_url: '',
    is_published: true,
  });

  // Add Product state
  const [showScanner, setShowScanner] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('all');
  const [productForm, setProductForm] = useState(() => emptyProductForm());
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    loadShopData();
  }, []);

  useEffect(() => {
    if (!navSignal?.nonce) return;
    if (['inquiries', 'inventory', 'equipment'].includes(navSignal.tab)) {
      setTab(navSignal.tab);
    }
    loadShopData();
  }, [navSignal?.nonce]);

  async function loadShopData() {
    setLoading(true);
    try {
      const data = await apiFetch('/api/shop/my');
      setShop(data.shop);
      setProducts(data.products || []);
      setInquiries(data.inquiries || []);
      if (data.shop) {
        setProfileForm({
          shop_name: data.shop.shop_name || '',
          contact_number: data.shop.contact_number || '',
          whatsapp_number: data.shop.whatsapp_number || '',
          address: data.shop.address || '',
          city: data.shop.city || '',
          district: data.shop.district || '',
          pincode: data.shop.pincode || '',
          latitude: data.shop.latitude ?? 16.4307,
          longitude: data.shop.longitude ?? 80.5683,
          delivery_available: Boolean(data.shop.delivery_available),
          delivery_notes: data.shop.delivery_notes || '',
          photos: data.shop.photos || [],
        });
      } else {
        setTab('profile');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function persistPhotosImmediately(nextPhotos) {
    if (!shop) return;
    try {
      const res = await apiFetch('/api/shop/my', {
        method: 'PUT',
        body: JSON.stringify({
          ...profileForm,
          photos: nextPhotos,
        }),
      });
      setShop(res.shop);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const res = await uploadImageToServer(file);
      const nextPhotos = [...profileForm.photos, res.url];
      setProfileForm((prev) => ({ ...prev, photos: nextPhotos }));
      if (shop) {
        await persistPhotosImmediately(nextPhotos);
        showToast('Shop photo uploaded and published for farmers!');
      } else {
        showToast('Shop photo uploaded! Fill in your shop details and click Save.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemoveShopPhoto(idx) {
    const nextPhotos = profileForm.photos.filter((_, i) => i !== idx);
    setProfileForm((prev) => ({ ...prev, photos: nextPhotos }));
    if (shop) {
      await persistPhotosImmediately(nextPhotos);
      showToast('Shop photo removed.');
    }
  }

  async function handleProductPhotoUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingProductPhoto(true);
    setError('');
    try {
      const uploadedUrls = [];
      for (const file of files.slice(0, 6)) {
        const res = await uploadImageToServer(file);
        uploadedUrls.push(res.url);
      }
      setProductForm((prev) => {
        const existing = Array.isArray(prev.photos) ? prev.photos : [];
        const merged = [...existing, ...uploadedUrls].filter(Boolean).slice(0, 6);
        return {
          ...prev,
          photos: merged,
          image_url: prev.image_url || merged[0] || '',
        };
      });
      showToast(`Uploaded ${uploadedUrls.length} product image(s)!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingProductPhoto(false);
    }
  }

  function handleRemoveProductPhoto(idx) {
    setProductForm((prev) => {
      const nextPhotos = (prev.photos || []).filter((_, i) => i !== idx);
      const removedUrl = (prev.photos || [])[idx];
      return {
        ...prev,
        photos: nextPhotos,
        image_url: prev.image_url === removedUrl ? nextPhotos[0] || '' : prev.image_url,
      };
    });
  }

  async function handleProductVideoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingProductVideo(true);
    setError('');
    try {
      const res = await uploadMediaToServer(file);
      setProductForm((prev) => ({ ...prev, video_url: res.url }));
      showToast('Product demo video uploaded!');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingProductVideo(false);
    }
  }

  async function handleQuickCardImageUpload(product, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const uploaded = await uploadImageToServer(file);
      const res = await apiFetch(`/api/shop/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({ image_url: uploaded.url }),
      });
      setProducts((prev) => prev.map((item) => (item.id === product.id ? res.product : item)));
      showToast(`Updated image for ${product.name}!`);
    } catch (err) {
      setError(err.message);
    }
  }

  function detectShopGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProfileForm((p) => ({
          ...p,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        }));
        showToast('Shop GPS coordinates updated!');
      },
      () => setError('Could not read GPS location. Select a preset or enter coordinates manually.')
    );
  }

  async function saveShopProfile(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/api/shop/my', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      setShop(res.shop);
      showToast('Shop profile & photos saved! Visible to nearby farmers.');
      setTab('inventory');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleBarcodeDetected(barcode, catalogProduct) {
    setShowScanner(false);
    if (catalogProduct) {
      setProductForm((prev) => ({
        ...prev,
        barcode,
        name: catalogProduct.name || '',
        brand: catalogProduct.brand || '',
        category: catalogProduct.category || 'fertilizers',
        net_weight: catalogProduct.net_weight || '',
        price: catalogProduct.mrp || '',
        quantity: 10,
        dosage: catalogProduct.dosage || '',
        description: catalogProduct.description || '',
        image_url: catalogProduct.image_url || prev.image_url || '',
        photos: catalogProduct.image_url
          ? [catalogProduct.image_url, ...(prev.photos || []).filter((u) => u !== catalogProduct.image_url)].slice(0, 6)
          : prev.photos || [],
        is_published: true,
      }));
      showToast(`Barcode matched: ${catalogProduct.name}. Adjust quantity and add!`);
    } else {
      setProductForm((prev) => ({
        ...prev,
        barcode,
      }));
      showToast(`Scanned new barcode ${barcode}. Enter product details to add it.`);
    }
  }

  async function lookupBarcodeInline() {
    if (!productForm.barcode.trim()) return;
    try {
      const res = await apiFetch(`/api/barcode/${encodeURIComponent(productForm.barcode.trim())}`);
      if (res.found) {
        handleBarcodeDetected(productForm.barcode.trim(), res.product);
      } else {
        showToast('New barcode — fill in the product details below.');
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        const res = await apiFetch(`/api/shop/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(productForm),
        });
        setProducts((prev) => prev.map((p) => (p.id === editingId ? res.product : p)));
        setEditingId(null);
        showToast('Product details updated!');
      } else {
        const res = await apiFetch('/api/shop/products', {
          method: 'POST',
          body: JSON.stringify(productForm),
        });
        setProducts((prev) => [res.product, ...prev]);
        showToast('Product added to shop inventory!');
      }
      setProductForm(emptyProductForm(productForm.category));
    } catch (err) {
      setError(err.message);
    }
  }

  async function adjustQuantity(product, delta) {
    const nextQty = Math.max(0, (product.quantity || 0) + delta);
    try {
      const res = await apiFetch(`/api/shop/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          quantity: nextQty,
          is_available: nextQty > 0,
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleAvailability(product) {
    try {
      const res = await apiFetch(`/api/shop/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_available: !product.is_available }),
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function publishAllProducts() {
    try {
      const res = await apiFetch('/api/shop/products/publish', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setProducts(res.products || []);
      showToast(res.message || 'All products saved and published to farmers!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteProduct(id) {
    try {
      await apiFetch(`/api/shop/products/${id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      showToast('Product removed.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function respondToFarmer(inq, nextStatus) {
    const replyText = (replyDrafts[inq.id] || '').trim();
    try {
      const res = await apiFetch(`/api/shop/inquiries/${inq.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: nextStatus,
          owner_reply: replyText || inq.owner_reply || '',
        }),
      });
      setInquiries((prev) => prev.map((i) => (i.id === inq.id ? (res.inquiry || { ...i, status: nextStatus, owner_reply: replyText || i.owner_reply }) : i)));
      setReplyDrafts((prev) => ({ ...prev, [inq.id]: '' }));
      showToast(`Response sent to ${inq.farmer_name}! Farmer notified immediately.`);
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredProducts =
    activeCategoryFilter === 'all'
      ? products
      : products.filter((p) => p.category === activeCategoryFilter);

  if (loading) {
    return <div className="py-16 text-center text-stone-500">{t('loadingShop')}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {shop?.photos?.[0] ? (
            <img
              src={shop.photos[0]}
              alt={shop.shop_name}
              className="h-16 w-24 rounded-2xl object-cover border border-stone-200"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Store className="h-8 w-8" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-stone-900">
                {shop ? shop.shop_name : t('completeShopTitle')}
              </h2>
              {shop && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  {products.filter((p) => p.is_published).length} Published Products
                </span>
              )}
            </div>
            <p className="text-xs text-stone-600 mt-1">
              {shop
                ? `📍 ${shop.address}, ${shop.city} • 📞 ${shop.contact_number} • ${
                    shop.delivery_available ? '🚚 Delivery Available' : '🏪 Pickup Only'
                  }`
                : t('completeShopSub')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('inventory')}
            disabled={!shop}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'inventory'
                ? 'bg-emerald-700 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200 disabled:opacity-40'
            }`}
          >
            {t('tabInventory')} ({products.length})
          </button>
          <button
            onClick={() => setTab('profile')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'profile' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {t('tabProfile')}
          </button>
          <button
            onClick={() => setTab('inquiries')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'inquiries' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {t('tabInquiries')} ({inquiries.filter((i) => i.status === 'new').length})
          </button>
          <button
            onClick={() => setTab('equipment')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'equipment' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            🚜 {t('equipmentTab')}
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* TAB 1: SHOP PROFILE */}
      {tab === 'profile' && (
        <form onSubmit={saveShopProfile} className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-5">
          <div className="border-b border-stone-200 pb-3">
            <h3 className="text-lg font-extrabold text-stone-900">{t('shopRegTitle')}</h3>
            <p className="text-xs text-stone-500">{t('shopRegSub')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Shop Name *</label>
              <input
                required
                value={profileForm.shop_name}
                onChange={(e) => setProfileForm({ ...profileForm, shop_name: e.target.value })}
                placeholder="e.g., Sri Lakshmi Kisan Agro Kendra"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Contact Phone Number *</label>
              <input
                required
                value={profileForm.contact_number}
                onChange={(e) => setProfileForm({ ...profileForm, contact_number: e.target.value })}
                placeholder="Phone farmers can call"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">WhatsApp Number</label>
              <input
                value={profileForm.whatsapp_number}
                onChange={(e) => setProfileForm({ ...profileForm, whatsapp_number: e.target.value })}
                placeholder="Optional WhatsApp contact"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-stone-700 mb-1">Shop Full Address *</label>
              <input
                required
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                placeholder="Door no, street, landmark"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Village / Town / City *</label>
              <input
                required
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                placeholder="e.g., Mangalagiri"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">District &amp; Pincode</label>
              <div className="flex gap-2">
                <input
                  value={profileForm.district}
                  onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })}
                  placeholder="District"
                  className="w-1/2 rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  value={profileForm.pincode}
                  onChange={(e) => setProfileForm({ ...profileForm, pincode: e.target.value })}
                  placeholder="PIN"
                  className="w-1/2 rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Location coordinates */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                <MapPin className="h-4 w-4 text-emerald-700" />
                Shop Map Location (Used to show nearby farmers)
              </div>
              <button
                type="button"
                onClick={detectShopGps}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                📍 Detect My Shop GPS
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={profileForm.latitude}
                  onChange={(e) => setProfileForm({ ...profileForm, latitude: Number(e.target.value) })}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={profileForm.longitude}
                  onChange={(e) => setProfileForm({ ...profileForm, longitude: Number(e.target.value) })}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REGIONAL_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setProfileForm({
                      ...profileForm,
                      city: p.label.split(',')[0],
                      latitude: p.lat,
                      longitude: p.lng,
                    })
                  }
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-emerald-500"
                >
                  Set {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Delivery & Photos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileForm.delivery_available}
                  onChange={(e) => setProfileForm({ ...profileForm, delivery_available: e.target.checked })}
                  className="h-4 w-4 rounded accent-emerald-700"
                />
                <span className="text-sm font-bold text-stone-800">Farm Delivery Available</span>
              </label>
              <input
                value={profileForm.delivery_notes}
                onChange={(e) => setProfileForm({ ...profileForm, delivery_notes: e.target.value })}
                placeholder="e.g., Free delivery within 10 km or Shop pickup timing"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-emerald-700" />
                  Shop Photos (Shown to Farmers)
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-200">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingPhoto ? 'Uploading...' : 'Upload Shop Photo'}
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </label>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {profileForm.photos.length === 0 && (
                  <p className="text-xs text-stone-500">Upload photos of your storefront or counter so farmers recognize your shop.</p>
                )}
                {profileForm.photos.map((url, idx) => (
                  <div key={idx} className="relative group">
                    <img src={url} alt="Shop" className="h-16 w-24 rounded-xl object-cover border border-stone-300" />
                    <button
                      type="button"
                      onClick={() => handleRemoveShopPhoto(idx)}
                      className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow hover:bg-emerald-800"
          >
            Save Shop Profile &amp; Continue to Products
          </button>
        </form>
      )}

      {/* TAB 2: INVENTORY & BARCODE SCANNING */}
      {tab === 'inventory' && shop && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Add Product + Barcode Scanner */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">
                {editingId ? 'Update Product Details' : 'Add Product to Shop'}
              </h3>
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-900 hover:bg-amber-300 shadow-xs"
              >
                <Barcode className="h-4 w-4" />
                Scan Barcode
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Product Barcode (Scan or Type)</label>
                <div className="flex gap-2">
                  <input
                    value={productForm.barcode}
                    onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })}
                    placeholder="e.g., 8901234567001"
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={lookupBarcodeInline}
                    className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    Auto-Fill
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Category *</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(CATEGORY_META).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProductForm({ ...productForm, category: key })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        productForm.category === key
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Product Name *</label>
                  <input
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    placeholder="e.g., Neem Coated Urea"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Brand / Company *</label>
                  <input
                    required
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    placeholder="e.g., IFFCO, Bayer, UPL"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Net Weight *</label>
                  <input
                    required
                    value={productForm.net_weight}
                    onChange={(e) => setProductForm({ ...productForm, net_weight: e.target.value })}
                    placeholder="e.g., 50 kg, 1 L, 250 ml"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Price (₹) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    placeholder="e.g., 450"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Product Photos & Video Upload */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                    Product Photos &amp; Demo Video (Optional)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200">
                      <Upload className="h-3 w-3" />
                      {uploadingProductPhoto
                        ? 'Uploading...'
                        : `Add Photos (${(productForm.photos || []).length}/6)`}
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleProductPhotoUpload} />
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50">
                      <Video className="h-3 w-3" />
                      {uploadingProductVideo ? 'Uploading...' : 'Add Video (<=3 MB)'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        onChange={handleProductVideoUpload}
                      />
                    </label>
                  </div>
                </div>

                <input
                  type="text"
                  value={productForm.image_url}
                  onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                  placeholder="Or paste primary product image URL (optional)"
                  className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />

                {((productForm.photos && productForm.photos.length > 0) || productForm.image_url) && (
                  <div className="flex flex-wrap gap-2">
                    {(productForm.photos && productForm.photos.length > 0
                      ? productForm.photos
                      : [productForm.image_url]
                    )
                      .filter(Boolean)
                      .map((url, idx) => (
                        <div key={`${url}-${idx}`} className="relative inline-block">
                          <img
                            src={url}
                            alt={`Product ${idx + 1}`}
                            className="h-16 w-16 rounded-xl object-cover border border-stone-300 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              productForm.photos?.length > 0
                                ? handleRemoveProductPhoto(idx)
                                : setProductForm((f) => ({ ...f, image_url: '' }))
                            }
                            className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={productForm.video_url}
                      onChange={(e) => setProductForm({ ...productForm, video_url: e.target.value })}
                      placeholder="Or paste product usage video link (YouTube / Drive / MP4)"
                      className="flex-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    {productForm.video_url && (
                      <button
                        type="button"
                        onClick={() => setProductForm((f) => ({ ...f, video_url: '' }))}
                        className="rounded-lg bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-200"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {productForm.video_url && productForm.video_url.startsWith('/api/') && (
                    <video
                      src={productForm.video_url}
                      controls
                      className="w-full max-h-40 rounded-xl bg-black border border-stone-300"
                    />
                  )}
                </div>
              </div>

              {/* Quantity with + and - controls */}
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-stone-800">Available Quantity in Shop</div>
                  <div className="text-[11px] text-stone-500">Use − and + buttons to set stock</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProductForm((f) => ({ ...f, quantity: Math.max(0, Number(f.quantity) - 1) }))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={productForm.quantity}
                    onChange={(e) => setProductForm({ ...productForm, quantity: Math.max(0, Number(e.target.value)) })}
                    className="w-16 rounded-xl border border-stone-300 bg-white py-1.5 text-center text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setProductForm((f) => ({ ...f, quantity: Number(f.quantity) + 1 }))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-600 bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Recommended Dosage / Usage</label>
                <input
                  value={productForm.dosage}
                  onChange={(e) => setProductForm({ ...productForm, dosage: e.target.value })}
                  placeholder="e.g., 2 ml per liter of water"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Product Description</label>
                <textarea
                  rows="2"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Key crop benefits and details"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-stone-700">
                <input
                  type="checkbox"
                  checked={productForm.is_published}
                  onChange={(e) => setProductForm({ ...productForm, is_published: e.target.checked })}
                  className="h-4 w-4 accent-emerald-700"
                />
                Publish immediately for farmers
              </label>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  {editingId ? 'Save Changes' : '+ Add Product'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setProductForm(emptyProductForm());
                    }}
                    className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-bold text-stone-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Right: Shop Product List + Save & Publish */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-extrabold text-stone-900">Your Shop Product List</h3>
                  <p className="text-xs text-stone-500">Adjust stock with + / − and publish so farmers can see live availability.</p>
                </div>
                <button
                  type="button"
                  onClick={publishAllProducts}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow hover:bg-emerald-800"
                >
                  <Send className="h-4 w-4" />
                  Save &amp; Publish Product List
                </button>
              </div>

              {/* Category Tabs */}
              <div className="flex flex-wrap gap-2 mb-4">
                {['all', 'fertilizers', 'pesticides', 'insecticides'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategoryFilter(cat)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                      activeCategoryFilter === cat
                        ? 'bg-emerald-800 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {cat === 'all' ? `All (${products.length})` : `${CATEGORY_META[cat].label} (${products.filter((p) => p.category === cat).length})`}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
                  No products in this category yet. Scan a barcode or add a product on the left!
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredProducts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        {p.image_url && (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="h-14 w-14 rounded-xl object-cover border border-stone-200 bg-white shrink-0"
                          />
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                CATEGORY_META[p.category]?.badgeClass
                              }`}
                            >
                              {CATEGORY_META[p.category]?.label}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                p.is_published ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {p.is_published ? 'Published' : 'Draft'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleAvailability(p)}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                                p.is_available && p.quantity > 0
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {p.is_available && p.quantity > 0 ? '● Available' : '● Out of Stock'}
                            </button>
                          </div>
                            <span className="font-extrabold text-stone-900 text-sm">{p.name}</span>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-600">
                              <span>
                                {p.brand} • Net Weight: <strong>{p.net_weight}</strong> • Price: <strong>₹{p.price}</strong>
                              </span>
                              {p.barcode && <span className="font-mono text-stone-400">#{p.barcode}</span>}
                              {p.product_photos?.length > 1 && (
                                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  +{p.product_photos.length - 1} photos
                                </span>
                              )}
                              {p.video_url && (
                                <span className="rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800 inline-flex items-center gap-0.5">
                                  <Video className="h-2.5 w-2.5" /> Video
                                </span>
                              )}
                            </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        {/* + and - Quantity buttons beside product */}
                        <div className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                          <button
                            type="button"
                            onClick={() => adjustQuantity(p, -1)}
                            aria-label="Decrease quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-800 hover:bg-stone-200"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-extrabold text-stone-900">{p.quantity}</span>
                          <button
                            type="button"
                            onClick={() => adjustQuantity(p, 1)}
                            aria-label="Increase quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <label
                          title={p.image_url ? 'Change product image' : 'Add product image'}
                          className="cursor-pointer rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>{p.image_url ? 'Image' : 'Add Image'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleQuickCardImageUpload(p, e)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(p.id);
                            setProductForm({
                              barcode: p.barcode || '',
                              name: p.name,
                              brand: p.brand,
                              category: p.category,
                              net_weight: p.net_weight,
                              price: p.price,
                              quantity: p.quantity,
                              dosage: p.dosage || '',
                              description: p.description || '',
                              image_url: p.image_url || '',
                              photos: p.product_photos?.length ? p.product_photos : p.image_url ? [p.image_url] : [],
                              video_url: p.video_url || '',
                              is_published: Boolean(p.is_published),
                            });
                          }}
                          title="Edit product"
                          className="rounded-xl border border-stone-200 bg-white p-2 text-stone-600 hover:text-emerald-700"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          title="Delete product"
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
      )}

      {/* TAB 3: FARMER ORDERS, QUERIES & INQUIRIES */}
      {tab === 'inquiries' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-emerald-700" />
              <h3 className="text-lg font-extrabold text-stone-900">Farmer Orders, Doubts &amp; Delivery Requests</h3>
            </div>
            <button
              type="button"
              onClick={loadShopData}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Refresh Orders
            </button>
          </div>
          {inquiries.length === 0 ? (
            <p className="text-sm text-stone-500">No orders or inquiries from farmers yet.</p>
          ) : (
            <div className="space-y-4">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900 text-sm">{inq.farmer_name}</span>
                        <span className="text-xs text-stone-500">({inq.farmer_location || 'Farmer'})</span>
                        <span className="rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {inq.contact_type === 'order'
                            ? `🛒 Order Qty: ${inq.requested_quantity || 1}`
                            : inq.contact_type === 'query'
                            ? '❓ Farmer Doubt'
                            : inq.contact_type === 'call'
                            ? '📞 Call Log'
                            : '🚚 Inquiry'}
                        </span>
                        {inq.needs_delivery === 1 && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            🚚 Needs Delivery
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            inq.status === 'new'
                              ? 'bg-sky-100 text-sky-800'
                              : inq.status === 'unavailable'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {inq.status === 'new' ? 'New Request' : inq.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-xs text-stone-700">
                        {inq.product_name && (
                          <span className="font-semibold text-emerald-800">
                            Product: {inq.product_name} ({inq.product_net_weight}) • Qty: {inq.requested_quantity || 1} —{' '}
                          </span>
                        )}
                        {inq.message}
                      </div>
                      <div className="text-[11px] text-stone-400">{new Date(inq.created_at).toLocaleString()}</div>
                    </div>

                    <a
                      href={`tel:${inq.farmer_phone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 shrink-0"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call {inq.farmer_phone}
                    </a>
                  </div>

                  {inq.owner_reply && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
                      <strong>Your Response Sent:</strong> {inq.owner_reply}
                    </div>
                  )}

                  {/* Quick Reply & Order Status Actions (alerts farmer immediately) */}
                  <div className="space-y-2 pt-1 border-t border-stone-200">
                    <input
                      value={replyDrafts[inq.id] ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                      placeholder="Write reply / clarify farmer doubt (e.g., Ready today, ₹266/bag, delivery by 5 PM)..."
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => respondToFarmer(inq, 'accepted')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        ✅ Accept Order
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToFarmer(inq, 'ready')}
                        className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-stone-950 hover:bg-amber-300"
                      >
                        📦 Ready / Out for Delivery
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToFarmer(inq, 'delivered')}
                        className="inline-flex items-center gap-1 rounded-xl bg-green-800 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-green-900"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Delivered
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToFarmer(inq, 'responded')}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-400 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50"
                      >
                        💬 Send Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToFarmer(inq, 'unavailable')}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-50"
                      >
                        ❌ Out of Stock
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'equipment' && (
        <EquipmentMarketplace
          user={user}
          location={
            shop
              ? { label: `${shop.city}, ${shop.district || ''}`, lat: shop.latitude, lng: shop.longitude }
              : { label: user.location_name || 'Mangalagiri, Guntur', lat: user.latitude || 16.4307, lng: user.longitude || 80.5683 }
          }
        />
      )}

      {showScanner && (
        <BarcodeScannerModal onClose={() => setShowScanner(false)} onDetected={handleBarcodeDetected} />
      )}
    </div>
  );
}
