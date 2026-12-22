import React, { useEffect, useState } from 'react';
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
  if (typeof window === 'undefined') return { page: 'hub', shopId: null };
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

export default function FarmerDashboard({ user, navSignal, onOpenFeedback, onOpenAiGuide }) {
  const { t } = useLanguage();

  const [page, setPage] = useState(() => {
    const initial = sessionStorage.getItem('fc_open_farmer_tab');
    if (initial) {
      sessionStorage.removeItem('fc_open_farmer_tab');
      return initial;
    }
    const fromHash = parseFarmerHash();
    return fromHash ? fromHash.page : 'hub';
  });

  const [categoryViewMode, setCategoryViewMode] = useState('products'); // 'products' | 'shops'
  const [productsCategoryFilter, setProductsCategoryFilter] = useState(''); // used on 'products' page
  const [shopDetailCatFilter, setShopDetailCatFilter] = useState('all'); // used on 'shop_detail' page
  const [search, setSearch] = useState('');
  const [deliveryOnly, setDeliveryOnly] = useState(false);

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

  const [activeShopDetail, setActiveShopDetail] = useState(null); // { shop, products }
  const [shopDetailLoading, setShopDetailLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [requestType, setRequestType] = useState('order'); // 'order' | 'query'
  const [orderQty, setOrderQty] = useState(1);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [needsDelivery, setNeedsDelivery] = useState(true);
  const [inquirySuccess, setInquirySuccess] = useState('');

  const activeCategory = INPUT_CATEGORY_PAGES.includes(page)
    ? page
    : page === 'products'
    ? productsCategoryFilter
    : '';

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

  function renderLocationHeader() {
    return (
      <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900">
            {t('welcomeWord')}, {user.name} — {t('farmerDashTitle')}
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">{t('farmerDashSub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-900">
            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
            <span>{location.label}</span>
          </div>
          <button
            type="button"
            onClick={detectGps}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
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
            className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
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
    );
  }

  function renderSubpageNavBar(title, subtitle) {
    const navItems = [
      ['hub', 'All Categories', LayoutGrid],
      ['shops', `Nearby Shops (${shops.length})`, Store],
      ['fertilizers', t('fertilizers'), Sprout],
      ['pesticides', t('pesticides'), ShieldAlert],
      ['insecticides', t('insecticides'), Bug],
      ['products', 'All Agri Inputs', Package],
      ['equipment', t('equipmentTab'), Tractor],
      ['sell_yield', t('sellYieldTab'), Sprout],
      ['orders', `${t('myOrdersTab')} (${orders.length})`, ShoppingCart],
    ];
    return (
      <div className="rounded-3xl bg-white border border-stone-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo(page === 'shop_detail' ? 'shops' : 'hub')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {page === 'shop_detail' ? 'Back to Nearby Shops' : 'Back to Farmer Categories'}
            </button>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-stone-900">{title}</h3>
              {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
            </div>
          </div>
          {page === 'shop_detail' && (
            <button
              type="button"
              onClick={() => navigateTo('hub')}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              All Farmer Categories
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-stone-100">
          {navItems.map(([id, label, Icon]) => {
            const active = page === id || (page === 'shop_detail' && id === 'shops');
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-stone-50 border border-stone-200 text-stone-700 hover:bg-emerald-50 hover:border-emerald-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderSearchBar() {
    return (
      <form onSubmit={handleSearchSubmit} className="rounded-3xl bg-white border border-stone-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <label className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 cursor-pointer">
          <input
            type="checkbox"
            checked={deliveryOnly}
            onChange={(e) => setDeliveryOnly(e.target.checked)}
            className="h-4 w-4 accent-emerald-700"
          />
          {t('deliveryOnly')}
        </label>
        <button
          type="submit"
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
        >
          {t('searchShopsBtn')}
        </button>
      </form>
    );
  }

  function renderShopCard(shop) {
    return (
      <div
        key={shop.id}
        className="rounded-3xl bg-white border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
      >
        <div className="flex flex-col sm:flex-row gap-4 p-5 border-b border-stone-100">
          <img
            src={shop.photos?.[0] || '/images/shop-demo-1.svg'}
            alt={shop.shop_name}
            onError={(e) => {
              e.currentTarget.src = '/images/shop-demo-1.svg';
            }}
            className="h-28 w-full sm:w-36 rounded-2xl object-cover border border-stone-200 shrink-0"
          />
          <div className="flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-stone-900">{shop.shop_name}</h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                {shop.distance_km !== null ? `${shop.distance_km} km away` : shop.city}
              </span>
            </div>
            <p className="text-xs text-stone-600">
              📍 {shop.address}, {shop.city} {shop.pincode ? `- ${shop.pincode}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  shop.delivery_available
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                <Truck className="h-3 w-3" />
                {shop.delivery_available ? 'Delivery Available' : 'Shop Pickup Only'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  shop.available_count > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                }`}
              >
                {shop.available_count > 0 ? `${shop.available_count} Matching Available` : 'Out of Stock — Check Another Shop'}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-2 flex-1 bg-stone-50/50">
          <div className="text-[11px] font-bold uppercase tracking-wide text-stone-500">
            Products at this Shop (Click to verify net weight &amp; details)
          </div>
          <div className="space-y-2">
            {shop.matching_products.slice(0, 4).map((p) => {
              const inStock = p.is_available === 1 && p.quantity > 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProductDetails(p.id)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-left hover:border-emerald-500 transition flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    {p.image_url && (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="h-10 w-10 rounded-lg object-cover border border-stone-200 shrink-0"
                      />
                    )}
                    <div>
                      <div className="text-xs font-extrabold text-stone-900 flex flex-wrap items-center gap-1.5">
                        <span>{p.name}</span>
                        {p.product_photos?.length > 1 && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            {p.product_photos.length} photos
                          </span>
                        )}
                        {p.video_url && (
                          <span className="rounded-full bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 inline-flex items-center gap-0.5">
                            <Video className="h-2.5 w-2.5" /> Video
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {p.brand} • Net Weight: <strong>{p.net_weight}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-emerald-800">₹{p.price}</div>
                    <div className={`text-[10px] font-bold ${inStock ? 'text-emerald-700' : 'text-red-600'}`}>
                      {inStock ? `Available (${p.quantity})` : 'Not Available'}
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
              Call {shop.contact_number}
            </a>
            {shop.google_maps_url && (
              <a
                href={shop.google_maps_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Google Maps
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={() => openShopDetails(shop.id)}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-900 hover:bg-amber-300"
          >
            <Store className="h-3.5 w-3.5" />
            Open Shop Details ({shop.total_published})
          </button>
        </div>
      </div>
    );
  }

  function renderProductCard(p) {
    const inStock = p.is_available === 1 && p.quantity > 0;
    return (
      <div
        key={p.id}
        className="rounded-3xl bg-white border border-stone-200 p-5 shadow-sm flex flex-col justify-between gap-4"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${CATEGORY_META[p.category]?.badgeClass}`}>
              {CATEGORY_META[p.category]?.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                inStock ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {inStock ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              {inStock ? `In Stock (${p.quantity})` : 'Not Available'}
            </span>
          </div>

          {p.image_url && (
            <img
              src={p.image_url}
              alt={p.name}
              className="h-40 w-full rounded-2xl object-cover border border-stone-200 bg-stone-50"
            />
          )}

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

          <h3 className="text-base font-extrabold text-stone-900">{p.name}</h3>
          <p className="text-xs text-stone-500">
            Brand: <strong>{p.brand}</strong>
          </p>

          <div className="flex items-center justify-between rounded-2xl bg-stone-50 border border-stone-200 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
              <Scale className="h-4 w-4 text-emerald-700" />
              Net Weight: <span className="text-stone-900">{p.net_weight}</span>
            </div>
            <div className="text-base font-extrabold text-emerald-800">₹{p.price}</div>
          </div>

          <div className="text-xs text-stone-600 pt-1">
            🏪 <strong>{p.shop_name}</strong> ({p.distance_km !== null ? `${p.distance_km} km away` : p.city})
          </div>
        </div>

        <button
          type="button"
          onClick={() => openProductDetails(p.id)}
          className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
        >
          Verify Details &amp; Contact Shop
        </button>
      </div>
    );
  }

  function renderEmptyState() {
    return (
      <div className="rounded-3xl bg-white border border-stone-200 p-10 text-center space-y-2">
        <XCircle className="h-10 w-10 text-amber-500 mx-auto" />
        <h3 className="font-bold text-stone-900">{t('noMatchingTitle')}</h3>
        <p className="text-sm text-stone-500">{t('noMatchingDesc')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {renderLocationHeader()}

      {/* PAGE 1: FARMER CATEGORIES HUB */}
      {page === 'hub' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">
                1. Shop Details &amp; Agri Input Categories (Select a category to open its dedicated page)
              </h3>
              <span className="text-xs text-stone-500">
                {t('sortedNearest')} <strong>{location.label}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Nearby Shops & Shop Details Card */}
              <button
                type="button"
                onClick={() => navigateTo('shops')}
                className="group rounded-3xl border-2 border-emerald-700 bg-gradient-to-br from-emerald-800 to-emerald-950 p-5 text-left text-white shadow-md hover:shadow-lg transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-stone-950 uppercase">
                    Shops &amp; Stock
                  </span>
                  <Store className="h-6 w-6 text-amber-300" />
                </div>
                <div>
                  <div className="text-lg font-extrabold flex items-center justify-between">
                    <span>Nearby Shops &amp; Shop Details</span>
                    <ChevronRight className="h-5 w-5 opacity-80 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-emerald-100 mt-1">
                    Open shop details, photos, GPS distance, phone call, Google Maps &amp; buy products from local shops.
                  </p>
                </div>
                <div className="text-xs font-bold text-amber-300">{shops.length} active shops near {location.label}</div>
              </button>

              {/* Fertilizers, Pesticides, Insecticides Category Cards */}
              {Object.entries(CATEGORY_META).map(([key, meta]) => {
                const Icon = CATEGORY_ICONS[key];
                const stat = getCategoryCount(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigateTo(key)}
                    className="group rounded-3xl border-2 border-stone-200 bg-white p-5 text-left hover:border-emerald-600 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${meta.badgeClass}`}>
                        Category Page
                      </span>
                      <Icon className="h-6 w-6 text-emerald-700" />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                        <span>{t(key)}</span>
                        <ChevronRight className="h-5 w-5 text-stone-400 group-hover:text-emerald-700 group-hover:translate-x-1 transition" />
                      </div>
                      <p className="text-xs text-stone-600 mt-1">{meta.desc}</p>
                    </div>
                    <div className="text-xs font-bold text-emerald-700">
                      {stat.available_products} available across {stat.shop_count} shops → Open Page
                    </div>
                  </button>
                );
              })}

              {/* All Agri Input Products List Card */}
              <button
                type="button"
                onClick={() => {
                  setProductsCategoryFilter('');
                  navigateTo('products');
                }}
                className="group rounded-3xl border-2 border-stone-200 bg-white p-5 text-left hover:border-emerald-600 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-extrabold text-stone-700 uppercase">
                    Compare Prices
                  </span>
                  <Package className="h-6 w-6 text-emerald-700" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                    <span>{t('allAgriInputs')}</span>
                    <ChevronRight className="h-5 w-5 text-stone-400 group-hover:text-emerald-700 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Compare Fertilizers, Pesticides &amp; Insecticides side-by-side with photos, videos &amp; net weight.
                  </p>
                </div>
                <div className="text-xs font-bold text-emerald-700">{products.length} products listed → Open Page</div>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-stone-900">
              2. Farming Equipment, Selling Crop Yield &amp; Your Orders
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Farming Equipment & Livestock Card */}
              <button
                type="button"
                onClick={() => navigateTo('equipment')}
                className="group rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-5 text-left hover:border-amber-500 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-stone-950 uppercase">
                    1st &amp; 2nd Hand
                  </span>
                  <Tractor className="h-6 w-6 text-amber-800" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                    <span>Products for Farming</span>
                    <ChevronRight className="h-5 w-5 text-amber-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-700 mt-1">
                    Buy or sell Tractors, Gadgets, Water Pumps, Pipes, Cows, Buffaloes &amp; Bull Carts with photos and videos.
                  </p>
                </div>
                <div className="text-xs font-extrabold text-amber-900">Open Farming Equipment Page →</div>
              </button>

              {/* Sell Crop Yield Card */}
              <button
                type="button"
                onClick={() => navigateTo('sell_yield')}
                className="group rounded-3xl border-2 border-emerald-300 bg-emerald-50/70 p-5 text-left hover:border-emerald-600 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                    Direct to Buyers
                  </span>
                  <Sprout className="h-6 w-6 text-emerald-800" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                    <span>{t('sellYieldTab')}</span>
                    <ChevronRight className="h-5 w-5 text-emerald-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-700 mt-1">
                    Sell Rice, Chilli, Tobacco, Groundnut &amp; all Indian crops directly to merchants with sample photos &amp; videos.
                  </p>
                </div>
                <div className="text-xs font-extrabold text-emerald-800">Open Sell Crop Yield Page →</div>
              </button>

              {/* My Orders & Shop Responses Card */}
              <button
                type="button"
                onClick={() => navigateTo('orders')}
                className="group rounded-3xl border-2 border-sky-200 bg-sky-50/60 p-5 text-left hover:border-sky-500 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-sky-700 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                    Live Tracking
                  </span>
                  <ShoppingCart className="h-6 w-6 text-sky-800" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-stone-900 flex items-center justify-between">
                    <span>{t('myOrdersTab')}</span>
                    <ChevronRight className="h-5 w-5 text-sky-800 group-hover:translate-x-1 transition" />
                  </div>
                  <p className="text-xs text-stone-700 mt-1">
                    Track orders sent to shops, delivery requests, product doubts, and live shop owner responses.
                  </p>
                </div>
                <div className="text-xs font-extrabold text-sky-900">{orders.length} active requests → Open Page</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAGE 2: DEDICATED NEARBY SHOPS PAGE */}
      {page === 'shops' && (
        <div className="space-y-5">
          {renderSubpageNavBar('Nearby Agricultural Shops', 'Open any shop to inspect full Shop Details, photos, delivery info & products.')}
          {renderSearchBar()}
          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : shops.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{shops.map(renderShopCard)}</div>
          )}
        </div>
      )}

      {/* PAGE 3: FULL DEDICATED SHOP DETAILS PAGE */}
      {page === 'shop_detail' && (
        <div className="space-y-5">
          {renderSubpageNavBar(
            activeShopDetail?.shop?.shop_name || 'Shop Details',
            activeShopDetail?.shop
              ? `${activeShopDetail.shop.address}, ${activeShopDetail.shop.city}`
              : 'Loading shop details...'
          )}

          {shopDetailLoading || !activeShopDetail ? (
            <div className="py-12 text-center text-stone-500">Loading full shop details &amp; products...</div>
          ) : (
            <div className="space-y-6">
              {/* Shop Profile Banner */}
              <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-2xl font-extrabold text-stone-900">{activeShopDetail.shop.shop_name}</h3>
                      {activeShopDetail.shop.verified === 1 && (
                        <span className="rounded-full bg-sky-100 border border-sky-200 px-2.5 py-0.5 text-xs font-bold text-sky-800">
                          ✓ Verified Shop
                        </span>
                      )}
                      {activeShopDetail.shop.distance_km !== null && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                          {activeShopDetail.shop.distance_km} km away
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600">
                      📍 {activeShopDetail.shop.address}, {activeShopDetail.shop.city}
                      {activeShopDetail.shop.district ? `, ${activeShopDetail.shop.district}` : ''}
                      {activeShopDetail.shop.pincode ? ` - ${activeShopDetail.shop.pincode}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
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
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`tel:${activeShopDetail.shop.contact_number}`}
                      onClick={() => recordContact(activeShopDetail.shop.id, null, 'call', 'Farmer tapped Call on Shop Details page', false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      <Phone className="h-4 w-4" />
                      Call {activeShopDetail.shop.contact_number}
                    </a>
                    {activeShopDetail.shop.google_maps_url && (
                      <a
                        href={activeShopDetail.shop.google_maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Google Maps Directions
                      </a>
                    )}
                  </div>
                </div>

                {activeShopDetail.shop.photos?.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto pt-2">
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

              {/* Shop Products Section */}
              <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-base font-extrabold text-stone-900">
                    Products Available at {activeShopDetail.shop.shop_name} ({activeShopDetail.products.length})
                  </h4>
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
                        {c === 'all' ? 'All Categories' : t(c)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeShopDetail.products
                    .filter((p) => shopDetailCatFilter === 'all' || p.category === shopDetailCatFilter)
                    .map((p) => {
                      const inStock = p.is_available === 1 && p.quantity > 0;
                      return (
                        <div
                          key={p.id}
                          className="rounded-2xl border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50/40"
                        >
                          <div className="flex items-center gap-3">
                            {p.image_url && (
                              <img
                                src={p.image_url}
                                alt={p.name}
                                className="h-16 w-16 rounded-xl object-cover border border-stone-200 shrink-0 bg-white"
                              />
                            )}
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${CATEGORY_META[p.category]?.badgeClass}`}>
                                  {CATEGORY_META[p.category]?.label}
                                </span>
                                {p.product_photos?.length > 1 && (
                                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                    {p.product_photos.length} photos
                                  </span>
                                )}
                                {p.video_url && (
                                  <span className="rounded-full bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 inline-flex items-center gap-0.5">
                                    <Video className="h-2.5 w-2.5" /> Video
                                  </span>
                                )}
                              </div>
                              <div className="font-extrabold text-stone-900 text-sm mt-1">{p.name}</div>
                              <div className="text-xs text-stone-500">
                                {p.brand} • Net Weight: <strong>{p.net_weight}</strong> • Price: <strong>₹{p.price}</strong>
                              </div>
                            </div>
                          </div>
                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <span className={`text-xs font-bold ${inStock ? 'text-emerald-700' : 'text-red-600'}`}>
                              {inStock ? `Available (${p.quantity})` : 'Out of Stock'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openProductDetails(p.id)}
                              className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                            >
                              Verify &amp; Order
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAGE 4: DEDICATED FERTILIZERS / PESTICIDES / INSECTICIDES PAGE */}
      {INPUT_CATEGORY_PAGES.includes(page) && (
        <div className="space-y-5">
          {renderSubpageNavBar(
            `${t(page)} — Dedicated Category Page`,
            CATEGORY_META[page]?.desc
          )}
          {renderSearchBar()}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-xl bg-white border border-stone-200 p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setCategoryViewMode('products')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  categoryViewMode === 'products' ? 'bg-emerald-700 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                📦 {t(page)} Products ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryViewMode('shops')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  categoryViewMode === 'shops' ? 'bg-emerald-700 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                📍 Shops Selling {t(page)} ({shops.length})
              </button>
            </div>
            <span className="text-xs text-stone-500">
              {t('sortedNearest')} <strong>{location.label}</strong>
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : categoryViewMode === 'shops' ? (
            shops.length === 0 ? renderEmptyState() : <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{shops.map(renderShopCard)}</div>
          ) : products.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{products.map(renderProductCard)}</div>
          )}
        </div>
      )}

      {/* PAGE 5: ALL AGRI INPUT PRODUCTS PAGE */}
      {page === 'products' && (
        <div className="space-y-5">
          {renderSubpageNavBar(t('allAgriInputs'), 'Browse & compare fertilizers, pesticides, and insecticides across nearby shops.')}
          {renderSearchBar()}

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
                className={`rounded-xl px-4 py-2 text-xs font-bold border ${
                  productsCategoryFilter === catId
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-stone-500">{t('findingShops')}</div>
          ) : products.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{products.map(renderProductCard)}</div>
          )}
        </div>
      )}

      {/* PAGE 6: FARMING EQUIPMENT, GADGETS, PUMPS, PIPES & LIVESTOCK PAGE */}
      {page === 'equipment' && (
        <div className="space-y-5">
          {renderSubpageNavBar(
            'Products for Farming (1st & 2nd Hand)',
            'Tractors, tractor gadgets, water pumps, irrigation pipes, cows, buffaloes, bull carts & farming tools.'
          )}
          <EquipmentMarketplace user={user} location={location} />
        </div>
      )}

      {/* PAGE 7: SELL CROP YIELD TO MERCHANTS PAGE */}
      {page === 'sell_yield' && (
        <div className="space-y-5">
          {renderSubpageNavBar(
            'Sell Crop Yield Directly to Buyers / Merchants',
            'List your harvest across all Indian crop categories & varieties with sample photos and video.'
          )}
          <FarmerYieldSellPanel user={user} location={location} />
        </div>
      )}

      {/* PAGE 8: MY ORDERS & SHOP RESPONSES PAGE */}
      {page === 'orders' && (
        <div className="space-y-5">
          {renderSubpageNavBar(t('myOrdersTab'), 'Track orders, delivery requests, doubts sent to shops, and live Shop Owner responses.')}
          <div className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-emerald-700" />
                {t('myOrdersTab')}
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
                  Open any product from Nearby Shops or Categories and tap &quot;Place Order / Ask Shop&quot; to get instant alerts when the shop responds.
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
            <div className="flex items-center justify-between bg-emerald-800 px-6 py-4 text-white">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  {CATEGORY_META[selectedProduct.category]?.label} • Verified Product Details
                </div>
                <h3 className="text-lg font-extrabold">{selectedProduct.name}</h3>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg p-1.5 hover:bg-emerald-700"
              >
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
                      className="h-48 w-full rounded-2xl object-cover border border-stone-200 bg-stone-50"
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
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] text-stone-500 font-semibold">Price</div>
                  <div className="text-base font-extrabold text-emerald-800">₹{selectedProduct.price}</div>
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <Phone className="h-4 w-4" />
                    Call Shop Owner ({selectedProduct.contact_number})
                  </a>
                  {selectedProduct.google_maps_url && (
                    <a
                      href={selectedProduct.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-white px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Directions on Google Maps
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const sid = selectedProduct.shop_id;
                      setSelectedProduct(null);
                      openShopDetails(sid);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    <Store className="h-4 w-4 text-emerald-700" />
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
                        Est. ₹{(Number(selectedProduct.price || 0) * orderQty).toLocaleString('en-IN')}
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
