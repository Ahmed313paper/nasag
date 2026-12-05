import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Droplets,
  Flame,
  Lock,
  Moon,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AppSettings,
  Habit,
  MioBehavioralState,
  TimeBlock,
} from '../types/nasaq';
import {
  formatDuration,
  formatHourLabel,
  isBlockActive,
  isBlockOverdue,
} from '../utils/logic';
import type { DominoRescueResult } from '../utils/timeRescue';
import { t } from '../utils/i18n';
import { DominoRescuePanel } from './DominoRescueModal';
import { MioStageCapsule } from './mio/MioStageCapsule';

interface TodayViewProps {
  blocks: TimeBlock[];
  habits: Habit[];
  settings: AppSettings;
  accentColor: string;
  currentHourFloat: number;
  mioState: MioBehavioralState;
  celebrateTick?: number;
  onToggleMioMute?: (muted: boolean) => void;
  onMioAction: (chipId: string, targetBlockId?: string) => void;
  onToggleHabit: (habitId: string) => void;
  onOpenAddHabit: () => void;
  onOpenAddBlock: (defaultHour?: number) => void;
  onToggleBlockComplete: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onStartFocusBlock: (block: TimeBlock) => void;
  rescueActive: boolean;
  rescueDelayText: string;
  rescueResult: DominoRescueResult | null;
  onOpenRescue: () => void;
  onChangeRescueDelay: (val: string) => void;
  onCommitRescue: () => void;
  onCancelRescue: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function renderHabitIcon(icon: Habit['icon'], color: string) {
  switch (icon) {
    case 'water':
      return <Droplets className="w-4 h-4" style={{ color }} />;
    case 'book':
      return <BookOpen className="w-4 h-4" style={{ color }} />;
    case 'moon':
      return <Moon className="w-4 h-4" style={{ color }} />;
    default:
      return <Sparkles className="w-4 h-4" style={{ color }} />;
  }
}

export const TodayView: React.FC<TodayViewProps> = ({
  blocks,
  habits,
  settings,
  accentColor,
  currentHourFloat,
  mioState,
  celebrateTick = 0,
  onToggleMioMute,
  onMioAction,
  onToggleHabit,
  onOpenAddHabit,
  onOpenAddBlock,
  onToggleBlockComplete,
  onDeleteBlock,
  onStartFocusBlock,
  rescueActive,
  rescueDelayText,
  rescueResult,
  onOpenRescue,
  onChangeRescueDelay,
  onCommitRescue,
  onCancelRescue,
}) => {
  const lang = settings.language;
  const copy = t(lang);
  const isLight = settings.theme === 'light';
  const currentHourIndex = Math.floor(currentHourFloat);
  const currentMinuteFraction = currentHourFloat - currentHourIndex;

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const activeHourRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Scroll ONLY the internal timeline container so mobile Mio/Habits stay visible at top
    const timer = window.setTimeout(() => {
      const container = timelineScrollRef.current;
      const row = activeHourRowRef.current;
      if (container && row) {
        const targetTop = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
        container.scrollTo({ top: Math.max(0, targetTop), behavior: 'auto' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  // Rule 5: Ignore wide palm contacts (> 28px) while permitting stylus & clean finger taps
  const handlePalmFilter = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && (e.width > 34 || e.height > 34)) {
      e.stopPropagation();
    }
  };

  const completedCount = blocks.filter((b) => b.completed).length;
  const totalMinutes = blocks.reduce((acc, b) => acc + b.durationMinutes, 0);

  const surfaceCard = isLight
    ? 'bg-white border-[#E5E7EB] text-[#111827]'
    : 'bg-[#141418] border-white/[0.07] text-zinc-100';
  const mutedText = isLight ? 'text-[#4B5563]' : 'text-zinc-400';

  return (
    <div
      className="h-full w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-3 flex flex-col lg:grid lg:grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden"
      onPointerDownCapture={handlePalmFilter}
    >
      {/* Side Panel (Right in RTL): Mio Companion + Quick Habit Strips + Summary */}
      <div className="lg:col-span-5 flex flex-col gap-3.5 lg:overflow-y-auto lg:pe-1 shrink-0">
        {settings.mioVisible && (
          <MioStageCapsule
            state={mioState}
            lang={lang}
            theme={settings.theme}
            tone={settings.mioTone}
            accentColor={accentColor}
            mioMuted={settings.mioMuted}
            celebrateTick={celebrateTick}
            compact={Boolean(rescueActive && rescueResult)}
            onToggleMute={onToggleMioMute}
            onChipAction={onMioAction}
          />
        )}

        {/* Quick Habit Strips & Summary (hidden during active Domino Rescue so Mio + full Rescue Preview + Commit CTA fit cleanly above the fold) */}
        {!(rescueActive && rescueResult) && (
          <>
            <section
              aria-label={copy.today.habitsTitle}
              className={`rounded-2xl border p-3.5 ${surfaceCard}`}
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                  <span>{copy.today.habitsTitle}</span>
                  <span className={`text-xs font-normal tabular-nums ${mutedText}`}>
                    {habits.filter((h) => h.completedToday).length}/{habits.length}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={onOpenAddHabit}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors hover:bg-pink-500/10 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{ color: accentColor }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{copy.today.addHabit}</span>
                </button>
              </div>

              <div
                className="flex items-stretch gap-2.5 overflow-x-auto pb-1 touch-pan-x"
                data-testid="habit-strip"
              >
                {habits.map((habit) => {
                  const title = lang === 'en' && habit.titleEn ? habit.titleEn : habit.title;
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => onToggleHabit(habit.id)}
                      aria-pressed={habit.completedToday}
                      aria-label={title}
                      className={`min-w-[144px] max-w-[172px] shrink-0 rounded-xl border p-3 text-start transition-all active:scale-[0.97] cursor-pointer flex flex-col justify-between gap-2.5 ${
                        habit.completedToday
                          ? isLight
                            ? 'bg-pink-50 border-pink-300'
                            : 'bg-pink-500/12 border-pink-500/40'
                          : isLight
                            ? 'bg-[#F6F7FB] border-[#E5E7EB] hover:border-pink-300'
                            : 'bg-[#0B0B0E] border-white/[0.06] hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="w-7 h-7 rounded-lg bg-pink-500/10 flex items-center justify-center shrink-0">
                          {renderHabitIcon(habit.icon, accentColor)}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                            habit.completedToday
                              ? 'text-white border-transparent'
                              : isLight
                                ? 'border-zinc-300 text-transparent'
                                : 'border-zinc-700 text-transparent'
                          }`}
                          style={
                            habit.completedToday ? { backgroundColor: accentColor } : undefined
                          }
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                        </span>
                      </div>

                      <div>
                        <div
                          className={`text-xs font-semibold truncate mb-1 ${
                            habit.completedToday ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {title}
                        </div>
                        <div
                          className={`flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                            isLight ? 'text-amber-600' : 'text-amber-400'
                          }`}
                        >
                          <Flame
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isLight
                                ? 'fill-amber-500/20 text-amber-600'
                                : 'fill-amber-400/30 text-amber-400'
                            }`}
                          />
                          <span>
                            {habit.streak} {copy.today.dayUnit}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact Daily Summary Row */}
            <div
              className={`rounded-2xl border px-4 py-3 flex items-center justify-between text-xs ${surfaceCard}`}
            >
              <div className="flex items-center gap-2">
                <span className={mutedText}>{copy.today.completedBlocks}:</span>
                <span className="font-bold font-mono-tabular text-sm">
                  {completedCount}/{blocks.length}
                </span>
              </div>
              <span
                className={`w-px h-4 shrink-0 ${isLight ? 'bg-[#E5E7EB]' : 'bg-white/10'}`}
                aria-hidden="true"
              />
              <div className="flex items-center gap-2">
                <span className={mutedText}>{copy.today.totalHours}:</span>
                <span className="font-bold tabular-nums text-sm">
                  {formatDuration(totalMinutes, lang)}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Prominent Domino Rescue Trigger ("إنقاذ اليوم — ترحيل") or Live Inline Preview */}
        {rescueActive && rescueResult ? (
          <DominoRescuePanel
            blocks={blocks}
            delayText={rescueDelayText}
            rescueResult={rescueResult}
            lang={lang}
            timeFormat={settings.timeFormat}
            theme={settings.theme}
            accentColor={accentColor}
            onDelayChange={onChangeRescueDelay}
            onCommit={onCommitRescue}
            onCancel={onCancelRescue}
          />
        ) : (
          <button
            type="button"
            onClick={onOpenRescue}
            data-testid="domino-rescue-btn"
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98] cursor-pointer"
            style={{ backgroundColor: accentColor }}
          >
            <Wand2 className="w-4 h-4 shrink-0" />
            <span>{copy.today.rescueBtn}</span>
          </button>
        )}
      </div>

      {/* Main Panel (Left in RTL): Vertical Live 24-Hour Timeline */}
      <section
        aria-label={copy.today.timelineTitle}
        className={`lg:col-span-7 rounded-2xl border flex flex-col min-h-[440px] max-h-[540px] lg:max-h-none lg:h-full overflow-hidden ${surfaceCard}`}
      >
        <div
          className={`px-3.5 sm:px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${
            isLight ? 'border-[#E5E7EB]' : 'border-white/[0.06]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
            <h2 className="text-sm sm:text-base font-bold truncate">
              {copy.today.timelineTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const container = timelineScrollRef.current;
                const row = activeHourRowRef.current;
                if (container && row) {
                  const targetTop =
                    row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
                  container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
                }
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-mono-tabular font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLight
                  ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                  : 'border-white/10 text-zinc-300 hover:bg-white/5'
              }`}
            >
              {formatHourLabel(currentHourFloat, settings.timeFormat, lang)}
            </button>
            <button
              type="button"
              onClick={() => onOpenAddBlock(Math.min(23, Math.ceil(currentHourFloat)))}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1 shadow-sm transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              <Plus className="w-4 h-4" />
              <span>{copy.today.addBlock}</span>
            </button>
          </div>
        </div>

        <div
          ref={timelineScrollRef}
          className="flex-1 overflow-y-auto px-3 sm:px-4 py-2 touch-pan-y"
          data-testid="live-timeline"
        >
          {HOURS.map((hour) => {
            const hourBlocks = blocks
              .filter((b) => Math.floor(b.startHour) === hour)
              .sort((a, b) => a.startHour - b.startHour);
            const isCurrentHour = hour === currentHourIndex;

            return (
              <div
                key={hour}
                ref={isCurrentHour ? activeHourRowRef : undefined}
                className={`relative flex items-stretch gap-3 min-h-[52px] border-b last:border-b-0 py-1.5 ${
                  isLight ? 'border-[#E5E7EB]/60' : 'border-white/[0.04]'
                }`}
              >
                {/* Hour Column */}
                <div
                  className={`w-[68px] sm:w-20 shrink-0 pt-1 text-[11px] sm:text-xs font-mono-tabular flex flex-col items-start whitespace-nowrap ${mutedText}`}
                >
                  <span>{formatHourLabel(hour, settings.timeFormat, lang)}</span>
                </div>

                {/* Vertical Rail & Live Pulsing Pink Marker */}
                <div className="relative w-3 shrink-0 flex justify-center">
                  <div
                    className={`w-px h-full ${
                      isLight ? 'bg-[#E5E7EB]' : 'bg-white/[0.08]'
                    }`}
                  />
                  {isCurrentHour && (
                    <div
                      className="absolute inset-x-0 flex items-center pointer-events-none z-10"
                      style={{ top: `${Math.round(currentMinuteFraction * 80) + 8}%` }}
                      data-testid="live-hour-marker"
                    >
                      <span
                        className="w-3 h-3 rounded-full nasaq-live-dot shadow-md shrink-0"
                        style={{
                          backgroundColor: accentColor,
                          boxShadow: `0 0 12px ${accentColor}`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Slot Content */}
                <div className="flex-1 min-w-0 flex flex-col gap-2 py-0.5">
                  {isCurrentHour && (
                    <div
                      className="h-0.5 w-full rounded-full opacity-70 pointer-events-none"
                      style={{ backgroundColor: accentColor }}
                    />
                  )}

                  {hourBlocks.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => onOpenAddBlock(hour)}
                      aria-label={`${copy.today.addBlock} ${formatHourLabel(
                        hour,
                        settings.timeFormat,
                        lang
                      )}`}
                      className={`w-full min-h-[36px] rounded-xl border border-dashed text-start px-3 text-[11px] opacity-0 hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${
                        isLight
                          ? 'border-zinc-300 text-zinc-500 hover:bg-zinc-50'
                          : 'border-white/15 text-zinc-400 hover:bg-white/[0.03]'
                      }`}
                    >
                      + {copy.today.addBlock}
                    </button>
                  ) : (
                    hourBlocks.map((block) => {
                      const active = isBlockActive(block, currentHourFloat);
                      const overdue = isBlockOverdue(block, currentHourFloat);
                      const isFixed = block.type === 'fixed';
                      const blockTitle =
                        lang === 'en' && block.titleEn ? block.titleEn : block.title;

                      return (
                        <div
                          key={block.id}
                          data-testid={`time-block-${block.id}`}
                          className={`rounded-xl border p-3 transition-colors flex items-center justify-between gap-2.5 ${
                            block.completed
                              ? isLight
                                ? 'bg-[#F6F7FB] border-[#E5E7EB] opacity-70'
                                : 'bg-[#0B0B0E] border-white/[0.05] opacity-60'
                              : active
                                ? isLight
                                  ? 'bg-pink-50 border-pink-400/70'
                                  : 'bg-pink-500/12 border-pink-500/50'
                                : isFixed
                                  ? isLight
                                    ? 'bg-[#F6F7FB] border-[#E5E7EB]'
                                    : 'bg-[#1B1B22] border-white/[0.08]'
                                  : isLight
                                    ? 'bg-white border-[#E5E7EB]'
                                    : 'bg-[#0E0E13] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onToggleBlockComplete(block.id)}
                              aria-label={`${
                                block.completed
                                  ? copy.today.completedLabel
                                  : blockTitle
                              }`}
                              aria-pressed={block.completed}
                              className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                block.completed
                                  ? 'text-white border-transparent'
                                  : isLight
                                    ? 'border-zinc-300 hover:border-pink-500'
                                    : 'border-zinc-600 hover:border-pink-400'
                              }`}
                              style={
                                block.completed
                                  ? { backgroundColor: accentColor }
                                  : undefined
                              }
                            >
                              {block.completed && (
                                <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-sm font-semibold leading-snug ${
                                    block.completed ? 'line-through' : ''
                                  }`}
                                >
                                  {blockTitle}
                                </span>
                                {isFixed && (
                                  <Lock
                                    className={`w-3 h-3 shrink-0 ${mutedText}`}
                                    aria-label={copy.today.fixedBadge}
                                  />
                                )}
                              </div>

                              {/* Zero-pill clean inline metadata */}
                              <div
                                className={`mt-1 flex items-center flex-wrap gap-1.5 text-[11px] tabular-nums ${mutedText}`}
                              >
                                <span
                                  className="font-semibold whitespace-nowrap"
                                  style={
                                    !isFixed && !block.completed
                                      ? { color: accentColor }
                                      : undefined
                                  }
                                >
                                  {isFixed
                                    ? copy.today.fixedBadge
                                    : copy.today.flexibleBadge}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular whitespace-nowrap">
                                  {formatHourLabel(
                                    block.startHour,
                                    settings.timeFormat,
                                    lang
                                  )}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="whitespace-nowrap">
                                  {formatDuration(block.durationMinutes, lang)}
                                </span>
                                {active && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className="font-semibold"
                                      style={{ color: accentColor }}
                                    >
                                      {copy.today.activeNow}
                                    </span>
                                  </>
                                )}
                                {overdue && !active && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-semibold ${
                                        isLight ? 'text-amber-600' : 'text-amber-400'
                                      }`}
                                    >
                                      {copy.today.overdueLabel}
                                    </span>
                                  </>
                                )}
                                {block.linkedDeadlineId && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold" style={{ color: accentColor }}>
                                      {copy.today.slicedTag}
                                    </span>
                                  </>
                                )}
                                {block.sourceApp && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold" style={{ color: accentColor }}>
                                      {block.sourceApp}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {!isFixed && !block.completed && (
                              <button
                                type="button"
                                onClick={() => onStartFocusBlock(block)}
                                aria-label={`${copy.today.focusNow}: ${blockTitle}`}
                                title={copy.today.focusNow}
                                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-white transition-transform active:scale-95 cursor-pointer"
                                style={{ backgroundColor: accentColor }}
                              >
                                <Play className="w-4 h-4 fill-current" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteBlock(block.id)}
                              aria-label={`Delete ${blockTitle}`}
                              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                isLight
                                  ? 'text-[#4B5563] hover:text-rose-600 hover:bg-rose-50'
                                  : 'text-zinc-500 hover:text-rose-400 hover:bg-white/5'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
