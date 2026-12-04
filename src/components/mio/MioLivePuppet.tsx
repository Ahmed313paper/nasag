import React from 'react';
import type { MioMood } from '../../types/nasaq';
import { useTransparentMioSprite } from '../../utils/useTransparentMioSprite';

export interface MioLivePuppetProps {
  mood: MioMood;
  isTalking?: boolean;
  isReacting?: boolean;
  headphonesOn?: boolean;
  accentColor?: string;
  burstKey?: number;
  sizeClass?: string;
  className?: string;
}

export const MIO_SPRITE_SRC = '/assets/aistudio/1796421048174.jpg_a858964a.jpeg';

// Positioned cleanly outside Mio's hair, shoulders, and face silhouette
const OUTER_PARTICLES = [
  { id: 'p1', kind: 'heart' as const, x: 16, y: 54, tx: '-14px', delay: '0ms' },
  { id: 'p2', kind: 'pixelPink' as const, x: 182, y: 46, tx: '14px', delay: '50ms' },
  { id: 'p3', kind: 'pixelWhite' as const, x: 184, y: 92, tx: '14px', delay: '110ms' },
  { id: 'p4', kind: 'spark' as const, x: 18, y: 102, tx: '-14px', delay: '85ms' },
  { id: 'p5', kind: 'pixelPink' as const, x: 158, y: 18, tx: '8px', delay: '25ms' },
];

export const MioLivePuppet: React.FC<MioLivePuppetProps> = ({
  mood,
  isTalking = false,
  isReacting = false,
  headphonesOn = false,
  accentColor = '#EC4899',
  burstKey = 0,
  sizeClass = 'w-[135px] h-[135px] sm:w-[144px] sm:h-[144px]',
  className = '',
}) => {
  const { spriteUrl, ready } = useTransparentMioSprite(MIO_SPRITE_SRC);

  const showHeadphones = headphonesOn || mood === 'focus';

  const motionClass = isReacting
    ? 'mio-sprite-bounce'
    : mood === 'sleepy'
      ? 'mio-sprite-sleepy'
      : 'mio-sprite-breathe';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none pointer-events-none ${sizeClass} ${className}`}
      data-testid="mio-puppet"
      data-mood={mood}
      data-talking={isTalking ? 'true' : 'false'}
      data-reacting={isReacting ? 'true' : 'false'}
      data-headphones={showHeadphones ? 'true' : 'false'}
      data-sprite-ready={ready ? 'true' : 'false'}
    >
      {/* Layer 1 (z-0): Soft, steady radial pink spotlight halo behind Mio — never touches sprite brightness */}
      <div
        key={`halo-${burstKey}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[-6%] z-0 rounded-full ${
          isReacting ? 'mio-halo-expand' : ''
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(236, 72, 153, 0.22) 0%, transparent 70%)',
        }}
      />

      {/* Layer 2 (z-[1]): Unobstructed, true-color transparent Chibi Mio with 60fps spring physics */}
      <div
        key={`bounce-${isReacting ? burstKey : 'steady'}`}
        className={`relative z-[1] w-full h-full ${motionClass}`}
      >
        {spriteUrl && (
          <img
            src={spriteUrl}
            alt="مِيو — Mio"
            draggable={false}
            className="w-full h-full object-contain opacity-100"
            style={{ filter: 'none', opacity: 1 }}
            data-testid="mio-sprite-img"
          />
        )}

        {/* Outer-Silhouette Ambient Effects & Particles ONLY (zero face/forehead/eye overlays) */}
        <svg
          viewBox="0 0 200 200"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Subtle outer focus ring outside silhouette */}
          {mood === 'focus' && (
            <circle
              cx="100"
              cy="102"
              r="92"
              fill="none"
              stroke={accentColor}
              strokeOpacity="0.32"
              strokeWidth="1.4"
              strokeDasharray="6 6"
            />
          )}

          {/* Alert '!' badge outside head silhouette */}
          {mood === 'alert' && (
            <g id="alertBadge" className="mio-alert-pop" transform="translate(166, 14)">
              <rect
                x="0"
                y="0"
                width="18"
                height="26"
                rx="7"
                fill={accentColor}
                stroke="#1A1114"
                strokeWidth="2.2"
              />
              <text
                x="9"
                y="19"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="17"
                fontWeight="900"
              >
                !
              </text>
            </g>
          )}

          {/* Sleepy Floating 'Zzz' outside head silhouette */}
          {mood === 'sleepy' && (
            <g id="sleepyZzz" fill={accentColor} fontWeight="800">
              <text x="164" y="28" fontSize="14" className="mio-zzz-1">
                Z
              </text>
              <text x="176" y="16" fontSize="11" className="mio-zzz-2">
                z
              </text>
            </g>
          )}

          {/* Crisp floating hearts, sparkles & MIVRA pixel squares drifting outside hair/shoulders */}
          {burstKey > 0 && (
            <g key={burstKey} id="reactionBurst">
              {OUTER_PARTICLES.map((p) => (
                <g
                  key={p.id}
                  transform={`translate(${p.x}, ${p.y})`}
                  className="mio-particle"
                  style={
                    {
                      '--tx': p.tx,
                      animationDelay: p.delay,
                    } as React.CSSProperties
                  }
                >
                  {p.kind === 'heart' ? (
                    <path
                      d="M0 3 C0 -1 5 -2 5 2 C5 5 0 8 0 8 C0 8 -5 5 -5 2 C-5 -2 0 -1 0 3 Z"
                      fill={accentColor}
                      stroke="#1A1114"
                      strokeWidth="1.1"
                    />
                  ) : p.kind === 'pixelPink' ? (
                    <rect
                      x="-4"
                      y="-4"
                      width="8"
                      height="8"
                      rx="1.5"
                      fill={accentColor}
                      stroke="#1A1114"
                      strokeWidth="1.1"
                    />
                  ) : p.kind === 'pixelWhite' ? (
                    <rect
                      x="-3.5"
                      y="-3.5"
                      width="7"
                      height="7"
                      rx="1.2"
                      fill="#FFFFFF"
                      stroke="#1A1114"
                      strokeWidth="1.1"
                    />
                  ) : (
                    <path
                      d="M0 -6 L1.7 -1.7 L6 0 L1.7 1.7 L0 6 L-1.7 1.7 L-6 0 L-1.7 -1.7 Z"
                      fill="#F9A8D4"
                      stroke="#1A1114"
                      strokeWidth="1"
                    />
                  )}
                </g>
              ))}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
