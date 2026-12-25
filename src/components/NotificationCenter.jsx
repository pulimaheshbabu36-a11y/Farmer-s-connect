import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  MessageCircleQuestion,
  Package,
  RefreshCw,
  ShoppingCart,
  Store,
  Tractor,
  Sprout,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n';
import { useBackHandler } from '../backNav';

const SOUND_PREF_KEY = 'fc_notif_sound';

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };
    playTone(660, now, 0.16);
    playTone(880, now + 0.14, 0.22);
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {
    // ignore audio errors
  }
}

export async function showBrowserNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: `fc-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192.png' });
  } catch {
    // ignore browser notification errors
  }
}

function getEventBadge(eventType) {
  switch (eventType) {
    case 'farmer_order':
    case 'crop_yield_offer':
      return { Icon: ShoppingCart, cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    case 'shop_response':
    case 'farmer_yield_reply':
      return { Icon: Store, cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    case 'crop_yield_listed':
      return { Icon: Sprout, cls: 'bg-green-100 text-green-800 border-green-200' };
    case 'equipment_listed':
    case 'equipment_inquiry':
    case 'equipment_reply':
      return { Icon: Tractor, cls: 'bg-orange-100 text-orange-800 border-orange-200' };
    case 'query_clarified':
    case 'query_submitted':
      return { Icon: MessageCircleQuestion, cls: 'bg-sky-100 text-sky-800 border-sky-200' };
    case 'stock_update':
      return { Icon: Package, cls: 'bg-teal-100 text-teal-800 border-teal-200' };
    default:
      return { Icon: RefreshCw, cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
  }
}

/**
 * Shared Notification Bell, live toast popup, browser push bridge, and chime alert.
 * Used across Farmer, Shop Owner, and Admin headers.
 */
export default function NotificationCenter({
  fetchNotifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
  onAppUpdated,
  buttonClassName = '',
  pollMs = 6000,
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  useBackHandler(open, () => setOpen(false));
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [hidePermBanner, setHidePermBanner] = useState(() => sessionStorage.getItem('fc_hide_perm_prompt') === '1');
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(SOUND_PREF_KEY) !== 'false');
  const [perm, setPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const initializedRef = useRef(false);
  const seenIdsRef = useRef(new Set());
  const lastAppUpdateRef = useRef('');
  const soundRef = useRef(soundOn);
  const panelRef = useRef(null);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  async function pullNotifications() {
    try {
      const data = await fetchNotifications();
      const list = data.notifications || [];
      setNotifications(list);
      setUnreadCount(Number(data.unreadCount || 0));

      if (data.appUpdatedAt) {
        if (lastAppUpdateRef.current && data.appUpdatedAt !== lastAppUpdateRef.current) {
          onAppUpdated?.(data);
        }
        lastAppUpdateRef.current = data.appUpdatedAt;
      }

      if (!initializedRef.current) {
        initializedRef.current = true;
        list.forEach((n) => seenIdsRef.current.add(n.id));
        const firstUnread = list.find((n) => !n.is_read);
        if (firstUnread) {
          setLiveToast(firstUnread);
          const pushedKey = `fc_pushed_${firstUnread.id}`;
          if (!sessionStorage.getItem(pushedKey)) {
            sessionStorage.setItem(pushedKey, '1');
            showBrowserNotification(firstUnread.title, firstUnread.message);
          }
        }
        return;
      }

      const freshUnread = list.filter((n) => !n.is_read && !seenIdsRef.current.has(n.id));
      list.forEach((n) => seenIdsRef.current.add(n.id));

      if (freshUnread.length > 0) {
        const latest = freshUnread[0];
        setLiveToast(latest);
        if (soundRef.current) playAlertChime();
        showBrowserNotification(latest.title, latest.message);
      }
    } catch {
      // ignore background poll failures
    }
  }

  useEffect(() => {
    pullNotifications();
    const timer = setInterval(pullNotifications, pollMs);
    const onFocus = () => pullNotifications();
    const onCustomRefresh = () => pullNotifications();
    window.addEventListener('focus', onFocus);
    window.addEventListener('fc-refresh-notifications', onCustomRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('fc-refresh-notifications', onCustomRefresh);
    };
  }, [fetchNotifications, pollMs]);

  useEffect(() => {
    if (!liveToast) return undefined;
    const timeout = setTimeout(() => setLiveToast(null), 9000);
    return () => clearTimeout(timeout);
  }, [liveToast]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  async function requestDevicePermission() {
    if (!('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setPerm(res);
      if (res === 'granted') {
        playAlertChime();
        showBrowserNotification("Farmer's Connect Alerts Active", 'You will now receive instant alerts for orders, shop replies, queries & app updates.');
      }
    } catch {
      // ignore
    }
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_PREF_KEY, String(next));
    if (next) playAlertChime();
  }

  async function handleItemClick(notif) {
    if (!notif.is_read) {
      await onMarkRead(notif.id).catch(() => {});
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    setLiveToast(null);
    onNavigate?.(notif);
  }

  async function handleMarkAll() {
    await onMarkAllRead().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  return (
    <>
      <div className="relative" ref={panelRef}>
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            pullNotifications();
          }}
          aria-label={t('notificationsTitle')}
          className={
            buttonClassName ||
            `relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              unreadCount > 0
                ? 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`
          }
        >
          {unreadCount > 0 ? (
            <BellRing className="h-4 w-4 text-amber-600 animate-pulse" />
          ) : (
            <Bell className="h-4 w-4 text-emerald-700" />
          )}
          <span className="hidden md:inline">{t('alertsWord')}</span>
          {unreadCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-extrabold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-full sm:mt-2 sm:w-96 z-50 rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden text-stone-900">
            <div className="flex items-center justify-between bg-emerald-900 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-amber-300" />
                <span className="text-xs font-extrabold">{t('notificationsTitle')}</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSound}
                  title={soundOn ? 'Mute sound alerts' : 'Enable sound alerts'}
                  className="rounded-lg p-1.5 hover:bg-emerald-800"
                >
                  {soundOn ? <Volume2 className="h-3.5 w-3.5 text-amber-200" /> : <VolumeX className="h-3.5 w-3.5 text-stone-300" />}
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAll}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2 py-1 text-[10px] font-bold hover:bg-emerald-700"
                  >
                    <CheckCheck className="h-3 w-3" />
                    {t('markAllRead')}
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-emerald-800">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {perm === 'default' && (
              <div className="flex items-center justify-between gap-2 bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-[11px] text-amber-950">
                <span className="font-semibold">{t('enableDeviceAlertsPrompt')}</span>
                <button
                  type="button"
                  onClick={requestDevicePermission}
                  className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 font-extrabold text-stone-950 hover:bg-amber-300"
                >
                  {t('enableBtn')}
                </button>
              </div>
            )}

            {perm === 'denied' && (
              <div className="bg-stone-100 border-b border-stone-200 px-4 py-2 text-[11px] text-stone-600">
                Browser notifications are blocked in site settings; in-app alerts &amp; sound remain active.
              </div>
            )}

            <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
              {notifications.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-stone-500">
                  {t('noNotificationsYet')}
                </div>
              ) : (
                notifications.map((n) => {
                  const { Icon, cls } = getEventBadge(n.event_type);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleItemClick(n)}
                      className={`w-full text-left px-4 py-3 hover:bg-stone-50 transition flex items-start gap-3 ${
                        !n.is_read ? 'bg-emerald-50/50' : 'bg-white'
                      }`}
                    >
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${cls}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs ${!n.is_read ? 'font-extrabold text-stone-950' : 'font-bold text-stone-700'}`}>
                            {n.title}
                          </span>
                          {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />}
                        </div>
                        <p className="text-[11px] text-stone-600 mt-0.5 line-clamp-2">{n.message}</p>
                        <div className="text-[10px] text-stone-400 mt-1">
                          {new Date(n.created_at).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* One-tap Device / Browser Notification Permission Prompt */}
      {perm === 'default' && !hidePermBanner && (
        <div className="fixed bottom-4 left-4 z-40 max-w-sm rounded-2xl border-2 border-amber-400 bg-white px-4 py-3 shadow-xl fc-toast-in flex items-center gap-3 text-stone-900">
          <BellRing className="h-5 w-5 text-amber-600 shrink-0" />
          <div className="flex-1 text-[11px] font-semibold leading-snug">
            {t('enableDeviceAlertsPrompt')}
          </div>
          <button
            type="button"
            onClick={requestDevicePermission}
            className="shrink-0 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-800"
          >
            {t('enableBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem('fc_hide_perm_prompt', '1');
              setHidePermBanner(true);
            }}
            aria-label="Dismiss notification prompt"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Popup Notification Toast */}
      {liveToast && (
        <div className="fixed top-20 right-4 z-50 w-[min(92vw,360px)] rounded-2xl border-2 border-emerald-500 bg-white p-4 shadow-2xl fc-toast-in text-stone-900">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                {t('newAlertBadge')}
              </div>
              <div className="text-xs font-extrabold text-stone-950 mt-0.5">{liveToast.title}</div>
              <p className="text-[11px] text-stone-600 mt-0.5 line-clamp-3">{liveToast.message}</p>
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleItemClick(liveToast)}
                  className="rounded-lg bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                >
                  {t('viewUpdateBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setLiveToast(null)}
                  className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-50"
                >
                  {t('dismissBtn')}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
