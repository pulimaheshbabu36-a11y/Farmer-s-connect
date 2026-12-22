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
} from 'lucide-react';
import { compressImageFile } from '../api';
import NotificationCenter from './NotificationCenter';

export default function AdminDashboard({ adminToken, adminUser, onLogout, onSiteSettingsChanged }) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [catalog, setCatalog] = useState([]);
  const [announcement, setAnnouncement] = useState('');
  const [broadcastForm, setBroadcastForm] = useState({ recipientRole: 'all', title: '', message: '' });
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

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

  const adminApi = useCallback(async (path, opts = {}) => {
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
  }, [adminToken, onLogout]);

  const fetchAdminNotifications = useCallback(() => adminApi('/notifications'), [adminApi]);
  const markAdminNotifRead = useCallback((id) => adminApi(`/notifications/${id}/read`, { method: 'POST' }), [adminApi]);
  const markAllAdminNotifsRead = useCallback(() => adminApi('/notifications/read-all', { method: 'POST' }), [adminApi]);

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
      const [ov, sh, pr, us, inq, fb, cat] = await Promise.all([
        adminApi('/overview'),
        adminApi('/shops'),
        adminApi('/products'),
        adminApi('/users'),
        adminApi('/inquiries'),
        adminApi('/feedback'),
        adminApi('/catalog'),
      ]);
      setOverview(ov);
      setAnnouncement(ov.settings?.announcement || '');
      setShops(sh.shops || []);
      setProducts(pr.products || []);
      setUsers(us.users || []);
      setInquiries(inq.inquiries || []);
      setFeedbackList(fb.items || []);
      setCatalog(cat.items || []);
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
    setTimeout(() => setMsg(''), 3000);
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

  async function updateShop(id, body) {
    await adminApi(`/shops/${id}`, { method: 'PUT', body: JSON.stringify(body) });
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

  async function deleteProduct(id) {
    if (!window.confirm('Delete this product listing?')) return;
    await adminApi(`/products/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  async function toggleUserStatus(id, current) {
    await adminApi(`/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: current === 'active' ? 'suspended' : 'active' }),
    });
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

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="rounded-3xl bg-stone-900 text-white p-6 shadow-lg border border-emerald-700/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold">Farmer&apos;s Connect — Owner Control Center</h2>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                Private Admin Session
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Signed in as {adminUser?.username} • Hidden from farmers and shop owners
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

      {msg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {msg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['overview', 'Overview & Site Control', Activity],
          ['shops', `Shops (${shops.length})`, Store],
          ['products', `Products (${products.length})`, Package],
          ['users', `Users (${users.length})`, Users],
          ['inquiries', `Inquiries (${inquiries.length})`, MessageSquare],
          ['feedback', `Queries & Feedback (${feedbackList.filter((f) => f.status === 'open').length})`, MessageCircleQuestion],
          ['catalog', `Barcode Catalog (${catalog.length})`, Barcode],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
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
              ['Registered Farmers', stats.farmers],
              ['Shop Owners / Active Shops', `${stats.shopOwners} / ${stats.shopsActive}`],
              ['Published / Total Products', `${stats.productsPublished} / ${stats.productsTotal}`],
              ['Farmer Calls & Inquiries', stats.inquiriesTotal],
            ].map(([label, val]) => (
              <div key={label} className="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</div>
                <div className="text-2xl font-extrabold text-stone-900 mt-1">{val ?? 0}</div>
              </div>
            ))}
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
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Shop</th>
                <th className="py-2 pr-3">Weight / Price</th>
                <th className="py-2 pr-3">Stock &amp; Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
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
                        <div className="text-stone-500">
                          {p.brand} {p.barcode ? `• #${p.barcode}` : ''}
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
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100">
                      <Upload className="h-3 w-3" />
                      <span>
                        {uploadingImageKey === `prod-${p.id}`
                          ? 'Uploading...'
                          : p.image_url
                            ? 'Change Image'
                            : 'Add Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleProductImageUpload(p, e)}
                      />
                    </label>
                    {p.image_url && (
                      <button
                        type="button"
                        onClick={() => updateProduct(p.id, { image_url: '' })}
                        className="rounded-lg border border-stone-300 px-2 py-1 font-bold text-stone-600 hover:bg-stone-100"
                      >
                        Remove Img
                      </button>
                    )}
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

      {/* TAB: USERS */}
      {tab === 'users' && (
        <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Phone &amp; Email</th>
                <th className="py-2 pr-3">Location / Shop</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Control</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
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
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        u.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => toggleUserStatus(u.id, u.status)}
                      className="rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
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
                  <th className="py-2 pr-3">Shop</th>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2">Message</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((i) => (
                  <tr key={i.id} className="border-b border-stone-100">
                    <td className="py-2.5 pr-3 text-stone-500">{new Date(i.created_at).toLocaleString()}</td>
                    <td className="py-2.5 pr-3">
                      {i.farmer_name} ({i.farmer_phone})
                    </td>
                    <td className="py-2.5 pr-3">{i.shop_name}</td>
                    <td className="py-2.5 pr-3">{i.product_name || 'General'}</td>
                    <td className="py-2.5">{i.message}</td>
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
    </div>
  );
}
