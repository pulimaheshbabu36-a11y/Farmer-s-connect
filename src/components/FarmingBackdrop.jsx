import React, { useEffect, useState } from 'react';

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

const FIELD_CROPS = [4, 9, 14, 19, 24, 29, 34, 39, 44, 49, 54, 59, 64, 69, 74, 79, 84, 89, 94];

const LIFECYCLE_STAGES = [
  { id: 'plough', icon: '🚜', label: '1/6 Tractor Ploughing Soil' },
  { id: 'sow', icon: '🌰', label: '2/6 Planting Seeds in Furrows' },
  { id: 'spray', icon: '🛸', label: '3/6 Spraying Fertilizers & Crop Care' },
  { id: 'grow', icon: '🌱', label: '4/6 Healthy Plant Growth' },
  { id: 'yield', icon: '🌾', label: '5/6 Golden Crop Yield Blooming' },
  { id: 'harvest', icon: '🏆', label: '6/6 Rich Harvest Result Ready!' },
];

export default function FarmingBackdrop() {
  const [stage, setStage] = useState(0); // 0..5
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setStage(4);
      return;
    }

    const timer = setInterval(() => {
      setStage((prev) => {
        if (prev >= 5) {
          setCycle((c) => c + 1);
          return 0;
        }
        return prev + 1;
      });
    }, 16000);

    return () => clearInterval(timer);
  }, []);

  const stageInfo = LIFECYCLE_STAGES[stage] || LIFECYCLE_STAGES[0];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#fef4d3] via-[#f0f8ea] to-[#cce9c8]"
    >
      {/* Golden-Hour Sun & Atmospheric Sunburst (brighter during plant growth & harvest) */}
      <div
        className={`fc-sun-orb absolute -top-20 -left-16 h-80 w-80 rounded-full bg-gradient-to-br from-amber-300/60 via-yellow-200/35 to-transparent blur-2xl transition-opacity duration-1000 ${
          stage >= 3 ? 'opacity-100' : 'opacity-75'
        }`}
      />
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

      {/* 6-STAGE CROP LIFECYCLE HORIZON SCENE */}
      <div className="absolute inset-x-0 bottom-0 h-56 sm:h-72">
        {/* Distant Rural Hills & Tree Line Silhouettes */}
        <svg viewBox="0 0 1440 280" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 w-full h-full">
          <defs>
            <linearGradient id="fcBackHillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94d2a5" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#58b077" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="fcMidFieldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4aa96d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#267b4d" stopOpacity="0.82" />
            </linearGradient>
          </defs>

          <path
            d="M0,115 C220,65 460,135 760,85 C1060,35 1260,120 1440,80 L1440,280 L0,280 Z"
            fill="url(#fcBackHillGrad)"
          />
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
          <path
            d="M0,155 C300,118 620,178 960,138 C1190,112 1330,152 1440,136 L1440,280 L0,280 Z"
            fill="url(#fcMidFieldGrad)"
          />
          <path
            d="M0,174 Q360,152 720,170 T1440,162 M0,188 Q360,170 720,184 T1440,178"
            stroke="#82d498"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            fill="none"
          />
        </svg>

        {/* Soft Morning Mist */}
        <div className="fc-mist-drift absolute inset-x-0 bottom-28 h-10 bg-gradient-to-r from-transparent via-white/35 to-transparent blur-md" />

        {/* Unploughed Standing Field Strip */}
        <div className="absolute inset-x-0 bottom-8 sm:bottom-10 h-14 sm:h-16 bg-gradient-to-b from-[#3d8b4f]/80 via-[#4e7a3a]/85 to-[#3d5c2a]/90 border-t border-emerald-300/30">
          <div className="w-full h-full opacity-45 bg-[repeating-linear-gradient(90deg,transparent,transparent_12px,rgba(255,255,255,0.18)_12px,rgba(255,255,255,0.18)_14px)]" />
        </div>

        {/* FRESHLY PLOUGHED SOIL FURROWS (Revealed during Stage 0, stays tilled through Stages 1..5) */}
        <div
          key={`furrow-${cycle}`}
          className={`absolute inset-x-0 bottom-6 sm:bottom-8 h-16 sm:h-18 overflow-hidden ${
            stage === 0 ? 'fc-furrow-pass' : ''
          }`}
        >
          <svg viewBox="0 0 1440 72" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              <linearGradient id="fcTilthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#69462a" />
                <stop offset="55%" stopColor="#4c3019" />
                <stop offset="100%" stopColor="#311d0d" />
              </linearGradient>
            </defs>
            <path d="M0,16 Q360,8 720,14 T1440,12 L1440,72 L0,72 Z" fill="url(#fcTilthGrad)" fillOpacity="0.93" />
            <path d="M0,24 Q180,18 360,24 T720,24 T1080,24 T1440,24" stroke="#8c623d" strokeWidth="2.6" strokeOpacity="0.7" fill="none" />
            <path d="M0,36 Q180,30 360,36 T720,36 T1080,36 T1440,36" stroke="#2a1709" strokeWidth="3" strokeOpacity="0.72" fill="none" />
            <path d="M0,48 Q180,43 360,48 T720,48 T1080,48 T1440,48" stroke="#7e5635" strokeWidth="2.4" strokeOpacity="0.65" fill="none" />
          </svg>
        </div>

        {/* STAGE 0: TRACTOR PLOUGHING SOIL WITH CULTIVATOR & SOIL SPRAY */}
        {stage === 0 && (
          <div key={`plough-${cycle}`} className="fc-plough-unit absolute bottom-10 sm:bottom-12 w-48 sm:w-56 h-28">
            <div className="absolute right-0 bottom-7 h-10 w-24 bg-gradient-to-r from-amber-200/40 via-amber-100/15 to-transparent blur-[2px] rounded-r-full" />
            <span className="fc-exhaust-puff absolute left-[122px] sm:left-[144px] top-1 h-3 w-3 rounded-full bg-stone-500/40 blur-[1px]" />
            <span className="fc-exhaust-puff absolute left-[122px] sm:left-[144px] top-1 h-2.5 w-2.5 rounded-full bg-stone-400/35 blur-[1px]" style={{ animationDelay: '0.8s' }} />

            <div className="absolute left-4 sm:left-5 bottom-1.5">
              <span className="fc-dust-plume absolute -left-2 bottom-0 h-6 w-9 rounded-full bg-[#8a6542]/45 blur-[3px]" />
              <span className="fc-dust-plume absolute -left-5 bottom-1 h-5 w-8 rounded-full bg-[#a8825a]/35 blur-[3px]" style={{ animationDelay: '0.55s' }} />
              <span className="fc-soil-clod absolute left-2 bottom-1 h-1.5 w-1.5 rounded-full bg-[#3f2612]" />
              <span className="fc-soil-clod absolute left-5 bottom-2 h-2 w-1.5 rounded-xs bg-[#5c391c]" style={{ animationDelay: '0.25s' }} />
              <span className="fc-soil-clod absolute left-0 bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#4a2e16]" style={{ animationDelay: '0.48s' }} />
            </div>

            <svg viewBox="0 0 220 110" className="fc-engine-rumble w-full h-full drop-shadow-[0_6px_6px_rgba(0,0,0,0.22)]">
              <path d="M74 72 L48 76 L20 76" stroke="#374151" strokeWidth="3.5" strokeLinecap="round" fill="none" />
              <path d="M74 62 L52 70 L28 70" stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <rect x="14" y="72" width="38" height="6" rx="2" fill="#dc2626" />
              <path d="M20 78 L16 95 L9 98" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M32 78 L28 96 L21 99" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M44 78 L40 96 L33 99" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M4 98 Q18 89 34 96 Q44 91 52 99 L4 102 Z" fill="#4f321a" opacity="0.9" />
              <path d="M78 58 L78 24 L118 24 L116 54" stroke="#1e293b" strokeWidth="3" fill="none" />
              <rect x="72" y="20" width="52" height="5.5" rx="2.5" fill="#15803d" />
              <circle cx="96" cy="36" r="6" fill="#78350f" />
              <path d="M89 34 Q96 27 103 34 Q98 31 89 34 Z" fill="#f59e0b" />
              <path d="M90 43 L103 43 L106 58 L87 58 Z" fill="#f8fafc" />
              <path d="M101 46 L116 51" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M113 48 L120 55" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="84" y="57" width="42" height="22" rx="3" fill="#0f766e" />
              <path d="M124 48 L178 51 Q184 52 184 58 L184 74 L124 74 Z" fill="#15803d" />
              <rect x="126" y="58" width="54" height="4" rx="1.5" fill="#fbbf24" />
              <rect x="177" y="54" width="6" height="16" rx="1.5" fill="#1e293b" />
              <circle cx="185" cy="60" r="3" fill="#fef08a" />
              <rect x="148" y="28" width="4" height="22" rx="1.5" fill="#334155" />
              <path d="M148 28 L143 24" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M72 64 Q92 44 114 64" stroke="#166534" strokeWidth="6" strokeLinecap="round" fill="none" />
              <g className="fc-wheel-spin">
                <circle cx="94" cy="77" r="21" fill="#1c1917" />
                <circle cx="94" cy="77" r="17" fill="#292524" stroke="#0c0a09" strokeWidth="3" strokeDasharray="5 4" />
                <circle cx="94" cy="77" r="10.5" fill="#f59e0b" />
                <circle cx="94" cy="77" r="4" fill="#44403c" />
                <line x1="85" y1="77" x2="103" y2="77" stroke="#78350f" strokeWidth="2" />
                <line x1="94" y1="68" x2="94" y2="86" stroke="#78350f" strokeWidth="2" />
              </g>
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
        )}

        {/* STAGE 1: PRECISION SEEDER TRACTOR & GOLDEN SEEDS DROPPING INTO FURROWS */}
        {stage === 1 && (
          <>
            <div key={`seeder-${cycle}`} className="fc-seeder-pass absolute bottom-10 sm:bottom-12 w-44 sm:w-52 h-26">
              <svg viewBox="0 0 210 105" className="fc-engine-rumble w-full h-full drop-shadow-md">
                {/* Seed Drill Hopper Behind Tractor */}
                <path d="M74 68 L48 68" stroke="#374151" strokeWidth="3" />
                <polygon points="16,48 52,48 46,72 22,72" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
                <line x1="25" y1="72" x2="25" y2="86" stroke="#374151" strokeWidth="2.5" />
                <line x1="34" y1="72" x2="34" y2="86" stroke="#374151" strokeWidth="2.5" />
                <line x1="43" y1="72" x2="43" y2="86" stroke="#374151" strokeWidth="2.5" />
                {/* Tractor */}
                <circle cx="96" cy="36" r="5.5" fill="#78350f" />
                <path d="M89 34 Q96 27 103 34 Z" fill="#10b981" />
                <path d="M90 43 L103 43 L105 58 L88 58 Z" fill="#f8fafc" />
                <rect x="84" y="57" width="42" height="21" rx="3" fill="#0f766e" />
                <path d="M124 48 L176 51 L176 74 L124 74 Z" fill="#15803d" />
                <rect x="126" y="58" width="48" height="3.5" rx="1.5" fill="#fbbf24" />
                <rect x="146" y="29" width="3.5" height="20" fill="#334155" />
                <g className="fc-wheel-spin">
                  <circle cx="94" cy="77" r="20" fill="#1c1917" />
                  <circle cx="94" cy="77" r="10" fill="#f59e0b" />
                  <line x1="86" y1="77" x2="102" y2="77" stroke="#78350f" strokeWidth="2" />
                </g>
                <g className="fc-wheel-spin">
                  <circle cx="164" cy="84" r="12" fill="#1c1917" />
                  <circle cx="164" cy="84" r="5.5" fill="#f59e0b" />
                  <line x1="159" y1="84" x2="169" y2="84" stroke="#78350f" strokeWidth="1.5" />
                </g>
              </svg>
            </div>

            {/* Golden Seeds Dropping Into Furrows */}
            <div className="absolute inset-x-0 bottom-12 h-14">
              {FIELD_CROPS.map((pct, i) => (
                <span
                  key={pct}
                  className="fc-seed-drop absolute bottom-1 h-2.5 w-2 rounded-full bg-amber-300 border border-amber-600/70 shadow-xs"
                  style={{ left: `${pct}%`, animationDelay: `${(i % 6) * 0.22}s` }}
                />
              ))}
            </div>
          </>
        )}

        {/* STAGE 2: AGRI SPRAY DRONE APPLYING FERTILIZERS & PESTICIDES */}
        {stage === 2 && (
          <div key={`drone-${cycle}`} className="fc-drone-fly absolute bottom-24 sm:bottom-28 w-32 h-24">
            <svg viewBox="0 0 140 70" className="w-full h-14 drop-shadow-md">
              {/* Drone Arms & Spinning Rotors */}
              <line x1="22" y1="22" x2="118" y2="22" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="22" cy="17" rx="18" ry="3.2" fill="#0ea5e9" className="fc-rotor-spin" />
              <ellipse cx="118" cy="17" rx="18" ry="3.2" fill="#0ea5e9" className="fc-rotor-spin" />
              <ellipse cx="70" cy="15" rx="15" ry="2.8" fill="#38bdf8" className="fc-rotor-spin" />
              {/* Drone Body & Fertilizer/Pesticide Tank */}
              <rect x="46" y="18" width="48" height="14" rx="7" fill="#0f766e" />
              <rect x="54" y="30" width="32" height="14" rx="4" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
              {/* Spray Nozzles */}
              <line x1="38" y1="34" x2="102" y2="34" stroke="#334155" strokeWidth="2.5" />
              <circle cx="44" cy="37" r="2.2" fill="#0284c7" />
              <circle cx="70" cy="37" r="2.2" fill="#0284c7" />
              <circle cx="96" cy="37" r="2.2" fill="#0284c7" />
            </svg>
            {/* Shimmering Nutrient & Pesticide Spray Mist */}
            <div className="relative h-12 w-full">
              {[26, 38, 50, 62, 74].map((x, idx) => (
                <span
                  key={x}
                  className="fc-spray-shower absolute top-0 h-5 w-2 rounded-full bg-gradient-to-b from-sky-300/80 to-emerald-300/60 blur-[0.5px]"
                  style={{ left: `${x}%`, animationDelay: `${idx * 0.14}s` }}
                />
              ))}
            </div>
          </div>
        )}

        {/* STAGES 2..5: GROWING CROPS -> TALL STALKS -> GOLDEN CROP YIELD BLOOMING */}
        {stage >= 2 && (
          <div className="absolute inset-x-0 bottom-8 sm:bottom-10 h-28 sm:h-32 pointer-events-none">
            {FIELD_CROPS.map((pct, idx) => {
              const scaleY = stage === 2 ? 0.34 : stage >= 3 ? 1 : 0.2;
              const isHarvested = stage === 5 && idx % 3 === 1;
              return (
                <div
                  key={pct}
                  className="absolute bottom-0 origin-bottom transition-transform duration-[8500ms] ease-out"
                  style={{
                    left: `${pct}%`,
                    transform: `scaleY(${isHarvested ? 0.72 : scaleY})`,
                  }}
                >
                  <svg
                    viewBox="0 0 36 86"
                    className="fc-stalk-sway w-7 sm:w-9 h-24 sm:h-28 text-emerald-700/85"
                    style={{ animationDelay: `${(idx % 5) * 0.35}s` }}
                    fill="none"
                  >
                    {/* Main Stem & Vibrant Green Leaves */}
                    <path d="M18 85 Q19 48 16 14" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
                    <path d="M17 62 Q7 52 5 42 Q13 48 17 56 Z" fill="#16a34a" />
                    <path d="M17 52 Q29 42 32 32 Q23 39 17 48 Z" fill="#22c55e" />
                    <path d="M16 38 Q6 29 5 20 Q12 27 16 34 Z" fill="#16a34a" />
                    <path d="M16 29 Q27 21 30 13 Q22 19 16 26 Z" fill="#4ade80" />

                    {/* STAGE 4 & 5: GOLDEN GRAIN HEADS / CHILLI / FRUIT YIELD BLOOMS */}
                    {stage >= 4 && (
                      <g className="fc-yield-bloom">
                        {idx % 3 === 0 ? (
                          /* Golden Paddy / Wheat Panicle */
                          <g fill="#f59e0b" stroke="#b45309" strokeWidth="0.6">
                            <ellipse cx="15" cy="11" rx="3.4" ry="5.5" transform="rotate(-12 15 11)" />
                            <ellipse cx="20" cy="14" rx="3.2" ry="5" transform="rotate(14 20 14)" />
                            <ellipse cx="13" cy="18" rx="3" ry="4.5" transform="rotate(-18 13 18)" />
                          </g>
                        ) : idx % 3 === 1 ? (
                          /* Red Chilli / Harvest Fruit Yield */
                          <g>
                            <path d="M12 25 Q9 34 14 39 Q16 31 15 24 Z" fill="#ef4444" />
                            <path d="M22 22 Q26 31 21 36 Q19 28 20 21 Z" fill="#dc2626" />
                            <circle cx="16" cy="12" r="3" fill="#fde047" />
                          </g>
                        ) : (
                          /* Cotton / Golden Grain Pod Yield */
                          <g>
                            <circle cx="14" cy="14" r="4.2" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1" />
                            <circle cx="21" cy="18" r="3.8" fill="#fde68a" stroke="#d97706" strokeWidth="1" />
                            <circle cx="16" cy="10" r="3.5" fill="#fffbeb" />
                          </g>
                        )}
                      </g>
                    )}
                  </svg>
                </div>
              );
            })}
          </div>
        )}

        {/* STAGE 5: HARVEST & RESULT (OVERFLOWING GRAIN SACKS & BASKETS) */}
        {stage === 5 && (
          <div key={`harvest-${cycle}`} className="fc-harvest-pop absolute right-6 sm:right-14 bottom-8 sm:bottom-10 flex items-end gap-3 opacity-85">
            {/* Overflowing Harvest Basket & Sacks */}
            <svg viewBox="0 0 130 68" className="w-32 sm:w-40 h-20 drop-shadow-md">
              {/* Golden Grain Sack 1 */}
              <path d="M12 64 Q8 32 22 24 L36 24 Q48 32 44 64 Z" fill="#d97706" stroke="#78350f" strokeWidth="2" />
              <path d="M20 24 Q28 16 38 24" fill="#fbbf24" />
              <rect x="20" y="22" width="18" height="4" rx="2" fill="#92400e" />
              {/* Golden Grain Sack 2 */}
              <path d="M46 64 Q42 36 54 28 L66 28 Q76 36 72 64 Z" fill="#b45309" stroke="#78350f" strokeWidth="2" />
              <rect x="52" y="26" width="14" height="4" rx="2" fill="#78350f" />
              {/* Fresh Harvest Crate with Red Chillies & Crops */}
              <rect x="78" y="38" width="44" height="26" rx="4" fill="#92400e" stroke="#451a03" strokeWidth="2" />
              <line x1="78" y1="50" x2="122" y2="50" stroke="#78350f" strokeWidth="2" />
              <circle cx="88" cy="36" r="6" fill="#ef4444" />
              <circle cx="99" cy="34" r="6.5" fill="#fbbf24" />
              <circle cx="110" cy="36" r="6" fill="#22c55e" />
            </svg>
          </div>
        )}

        {/* Lush Foreground Meadow Edge */}
        <div className="absolute inset-x-0 bottom-0 h-8 sm:h-10 bg-gradient-to-t from-[#14532d]/80 via-[#166534]/55 to-transparent" />

        {/* Subtle Crop Lifecycle Stage Indicator Pill (Bottom-Left) */}
        <div className="hidden sm:inline-flex items-center gap-2 rounded-full bg-white/75 backdrop-blur-md border border-emerald-200/80 px-3 py-1 text-[11px] font-extrabold text-emerald-950 shadow-xs absolute bottom-2.5 left-4">
          <span>{stageInfo.icon}</span>
          <span>{stageInfo.label}</span>
          <div className="flex gap-1 ml-1">
            {LIFECYCLE_STAGES.map((st, idx) => (
              <span
                key={st.id}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === stage ? 'w-4 bg-emerald-700' : idx < stage ? 'w-1.5 bg-amber-500' : 'w-1.5 bg-emerald-200'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
