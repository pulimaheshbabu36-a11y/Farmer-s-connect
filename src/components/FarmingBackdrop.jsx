import React from 'react';

const POLLEN_SPECKS = [
  { left: '8%', top: '76%', size: 8, delay: '0s', duration: '11s' },
  { left: '16%', top: '62%', size: 6, delay: '2.2s', duration: '13s' },
  { left: '24%', top: '82%', size: 10, delay: '4.1s', duration: '12s' },
  { left: '72%', top: '78%', size: 9, delay: '1.3s', duration: '11.5s' },
  { left: '82%', top: '65%', size: 7, delay: '3.4s', duration: '14s' },
  { left: '91%', top: '74%', size: 10, delay: '0.8s', duration: '12.5s' },
  { left: '46%', top: '86%', size: 6, delay: '5s', duration: '10.5s' },
  { left: '58%', top: '80%', size: 8, delay: '2.8s', duration: '13.5s' },
];

const FLOATING_LEAVES = [
  { left: '6%', top: '34%', char: '🌾', delay: '0s', duration: '9s' },
  { left: '12%', top: '54%', char: '🌿', delay: '2.5s', duration: '11s' },
  { left: '88%', top: '30%', char: '🌱', delay: '1.4s', duration: '10s' },
  { left: '93%', top: '52%', char: '🌾', delay: '3.8s', duration: '12s' },
  { left: '4%', top: '72%', char: '🍃', delay: '4.2s', duration: '10.5s' },
  { left: '84%', top: '68%', char: '🌿', delay: '0.9s', duration: '11.5s' },
];

const FOREGROUND_STALKS = [4, 9, 14, 19, 25, 31, 38, 46, 54, 62, 70, 77, 83, 89, 95];

export default function FarmingBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#fef8e2] via-[#eff8ea] to-[#d9f0d8]"
    >
      {/* Warm Sun & Sunburst Glow */}
      <div className="fc-sun-orb absolute -top-20 -left-16 h-72 w-72 rounded-full bg-gradient-to-br from-amber-300/45 via-yellow-200/30 to-transparent blur-2xl" />
      <div className="fc-sun-rays absolute -top-28 -left-24 h-96 w-96 rounded-full border border-amber-300/25 opacity-60" />

      {/* Soft Secondary Emerald Glow Top-Right */}
      <div className="fc-emerald-aura absolute top-16 -right-24 h-80 w-80 rounded-full bg-gradient-to-bl from-emerald-300/30 via-teal-200/20 to-transparent blur-3xl" />

      {/* Drifting Morning Clouds */}
      <div className="fc-cloud-1 absolute top-14 left-[12%] opacity-65">
        <div className="h-9 w-32 rounded-full bg-white/80 blur-[1px] shadow-xs relative">
          <div className="absolute -top-4 left-5 h-9 w-12 rounded-full bg-white/85" />
          <div className="absolute -top-3 left-14 h-7 w-10 rounded-full bg-white/80" />
        </div>
      </div>
      <div className="fc-cloud-2 absolute top-24 right-[14%] opacity-55">
        <div className="h-8 w-28 rounded-full bg-white/75 blur-[1px] relative">
          <div className="absolute -top-3 left-4 h-7 w-10 rounded-full bg-white/80" />
          <div className="absolute -top-2 left-12 h-6 w-9 rounded-full bg-white/75" />
        </div>
      </div>

      {/* Subtle Gliding Birds */}
      <svg className="fc-bird-glide absolute top-20 left-[22%] w-24 h-10 text-emerald-900/25" viewBox="0 0 120 40" fill="none">
        <path d="M10 22 Q18 12 26 22 Q34 12 42 22" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M58 14 Q64 7 70 14 Q76 7 82 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>

      {/* Floating Golden Pollen Particles */}
      {POLLEN_SPECKS.map((p, i) => (
        <span
          key={i}
          className="fc-pollen-float absolute rounded-full bg-amber-400/55 shadow-[0_0_10px_rgba(251,191,36,0.55)]"
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}

      {/* Gentle Floating Leaves & Crop Motifs */}
      {FLOATING_LEAVES.map((l, i) => (
        <span
          key={i}
          className="fc-leaf-drift absolute text-xl sm:text-2xl opacity-30 select-none"
          style={{
            left: l.left,
            top: l.top,
            animationDelay: l.delay,
            animationDuration: l.duration,
          }}
        >
          {l.char}
        </span>
      ))}

      {/* Rolling Agricultural Hills & Furrow Horizon */}
      <div className="absolute inset-x-0 bottom-0 h-52 sm:h-64">
        {/* Distant Sunlit Hill */}
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-full"
        >
          <path
            d="M0,130 C240,60 480,175 760,115 C1040,55 1250,150 1440,105 L1440,260 L0,260 Z"
            fill="#9cd6ab"
            fillOpacity="0.55"
          />
          <path
            d="M0,165 C280,105 560,210 860,145 C1120,90 1300,180 1440,150 L1440,260 L0,260 Z"
            fill="#5ab57b"
            fillOpacity="0.5"
          />
          <path
            d="M0,200 C320,160 660,235 1020,185 C1240,155 1350,205 1440,190 L1440,260 L0,260 Z"
            fill="#157f4c"
            fillOpacity="0.45"
          />
        </svg>

        {/* Slowly Cruising Farm Tractor Silhouette on Mid Horizon */}
        <div className="fc-horizon-tractor absolute bottom-16 sm:bottom-20 left-0 opacity-30 text-emerald-950">
          <svg width="54" height="32" viewBox="0 0 64 38" fill="currentColor">
            <rect x="18" y="10" width="18" height="13" rx="2" />
            <rect x="34" y="15" width="18" height="9" rx="2" />
            <rect x="46" y="7" width="3.5" height="9" rx="1.5" />
            <circle cx="22" cy="27" r="9" />
            <circle cx="22" cy="27" r="4" fill="#d9f0d8" />
            <circle cx="48" cy="29" r="5.5" />
            <circle cx="48" cy="29" r="2.2" fill="#d9f0d8" />
          </svg>
        </div>

        {/* Swaying Crop Stalks Along Foreground Meadow */}
        <div className="absolute inset-x-0 bottom-0 h-14">
          {FOREGROUND_STALKS.map((pct, idx) => (
            <svg
              key={pct}
              viewBox="0 0 24 46"
              className="fc-stalk-sway absolute bottom-0 text-emerald-800/35"
              style={{
                left: `${pct}%`,
                width: idx % 2 === 0 ? '20px' : '16px',
                height: idx % 2 === 0 ? '44px' : '34px',
                animationDelay: `${(idx % 5) * 0.45}s`,
              }}
              fill="none"
            >
              <path d="M12 45 Q13 24 10 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="7" cy="14" rx="3.2" ry="5.5" transform="rotate(-28 7 14)" fill="currentColor" />
              <ellipse cx="14" cy="18" rx="3.2" ry="5.5" transform="rotate(26 14 18)" fill="currentColor" />
              <ellipse cx="8" cy="25" rx="3" ry="5" transform="rotate(-24 8 25)" fill="currentColor" />
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
}
