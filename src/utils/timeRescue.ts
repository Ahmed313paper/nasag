import type {
  DailyActivityRecord,
  DeadlineItem,
  FocusSession,
  Habit,
  LanguageCode,
  TimeBlock,
  WeekdayIndex,
  WeeklySlot,
} from '../types/nasaq';
import { getDateKey } from './logic';

export interface RescueBlockChange {
  id: string;
  title: string;
  titleEn?: string;
  oldStartHour: number;
  oldDurationMinutes: number;
  newStartHour: number;
  newDurationMinutes: number;
  squeezedMinutes: number;
}

export interface DominoRescueResult {
  delayMinutes: number;
  rescuedBlocks: TimeBlock[];
  changes: RescueBlockChange[];
  movedCount: number;
  totalSqueezedMinutes: number;
  unplacedCount: number;
}

interface Interval {
  start: number;
  end: number;
}

function roundQuarterHour(hr: number): number {
  return Math.round(hr * 4) / 4;
}

function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = intervals
    .slice()
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Interval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end + 0.001) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function invertToFreeGaps(
  occupied: Interval[],
  windowStart: number,
  windowEnd: number
): Interval[] {
  if (windowEnd <= windowStart) return [];
  const clipped = mergeIntervals(
    occupied
      .map((o) => ({
        start: Math.max(windowStart, o.start),
        end: Math.min(windowEnd, o.end),
      }))
      .filter((o) => o.end > o.start + 0.01)
  );

  const gaps: Interval[] = [];
  let cursor = windowStart;
  for (const occ of clipped) {
    if (occ.start > cursor + 0.01) {
      gaps.push({ start: cursor, end: occ.start });
    }
    cursor = Math.max(cursor, occ.end);
  }
  if (windowEnd > cursor + 0.01) {
    gaps.push({ start: cursor, end: windowEnd });
  }
  return gaps;
}

/**
 * Algorithmic "Domino Rescue" ("إنقاذ اليوم — ترحيل"):
 * - Preserves every fixed block (sleep, lectures, prayer, appointments) untouched.
 * - Shifts & proportionally squeezes remaining incomplete flexible blocks after currentHour + delayMinutes.
 */
export function computeDominoRescue(
  blocks: TimeBlock[],
  currentHourFloat: number,
  delayMinutes: number,
  sleepHour: number,
  todayKey: string
): DominoRescueResult {
  const safeDelay = Math.max(15, Math.min(480, Math.round(delayMinutes)));
  const delayHours = safeDelay / 60;
  const effectiveFloor = roundQuarterHour(Math.max(0, currentHourFloat + delayHours));
  const ceiling = effectiveFloor < sleepHour - 0.5 ? Math.min(23.5, sleepHour) : 23.75;

  const todayBlocks = blocks.filter((b) => b.dateKey === todayKey);
  const otherDaysBlocks = blocks.filter((b) => b.dateKey !== todayKey);

  // Immutable anchors: all fixed blocks + already completed flexible blocks
  const anchors = todayBlocks.filter((b) => b.type === 'fixed' || b.completed);
  const candidates = todayBlocks
    .filter((b) => b.type === 'flexible' && !b.completed)
    .sort((a, b) => a.startHour - b.startHour);

  if (candidates.length === 0) {
    return {
      delayMinutes: safeDelay,
      rescuedBlocks: blocks,
      changes: [],
      movedCount: 0,
      totalSqueezedMinutes: 0,
      unplacedCount: 0,
    };
  }

  const occupiedIntervals: Interval[] = anchors.map((b) => ({
    start: b.startHour,
    end: b.startHour + b.durationMinutes / 60,
  }));

  const freeGaps = invertToFreeGaps(occupiedIntervals, effectiveFloor, ceiling);
  const totalFreeMinutes = freeGaps.reduce(
    (sum, g) => sum + Math.floor((g.end - g.start) * 60),
    0
  );
  const totalRequestedMinutes = candidates.reduce(
    (sum, b) => sum + b.durationMinutes,
    0
  );

  // Compute proportional squeeze factor if remaining daylight before sleep is tighter than requested tasks
  const squeezeRatio =
    totalFreeMinutes > 0 && totalRequestedMinutes > totalFreeMinutes
      ? totalFreeMinutes / totalRequestedMinutes
      : 1;

  const updatedCandidates = new Map<string, TimeBlock>();
  const changes: RescueBlockChange[] = [];
  let gapIdx = 0;
  let gapCursor = freeGaps[0]?.start ?? effectiveFloor;
  let unplacedCount = 0;

  for (const block of candidates) {
    const desiredStart = Math.max(
      effectiveFloor,
      roundQuarterHour(block.startHour + delayHours)
    );
    const scaledMinutes =
      squeezeRatio < 1
        ? Math.max(15, Math.floor((block.durationMinutes * squeezeRatio) / 5) * 5)
        : block.durationMinutes;

    // Advance gap pointer up to desiredStart if gaps exist ahead
    while (gapIdx < freeGaps.length && freeGaps[gapIdx].end <= gapCursor + 0.24) {
      gapIdx += 1;
      gapCursor = freeGaps[gapIdx]?.start ?? ceiling;
    }

    if (gapIdx < freeGaps.length && desiredStart > gapCursor) {
      // Only jump ahead to desiredStart if there is still enough total space later,
      // otherwise pack tightly from gapCursor so nothing drops unnecessarily
      const laterFree = freeGaps
        .slice(gapIdx)
        .reduce(
          (acc, g, idx) =>
            acc +
            Math.max(
              0,
              Math.floor((g.end - (idx === 0 ? Math.max(gapCursor, desiredStart) : g.start)) * 60)
            ),
          0
        );
      if (laterFree >= scaledMinutes) {
        while (gapIdx < freeGaps.length && freeGaps[gapIdx].end - 0.25 < desiredStart) {
          gapIdx += 1;
        }
        if (gapIdx < freeGaps.length) {
          gapCursor = Math.max(freeGaps[gapIdx].start, desiredStart);
        }
      }
    }

    // Find a gap with >= 15 minutes remaining
    while (gapIdx < freeGaps.length) {
      const gap = freeGaps[gapIdx];
      const start = roundQuarterHour(Math.max(gap.start, gapCursor));
      const availableMins = Math.floor((gap.end - start) * 60);
      if (availableMins >= 15) {
        const assignedMins = Math.min(scaledMinutes, availableMins);
        const snappedMins = Math.max(15, Math.floor(assignedMins / 5) * 5);
        const nextBlock: TimeBlock = {
          ...block,
          startHour: start,
          durationMinutes: snappedMins,
        };
        updatedCandidates.set(block.id, nextBlock);
        const squeezed = Math.max(0, block.durationMinutes - snappedMins);
        if (
          Math.abs(start - block.startHour) > 0.01 ||
          snappedMins !== block.durationMinutes
        ) {
          changes.push({
            id: block.id,
            title: block.title,
            titleEn: block.titleEn,
            oldStartHour: block.startHour,
            oldDurationMinutes: block.durationMinutes,
            newStartHour: start,
            newDurationMinutes: snappedMins,
            squeezedMinutes: squeezed,
          });
        }
        gapCursor = roundQuarterHour(start + snappedMins / 60);
        break;
      }
      gapIdx += 1;
      gapCursor = freeGaps[gapIdx]?.start ?? ceiling;
    }

    if (!updatedCandidates.has(block.id)) {
      unplacedCount += 1;
      updatedCandidates.set(block.id, block);
    }
  }

  const nextToday = todayBlocks.map((b) => updatedCandidates.get(b.id) || b);
  const totalSqueezedMinutes = changes.reduce((sum, c) => sum + c.squeezedMinutes, 0);

  return {
    delayMinutes: safeDelay,
    rescuedBlocks: [...otherDaysBlocks, ...nextToday],
    changes,
    movedCount: changes.length,
    totalSqueezedMinutes,
    unplacedCount,
  };
}

export interface GoldenGapSlice {
  id: string;
  dateKey: string;
  weekdayIndex: WeekdayIndex | null;
  dayLabelAr: string;
  dayLabelEn: string;
  startHour: number;
  durationMinutes: number;
}

export interface DeadlineSlicePlan {
  slices: GoldenGapSlice[];
  requestedMinutes: number;
  scheduledMinutes: number;
  unscheduledMinutes: number;
}

const AR_DAY_NAMES = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];
const EN_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function jsDayToWeekdayIndex(jsDay: number): WeekdayIndex | null {
  if (jsDay === 6) return 0; // Sat
  if (jsDay >= 0 && jsDay <= 4) return (jsDay + 1) as WeekdayIndex; // Sun=1..Thu=5
  return null; // Fri
}

/**
 * Algorithmic "Deadline Slicer" ("مُفكّك الالتزامات"):
 * Scans the weekly timetable & existing day blocks to detect non-congested
 * golden gaps ("فراغات ذهبية") before the deadline and splits the work into 60m or 90m blocks.
 */
export function scanGoldenGapsForDeadline(
  deadline: DeadlineItem,
  totalHoursNeeded: number,
  chunkMinutes: 60 | 90,
  weeklySlots: WeeklySlot[],
  existingBlocks: TimeBlock[],
  nowMs: number = Date.now()
): DeadlineSlicePlan {
  const requestedMinutes = Math.max(60, Math.round(totalHoursNeeded * 60));
  const chunkHours = chunkMinutes / 60;
  const nowDate = new Date(nowMs);
  const msPerDay = 24 * 3600 * 1000;
  const rawDays = Math.max(1, Math.ceil((deadline.dueTimestamp - nowMs) / msPerDay));
  const maxDays = Math.min(14, rawDays);

  interface DayGapBucket {
    dateKey: string;
    weekdayIndex: WeekdayIndex | null;
    dayLabelAr: string;
    dayLabelEn: string;
    gaps: Interval[];
    assignedCount: number;
  }

  const buckets: DayGapBucket[] = [];

  for (let offset = 0; offset < maxDays; offset++) {
    const d = new Date(nowMs + offset * msPerDay);
    const dateKey = getDateKey(d);
    const jsDay = d.getDay();
    const weekdayIndex = jsDayToWeekdayIndex(jsDay);

    const startBound =
      offset === 0
        ? Math.max(8, roundQuarterHour(nowDate.getHours() + nowDate.getMinutes() / 60 + 0.5))
        : 8.5;
    const endBound = 22;
    if (startBound >= endBound - chunkHours) continue;

    const occupied: Interval[] = [];
    if (weekdayIndex !== null) {
      for (const slot of weeklySlots) {
        if (slot.dayIndex === weekdayIndex) {
          occupied.push({
            start: Math.max(8, slot.startHour - 0.25),
            end: Math.min(22.5, slot.startHour + slot.durationMinutes / 60 + 0.25),
          });
        }
      }
    }
    for (const blk of existingBlocks) {
      if (blk.dateKey === dateKey) {
        occupied.push({
          start: Math.max(8, blk.startHour - 0.25),
          end: Math.min(23, blk.startHour + blk.durationMinutes / 60 + 0.25),
        });
      }
    }

    const freeGaps = invertToFreeGaps(occupied, startBound, endBound).filter(
      (g) => g.end - g.start >= chunkHours - 0.01
    );

    if (freeGaps.length > 0) {
      buckets.push({
        dateKey,
        weekdayIndex,
        dayLabelAr: offset === 0 ? 'اليوم' : AR_DAY_NAMES[jsDay],
        dayLabelEn: offset === 0 ? 'Today' : EN_DAY_NAMES[jsDay],
        gaps: freeGaps,
        assignedCount: 0,
      });
    }
  }

  const slices: GoldenGapSlice[] = [];
  let remaining = requestedMinutes;
  let passLimit = 2;

  // Multi-pass balanced distribution across days (up to 2 chunks/day first, then overflow if needed)
  while (remaining > 0 && passLimit <= 6) {
    let addedInPass = false;
    for (const bucket of buckets) {
      if (remaining <= 0) break;
      if (bucket.assignedCount >= passLimit) continue;

      // Prefer the widest gap on this day ("فراغ ذهبي غير مزدحم")
      bucket.gaps.sort((a, b) => b.end - b.start - (a.end - a.start));
      const bestGap = bucket.gaps[0];
      if (!bestGap || bestGap.end - bestGap.start < 0.75) continue;

      const availMins = Math.floor(((bestGap.end - bestGap.start) * 60) / 15) * 15;
      const targetChunk = remaining < 30 ? 30 : Math.ceil(remaining / 15) * 15;
      const dur = Math.min(chunkMinutes, targetChunk, availMins);
      if (dur < 30) continue;

      const sliceStart = roundQuarterHour(bestGap.start);
      slices.push({
        id: `slice-${deadline.id}-${bucket.dateKey}-${slices.length + 1}`,
        dateKey: bucket.dateKey,
        weekdayIndex: bucket.weekdayIndex,
        dayLabelAr: bucket.dayLabelAr,
        dayLabelEn: bucket.dayLabelEn,
        startHour: sliceStart,
        durationMinutes: dur,
      });

      bestGap.start = roundQuarterHour(sliceStart + dur / 60 + 0.25);
      bucket.gaps = bucket.gaps.filter((g) => g.end - g.start >= 0.75);
      bucket.assignedCount += 1;
      remaining = Math.max(0, remaining - dur);
      addedInPass = true;
    }

    if (!addedInPass) {
      passLimit += 2;
      if (buckets.every((b) => b.gaps.length === 0)) break;
    }
  }

  slices.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startHour - b.startHour);
  const scheduledMinutes = slices.reduce((sum, s) => sum + s.durationMinutes, 0);

  return {
    slices,
    requestedMinutes,
    scheduledMinutes,
    unscheduledMinutes: Math.max(0, requestedMinutes - scheduledMinutes),
  };
}

export function buildSlicedBlocksForDeadline(
  deadline: DeadlineItem,
  slices: GoldenGapSlice[],
  lang: LanguageCode
): TimeBlock[] {
  const baseTitle = lang === 'en' && deadline.titleEn ? deadline.titleEn : deadline.title;
  return slices.map((slice, idx) => ({
    id: `blk-slice-${deadline.id}-${Date.now()}-${idx}`,
    title:
      lang === 'ar'
        ? `${baseTitle} (جزء ${idx + 1}/${slices.length})`
        : `${baseTitle} (Part ${idx + 1}/${slices.length})`,
    titleEn: `${deadline.titleEn || deadline.title} (Part ${idx + 1}/${slices.length})`,
    type: 'flexible',
    startHour: slice.startHour,
    durationMinutes: slice.durationMinutes,
    completed: false,
    category: 'study',
    dateKey: slice.dateKey,
    createdAt: Date.now() + idx,
    linkedDeadlineId: deadline.id,
  }));
}

/**
 * Generates deterministic 365-day baseline activity history stored in nasaq_db
 * so the 365-day Pink Heatmap has realistic longitudinal continuity on first open
 * while dynamically updating with live today blocks/habits/focus sessions.
 */
export function createSeedActivityHistory(
  nowDate: Date = new Date()
): DailyActivityRecord[] {
  const records: DailyActivityRecord[] = [];
  const todayMidnight = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const dayMs = 24 * 3600 * 1000;

  for (let offset = 364; offset >= 1; offset--) {
    const d = new Date(todayMidnight - offset * dayMs);
    const key = getDateKey(d);
    const seed = (d.getFullYear() * 31 + (d.getMonth() + 1) * 17 + d.getDate() * 13 + offset) % 19;
    const isRestDay = seed % 4 === 0;
    const focusMinutes = isRestDay ? 0 : 25 + (seed % 7) * 28;
    const completedBlocks = isRestDay ? 0 : 1 + (seed % 4);
    const habitsCompleted = isRestDay ? 0 : 1 + (seed % 4);
    const morningShare = seed % 2 === 0 ? 0.62 : 0.35;
    const morningMinutes = Math.round(focusMinutes * morningShare);
    const eveningMinutes = Math.max(0, focusMinutes - morningMinutes);

    records.push({
      dateKey: key,
      focusMinutes,
      completedBlocks,
      habitsCompleted,
      morningMinutes,
      eveningMinutes,
    });
  }

  return records;
}

export interface HeatmapCell {
  dateKey: string;
  focusMinutes: number;
  completedBlocks: number;
  habitsCompleted: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface StatsAnalyticsResult {
  heatmapWeeks: HeatmapCell[][]; // 53 columns x 7 rows
  activeDaysCount: number;
  totalFocusHours365: number;
  flexibleMinutes: number;
  fixedMinutes: number;
  restBufferMinutes: number;
  flexiblePct: number;
  fixedPct: number;
  restBufferPct: number;
  morningMinutes: number;
  eveningMinutes: number;
  morningPct: number;
  eveningPct: number;
  circadianType: 'morning' | 'evening' | 'balanced';
  earnedBadges: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
  }>;
}

export function computeStatsAnalytics(
  blocks: TimeBlock[],
  habits: Habit[],
  sessions: FocusSession[],
  activityHistory: DailyActivityRecord[],
  nowDate: Date = new Date()
): StatsAnalyticsResult {
  const todayKey = getDateKey(nowDate);
  const recordMap = new Map<string, DailyActivityRecord>();
  for (const r of activityHistory) {
    recordMap.set(r.dateKey, r);
  }

  // Merge live today metrics dynamically so every completion updates the heatmap & energy chart instantly
  const todayBlocks = blocks.filter((b) => b.dateKey === todayKey);
  const liveFocusMinsFromSessions = sessions
    .filter((s) => getDateKey(new Date(s.completedAt)) === todayKey)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const liveCompletedBlocks = todayBlocks.filter((b) => b.completed).length;
  const liveCompletedBlockMins = todayBlocks
    .filter((b) => b.completed)
    .reduce((acc, b) => acc + b.durationMinutes, 0);
  const liveHabitsCompleted = habits.filter((h) => h.completedToday).length;

  let liveMorning = 0;
  let liveEvening = 0;
  for (const b of todayBlocks) {
    if (!b.completed) continue;
    if (b.startHour < 14) liveMorning += b.durationMinutes;
    else liveEvening += b.durationMinutes;
  }
  for (const s of sessions) {
    if (getDateKey(new Date(s.completedAt)) !== todayKey) continue;
    const hr = new Date(s.completedAt).getHours();
    if (hr < 14) liveMorning += s.durationMinutes;
    else liveEvening += s.durationMinutes;
  }

  const todayFocusTotal = Math.max(liveFocusMinsFromSessions, liveCompletedBlockMins);
  recordMap.set(todayKey, {
    dateKey: todayKey,
    focusMinutes: todayFocusTotal,
    completedBlocks: liveCompletedBlocks,
    habitsCompleted: liveHabitsCompleted,
    morningMinutes: liveMorning,
    eveningMinutes: liveEvening,
  });

  // Build 365-day calendar arranged as 53 columns (weeks) x 7 rows (days)
  const todayMidnight = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const dayMs = 24 * 3600 * 1000;
  const cells: HeatmapCell[] = [];
  let activeDaysCount = 0;
  let totalFocusMins365 = 0;
  let totalMorningMins = 0;
  let totalEveningMins = 0;

  for (let offset = 364; offset >= 0; offset--) {
    const d = new Date(todayMidnight - offset * dayMs);
    const key = getDateKey(d);
    const rec = recordMap.get(key) || {
      dateKey: key,
      focusMinutes: 0,
      completedBlocks: 0,
      habitsCompleted: 0,
      morningMinutes: 0,
      eveningMinutes: 0,
    };

    const score = rec.focusMinutes + rec.completedBlocks * 20 + rec.habitsCompleted * 10;
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (score >= 180) intensity = 4;
    else if (score >= 115) intensity = 3;
    else if (score >= 55) intensity = 2;
    else if (score > 0) intensity = 1;

    if (intensity > 0) activeDaysCount += 1;
    totalFocusMins365 += rec.focusMinutes;
    totalMorningMins += rec.morningMinutes;
    totalEveningMins += rec.eveningMinutes;

    cells.push({
      dateKey: key,
      focusMinutes: rec.focusMinutes,
      completedBlocks: rec.completedBlocks,
      habitsCompleted: rec.habitsCompleted,
      intensity,
    });
  }

  // Group into columns of 7 days (oldest -> newest)
  const heatmapWeeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    heatmapWeeks.push(cells.slice(i, i + 7));
  }

  // Time Utility Breakdown across today's blocks + buffer in a 16h waking window (960m)
  const flexibleMinutes = todayBlocks
    .filter((b) => b.type === 'flexible' && b.category !== 'rest' && b.category !== 'sleep')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  const fixedMinutes = todayBlocks
    .filter((b) => b.type === 'fixed' && b.category !== 'sleep' && b.category !== 'rest')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  const explicitRestMinutes = todayBlocks
    .filter((b) => b.category === 'rest' || b.category === 'sleep')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  const scheduledWork = flexibleMinutes + fixedMinutes;
  const restBufferMinutes = Math.max(explicitRestMinutes, Math.max(60, 960 - scheduledWork));
  const totalUtility = Math.max(1, flexibleMinutes + fixedMinutes + restBufferMinutes);

  const flexiblePct = Math.round((flexibleMinutes / totalUtility) * 100);
  const fixedPct = Math.round((fixedMinutes / totalUtility) * 100);
  const restBufferPct = Math.max(0, 100 - flexiblePct - fixedPct);

  // Circadian Energy Tracker
  const totalEnergyMins = Math.max(1, totalMorningMins + totalEveningMins);
  const morningPct = Math.round((totalMorningMins / totalEnergyMins) * 100);
  const eveningPct = 100 - morningPct;
  const circadianType: 'morning' | 'evening' | 'balanced' =
    morningPct >= 58 ? 'morning' : eveningPct >= 58 ? 'evening' : 'balanced';

  const topStreak = habits.reduce((m, h) => Math.max(m, h.streak), 0);
  const earnedBadges: StatsAnalyticsResult['earnedBadges'] = [];

  if (circadianType === 'morning') {
    earnedBadges.push({
      id: 'badge-dawn',
      titleAr: 'طائر الفجر',
      titleEn: 'Dawn Sprinter',
      descAr: 'تركيزك الصباحي يتفوق على المساء',
      descEn: 'Peak focus happens before 2:00 PM',
    });
  } else if (circadianType === 'evening') {
    earnedBadges.push({
      id: 'badge-night',
      titleAr: 'حارس الليل',
      titleEn: 'Night Architect',
      descAr: 'ذروة إنتاجيتك في الساعات المسائية',
      descEn: 'Deepest focus blocks run in the evening',
    });
  } else {
    earnedBadges.push({
      id: 'badge-balanced',
      titleAr: 'متوازن الإيقاع',
      titleEn: 'Balanced Rhythm',
      descAr: 'توزيع متناغم بين الصباح والمساء',
      descEn: 'Consistent energy across day and evening',
    });
  }

  if (topStreak >= 7) {
    earnedBadges.push({
      id: 'badge-streak',
      titleAr: 'صانع السلاسل',
      titleEn: 'Streak Builder',
      descAr: `حافظت على عادة لمدة ${topStreak} يوماً`,
      descEn: `Maintained a ${topStreak}-day habit streak`,
    });
  }

  if (sessions.length >= 1 || liveCompletedBlocks >= 2) {
    earnedBadges.push({
      id: 'badge-architect',
      titleAr: 'مهندس الوقت',
      titleEn: 'Time Architect',
      descAr: 'إنجاز مهام وكتل تركيز موثقة محلياً',
      descEn: 'Completed structured blocks & sessions locally',
    });
  }

  return {
    heatmapWeeks,
    activeDaysCount,
    totalFocusHours365: Math.round((totalFocusMins365 / 60) * 10) / 10,
    flexibleMinutes,
    fixedMinutes,
    restBufferMinutes,
    flexiblePct,
    fixedPct,
    restBufferPct,
    morningMinutes: totalMorningMins,
    eveningMinutes: totalEveningMins,
    morningPct,
    eveningPct,
    circadianType,
    earnedBadges,
  };
}
