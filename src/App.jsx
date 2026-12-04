import React, { useEffect, useState } from 'react';
import { LogOut, Sprout, Store, AlertTriangle } from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import AuthSection from './components/AuthSection';
import FarmerDashboard from './components/FarmerDashboard';
import ShopOwnerDashboard from './components/ShopOwnerDashboard';

export default function App() {
  const [user, setUser] = useState(null);
  const [siteStatus, setSiteStatus] = useState({ maintenance_mode: false, announcement: '' });
  const [checkingAuth, setCheckingAuth] = useState(true);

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
  }, []);

  function handleLogout() {
    setToken('');
    setUser(null);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f8f2]">
      {/* Announcement Banner controlled by Admin */}
      {siteStatus.announcement && !siteStatus.maintenance_mode && (
        <div className="bg-emerald-900 text-emerald-50 text-center px-4 py-2 text-xs font-medium">
          🌾 {siteStatus.announcement}
        </div>
      )}

      {/* Public Navbar — NO Admin link or Admin option anywhere */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo.jpg"
              alt="Farmer's Connect Logo"
              className="h-12 w-12 rounded-full object-cover border-2 border-emerald-700 shadow-xs"
            />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-emerald-950">
                Farmer&apos;s Connect
              </div>
              <div className="text-[11px] font-semibold text-stone-500">
                Fertilizers • Pesticides • Insecticides
              </div>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
                {user.role === 'shop_owner' ? (
                  <Store className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Sprout className="h-3.5 w-3.5 text-emerald-700" />
                )}
                <span>{user.name}</span>
                <span className="text-emerald-600">
                  ({user.role === 'shop_owner' ? 'Shop Owner' : 'Farmer'})
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">
        {siteStatus.maintenance_mode ? (
          <div className="mx-auto max-w-lg rounded-3xl bg-white border border-amber-300 p-8 text-center shadow-md space-y-3">
            <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto" />
            <h2 className="text-xl font-extrabold text-stone-900">Website Temporarily Under Maintenance</h2>
            <p className="text-sm text-stone-600">
              Farmer&apos;s Connect is undergoing scheduled updates. Please check back again shortly.
            </p>
          </div>
        ) : checkingAuth ? (
          <div className="py-20 text-center text-stone-500 text-sm">Loading Farmer&apos;s Connect...</div>
        ) : !user ? (
          <AuthSection onAuthSuccess={(u) => setUser(u)} />
        ) : user.role === 'shop_owner' ? (
          <ShopOwnerDashboard user={user} />
        ) : (
          <FarmerDashboard user={user} />
        )}
      </main>

      <footer className="border-t border-stone-200 bg-white py-5 text-center text-xs text-stone-500">
        Farmer&apos;s Connect — Helping farmers discover quality fertilizers, pesticides, and insecticides at nearby local shops.
      </footer>
    </div>
  );
}
