import React, { useEffect, useState } from 'react';
import {
  Sprout,
  Store,
  ShoppingBag,
  MapPin,
  Lock,
  Phone,
  User,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Upload,
  Video,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n';
import {
  apiFetch,
  REGIONAL_PRESETS,
  setToken,
  saveRememberedAccount,
  getRememberedAccount,
  clearRememberedAccount,
  uploadMediaToServer,
} from '../api';
import { CROP_CATEGORIES, YIELD_UNITS, getCropCategoryMeta } from '../cropCatalog';
import {
  formatFirebaseError,
  initFirebaseAuth,
  resetFirebasePassword,
  signInWithFirebaseEmail,
  signInWithGoogle,
  signUpWithFirebaseEmail,
} from '../firebase';

export default function AuthSection({ onAuthSuccess }) {
  const { t } = useLanguage();
  const [role, setRole] = useState('farmer'); // 'farmer' | 'shop_owner' ONLY
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [authMethod, setAuthMethod] = useState('phone'); // 'phone' | 'email' (Firebase Email/Password)
  const [firebaseReady, setFirebaseReady] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [rememberedAccount, setRememberedAccount] = useState(() => getRememberedAccount());

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    verifyValue: '',
    newPassword: '',
    confirmPassword: '',
    location_name: 'Mangalagiri, Guntur',
    latitude: 16.4307,
    longitude: 80.5683,
  });
  const [includeYield, setIncludeYield] = useState(false);
  const [yieldForm, setYieldForm] = useState({
    crop_category: CROP_CATEGORIES[0].id,
    variety_type: CROP_CATEGORIES[0].varieties[0],
    custom_variety: '',
    quantity: 20,
    unit: CROP_CATEGORIES[0].defaultUnit,
    price_per_unit: '',
    quality_grade: '',
    harvest_date: '',
    description: '',
    video_url: '',
    delivery_available: false,
  });
  const [yieldPhotoItems, setYieldPhotoItems] = useState([]);
  const [yieldVideoItem, setYieldVideoItem] = useState(null);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    initFirebaseAuth().then(({ enabled }) => {
      setFirebaseReady(enabled);
    });
    const saved = getRememberedAccount();
    if (saved) {
      setRememberedAccount(saved);
      if (['farmer', 'shop_owner', 'merchant'].includes(saved.role)) {
        setRole(saved.role);
      }
      if (saved.authMethod === 'email' || saved.authMethod === 'phone') {
        setAuthMethod(saved.authMethod);
      }
      setForm((prev) => ({
        ...prev,
        phone: saved.phone || prev.phone,
        email: saved.email || prev.email,
      }));
    }
  }, []);

  function handleDetectLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please pick a location preset.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
          location_name: 'My Current GPS Location',
        }));
      },
      () => {
        setError('Could not access GPS. You can select a nearby town preset.');
      }
    );
  }

  function applyRememberedPersistence(user) {
    if (rememberMe && user) {
      const saved = saveRememberedAccount({
        name: user.name || form.name,
        role: user.role || role,
        authMethod: user.email && authMethod === 'email' ? 'email' : authMethod,
        phone: user.phone || (authMethod === 'phone' ? form.phone : ''),
        email: user.email || (authMethod === 'email' ? form.email : ''),
      });
      setRememberedAccount(saved);
    } else {
      clearRememberedAccount();
      setRememberedAccount(null);
    }
  }

  async function publishRegistrationYield(createdUser) {
    if (!includeYield || createdUser?.role !== 'farmer') return;
    const catMeta = getCropCategoryMeta(yieldForm.crop_category);
    const finalVariety =
      yieldForm.variety_type === '__custom__' ? yieldForm.custom_variety.trim() : yieldForm.variety_type;
    if (!finalVariety) return;

    const uploadedPhotos = [];
    for (const pItem of yieldPhotoItems) {
      const res = await uploadMediaToServer(pItem.file);
      if (res?.url) uploadedPhotos.push(res.url);
    }

    let finalVideoUrl = yieldForm.video_url.trim();
    if (yieldVideoItem?.file) {
      const vRes = await uploadMediaToServer(yieldVideoItem.file);
      if (vRes?.url) finalVideoUrl = vRes.url;
    }

    await apiFetch('/api/yields', {
      method: 'POST',
      body: JSON.stringify({
        crop_category: catMeta.id,
        crop_name: catMeta.label,
        variety_type: finalVariety,
        quantity: Math.max(0.1, Number(yieldForm.quantity || 1)),
        unit: yieldForm.unit,
        price_per_unit: Number(yieldForm.price_per_unit || 0),
        quality_grade: yieldForm.quality_grade,
        harvest_date: yieldForm.harvest_date,
        description: yieldForm.description,
        photos: uploadedPhotos,
        video_url: finalVideoUrl || null,
        location_name: form.location_name,
        latitude: form.latitude,
        longitude: form.longitude,
        contact_number: createdUser.phone || form.phone,
        delivery_available: yieldForm.delivery_available,
      }),
    });
    sessionStorage.setItem('fc_open_farmer_tab', 'sell_yield');
  }

  async function exchangeFirebaseToken(idToken, extraName = '') {
    const data = await apiFetch('/api/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role,
        name: extraName || form.name,
        phone: form.phone,
        location_name: form.location_name,
        latitude: form.latitude,
        longitude: form.longitude,
        rememberMe,
      }),
    });
    setToken(data.token, rememberMe);
    if (mode === 'register') {
      await publishRegistrationYield(data.user).catch((err) => {
        console.error('Yield publish after registration:', err);
      });
    }
    applyRememberedPersistence(data.user);
    onAuthSuccess(data.user);
  }

  async function handleGoogleAuth() {
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const { user, idToken } = await signInWithGoogle();
      await exchangeFirebaseToken(idToken, user.displayName || '');
    } catch (err) {
      setError(err?.code ? formatFirebaseError(err) : err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (authMethod === 'email' && firebaseReady) {
        if (!form.email.trim()) {
          throw new Error('Enter your registered email address.');
        }
        await resetFirebasePassword(form.email.trim());
        setInfoMsg(`Password reset email sent to ${form.email.trim()}. Check your inbox to set a new password.`);
      } else {
        if (form.newPassword !== form.confirmPassword) {
          throw new Error('New password and confirm password do not match.');
        }
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            phone: authMethod === 'phone' ? form.phone : undefined,
            email: authMethod === 'email' ? form.email : undefined,
            role,
            verifyValue: form.verifyValue,
            newPassword: form.newPassword,
          }),
        });
        setInfoMsg(res.message || 'Password changed successfully! You can now sign in.');
        setForm((prev) => ({ ...prev, password: '', newPassword: '', confirmPassword: '', verifyValue: '' }));
        setMode('login');
      }
    } catch (err) {
      setError(err?.code ? formatFirebaseError(err) : err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (authMethod === 'email' && firebaseReady) {
        if (!form.email.trim()) throw new Error('Email address is required.');
        const res =
          mode === 'register'
            ? await signUpWithFirebaseEmail(form.email.trim(), form.password, form.name.trim())
            : await signInWithFirebaseEmail(form.email.trim(), form.password);
        await exchangeFirebaseToken(res.idToken, form.name.trim());
        return;
      }

      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { ...form, role, rememberMe }
          : {
              phone: authMethod === 'phone' ? form.phone : undefined,
              email: authMethod === 'email' ? form.email : undefined,
              password: form.password,
              role,
              rememberMe,
            };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(data.token, rememberMe);
      if (mode === 'register') {
        await publishRegistrationYield(data.user);
      }
      applyRememberedPersistence(data.user);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err?.code ? formatFirebaseError(err) : err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Intro Card */}
      <div className="lg:col-span-5 space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-800 p-7 text-white shadow-2xl border border-emerald-600/50">
          <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-amber-400/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-emerald-400/15 blur-2xl" />

          <div className="relative z-10 flex items-center gap-4 mb-6">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-amber-400 via-yellow-200 to-emerald-400 opacity-75 blur-[2px]" />
              <img
                src="/images/logo.jpg"
                alt="Farmer's Connect"
                className="relative h-20 w-20 rounded-full object-cover border-2 border-amber-200 shadow-lg bg-white"
              />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-0.5 text-[11px] font-extrabold text-amber-200 border border-amber-300/35">
                🌾 {t('agriMarketplace')}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-white">
                Farmer&apos;s Connect
              </h1>
              <p className="text-xs text-emerald-100/95">{t('connectingTagline')}</p>
            </div>
          </div>

          <div className="relative z-10 space-y-3 text-sm text-emerald-50">
            <div className="fc-farm-card flex gap-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-xs border border-white/15 p-3.5">
              <span className="fc-farm-shine" aria-hidden="true" />
              <div className="fc-farm-icon flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 shrink-0">
                <Sprout className="h-5 w-5" />
              </div>
              <div>
                <div className="font-extrabold text-white">{t('forFarmers')}</div>
                <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">{t('forFarmersDesc')}</p>
              </div>
            </div>
            <div className="fc-farm-card flex gap-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-xs border border-white/15 p-3.5">
              <span className="fc-farm-shine" aria-hidden="true" />
              <div className="fc-farm-icon flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200 shrink-0">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <div className="font-extrabold text-white">{t('forShopOwners')}</div>
                <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">{t('forShopOwnersDesc')}</p>
              </div>
            </div>
            <div className="fc-farm-card flex gap-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-xs border border-white/15 p-3.5">
              <span className="fc-farm-shine" aria-hidden="true" />
              <div className="fc-farm-icon flex h-9 w-9 items-center justify-center rounded-xl bg-amber-300/20 text-amber-200 shrink-0">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <div className="font-extrabold text-white">{t('forMerchants')}</div>
                <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">{t('forMerchantsDesc')}</p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-amber-200/95">
            <span>🌱 13 Indian Languages</span>
            <span>📍 Live GPS Shops</span>
            <span>🚜 Equipment &amp; Yield</span>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-7 rounded-3xl bg-white/92 backdrop-blur-md p-6 sm:p-8 shadow-2xl border border-emerald-200/80 ring-1 ring-white/80">
        {/* Role Switcher: Farmer, Shop Owner, and Buyer / Merchant */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-6">
          <button
            type="button"
            onClick={() => {
              setRole('farmer');
              setError('');
            }}
            className={`fc-farm-card flex items-center justify-center gap-2 rounded-2xl border-2 p-3 text-xs sm:text-sm font-extrabold transition ${
              role === 'farmer'
                ? 'border-emerald-600 bg-gradient-to-br from-emerald-50 to-green-100/70 text-emerald-950 shadow-sm'
                : 'border-stone-200 bg-stone-50/80 text-stone-600 hover:border-emerald-300'
            }`}
          >
            <Sprout className="h-4 w-4 shrink-0 text-emerald-700" />
            {t('farmerSection')}
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('shop_owner');
              setError('');
            }}
            className={`fc-farm-card flex items-center justify-center gap-2 rounded-2xl border-2 p-3 text-xs sm:text-sm font-extrabold transition ${
              role === 'shop_owner'
                ? 'border-emerald-600 bg-gradient-to-br from-emerald-50 to-teal-100/70 text-emerald-950 shadow-sm'
                : 'border-stone-200 bg-stone-50/80 text-stone-600 hover:border-emerald-300'
            }`}
          >
            <Store className="h-4 w-4 shrink-0 text-emerald-700" />
            {t('shopOwnerSection')}
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('merchant');
              setError('');
            }}
            className={`fc-farm-card flex items-center justify-center gap-2 rounded-2xl border-2 p-3 text-xs sm:text-sm font-extrabold transition ${
              role === 'merchant'
                ? 'border-amber-500 bg-gradient-to-br from-amber-50 to-orange-100/70 text-amber-950 shadow-sm'
                : 'border-stone-200 bg-stone-50/80 text-stone-600 hover:border-amber-300'
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-amber-700" />
            {t('merchantSection')}
          </button>
        </div>

        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900">
              {mode === 'forgot'
                ? t('resetPasswordTitle')
                : mode === 'login'
                  ? t('signIn')
                  : t('createAccount')}{' '}
              {mode !== 'forgot' && (
                <>
                  {t('asWord')}{' '}
                  <span className="text-emerald-700">
                    {role === 'farmer'
                      ? t('farmerWord')
                      : role === 'shop_owner'
                        ? t('shopOwnerWord')
                        : t('merchantWord')}
                  </span>
                </>
              )}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {mode === 'forgot'
                ? authMethod === 'email'
                  ? 'Send a Firebase password reset link to your email.'
                  : 'Verify your registered mobile number & name/email to set a new password.'
                : mode === 'login'
                  ? t('loginSub')
                  : role === 'farmer'
                    ? t('registerFarmerSub')
                    : role === 'shop_owner'
                      ? t('registerShopSub')
                      : t('registerMerchantSub')}
            </p>
          </div>
          <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMsg('');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'login' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              {t('loginTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfoMsg('');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'register' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              {t('registerTab')}
            </button>
          </div>
        </div>

        {/* Firebase Google Sign-In (shown automatically when Firebase config is active) */}
        {mode !== 'forgot' && firebaseReady && (
          <div className="mb-4">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAuth}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-800 shadow-xs hover:bg-stone-50 disabled:opacity-50 transition"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              {`Continue with Google (${role === 'farmer' ? 'Farmer' : role === 'shop_owner' ? 'Shop Owner' : 'Buyer / Merchant'})`}
            </button>
          </div>
        )}

        {/* Auth Method Switch: Mobile Phone vs Email & Password */}
        <div className="flex items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => {
              setAuthMethod('phone');
              setError('');
              setInfoMsg('');
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
              authMethod === 'phone'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                : 'border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
              <Phone className="h-3.5 w-3.5" />
              {t('mobilePhoneTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod('email');
                setError('');
                setInfoMsg('');
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                authMethod === 'email'
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-50'
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              {t('emailPasswordTab')}
          </button>
        </div>

        {mode === 'forgot' ? (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            {authMethod === 'email' && firebaseReady ? (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Registered Email Address *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {authMethod === 'phone' ? (
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">Registered Mobile Number *</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                        <input
                          type="tel"
                          required
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="10-digit mobile number"
                          className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">Registered Email Address *</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                        <input
                          type="email"
                          required
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Registered Full Name *</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type="text"
                        required
                        value={form.verifyValue}
                        onChange={(e) => setForm({ ...form, verifyValue: e.target.value })}
                        placeholder="Full name used at signup"
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">New Password (min 6 chars) *</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={form.newPassword}
                        onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                        placeholder="Enter new password"
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-10 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Confirm New Password *</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={form.confirmPassword}
                        onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-10 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span className="text-xs leading-snug">
                <span className="block font-bold text-stone-800">Remember this account for 30 days</span>
                <span className="block text-[11px] text-stone-500">
                  Keeps your sign-in active and pre-fills your account details on this device for 30 days.
                </span>
              </span>
            </label>

            {infoMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                {infoMsg}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMsg('');
                }}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                ← Back to Sign In
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-emerald-800 disabled:opacity-60 transition"
              >
                {loading
                  ? 'Updating...'
                  : authMethod === 'email' && firebaseReady
                    ? 'Send Password Reset Email'
                    : 'Change Password'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'login' && rememberedAccount && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-emerald-900 truncate">
                    Remembered for 30 days: {rememberedAccount.name || rememberedAccount.email || rememberedAccount.phone}
                  </div>
                  <div className="text-[11px] text-emerald-700 truncate">
                    {rememberedAccount.role === 'shop_owner' ? 'Shop Owner' : 'Farmer'} •{' '}
                    {rememberedAccount.email || rememberedAccount.phone}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearRememberedAccount();
                    setRememberedAccount(null);
                    setForm((prev) => ({ ...prev, phone: '', email: '', password: '' }));
                  }}
                  className="shrink-0 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition"
                >
                  Forget
                </button>
              </div>
            )}
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">{t('fullName')}</label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={role === 'farmer' ? 'e.g., Ramesh Babu' : 'e.g., Srinivas Rao'}
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {authMethod === 'phone' ? (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('mobileNumber')}</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('emailAddress')}</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@example.com"
                      className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700">{t('passwordLabel')}</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setInfoMsg('');
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      {t('forgotPassword')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-10 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {authMethod === 'phone' ? (
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">{t('emailOptional')}</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">{t('mobileOptional')}</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                        <input
                          type="tel"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="10-digit mobile number"
                          className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('villageTown')}</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type="text"
                        value={form.location_name}
                        onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                        placeholder={t('villageTown')}
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-700">{t('setLocationCoords')}</span>
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-200"
                    >
                      📍 {t('useGpsLocation')}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {REGIONAL_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setForm({ ...form, location_name: p.label, latitude: p.lat, longitude: p.lng })}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                          form.location_name === p.label
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Farmer Crop Yield Upload Right Inside Registration */}
                {role === 'farmer' && (
                  <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeYield}
                        onChange={(e) => setIncludeYield(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded accent-emerald-700"
                      />
                      <span className="text-xs leading-snug">
                        <span className="block font-extrabold text-emerald-950">
                          🌾 Upload My Crop Yield to Sell Directly to Merchants / Buyers (Optional)
                        </span>
                        <span className="block text-[11px] text-emerald-800">
                          Add Rice, Chilli, Tobacco, Groundnut or any Indian crop with sample photos, sample video, stock quantity &amp; price right now.
                        </span>
                      </span>
                    </label>

                    {includeYield && (
                      <div className="space-y-3 pt-2 border-t border-emerald-200">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Crop Category *</label>
                            <select
                              value={yieldForm.crop_category}
                              onChange={(e) => {
                                const meta = getCropCategoryMeta(e.target.value);
                                setYieldForm((p) => ({
                                  ...p,
                                  crop_category: meta.id,
                                  variety_type: meta.varieties[0] || '__custom__',
                                  custom_variety: '',
                                  unit: meta.defaultUnit || p.unit,
                                }));
                              }}
                              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              {CROP_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label} ({c.teLabel})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Specific Variety Name *</label>
                            <select
                              value={yieldForm.variety_type}
                              onChange={(e) => setYieldForm((p) => ({ ...p, variety_type: e.target.value }))}
                              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              {getCropCategoryMeta(yieldForm.crop_category).varieties.map((v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ))}
                              <option value="__custom__">+ Other / Custom Variety</option>
                            </select>
                          </div>
                        </div>

                        {yieldForm.variety_type === '__custom__' && (
                          <input
                            required
                            value={yieldForm.custom_variety}
                            onChange={(e) => setYieldForm((p) => ({ ...p, custom_variety: e.target.value }))}
                            placeholder="Enter custom crop variety name..."
                            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                          />
                        )}

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Stock Qty *</label>
                            <input
                              type="number"
                              step="any"
                              min="0.1"
                              required
                              value={yieldForm.quantity}
                              onChange={(e) => setYieldForm((p) => ({ ...p, quantity: e.target.value }))}
                              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Unit *</label>
                            <select
                              value={yieldForm.unit}
                              onChange={(e) => setYieldForm((p) => ({ ...p, unit: e.target.value }))}
                              className="w-full rounded-xl border border-stone-300 bg-white px-2 py-2 text-xs font-semibold"
                            >
                              {YIELD_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Rate (₹/{yieldForm.unit}) *</label>
                            <input
                              type="number"
                              min="0"
                              required
                              value={yieldForm.price_per_unit}
                              onChange={(e) => setYieldForm((p) => ({ ...p, price_per_unit: e.target.value }))}
                              placeholder="e.g. 2450"
                              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            value={yieldForm.quality_grade}
                            onChange={(e) => setYieldForm((p) => ({ ...p, quality_grade: e.target.value }))}
                            placeholder="Quality grade / moisture (e.g., Grade A)"
                            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                          />
                          <input
                            type="date"
                            value={yieldForm.harvest_date}
                            onChange={(e) => setYieldForm((p) => ({ ...p, harvest_date: e.target.value }))}
                            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>

                        {/* Sample Photos Picker */}
                        <div className="rounded-xl border border-emerald-200 bg-white p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                              Yield Sample Photos ({yieldPhotoItems.length})
                            </span>
                            <label className="cursor-pointer rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 inline-flex items-center gap-1">
                              <Upload className="h-3 w-3" /> Add Photo
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  const files = Array.from(e.target.files || []);
                                  e.target.value = '';
                                  if (files.length === 0) return;
                                  setYieldPhotoItems((prev) => [
                                    ...prev,
                                    ...files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
                                  ]);
                                }}
                              />
                            </label>
                          </div>
                          {yieldPhotoItems.length > 0 && (
                            <div className="flex gap-2 overflow-x-auto">
                              {yieldPhotoItems.map((it, idx) => (
                                <div key={idx} className="relative shrink-0">
                                  <img src={it.previewUrl} alt="Yield sample" className="h-14 w-16 rounded-lg object-cover border border-stone-200" />
                                  <button
                                    type="button"
                                    onClick={() => setYieldPhotoItems((prev) => prev.filter((_, i) => i !== idx))}
                                    className="absolute -top-1 -right-1 rounded-full bg-red-600 p-0.5 text-white"
                                  >
                                    <X className="h-2.5 w-2.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Sample Video Picker */}
                        <div className="rounded-xl border border-emerald-200 bg-white p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
                              <Video className="h-3.5 w-3.5 text-emerald-700" />
                              Yield Sample Video (Up to 3 MB or Link)
                            </span>
                            <label className="cursor-pointer rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 inline-flex items-center gap-1">
                              <Upload className="h-3 w-3" /> {yieldVideoItem ? 'Change Video' : 'Add Video'}
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  if (file.size > 3 * 1024 * 1024) {
                                    setError('Sample video must be under 3 MB (or paste a video link below).');
                                    return;
                                  }
                                  setError('');
                                  setYieldVideoItem({ file, previewUrl: URL.createObjectURL(file) });
                                }}
                              />
                            </label>
                          </div>
                          {yieldVideoItem && (
                            <div className="relative">
                              <video src={yieldVideoItem.previewUrl} controls className="w-full max-h-32 rounded-lg bg-black" />
                              <button
                                type="button"
                                onClick={() => setYieldVideoItem(null)}
                                className="mt-1 text-[10px] font-bold text-red-600 hover:underline"
                              >
                                Remove sample video
                              </button>
                            </div>
                          )}
                          <input
                            value={yieldForm.video_url}
                            onChange={(e) => setYieldForm((p) => ({ ...p, video_url: e.target.value }))}
                            placeholder="Or paste video link (MP4 / Google Drive / YouTube)..."
                            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>

                        <textarea
                          rows="2"
                          value={yieldForm.description}
                          onChange={(e) => setYieldForm((p) => ({ ...p, description: e.target.value }))}
                          placeholder="Harvest notes, packing size, loading details..."
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span className="text-xs leading-snug">
                <span className="block font-bold text-stone-800">{t('remember30Days')}</span>
                <span className="block text-[11px] text-stone-500">{t('remember30DaysDesc')}</span>
              </span>
            </label>

            {infoMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                {infoMsg}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg hover:shadow-xl hover:brightness-105 disabled:opacity-60 transition"
            >
              {loading
                ? t('pleaseWait')
                : mode === 'login'
                  ? role === 'farmer'
                    ? t('signInFarmerBtn')
                    : role === 'shop_owner'
                      ? t('signInShopBtn')
                      : t('signInMerchantBtn')
                  : role === 'farmer'
                    ? t('registerFarmerBtn')
                    : role === 'shop_owner'
                      ? t('registerShopBtn')
                      : t('registerMerchantBtn')}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
