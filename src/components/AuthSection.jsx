import React, { useState } from 'react';
import { Sprout, Store, MapPin, Lock, Phone, User, Mail, ArrowRight } from 'lucide-react';
import { apiFetch, REGIONAL_PRESETS, setToken } from '../api';

export default function AuthSection({ onAuthSuccess }) {
  const [role, setRole] = useState('farmer'); // 'farmer' | 'shop_owner' ONLY
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    location_name: 'Mangalagiri, Guntur',
    latitude: 16.4307,
    longitude: 80.5683,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { ...form, role }
          : { phone: form.phone, password: form.password, role };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(demoRole) {
    setError('');
    setLoading(true);
    try {
      const creds =
        demoRole === 'farmer'
          ? { phone: '9876543210', password: 'farmer123', role: 'farmer' }
          : { phone: '9848011122', password: 'shop123', role: 'shop_owner' };
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(creds),
      });
      setToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Intro Card */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-green-800 p-7 text-white shadow-xl border border-emerald-700/60">
          <div className="flex items-center gap-4 mb-5">
            <img
              src="/images/logo.jpg"
              alt="Farmer's Connect"
              className="h-20 w-20 rounded-full object-cover border-3 border-amber-300 shadow-lg bg-white"
            />
            <div>
              <span className="inline-block rounded-full bg-amber-400/20 px-3 py-0.5 text-xs font-bold text-amber-200 border border-amber-300/30">
                Agricultural Marketplace
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight mt-1">Farmer&apos;s Connect</h1>
              <p className="text-xs text-emerald-100">Connecting Farmers &amp; Local Agri Shops</p>
            </div>
          </div>

          <div className="space-y-3 text-sm text-emerald-50">
            <div className="flex gap-3 rounded-2xl bg-white/10 p-3">
              <Sprout className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">For Farmers</div>
                <p className="text-xs text-emerald-100/90">
                  Browse Fertilizers, Pesticides &amp; Insecticides, locate nearest shops, verify net weight &amp; stock, and call or check delivery.
                </p>
              </div>
            </div>
            <div className="flex gap-3 rounded-2xl bg-white/10 p-3">
              <Store className="h-5 w-5 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">For Shop Owners</div>
                <p className="text-xs text-emerald-100/90">
                  Register your shop with photos &amp; address, scan product barcodes to add stock, adjust quantities with + / −, and publish live.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/15">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-2.5">
              Instant Demo Accounts (1-Click Preview)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickDemoLogin('farmer')}
                className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-stone-900 hover:bg-amber-300 transition shadow-sm"
              >
                Try as Farmer →
              </button>
              <button
                type="button"
                onClick={() => quickDemoLogin('shop_owner')}
                className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 transition shadow-sm"
              >
                Try as Shop Owner →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-7 rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-stone-200">
        {/* Role Switcher: ONLY Farmer and Shop Owner */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              setRole('farmer');
              setError('');
            }}
            className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 text-sm font-bold transition ${
              role === 'farmer'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300'
            }`}
          >
            <Sprout className="h-5 w-5" />
            Farmer Section
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('shop_owner');
              setError('');
            }}
            className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 text-sm font-bold transition ${
              role === 'shop_owner'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300'
            }`}
          >
            <Store className="h-5 w-5" />
            Shop Owner Section
          </button>
        </div>

        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900">
              {mode === 'login' ? 'Sign In' : 'Create Account'} as{' '}
              <span className="text-emerald-700">{role === 'farmer' ? 'Farmer' : 'Shop Owner'}</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {mode === 'login'
                ? 'Enter your registered phone number and password.'
                : role === 'farmer'
                  ? 'Register to browse categories and discover nearby agricultural shops.'
                  : 'Register your shop owner account to list and publish products.'}
            </p>
          </div>
          <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'login' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === 'register' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-600'
              }`}
            >
              Register
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Full Name *</label>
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
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Mobile / Contact Number *</label>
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

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Password *</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Email (Optional)</label>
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
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Village / Town / Area</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      value={form.location_name}
                      onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                      placeholder="Village or Town"
                      className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-stone-700">Set Location Coordinates (for Nearby Shops)</span>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-200"
                  >
                    📍 Use GPS Location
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
            </>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-emerald-800 disabled:opacity-60 transition"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? `Sign In to ${role === 'farmer' ? 'Farmer' : 'Shop Owner'} Portal`
                : `Register ${role === 'farmer' ? 'Farmer' : 'Shop Owner'} Account`}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
