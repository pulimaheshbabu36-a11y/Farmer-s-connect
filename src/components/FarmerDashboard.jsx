import React, { useEffect, useMemo, useState } from 'react';
import {
  Sprout,
  ShieldAlert,
  Bug,
  MapPin,
  Search,
  Phone,
  Truck,
  ExternalLink,
  Store,
  CheckCircle2,
  XCircle,
  Scale,
  X,
  Send,
  Navigation,
  ShoppingCart,
  MessageCircleQuestion,
  Plus,
  Minus,
  Bot,
  Clock,
  Video,
  Image as ImageIcon,
  ArrowLeft,
  Tractor,
  Package,
  LayoutGrid,
  ChevronRight,
  Star,
  Sparkles,
  ArrowUpDown,
  ShieldCheck,
  MessageCircle,
} from 'lucide-react';
import { apiFetch, CATEGORY_META, REGIONAL_PRESETS } from '../api';
import { useLanguage } from '../i18n';
import FarmerYieldSellPanel from './FarmerYieldSellPanel';
import EquipmentMarketplace from './EquipmentMarketplace';

const CATEGORY_ICONS = {
  fertilizers: Sprout,
  pesticides: ShieldAlert,
  insecticides: Bug,
};

const CATEGORY_CARD_STYLES = {
  fertilizers: {
    border: 'border-emerald-200 hover:border-emerald-500',
    bg: 'bg-gradient-to-br from-emerald-50 via-white to-green-50/70',
    iconBg: 'bg-emerald-600 text-white',
    pill: 'bg-emerald-100 text-emerald-800',
    cta: 'text-emerald-800',
    motifs: ['🌱', '🌾'],
  },
  pesticides: {
    border: 'border-amber-200 hover:border-amber-500',
    bg: 'bg-gradient-to-br from-amber-50 via-white to-orange-50/70',
    iconBg: 'bg-amber-600 text-white',
    pill: 'bg-amber-100 text-amber-900',
    cta: 'text-amber-800',
    motifs: ['💧', '🛡️'],
  },
  insecticides: {
    border: 'border-sky-200 hover:border-sky-500',
    bg: 'bg-gradient-to-br from-sky-50 via-white to-indigo-50/70',
    iconBg: 'bg-sky-600 text-white',
    pill: 'bg-sky-100 text-sky-900',
    cta: 'text-sky-800',
    motifs: ['🌿', '🪲'],
  },
};

const ORDER_STATUS_META = {
  new: { label: 'Waiting for Shop Response', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  accepted: { label: 'Order Accepted', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  ready: { label: 'Ready for Pickup / Delivery', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  delivered: { label: 'Delivered / Completed', cls: 'bg-green-100 text-green-900 border-green-300' },
  unavailable: { label: 'Out of Stock at Shop', cls: 'bg-red-100 text-red-700 border-red-200' },
  responded: { label: 'Shop Replied', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

const INPUT_CATEGORY_PAGES = ['fertilizers', 'pesticides', 'insecticides'];

function parseFarmerHash() {
  if (typeof window === 'undefined') return null;
  const h = window.location.hash || '';
  if (!h.startsWith('#farmer-')) return null;
  const raw = h.slice('#farmer-'.length);
  if (raw.startsWith('shop-')) {
    const id = Number(raw.slice('shop-'.length));
    return Number.isFinite(id) && id > 0 ? { page: 'shop_detail', shopId: id } : { page: 'shops', shopId: null };
  }
  const valid = ['hub', 'shops', 'fertilizers', 'pesticides', 'insecticides', 'products', 'equipment', 'sell_yield', 'orders'];
  return { page: valid.includes(raw) ? raw : 'hub', shopId: null };
}

function cleanPhoneForWhatsApp(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export default function FarmerDashboard({ user, navSignal, onOpenFeedback, onOpenAiGuide }) {
  const { t } = useLanguage();
  const favStorageKey = `fc_fav_shops_${user?.id || 'guest'}`;

  const [page, setPage] = useState(() => {
    const initial = sessionStorage.getItem('fc_open_farmer_tab');
    if (initial) {
      sessionStorage.removeItem('fc_open_farmer_tab');
      return initial;
    }
    const fromHash = parseFarmerHash();
    return fromHash ? fromHash.page : 'hub';
  });

  const [favoriteShopIds, setFavoriteShopIds] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(favStorageKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [categoryViewMode, setCategoryViewMode] = useState('products'); // 'products' | 'shops'
  const [productsCategoryFilter, setProductsCategoryFilter] = useState('');
  const [shopDetailCatFilter, setShopDetailCatFilter] = useState('all');
  const [shopDetailSearch, setShopDetailSearch] = useState('');
  const [search, setSearch] = useState('');
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedShopsOnly, setSavedShopsOnly] = useState(false);
  const [sortBy, setSortBy] = useState('distance'); // 'distance' | 'price_asc' | 'price_desc'

  const [location, setLocation] = useState({
    label: user.location_name || 'Mangalagiri, Guntur',
    lat: user.latitude || 16.4307,
    lng: user.longitude || 80.5683,
  });

  const [categoriesSummary, setCategoriesSummary] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeShopDetail, setActiveShopDetail] = useState(null);
  const [shopDetailLoading, setShopDetailLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [requestType, setRequestType] = useState('order');
  const [orderQty, setOrderQty] = useState(1);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [needsDelivery, setNeedsDelivery] = useState(true);
  const [inquirySuccess, setInquirySuccess] = useState('');

  const activeCategory = INPUT_CATEGORY_PAGES.includes(page)
    ? page
    : page === 'products'
    ? productsCategoryFilter
    : '';

  function toggleFavoriteShop(shopId, e) {
    if (e) e.stopPropagation();
    setFavoriteShopIds((prev) => {
      const next = prev.includes(shopId) ? prev.filter((id) => id !== shopId) : [...prev, shopId];
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }

  function navigateTo(nextPage, { shopId = null, replaceHash = false } = {}) {
    setPage(nextPage);
    if (typeof window !== 'undefined') {
      const targetHash = shopId ? `#farmer-shop-${shopId}` : `#farmer-${nextPage}`;
      if (window.location.hash !== targetHash && window.location.hash !== '#owner-access') {
        if (replaceHash) {
          window.history.replaceState(null, '', targetHash);
        } else {
          window.history.pushState(null, '', targetHash);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  useEffect(() => {
    const fromHash = parseFarmerHash();
    if (fromHash?.page === 'shop_detail' && fromHash.shopId) {
      openShopDetails(fromHash.shopId, { skipPushHash: true });
    }
    const onHashChange = () => {
      if (window.location.hash === '#owner-access') return;
      const parsed = parseFarmerHash();
      if (!parsed) return;
      if (parsed.page === 'shop_detail' && parsed.shopId) {
        openShopDetails(parsed.shopId, { skipPushHash: true });
      } else {
        setPage(parsed.page);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    loadAll();
  }, [activeCategory, location.lat, location.lng, deliveryOnly]);

  useEffect(() => {
    if (!navSignal?.nonce) return;
    if (['orders', 'shops', 'sell_yield', 'equipment', 'products', 'fertilizers', 'pesticides', 'insecticides'].includes(navSignal.tab)) {
      navigateTo(navSignal.tab);
    }
    loadAll();
  }, [navSignal?.nonce]);

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(location.lat),
        lng: String(location.lng),
        ...(activeCategory ? { category: activeCategory } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(deliveryOnly ? { deliveryOnly: 'true' } : {}),
      });

      const [catRes, shopRes, prodRes, ordRes] = await Promise.all([
        apiFetch('/api/farmer/categories'),
        apiFetch(`/api/farmer/nearby-shops?${qs.toString()}`),
        apiFetch(`/api/farmer/products?${qs.toString()}`),
        apiFetch('/api/farmer/inquiries').catch(() => ({ inquiries: [] })),
      ]);
      setCategoriesSummary(catRes.categories || []);
      setShops(shopRes.shops || []);
      setProducts(prodRes.products || []);
      setOrders(ordRes.inquiries || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (page === 'hub') {
      navigateTo('products');
    }
    loadAll();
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

  async function openShopDetails(shopId, { skipPushHash = false } = {}) {
    setShopDetailLoading(true);
    setShopDetailCatFilter('all');
    setShopDetailSearch('');
    if (!skipPushHash) navigateTo('shop_detail', { shopId });
    else setPage('shop_detail');
    try {
      const res = await apiFetch(`/api/farmer/shops/${shopId}?lat=${location.lat}&lng=${location.lng}`);
      setActiveShopDetail(res);
    } catch (err) {
      console.error(err);
    } finally {
      setShopDetailLoading(false);
    }
  }

  async function openProductDetails(productId) {
    setInquirySuccess('');
    setInquiryMessage('');
    setRequestType('order');
    setOrderQty(1);
    try {
      const res = await apiFetch(`/api/farmer/products/${productId}?lat=${location.lat}&lng=${location.lng}`);
      setSelectedProduct(res.product);
      setNeedsDelivery(Boolean(res.product.delivery_available));
    } catch (err) {
      console.error(err);
    }
  }

  async function recordContact(shopId, productId, contactType, msg, deliveryFlag, qty = 1) {
    try {
      const res = await apiFetch('/api/farmer/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          shop_id: shopId,
          product_id: productId || null,
          contact_type: contactType,
          requested_quantity: qty,
          message: msg,
          needs_delivery: deliveryFlag,
        }),
      });
      if (res.inquiry) {
        setOrders((prev) => [res.inquiry, ...prev]);
      }
      setInquirySuccess(
        contactType === 'order'
          ? 'Order sent & shop owner alerted! Track their response under "My Orders & Shop Responses".'
          : 'Your question / inquiry was sent and the shop owner has been alerted!'
      );
      setInquiryMessage('');
    } catch (err) {
      console.error(err);
    }
  }

  function getCategoryCount(cat) {
    return categoriesSummary.find((c) => c.category === cat) || { available_products: 0, shop_count: 0 };
  }

  const displayedProducts = useMemo(() => {
    const list = inStockOnly ? products.filter((p) => p.is_available === 1 && p.quantity > 0) : [...products];
    if (sortBy === 'price_asc') return list.sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === 'price_desc') return list.sort((a, b) => Number(b.price) - Number(a.price));
    return list.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
  }, [products, inStockOnly, sortBy]);

  const displayedShops = useMemo(() => {
    return savedShopsOnly ? shops.filter((s) => favoriteShopIds.includes(s.id)) : shops;
  }, [shops, savedShopsOnly, favoriteShopIds]);

  const totalAvailableInputs = useMemo(
    () => categoriesSummary.reduce((sum, c) => sum + Number(c.available_products || 0), 0),
    [categoriesSummary]
  );

  function renderSubpageHeader(title, subtitle, Icon = LayoutGrid) {
    const navItems = [
      ['hub', 'Categories Hub', LayoutGrid],
      ['shops', `Nearby Shops (${shops.length})`, Store],
      ['fertilizers', t('fertilizers'), Sprout],
      ['pesticides', t('pesticides'), ShieldAlert],
      ['insecticides', t('insecticides'), Bug],
      ['products', 'All Agri Inputs', Package],
      ['equipment', 'Farming Equipment', Tractor],
      ['sell_yield', t('sellYieldTab'), Sprout],
      ['orders', `Orders (${orders.length})`, ShoppingCart],
    ];
    return (
      <div className="rounded-3xl bg-white border border-stone-200/90 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 px-5 py-4 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo(page === 'shop_detail' ? 'shops' : 'hub')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur px-3 py-2 text-xs font-extrabold text-white transition shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {page === 'shop_detail' ? 'Shops' : 'Home'}
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 text-stone-950 shrink-0 shadow-xs">
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-emerald-100/90 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-50">
              <MapPin className="h-3.5 w-3.5 text-amber-300" />
              <span className="max-w-[150px] truncate">{location.label}</span>
            </div>
            <button
              type="button"
              onClick={detectGps}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-stone-950 hover:bg-amber-300 transition"
            >
              <Navigation className="h-3 w-3" />
              GPS
            </button>
            <select
              value={location.label}
              onChange={(e) => {
                const found = REGIONAL_PRESETS.find((p) => p.label === e.target.value);
                if (found) setLocation(found);
              }}
              className="rounded-xl bg-white/15 border border-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white focus:outline-none [&>option]:text-stone-900"
            >
              <option value={location.label}>{t('changeArea')}</option>
              {REGIONAL_PRESETS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean Single-Row Horizontal Scrollable Page Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 py-2.5 bg-stone-50/80 border-t border-stone-200/70">
          {navItems.map(([id, label, NavIcon]) => {
            const active = page === id || (page === 'shop_detail' && id === 'shops');
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white border border-stone-200 text-stone-700 hover:border-emerald-400 hover:text-emerald-900'
                }`}
              >
                <NavIcon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderFilterToolbar({ showSort = true, showSavedToggle = false } = {}) {
    return (
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-3xl bg-white border border-stone-200 p-4 shadow-sm space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full rounded-2xl border border-stone-300 bg-stone-50/60 pl-10 pr-4 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-emerald-700 px-6 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800 shadow-xs transition"
          >
            {t('searchShopsBtn')}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDeliveryOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                deliveryOnly
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-emerald-400'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              {t('deliveryOnly')}
            </button>

            {showSort && (
              <button
                type="button"
                onClick={() => setInStockOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                  inStockOnly
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-emerald-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                In Stock Only
              </button>
            )}

            {showSavedToggle && (
              <button
                type="button"
                onClick={() => setSavedShopsOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                  savedShopsOnly
                    ? 'bg-amber-400 text-stone-950 border-amber-500'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-amber-400'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${savedShopsOnly ? 'fill-stone-950' : 'text-amber-500'}`} />
                Saved Shops ({favoriteShopIds.length})
              </button>
            )}
          </div>

          {showSort && (
            <div className="flex items-center gap-1.5 text-xs">
              <ArrowUpDown className="h-3.5 w-3.5 text-stone-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 focus:outline-none"
              >
                <option value="distance">Sort: Nearest First</option>
                <option value="price_asc">Sort: Lowest Price</option>
                <option value="price_desc">Sort: Highest Price</option>
              </select>
            </div>
          )}
        </div>
      </form>
    );
  }

  function renderShopCard(shop) {
    const isFav = favoriteShopIds.includes(shop.id);
    return (
      <div
        key={shop.id}
        className="rounded-3xl bg-white border border-stone-200 overflow-hidden shadow-sm hover:shadow-lg hover:border-emerald-300 transition flex flex-col"
      >
        <div className="relative flex flex-col sm:flex-row gap-4 p-5 border-b border-stone-100 bg-gradient-to-br from-white to-emerald-50/40">
          <img
            src={shop.photos?.[0] || '/images/shop-demo-1.svg'}
            alt={shop.shop_name}
            onError={(e) => {
              e.currentTarget.src = '/images/shop-demo-1.svg';
            }}
            className="h-32 w-full sm:w-40 rounded-2xl object-cover border border-stone-200 shrink-0 shadow-xs"
          />
          <div className="flex-1 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-base font-extrabold text-stone-900">{shop.shop_name}</h3>
                  {shop.verified === 1 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                      <ShieldCheck className="h-3 w-3" /> Verified
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-600 mt-0.5">
                  📍 {shop.address}, {shop.city} {shop.pincode ? `- ${shop.pincode}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => toggleFavoriteShop(shop.id, e)}
                title={isFav ? 'Remove from Saved Shops' : 'Save Favorite Shop'}
                className={`rounded-xl p-2 border transition shrink-0 ${
                  isFav
                    ? 'bg-amber-50 border-amber-300 text-amber-600'
                    : 'bg-white border-stone-200 text-stone-400 hover:text-amber-500'
                }`}
              >
                <Star className={`h-4 w-4 ${isFav ? 'fill-amber-500' : ''}`} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                {shop.distance_km !== null ? `${shop.distance_km} km away` : shop.city}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  shop.delivery_available
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                <Truck className="h-3 w-3" />
                {shop.delivery_available ? 'Delivery Available' : 'Shop Pickup'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  shop.available_count > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                }`}
              >
                {shop.available_count > 0 ? `${shop.available_count} In Stock` : 'Out of Stock'}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-2 flex-1 bg-stone-50/50">
          <div className="text-[11px] font-bold uppercase tracking-wide text-stone-500">
            Available Products (Tap to Verify &amp; Order)
          </div>
          <div className="space-y-2">
            {shop.matching_products.slice(0, 3).map((p) => {
              const inStock = p.is_available === 1 && p.quantity > 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProductDetails(p.id)}
                  className="w-full rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-left hover:border-emerald-500 hover:shadow-xs transition flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="h-11 w-11 rounded-xl object-cover border border-stone-200 shrink-0"
                      />
                    ) : (
                      <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-stone-900 flex items-center gap-1.5 truncate">
                        <span className="truncate">{p.name}</span>
                        {p.product_photos?.length > 1 && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
                            {p.product_photos.length}p
                          </span>
                        )}
                        {p.video_url && (
                          <span className="rounded-full bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 inline-flex items-center gap-0.5 shrink-0">
                            <Video className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate">
                        {p.brand} • <strong>{p.net_weight}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-emerald-800">₹{p.price}</div>
                    <div className={`text-[10px] font-bold ${inStock ? 'text-emerald-700' : 'text-red-600'}`}>
                      {inStock ? `Stock: ${p.quantity}` : 'Out of Stock'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 bg-white border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:${shop.contact_number}`}
              onClick={() => recordContact(shop.id, null, 'call', 'Farmer tapped Call Shop Owner', false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Phone className="h-3.5 w-3.5" />
              Call
            </a>
            {shop.google_maps_url && (
              <a
                href={shop.google_maps_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Maps
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={() => openShopDetails(shop.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300 shadow-xs"
          >
            <Store className="h-3.5 w-3.5" />
            Shop Details ({shop.total_published})
          </button>
        </div>
      </div>
    );
  }

  function renderProductCard(p) {
    const inStock = p.is_available === 1 && p.quantity > 0;
    const CatIcon = CATEGORY_ICONS[p.category] || Package;
    return (
      <div
        key={p.id}
        className="group rounded-3xl bg-white border border-stone-200 overflow-hidden shadow-sm hover:shadow-lg hover:border-emerald-300 transition flex flex-col justify-between"
      >
        <div>
          <div className="relative h-44 bg-gradient-to-br from-stone-100 to-emerald-50/60 overflow-hidden">
            {p.image_url ? (
              <img
                src={p.image_url}
                alt={p.name}
                className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-emerald-700/40 gap-1.5">
                <CatIcon className="h-10 w-10" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  {CATEGORY_META[p.category]?.label}
                </span>
              </div>
            )}

            <span
              className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold backdrop-blur ${CATEGORY_META[p.category]?.badgeClass}`}
            >
              {CATEGORY_META[p.category]?.label}
            </span>
            <span
              className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-xs ${
                inStock ? 'bg-emerald-700 text-white' : 'bg-red-600 text-white'
              }`}
            >
              {inStock ? `In Stock (${p.quantity})` : 'Out of Stock'}
            </span>
            <div className="absolute bottom-2.5 right-2.5 rounded-xl bg-stone-950/85 backdrop-blur px-3 py-1 text-sm font-extrabold text-amber-300 shadow">
              ₹{p.price}
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            {(p.product_photos?.length > 1 || p.video_url) && (
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                {p.product_photos?.length > 1 && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800 inline-flex items-center gap-1">
                    <ImageIcon className="h-3 w-3" /> {p.product_photos.length} Photos
                  </span>
                )}
                {p.video_url && (
                  <span className="rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-800 inline-flex items-center gap-1">
                    <Video className="h-3 w-3" /> Demo Video
                  </span>
                )}
              </div>
            )}

            <div>
              <h3 className="text-base font-extrabold text-stone-900 line-clamp-1">{p.name}</h3>
              <p className="text-xs text-stone-500">Brand: <strong className="text-stone-700">{p.brand}</strong></p>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-stone-700">
                <Scale className="h-3.5 w-3.5 text-emerald-700" />
                {p.net_weight}
              </span>
              <span className="font-bold text-emerald-800 truncate max-w-[55%]">
                🏪 {p.shop_name}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-stone-500">
              <span>{p.distance_km !== null ? `📍 ${p.distance_km} km away` : `📍 ${p.city}`}</span>
              {p.delivery_available === 1 && (
                <span className="font-bold text-emerald-700">🚚 Delivery Available</span>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 pb-4 flex gap-2">
          <button
            type="button"
            onClick={() => openProductDetails(p.id)}
            className="flex-1 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800 transition"
          >
            Verify &amp; Order
          </button>
          <button
            type="button"
            onClick={() => openShopDetails(p.shop_id)}
            title="Open Shop Details Page"
            className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            <Store className="h-4 w-4 text-emerald-700" />
          </button>
        </div>
      </div>
    );
  }

  function renderEmptyState() {
    return (
      <div className="rounded-3xl bg-white border border-stone-200 p-10 text-center space-y-2.5">
        <XCircle className="h-10 w-10 text-amber-500 mx-auto" />
        <h3 className="font-extrabold text-stone-900">{t('noMatchingTitle')}</h3>
        <p className="text-sm text-stone-500">{t('noMatchingDesc')}</p>
        {(search || deliveryOnly || inStockOnly || savedShopsOnly) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDeliveryOnly(false);
              setInStockOnly(false);
              setSavedShopsOnly(false);
            }}
            className="mt-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            Reset All Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* PAGE 1: PREMIUM FARMER CATEGORIES HUB */}
      {page === 'hub' && (
        <div className="space-y-7">
          {/* Rich Hero Banner with GPS, Live Search, Stats & AI Help */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 p-6 sm:p-8 text-white shadow-xl">
            <div className="relative z-10 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-[11px] font-extrabold text-amber-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    Farmer&apos;s Connect • Complete Farm &amp; Mandi Hub
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    {t('welcomeWord')}, {user.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl">
                    Select a dedicated category page below to browse local agri shops, compare fertilizers &amp; crop medicines, buy/sell farming equipment, or sell your harvest directly to merchants.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-bold">
                    <MapPin className="h-3.5 w-3.5 text-amber-300" />
                    <span>{location.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={detectGps}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300 shadow-xs transition"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {t('useMyGps')}
                  </button>
                  <select
                    value={location.label}
                    onChange={(e) => {
                      const found = REGIONAL_PRESETS.find((p) => p.label === e.target.value);
                      if (found) setLocation(found);
                    }}
                    className="rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-bold text-white focus:outline-none [&>option]:text-stone-900"
                  >
                    <option value={location.label}>{t('changeArea')}</option>
                    {REGIONAL_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Search Bar Inside Hero */}
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-3.5 h-4 w-4 text-emerald-700" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Quick search Urea, DAP, Roundup, pesticide brand, or shop name..."
                    className="w-full rounded-2xl bg-white pl-11 pr-4 py-3 text-sm font-medium text-stone-900 placeholder:text-stone-400 shadow-md focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-stone-950 hover:bg-amber-300 shadow-md transition"
                >
                  Find Products →
                </button>
              </form>

              {/* Quick Live Stats Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigateTo('shops')}
                  className="rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-left transition"
                >
                  <div className="text-[11px] font-bold text-emerald-200">Nearby Verified Shops</div>
                  <div className="text-xl font-extrabold text-white mt-0.5">{shops.length} Shops</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProductsCategoryFilter('');
                    navigateTo('products');
                  }}
                  className="rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-left transition"
                >
                  <div className="text-[11px] font-bold text-emerald-200">Available Agri Inputs</div>
                  <div className="text-xl font-extrabold text-white mt-0.5">{totalAvailableInputs} In Stock</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavedShopsOnly(true);
                    navigateTo('shops');
                  }}
                  className="rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-left transition"
                >
                  <div className="text-[11px] font-bold text-emerald-200">Saved Favorite Shops</div>
                  <div className="text-xl font-extrabold text-amber-300 mt-0.5">★ {favoriteShopIds.length} Saved</div>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('orders')}
                  className="rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-left transition"
                >
                  <div className="text-[11px] font-bold text-emerald-200">My Orders &amp; Replies</div>
                  <div className="text-xl font-extrabold text-white mt-0.5">{orders.length} Requests</div>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 1: SYMMETRICAL 4-COLUMN SHOPS & INPUT CATEGORIES */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-stone-900">1. Agri Shops &amp; Crop Input Categories</h3>
                <p className="text-xs text-stone-500">Tap any card to open its dedicated page</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProductsCategoryFilter('');
                  navigateTo('products');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
              >
                <Package className="h-3.5 w-3.5" />
                Compare All {products.length} Agri Inputs →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Nearby Shops Card */}
              <button
                type="button"
                onClick={() => {
                  setSavedShopsOnly(false);
                  navigateTo('shops');
                }}
                className="fc-farm-card group rounded-3xl border-2 border-emerald-700 bg-gradient-to-br from-emerald-800 to-emerald-950 p-5 text-left text-white shadow-md flex flex-col justify-between gap-4"
              >
                <span className="fc-farm-shine" aria-hidden="true" />
                <span className="fc-farm-ground" aria-hidden="true" />
                <span className="fc-farm-motif absolute bottom-3 right-4 text-2xl select-none" aria-hidden="true">🏪</span>
                <span className="fc-farm-motif fc-farm-motif-2 absolute top-14 right-5 text-lg select-none" aria-hidden="true">🌾</span>
                <div className="relative z-10 flex items-center justify-between">
                  <div className="fc-farm-icon flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-stone-950 shadow-xs">
                    <Store className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold text-amber-200 uppercase">
                    Shop Details
                  </span>
                </div>
                <div className="relative z-10">
                  <div className="text-lg font-extrabold flex items-center justify-between">
                    <span>Nearby Shops</span>
                    <ChevronRight className="h-5 w-5 text-amber-300 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-emerald-100/90 mt-1">
                    Open shop details, photos, GPS distance, delivery status &amp; full shop stock.
                  </p>
                </div>
                <div className="relative z-10 text-xs font-extrabold text-amber-300">{shops.length} verified shops →</div>
              </button>

              {/* Fertilizers, Pesticides, Insecticides Cards */}
              {Object.entries(CATEGORY_META).map(([key, meta]) => {
                const Icon = CATEGORY_ICONS[key];
                const style = CATEGORY_CARD_STYLES[key];
                const stat = getCategoryCount(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigateTo(key)}
                    className={`fc-farm-card group rounded-3xl border-2 ${style.border} ${style.bg} p-5 text-left shadow-sm flex flex-col justify-between gap-4`}
                  >
                    <span className="fc-farm-shine" aria-hidden="true" />
                    <span className="fc-farm-ground" aria-hidden="true" />
                    <span className="fc-farm-motif absolute bottom-3 right-4 text-2xl select-none" aria-hidden="true">
                      {style.motifs[0]}
                    </span>
                    <span className="fc-farm-motif fc-farm-motif-2 absolute top-14 right-5 text-lg select-none" aria-hidden="true">
                      {style.motifs[1]}
                    </span>
                    <div className="relative z-10 flex items-center justify-between">
                      <div className={`fc-farm-icon flex h-11 w-11 items-center justify-center rounded-2xl ${style.iconBg} shadow-xs`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${style.pill}`}>
                        {stat.shop_count} Shops
                      </span>
                    </div>
                    <div className="relative z-10">
                      <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                        <span>{t(key)}</span>
                        <ChevronRight className="h-5 w-5 text-stone-400 group-hover:translate-x-1 transition" />
                      </div>
                      <p className="text-xs text-stone-600 mt-1 line-clamp-2">{meta.desc}</p>
                    </div>
                    <div className={`relative z-10 text-xs font-extrabold ${style.cta}`}>
                      {stat.available_products} products in stock →
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: SYMMETRICAL 3-COLUMN EQUIPMENT, YIELD SELLING & ORDERS */}
          <div className="space-y-3.5">
            <div>
              <h3 className="text-lg font-extrabold text-stone-900">2. Farming Equipment, Selling Yield &amp; Your Orders</h3>
              <p className="text-xs text-stone-500">Machinery, livestock, direct crop selling, and live shop replies</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Equipment & Livestock */}
              <button
                type="button"
                onClick={() => navigateTo('equipment')}
                className="fc-farm-card group rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50/60 p-6 text-left hover:border-amber-500 shadow-sm flex flex-col justify-between gap-4"
              >
                <span className="fc-farm-shine" aria-hidden="true" />
                <span className="fc-farm-ground" aria-hidden="true" />
                <span className="fc-farm-motif absolute bottom-3 right-5 text-2xl select-none" aria-hidden="true">🚜</span>
                <span className="fc-farm-motif fc-farm-motif-2 absolute top-16 right-6 text-lg select-none" aria-hidden="true">🐄</span>
                <div className="relative z-10 flex items-center justify-between">
                  <div className="fc-farm-tractor flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-stone-950 shadow-xs">
                    <Tractor className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-amber-200/80 px-3 py-1 text-[10px] font-extrabold text-amber-950 uppercase">
                    1st &amp; 2nd Hand
                  </span>
                </div>
                <div className="relative z-10">
                  <div className="text-xl font-extrabold text-stone-900 flex items-center justify-between">
                    <span>Products for Farming</span>
                    <ChevronRight className="h-5 w-5 text-amber-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                    Buy or sell Tractors, Tractor Gadgets, Water Pumps, Irrigation Pipes, Cows, Buffaloes &amp; Bull Carts with photos and videos.
                  </p>
                </div>
                <div className="relative z-10 text-xs font-extrabold text-amber-900">Open Equipment &amp; Livestock Page →</div>
              </button>

              {/* Sell Crop Yield */}
              <button
                type="button"
                onClick={() => navigateTo('sell_yield')}
                className="fc-farm-card group rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 p-6 text-left hover:border-emerald-600 shadow-sm flex flex-col justify-between gap-4"
              >
                <span className="fc-farm-shine" aria-hidden="true" />
                <span className="fc-farm-ground" aria-hidden="true" />
                <span className="fc-farm-motif absolute bottom-3 right-5 text-2xl select-none" aria-hidden="true">🌾</span>
                <span className="fc-farm-motif fc-farm-motif-2 absolute top-16 right-6 text-lg select-none" aria-hidden="true">🌶️</span>
                <div className="relative z-10 flex items-center justify-between">
                  <div className="fc-farm-icon flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-xs">
                    <Sprout className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-extrabold text-emerald-900 uppercase">
                    Direct to Merchants
                  </span>
                </div>
                <div className="relative z-10">
                  <div className="text-xl font-extrabold text-stone-900 flex items-center justify-between">
                    <span>{t('sellYieldTab')}</span>
                    <ChevronRight className="h-5 w-5 text-emerald-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                    Sell Rice, Chilli, Tobacco, Groundnut &amp; all 13 Indian crop categories directly to buyers with sample photos &amp; videos.
                  </p>
                </div>
                <div className="relative z-10 text-xs font-extrabold text-emerald-800">Open Sell Crop Yield Page →</div>
              </button>

              {/* Orders & Assistance */}
              <button
                type="button"
                onClick={() => navigateTo('orders')}
                className="fc-farm-card group rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50/50 p-6 text-left hover:border-sky-500 shadow-sm flex flex-col justify-between gap-4"
              >
                <span className="fc-farm-shine" aria-hidden="true" />
                <span className="fc-farm-ground" aria-hidden="true" />
                <span className="fc-farm-motif absolute bottom-3 right-5 text-2xl select-none" aria-hidden="true">📦</span>
                <span className="fc-farm-motif fc-farm-motif-2 absolute top-16 right-6 text-lg select-none" aria-hidden="true">✨</span>
                <div className="relative z-10 flex items-center justify-between">
                  <div className="fc-farm-icon flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-700 text-white shadow-xs">
                    <ShoppingCart className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-sky-100 px-3 py-1 text-[10px] font-extrabold text-sky-900 uppercase">
                    {orders.length} Requests
                  </span>
                </div>
                <div className="relative z-10">
                  <div className="text-xl font-extrabold text-stone-900 flex items-center justify-between">
                    <span>{t('myOrdersTab')}</span>
                    <ChevronRight className="h-5 w-5 text-sky-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                    Track orders sent to nearby shops, home delivery status, product doubts, and instant shop owner replies.
                  </p>
                </div>
                <div className="relative z-10 text-xs font-extrabold text-sky-900">Open Orders &amp; Responses →</div>
              </button>
            </div>
          </div>

          {/* SECTION 3: SMART FARMING ADVISORY & QUICK HELP */}
          <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-emerald-900">✓ Verify Net Weight &amp; MRP</div>
                <p className="text-[11px] text-stone-600">Compare bag weight (45kg/50kg/1L) &amp; shop photos before placing an order.</p>
              </div>
              <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-amber-950">🧪 Check Dosage Before Spray</div>
                <p className="text-[11px] text-stone-600">Read recommended dosage on every product card or ask the shop owner directly.</p>
              </div>
              <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-sky-950">📸 Best Yield Offers</div>
                <p className="text-[11px] text-stone-600">Add clear crop sample photos &amp; short video to receive faster buyer offers.</p>
              </div>
            </div>

            <div className="flex flex-wrap lg:flex-col gap-2 shrink-0 w-full lg:w-auto">
              {onOpenAiGuide && (
                <button
                  type="button"
                  onClick={onOpenAiGuide}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-900"
                >
                  <Bot className="h-4 w-4 text-amber-300" />
                  Ask AI Guide (All Languages)
                </button>
              )}
              {onOpenFeedback && (
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                >
                  <MessageCircleQuestion className="h-4 w-4 text-emerald-700" />
                  Ask Admin / Help
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAGE 2: DEDICATED NEARBY SHOPS PAGE */}
      {page === 'shops' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            'Nearby Agricultural Shops',
            'Explore verified shops, save favorites, check delivery availability, and open full Shop Details.',
            Store
          )}
          {renderFilterToolbar({ showSort: false, showSavedToggle: true })}
          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : displayedShops.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{displayedShops.map(renderShopCard)}</div>
          )}
        </div>
      )}

      {/* PAGE 3: FULL DEDICATED SHOP DETAILS PAGE */}
      {page === 'shop_detail' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            activeShopDetail?.shop?.shop_name || 'Shop Details',
            activeShopDetail?.shop
              ? `${activeShopDetail.shop.address}, ${activeShopDetail.shop.city}`
              : 'Loading shop details...',
            Store
          )}

          {shopDetailLoading || !activeShopDetail ? (
            <div className="py-12 text-center text-stone-500">Loading full shop details &amp; products...</div>
          ) : (
            <div className="space-y-6">
              {/* Shop Profile Banner */}
              <div className="rounded-3xl bg-white border border-stone-200 overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-emerald-900 to-teal-800 px-6 py-5 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-2xl font-extrabold">{activeShopDetail.shop.shop_name}</h3>
                      {activeShopDetail.shop.verified === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-stone-950">
                          <ShieldCheck className="h-3.5 w-3.5" /> Verified Shop
                        </span>
                      )}
                      {activeShopDetail.shop.distance_km !== null && (
                        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-emerald-100">
                          📍 {activeShopDetail.shop.distance_km} km away
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-emerald-100">
                      {activeShopDetail.shop.address}, {activeShopDetail.shop.city}
                      {activeShopDetail.shop.district ? `, ${activeShopDetail.shop.district}` : ''}
                      {activeShopDetail.shop.pincode ? ` - ${activeShopDetail.shop.pincode}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleFavoriteShop(activeShopDetail.shop.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                        favoriteShopIds.includes(activeShopDetail.shop.id)
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${favoriteShopIds.includes(activeShopDetail.shop.id) ? 'fill-stone-950' : ''}`} />
                      {favoriteShopIds.includes(activeShopDetail.shop.id) ? 'Saved' : 'Save Shop'}
                    </button>
                    <a
                      href={`tel:${activeShopDetail.shop.contact_number}`}
                      onClick={() => recordContact(activeShopDetail.shop.id, null, 'call', 'Farmer tapped Call on Shop Details page', false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-emerald-950 hover:bg-emerald-50"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call {activeShopDetail.shop.contact_number}
                    </a>
                    {(activeShopDetail.shop.whatsapp_number || activeShopDetail.shop.contact_number) && (
                      <a
                        href={`https://wa.me/${cleanPhoneForWhatsApp(activeShopDetail.shop.whatsapp_number || activeShopDetail.shop.contact_number)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-green-500 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-green-400"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    {activeShopDetail.shop.google_maps_url && (
                      <a
                        href={activeShopDetail.shop.google_maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Directions
                      </a>
                    )}
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        activeShopDetail.shop.delivery_available
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <Truck className="h-3.5 w-3.5" />
                      {activeShopDetail.shop.delivery_available ? 'Home / Farm Delivery Available' : 'Shop Pickup Only'}
                    </span>
                    {activeShopDetail.shop.delivery_notes && (
                      <span className="text-xs text-stone-600">{activeShopDetail.shop.delivery_notes}</span>
                    )}
                  </div>

                  {activeShopDetail.shop.photos?.length > 0 && (
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {activeShopDetail.shop.photos.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`${activeShopDetail.shop.shop_name} photo ${idx + 1}`}
                          className="h-36 w-56 rounded-2xl object-cover border border-stone-200 shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Shop Products Section */}
              <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h4 className="text-base font-extrabold text-stone-900">
                    Shop Inventory ({activeShopDetail.products.length} products)
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={shopDetailSearch}
                      onChange={(e) => setShopDetailSearch(e.target.value)}
                      placeholder="Filter products in this shop..."
                      className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['all', 'fertilizers', 'pesticides', 'insecticides'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setShopDetailCatFilter(c)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize border ${
                            shopDetailCatFilter === c
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-stone-50 text-stone-700 border-stone-200'
                          }`}
                        >
                          {c === 'all' ? 'All' : t(c)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeShopDetail.products
                    .filter((p) => {
                      const catOk = shopDetailCatFilter === 'all' || p.category === shopDetailCatFilter;
                      const q = shopDetailSearch.trim().toLowerCase();
                      const searchOk = !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
                      return catOk && searchOk;
                    })
                    .map((p) =>
                      renderProductCard({
                        ...p,
                        shop_id: activeShopDetail.shop.id,
                        shop_name: activeShopDetail.shop.shop_name,
                        city: activeShopDetail.shop.city,
                        distance_km: activeShopDetail.shop.distance_km,
                        delivery_available: activeShopDetail.shop.delivery_available,
                      })
                    )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAGE 4: DEDICATED FERTILIZERS / PESTICIDES / INSECTICIDES PAGE */}
      {INPUT_CATEGORY_PAGES.includes(page) && (
        <div className="space-y-5">
          {renderSubpageHeader(
            `${t(page)} Marketplace`,
            CATEGORY_META[page]?.desc,
            CATEGORY_ICONS[page] || Sprout
          )}
          {renderFilterToolbar({ showSort: categoryViewMode === 'products', showSavedToggle: categoryViewMode === 'shops' })}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-2xl bg-white border border-stone-200 p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setCategoryViewMode('products')}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  categoryViewMode === 'products' ? 'bg-emerald-700 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                📦 {t(page)} Products ({displayedProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryViewMode('shops')}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  categoryViewMode === 'shops' ? 'bg-emerald-700 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                📍 Shops Selling {t(page)} ({displayedShops.length})
              </button>
            </div>
            <span className="text-xs text-stone-500">
              {t('sortedNearest')} <strong>{location.label}</strong>
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : categoryViewMode === 'shops' ? (
            displayedShops.length === 0 ? (
              renderEmptyState()
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{displayedShops.map(renderShopCard)}</div>
            )
          ) : displayedProducts.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedProducts.map(renderProductCard)}
            </div>
          )}
        </div>
      )}

      {/* PAGE 5: ALL AGRI INPUT PRODUCTS PAGE */}
      {page === 'products' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            t('allAgriInputs'),
            'Compare Fertilizers, Pesticides & Insecticides side-by-side across local shops.',
            Package
          )}
          {renderFilterToolbar({ showSort: true })}

          <div className="flex flex-wrap gap-2">
            {[
              ['', t('allCategories')],
              ['fertilizers', t('fertilizers')],
              ['pesticides', t('pesticides')],
              ['insecticides', t('insecticides')],
            ].map(([catId, label]) => (
              <button
                key={catId || 'all'}
                type="button"
                onClick={() => setProductsCategoryFilter(catId)}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold border transition ${
                  productsCategoryFilter === catId
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : displayedProducts.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedProducts.map(renderProductCard)}
            </div>
          )}
        </div>
      )}

      {/* PAGE 6: FARMING EQUIPMENT, GADGETS, PUMPS, PIPES & LIVESTOCK PAGE */}
      {page === 'equipment' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            'Products for Farming (1st & 2nd Hand)',
            'Tractors, tractor gadgets, water pumps, irrigation pipes, cows, buffaloes, bull carts & farming tools.',
            Tractor
          )}
          <EquipmentMarketplace user={user} location={location} />
        </div>
      )}

      {/* PAGE 7: SELL CROP YIELD TO MERCHANTS PAGE */}
      {page === 'sell_yield' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            'Sell Crop Yield Directly to Buyers / Merchants',
            'List your harvest across all Indian crop categories & varieties with sample photos and video.',
            Sprout
          )}
          <FarmerYieldSellPanel user={user} location={location} />
        </div>
      )}

      {/* PAGE 8: MY ORDERS & SHOP RESPONSES PAGE */}
      {page === 'orders' && (
        <div className="space-y-5">
          {renderSubpageHeader(
            t('myOrdersTab'),
            'Track orders, delivery requests, doubts sent to shops, and live Shop Owner responses.',
            ShoppingCart
          )}
          <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-emerald-700" />
                {t('myOrdersTab')} ({orders.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {onOpenAiGuide && (
                  <button
                    type="button"
                    onClick={onOpenAiGuide}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <Bot className="h-3.5 w-3.5 text-amber-200" />
                    Clarify Doubt with AI
                  </button>
                )}
                {onOpenFeedback && (
                  <button
                    type="button"
                    onClick={onOpenFeedback}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <MessageCircleQuestion className="h-3.5 w-3.5 text-emerald-700" />
                    Ask Admin / View Replies
                  </button>
                )}
              </div>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center space-y-2">
                <p className="text-sm font-bold text-stone-700">No orders or inquiries sent yet.</p>
                <p className="text-xs text-stone-500">
                  Open any product from Nearby Shops or Categories and tap &quot;Verify &amp; Order&quot; to get instant alerts when the shop responds.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => {
                  const st = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.new;
                  const qty = ord.requested_quantity || 1;
                  return (
                    <div key={ord.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-stone-900">{ord.shop_name}</span>
                          <span className="rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-stone-700">
                            {ord.contact_type === 'order' ? `🛒 Order (${qty})` : ord.contact_type === 'query' ? '❓ Doubt' : ord.contact_type}
                          </span>
                          {ord.needs_delivery === 1 && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              🚚 Delivery Requested
                            </span>
                          )}
                        </div>
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                          {ord.status === 'new' ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          {st.label}
                        </span>
                      </div>

                      {ord.product_name && (
                        <div className="text-xs font-bold text-emerald-900">
                          📦 {ord.product_name} {ord.product_net_weight ? `(${ord.product_net_weight})` : ''} • Qty: {qty}
                          {ord.product_price ? ` • Est. ₹${(Number(ord.product_price) * qty).toLocaleString('en-IN')}` : ''}
                        </div>
                      )}

                      {ord.message && (
                        <div className="text-xs text-stone-700">
                          <strong>Your Note:</strong> {ord.message}
                        </div>
                      )}

                      {ord.owner_reply ? (
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                          <div className="font-extrabold text-emerald-800 mb-0.5">🏪 Shop Owner Response:</div>
                          <div>{ord.owner_reply}</div>
                          {ord.responded_at && (
                            <div className="text-[10px] text-emerald-700 mt-1">
                              Replied {new Date(ord.responded_at).toLocaleString()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-stone-500 italic">
                          Shop owner has been notified. You will receive an alert as soon as they reply.
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-stone-400">
                          Sent {new Date(ord.created_at).toLocaleString()}
                        </span>
                        <a
                          href={`tel:${ord.contact_number}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                        >
                          <Phone className="h-3 w-3" />
                          Call {ord.contact_number}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRODUCT VERIFICATION & CONTACT MODAL */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl overflow-hidden border border-stone-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-900 to-teal-800 px-6 py-4 text-white">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {CATEGORY_META[selectedProduct.category]?.label} • Verified Product Details
                </div>
                <h3 className="text-lg font-extrabold">{selectedProduct.name}</h3>
              </div>
              <button onClick={() => setSelectedProduct(null)} className="rounded-lg p-1.5 hover:bg-white/15">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              {(() => {
                const gallery =
                  selectedProduct.product_photos?.length > 0
                    ? selectedProduct.product_photos
                    : selectedProduct.image_url
                    ? [selectedProduct.image_url]
                    : [];
                if (gallery.length === 0) return null;
                if (gallery.length === 1) {
                  return (
                    <img
                      src={gallery[0]}
                      alt={selectedProduct.name}
                      className="h-52 w-full rounded-2xl object-cover border border-stone-200 bg-stone-50"
                    />
                  );
                }
                return (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {gallery.map((url, idx) => (
                      <img
                        key={`${url}-${idx}`}
                        src={url}
                        alt={`${selectedProduct.name} ${idx + 1}`}
                        className="h-44 w-56 shrink-0 rounded-2xl object-cover border border-stone-200 bg-stone-50"
                      />
                    ))}
                  </div>
                );
              })()}

              {selectedProduct.video_url && (
                selectedProduct.video_url.startsWith('/api/') ||
                /\.(mp4|webm|mov)(\?|$)/i.test(selectedProduct.video_url) ? (
                  <video
                    src={selectedProduct.video_url}
                    controls
                    className="w-full max-h-56 rounded-2xl bg-black border border-stone-200"
                  />
                ) : (
                  <a
                    href={selectedProduct.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100"
                  >
                    <Video className="h-4 w-4 text-sky-700" />
                    Watch Product Demo Video
                  </a>
                )
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] text-stone-500 font-semibold">Net Weight</div>
                  <div className="text-base font-extrabold text-stone-900">{selectedProduct.net_weight}</div>
                </div>
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
                  <div className="text-[11px] text-emerald-700 font-semibold">Price</div>
                  <div className="text-base font-extrabold text-emerald-900">₹{selectedProduct.price}</div>
                </div>
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] text-stone-500 font-semibold">Brand</div>
                  <div className="text-sm font-extrabold text-stone-900">{selectedProduct.brand}</div>
                </div>
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] text-stone-500 font-semibold">Availability</div>
                  <div
                    className={`text-sm font-extrabold ${
                      selectedProduct.is_available && selectedProduct.quantity > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {selectedProduct.is_available && selectedProduct.quantity > 0
                      ? `In Stock (${selectedProduct.quantity})`
                      : 'Not Available'}
                  </div>
                </div>
              </div>

              {(selectedProduct.description || selectedProduct.dosage) && (
                <div className="rounded-2xl border border-stone-200 p-4 space-y-2 text-xs text-stone-700">
                  {selectedProduct.description && <p>{selectedProduct.description}</p>}
                  {selectedProduct.dosage && (
                    <p>
                      <strong>Recommended Dosage:</strong> {selectedProduct.dosage}
                    </p>
                  )}
                  {selectedProduct.barcode && (
                    <p className="text-stone-400 font-mono">Company Barcode: {selectedProduct.barcode}</p>
                  )}
                </div>
              )}

              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Store className="h-5 w-5 text-emerald-800" />
                    <div>
                      <div className="font-extrabold text-stone-900 text-sm">{selectedProduct.shop_name}</div>
                      <div className="text-xs text-stone-600">
                        {selectedProduct.address}, {selectedProduct.city}
                        {selectedProduct.distance_km !== null && ` • ${selectedProduct.distance_km} km away`}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      selectedProduct.delivery_available ? 'bg-emerald-700 text-white' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {selectedProduct.delivery_available ? '🚚 Delivery Available' : '🏪 Visit Shop to Purchase'}
                  </span>
                </div>
                {selectedProduct.delivery_notes && (
                  <p className="text-xs text-emerald-900">{selectedProduct.delivery_notes}</p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`tel:${selectedProduct.contact_number}`}
                    onClick={() =>
                      recordContact(
                        selectedProduct.shop_id,
                        selectedProduct.id,
                        'call',
                        `Called shop about ${selectedProduct.name}`,
                        needsDelivery
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call ({selectedProduct.contact_number})
                  </a>
                  {(selectedProduct.whatsapp_number || selectedProduct.contact_number) && (
                    <a
                      href={`https://wa.me/${cleanPhoneForWhatsApp(selectedProduct.whatsapp_number || selectedProduct.contact_number)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-green-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {selectedProduct.google_maps_url && (
                    <a
                      href={selectedProduct.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Google Maps
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const sid = selectedProduct.shop_id;
                      setSelectedProduct(null);
                      openShopDetails(sid);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    <Store className="h-3.5 w-3.5 text-emerald-700" />
                    Open Full Shop Page
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  recordContact(
                    selectedProduct.shop_id,
                    selectedProduct.id,
                    requestType,
                    inquiryMessage ||
                      (requestType === 'order'
                        ? `Order request for ${orderQty} × ${selectedProduct.name}`
                        : `Question about ${selectedProduct.name}`),
                    needsDelivery,
                    orderQty
                  );
                }}
                className="rounded-2xl border border-stone-200 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-stone-900">
                    Place Order Request or Clarify a Product Doubt
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRequestType('order')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                        requestType === 'order'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-stone-700 border-stone-300'
                      }`}
                    >
                      🛒 Place Order
                    </button>
                    <button
                      type="button"
                      onClick={() => setRequestType('query')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                        requestType === 'query'
                          ? 'bg-amber-400 text-stone-950 border-amber-500'
                          : 'bg-white text-stone-700 border-stone-300'
                      }`}
                    >
                      ❓ Ask Doubt / Delivery
                    </button>
                  </div>
                </div>

                {requestType === 'order' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2">
                    <div className="text-xs font-bold text-stone-800">
                      Quantity:
                      <span className="ml-2 text-emerald-800">
                        Est. Total: ₹{(Number(selectedProduct.price || 0) * orderQty).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white border border-stone-300 text-stone-700 hover:bg-stone-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-extrabold text-stone-900">{orderQty}</span>
                      <button
                        type="button"
                        onClick={() => setOrderQty((q) => q + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="checkbox"
                    checked={needsDelivery}
                    onChange={(e) => setNeedsDelivery(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  Request home / farm delivery to {location.label}
                </label>
                <div className="flex gap-2">
                  <input
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder={
                      requestType === 'order'
                        ? `e.g., Need ${orderQty} bag(s) of ${selectedProduct.name} today...`
                        : `Ask dosage, expiry, or delivery doubt about ${selectedProduct.name}...`
                    }
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-900 hover:bg-amber-300"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {requestType === 'order' ? 'Send Order' : 'Send Doubt'}
                  </button>
                </div>
                {inquirySuccess && <div className="text-xs font-bold text-emerald-700">{inquirySuccess}</div>}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
