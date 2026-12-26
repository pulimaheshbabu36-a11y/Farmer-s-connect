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
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Send,
  Copy,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { useLanguage } from '../i18n';
import {
  apiFetch,
  setToken,
  saveRememberedAccount,
  getRememberedAccount,
  clearRememberedAccount,
} from '../api';
import IndiaLocationPicker from './IndiaLocationPicker';
import { loadActiveLocation, saveActiveLocation } from '../locationUtils';
import { useBackHandler } from '../backNav';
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
  const [role, setRole] = useState('farmer'); // 'farmer' | 'shop_owner' | 'merchant'
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [authMethod, setAuthMethod] = useState('phone'); // 'phone' | 'email'
  const [firebaseReady, setFirebaseReady] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [rememberedAccount, setRememberedAccount] = useState(() => getRememberedAccount());

  const [form, setForm] = useState(() => {
    const initialLoc = loadActiveLocation();
    return {
      name: '',
      phone: '',
      email: '',
      password: '',
      verifyValue: '',
      newPassword: '',
      confirmPassword: '',
      state: initialLoc.state || 'Andhra Pradesh',
      district: initialLoc.district || 'Guntur',
      village: initialLoc.village || 'Mangalagiri',
      pincode: initialLoc.pincode || '',
      location_name: initialLoc.label || 'Mangalagiri, Guntur',
      latitude: initialLoc.lat || 16.4307,
      longitude: initialLoc.lng || 80.5683,
    };
  });

  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState({ challengeToken: '', imageDataUrl: '' });
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState({
    smsConfigured: false,
    smsProvider: null,
    emailOtpConfigured: false,
    emailOtpProvider: null,
    securityCodeEnabled: true,
  });
  const [otpState, setOtpState] = useState({
    sent: false,
    sending: false,
    verifying: false,
    verified: false,
    code: '',
    verificationToken: '',
    maskedTarget: '',
    cooldown: 0,
  });
  const [verificationMode, setVerificationMode] = useState('totp'); // 'totp' | 'otp'
  const [totpSetup, setTotpSetup] = useState({
    setupToken: '',
    manualKey: '',
    otpauthUrl: '',
    qrDataUrl: '',
  });
  const [totpCode, setTotpCode] = useState('');
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpRequiredHighlight, setTotpRequiredHighlight] = useState(false);

  const activeOtpEnabled =
    authMethod === 'phone' ? Boolean(verifyStatus.smsConfigured) : !firebaseReady && Boolean(verifyStatus.emailOtpConfigured);

  function resetOtpState() {
    setOtpState({
      sent: false,
      sending: false,
      verifying: false,
      verified: false,
      code: '',
      verificationToken: '',
      maskedTarget: '',
      cooldown: 0,
    });
  }

  async function loadTotpSetup() {
    setTotpLoading(true);
    try {
      const label =
        (authMethod === 'phone' ? form.phone.trim() : form.email.trim()) ||
        form.name.trim() ||
        role;
      const data = await apiFetch('/api/auth/totp/setup', {
        method: 'POST',
        body: JSON.stringify({ label, role, website: honeypotWebsite }),
      });
      setTotpSetup({
        setupToken: data?.setupToken || '',
        manualKey: data?.manualKey || '',
        otpauthUrl: data?.otpauthUrl || '',
        qrDataUrl: data?.qrDataUrl || '',
      });
      setTotpCode('');
    } catch {
      // Surface backend errors on submit if setup fetch fails temporarily.
    } finally {
      setTotpLoading(false);
    }
  }

  async function handleCopyTotpKey() {
    if (!totpSetup.manualKey) return;
    const rawKey = totpSetup.manualKey.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(rawKey);
      setInfoMsg(t('copiedKeyMsg'));
      setError('');
    } catch {
      setInfoMsg(totpSetup.manualKey);
    }
  }

  async function loadChallenge() {
    setChallengeLoading(true);
    try {
      const data = await apiFetch('/api/auth/challenge');
      setChallenge({
        challengeToken: data?.challengeToken || '',
        imageDataUrl: data?.imageDataUrl || '',
      });
      setChallengeAnswer('');
    } catch {
      // Surface backend errors on submit if challenge fetch fails temporarily.
    } finally {
      setChallengeLoading(false);
    }
  }

  useBackHandler(mode !== 'login', () => {
    setMode('login');
    setError('');
    setInfoMsg('');
  });

  useEffect(() => {
    loadChallenge();
    resetOtpState();
    setTotpCode('');
    setTotpRequiredHighlight(false);
    if (mode === 'register') {
      loadTotpSetup();
    }
  }, [mode]);

  useEffect(() => {
    resetOtpState();
    setTotpRequiredHighlight(false);
  }, [authMethod]);

  useEffect(() => {
    if (otpState.cooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setOtpState((prev) => ({ ...prev, cooldown: Math.max(0, prev.cooldown - 1) }));
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpState.cooldown]);

  useEffect(() => {
    initFirebaseAuth().then(({ enabled }) => {
      setFirebaseReady(enabled);
    });
    apiFetch('/api/auth/verification-status')
      .then((status) => {
        if (status && typeof status === 'object') {
          setVerifyStatus((prev) => ({ ...prev, ...status }));
        }
      })
      .catch(() => {});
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

  async function handleSendOtp() {
    setError('');
    setInfoMsg('');
    const target = authMethod === 'phone' ? form.phone.trim() : form.email.trim();
    if (!target) {
      setError(authMethod === 'phone' ? 'Enter your 10-digit mobile number first.' : 'Enter your email address first.');
      return;
    }
    setOtpState((prev) => ({ ...prev, sending: true }));
    try {
      const res = await apiFetch('/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({
          channel: authMethod,
          target,
          purpose: mode === 'forgot' ? 'reset' : mode,
          role,
          name: mode === 'register' ? form.name.trim() : undefined,
          website: honeypotWebsite,
        }),
      });
      setOtpState({
        sent: true,
        sending: false,
        verifying: false,
        verified: false,
        code: '',
        verificationToken: '',
        maskedTarget: res.maskedTarget || target,
        cooldown: Number(res.cooldownSeconds || 30),
      });
      setInfoMsg(`${t('otpSentToPrefix')} ${res.maskedTarget || target}`);
    } catch (err) {
      setOtpState((prev) => ({ ...prev, sending: false }));
      setError(err.message);
    }
  }

  async function handleVerifyOtp() {
    setError('');
    setInfoMsg('');
    const target = authMethod === 'phone' ? form.phone.trim() : form.email.trim();
    if (!/^\d{6}$/.test(otpState.code.trim())) {
      setError('Enter the 6-digit OTP first.');
      return;
    }
    setOtpState((prev) => ({ ...prev, verifying: true }));
    try {
      const res = await apiFetch('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          channel: authMethod,
          target,
          purpose: mode === 'forgot' ? 'reset' : mode,
          code: otpState.code.trim(),
        }),
      });
      setOtpState((prev) => ({
        ...prev,
        verifying: false,
        verified: true,
        verificationToken: res.verificationToken || '',
      }));
      setInfoMsg(t('otpVerifiedBadge'));
    } catch (err) {
      setOtpState((prev) => ({ ...prev, verifying: false, verified: false, verificationToken: '' }));
      setError(err.message);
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
          throw new Error('Enter your email address.');
        }
        await resetFirebasePassword(form.email.trim());
        setInfoMsg(`Reset link sent to ${form.email.trim()}.`);
      } else {
        if (form.newPassword !== form.confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            phone: authMethod === 'phone' ? form.phone.trim() : undefined,
            email: authMethod === 'email' ? form.email.trim() : undefined,
            role,
            verifyValue: form.verifyValue,
            newPassword: form.newPassword,
            challengeToken: challenge.challengeToken,
            challengeAnswer: challengeAnswer.trim(),
            website: honeypotWebsite,
            verificationMode: verificationMode === 'otp' && activeOtpEnabled ? 'otp' : 'totp',
            totpCode: verificationMode === 'totp' || !activeOtpEnabled ? totpCode.trim() : undefined,
            otpCode: verificationMode === 'otp' && activeOtpEnabled ? otpState.code.trim() : undefined,
            otpVerificationToken:
              verificationMode === 'otp' && activeOtpEnabled ? otpState.verificationToken : undefined,
          }),
        });
        setInfoMsg(res.message || 'Password updated.');
        setForm((prev) => ({ ...prev, password: '', newPassword: '', confirmPassword: '', verifyValue: '' }));
        setChallengeAnswer('');
        setTotpCode('');
        setTotpRequiredHighlight(false);
        resetOtpState();
        setMode('login');
      }
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('authenticator')) {
        setTotpRequiredHighlight(true);
      }
      setError(err?.code ? formatFirebaseError(err) : err.message);
      if (!(authMethod === 'email' && firebaseReady)) {
        setChallengeAnswer('');
        loadChallenge();
      }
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
        if (!form.email.trim()) throw new Error('Email is required.');
        const res =
          mode === 'register'
            ? await signUpWithFirebaseEmail(form.email.trim(), form.password, form.name.trim())
            : await signInWithFirebaseEmail(form.email.trim(), form.password);
        await exchangeFirebaseToken(res.idToken, form.name.trim());
        return;
      }

      const useSmsEmailOtp = verificationMode === 'otp' && activeOtpEnabled;
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? {
              ...form,
              phone: authMethod === 'phone' ? form.phone.trim() : '',
              email: authMethod === 'email' ? form.email.trim() : form.email,
              role,
              rememberMe,
              challengeToken: challenge.challengeToken,
              challengeAnswer: challengeAnswer.trim(),
              website: honeypotWebsite,
              verificationMode: useSmsEmailOtp ? 'otp' : 'totp',
              totpSetupToken: !useSmsEmailOtp ? totpSetup.setupToken : undefined,
              totpCode: !useSmsEmailOtp ? totpCode.trim() : undefined,
              otpCode: useSmsEmailOtp ? otpState.code.trim() : undefined,
              otpVerificationToken: useSmsEmailOtp ? otpState.verificationToken : undefined,
            }
          : {
              phone: authMethod === 'phone' ? form.phone : undefined,
              email: authMethod === 'email' ? form.email : undefined,
              password: form.password,
              role,
              rememberMe,
              challengeToken: challenge.challengeToken,
              challengeAnswer: challengeAnswer.trim(),
              website: honeypotWebsite,
              verificationMode: useSmsEmailOtp ? 'otp' : 'totp',
              totpCode: !useSmsEmailOtp ? totpCode.trim() : undefined,
              otpCode: useSmsEmailOtp ? otpState.code.trim() : undefined,
              otpVerificationToken: useSmsEmailOtp ? otpState.verificationToken : undefined,
            };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(data.token, rememberMe);
      applyRememberedPersistence(data.user);
      onAuthSuccess(data.user);
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('authenticator')) {
        setTotpRequiredHighlight(true);
      }
      setError(err?.code ? formatFirebaseError(err) : err.message);
      if (!(authMethod === 'email' && firebaseReady)) {
        setChallengeAnswer('');
        loadChallenge();
      }
    } finally {
      setLoading(false);
    }
  }

  function renderOtpVerification() {
    if (authMethod === 'email' && firebaseReady) return null;
    const useSmsEmailOtp = verificationMode === 'otp' && activeOtpEnabled;

    return (
      <div className="space-y-2">
        {activeOtpEnabled && (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setVerificationMode('totp');
                setError('');
                setInfoMsg('');
              }}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 transition ${
                !useSmsEmailOtp ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="truncate">{t('authAppTab')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVerificationMode('otp');
                setError('');
                setInfoMsg('');
              }}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 transition ${
                useSmsEmailOtp ? 'bg-white text-sky-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span className="truncate">{t('smsEmailOtpTab')}</span>
            </button>
          </div>
        )}

        {useSmsEmailOtp ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-950">
                <KeyRound className="h-3.5 w-3.5 text-sky-700" />
                <span>{t('otpVerificationTitle')} *</span>
              </span>
              {otpState.verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  {t('otpVerifiedBadge')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpState.sending || otpState.cooldown > 0}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  <Send className="h-3 w-3" />
                  <span>
                    {otpState.sending
                      ? t('sendingOtpBtn')
                      : otpState.cooldown > 0
                        ? `${t('resendOtpBtn')} (${otpState.cooldown}s)`
                        : otpState.sent
                          ? t('resendOtpBtn')
                          : t('sendOtpBtn')}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                disabled={otpState.verified}
                value={otpState.code}
                onChange={(e) =>
                  setOtpState((prev) => ({
                    ...prev,
                    code: e.target.value.replace(/\D/g, '').slice(0, 6),
                    verified: false,
                    verificationToken: '',
                  }))
                }
                placeholder={t('otpCodePlaceholder')}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold tracking-[0.25em] text-stone-900 placeholder:tracking-normal placeholder:font-normal focus:border-sky-600 focus:outline-none disabled:bg-emerald-50 disabled:text-emerald-900"
                required
              />
              {!otpState.verified && (
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={otpState.verifying || otpState.code.length !== 6}
                  className="shrink-0 rounded-xl border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
                >
                  {otpState.verifying ? t('verifyingOtpBtn') : t('verifyOtpBtn')}
                </button>
              )}
            </div>
            <p className="text-[11px] font-medium text-sky-900/80">
              {otpState.sent ? `${t('otpSentToPrefix')} ${otpState.maskedTarget}` : t('otpEnterHint')}
            </p>
          </div>
        ) : mode === 'register' ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                <span>{t('authAppSetupTitle')} *</span>
              </span>
              <button
                type="button"
                onClick={loadTotpSetup}
                disabled={totpLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${totpLoading ? 'animate-spin' : ''}`} />
                <span>{t('newKeyBtn')}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-200 bg-white p-1">
                {totpSetup.qrDataUrl ? (
                  <img
                    src={totpSetup.qrDataUrl}
                    alt={t('authAppSetupTitle')}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] font-semibold text-stone-400">...</span>
                )}
              </div>
              <div className="flex-1 min-w-0 w-full space-y-1.5">
                {totpSetup.manualKey && (
                  <div className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold text-emerald-950 break-all">
                    {totpSetup.manualKey}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyTotpKey}
                    disabled={!totpSetup.manualKey}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{t('copyKeyBtn')}</span>
                  </button>
                  {totpSetup.otpauthUrl && (
                    <a
                      href={totpSetup.otpauthUrl}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{t('openAuthAppBtn')}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={t('authAppCodePlaceholder')}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold tracking-[0.25em] text-stone-900 placeholder:tracking-normal placeholder:font-normal focus:border-emerald-600 focus:outline-none"
              required
            />
            <p className="text-[11px] font-medium text-emerald-900/80">{t('authAppRegisterHint')}</p>
          </div>
        ) : (
          <div
            className={`rounded-xl border p-3 space-y-1.5 ${
              totpRequiredHighlight ? 'border-amber-400 bg-amber-50/80' : 'border-emerald-200 bg-emerald-50/60'
            }`}
          >
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
              <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
              <span>
                {t('authAppLoginLabel')}
                {totpRequiredHighlight ? ' *' : ''}
              </span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              required={totpRequiredHighlight}
              value={totpCode}
              onChange={(e) => {
                setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setTotpRequiredHighlight(false);
              }}
              placeholder={t('authAppCodePlaceholder')}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold tracking-[0.25em] text-stone-900 placeholder:tracking-normal placeholder:font-normal focus:border-emerald-600 focus:outline-none"
            />
            <p className="text-[11px] font-medium text-emerald-900/80">{t('authAppLoginHint')}</p>
          </div>
        )}
      </div>
    );
  }

  function renderSecurityVerification() {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="auth-website-honeypot">Website</label>
          <input
            id="auth-website-honeypot"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypotWebsite}
            onChange={(e) => setHoneypotWebsite(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            <span>{t('securityCheckLabel')}</span>
          </label>
          <button
            type="button"
            onClick={loadChallenge}
            disabled={challengeLoading}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${challengeLoading ? 'animate-spin' : ''}`} />
            <span>{t('refreshCodeBtn')}</span>
          </button>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-[136px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-emerald-200 bg-white">
            {challenge.imageDataUrl ? (
              <img
                src={challenge.imageDataUrl}
                alt={t('securityCheckLabel')}
                className="h-full w-full object-contain select-none"
                draggable={false}
              />
            ) : (
              <span className="text-[11px] font-semibold text-stone-400">...</span>
            )}
          </div>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            value={challengeAnswer}
            onChange={(e) => setChallengeAnswer(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={t('securityCodePlaceholder')}
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-bold tracking-[0.25em] text-stone-900 placeholder:tracking-normal placeholder:font-normal focus:border-emerald-600 focus:outline-none"
            required
          />
        </div>
        <p className="text-[11px] font-medium text-emerald-900/80">{t('securityCheckHint')}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-3xl bg-white/95 backdrop-blur-md p-5 sm:p-6 shadow-2xl border border-emerald-200/80 ring-1 ring-white/80 space-y-4">
        {/* Live Farming Wreath & Sunrise Emblem */}
        <div className="flex flex-col items-center justify-center gap-1.5 pb-1">
          <div className="fc-farm-logo-stage">
            <span className="fc-farm-sunbeams" aria-hidden="true" />
            <span className="fc-farm-sunhalo" aria-hidden="true" />

            {/* Swaying Golden Wheat / Paddy Stalk Wreath & Sprouting Leaves */}
            <svg viewBox="0 0 118 92" className="fc-wreath-svg" aria-hidden="true">
              {/* Left swaying paddy/wheat stalk */}
              <g className="fc-wreath-left">
                <path
                  d="M54 83 C30 78, 17 58, 22 30"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {/* Golden grains along left arc */}
                <ellipse cx="33" cy="74" rx="4.5" ry="2.2" transform="rotate(24 33 74)" fill="#f59e0b" />
                <ellipse cx="26" cy="66" rx="4.8" ry="2.2" transform="rotate(42 26 66)" fill="#fbbf24" />
                <ellipse cx="21" cy="57" rx="4.8" ry="2.2" transform="rotate(62 21 57)" fill="#f59e0b" />
                <ellipse cx="19" cy="47" rx="4.5" ry="2.1" transform="rotate(80 19 47)" fill="#fbbf24" />
                <ellipse cx="20" cy="37" rx="4.2" ry="2" transform="rotate(98 20 37)" fill="#f59e0b" />
                <ellipse cx="24" cy="27" rx="3.8" ry="1.8" transform="rotate(115 24 27)" fill="#fbbf24" />
                {/* Inner green leaves */}
                <path d="M35 72 Q25 69 22 61 Q31 64 35 72Z" fill="#16a34a" />
                <path d="M24 52 Q14 48 13 40 Q22 43 24 52Z" fill="#22c55e" />
              </g>

              {/* Right swaying paddy/wheat stalk */}
              <g className="fc-wreath-right">
                <path
                  d="M64 83 C88 78, 101 58, 96 30"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {/* Golden grains along right arc */}
                <ellipse cx="85" cy="74" rx="4.5" ry="2.2" transform="rotate(-24 85 74)" fill="#f59e0b" />
                <ellipse cx="92" cy="66" rx="4.8" ry="2.2" transform="rotate(-42 92 66)" fill="#fbbf24" />
                <ellipse cx="97" cy="57" rx="4.8" ry="2.2" transform="rotate(-62 97 57)" fill="#f59e0b" />
                <ellipse cx="99" cy="47" rx="4.5" ry="2.1" transform="rotate(-80 99 47)" fill="#fbbf24" />
                <ellipse cx="98" cy="37" rx="4.2" ry="2" transform="rotate(-98 98 37)" fill="#f59e0b" />
                <ellipse cx="94" cy="27" rx="3.8" ry="1.8" transform="rotate(-115 94 27)" fill="#fbbf24" />
                {/* Inner green leaves */}
                <path d="M83 72 Q93 69 96 61 Q87 64 83 72Z" fill="#16a34a" />
                <path d="M94 52 Q104 48 105 40 Q96 43 94 52Z" fill="#22c55e" />
              </g>

              {/* Top twin sprouting leaves */}
              <g className="fc-leaf-crown">
                <path d="M59 13 Q50 5 46 11 Q53 16 59 13Z" fill="#16a34a" />
                <path d="M59 13 Q68 5 72 11 Q65 16 59 13Z" fill="#22c55e" />
              </g>

              {/* Drifting golden harvest pollen / morning dew sparkles */}
              <circle cx="15" cy="40" r="2.2" fill="#fbbf24" className="fc-pollen-dot" />
              <circle cx="103" cy="42" r="2.2" fill="#34d399" className="fc-pollen-dot" style={{ animationDelay: '1.1s' }} />
              <circle cx="30" cy="22" r="1.9" fill="#fde047" className="fc-pollen-dot" style={{ animationDelay: '2.1s' }} />
              <circle cx="88" cy="24" r="1.9" fill="#4ade80" className="fc-pollen-dot" style={{ animationDelay: '0.6s' }} />
            </svg>

            <div className="fc-logo-core">
              <img
                src="/images/logo.jpg"
                alt="Farmer's Connect"
                className="h-full w-full object-cover"
              />
              <span className="fc-logo-glint" aria-hidden="true" />
            </div>
          </div>
          <div className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-emerald-950 via-emerald-700 to-amber-700 bg-clip-text text-transparent">
            Farmer&apos;s Connect
          </div>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            ['farmer', t('farmerWord'), Sprout],
            ['shop_owner', t('shopOwnerWord'), Store],
            ['merchant', t('merchantShort'), ShoppingBag],
          ].map(([id, label, Icon]) => {
            const active = role === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setRole(id);
                  setError('');
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2.5 px-2 text-[11px] font-extrabold transition ${
                  active
                    ? id === 'merchant'
                      ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                      : 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs'
                    : 'border-stone-200 bg-stone-50/70 text-stone-600 hover:border-emerald-300'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? (id === 'merchant' ? 'text-amber-700' : 'text-emerald-700') : ''}`} />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Login / Register Toggle */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-stone-900">
            {mode === 'forgot'
              ? t('resetPasswordTitle')
              : mode === 'login'
                ? t('signIn')
                : t('createAccount')}
          </h2>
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

        {/* Google Sign-In */}
        {mode !== 'forgot' && firebaseReady && (
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleAuth}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 shadow-xs hover:bg-stone-50 disabled:opacity-50 transition"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            {t('continueWithGoogle')}
          </button>
        )}

        {/* Mobile vs Email Switch */}
        <div className="flex items-center gap-2">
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
          <form onSubmit={handleForgotSubmit} className="space-y-3">
            {authMethod === 'email' && firebaseReady ? (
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
            ) : (
              <>
                {authMethod === 'phone' ? (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('mobileNumber')}</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => {
                          setForm({ ...form, phone: e.target.value });
                          resetOtpState();
                        }}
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
                        onChange={(e) => {
                          setForm({ ...form, email: e.target.value });
                          resetOtpState();
                        }}
                        placeholder="name@example.com"
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {!(verificationMode === 'otp' && activeOtpEnabled) && totpCode.trim().length !== 6 && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('fullName')}</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type="text"
                        required
                        value={form.verifyValue}
                        onChange={(e) => setForm({ ...form, verifyValue: e.target.value })}
                        placeholder="Full name"
                        className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('newPasswordLabel')}</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.newPassword}
                      onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                      placeholder="Min 6 characters"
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
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('confirmPasswordLabel')}</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.confirmPassword}
                      onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-stone-300 pl-10 pr-10 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {renderOtpVerification()}
            {!(authMethod === 'email' && firebaseReady) && renderSecurityVerification()}

            {infoMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{infoMsg}</div>}
            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</div>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMsg('');
                }}
                className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                {t('backToSignIn')}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-emerald-800 disabled:opacity-60"
              >
                {loading
                  ? t('pleaseWait')
                  : authMethod === 'email' && firebaseReady
                    ? t('sendResetEmailBtn')
                    : t('changePasswordBtn')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'login' && rememberedAccount && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs">
                <div className="min-w-0 font-bold text-emerald-900 truncate">
                  {rememberedAccount.name || rememberedAccount.phone || rememberedAccount.email}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearRememberedAccount();
                    setRememberedAccount(null);
                    setForm((prev) => ({ ...prev, phone: '', email: '', password: '' }));
                  }}
                  className="shrink-0 rounded-lg border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                >
                  {t('forgetBtn')}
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
                    placeholder="Full name"
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {authMethod === 'phone' ? (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">{t('mobileNumber')}</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => {
                      setForm({ ...form, phone: e.target.value });
                      resetOtpState();
                    }}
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
                    onChange={(e) => {
                      setForm({ ...form, email: e.target.value });
                      resetOtpState();
                    }}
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
                  className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <IndiaLocationPicker
                mode="card"
                title={t('setLocationCoords')}
                value={{
                  state: form.state,
                  district: form.district,
                  village: form.village,
                  pincode: form.pincode,
                  label: form.location_name,
                  lat: form.latitude,
                  lng: form.longitude,
                }}
                onChange={(loc) => {
                  saveActiveLocation(loc);
                  setForm((prev) => ({
                    ...prev,
                    state: loc.state || '',
                    district: loc.district || '',
                    village: loc.village || '',
                    pincode: loc.pincode || '',
                    location_name: loc.label || prev.location_name,
                    latitude: loc.lat,
                    longitude: loc.lng,
                  }));
                }}
              />
            )}

            <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 cursor-pointer select-none text-xs font-bold text-stone-700">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>{t('remember30Days')}</span>
            </label>

            {renderOtpVerification()}
            {!(authMethod === 'email' && firebaseReady) && renderSecurityVerification()}

            {infoMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{infoMsg}</div>}
            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg hover:brightness-105 disabled:opacity-60 transition"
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
