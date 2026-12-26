import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, Sprout, Store, ShoppingBag, AlertTriangle, MessageCircleQuestion, Languages, Download, X, RefreshCw } from 'lucide-react';
import FarmAiIcon from './components/FarmAiIcon';
import { apiFetch, getToken, setToken } from './api';
import { firebaseSignOut } from './firebase';
import { INDIAN_LANGUAGES, LanguageProvider, useLanguage } from './i18n';
import AuthSection from './components/AuthSection';
import FarmerDashboard from './components/FarmerDashboard';
import ShopOwnerDashboard from './components/ShopOwnerDashboard';
import MerchantDashboard from './components/MerchantDashboard';
import PrivateAdminModal from './components/PrivateAdminModal';
import AdminDashboard from './components/AdminDashboard';
import FeedbackModal from './components/FeedbackModal';
import AIGuideWidget from './components/AIGuideWidget';
import NotificationCenter from './components/NotificationCenter';
import FarmingBackdrop from './components/FarmingBackdrop';
import { useBackHandler } from './backNav';

function AppContent() {
  const { lang, setLang, t } = useLanguage();
  const [user, setUser] = useState(null);
  const [siteStatus, setSiteStatus] = useState({ maintenance_mode: false, announcement: '' });
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [showAdminGate, setShowAdminGate] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showAiGuide, setShowAiGuide] = useState(false);
  const [swUpdateReg, setSwUpdateReg] = useState(null);
  const [dashboardSignal, setDashboardSignal] = useState({ tab: '', nonce: 0 });
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
  );
  const [showInstallHint, setShowInstallHint] = useState(false);
  const [adminSession, setAdminSession] = useState(() => {
    const token = sessionStorage.getItem('fc_owner_admin_token') || '';
    return token ? { token, user: null } : null;
  });
  const [adminPortalPreview, setAdminPortalPreview] = useState(null); // { user, savedToken }

  function loadSiteStatus() {
    apiFetch('/api/site-status')
      .then((res) => setSiteStatus(res))
      .catch(() => {});
  }

  useEffect(() => {
    Promise.all([
      apiFetch('/api/site-status').catch(() => ({ maintenance_mode: false, announcement: '' })),
      getToken() ? apiFetch('/api/auth/me').catch(() => null) : Promise.resolve(null),
    ]).then(([statusRes, meRes]) => {
      setSiteStatus(statusRes);
      if (meRes?.user) setUser(meRes.user);
      else setToken('');
      setCheckingAuth(false);
    });

    const savedAdminToken = sessionStorage.getItem('fc_owner_admin_token');
    if (savedAdminToken) {
      fetch('/api/private-control/me', {
        headers: { Authorization: `Bearer ${savedAdminToken}` },
      })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => setAdminSession({ token: savedAdminToken, user: d.admin }))
        .catch(() => {
          sessionStorage.removeItem('fc_owner_admin_token');
          setAdminSession(null);
        });
    }

    if (window.location.hash === '#owner-access') {
      setShowAdminGate(true);
    }

    const onKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowAdminGate(true);
      }
    };
    const onHashChange = () => {
      if (window.location.hash === '#owner-access') {
        setShowAdminGate(true);
      }
    };
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      setShowInstallHint(false);
    };
    const onSwUpdate = (e) => {
      setSwUpdateReg(e.detail || true);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('fc-sw-update', onSwUpdate);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('fc-sw-update', onSwUpdate);
    };
  }, []);

  function applySwUpdate() {
    if (swUpdateReg && typeof swUpdateReg === 'object' && swUpdateReg.waiting) {
      navigator.serviceWorker?.addEventListener('controllerchange', () => window.location.reload(), { once: true });
      swUpdateReg.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }

  const fetchUserNotifications = useCallback(() => apiFetch('/api/notifications'), []);
  const markNotifRead = useCallback((id) => apiFetch(`/api/notifications/${id}/read`, { method: 'POST' }), []);
  const markAllNotifsRead = useCallback(() => apiFetch('/api/notifications/read-all', { method: 'POST' }), []);

  function handleNotificationNavigate(notif) {
    if (notif?.link_tab === 'queries') {
      setShowFeedbackModal(true);
      return;
    }
    if (notif?.link_tab) {
      setDashboardSignal({ tab: notif.link_tab, nonce: Date.now() });
    }
  }

  async function handleInstallClick() {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowInstallHint(true);
  }

  function handleLogout() {
    firebaseSignOut();
    setToken('');
    setUser(null);
  }

  async function handleDeleteOwnAccount() {
    if (
      !window.confirm(
        'Permanently delete your Farmer\'s Connect account and all your shop/product/query data? This cannot be undone.'
      )
    ) {
      return;
    }
    try {
      await apiFetch('/api/auth/account', { method: 'DELETE' });
      handleLogout();
    } catch (err) {
      window.alert(err.message || 'Could not delete account.');
    }
  }

  function handleAdminLogout() {
    if (adminPortalPreview) {
      setToken(adminPortalPreview.savedToken || '');
      setAdminPortalPreview(null);
    }
    sessionStorage.removeItem('fc_owner_admin_token');
    setAdminSession(null);
    if (window.location.hash === '#owner-access') {
      history.replaceState(null, '', window.location.pathname);
    }
  }

  function handleEnterAdminPortalPreview(portalToken, portalUser) {
    const savedToken = adminPortalPreview ? adminPortalPreview.savedToken : getToken();
    setToken(portalToken);
    setAdminPortalPreview({ user: portalUser, savedToken });
  }

  function handleExitAdminPortalPreview() {
    if (!adminPortalPreview) return;
    setToken(adminPortalPreview.savedToken || '');
    setAdminPortalPreview(null);
  }

  function closeAdminGate() {
    setShowAdminGate(false);
    if (window.location.hash === '#owner-access') {
      history.replaceState(window.history.state, '', window.location.pathname);
    }
  }

  useBackHandler(showInstallHint, () => setShowInstallHint(false));
  useBackHandler(showFeedbackModal && Boolean(user) && !adminSession, () => setShowFeedbackModal(false));
  useBackHandler(showAiGuide && !adminSession && !siteStatus.maintenance_mode, () => setShowAiGuide(false));
  useBackHandler(showAdminGate, closeAdminGate);
  useBackHandler(Boolean(adminSession && adminPortalPreview), handleExitAdminPortalPreview);

  async function switchAdminPortalRole(role) {
    if (!adminSession?.token) return;
    try {
      const res = await fetch('/api/private-control/portal-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSession.token}`,
        },
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.token && data.user) {
        handleEnterAdminPortalPreview(data.token, data.user);
      }
    } catch {
      // ignore
    }
  }

  const isWideAdmin = Boolean(adminSession && !adminPortalPreview);
  const shellWidth = isWideAdmin ? 'max-w-7xl' : 'max-w-[460px]';

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      <FarmingBackdrop />
      {/* New App Version Update Alert Banner */}
      {swUpdateReg && (
        <div className="relative z-20 bg-amber-400 text-stone-950 px-4 py-2 text-xs font-extrabold flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            {t('appUpdateBanner')}
          </span>
          <button
            type="button"
            onClick={applySwUpdate}
            className="rounded-lg bg-stone-950 px-3 py-1 text-[11px] font-bold text-white hover:bg-stone-800"
          >
            {t('updateNowBtn')}
          </button>
        </div>
      )}

      {/* Announcement Banner controlled by Admin */}
      {siteStatus.announcement && !siteStatus.maintenance_mode && (
        <div className="relative z-20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 text-emerald-50 text-center px-4 py-2 text-xs font-medium shadow-xs">
          🌾 {siteStatus.announcement.includes("Welcome to Farmer's Connect") ? t('defaultAnnouncement') : siteStatus.announcement}
        </div>
      )}

      {/* Public Navbar — Mobile App Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-emerald-200/70 shadow-xs">
        <div className={`mx-auto w-full ${shellWidth} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
          <div
            className="flex items-center gap-2.5 select-none min-w-0"
            onDoubleClick={() => setShowAdminGate(true)}
          >
            <img
              src="/images/logo.jpg"
              alt="Farmer's Connect Logo"
              className="h-9 w-9 rounded-full object-cover border-2 border-emerald-700 shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight text-emerald-950 truncate">
                Farmer&apos;s Connect
              </div>
              {user && (
                <div className="text-[10px] font-bold text-emerald-700 truncate">
                  {user.name}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 shrink-0">
            {!adminSession && (
              <label className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2 py-1.5 text-[11px] font-bold text-emerald-950">
                <Languages className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <select
                  aria-label="Select website language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="bg-transparent text-[11px] font-bold text-emerald-950 focus:outline-none cursor-pointer max-w-[88px]"
                >
                  {INDIAN_LANGUAGES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!adminSession && !siteStatus.maintenance_mode && installPrompt && !isStandalone && (
              <button
                type="button"
                onClick={handleInstallClick}
                title={t('installAppBtn')}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 transition"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" />
              </button>
            )}

            {!adminSession && !siteStatus.maintenance_mode && (
              <button
                type="button"
                onClick={() => setShowAiGuide(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-800 transition"
              >
                <FarmAiIcon className="h-4 w-4 text-white" />
                <span>{t('aiGuideBtn')}</span>
              </button>
            )}

            {user && !adminSession && (
              <>
                <NotificationCenter
                  fetchNotifications={fetchUserNotifications}
                  onMarkRead={markNotifRead}
                  onMarkAllRead={markAllNotifsRead}
                  onNavigate={handleNotificationNavigate}
                  onAppUpdated={() => loadSiteStatus()}
                />
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(true)}
                  title={t('queriesFeedback')}
                  className="inline-flex items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 p-1.5 text-emerald-900 hover:bg-emerald-100"
                >
                  <MessageCircleQuestion className="h-4 w-4 text-emerald-700" />
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={t('signOut')}
                  className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white p-1.5 text-stone-700 hover:bg-stone-100"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={`relative z-10 flex-1 mx-auto w-full ${shellWidth} px-3 pt-4 ${user && !adminSession ? 'pb-16' : 'pb-6'}`}>
        {adminSession && adminPortalPreview ? (
          <div className="space-y-5">
            <div className="rounded-2xl bg-stone-900 text-white px-4 py-3 shadow-md border border-amber-400/50 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-stone-950 uppercase">
                  Admin Feature Access
                </span>
                <span>
                  Viewing as <strong>{adminPortalPreview.user.name}</strong> ({adminPortalPreview.user.role.replace('_', ' ')})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  ['farmer', 'Farmer Pages'],
                  ['shop_owner', 'Shop Owner'],
                  ['merchant', 'Buyer / Merchant'],
                ].map(([r, label]) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchAdminPortalRole(r)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      adminPortalPreview.user.role === r
                        ? 'bg-emerald-700 text-white'
                        : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleExitAdminPortalPreview}
                  className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-300"
                >
                  ← Back to Admin Control Center
                </button>
              </div>
            </div>

            {adminPortalPreview.user.role === 'shop_owner' ? (
              <ShopOwnerDashboard key={`adm-${adminPortalPreview.user.id}`} user={adminPortalPreview.user} navSignal={dashboardSignal} />
            ) : adminPortalPreview.user.role === 'merchant' ? (
              <MerchantDashboard key={`adm-${adminPortalPreview.user.id}`} user={adminPortalPreview.user} navSignal={dashboardSignal} />
            ) : (
              <FarmerDashboard
                key={`adm-${adminPortalPreview.user.id}`}
                user={adminPortalPreview.user}
                navSignal={dashboardSignal}
                onOpenFeedback={() => {}}
                onOpenAiGuide={() => setShowAiGuide(true)}
              />
            )}
          </div>
        ) : adminSession ? (
          <AdminDashboard
            adminToken={adminSession.token}
            adminUser={adminSession.user}
            onLogout={handleAdminLogout}
            onSiteSettingsChanged={loadSiteStatus}
            onAccessPortal={handleEnterAdminPortalPreview}
          />
        ) : siteStatus.maintenance_mode ? (
          <div className="mx-auto max-w-lg rounded-3xl bg-white border border-amber-300 p-8 text-center shadow-md space-y-3">
            <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto" />
            <h2 className="text-xl font-extrabold text-stone-900">{t('maintenanceTitle')}</h2>
            <p className="text-sm text-stone-600">{t('maintenanceDesc')}</p>
          </div>
        ) : checkingAuth ? (
          <div className="py-20 text-center text-stone-500 text-sm">{t('loadingApp')}</div>
        ) : !user ? (
          <AuthSection onAuthSuccess={(u) => setUser(u)} />
        ) : user.role === 'shop_owner' ? (
          <ShopOwnerDashboard user={user} navSignal={dashboardSignal} />
        ) : user.role === 'merchant' ? (
          <MerchantDashboard user={user} navSignal={dashboardSignal} />
        ) : (
          <FarmerDashboard
            user={user}
            navSignal={dashboardSignal}
            onOpenFeedback={() => setShowFeedbackModal(true)}
            onOpenAiGuide={() => setShowAiGuide(true)}
          />
        )}
      </main>

      <footer className={`relative z-10 mx-auto w-full ${shellWidth} border-t border-emerald-200/70 bg-white/80 backdrop-blur-md py-3.5 px-4 text-center text-[11px] text-stone-600 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5`}>
        <a href="/privacy.html" className="font-semibold text-stone-600 hover:text-emerald-700 hover:underline">
          {t('privacyPolicy')}
        </a>
        {!adminSession && !isStandalone && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
          >
            <Download className="h-3 w-3" />
            {t('installAppBtn')}
          </button>
        )}
        {user && !adminSession && (
          <>
            <button
              type="button"
              onClick={() => setShowFeedbackModal(true)}
              className="font-bold text-emerald-700 hover:underline"
            >
              {t('submitQuery')}
            </button>
            <button
              type="button"
              onClick={handleDeleteOwnAccount}
              className="font-semibold text-red-600 hover:underline"
            >
              {t('deleteAccount')}
            </button>
          </>
        )}
      </footer>

      {showFeedbackModal && user && !adminSession && (
        <FeedbackModal
          user={user}
          onClose={() => setShowFeedbackModal(false)}
          onOpenAiGuide={() => {
            setShowFeedbackModal(false);
            setShowAiGuide(true);
          }}
        />
      )}

      {showInstallHint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white border border-emerald-200 p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-emerald-950">{t('installHintTitle')}</h3>
              <button
                type="button"
                onClick={() => setShowInstallHint(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">{t('installHintAndroid')}</p>
            <p className="text-xs text-stone-700 leading-relaxed">{t('installHintIos')}</p>
            <button
              type="button"
              onClick={() => setShowInstallHint(false)}
              className="w-full rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              {t('aiDone')}
            </button>
          </div>
        </div>
      )}

      {!adminSession && !siteStatus.maintenance_mode && (
        <AIGuideWidget user={user} isOpen={showAiGuide} onToggle={setShowAiGuide} />
      )}

      {showAdminGate && (
        <PrivateAdminModal
          onClose={closeAdminGate}
          onAdminSuccess={(token, adminUser) => {
            setShowAdminGate(false);
            setAdminSession({ token, user: adminUser });
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
