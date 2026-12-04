import React, { useState } from 'react';
import { Headphones } from 'lucide-react';
import { motion } from 'motion/react';
import type { LanguageCode, MioBehavioralState, MioTone, ThemeMode } from '../types/nasaq';
import { t } from '../utils/i18n';

interface MioCompanionProps {
  state: MioBehavioralState;
  lang: LanguageCode;
  theme: ThemeMode;
  tone: MioTone;
  accentColor: string;
  onChipAction: (chipId: string, targetBlockId?: string) => void;
  compact?: boolean;
}

const MIO_IMAGE_SRC = '/assets/aistudio/1796421048174.jpg_a858964a.jpeg';

export const MioCompanion: React.FC<MioCompanionProps> = ({
  state,
  lang,
  theme,
  tone,
  accentColor,
  onChipAction,
  compact = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const copy = t(lang);
  const isLight = theme === 'light';
  const speech = lang === 'ar' ? state.textAr : state.textEn;

  const toneTag = state.headphonesOn
    ? copy.mio.headphonesBadge
    : tone === 'strict'
      ? lang === 'ar'
        ? 'وضع التركيز'
        : 'Focused'
      : tone === 'playful'
        ? lang === 'ar'
          ? 'توجيه لطيف'
          : 'Gentle'
        : copy.mio.role;

  const borderTint =
    state.trigger === 'overdue'
      ? 'border-amber-500/40'
      : state.trigger === 'completed'
        ? 'border-emerald-500/40'
        : 'border-pink-500/35';

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      aria-label={copy.mio.name}
      className={`rounded-2xl border ${borderTint} p-3.5 sm:p-4 shadow-sm ${
        isLight ? 'bg-white text-zinc-900' : 'bg-[#141418] text-zinc-100'
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Mio Chibi Artwork with optional Headphones badge when mixer active */}
        <div className="relative shrink-0">
          <div
            className={`relative overflow-hidden rounded-2xl bg-[#111317] border border-white/10 ${
              compact ? 'w-14 h-14' : 'w-16 h-16 sm:w-[72px] sm:h-[72px]'
            }`}
          >
            {!imgError ? (
              <img
                src={MIO_IMAGE_SRC}
                alt={copy.mio.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover object-top scale-105 select-none pointer-events-none"
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-white font-bold text-lg"
                style={{ backgroundColor: accentColor }}
              >
                {copy.mio.name}
              </div>
            )}
          </div>
          {state.headphonesOn && (
            <span
              className="absolute -top-1.5 -end-1.5 w-7 h-7 rounded-full flex items-center justify-center text-white shadow-md border-2 border-[#141418]"
              style={{ backgroundColor: accentColor }}
              title={copy.mio.headphonesBadge}
              data-testid="mio-headphones"
            >
              <Headphones className="w-3.5 h-3.5" />
            </span>
          )}
        </div>

        {/* Speech Bubble + 2 Fast Chips */}
        <div className="flex-1 min-w-0">
          <div
            className={`flex items-center gap-2 text-xs mb-1 ${
              isLight ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            <span className="font-semibold" style={{ color: accentColor }}>
              {copy.mio.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{toneTag}</span>
          </div>

          <p
            className={`text-sm sm:text-[15px] font-medium leading-relaxed mb-3 ${
              isLight ? 'text-zinc-900' : 'text-zinc-100'
            }`}
            data-testid="mio-speech"
          >
            {speech}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {state.chips.map((chip) => {
              const isPrimary = chip.variant === 'primary';
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => onChipAction(chip.id, state.targetBlockId)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    isPrimary
                      ? 'text-white shadow-sm'
                      : isLight
                        ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200'
                        : 'bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10'
                  }`}
                  style={isPrimary ? { backgroundColor: accentColor } : undefined}
                >
                  {lang === 'ar' ? chip.labelAr : chip.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.section>
  );
};
