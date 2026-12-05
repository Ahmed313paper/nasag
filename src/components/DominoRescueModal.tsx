import React from 'react';
import { ArrowLeft, ArrowRight, Lock, Sparkles, X } from 'lucide-react';
import type { LanguageCode, ThemeMode, TimeBlock, TimeFormat } from '../types/nasaq';
import { formatDuration, formatHourLabel } from '../utils/logic';
import type { DominoRescueResult } from '../utils/timeRescue';
import { t } from '../utils/i18n';

interface DominoRescuePanelProps {
  blocks: TimeBlock[];
  delayText: string;
  rescueResult: DominoRescueResult;
  lang: LanguageCode;
  timeFormat: TimeFormat;
  theme: ThemeMode;
  accentColor: string;
  onDelayChange: (nextDelayText: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}

const DELAY_PRESETS = [30, 60, 90, 120];

export const DominoRescuePanel: React.FC<DominoRescuePanelProps> = ({
  blocks,
  delayText,
  rescueResult,
  lang,
  timeFormat,
  theme,
  accentColor,
  onDelayChange,
  onCommit,
  onCancel,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';
  const fixedCount = blocks.filter((b) => b.type === 'fixed').length;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const inputClass = `w-full min-h-[42px] px-3.5 rounded-xl border text-sm font-mono-tabular outline-none transition-colors ${
    isLight
      ? 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-pink-500'
      : 'bg-[#0B0B0E] border-white/10 text-zinc-100 focus:border-pink-500'
  }`;

  return (
    <section
      aria-label={copy.rescue.title}
      data-testid="domino-rescue-panel"
      className={`rounded-2xl border p-4 shadow-md flex flex-col gap-3.5 shrink-0 ${
        isLight
          ? 'bg-white border-pink-300 text-zinc-900'
          : 'bg-[#141418] border-pink-500/45 text-zinc-100'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
            <span>{copy.rescue.title}</span>
          </h2>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>{copy.rescue.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={copy.rescue.cancelBtn}
          className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
            isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Rule 12 Compliant Delay Input + Quick Presets */}
      <div>
        <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
          {copy.rescue.delayLabel}
        </label>
        <input
          type="search"
          inputMode="decimal"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          data-form-type="other"
          value={delayText}
          onChange={(e) => onDelayChange(e.target.value)}
          className={inputClass}
          aria-label={copy.rescue.delayLabel}
        />
        <div className="grid grid-cols-4 gap-1.5 mt-2">
          {DELAY_PRESETS.map((mins) => {
            const active = rescueResult.delayMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => onDelayChange(String(mins))}
                className={`min-h-[36px] rounded-xl text-xs font-semibold font-mono-tabular border cursor-pointer transition-colors ${
                  active
                    ? 'text-white border-transparent'
                    : isLight
                      ? 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                      : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
                style={active ? { backgroundColor: accentColor } : undefined}
              >
                {formatDuration(mins, lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fixed Untouched Status Row */}
      <div
        className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs ${
          isLight
            ? 'bg-zinc-50 border-zinc-200 text-zinc-700'
            : 'bg-[#0B0B0E] border-white/[0.06] text-zinc-300'
        }`}
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Lock className={`w-3.5 h-3.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`} />
          <span>{copy.rescue.fixedUntouched}</span>
        </span>
        <span className="font-mono-tabular font-bold">{fixedCount}</span>
      </div>

      {/* Live Visual Preview */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <h3 className={`text-xs font-bold ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
            {copy.rescue.previewTitle}
          </h3>
          {rescueResult.totalSqueezedMinutes > 0 && (
            <span className="text-[11px] font-medium" style={{ color: accentColor }}>
              {copy.rescue.squeezedNotice}
            </span>
          )}
        </div>

        {rescueResult.changes.length === 0 ? (
          <p className={`text-xs py-3 text-center border border-dashed rounded-xl ${
            isLight ? 'text-[#4B5563] border-[#E5E7EB]' : 'text-zinc-400 border-white/10'
          }`}>
            {copy.rescue.noChanges}
          </p>
        ) : (
          <div
            className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto"
            data-testid="rescue-preview-list"
          >
            {rescueResult.changes.map((chg) => {
              const title = lang === 'en' && chg.titleEn ? chg.titleEn : chg.title;
              return (
                <div
                  key={chg.id}
                  className={`rounded-xl border p-2.5 ${
                    isLight
                      ? 'bg-pink-50/70 border-pink-200'
                      : 'bg-pink-500/10 border-pink-500/35'
                  }`}
                >
                  <div className="text-xs font-bold mb-1">{title}</div>
                  <div className="flex items-center flex-wrap gap-1.5 text-[11px] tabular-nums">
                    <span className={`line-through ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                      {formatHourLabel(chg.oldStartHour, timeFormat, lang)} ·{' '}
                      {formatDuration(chg.oldDurationMinutes, lang)}
                    </span>
                    <ArrowIcon
                      className="w-3 h-3 shrink-0"
                      style={{ color: accentColor }}
                    />
                    <span
                      className="font-bold"
                      style={{ color: accentColor }}
                    >
                      {formatHourLabel(chg.newStartHour, timeFormat, lang)} ·{' '}
                      {formatDuration(chg.newDurationMinutes, lang)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={rescueResult.changes.length === 0}
          onClick={onCommit}
          className="flex-1 min-h-[42px] rounded-xl text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          style={{ backgroundColor: accentColor }}
        >
          {copy.rescue.commitBtn}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`min-h-[42px] px-4 rounded-xl border text-xs sm:text-sm font-medium cursor-pointer ${
            isLight ? 'border-zinc-300 text-zinc-700' : 'border-white/10 text-zinc-300'
          }`}
        >
          {copy.rescue.cancelBtn}
        </button>
      </div>
    </section>
  );
};
