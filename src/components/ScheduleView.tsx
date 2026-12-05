import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  ImageDown,
  MapPin,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  DeadlineItem,
  WeekdayIndex,
  WeeklySlot,
} from '../types/nasaq';
import {
  computeDeadlineCountdown,
  evaluateWeeklyDaySlots,
  formatDuration,
  formatHourLabel,
  getCurrentWeekdayIndex,
} from '../utils/logic';
import { exportWeeklyScheduleAsPng } from '../utils/scheduleExport';
import { t } from '../utils/i18n';

interface ScheduleViewProps {
  weeklySlots: WeeklySlot[];
  deadlines: DeadlineItem[];
  settings: AppSettings;
  accentColor: string;
  currentHourFloat: number;
  onOpenAddSlot: (dayIndex: WeekdayIndex) => void;
  onDeleteSlot: (slotId: string) => void;
  onOpenAddDeadline: () => void;
  onDeleteDeadline: (deadlineId: string) => void;
  onOpenSliceDeadline: (deadline: DeadlineItem) => void;
  onShowToast: (msg: string) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  weeklySlots,
  deadlines,
  settings,
  accentColor,
  currentHourFloat,
  onOpenAddSlot,
  onDeleteSlot,
  onOpenAddDeadline,
  onDeleteDeadline,
  onOpenSliceDeadline,
  onShowToast,
}) => {
  const lang = settings.language;
  const copy = t(lang);
  const isLight = settings.theme === 'light';
  const todayIndex = getCurrentWeekdayIndex();
  const [selectedDay, setSelectedDay] = useState<WeekdayIndex>(todayIndex);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dayEval = useMemo(
    () =>
      evaluateWeeklyDaySlots(
        weeklySlots,
        selectedDay,
        currentHourFloat,
        selectedDay === todayIndex
      ),
    [weeklySlots, selectedDay, currentHourFloat, todayIndex]
  );

  const sortedDeadlines = useMemo(
    () => deadlines.slice().sort((a, b) => a.dueTimestamp - b.dueTimestamp),
    [deadlines]
  );

  const cardClass = isLight
    ? 'bg-white border-[#E5E7EB] text-[#111827]'
    : 'bg-[#141418] border-white/[0.07] text-zinc-100';
  const mutedText = isLight ? 'text-[#4B5563]' : 'text-zinc-400';

  const handleSaveAsImage = () => {
    const ok = exportWeeklyScheduleAsPng(
      weeklySlots,
      selectedDay,
      lang,
      settings.timeFormat,
      accentColor
    );
    if (ok) {
      onShowToast(copy.schedule.savedImageToast);
    }
  };

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 overflow-y-auto flex flex-col gap-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2">
            <CalendarDays className="w-5 h-5" style={{ color: accentColor }} />
            <span>{copy.schedule.title}</span>
          </h1>
          <p className={`text-xs mt-0.5 ${mutedText}`}>{copy.schedule.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveAsImage}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isLight
                ? 'bg-white border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                : 'border-white/10 text-zinc-200 hover:bg-white/5'
            }`}
          >
            <ImageDown className="w-4 h-4" style={{ color: accentColor }} />
            <span>{copy.schedule.saveImageBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddSlot(selectedDay)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: accentColor }}
          >
            <Plus className="w-4 h-4" />
            <span>{copy.schedule.addSlotBtn}</span>
          </button>
        </div>
      </div>

      {/* Horizontal Weekday Chip Selector: Saturday - Thursday */}
      <div
        className="flex items-stretch gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:gap-2 shrink-0"
        role="tablist"
        aria-label={copy.schedule.title}
      >
        {copy.schedule.weekdays.map((dayName, idx) => {
          const dayIdx = idx as WeekdayIndex;
          const active = selectedDay === dayIdx;
          const count = weeklySlots.filter((s) => s.dayIndex === dayIdx).length;
          return (
            <button
              key={dayName}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDay(dayIdx)}
              className={`min-w-[66px] sm:min-w-0 shrink-0 min-h-[54px] rounded-2xl border px-2.5 py-2 text-center transition-colors cursor-pointer ${
                active
                  ? 'text-white border-transparent shadow-sm'
                  : isLight
                    ? 'bg-white border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                    : 'bg-[#141418] border-white/[0.07] text-zinc-300 hover:bg-white/5'
              }`}
              style={active ? { backgroundColor: accentColor } : undefined}
            >
              <div className="text-xs font-bold whitespace-nowrap">{dayName}</div>
              <div className="text-[11px] font-mono-tabular opacity-80 mt-0.5">
                {count}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start shrink-0 pb-2">
        {/* Left/Main Column: Weekly Timetable Slots + Active "الان جاري" & Next */}
        <section className={`lg:col-span-7 rounded-2xl border p-4 ${cardClass}`}>
          {/* Active & Up-Next Summary Strip */}
          {dayEval.activeSlot && (
            <div
              className={`rounded-xl border p-3.5 mb-3.5 ${
                isLight
                  ? 'bg-pink-50 border-pink-300'
                  : 'bg-pink-500/12 border-pink-500/45'
              }`}
              data-testid="active-weekly-slot"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className="text-xs font-bold"
                  style={{ color: accentColor }}
                >
                  {copy.schedule.nowPlayingTag}
                </span>
                <span className="text-xs tabular-nums font-semibold">
                  {formatDuration(dayEval.remainingMinutes, lang)}{' '}
                  {copy.schedule.remainingSuffix}
                </span>
              </div>
              <div className="text-sm font-bold">
                {lang === 'en' && dayEval.activeSlot.titleEn
                  ? dayEval.activeSlot.titleEn
                  : dayEval.activeSlot.title}
              </div>
              {dayEval.nextSlot && (
                <div className={`text-xs mt-1.5 ${mutedText}`}>
                  {copy.schedule.upNextLabel}{' '}
                  <span className="font-semibold">
                    {lang === 'en' && dayEval.nextSlot.titleEn
                      ? dayEval.nextSlot.titleEn
                      : dayEval.nextSlot.title}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono-tabular">
                    {formatHourLabel(
                      dayEval.nextSlot.startHour,
                      settings.timeFormat,
                      lang
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Vertical Timetable Blocks */}
          {dayEval.daySlots.length === 0 ? (
            <p className={`text-sm py-8 text-center ${mutedText}`}>
              {copy.schedule.emptyDay}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {dayEval.daySlots.map((slot) => {
                const isNow = dayEval.activeSlot?.id === slot.id;
                const title =
                  lang === 'en' && slot.titleEn ? slot.titleEn : slot.title;
                return (
                  <div
                    key={slot.id}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                      isNow
                        ? isLight
                          ? 'bg-pink-50/70 border-pink-400'
                          : 'bg-pink-500/10 border-pink-500/50'
                        : isLight
                          ? 'bg-[#F6F7FB] border-[#E5E7EB]'
                          : 'bg-[#0B0B0E] border-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">{title}</span>
                        {isNow && (
                          <span
                            className="text-[11px] font-bold"
                            style={{ color: accentColor }}
                          >
                            · {copy.schedule.nowPlayingTag}
                          </span>
                        )}
                      </div>

                      <div
                        className={`mt-1 flex items-center flex-wrap gap-2 text-xs ${mutedText}`}
                      >
                        <span className="font-mono-tabular whitespace-nowrap">
                          {formatHourLabel(
                            slot.startHour,
                            settings.timeFormat,
                            lang
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          {formatDuration(slot.durationMinutes, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{copy.schedule.slotKinds[slot.kind]}</span>
                        {slot.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {slot.location}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteSlot(slot.id)}
                      aria-label={`Delete ${title}`}
                      className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                        isLight
                          ? 'text-[#4B5563] hover:text-rose-600 hover:bg-rose-50'
                          : 'text-zinc-500 hover:text-rose-400 hover:bg-white/5'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Deadlines Countdown (عدّاد التسليمات والامتحانات) */}
        <section className={`lg:col-span-5 rounded-2xl border p-4 ${cardClass}`}>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: accentColor }} />
              <span>{copy.schedule.deadlinesTitle}</span>
            </h2>
            <button
              type="button"
              onClick={onOpenAddDeadline}
              className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 hover:bg-pink-500/10 cursor-pointer whitespace-nowrap"
              style={{ color: accentColor }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.schedule.addDeadlineBtn}</span>
            </button>
          </div>

          <div className="flex flex-col gap-3" data-testid="deadlines-list">
            {sortedDeadlines.map((dl) => {
              const cd = computeDeadlineCountdown(dl, nowMs);
              const title = lang === 'en' && dl.titleEn ? dl.titleEn : dl.title;
              return (
                <div
                  key={dl.id}
                  className={`rounded-xl border p-3.5 ${
                    isLight
                      ? 'bg-[#F6F7FB] border-[#E5E7EB]'
                      : 'bg-[#0B0B0E] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <span
                        className="text-[11px] font-semibold block mb-0.5"
                        style={{ color: accentColor }}
                      >
                        {copy.schedule.kinds[dl.kind]}
                      </span>
                      <div className="text-sm font-bold leading-snug">
                        {title}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteDeadline(dl.id)}
                      aria-label={`Delete ${title}`}
                      className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${
                        isLight
                          ? 'text-[#4B5563] hover:text-rose-600'
                          : 'text-zinc-500 hover:text-rose-400'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {cd.expired ? (
                    <div
                      className={`text-xs font-bold mb-2 ${
                        isLight ? 'text-rose-600' : 'text-rose-400'
                      }`}
                    >
                      {copy.schedule.expiredLabel}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 text-center my-2.5">
                      <div
                        className={`rounded-lg py-1.5 ${
                          isLight ? 'bg-white border border-[#E5E7EB]' : 'bg-[#141418]'
                        }`}
                      >
                        <div className="text-lg font-bold font-mono-tabular">
                          {cd.days}
                        </div>
                        <div className={`text-[10px] ${mutedText}`}>
                          {copy.schedule.daysUnit}
                        </div>
                      </div>
                      <div
                        className={`rounded-lg py-1.5 ${
                          isLight ? 'bg-white border border-[#E5E7EB]' : 'bg-[#141418]'
                        }`}
                      >
                        <div className="text-lg font-bold font-mono-tabular">
                          {cd.hours}
                        </div>
                        <div className={`text-[10px] ${mutedText}`}>
                          {copy.schedule.hoursUnit}
                        </div>
                      </div>
                      <div
                        className={`rounded-lg py-1.5 ${
                          isLight ? 'bg-white border border-[#E5E7EB]' : 'bg-[#141418]'
                        }`}
                      >
                        <div className="text-lg font-bold font-mono-tabular">
                          {cd.minutes}
                        </div>
                        <div className={`text-[10px] ${mutedText}`}>
                          {copy.schedule.minsUnit}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Shrinking progress bar */}
                  <div
                    className={`h-1.5 rounded-full overflow-hidden ${
                      isLight ? 'bg-[#E5E7EB]' : 'bg-white/[0.07]'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${cd.remainingPct}%`,
                        backgroundColor: accentColor,
                      }}
                    />
                  </div>

                  {/* Deadline Slicer Trigger ("فكّك المهمة") */}
                  {!cd.expired && (
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className={`text-[11px] tabular-nums ${mutedText}`}>
                        {dl.slicedBlockIds && dl.slicedBlockIds.length > 0
                          ? `${copy.schedule.slicedSessionsLabel} ${dl.slicedBlockIds.length} ${copy.schedule.sessionsUnit}`
                          : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenSliceDeadline(dl)}
                        aria-label={`${copy.schedule.sliceBtn}: ${title}`}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        style={{ backgroundColor: accentColor }}
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>{copy.schedule.sliceBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
