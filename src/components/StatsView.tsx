import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCheck,
  Clock,
  Database,
  Flame,
  Moon,
  PieChart,
  Sun,
} from 'lucide-react';
import type {
  AppSettings,
  DailyActivityRecord,
  FocusSession,
  Habit,
  TimeBlock,
} from '../types/nasaq';
import { ACCENT_PALETTES, formatDuration, getDateKey } from '../utils/logic';
import { computeStatsAnalytics, type HeatmapCell } from '../utils/timeRescue';
import { t } from '../utils/i18n';

interface StatsViewProps {
  blocks: TimeBlock[];
  habits: Habit[];
  sessions: FocusSession[];
  activityHistory: DailyActivityRecord[];
  settings: AppSettings;
  accentColor: string;
}

export const StatsView: React.FC<StatsViewProps> = ({
  blocks,
  habits,
  sessions,
  activityHistory,
  settings,
  accentColor,
}) => {
  const lang = settings.language;
  const copy = t(lang);
  const isLight = settings.theme === 'light';
  const paletteRgb = ACCENT_PALETTES[settings.accent]?.rgb || '236, 72, 153';

  const analytics = useMemo(
    () => computeStatsAnalytics(blocks, habits, sessions, activityHistory),
    [activityHistory, blocks, habits, sessions]
  );

  // Default selected cell is today (last cell in last column)
  const todayCell = useMemo(() => {
    const lastCol = analytics.heatmapWeeks[analytics.heatmapWeeks.length - 1] || [];
    return (
      lastCol[lastCol.length - 1] || {
        dateKey: getDateKey(),
        focusMinutes: 0,
        completedBlocks: 0,
        habitsCompleted: 0,
        intensity: 0 as const,
      }
    );
  }, [analytics.heatmapWeeks]);

  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const activeCell = selectedCell || todayCell;

  const completedBlocks = blocks.filter((b) => b.completed).length;
  const focusMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const topStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
  const totalRecords =
    blocks.length + habits.length + sessions.length + activityHistory.length;

  const cardClass = isLight
    ? 'bg-white border-[#E5E7EB] text-[#111827]'
    : 'bg-[#141418] border-white/[0.07] text-zinc-100';
  const mutedText = isLight ? 'text-[#4B5563]' : 'text-zinc-400';

  const metrics = [
    {
      label: copy.stats.completedBlocks,
      value: `${completedBlocks}/${blocks.length}`,
      icon: CheckCheck,
    },
    {
      label: copy.stats.focusMinutes,
      value: `${focusMinutes}`,
      icon: Clock,
    },
    {
      label: copy.stats.topStreak,
      value: `${topStreak}`,
      icon: Flame,
    },
    {
      label: copy.stats.localRecords,
      value: `${totalRecords}`,
      icon: Database,
    },
  ];

  const getCellFill = (intensity: HeatmapCell['intensity']): string => {
    if (intensity === 0) return isLight ? '#E5E7EB' : 'rgba(255, 255, 255, 0.06)';
    if (intensity === 1) return `rgba(${paletteRgb}, 0.26)`;
    if (intensity === 2) return `rgba(${paletteRgb}, 0.48)`;
    if (intensity === 3) return `rgba(${paletteRgb}, 0.74)`;
    return accentColor;
  };

  // Circular Donut SVG Math (Radius 44, Circumference 276.46)
  const r = 44;
  const circ = 2 * Math.PI * r;
  const flexLen = (analytics.flexiblePct / 100) * circ;
  const fixedLen = (analytics.fixedPct / 100) * circ;
  const restLen = Math.max(0, circ - flexLen - fixedLen);

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 overflow-y-auto flex flex-col gap-4">
      {/* Header */}
      <div className="shrink-0">
        <h1 className="text-lg font-bold flex items-center gap-2">
          <BarChart3 className="w-5 h-5" style={{ color: accentColor }} />
          <span>{copy.stats.title}</span>
        </h1>
        <p className={`text-xs mt-0.5 ${mutedText}`}>{copy.stats.subtitle}</p>
      </div>

      {/* Top 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className={`rounded-2xl border p-4 ${cardClass}`}>
              <div className="flex items-center justify-between mb-2.5">
                <span className={`text-xs ${mutedText}`}>{m.label}</span>
                <Icon className="w-4 h-4" style={{ color: accentColor }} />
              </div>
              <div className="text-2xl font-bold font-mono-tabular">{m.value}</div>
            </div>
          );
        })}
      </div>

      {/* 1. Vibrant Pink 365-Day Contribution Heatmap ("خريطة الإنجاز") */}
      <section
        aria-label={copy.stats.heatmapTitle}
        className={`rounded-2xl border p-4 shrink-0 ${cardClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold">{copy.stats.heatmapTitle}</h2>
            <p className={`text-xs mt-0.5 ${mutedText}`}>{copy.stats.heatmapSub}</p>
          </div>
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span>
              <strong className="font-mono-tabular" style={{ color: accentColor }}>
                {analytics.activeDaysCount}
              </strong>{' '}
              <span className={mutedText}>{copy.stats.heatmapActiveDays}</span>
            </span>
            <span className={mutedText} aria-hidden="true">
              ·
            </span>
            <span>
              <strong className="font-mono-tabular">
                {analytics.totalFocusHours365}
              </strong>{' '}
              <span className={mutedText}>{copy.stats.heatmapTotalHours}</span>
            </span>
          </div>
        </div>

        {/* 53 Columns x 7 Rows Grid */}
        <div
          className="overflow-x-auto pb-2 touch-pan-x"
          data-testid="pink-heatmap-grid"
        >
          <div className="inline-flex lg:flex lg:w-full lg:justify-between gap-[3px] min-w-max" dir="ltr">
            {analytics.heatmapWeeks.map((week, wIdx) => (
              <div key={`wk-${wIdx}`} className="flex flex-col gap-[3px]">
                {week.map((cell) => {
                  const isSelected = activeCell.dateKey === cell.dateKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onMouseEnter={() => setSelectedCell(cell)}
                      onFocus={() => setSelectedCell(cell)}
                      onClick={() => setSelectedCell(cell)}
                      aria-label={`${cell.dateKey}: ${cell.focusMinutes}m`}
                      className={`w-[11px] h-[11px] sm:w-[13px] sm:h-[13px] rounded-[3px] transition-transform cursor-pointer ${
                        isSelected
                          ? isLight
                            ? 'ring-2 ring-[#111827] scale-110'
                            : 'ring-2 ring-white scale-110'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: getCellFill(cell.intensity) }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Selected Date Inspector + Legend */}
        <div
          className={`mt-2 pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
            isLight ? 'border-[#E5E7EB]' : 'border-white/[0.06]'
          }`}
        >
          <div
            className="flex items-center flex-wrap gap-2 tabular-nums"
            data-testid="heatmap-inspector"
          >
            <span className="font-mono-tabular font-bold" style={{ color: accentColor }}>
              {activeCell.dateKey}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {copy.stats.selectedDayFocus}:{' '}
              <strong className="tabular-nums">
                {formatDuration(activeCell.focusMinutes, lang)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {copy.stats.selectedDayBlocks}:{' '}
              <strong className="font-mono-tabular">{activeCell.completedBlocks}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {copy.stats.selectedDayHabits}:{' '}
              <strong className="font-mono-tabular">{activeCell.habitsCompleted}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span className={mutedText}>{copy.stats.heatmapLess}</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="w-3 h-3 rounded-[3px] inline-block"
                style={{ backgroundColor: getCellFill(lvl) }}
              />
            ))}
            <span className={mutedText}>{copy.stats.heatmapMore}</span>
          </div>
        </div>
      </section>

      {/* 2. Time Utility Breakdown + 3. Energy & Circadian Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 shrink-0 pb-2">
        {/* Circular + Linear Time Utility Breakdown */}
        <section className={`lg:col-span-6 rounded-2xl border p-4 ${cardClass}`}>
          <h2 className="text-sm font-bold flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4" style={{ color: accentColor }} />
            <span>{copy.stats.utilityTitle}</span>
          </h2>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Circular Donut Ring */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r={r}
                  fill="none"
                  stroke={isLight ? '#E5E7EB' : 'rgba(255,255,255,0.08)'}
                  strokeWidth="12"
                />
                {/* Rest / Buffer segment */}
                <circle
                  cx="56"
                  cy="56"
                  r={r}
                  fill="none"
                  stroke={isLight ? '#9CA3AF' : '#3F3F46'}
                  strokeWidth="12"
                  strokeDasharray={`${restLen} ${circ}`}
                  strokeDashoffset={-(flexLen + fixedLen)}
                />
                {/* Fixed segment */}
                <circle
                  cx="56"
                  cy="56"
                  r={r}
                  fill="none"
                  stroke="#F472B6"
                  strokeWidth="12"
                  strokeDasharray={`${fixedLen} ${circ}`}
                  strokeDashoffset={-flexLen}
                />
                {/* Flexible segment */}
                <circle
                  cx="56"
                  cy="56"
                  r={r}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="12"
                  strokeDasharray={`${flexLen} ${circ}`}
                  strokeDashoffset={0}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold font-mono-tabular">
                  {analytics.flexiblePct}%
                </span>
                <span className={`text-[10px] ${mutedText}`}>
                  {copy.stats.flexibleLabel}
                </span>
              </div>
            </div>

            {/* Linear Breakdown Bars */}
            <div className="flex-1 w-full flex flex-col gap-3">
              {[
                {
                  label: copy.stats.flexibleLabel,
                  pct: analytics.flexiblePct,
                  mins: analytics.flexibleMinutes,
                  color: accentColor,
                },
                {
                  label: copy.stats.fixedLabel,
                  pct: analytics.fixedPct,
                  mins: analytics.fixedMinutes,
                  color: '#F472B6',
                },
                {
                  label: copy.stats.restBufferLabel,
                  pct: analytics.restBufferPct,
                  mins: analytics.restBufferMinutes,
                  color: isLight ? '#6B7280' : '#52525B',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold">{item.label}</span>
                    <span className={`tabular-nums ${mutedText}`}>
                      {formatDuration(item.mins, lang)} · {item.pct}%
                    </span>
                  </div>
                  <div
                    className={`h-2 rounded-full overflow-hidden ${
                      isLight ? 'bg-[#F6F7FB]' : 'bg-white/[0.06]'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Energy & Circadian Tracker + Badges */}
        <section className={`lg:col-span-6 rounded-2xl border p-4 flex flex-col justify-between gap-4 ${cardClass}`}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                {analytics.circadianType === 'evening' ? (
                  <Moon className="w-4 h-4" style={{ color: accentColor }} />
                ) : (
                  <Sun className="w-4 h-4" style={{ color: accentColor }} />
                )}
                <span>{copy.stats.energyTitle}</span>
              </h2>
              <span className="text-xs font-bold" style={{ color: accentColor }}>
                {copy.stats.circadian[analytics.circadianType]}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span>{copy.stats.morningLabel}</span>
                  <span className="tabular-nums font-bold">
                    {analytics.morningPct}% ·{' '}
                    {formatDuration(analytics.morningMinutes, lang)}
                  </span>
                </div>
                <div
                  className={`h-2.5 rounded-full overflow-hidden ${
                    isLight ? 'bg-[#F6F7FB]' : 'bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${analytics.morningPct}%`,
                      backgroundColor: accentColor,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span>{copy.stats.eveningLabel}</span>
                  <span className="tabular-nums font-bold">
                    {analytics.eveningPct}% ·{' '}
                    {formatDuration(analytics.eveningMinutes, lang)}
                  </span>
                </div>
                <div
                  className={`h-2.5 rounded-full overflow-hidden ${
                    isLight ? 'bg-[#F6F7FB]' : 'bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${analytics.eveningPct}%`,
                      backgroundColor: '#F472B6',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Earned Badges */}
          <div
            className={`pt-3 border-t ${
              isLight ? 'border-[#E5E7EB]' : 'border-white/[0.06]'
            }`}
          >
            <h3 className={`text-xs font-bold mb-2 ${mutedText}`}>
              {copy.stats.badgesTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {analytics.earnedBadges.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${
                    isLight
                      ? 'bg-[#F6F7FB] border-[#E5E7EB]'
                      : 'bg-[#0B0B0E] border-white/[0.06]'
                  }`}
                >
                  <Award
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: accentColor }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {lang === 'ar' ? b.titleAr : b.titleEn}
                    </div>
                    <div className={`text-[11px] truncate ${mutedText}`}>
                      {lang === 'ar' ? b.descAr : b.descEn}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
