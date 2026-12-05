import React from 'react';
import type { MioMood } from '../../types/nasaq';
import { MIO_EXPRESSIONS, MIO_SPRITE_SRC } from '../../utils/mioMood';
import { useTransparentMioSprite } from '../../utils/useTransparentMioSprite';

export { MIO_EXPRESSIONS, MIO_SPRITE_SRC };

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

// Positioned cleanly outside Mio's hair, shoulders, and face silhouette
const OUTER_PARTICLES = [
  { id: 'p1', kind: 'heart' as const, x: 14, y: 52, tx: '-14px', delay: '0ms' },
  { id: 'p2', kind: 'pixelPink' as const, x: 184, y: 44, tx: '14px', delay: '45ms' },
  { id: 'p3', kind: 'pixelWhite' as const, x: 186, y: 90, tx: '14px', delay: '105ms' },
  { id: 'p4', kind: 'sparkGold' as const, x: 18, y: 100, tx: '-14px', delay: '75ms' },
  { id: 'p5', kind: 'sparkPink' as const, x: 160, y: 16, tx: '10px', delay: '25ms' },
  { id: 'p6', kind: 'heart' as const, x: 176, y: 70, tx: '16px', delay: '95ms' },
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
  const activeSrc = MIO_EXPRESSIONS[mood] || MIO_SPRITE_SRC;
  const { spriteUrl, ready } = useTransparentMioSprite(activeSrc);

  const showHeadphones = headphonesOn || mood === 'focus';

  const motionClass =
    isReacting || mood === 'happy'
      ? 'mio-sprite-happy'
      : isTalking
        ? 'mio-sprite-talk'
        : mood === 'alert'
          ? 'mio-sprite-alert'
          : mood === 'focus'
            ? 'mio-sprite-focus'
            : mood === 'sleepy'
              ? 'mio-sprite-sleepy'
              : 'mio-sprite-idle';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none pointer-events-none ${sizeClass} ${className}`}
      data-testid="mio-puppet"
      data-mood={mood}
      data-motion={motionClass}
      data-talking={isTalking ? 'true' : 'false'}
      data-reacting={isReacting ? 'true' : 'false'}
      data-headphones={showHeadphones ? 'true' : 'false'}
      data-sprite-ready={ready ? 'true' : 'false'}
    >
      {/* Layer 1 (z-0): Soft radial pink spotlight halo behind Mio — never touches sprite brightness */}
      <div
        key={`halo-${burstKey}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[-8%] z-0 rounded-full ${
          isReacting || mood === 'happy'
            ? 'mio-halo-expand'
            : mood === 'focus'
              ? 'mio-focus-aura-pulse'
              : ''
        }`}
        style={{
          background:
            mood === 'alert'
              ? 'radial-gradient(circle, rgba(244, 63, 94, 0.24) 0%, transparent 72%)'
              : 'radial-gradient(circle, rgba(236, 72, 153, 0.24) 0%, transparent 72%)',
        }}
      />

      {/* Layer 2 (z-[1]): Unobstructed, true-color transparent Chibi Mio with 60fps spring physics */}
      <div
        key={`rig-${isReacting ? `react-${burstKey}` : mood}`}
        className={`relative z-[1] w-full h-full ${motionClass}`}
      >
        {spriteUrl && (
          <img
            src={spriteUrl}
            alt="مِيو — Mio"
            draggable={false}
            className="w-full h-full object-contain transition-opacity duration-150 opacity-100"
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
          {/* Focus Mode: Pulsing outer circular pink aura ring + floating music notes */}
          {mood === 'focus' && (
            <g id="focusAura">
              <circle
                cx="100"
                cy="102"
                r="92"
                fill="none"
                stroke={accentColor}
                strokeOpacity="0.45"
                strokeWidth="1.8"
                strokeDasharray="7 5"
                className="mio-focus-aura-pulse"
              />
              <text
                x="18"
                y="34"
                fill={accentColor}
                fontSize="16"
                fontWeight="800"
                className="mio-note-1"
              >
                ♪
              </text>
              <text
                x="170"
                y="26"
                fill="#F472B6"
                fontSize="15"
                fontWeight="800"
                className="mio-note-2"
              >
                ♫
              </text>
            </g>
          )}

          {/* Alert Mode: Crisp animated red-pink '!' badge & comic anime sweat-drop outside hair */}
          {mood === 'alert' && (
            <g id="alertEmotes">
              <g className="mio-alert-pop" transform="translate(166, 12)">
                <rect
                  x="0"
                  y="0"
                  width="20"
                  height="28"
                  rx="7"
                  fill="#F43F5E"
                  stroke="#1A1114"
                  strokeWidth="2.2"
                />
                <text
                  x="10"
                  y="20"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="18"
                  fontWeight="900"
                >
                  !
                </text>
              </g>
              {/* Classic comic anime sweat-drop in open space beside hair (never over face) */}
              <g className="mio-sweat-drop" transform="translate(174, 52)">
                <path
                  d="M0 -8 C4 -2 7 3 7 7 C7 11.2 3.8 14 0 14 C-3.8 14 -7 11.2 -7 7 C-7 3 -4 -2 0 -8 Z"
                  fill="#60A5FA"
                  stroke="#1E293B"
                  strokeWidth="1.8"
                />
                <circle cx="-2.2" cy="6.5" r="1.7" fill="#FFFFFF" opacity="0.85" />
              </g>
            </g>
          )}

          {/* Sleepy Mode: Softly drifting Zzz bubbles rising from top-right */}
          {mood === 'sleepy' && (
            <g id="sleepyZzz" fill={accentColor} fontWeight="800">
              <text x="162" y="30" fontSize="15" className="mio-zzz-1">
                Z
              </text>
              <text x="176" y="16" fontSize="12" className="mio-zzz-2">
                z
              </text>
              <text x="184" y="6" fontSize="9" className="mio-zzz-1">
                z
              </text>
            </g>
          )}

          {/* Happy / Tap / Celebrate Burst: Floating pink hearts, sparkles & MIVRA pixel squares */}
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
                  ) : p.kind === 'sparkGold' ? (
                    <path
                      d="M0 -6.5 L1.8 -1.8 L6.5 0 L1.8 1.8 L0 6.5 L-1.8 1.8 L-6.5 0 L-1.8 -1.8 Z"
                      fill="#FBBF24"
                      stroke="#1A1114"
                      strokeWidth="1"
                    />
                  ) : (
                    <path
                      d="M0 -6 L1.7 -1.7 L6 0 L1.7 1.7 L0 6 L-1.7 1.7 L-6 0 L-1.7 -1.7 Z"
                      fill="#F472B6"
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
