import React from 'react';

const POLLEN_SPECKS = [
  { left: '8%', top: '68%', size: 7, delay: '0s', duration: '11s' },
  { left: '17%', top: '52%', size: 6, delay: '2.2s', duration: '13s' },
  { left: '26%', top: '70%', size: 9, delay: '4.1s', duration: '12s' },
  { left: '72%', top: '64%', size: 8, delay: '1.3s', duration: '11.5s' },
  { left: '83%', top: '54%', size: 6, delay: '3.4s', duration: '14s' },
  { left: '91%', top: '66%', size: 9, delay: '0.8s', duration: '12.5s' },
];

const FLOATING_LEAVES = [
  { left: '5%', top: '34%', char: '🌾', delay: '0s', duration: '9.5s' },
  { left: '11%', top: '52%', char: '🌿', delay: '2.5s', duration: '11s' },
  { left: '88%', top: '32%', char: '🌱', delay: '1.4s', duration: '10s' },
  { left: '93%', top: '50%', char: '🌾', delay: '3.8s', duration: '12s' },
];

const FOREGROUND_CROPS = [2, 6, 10, 15, 20, 26, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 90, 96];

export default function FarmingBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#fef4d3] via-[#f0f8ea] to-[#cce9c8]"
    >
      {/* Golden-Hour Sun & Atmospheric Sunburst */}
      <div className="fc-sun-orb absolute -top-20 -left-16 h-80 w-80 rounded-full bg-gradient-to-br from-amber-300/55 via-yellow-200/35 to-transparent blur-2xl" />
      <div className="fc-sun-rays absolute -top-28 -left-24 h-[26rem] w-[26rem] rounded-full border border-amber-300/30 opacity-60" />
      <div className="fc-emerald-aura absolute top-14 -right-24 h-80 w-80 rounded-full bg-gradient-to-bl from-emerald-300/30 via-teal-200/20 to-transparent blur-3xl" />

      {/* Drifting Morning Clouds */}
      <div className="fc-cloud-1 absolute top-12 left-[14%] opacity-70">
        <div className="h-9 w-36 rounded-full bg-white/85 blur-[1px] shadow-xs relative">
          <div className="absolute -top-4 left-6 h-9 w-14 rounded-full bg-white/90" />
          <div className="absolute -top-3 left-16 h-7 w-11 rounded-full bg-white/85" />
        </div>
      </div>
      <div className="fc-cloud-2 absolute top-24 right-[15%] opacity-60">
        <div className="h-8 w-28 rounded-full bg-white/80 blur-[1px] relative">
          <div className="absolute -top-3 left-4 h-7 w-11 rounded-full bg-white/85" />
          <div className="absolute -top-2 left-13 h-6 w-9 rounded-full bg-white/80" />
        </div>
      </div>

      {/* Gliding Horizon Birds */}
      <svg className="fc-bird-glide absolute top-20 left-[18%] w-24 h-10 text-emerald-900/30" viewBox="0 0 120 40" fill="none">
        <path d="M10 22 Q18 12 26 22 Q34 12 42 22" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M58 14 Q64 7 70 14 Q76 7 82 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>

      {/* Floating Golden Morning Pollen */}
      {POLLEN_SPECKS.map((p, i) => (
        <span
          key={i}
          className="fc-pollen-float absolute rounded-full bg-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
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

      {/* Gentle Floating Botanical Leaves */}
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

      {/* REALISTIC RURAL LANDSCAPE & ACTIVE TRACTOR PLOUGHING SCENE */}
      <div className="absolute inset-x-0 bottom-0 h-56 sm:h-72">
        {/* Distant Rural Hills & Tree Line Silhouettes */}
        <svg
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-full"
        >
          <defs>
            <linearGradient id="fcBackHillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94d2a5" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#58b077" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="fcMidFieldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4aa96d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#267b4d" stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id="fcSoilBaseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6c4b2e" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#412814" stopOpacity="0.94" />
            </linearGradient>
          </defs>

          {/* Back Hillside */}
          <path
            d="M0,115 C220,65 460,135 760,85 C1060,35 1260,120 1440,80 L1440,280 L0,280 Z"
            fill="url(#fcBackHillGrad)"
          />

          {/* Distant Coconut Palms & Village Trees */}
          <g fill="#2d7a4f" fillOpacity="0.38">
            <circle cx="155" cy="96" r="18" />
            <circle cx="178" cy="100" r="14" />
            <rect x="163" y="102" width="5" height="22" />
            <circle cx="1220" cy="84" r="21" />
            <circle cx="1248" cy="90" r="15" />
            <rect x="1230" y="92" width="6" height="24" />
            <path d="M950 96 L954 64 L957 96 Z" />
            <path d="M955 66 Q940 58 934 68 Q946 66 955 66 Q966 56 974 67 Q962 65 955 66 Z" />
          </g>

          {/* Mid Sunlit Crop Terrace */}
          <path
            d="M0,155 C300,118 620,178 960,138 C1190,112 1330,152 1440,136 L1440,280 L0,280 Z"
            fill="url(#fcMidFieldGrad)"
          />
          {/* Subtle Green Crop Rows on Mid Field */}
          <path
            d="M0,174 Q360,152 720,170 T1440,162 M0,188 Q360,170 720,184 T1440,178"
            stroke="#82d498"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            fill="none"
          />
        </svg>

        {/* Soft Morning Mist Drifting Across Distant Valley */}
        <div className="fc-mist-drift absolute inset-x-0 bottom-28 h-10 bg-gradient-to-r from-transparent via-white/35 to-transparent blur-md" />

        {/* Unploughed Standing Harvest Grass Strip (gets tilled behind tractor) */}
        <div className="absolute inset-x-0 bottom-8 sm:bottom-10 h-14 sm:h-16 bg-gradient-to-b from-[#3d8b4f]/80 via-[#4e7a3a]/85 to-[#3d5c2a]/90 border-t border-emerald-300/30">
          <div className="w-full h-full opacity-45 bg-[repeating-linear-gradient(90deg,transparent,transparent_12px,rgba(255,255,255,0.18)_12px,rgba(255,255,255,0.18)_14px)]" />
        </div>

        {/* FRESHLY PLOUGHED RICH LOAM SOIL FURROW TRAIL (Revealed Behind Moving Plough Tines) */}
        <div className="fc-furrow-reveal absolute inset-x-0 bottom-6 sm:bottom-8 h-16 sm:h-18 overflow-hidden">
          <svg viewBox="0 0 1440 72" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              <linearGradient id="fcTilthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#69462a" />
                <stop offset="55%" stopColor="#4c3019" />
                <stop offset="100%" stopColor="#311d0d" />
              </linearGradient>
            </defs>
            <path d="M0,16 Q360,8 720,14 T1440,12 L1440,72 L0,72 Z" fill="url(#fcTilthGrad)" fillOpacity="0.92" />
            {/* Realistic Turned Earth Furrow Ridges */}
            <path
              d="M0,24 Q180,18 360,24 T720,24 T1080,24 T1440,24"
              stroke="#8c623d"
              strokeWidth="2.6"
              strokeOpacity="0.7"
              fill="none"
            />
            <path
              d="M0,36 Q180,30 360,36 T720,36 T1080,36 T1440,36"
              stroke="#2a1709"
              strokeWidth="3"
              strokeOpacity="0.7"
              fill="none"
            />
            <path
              d="M0,48 Q180,43 360,48 T720,48 T1080,48 T1440,48"
              stroke="#7e5635"
              strokeWidth="2.4"
              strokeOpacity="0.65"
              fill="none"
            />
          </svg>
        </div>

        {/* LIVE REALISTIC TRACTOR + FARMER DRIVER + CULTIVATOR PLOUGH + SOIL SPRAY */}
        <div className="fc-plough-unit absolute bottom-10 sm:bottom-12 w-48 sm:w-56 h-28 pointer-events-none">
          {/* Warm Forward Headlight Beam */}
          <div className="absolute right-0 bottom-7 h-10 w-24 bg-gradient-to-r from-amber-200/40 via-amber-100/15 to-transparent blur-[2px] rounded-r-full" />

          {/* Rising Diesel Exhaust Smoke Puffs */}
          <span className="fc-exhaust-puff absolute left-[122px] sm:left-[144px] top-1 h-3 w-3 rounded-full bg-stone-500/40 blur-[1px]" />
          <span
            className="fc-exhaust-puff absolute left-[122px] sm:left-[144px] top-1 h-2.5 w-2.5 rounded-full bg-stone-400/35 blur-[1px]"
            style={{ animationDelay: '0.8s' }}
          />

          {/* Kicked-Up Flying Soil Clods & Dust Plume Behind Plough Tines */}
          <div className="absolute left-4 sm:left-5 bottom-1.5">
            <span className="fc-dust-plume absolute -left-2 bottom-0 h-6 w-9 rounded-full bg-[#8a6542]/45 blur-[3px]" />
            <span
              className="fc-dust-plume absolute -left-5 bottom-1 h-5 w-8 rounded-full bg-[#a8825a]/35 blur-[3px]"
              style={{ animationDelay: '0.55s' }}
            />
            <span className="fc-soil-clod absolute left-2 bottom-1 h-1.5 w-1.5 rounded-full bg-[#3f2612]" />
            <span
              className="fc-soil-clod absolute left-5 bottom-2 h-2 w-1.5 rounded-xs bg-[#5c391c]"
              style={{ animationDelay: '0.25s' }}
            />
            <span
              className="fc-soil-clod absolute left-0 bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#4a2e16]"
              style={{ animationDelay: '0.48s' }}
            />
          </div>

          {/* Detailed SVG Tractor + Driver + 3-Tine Cultivator Plough */}
          <svg
            viewBox="0 0 220 110"
            className="fc-engine-rumble w-full h-full drop-shadow-[0_6px_6px_rgba(0,0,0,0.22)]"
          >
            {/* Rear 3-Point Hitch & Cultivator Frame */}
            <path d="M74 72 L48 76 L20 76" stroke="#374151" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M74 62 L52 70 L28 70" stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <rect x="14" y="72" width="38" height="6" rx="2" fill="#dc2626" />
            {/* 3 Angled Steel Plough Tines Digging into Furrow */}
            <path d="M20 78 L16 95 L9 98" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M32 78 L28 96 L21 99" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M44 78 L40 96 L33 99" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Soil Turned Wave Right at Plough Blades */}
            <path d="M4 98 Q18 89 34 96 Q44 91 52 99 L4 102 Z" fill="#4f321a" opacity="0.9" />

            {/* Canopy / Rollbar */}
            <path d="M78 58 L78 24 L118 24 L116 54" stroke="#1e293b" strokeWidth="3" fill="none" />
            <rect x="72" y="20" width="52" height="5.5" rx="2.5" fill="#15803d" />

            {/* Farmer Driver Silhouette */}
            <circle cx="96" cy="36" r="6" fill="#78350f" />
            {/* Farmer Turban / Pagdi */}
            <path d="M89 34 Q96 27 103 34 Q98 31 89 34 Z" fill="#f59e0b" />
            {/* Driver Torso & Arm on Steering Wheel */}
            <path d="M90 43 L103 43 L106 58 L87 58 Z" fill="#f8fafc" />
            <path d="M101 46 L116 51" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M113 48 L120 55" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />

            {/* Tractor Chassis & Engine Hood */}
            <rect x="84" y="57" width="42" height="22" rx="3" fill="#0f766e" />
            <path d="M124 48 L178 51 Q184 52 184 58 L184 74 L124 74 Z" fill="#15803d" />
            {/* Hood Yellow Racing Stripe & Grille */}
            <rect x="126" y="58" width="54" height="4" rx="1.5" fill="#fbbf24" />
            <rect x="177" y="54" width="6" height="16" rx="1.5" fill="#1e293b" />
            {/* Headlight */}
            <circle cx="185" cy="60" r="3" fill="#fef08a" />

            {/* Vertical Exhaust Stack */}
            <rect x="148" y="28" width="4" height="22" rx="1.5" fill="#334155" />
            <path d="M148 28 L143 24" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />

            {/* Rear Mudguard */}
            <path d="M72 64 Q92 44 114 64" stroke="#166534" strokeWidth="6" strokeLinecap="round" fill="none" />

            {/* Spinning Rear Lugged Tractor Wheel */}
            <g className="fc-wheel-spin">
              <circle cx="94" cy="77" r="21" fill="#1c1917" />
              <circle cx="94" cy="77" r="17" fill="#292524" stroke="#0c0a09" strokeWidth="3" strokeDasharray="5 4" />
              <circle cx="94" cy="77" r="10.5" fill="#f59e0b" />
              <circle cx="94" cy="77" r="4" fill="#44403c" />
              <line x1="85" y1="77" x2="103" y2="77" stroke="#78350f" strokeWidth="2" />
              <line x1="94" y1="68" x2="94" y2="86" stroke="#78350f" strokeWidth="2" />
            </g>

            {/* Spinning Front Tractor Wheel */}
            <g className="fc-wheel-spin">
              <circle cx="170" cy="85" r="12.5" fill="#1c1917" />
              <circle cx="170" cy="85" r="9.5" fill="#292524" stroke="#0c0a09" strokeWidth="2.5" strokeDasharray="4 3" />
              <circle cx="170" cy="85" r="5.5" fill="#f59e0b" />
              <circle cx="170" cy="85" r="2" fill="#44403c" />
              <line x1="165" y1="85" x2="175" y2="85" stroke="#78350f" strokeWidth="1.5" />
              <line x1="170" y1="80" x2="170" y2="90" stroke="#78350f" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        {/* Lush Foreground Swaying Paddy / Wheat Crops Framing Bottom Edge */}
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#19633a]/70 via-[#227c4a]/50 to-transparent">
          {FOREGROUND_CROPS.map((pct, idx) => (
            <svg
              key={pct}
              viewBox="0 0 26 48"
              className="fc-stalk-sway absolute bottom-0 text-emerald-900/55"
              style={{
                left: `${pct}%`,
                width: idx % 2 === 0 ? '22px' : '17px',
                height: idx % 2 === 0 ? '44px' : '34px',
                animationDelay: `${(idx % 5) * 0.4}s`,
              }}
              fill="none"
            >
              <path d="M13 47 Q14 25 11 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="8" cy="13" rx="3.2" ry="5.5" transform="rotate(-28 8 13)" fill="currentColor" />
              <ellipse cx="16" cy="17" rx="3.2" ry="5.5" transform="rotate(26 16 17)" fill="currentColor" />
              <ellipse cx="9" cy="25" rx="3" ry="5" transform="rotate(-24 9 25)" fill="currentColor" />
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
}
