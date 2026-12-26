import React, { useEffect, useState } from 'react';
import { ShieldCheck, MailCheck, PhoneCall, Clock, Send, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../i18n';

export function VerificationBadges({
  adminVerified = false,
  emailVerified = false,
  phoneVerified = false,
  status = 'active',
  compact = false,
}) {
  const { t } = useLanguage();
  const pad = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {status === 'pending' && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 font-extrabold text-amber-900 ${pad}`}>
          <Clock className="h-3 w-3" />
          {t('pendingApprovalBadge')}
        </span>
      )}
      {adminVerified && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-100 font-extrabold text-sky-900 ${pad}`}>
          <ShieldCheck className="h-3 w-3" />
          {t('adminVerifiedBadge')}
        </span>
      )}
      {emailVerified && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 font-bold text-emerald-900 ${pad}`}>
          <MailCheck className="h-3 w-3" />
          {t('emailVerifiedBadge')}
        </span>
      )}
      {phoneVerified && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-100 font-bold text-teal-900 ${pad}`}>
          <PhoneCall className="h-3 w-3" />
          {t('phoneVerifiedBadge')}
        </span>
      )}
    </span>
  );
}

export function AccountVerificationBar({ user, onUserUpdated }) {
  const { t } = useLanguage();
  const [localUser, setLocalUser] = useState(user);
  const [emailOtpReady, setEmailOtpReady] = useState(false);
  const [showVerifyBox, setShowVerifyBox] = useState(false);
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setLocalUser(user);
    setEmailInput(user?.email || '');
  }, [user]);

  useEffect(() => {
    apiFetch('/api/auth/verification-status')
      .then((s) => setEmailOtpReady(Boolean(s?.emailOtpConfigured)))
      .catch(() => {});
  }, []);

  if (!localUser) return null;

  async function handleSendEmailOtp(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/email-otp/send', {
        method: 'POST',
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      setOtpSent(true);
      setMsg(`${t('otpSentToPrefix')} ${res.maskedTarget}`);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEmailOtp(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/email-otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: emailInput.trim(), code: otpCode.trim() }),
      });
      if (res.user) {
        setLocalUser(res.user);
        onUserUpdated?.(res.user);
      }
      setShowVerifyBox(false);
      setOtpSent(false);
      setOtpCode('');
      setMsg(t('emailVerifiedBadge'));
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  const showVerifyBtn = emailOtpReady && !localUser.email_verified;
  if (!localUser.admin_verified && !localUser.email_verified && !localUser.phone_verified && !showVerifyBtn) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <VerificationBadges
          adminVerified={Boolean(localUser.admin_verified)}
          emailVerified={Boolean(localUser.email_verified)}
          phoneVerified={Boolean(localUser.phone_verified)}
          status={localUser.status}
        />
        {showVerifyBtn && (
          <button
            type="button"
            onClick={() => {
              setShowVerifyBox((v) => !v);
              setErr('');
              setMsg('');
            }}
            className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-900 hover:bg-sky-100"
          >
            <MailCheck className="h-3 w-3" />
            {t('verifyEmailOtpBtn')}
          </button>
        )}
      </div>

      {msg && (
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {msg}
        </div>
      )}

      {showVerifyBox && !localUser.email_verified && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 space-y-2 max-w-md">
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="name@example.com"
              className="flex-1 min-w-[180px] rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleSendEmailOtp}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-60"
            >
              <Send className="h-3 w-3" />
              {otpSent ? t('resendOtpBtn') : t('sendOtpBtn')}
            </button>
          </div>
          {otpSent && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={t('otpCodePlaceholder')}
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold tracking-[0.2em]"
              />
              <button
                type="button"
                disabled={busy || otpCode.length !== 6}
                onClick={handleVerifyEmailOtp}
                className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {t('verifyOtpBtn')}
              </button>
            </div>
          )}
          {err && <div className="text-[11px] font-semibold text-red-700">{err}</div>}
        </div>
      )}
    </div>
  );
}
