import React, { useEffect, useState } from 'react';

export const SPLASH_DURATION_MS = 1500;
export const SPLASH_EXIT_START_MS = 1380;

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setExiting(true);
      const fastId = window.setTimeout(onComplete, 260);
      return () => window.clearTimeout(fastId);
    }

    const exitId = window.setTimeout(() => {
      setExiting(true);
    }, SPLASH_EXIT_START_MS);

    const doneId = window.setTimeout(() => {
      onComplete();
    }, SPLASH_DURATION_MS);

    return () => {
      window.clearTimeout(exitId);
      window.clearTimeout(doneId);
    };
  }, [onComplete]);

  return (
    <div
      data-testid="nasaq-splash"
      data-exiting={exiting ? 'true' : 'false'}
      aria-hidden="true"
      className={`fixed inset-0 z-[100] h-[100dvh] w-full bg-[#EC4899] flex items-center justify-center px-safe pt-safe pb-safe overflow-hidden select-none nasaq-splash-root ${
        exiting ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      <div className="relative w-[min(78vw,340px)] h-[min(78vw,340px)] sm:w-[360px] sm:h-[360px] flex items-center justify-center">
        <svg
          viewBox="0 0 512 512"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full overflow-visible"
        >
          {/* PHASE 1 (0.00s - 0.35s): Architectural 1px 20%-opacity Time-Grid & 45° Chrono Axis */}
          <g id="chronoGuides">
            {/* Horizontal & Vertical subtle 1px timeline guides */}
            <g
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="1"
              className="nasaq-splash-guides"
            >
              <line x1="56" y1="140" x2="456" y2="140" />
              <line x1="56" y1="256" x2="456" y2="256" />
              <line x1="56" y1="372" x2="456" y2="372" />
              <line x1="140" y1="56" x2="140" y2="456" />
              <line x1="256" y1="56" x2="256" y2="456" />
              <line x1="372" y1="56" x2="372" y2="456" />
            </g>
            {/* Primary 45-degree diagonal Chrono Axis sweeping top-right to bottom-left */}
            <line
              x1="468"
              y1="44"
              x2="44"
              y2="468"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="1.25"
              className="nasaq-splash-axis"
            />
          </g>

          {/* CENTERED 45-DEGREE TILTED GEOMETRIC HOURGLASS (FLAT #FFFFFF) */}
          <g transform="translate(274 238) rotate(45)">
            {/* PHASE 2 (0.35s - 0.80s): Sharp Double-Wall Frame & Notched End Caps */}
            <g className="nasaq-splash-frame">
              {/* Top-Right Solid Cap Bar */}
              <rect x="-126" y="-146" width="252" height="22" fill="#FFFFFF" />

              {/* Bottom-Left Pixel-Notched Cap Bar */}
              <rect x="-126" y="124" width="66" height="22" fill="#FFFFFF" />
              <rect x="-38" y="124" width="24" height="22" fill="#FFFFFF" />
              <rect x="4" y="124" width="122" height="22" fill="#FFFFFF" />

              {/* Outer Left & Right Angled Glass Walls */}
              <path
                d="M-108 -124 L-108 -52 L-38 0 L-108 52 L-108 124 L-94 124 L-94 58 L-22 3 L-22 -3 L-94 -58 L-94 -124 Z"
                fill="#FFFFFF"
              />
              <path
                d="M108 -124 L108 -52 L38 0 L108 52 L108 124 L94 124 L94 58 L22 3 L22 -3 L94 -58 L94 -124 Z"
                fill="#FFFFFF"
              />

              {/* Inner Parallel Architectural Glass Walls */}
              <path
                d="M-78 -124 L-78 -56 L-18 -4 L-18 4 L-78 56 L-78 124 L-68 124 L-68 60 L-9 5 L-9 -5 L-68 -60 L-68 -124 Z"
                fill="#FFFFFF"
              />
              <path
                d="M78 -124 L78 -56 L18 -4 L18 4 L78 56 L78 124 L68 124 L68 60 L9 5 L9 -5 L68 -60 L68 -124 Z"
                fill="#FFFFFF"
              />
            </g>

            {/* PHASE 3 (0.80s - 1.15s): Digital Time-Block Sand Flow */}
            {/* Upper Chamber Pixelated Sand Cluster */}
            <g className="nasaq-splash-upper-sand">
              {/* True horizontal world waterline filling upper chamber down to neck */}
              <polygon
                points="8,-12 60,-60 60,-98 -18,-20"
                fill="#FFFFFF"
              />
              {/* Stepped digital pixel stairs resting directly along the waterline */}
              <rect x="-14" y="-42" width="14" height="18" fill="#FFFFFF" />
              <rect x="0" y="-58" width="14" height="20" fill="#FFFFFF" />
              <rect x="14" y="-74" width="16" height="22" fill="#FFFFFF" />
              <rect x="30" y="-88" width="16" height="20" fill="#FFFFFF" />
              {/* Single subtle detached pixel grain just above stairs */}
              <rect x="6" y="-84" width="11" height="11" fill="#FFFFFF" />
              {/* Crisp pink pixel void pockets matching reference */}
              <rect x="34" y="-72" width="10" height="10" fill="#EC4899" />
              <rect x="12" y="-44" width="10" height="10" fill="#EC4899" />
            </g>

            {/* Falling Neck Pixel Grains */}
            <rect
              x="-5"
              y="-12"
              width="10"
              height="10"
              fill="#FFFFFF"
              className="nasaq-splash-grain-1"
            />
            <rect
              x="-11"
              y="4"
              width="10"
              height="10"
              fill="#FFFFFF"
              className="nasaq-splash-grain-2"
            />
            <rect
              x="-2"
              y="18"
              width="10"
              height="10"
              fill="#FFFFFF"
              className="nasaq-splash-grain-3"
            />

            {/* Lower Chamber Pixelated Sand Mound */}
            <g className="nasaq-splash-lower-sand">
              <polygon
                points="-58,64 -58,114 44,114 14,78 -14,50 -40,56"
                fill="#FFFFFF"
              />
              {/* Stepped digital pixel top contour anchored cleanly into base */}
              <rect x="-58" y="54" width="14" height="60" fill="#FFFFFF" />
              <rect x="-40" y="44" width="14" height="70" fill="#FFFFFF" />
              <rect x="-22" y="34" width="14" height="80" fill="#FFFFFF" />
              <rect x="-8" y="50" width="14" height="64" fill="#FFFFFF" />
              <rect x="8" y="68" width="14" height="46" fill="#FFFFFF" />
              <rect x="22" y="86" width="14" height="28" fill="#FFFFFF" />
              {/* Crisp pink pixel void pockets inside lower mound */}
              <rect x="-42" y="76" width="10" height="10" fill="#EC4899" />
              <rect x="-18" y="88" width="10" height="10" fill="#EC4899" />
              <rect x="2" y="98" width="9" height="9" fill="#EC4899" />
            </g>
          </g>

          {/* PHASE 4 (1.15s - 1.40s): 5 Detached White MIVRA Square Pixels (Bottom-Left Cluster) */}
          <g id="mivraDetachedPixels">
            <rect
              x="82"
              y="330"
              width="32"
              height="32"
              fill="#FFFFFF"
              className="nasaq-splash-pixel"
            />
            <rect
              x="136"
              y="346"
              width="26"
              height="26"
              fill="#FFFFFF"
              className="nasaq-splash-pixel"
            />
            <rect
              x="176"
              y="394"
              width="24"
              height="24"
              fill="#FFFFFF"
              className="nasaq-splash-pixel"
            />
            <rect
              x="128"
              y="400"
              width="18"
              height="18"
              fill="#FFFFFF"
              className="nasaq-splash-pixel"
            />
            <rect
              x="92"
              y="420"
              width="14"
              height="14"
              fill="#FFFFFF"
              className="nasaq-splash-pixel"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};
