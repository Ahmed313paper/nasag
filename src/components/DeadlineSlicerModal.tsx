import React, { useMemo, useState } from 'react';
import { CalendarPlus, Sparkles, X } from 'lucide-react';
import type {
  DeadlineItem,
  LanguageCode,
  ThemeMode,
  TimeBlock,
  TimeFormat,
  WeeklySlot,
} from '../types/nasaq';
import { formatDuration, formatHourLabel } from '../utils/logic';
import {
  scanGoldenGapsForDeadline,
  type GoldenGapSlice,
} from '../utils/timeRescue';
import { t } from '../utils/i18n';

interface DeadlineSlicerModalProps {
  deadline: DeadlineItem;
  weeklySlots: WeeklySlot[];
  blocks: TimeBlock[];
  lang: LanguageCode;
  timeFormat: TimeFormat;
  theme: ThemeMode;
  accentColor: string;
  onConfirmSlice: (deadline: DeadlineItem, slices: GoldenGapSlice[], hoursNeeded: number) => void;
  onClose: () => void;
}

const HOUR_PRESETS = [4, 6, 8, 12];

export const DeadlineSlicerModal: React.FC<DeadlineSlicerModalProps> = ({
  deadline,
  weeklySlots,
  blocks,
  lang,
  timeFormat,
  theme,
  accentColor,
  onConfirmSlice,
  onClose,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';
  const [hoursText, setHoursText] = useState(
    String(deadline.estimatedHours || 8)
  );
  const [chunkMinutes, setChunkMinutes] = useState<60 | 90>(90);

  const totalHoursNeeded = useMemo(() => {
    const parsed = Number(hoursText);
    if (!Number.isFinite(parsed) || parsed < 1) return 2;
    return Math.min(40, Math.round(parsed * 2) / 2);
  }, [hoursText]);

  const plan = useMemo(
    () =>
      scanGoldenGapsForDeadline(
        deadline,
        totalHoursNeeded,
        chunkMinutes,
        weeklySlots,
        blocks
      ),
    [blocks, chunkMinutes, deadline, totalHoursNeeded, weeklySlots]
  );

  const deadlineTitle =
    lang === 'en' && deadline.titleEn ? deadline.titleEn : deadline.title;

  const inputClass = `w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-mono-tabular outline-none transition-colors ${
    isLight
      ? 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-pink-500'
      : 'bg-[#0B0B0E] border-white/10 text-zinc-100 focus:border-pink-500'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.slicer.title}
    >
      <div
        className={`w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#141418] border-white/10 text-zinc-100'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0 ${
            isLight ? 'border-zinc-200' : 'border-white/[0.06]'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <span>{copy.slicer.title}</span>
            </h2>
            <p className="text-xs font-semibold mt-1 truncate" style={{ color: accentColor }}>
              {deadlineTitle}
            </p>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>{copy.slicer.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.modals.cancel}
            className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
              isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Estimated Hours Input (Rule 12) */}
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
              {copy.slicer.hoursLabel}
            </label>
            <input
              type="search"
              inputMode="decimal"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              data-form-type="other"
              value={hoursText}
              onChange={(e) => setHoursText(e.target.value)}
              className={inputClass}
              aria-label={copy.slicer.hoursLabel}
            />
            <div className="grid grid-cols-4 gap-2 mt-2">
              {HOUR_PRESETS.map((hrs) => {
                const active = totalHoursNeeded === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setHoursText(String(hrs))}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold font-mono-tabular border cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : isLight
                          ? 'border-zinc-200 text-zinc-700'
                          : 'border-white/10 text-zinc-300'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {formatDuration(hrs * 60, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chunk Size Selector */}
          <div>
            <div className={`text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
              {copy.slicer.chunkLabel}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([60, 90] as const).map((sz) => {
                const active = chunkMinutes === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setChunkMinutes(sz)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : isLight
                          ? 'border-zinc-200 text-zinc-700'
                          : 'border-white/10 text-zinc-300'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {sz === 60 ? copy.slicer.chunk60 : copy.slicer.chunk90}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detected Golden Gaps Preview */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className={`text-xs font-bold ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                {copy.slicer.goldenGapsTitle}
              </h3>
              <span className="text-xs font-mono-tabular font-bold" style={{ color: accentColor }}>
                {plan.slices.length} · {formatDuration(plan.scheduledMinutes, lang)}
              </span>
            </div>

            {plan.slices.length === 0 ? (
              <p className={`text-xs py-5 text-center border border-dashed rounded-xl ${
                isLight ? 'text-[#4B5563] border-[#E5E7EB]' : 'text-zinc-400 border-white/10'
              }`}>
                {copy.slicer.noGaps}
              </p>
            ) : (
              <div className="flex flex-col gap-2" data-testid="golden-gaps-list">
                {plan.slices.map((slice, idx) => (
                  <div
                    key={slice.id}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isLight
                        ? 'bg-pink-50/70 border-pink-200'
                        : 'bg-pink-500/10 border-pink-500/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        {lang === 'ar' ? slice.dayLabelAr : slice.dayLabelEn} ·{' '}
                        <span className={`font-mono-tabular ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                          {slice.dateKey}
                        </span>
                      </div>
                      <div className={`text-[11px] font-mono-tabular mt-0.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                        {formatHourLabel(slice.startHour, timeFormat, lang)} ·{' '}
                        {formatDuration(slice.durationMinutes, lang)}
                      </div>
                    </div>
                    <span
                      className="text-xs font-bold font-mono-tabular shrink-0"
                      style={{ color: accentColor }}
                    >
                      #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className={`px-5 py-3.5 border-t flex items-center gap-2.5 shrink-0 ${
            isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/[0.06] bg-[#0B0B0E]'
          }`}
        >
          <button
            type="button"
            disabled={plan.slices.length === 0}
            onClick={() => onConfirmSlice(deadline, plan.slices, totalHoursNeeded)}
            className="flex-1 min-h-[44px] rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: accentColor }}
          >
            <CalendarPlus className="w-4 h-4" />
            <span>{copy.slicer.confirmBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium cursor-pointer ${
              isLight ? 'border-zinc-300 text-zinc-700' : 'border-white/10 text-zinc-300'
            }`}
          >
            {copy.modals.cancel}
          </button>
        </div>
      </div>
    </div>
  );
};
