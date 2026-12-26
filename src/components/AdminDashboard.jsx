import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  LogOut,
  Users,
  Store,
  Package,
  MessageSquare,
  MessageCircleQuestion,
  Barcode,
  Activity,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Image as ImageIcon,
  BellRing,
  Sprout,
  Tractor,
  Edit3,
  Plus,
  Video,
  X,
  ExternalLink,
  ShoppingBag,
} from 'lucide-react';
import { compressImageFile } from '../api';
import NotificationCenter from './NotificationCenter';
import { AdminYieldsSection, AdminEquipmentSection } from './AdminMarketplacePanel';
import { useBackHandler, useTabHistory } from '../backNav';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export default function AdminDashboard({ adminToken, adminUser, onLogout, onSiteSettingsChanged, onAccessPortal }) {
  const [tab, setTab] = useTabHistory('overview');
  const [overview, setOverview] = useState(null);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [yields, setYields] = useState([]);
  const [yieldOffers, setYieldOffers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [equipmentInquiries, setEquipmentInquiries] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [catalog, setCatalog] = useState([]);
  const [announcement, setAnnouncement] = useState('');
  const [broadcastForm, setBroadcastForm] = useState({ recipientRole: 'all', title: '', message: '' });
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [editingShop, setEditingShop] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [otpConfig, setOtpConfig] = useState({
    smtpUser: '',
    smtpPass: '',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    brevoApiKey: '',
    resendApiKey: '',
    fast2smsApiKey: '',
    msg91AuthKey: '',
    msg91TemplateId: '',
    twilioAccountSid: '',
    twilioAuthToken: '',
    twilioFromNumber: '',
    smsDisabled: false,
    emailDisabled: false,
  });
  const [otpTestTarget, setOtpTestTarget] = useState({ channel: 'email', target: '' });
  const [otpSaving, setOtpSaving] = useState(false);

  useBackHandler(Boolean(editingShop), () => setEditingShop(null));
  useBackHandler(Boolean(editingProduct), () => setEditingProduct(null));
  useBackHandler(Boolean(editingUser), () => setEditingUser(null));

  const [catForm, setCatForm] = useState({
    barcode: '',
    name: '',
    brand: '',
    category: 'fertilizers',
    net_weight: '',
    mrp: '',
    dosage: '',
    description: '',
    image_url: '',
  });
  const [uploadingImageKey, setUploadingImageKey] = useState('');

  const adminApi = useCallback(
    async (path, opts = {}) => {
      const res = await fetch(`/api/private-control${path}`, {
        ...opts,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          ...(opts.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) onLogout();
        throw new Error(data.error || 'Admin request failed');
      }
      return data;
    },
    [adminToken, onLogout]
  );

  const fetchAdminNotifications = useCallback(() => adminApi('/notifications'), [adminApi]);
  const markAdminNotifRead = useCallback((id) => adminApi(`/notifications/${id}/read`, { method: 'POST' }), [adminApi]);
  const markAllAdminNotifsRead = useCallback(() => adminApi('/notifications/read-all', { method: 'POST' }), [adminApi]);

  async function openPortalAs(role, userId = null) {
    try {
      const res = await adminApi('/portal-session', {
        method: 'POST',
        body: JSON.stringify({ role, userId }),
      });
      onAccessPortal?.(res.token, res.user);
    } catch (err) {
      flash(err.message);
    }
  }

  async function sendBroadcastNotification(e) {
    e.preventDefault();
    await adminApi('/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(broadcastForm),
    });
    setBroadcastForm({ recipientRole: 'all', title: '', message: '' });
    flash('App update alert sent to users!');
    refreshAll();
  }

  async function refreshAll() {
    setLoading(true);
    try {
      const [ov, sh, pr, us, inq, fb, cat, yd, eq, otpData] = await Promise.all([
        adminApi('/overview').catch(() => null),
        adminApi('/shops').catch(() => ({ shops: [] })),
        adminApi('/products').catch(() => ({ products: [] })),
        adminApi('/users').catch(() => ({ users: [] })),
        adminApi('/inquiries').catch(() => ({ inquiries: [] })),
        adminApi('/feedback').catch(() => ({ items: [] })),
        adminApi('/catalog').catch(() => ({ items: [] })),
        adminApi('/yields').catch(() => ({ yields: [], offers: [] })),
        adminApi('/equipment').catch(() => ({ items: [], inquiries: [] })),
        adminApi('/otp-settings').catch(() => null),
      ]);
      if (ov) {
        setOverview(ov);
        setAnnouncement(ov.settings?.announcement || '');
      }
      if (otpData?.settings) {
        setOtpConfig((prev) => ({
          ...prev,
          smtpUser: otpData.settings.smtpUser || '',
          smtpPass: otpData.settings.smtpPassMasked || '',
          smtpHost: otpData.settings.smtpHost || 'smtp.gmail.com',
          smtpPort: otpData.settings.smtpPort || 465,
          brevoApiKey: otpData.settings.brevoApiKeyMasked || '',
          resendApiKey: otpData.settings.resendApiKeyMasked || '',
          fast2smsApiKey: otpData.settings.fast2smsApiKeyMasked || '',
          msg91AuthKey: otpData.settings.msg91AuthKeyMasked || '',
          msg91TemplateId: otpData.settings.msg91TemplateId || '',
          twilioAccountSid: otpData.settings.twilioAccountSid || '',
          twilioAuthToken: otpData.settings.twilioAuthTokenMasked || '',
          twilioFromNumber: otpData.settings.twilioFromNumber || '',
          smsDisabled: Boolean(otpData.settings.smsDisabled),
          emailDisabled: Boolean(otpData.settings.emailDisabled),
        }));
      }
      setShops(sh.shops || []);
      setProducts(pr.products || []);
      setUsers(us.users || []);
      setInquiries(inq.inquiries || []);
      setFeedbackList(fb.items || []);
      setCatalog(cat.items || []);
      setYields(yd.yields || []);
      setYieldOffers(yd.offers || []);
      setEquipment(eq.items || []);
      setEquipmentInquiries(eq.inquiries || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  function flash(text) {
    setMsg(text);
    setTimeout(() => setMsg(''), 3500);
  }

  async function toggleMaintenance() {
    const next = !overview?.settings?.maintenance_mode;
    await adminApi('/settings', { method: 'PUT', body: JSON.stringify({ maintenance_mode: next }) });
    flash(`Maintenance mode ${next ? 'enabled' : 'disabled'}.`);
    await refreshAll();
    onSiteSettingsChanged?.();
  }

  async function saveAnnouncement(e) {
    e.preventDefault();
    await adminApi('/settings', { method: 'PUT', body: JSON.stringify({ announcement }) });
    flash('Website announcement updated.');
    await refreshAll();
    onSiteSettingsChanged?.();
  }

  async function saveOtpGatewaySettings(e) {
    e.preventDefault();
    setOtpSaving(true);
    try {
      const res = await adminApi('/otp-settings', {
        method: 'PUT',
        body: JSON.stringify(otpConfig),
      });
      const v = res.verificationStatus || {};
      flash(
        `OTP settings saved! Email OTP: ${v.emailOtpConfigured ? v.emailOtpProvider : 'off'} • SMS OTP: ${v.smsConfigured ? v.smsProvider : 'off'}`
      );
      await refreshAll();
    } catch (err) {
      flash(err.message);
    } finally {
      setOtpSaving(false);
    }
  }

  async function handleTestOtpSend() {
    if (!otpTestTarget.target.trim()) {
      flash('Enter a test Gmail/email or mobile number first.');
      return;
    }
    setOtpSaving(true);
    try {
      const res = await adminApi('/otp-settings/test', {
        method: 'POST',
        body: JSON.stringify(otpTestTarget),
      });
      flash(res.message || 'Test OTP sent!');
    } catch (err) {
      flash(err.message);
    } finally {
      setOtpSaving(false);
    }
  }

  async function updateShop(id, body) {
    await adminApi(`/shops/${id}`, { method: 'PUT', body: JSON.stringify(body) });
    refreshAll();
  }

  async function saveShopModal(e) {
    e.preventDefault();
    if (!editingShop) return;
    await adminApi(`/shops/${editingShop.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingShop),
    });
    flash(`Saved shop "${editingShop.shop_name}".`);
    setEditingShop(null);
    refreshAll();
  }

  async function deleteShop(id) {
    if (!window.confirm('Delete this shop and all its products?')) return;
    await adminApi(`/shops/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  async function updateProduct(id, body) {
    await adminApi(`/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });
    refreshAll();
  }

  async function saveProductModal(e) {
    e.preventDefault();
    if (!editingProduct) return;
    if (editingProduct.id) {
      await adminApi(`/products/${editingProduct.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...editingProduct,
          price: Number(editingProduct.price),
          quantity: Number(editingProduct.quantity),
        }),
      });
      flash(`Updated product "${editingProduct.name}".`);
    } else {
      await adminApi('/products', {
        method: 'POST',
        body: JSON.stringify({
          ...editingProduct,
          price: Number(editingProduct.price),
          quantity: Number(editingProduct.quantity),
        }),
      });
      flash(`Added product "${editingProduct.name}".`);
    }
    setEditingProduct(null);
    refreshAll();
  }

  async function deleteProduct(id) {
    if (!window.confirm('Delete this product listing?')) return;
    await adminApi(`/products/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  async function toggleUserStatus(id, current, verify = false) {
    const nextStatus = current === 'active' ? 'suspended' : 'active';
    await adminApi(`/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus, verify }),
    });
    flash(nextStatus === 'active' && current === 'pending' ? 'Account approved and verified!' : `User status updated to ${nextStatus}.`);
    refreshAll();
  }

  async function toggleUserVerified(id, currentVerified) {
    await adminApi(`/users/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ verified: !currentVerified }),
    });
    flash(!currentVerified ? 'Account marked Admin Verified!' : 'Admin Verified badge removed.');
    refreshAll();
  }

  async function saveUserModal(e) {
    e.preventDefault();
    if (!editingUser) return;
    await adminApi(`/users/${editingUser.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingUser),
    });
    flash(`Updated user "${editingUser.name}".`);
    setEditingUser(null);
    refreshAll();
  }

  async function deleteUser(id) {
    if (!window.confirm('Permanently delete this user and all their shops/listings?')) return;
    await adminApi(`/users/${id}`, { method: 'DELETE' });
    flash('User deleted.');
    refreshAll();
  }

  async function updateInquiryStatus(id, status) {
    await adminApi(`/inquiries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    flash(`Updated inquiry #${id} status to ${status}.`);
    refreshAll();
  }

  async function deleteInquiry(id) {
    await adminApi(`/inquiries/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  async function addCatalogItem(e) {
    e.preventDefault();
    await adminApi('/catalog', { method: 'POST', body: JSON.stringify(catForm) });
    setCatForm({
      barcode: '',
      name: '',
      brand: '',
      category: 'fertilizers',
      net_weight: '',
      mrp: '',
      dosage: '',
      description: '',
      image_url: '',
    });
    flash('Saved product to master barcode catalog.');
    refreshAll();
  }

  async function uploadAdminImage(file) {
    const dataUrl = await compressImageFile(file);
    const res = await adminApi('/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  }

  async function uploadAdminVideo(file) {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Video must be 3 MB or smaller, or paste a video link.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    const res = await adminApi('/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  }

  async function handleProductImageUpload(product, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImageKey(`prod-${product.id}`);
    try {
      const url = await uploadAdminImage(file);
      await adminApi(`/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({ image_url: url }),
      });
      flash(`Updated product image for "${product.name}".`);
      refreshAll();
    } catch (err) {
      flash(err.message);
    } finally {
      setUploadingImageKey('');
    }
  }

  async function handleCatalogFormImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImageKey('cat-form');
    try {
      const url = await uploadAdminImage(file);
      setCatForm((prev) => ({ ...prev, image_url: url }));
      flash('Catalog product image uploaded!');
    } catch (err) {
      flash(err.message);
    } finally {
      setUploadingImageKey('');
    }
  }

  async function handleCatalogRowImageUpload(item, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImageKey(`cat-${item.barcode}`);
    try {
      const url = await uploadAdminImage(file);
      await adminApi('/catalog', {
        method: 'POST',
        body: JSON.stringify({ ...item, image_url: url }),
      });
      flash(`Updated catalog image for "${item.name}".`);
      refreshAll();
    } catch (err) {
      flash(err.message);
    } finally {
      setUploadingImageKey('');
    }
  }

  async function deleteCatalogItem(barcode) {
    await adminApi(`/catalog/${encodeURIComponent(barcode)}`, { method: 'DELETE' });
    refreshAll();
  }

  async function submitFeedbackReply(id) {
    const text = (replyDrafts[id] || '').trim();
    if (!text) return;
    await adminApi(`/feedback/${id}/reply`, {
      method: 'PUT',
      body: JSON.stringify({ admin_reply: text }),
    });
    setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    flash('Clarification saved and visible to the user!');
    refreshAll();
  }

  async function deleteFeedbackItem(id) {
    await adminApi(`/feedback/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  if (loading && !overview) {
    return <div className="py-16 text-center text-stone-500">Loading private admin console...</div>;
  }

  const stats = overview?.stats || {};
  const filteredProducts = products.filter((p) => productCatFilter === 'all' || p.category === productCatFilter);
  const filteredUsers = users.filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter);

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="rounded-3xl bg-stone-900 text-white p-6 shadow-lg border border-emerald-700/60 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold">Farmer&apos;s Connect — Owner Control Center</h2>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  Full Platform Control
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Signed in as {adminUser?.username} • See, monitor, edit &amp; directly access every feature
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NotificationCenter
              fetchNotifications={fetchAdminNotifications}
              onMarkRead={markAdminNotifRead}
              onMarkAllRead={markAllAdminNotifsRead}
              onNavigate={(n) => {
                if (n.link_tab) setTab(n.link_tab);
                refreshAll();
              }}
              buttonClassName="relative inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-stone-800 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-stone-700"
            />
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2 text-xs font-bold hover:bg-stone-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600/90 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock &amp; Exit Admin
            </button>
          </div>
        </div>

        {/* Direct Portal Access Buttons */}
        <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mr-1">
            Access All Feature Portals:
          </span>
          <button
            type="button"
            onClick={() => openPortalAs('farmer')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
          >
            <Sprout className="h-3.5 w-3.5 text-amber-300" />
            Open Farmer Categories &amp; Pages
          </button>
          <button
            type="button"
            onClick={() => openPortalAs('shop_owner')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 border border-stone-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-stone-700"
          >
            <Store className="h-3.5 w-3.5 text-emerald-400" />
            Open Shop Owner Portal
          </button>
          <button
            type="button"
            onClick={() => openPortalAs('merchant')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Open Buyer / Merchant Portal
          </button>
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {msg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['overview', 'Overview & Control', Activity],
          ['shops', `Shops (${shops.length})`, Store],
          ['products', `Products (${products.length})`, Package],
          ['yields', `Crop Yields (${yields.length})`, Sprout],
          ['equipment', `Equipment & Livestock (${equipment.length})`, Tractor],
          [
            'users',
            `Users (${users.length})${users.some((u) => u.status === 'pending') ? ` • ${users.filter((u) => u.status === 'pending').length} Pending` : ''}`,
            Users,
          ],
          ['inquiries', `Shop Orders (${inquiries.length})`, MessageSquare],
          ['feedback', `Queries & Feedback (${feedbackList.filter((f) => f.status === 'open').length})`, MessageCircleQuestion],
          ['catalog', `Barcode Catalog (${catalog.length})`, Barcode],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Pending Approvals', stats.pendingApprovals ?? 0],
              ['Registered Farmers', stats.farmers],
              ['Shop Owners / Verified Shops', `${stats.shopOwners} / ${stats.shopsVerified ?? stats.shopsActive}`],
              ['Buyers / Verified Merchants', `${stats.merchants} / ${stats.verifiedMerchants ?? 0}`],
              ['Published / Total Products', `${stats.productsPublished} / ${stats.productsTotal}`],
              ['Active / Total Crop Yields', `${stats.yieldsActive} / ${stats.yieldsTotal}`],
              ['Yield Offers Logged', stats.yieldOffersTotal],
              ['Equipment / Open Queries', `${stats.equipmentTotal} / ${stats.feedbackOpen}`],
            ].map(([label, val]) => (
              <div key={label} className="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</div>
                <div className="text-2xl font-extrabold text-stone-900 mt-1">{val ?? 0}</div>
              </div>
            ))}
          </div>

          {Number(stats.pendingApprovals || 0) > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-sm">
              <div className="font-bold text-amber-950">
                ⏳ {stats.pendingApprovals} Shop Owner / Merchant account(s) waiting for Admin approval &amp; verification.
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserRoleFilter('pending');
                  setTab('users');
                }}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
              >
                Review Pending Accounts →
              </button>
            </div>
          )}

          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-stone-900">Live Mobile &amp; Gmail OTP Setup (No Vercel Redeploy Needed)</h3>
                <p className="text-xs text-stone-500">
                  Add a free Gmail App Password for instant 6-digit Gmail OTP, or add Fast2SMS / MSG91 / Twilio for Mobile SMS OTP.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span
                  className={`rounded-full px-3 py-1 font-bold ${
                    overview?.verificationStatus?.emailOtpConfigured
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  Gmail / Email OTP: {overview?.verificationStatus?.emailOtpConfigured ? overview.verificationStatus.emailOtpProvider : 'Off'}
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-bold ${
                    overview?.verificationStatus?.smsConfigured
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  Mobile SMS OTP: {overview?.verificationStatus?.smsConfigured ? overview.verificationStatus.smsProvider : 'Off'}
                </span>
              </div>
            </div>

            <form onSubmit={saveOtpGatewaySettings} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-950">Free Gmail / Email 6-Digit OTP</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600">
                    <input
                      type="checkbox"
                      checked={!otpConfig.emailDisabled}
                      onChange={(e) => setOtpConfig((p) => ({ ...p, emailDisabled: !e.target.checked }))}
                    />
                    Enabled
                  </label>
                </div>
                <input
                  value={otpConfig.smtpUser}
                  onChange={(e) => setOtpConfig((p) => ({ ...p, smtpUser: e.target.value }))}
                  placeholder="Gmail address (e.g. yourname@gmail.com)"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={otpConfig.smtpPass}
                  onChange={(e) => setOtpConfig((p) => ({ ...p, smtpPass: e.target.value }))}
                  placeholder="16-char Google App Password (myaccount.google.com/apppasswords)"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-emerald-800 underline"
                  >
                    Create Google App Password ↗
                  </a>
                  <a
                    href="https://app.brevo.com/settings/keys/api"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-sky-800 underline"
                  >
                    Or Free Brevo Key ↗
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={otpConfig.brevoApiKey}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, brevoApiKey: e.target.value }))}
                    placeholder="Or Brevo API Key (optional)"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={otpConfig.resendApiKey}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, resendApiKey: e.target.value }))}
                    placeholder="Or Resend API Key (optional)"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-sky-950">Mobile SMS 6-Digit OTP</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600">
                    <input
                      type="checkbox"
                      checked={!otpConfig.smsDisabled}
                      onChange={(e) => setOtpConfig((p) => ({ ...p, smsDisabled: !e.target.checked }))}
                    />
                    Enabled
                  </label>
                </div>
                <input
                  value={otpConfig.fast2smsApiKey}
                  onChange={(e) => setOtpConfig((p) => ({ ...p, fast2smsApiKey: e.target.value }))}
                  placeholder="Fast2SMS API Key (Indian SMS)"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={otpConfig.msg91AuthKey}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, msg91AuthKey: e.target.value }))}
                    placeholder="Or MSG91 Auth Key"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={otpConfig.msg91TemplateId}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, msg91TemplateId: e.target.value }))}
                    placeholder="MSG91 Template ID"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={otpConfig.twilioAccountSid}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, twilioAccountSid: e.target.value }))}
                    placeholder="Twilio SID"
                    className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="password"
                    value={otpConfig.twilioAuthToken}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, twilioAuthToken: e.target.value }))}
                    placeholder="Twilio Token"
                    className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    value={otpConfig.twilioFromNumber}
                    onChange={(e) => setOtpConfig((p) => ({ ...p, twilioFromNumber: e.target.value }))}
                    placeholder="Twilio From #"
                    className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="lg:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={otpSaving}
                  className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {otpSaving ? 'Saving...' : 'Save & Activate OTP Settings'}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={otpTestTarget.channel}
                    onChange={(e) => setOtpTestTarget((p) => ({ ...p, channel: e.target.value }))}
                    className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="email">Test Email / Gmail</option>
                    <option value="phone">Test Mobile SMS</option>
                  </select>
                  <input
                    value={otpTestTarget.target}
                    onChange={(e) => setOtpTestTarget((p) => ({ ...p, target: e.target.value }))}
                    placeholder={otpTestTarget.channel === 'email' ? 'test@gmail.com' : '10-digit mobile'}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={otpSaving}
                    onClick={handleTestOtpSend}
                    className="rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-60"
                  >
                    Send Test OTP
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs space-y-4">
              <h3 className="font-extrabold text-stone-900">Website Status &amp; Announcement Control</h3>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-50 border border-stone-200 p-4">
                <div className="flex items-center gap-2">
                  {overview?.settings?.maintenance_mode ? (
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  )}
                  <span className="text-sm font-bold">
                    {overview?.settings?.maintenance_mode ? 'Maintenance Mode ON' : 'Website Live & Online'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleMaintenance}
                  className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                    overview?.settings?.maintenance_mode
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {overview?.settings?.maintenance_mode ? 'Bring Website Online' : 'Enable Maintenance Mode'}
                </button>
              </div>

              <form onSubmit={saveAnnouncement} className="space-y-2.5">
                <label className="block text-xs font-bold text-stone-700">Top Announcement Banner</label>
                <textarea
                  rows="2"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  Save Announcement
                </button>
              </form>
            </div>

            <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs space-y-4">
              <h3 className="font-extrabold text-stone-900">Category Stock Summary</h3>
              {(overview?.categoryStats || []).map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between rounded-2xl bg-stone-50 border border-stone-200 px-4 py-3 text-sm"
                >
                  <span className="font-bold capitalize text-stone-800">{c.category}</span>
                  <span className="text-xs font-semibold text-stone-600">
                    {c.count} listings • {c.total_stock || 0} total units
                  </span>
                </div>
              ))}

              <form onSubmit={sendBroadcastNotification} className="pt-3 border-t border-stone-200 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <BellRing className="h-4 w-4 text-emerald-700" />
                  Send App Update / Alert Notification
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={broadcastForm.recipientRole}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, recipientRole: e.target.value })}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="all">All Users (Farmers, Shops &amp; Merchants)</option>
                    <option value="farmer">Farmers Only</option>
                    <option value="shop_owner">Shop Owners Only</option>
                    <option value="merchant">Buyers / Merchants Only</option>
                  </select>
                  <input
                    required
                    value={broadcastForm.title}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                    placeholder="Alert title (e.g., New Urea Stock Alert)"
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  required
                  rows="2"
                  value={broadcastForm.message}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                  placeholder="Write update details or clarification notice..."
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
                >
                  Push Notification Alert
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs">
            <h3 className="font-extrabold text-stone-900 mb-3">Live Activity Monitor</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 uppercase">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.logs || []).map((l) => (
                    <tr key={l.id} className="border-b border-stone-100">
                      <td className="py-2.5 pr-3 text-stone-500 whitespace-nowrap">
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] mr-1">{l.actor_role}</span>
                        {l.actor_name}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-emerald-800">{l.action}</td>
                      <td className="py-2.5 text-stone-700">{l.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SHOPS */}
      {tab === 'shops' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Shop</th>
                <th className="py-2 pr-3">Owner &amp; Contact</th>
                <th className="py-2 pr-3">Products</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s.id} className="border-b border-stone-100">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-stone-900">{s.shop_name}</div>
                    <div className="text-stone-500">
                      {s.address}, {s.city}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div>{s.owner_name}</div>
                    <div className="text-stone-500">📞 {s.contact_number}</div>
                  </td>
                  <td className="py-3 pr-3">
                    {s.published_count} published / {s.product_count} total
                  </td>
                  <td className="py-3 pr-3 space-x-1">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        s.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {s.status}
                    </span>
                    {s.verified === 1 && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800">Verified</span>
                    )}
                  </td>
                  <td className="py-3 space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditingShop({ ...s, delivery_available: Boolean(s.delivery_available) })}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => openPortalAs('shop_owner', s.owner_id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <ExternalLink className="h-3 w-3" /> Access Shop
                    </button>
                    <button
                      type="button"
                      onClick={() => updateShop(s.id, { verified: !s.verified })}
                      className="rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      {s.verified ? 'Unverify' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateShop(s.id, { status: s.status === 'active' ? 'suspended' : 'active' })}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
                    >
                      {s.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteShop(s.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: PRODUCTS */}
      {tab === 'products' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'fertilizers', 'pesticides', 'insecticides'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setProductCatFilter(c)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize border ${
                    productCatFilter === c ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-stone-50 text-stone-700 border-stone-200'
                  }`}
                >
                  {c === 'all' ? `All Categories (${products.length})` : c}
                </button>
              ))}
            </div>
            {shops.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setEditingProduct({
                    id: null,
                    shop_id: shops[0].id,
                    barcode: '',
                    name: '',
                    brand: '',
                    category: 'fertilizers',
                    net_weight: '',
                    price: '',
                    quantity: 10,
                    dosage: '',
                    description: '',
                    image_url: '',
                    photos: [],
                    video_url: '',
                    is_published: true,
                    is_available: true,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
              >
                <Plus className="h-4 w-4" />
                Add Product to Shop
              </button>
            )}
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Product &amp; Media</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Shop</th>
                <th className="py-2 pr-3">Weight / Price</th>
                <th className="py-2 pr-3">Stock &amp; Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => (
                <tr key={p.id} className="border-b border-stone-100">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      {p.image_url ? (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="h-10 w-10 rounded-lg object-cover border border-stone-200 bg-white shrink-0"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 text-stone-400 shrink-0">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-stone-900">{p.name}</div>
                        <div className="text-stone-500 flex flex-wrap items-center gap-1.5">
                          <span>
                            {p.brand} {p.barcode ? `• #${p.barcode}` : ''}
                          </span>
                          {p.product_photos?.length > 1 && (
                            <span className="text-emerald-700 font-semibold">({p.product_photos.length} photos)</span>
                          )}
                          {p.video_url && <span className="text-sky-700 font-semibold">• Video</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3 capitalize font-semibold">{p.category}</td>
                  <td className="py-3 pr-3">
                    {p.shop_name} ({p.city})
                  </td>
                  <td className="py-3 pr-3">
                    {p.net_weight} • ₹{p.price}
                  </td>
                  <td className="py-3 pr-3 space-x-1">
                    <span className="font-bold mr-1">Qty: {p.quantity}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        p.is_published ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="py-3 space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...p,
                          photos: p.product_photos?.length ? p.product_photos : p.image_url ? [p.image_url] : [],
                          video_url: p.video_url || '',
                          is_published: Boolean(p.is_published),
                          is_available: Boolean(p.is_available),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100">
                      <Upload className="h-3 w-3" />
                      <span>
                        {uploadingImageKey === `prod-${p.id}`
                          ? 'Uploading...'
                          : p.image_url
                            ? 'Image'
                            : 'Add Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleProductImageUpload(p, e)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => updateProduct(p.id, { is_published: !p.is_published })}
                      className="rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      {p.is_published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateProduct(p.id, { is_available: !p.is_available })}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800"
                    >
                      {p.is_available ? 'Mark Out' : 'Mark Available'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(p.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: CROP YIELDS & OFFERS */}
      {tab === 'yields' && (
        <AdminYieldsSection
          yields={yields}
          yieldOffers={yieldOffers}
          adminApi={adminApi}
          uploadAdminImage={uploadAdminImage}
          refreshAll={refreshAll}
          flash={flash}
        />
      )}

      {/* TAB: FARMING EQUIPMENT & LIVESTOCK */}
      {tab === 'equipment' && (
        <AdminEquipmentSection
          equipment={equipment}
          equipmentInquiries={equipmentInquiries}
          adminApi={adminApi}
          uploadAdminImage={uploadAdminImage}
          refreshAll={refreshAll}
          flash={flash}
        />
      )}

      {/* TAB: USERS */}
      {tab === 'users' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              ['all', `All Users (${users.length})`],
              ['pending', `Pending Approval (${users.filter((u) => u.status === 'pending').length})`],
              ['farmer', `Farmers (${users.filter((u) => u.role === 'farmer').length})`],
              ['shop_owner', `Shop Owners (${users.filter((u) => u.role === 'shop_owner').length})`],
              ['merchant', `Buyers / Merchants (${users.filter((u) => u.role === 'merchant').length})`],
            ].map(([r, label]) => (
              <button
                key={r}
                type="button"
                onClick={() => setUserRoleFilter(r)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border ${
                  userRoleFilter === r
                    ? r === 'pending'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-stone-50 text-stone-700 border-stone-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Phone &amp; Email</th>
                <th className="py-2 pr-3">Location / Shop</th>
                <th className="py-2 pr-3">Status &amp; Verification</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {users
                .filter((u) =>
                  userRoleFilter === 'all'
                    ? true
                    : userRoleFilter === 'pending'
                      ? u.status === 'pending'
                      : u.role === userRoleFilter
                )
                .map((u) => (
                <tr key={u.id} className="border-b border-stone-100">
                  <td className="py-3 pr-3 font-bold text-stone-900">{u.name}</td>
                  <td className="py-3 pr-3 capitalize">{u.role.replace('_', ' ')}</td>
                  <td className="py-3 pr-3">
                    {u.phone} {u.email ? `• ${u.email}` : ''}
                  </td>
                  <td className="py-3 pr-3">
                    {u.location_name || '-'} {u.shop_name ? `• 🏪 ${u.shop_name}` : ''}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          u.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : u.status === 'pending'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {u.status === 'pending' ? 'pending approval' : u.status}
                      </span>
                      {Number(u.admin_verified) === 1 && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800">Admin Verified</span>
                      )}
                      {Number(u.email_verified) === 1 && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-bold text-emerald-800">
                          Email Verified
                        </span>
                      )}
                      {Number(u.phone_verified) === 1 && (
                        <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 font-bold text-teal-800">
                          Phone Verified
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 space-x-1.5 whitespace-nowrap">
                    {u.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u.id, u.status, true)}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white hover:bg-emerald-800"
                      >
                        Approve &amp; Verify
                      </button>
                    ) : (
                      (u.role === 'shop_owner' || u.role === 'merchant') && (
                        <button
                          type="button"
                          onClick={() => toggleUserVerified(u.id, Number(u.admin_verified) === 1)}
                          className="rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 font-bold text-sky-900 hover:bg-sky-100"
                        >
                          {Number(u.admin_verified) === 1 ? 'Unverify' : 'Verify'}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => openPortalAs(u.role, u.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <ExternalLink className="h-3 w-3" /> Open Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUser({ ...u })}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    {u.status !== 'pending' && (
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u.id, u.status)}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteUser(u.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: INQUIRIES */}
      {tab === 'inquiries' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto">
          {inquiries.length === 0 ? (
            <p className="text-sm text-stone-500">No farmer inquiries logged yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 uppercase">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Farmer</th>
                  <th className="py-2 pr-3">Shop &amp; Product</th>
                  <th className="py-2 pr-3">Message</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Control</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((i) => (
                  <tr key={i.id} className="border-b border-stone-100">
                    <td className="py-2.5 pr-3 text-stone-500 whitespace-nowrap">{new Date(i.created_at).toLocaleString()}</td>
                    <td className="py-2.5 pr-3">
                      {i.farmer_name} ({i.farmer_phone})
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold">{i.shop_name}</div>
                      <div className="text-stone-500">{i.product_name || 'General'} (Qty: {i.requested_quantity || 1})</div>
                    </td>
                    <td className="py-2.5 pr-3">{i.message}</td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={i.status || 'new'}
                        onChange={(e) => updateInquiryStatus(i.id, e.target.value)}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold"
                      >
                        {['new', 'accepted', 'ready', 'delivered', 'unavailable', 'responded'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => deleteInquiry(i.id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB: QUERIES & FEEDBACK */}
      {tab === 'feedback' && (
        <div className="space-y-4">
          {feedbackList.length === 0 ? (
            <div className="rounded-3xl bg-white border border-stone-200 p-6 text-sm text-stone-500">
              No user queries or feedback submitted yet.
            </div>
          ) : (
            feedbackList.map((fb) => (
              <div key={fb.id} className="rounded-3xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        fb.type === 'feedback' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {fb.type}
                    </span>
                    <span className="font-extrabold text-stone-900 text-sm">{fb.subject}</span>
                    <span className="text-xs text-stone-500">
                      by <strong>{fb.user_name}</strong> ({fb.user_role}) • 📞 {fb.user_phone || '-'}
                      {fb.user_email ? ` • ✉️ ${fb.user_email}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {fb.email_sent === 1 && (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Emailed to Admin
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        fb.status === 'clarified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {fb.status === 'clarified' ? 'Clarified' : 'Needs Clarification'}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteFeedbackItem(fb.id)}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-stone-700">{fb.message}</p>
                {fb.rating && <div className="text-xs font-bold text-amber-600">Rating: {'★'.repeat(fb.rating)}</div>}

                {fb.admin_reply && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950">
                    <strong>Your Clarification:</strong> {fb.admin_reply}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={replyDrafts[fb.id] ?? ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [fb.id]: e.target.value }))}
                    placeholder={
                      fb.admin_reply ? 'Update your clarification reply...' : 'Write your clarification reply for this user...'
                    }
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => submitFeedbackReply(fb.id)}
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    {fb.admin_reply ? 'Update Clarification' : 'Send Clarification'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: BARCODE CATALOG */}
      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={addCatalogItem}
            className="lg:col-span-4 rounded-3xl bg-white border border-stone-200 p-5 shadow-xs space-y-3"
          >
            <h3 className="font-extrabold text-stone-900">Add Master Barcode Entry</h3>
            <input
              required
              value={catForm.barcode}
              onChange={(e) => setCatForm({ ...catForm, barcode: e.target.value })}
              placeholder="Barcode number"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-mono"
            />
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="Product name"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              required
              value={catForm.brand}
              onChange={(e) => setCatForm({ ...catForm, brand: e.target.value })}
              placeholder="Brand"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <select
              value={catForm.category}
              onChange={(e) => setCatForm({ ...catForm, category: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              <option value="fertilizers">Fertilizers</option>
              <option value="pesticides">Pesticides</option>
              <option value="insecticides">Insecticides</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={catForm.net_weight}
                onChange={(e) => setCatForm({ ...catForm, net_weight: e.target.value })}
                placeholder="Net weight (e.g. 1 L)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                step="0.01"
                value={catForm.mrp}
                onChange={(e) => setCatForm({ ...catForm, mrp: e.target.value })}
                placeholder="MRP (₹)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              value={catForm.dosage}
              onChange={(e) => setCatForm({ ...catForm, dosage: e.target.value })}
              placeholder="Dosage"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <textarea
              rows="2"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              placeholder="Description"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                  Product Image (Optional)
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200">
                  <Upload className="h-3 w-3" />
                  {uploadingImageKey === 'cat-form' ? 'Uploading...' : catForm.image_url ? 'Change Image' : 'Add Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleCatalogFormImageUpload} />
                </label>
              </div>
              <input
                type="text"
                value={catForm.image_url}
                onChange={(e) => setCatForm({ ...catForm, image_url: e.target.value })}
                placeholder="Or paste product image URL"
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
              />
              {catForm.image_url && (
                <div className="relative inline-block">
                  <img
                    src={catForm.image_url}
                    alt="Catalog product preview"
                    className="h-14 w-14 rounded-xl object-cover border border-stone-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setCatForm((prev) => ({ ...prev, image_url: '' }))}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-bold"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Save Barcode Product
            </button>
          </form>

          <div className="lg:col-span-8 rounded-3xl bg-white border border-stone-200 p-5 shadow-xs overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 uppercase">
                  <th className="py-2 pr-3">Barcode</th>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Weight / MRP</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((c) => (
                  <tr key={c.barcode} className="border-b border-stone-100">
                    <td className="py-2.5 pr-3 font-mono text-emerald-800">{c.barcode}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        {c.image_url ? (
                          <img
                            src={c.image_url}
                            alt={c.name}
                            className="h-9 w-9 rounded-lg object-cover border border-stone-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 text-stone-400 shrink-0">
                            <ImageIcon className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold">{c.name}</div>
                          <div className="text-stone-500">{c.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{c.category}</td>
                    <td className="py-2.5 pr-3">
                      {c.net_weight} • ₹{c.mrp}
                    </td>
                    <td className="py-2.5 whitespace-nowrap space-x-2">
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100">
                        <Upload className="h-3 w-3" />
                        <span>
                          {uploadingImageKey === `cat-${c.barcode}`
                            ? 'Uploading...'
                            : c.image_url
                              ? 'Image'
                              : 'Add Image'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleCatalogRowImageUpload(c, e)}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteCatalogItem(c.barcode)}
                        className="text-stone-400 hover:text-red-600 align-middle"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT SHOP MODAL */}
      {editingShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveShopModal} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-stone-900">Edit Shop Details</h4>
              <button type="button" onClick={() => setEditingShop(null)}><X className="h-5 w-5" /></button>
            </div>
            <input required value={editingShop.shop_name} onChange={(e) => setEditingShop({ ...editingShop, shop_name: e.target.value })} placeholder="Shop Name *" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={editingShop.contact_number} onChange={(e) => setEditingShop({ ...editingShop, contact_number: e.target.value })} placeholder="Contact Phone *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input value={editingShop.whatsapp_number || ''} onChange={(e) => setEditingShop({ ...editingShop, whatsapp_number: e.target.value })} placeholder="WhatsApp Phone" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input required value={editingShop.city} onChange={(e) => setEditingShop({ ...editingShop, city: e.target.value })} placeholder="City *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input value={editingShop.district || ''} onChange={(e) => setEditingShop({ ...editingShop, district: e.target.value })} placeholder="District" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            </div>
            <input required value={editingShop.address} onChange={(e) => setEditingShop({ ...editingShop, address: e.target.value })} placeholder="Full Address *" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <input value={editingShop.delivery_notes || ''} onChange={(e) => setEditingShop({ ...editingShop, delivery_notes: e.target.value })} placeholder="Delivery notes" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={editingShop.delivery_available} onChange={(e) => setEditingShop({ ...editingShop, delivery_available: e.target.checked })} />
              Delivery Available
            </label>
            <button type="submit" className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
              Save Shop Changes
            </button>
          </form>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveProductModal} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-stone-900">{editingProduct.id ? `Edit Product #${editingProduct.id}` : 'Add Product to Shop'}</h4>
              <button type="button" onClick={() => setEditingProduct(null)}><X className="h-5 w-5" /></button>
            </div>
            {!editingProduct.id && (
              <select
                value={editingProduct.shop_id}
                onChange={(e) => setEditingProduct({ ...editingProduct, shop_id: Number(e.target.value) })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
              >
                {shops.map((s) => <option key={s.id} value={s.id}>{s.shop_name} ({s.city})</option>)}
              </select>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input required value={editingProduct.name} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} placeholder="Product Name *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input required value={editingProduct.brand} onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })} placeholder="Brand *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <select value={editingProduct.category} onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })} className="rounded-xl border border-stone-300 px-3 py-2 text-xs">
                <option value="fertilizers">Fertilizers</option>
                <option value="pesticides">Pesticides</option>
                <option value="insecticides">Insecticides</option>
              </select>
              <input required value={editingProduct.net_weight} onChange={(e) => setEditingProduct({ ...editingProduct, net_weight: e.target.value })} placeholder="Net Weight *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input required type="number" step="0.01" value={editingProduct.price} onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })} placeholder="Price (₹) *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold" />
              <input type="number" min="0" value={editingProduct.quantity} onChange={(e) => setEditingProduct({ ...editingProduct, quantity: e.target.value })} placeholder="Stock Qty" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            </div>
            <input value={editingProduct.dosage || ''} onChange={(e) => setEditingProduct({ ...editingProduct, dosage: e.target.value })} placeholder="Recommended dosage" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <textarea rows="2" value={editingProduct.description || ''} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} placeholder="Description" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1">
                  <Upload className="h-3 w-3" /> {uploadingImageKey === 'modal-prod' ? 'Uploading...' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingImageKey('modal-prod');
                      try {
                        const url = await uploadAdminImage(f);
                        setEditingProduct((p) => ({
                          ...p,
                          photos: [...(p.photos || []), url].slice(0, 6),
                          image_url: p.image_url || url,
                        }));
                      } finally {
                        setUploadingImageKey('');
                      }
                    }}
                  />
                </label>
                <label className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1">
                  <Video className="h-3 w-3" /> Upload Video (&lt;=3 MB)
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingImageKey('modal-prod');
                      try {
                        const url = await uploadAdminVideo(f);
                        setEditingProduct((p) => ({ ...p, video_url: url }));
                      } catch (err) {
                        flash(err.message);
                      } finally {
                        setUploadingImageKey('');
                      }
                    }}
                  />
                </label>
              </div>
              {editingProduct.photos?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editingProduct.photos.map((u, idx) => (
                    <div key={idx} className="relative inline-block">
                      <img src={u} alt="" className="h-14 w-14 rounded-lg object-cover border" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct((p) => {
                            const next = p.photos.filter((_, i) => i !== idx);
                            return { ...p, photos: next, image_url: next[0] || '' };
                          })
                        }
                        className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-600 text-white text-[9px]"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <input value={editingProduct.video_url || ''} onChange={(e) => setEditingProduct({ ...editingProduct, video_url: e.target.value })} placeholder="Video URL (YouTube / Drive / MP4)" className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs" />
            </div>

            <div className="flex gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={editingProduct.is_published} onChange={(e) => setEditingProduct({ ...editingProduct, is_published: e.target.checked })} />
                Published
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={editingProduct.is_available} onChange={(e) => setEditingProduct({ ...editingProduct, is_available: e.target.checked })} />
                Available
              </label>
            </div>
            <button type="submit" className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
              {editingProduct.id ? 'Save Product Changes' : 'Add Product'}
            </button>
          </form>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveUserModal} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-stone-900">Edit User Account</h4>
              <button type="button" onClick={() => setEditingUser(null)}><X className="h-5 w-5" /></button>
            </div>
            <input required value={editingUser.name} onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })} placeholder="Name *" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold" />
            <input required value={editingUser.phone} onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })} placeholder="Phone *" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <input value={editingUser.email || ''} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} placeholder="Email" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <input value={editingUser.location_name || ''} onChange={(e) => setEditingUser({ ...editingUser, location_name: e.target.value })} placeholder="Location" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={editingUser.role} onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })} className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold">
                <option value="farmer">Farmer</option>
                <option value="shop_owner">Shop Owner</option>
                <option value="merchant">Buyer / Merchant</option>
              </select>
              <select value={editingUser.status} onChange={(e) => setEditingUser({ ...editingUser, status: e.target.value })} className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold">
                <option value="pending">Pending Approval</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-stone-700">
              <input
                type="checkbox"
                checked={Boolean(editingUser.admin_verified)}
                onChange={(e) => setEditingUser({ ...editingUser, admin_verified: e.target.checked ? 1 : 0 })}
              />
              Admin Verified Badge
            </label>
            <button type="submit" className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
              Save User Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
