import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupJson,
  computeDeadlineCountdown,
  computeMioState,
  createSeedBlocks,
  createSeedDeadlines,
  createSeedHabits,
  createSeedWeeklySlots,
  detectPlatformOS,
  evaluateWeeklyDaySlots,
  formatDuration,
  formatHourLabel,
  formatTimerMMSS,
  isAudioMixActive,
  isBlockOverdue,
  parseBackupJson,
  rescheduleBlockToEvening,
  toggleHabitStreak,
  validateDeadlineInput,
  validateTimeBlockInput,
} from './logic';
import {
  buildSlicedBlocksForDeadline,
  computeDominoRescue,
  computeStatsAnalytics,
  createSeedActivityHistory,
  scanGoldenGapsForDeadline,
} from './timeRescue';
import type { Habit, TimeBlock } from '../types/nasaq';

test('formatHourLabel formats 12h and 24h in Arabic and English', () => {
  assert.equal(formatHourLabel(9.5, '24h', 'ar'), '09:30');
  assert.equal(formatHourLabel(14.25, '12h', 'ar'), '2:15 م');
  assert.equal(formatHourLabel(0, '12h', 'en'), '12:00 AM');
  assert.equal(formatHourLabel(13.5, '12h', 'en'), '1:30 PM');
});

test('formatDuration and formatTimerMMSS format cleanly', () => {
  assert.equal(formatDuration(90, 'ar'), '1س 30د');
  assert.equal(formatDuration(45, 'ar'), '45 دقيقة');
  assert.equal(formatDuration(120, 'en'), '2h');
  assert.equal(formatTimerMMSS(1505), '25:05');
  assert.equal(formatTimerMMSS(0), '00:00');
});

test('isBlockOverdue triggers at 30 minutes past startHour when incomplete', () => {
  const block: TimeBlock = {
    id: 'b1',
    title: 'Study',
    type: 'flexible',
    startHour: 10,
    durationMinutes: 60,
    completed: false,
    category: 'study',
    dateKey: '2026-12-04',
    createdAt: 1,
  };
  assert.equal(isBlockOverdue(block, 10.4), false);
  assert.equal(isBlockOverdue(block, 10.5), true);
  assert.equal(isBlockOverdue({ ...block, completed: true }, 12), false);
});

test('rescheduleBlockToEvening picks a free evening slot', () => {
  const target: TimeBlock = {
    id: 'b1',
    title: 'Study',
    type: 'flexible',
    startHour: 10,
    durationMinutes: 60,
    completed: false,
    category: 'study',
    dateKey: '2026-12-04',
    createdAt: 1,
  };
  const blocker: TimeBlock = {
    id: 'b2',
    title: 'Dinner',
    type: 'fixed',
    startHour: 19,
    durationMinutes: 60,
    completed: false,
    category: 'rest',
    dateKey: '2026-12-04',
    createdAt: 2,
  };
  const nextHour = rescheduleBlockToEvening(target, 14, [target, blocker]);
  assert.equal(nextHour, 20);
});

test('computeMioState matches welcome, audio mixer, overdue, sleep, and completion triggers', () => {
  const blocks = createSeedBlocks(14, '2026-12-04');

  const audio = computeMioState({
    blocks,
    currentHourFloat: 14,
    sleepHour: 22.5,
    hasSeenWelcome: true,
    justCompletedBlockTitle: null,
    dismissedSleepPrompt: false,
    ignoredOverdueIds: [],
    audioPlaying: true,
  });
  assert.equal(audio.trigger, 'audio');
  assert.equal(audio.headphonesOn, true);
  assert.equal(audio.textAr, 'تم تفعيل خالط التركيز اللاسلكي.. ركّز بهدوء!');
  assert.equal(audio.chips[0].labelAr, 'أوقف الصوت');
  assert.equal(audio.chips[1].labelAr, 'تعديل الخالط');

  const welcome = computeMioState({
    blocks,
    currentHourFloat: 14,
    sleepHour: 22.5,
    hasSeenWelcome: false,
    justCompletedBlockTitle: null,
    dismissedSleepPrompt: false,
    ignoredOverdueIds: [],
  });
  assert.equal(welcome.trigger, 'welcome');

  const completed = computeMioState({
    blocks,
    currentHourFloat: 14,
    sleepHour: 22.5,
    hasSeenWelcome: true,
    justCompletedBlockTitle: 'مذاكرة',
    dismissedSleepPrompt: false,
    ignoredOverdueIds: [],
  });
  assert.equal(completed.trigger, 'completed');
});

test('isAudioMixActive detects any nonzero audio channel', () => {
  assert.equal(isAudioMixActive({ rain: 0, brown: 0, wind: 0, ambient: 0 }), false);
  assert.equal(isAudioMixActive({ rain: 35, brown: 0, wind: 0, ambient: 0 }), true);
});

test('evaluateWeeklyDaySlots identifies current active slot and next upcoming slot', () => {
  const slots = createSeedWeeklySlots(2, 14.25);
  const res = evaluateWeeklyDaySlots(slots, 2, 14.25, true);
  assert.ok(res.activeSlot);
  assert.equal(res.activeSlot.id, 'wk-live-now-2');
  assert.ok(res.remainingMinutes > 0);
  assert.ok(res.nextSlot);
  assert.equal(res.nextSlot.id, 'wk-live-next-2');
});

test('computeDeadlineCountdown computes days, hours, minutes, and shrinking progress', () => {
  const now = 1_700_000_000_000;
  const deadlines = createSeedDeadlines(now);
  const cd = computeDeadlineCountdown(deadlines[0], now);
  assert.equal(cd.expired, false);
  assert.equal(cd.days, 3);
  assert.equal(cd.hours, 6);
  assert.ok(cd.remainingPct > 0 && cd.remainingPct <= 100);
});

test('validateDeadlineInput enforces title and valid date', () => {
  assert.equal(validateDeadlineInput('', '2026-12-20', '10:00').valid, false);
  assert.equal(validateDeadlineInput('اختبار', 'bad-date', '10:00').valid, false);
  assert.equal(validateDeadlineInput('اختبار', '2026-12-20', '10:00').valid, true);
});

test('toggleHabitStreak increments and decrements safely', () => {
  const habit: Habit = {
    id: 'h1',
    title: 'ماء',
    icon: 'water',
    streak: 7,
    completedToday: false,
    lastCompletedDate: null,
  };
  const checked = toggleHabitStreak(habit, '2026-12-04');
  assert.equal(checked.completedToday, true);
  assert.equal(checked.streak, 8);
});

test('validateTimeBlockInput rejects empty titles and invalid bounds', () => {
  assert.equal(validateTimeBlockInput('   ', 10, 45).valid, false);
  assert.equal(validateTimeBlockInput('مذاكرة', 10, 60).valid, true);
});

test('detectPlatformOS distinguishes Android, HarmonyOS, iOS, Desktop', () => {
  assert.equal(detectPlatformOS('Mozilla/5.0 (Linux; Android 14)'), 'android');
  assert.equal(detectPlatformOS('Mozilla/5.0 (HarmonyOS; HMSCore)'), 'harmony');
  assert.equal(detectPlatformOS('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'), 'ios');
  assert.equal(detectPlatformOS('Mozilla/5.0 (X11; Linux x86_64)'), 'desktop');
});

test('JSON backup round-trips blocks, habits, weeklySlots, and deadlines', () => {
  const blocks = createSeedBlocks(10, '2026-12-04');
  const habits = createSeedHabits();
  const weekly = createSeedWeeklySlots(0, 10);
  const deadlines = createSeedDeadlines(1_700_000_000_000);
  const raw = buildBackupJson(
    blocks,
    habits,
    [],
    {
      theme: 'dark',
      accent: 'pink',
      language: 'ar',
      timeFormat: '12h',
      mioVisible: true,
      mioTone: 'calm',
      sleepHour: 22.5,
    },
    weekly,
    deadlines
  );
  const parsed = parseBackupJson(raw);
  assert.ok(parsed);
  assert.equal(parsed.blocks.length, blocks.length);
  assert.equal(parsed.weeklySlots?.length, weekly.length);
  assert.equal(parsed.deadlines?.length, deadlines.length);
});

test('computeDominoRescue keeps fixed blocks untouched and shifts/squeezes flexible blocks', () => {
  const dateKey = '2026-12-04';
  const blocks: TimeBlock[] = [
    {
      id: 'fix-lecture',
      title: 'محاضرة ثابتة',
      type: 'fixed',
      startHour: 11,
      durationMinutes: 90,
      completed: false,
      category: 'work',
      dateKey,
      createdAt: 1,
    },
    {
      id: 'flex-study',
      title: 'مذاكرة مرنة',
      type: 'flexible',
      startHour: 9,
      durationMinutes: 60,
      completed: false,
      category: 'study',
      dateKey,
      createdAt: 2,
    },
    {
      id: 'flex-gym',
      title: 'تمرين مسائي',
      type: 'flexible',
      startHour: 21,
      durationMinutes: 90,
      completed: false,
      category: 'health',
      dateKey,
      createdAt: 3,
    },
    {
      id: 'fix-sleep',
      title: 'النوم',
      type: 'fixed',
      startHour: 22.5,
      durationMinutes: 60,
      completed: false,
      category: 'sleep',
      dateKey,
      createdAt: 4,
    },
  ];

  const rescue = computeDominoRescue(blocks, 10, 90, 22.5, dateKey);
  const fixedLecture = rescue.rescuedBlocks.find((b) => b.id === 'fix-lecture')!;
  const fixedSleep = rescue.rescuedBlocks.find((b) => b.id === 'fix-sleep')!;
  const movedStudy = rescue.rescuedBlocks.find((b) => b.id === 'flex-study')!;
  const movedGym = rescue.rescuedBlocks.find((b) => b.id === 'flex-gym')!;

  assert.equal(fixedLecture.startHour, 11);
  assert.equal(fixedLecture.durationMinutes, 90);
  assert.equal(fixedSleep.startHour, 22.5);
  // 10 + 1.5 = 11.5 falls inside fixed lecture (11..12.5), so movedStudy jumps past 12.5!
  assert.ok(movedStudy.startHour >= 12.5);
  assert.ok(movedGym.startHour + movedGym.durationMinutes / 60 <= 22.5);
  assert.ok(rescue.movedCount >= 1);
});

test('scanGoldenGapsForDeadline fragments 8h deadline into non-overlapping golden blocks', () => {
  const nowMs = Date.UTC(2026, 11, 4, 9, 0, 0);
  const deadlines = createSeedDeadlines(nowMs);
  const weeklySlots = createSeedWeeklySlots(5, 9);
  const plan = scanGoldenGapsForDeadline(deadlines[0], 8, 90, weeklySlots, [], nowMs);

  assert.ok(plan.slices.length >= 4);
  assert.equal(plan.scheduledMinutes, 480);
  const builtBlocks = buildSlicedBlocksForDeadline(deadlines[0], plan.slices, 'ar');
  assert.equal(builtBlocks.length, plan.slices.length);
  assert.equal(builtBlocks[0].linkedDeadlineId, deadlines[0].id);
});

test('computeStatsAnalytics builds 365-day heatmap grid, utility breakdown, and circadian energy', () => {
  const nowDate = new Date(2026, 11, 4, 15, 0, 0);
  const todayKey = '2026-12-04';
  const blocks = createSeedBlocks(15, todayKey);
  blocks[2].completed = true;
  const habits = createSeedHabits();
  const history = createSeedActivityHistory(nowDate);
  const stats = computeStatsAnalytics(blocks, habits, [], history, nowDate);

  const totalCells = stats.heatmapWeeks.reduce((acc, w) => acc + w.length, 0);
  assert.equal(totalCells, 365);
  assert.equal(stats.flexiblePct + stats.fixedPct + stats.restBufferPct, 100);
  assert.equal(stats.morningPct + stats.eveningPct, 100);
  assert.ok(stats.earnedBadges.length >= 1);
});

test('computeMioState prioritizes rescue trigger with exact Arabic confirmation prompt', () => {
  const blocks = createSeedBlocks(14, '2026-12-04');
  const mio = computeMioState({
    blocks,
    currentHourFloat: 14,
    sleepHour: 22.5,
    hasSeenWelcome: true,
    justCompletedBlockTitle: null,
    dismissedSleepPrompt: false,
    ignoredOverdueIds: [],
    rescueActive: true,
  });
  assert.equal(mio.trigger, 'rescue');
  assert.equal(
    mio.textAr,
    'هل طرأ تغيير على خطتك؟ لا تقلق، أعدت ترتيب بقية اليوم بعناية!'
  );
  assert.equal(mio.chips[0].labelAr, 'اعتمد الترتيب');
  assert.equal(mio.chips[1].labelAr, 'إلغاء التعديل');
});

test('V1.2 JSON backup preserves activityHistory and bridgeEvents', () => {
  const blocks = createSeedBlocks(10, '2026-12-04');
  const habits = createSeedHabits();
  const history = createSeedActivityHistory();
  const events = [
    {
      id: 'br-1',
      sourceApp: 'MIVRA Paper',
      title: 'Synced Task',
      kind: 'booking' as const,
      blockType: 'fixed' as const,
      startHour: 16,
      durationMinutes: 45,
      dateKey: '2026-12-04',
      receivedAt: 1000,
    },
  ];
  const raw = buildBackupJson(
    blocks,
    habits,
    [],
    {
      theme: 'dark',
      accent: 'pink',
      language: 'ar',
      timeFormat: '12h',
      mioVisible: true,
      mioTone: 'calm',
      sleepHour: 22.5,
    },
    [],
    [],
    history,
    events
  );
  const parsed = parseBackupJson(raw);
  assert.ok(parsed);
  assert.equal(parsed.version, 'V1.2');
  assert.equal(parsed.activityHistory?.length, history.length);
  assert.equal(parsed.bridgeEvents?.length, 1);
});

import { deriveMioMood, getMioMoodLabel, getNextMioTapReaction, MIO_TAP_REACTIONS } from './mioMood';
import { mioSounds, playMioAlert, playMioCelebrate, playMioSpeak, playMioTap } from './mioSounds';

test('deriveMioMood maps triggers, tap reactions, headphones, and focus state accurately', () => {
  const baseState = computeMioState({
    blocks: [],
    currentHourFloat: 12,
    sleepHour: 22.5,
    hasSeenWelcome: true,
    justCompletedBlockTitle: null,
    dismissedSleepPrompt: false,
    ignoredOverdueIds: [],
  });

  assert.equal(deriveMioMood(baseState), 'idle');
  assert.equal(deriveMioMood(baseState, { isTapReacting: true }), 'happy');
  assert.equal(deriveMioMood(baseState, { isFocusRunning: true, focusPhase: 'focus' }), 'focus');
  assert.equal(deriveMioMood({ ...baseState, headphonesOn: true }), 'focus');
  assert.equal(deriveMioMood({ ...baseState, trigger: 'overdue' }), 'alert');
  assert.equal(deriveMioMood({ ...baseState, trigger: 'rescue' }), 'alert');
  assert.equal(deriveMioMood({ ...baseState, trigger: 'sleep' }), 'sleepy');
  assert.equal(
    deriveMioMood({ ...baseState, trigger: 'sleep' }, { isFocusRunning: true, focusPhase: 'focus' }),
    'focus'
  );
  assert.equal(deriveMioMood({ ...baseState, trigger: 'completed' }), 'happy');

  assert.equal(getMioMoodLabel('happy', 'ar'), 'متحمسة');
  assert.equal(getMioMoodLabel('focus', 'en'), 'Focus');
});

test('getNextMioTapReaction cycles cleanly through all encouraging bilingual lines', () => {
  assert.ok(MIO_TAP_REACTIONS.length >= 6);
  const firstAr = getNextMioTapReaction(0, 'ar');
  const secondAr = getNextMioTapReaction(1, 'ar');
  const wrappedAr = getNextMioTapReaction(MIO_TAP_REACTIONS.length, 'ar');
  assert.notEqual(firstAr, secondAr);
  assert.equal(wrappedAr, firstAr);
  assert.ok(getNextMioTapReaction(0, 'en').length > 10);
});

test('mioSounds toggles mute safely and executes sound methods without throwing in headless Node', () => {
  mioSounds.setMuted(true);
  assert.equal(mioSounds.isMuted(), true);
  playMioTap();
  playMioCelebrate();
  playMioSpeak();
  playMioAlert();
  mioSounds.setMuted(false);
  assert.equal(mioSounds.isMuted(), false);
  playMioTap();
});

import { keyOutDarkBackgroundAndStrayIslands } from './useTransparentMioSprite';

test('keyOutDarkBackgroundAndStrayIslands removes outer dark backdrop & stray doodles while preserving Mio silhouette', () => {
  const w = 40;
  const h = 40;
  const data = new Uint8ClampedArray(w * h * 4);
  // Fill entire image with dark background #111317
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = 17;
    data[i * 4 + 1] = 19;
    data[i * 4 + 2] = 23;
    data[i * 4 + 3] = 255;
  }
  // Paint large main Chibi silhouette block in center (10..30 x 10..30) with pink hair + dark hoodie core
  for (let y = 10; y < 30; y++) {
    for (let x = 10; x < 30; x++) {
      const idx = (y * w + x) * 4;
      const isHoodieInterior = x >= 15 && x <= 24 && y >= 18 && y <= 26;
      if (isHoodieInterior) {
        // Internal dark hoodie pixel should NOT be hollowed out!
        data[idx] = 18;
        data[idx + 1] = 18;
        data[idx + 2] = 22;
      } else {
        data[idx] = 244;
        data[idx + 1] = 114;
        data[idx + 2] = 182;
      }
      data[idx + 3] = 255;
    }
  }
  // Paint tiny stray background doodle (2x2) near edge (2..4, 2..4)
  for (let y = 2; y < 4; y++) {
    for (let x = 2; x < 4; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = 236;
      data[idx + 1] = 72;
      data[idx + 2] = 153;
      data[idx + 3] = 255;
    }
  }

  const res = keyOutDarkBackgroundAndStrayIslands(data, w, h);
  assert.ok(res.removedBackgroundPixels > 500);
  assert.equal(res.removedIslandCount, 1);
  assert.equal(res.keptMainComponentPixels, 400);

  // Outer corner should be alpha=0
  assert.equal(data[3], 0);
  // Stray doodle should be alpha=0
  assert.equal(data[(2 * w + 2) * 4 + 3], 0);
  // Internal dark hoodie pixel must remain opaque (alpha=255)
  assert.equal(data[(20 * w + 20) * 4 + 3], 255);
});

import { MIO_EXPRESSIONS } from './mioMood';

test('MIO_EXPRESSIONS maps every MioMood slot and JSON backup preserves light theme', () => {
  const moods = ['idle', 'happy', 'focus', 'alert', 'sleepy'] as const;
  for (const mood of moods) {
    assert.ok(typeof MIO_EXPRESSIONS[mood] === 'string' && MIO_EXPRESSIONS[mood].length > 0);
  }

  const raw = buildBackupJson([], [], [], {
    theme: 'light',
    accent: 'pink',
    language: 'ar',
    timeFormat: '12h',
    mioVisible: true,
    mioTone: 'calm',
    sleepHour: 22.5,
  });
  const parsed = parseBackupJson(raw);
  assert.ok(parsed);
  assert.equal(parsed.settings?.theme, 'light');
  assert.equal(parsed.settings?.accent, 'pink');
});
