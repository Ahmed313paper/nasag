import type {
  AccentTheme,
  AppSettings,
  AudioMixLevels,
  DailyActivityRecord,
  DeadlineItem,
  DeadlineKind,
  DetectedOS,
  FocusSession,
  Habit,
  LanguageCode,
  MioBehavioralState,
  MivraSyncEvent,
  NasaqBackupPayload,
  TimeBlock,
  TimeFormat,
  WeekdayIndex,
  WeeklySlot,
} from '../types/nasaq';

export const APP_VERSION = 'V1.2';
export const APP_SEMVER = '1.2.0';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accent: 'pink',
  language: 'ar',
  timeFormat: '12h',
  mioVisible: true,
  mioTone: 'calm',
  sleepHour: 22.5,
};

export const DEFAULT_AUDIO_MIX: AudioMixLevels = {
  rain: 0,
  brown: 0,
  wind: 0,
  ambient: 0,
};

export const ACCENT_PALETTES: Record<
  AccentTheme,
  { primary: string; soft: string; rgb: string; labelAr: string; labelEn: string }
> = {
  pink: {
    primary: '#EC4899',
    soft: '#F472B6',
    rgb: '236, 72, 153',
    labelAr: 'وردي حيوي',
    labelEn: 'Vital Pink',
  },
  rose: {
    primary: '#F43F5E',
    soft: '#FB7185',
    rgb: '244, 63, 94',
    labelAr: 'ياقوتي',
    labelEn: 'Crimson Rose',
  },
  fuchsia: {
    primary: '#D946EF',
    soft: '#E879F9',
    rgb: '217, 70, 239',
    labelAr: 'أرجواني نيون',
    labelEn: 'Electric Fuchsia',
  },
};

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentHourFloat(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60;
}

/**
 * Maps JS Date.getDay() (0=Sun..6=Sat) to Sat..Thu (0..5),
 * falling back to 0 (Saturday) on Friday so Saturday-Thursday timetable always focuses cleanly.
 */
export function getCurrentWeekdayIndex(date: Date = new Date()): WeekdayIndex {
  const jsDay = date.getDay(); // 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  if (jsDay === 6) return 0; // Sat
  if (jsDay >= 0 && jsDay <= 4) return (jsDay + 1) as WeekdayIndex; // Sun=1..Thu=5
  return 0; // Fri -> preview Sat
}

export function formatHourLabel(
  hourFloat: number,
  timeFormat: TimeFormat,
  lang: LanguageCode
): string {
  const clamped = ((hourFloat % 24) + 24) % 24;
  let hours = Math.floor(clamped);
  let minutes = Math.round((clamped - hours) * 60);
  if (minutes === 60) {
    minutes = 0;
    hours = (hours + 1) % 24;
  }
  const mm = String(minutes).padStart(2, '0');

  if (timeFormat === '24h') {
    return `${String(hours).padStart(2, '0')}:${mm}`;
  }

  const isPM = hours >= 12;
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = lang === 'ar' ? (isPM ? 'م' : 'ص') : isPM ? 'PM' : 'AM';
  return `${h12}:${mm} ${suffix}`;
}

export function formatDuration(minutes: number, lang: LanguageCode): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (lang === 'ar') {
    if (h > 0 && m > 0) return `${h}س ${m}د`;
    if (h > 0) return `${h} ساعة`;
    return `${m} دقيقة`;
  }
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function formatTimerMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function isAudioMixActive(mix: AudioMixLevels): boolean {
  return mix.rain > 0 || mix.brown > 0 || mix.wind > 0 || mix.ambient > 0;
}

export function isBlockOverdue(block: TimeBlock, currentHourFloat: number): boolean {
  if (block.completed) return false;
  return currentHourFloat - block.startHour >= 0.5;
}

export function isBlockActive(block: TimeBlock, currentHourFloat: number): boolean {
  if (block.completed) return false;
  const endHour = block.startHour + block.durationMinutes / 60;
  return currentHourFloat >= block.startHour && currentHourFloat < endHour;
}

export function rescheduleBlockToEvening(
  block: TimeBlock,
  currentHourFloat: number,
  allBlocks: TimeBlock[]
): number {
  const minCandidate = Math.max(19, Math.ceil(currentHourFloat + 0.5));
  const durationHours = block.durationMinutes / 60;
  const occupied = allBlocks
    .filter((b) => b.id !== block.id && b.dateKey === block.dateKey)
    .map((b) => ({
      start: b.startHour,
      end: b.startHour + b.durationMinutes / 60,
    }));

  for (let candidate = minCandidate; candidate <= 22.5; candidate += 0.5) {
    const candidateEnd = candidate + durationHours;
    if (candidateEnd > 23.75) break;
    const conflicts = occupied.some(
      (slot) => candidate < slot.end && candidateEnd > slot.start
    );
    if (!conflicts) {
      return candidate;
    }
  }

  return Math.min(22.5, Math.max(20, Math.ceil(currentHourFloat)));
}

export function toggleHabitStreak(habit: Habit, todayKey: string): Habit {
  if (habit.completedToday) {
    return {
      ...habit,
      completedToday: false,
      streak: Math.max(0, habit.streak - 1),
      lastCompletedDate: null,
    };
  }
  return {
    ...habit,
    completedToday: true,
    streak: habit.streak + 1,
    lastCompletedDate: todayKey,
  };
}

export interface MioEvaluationInput {
  blocks: TimeBlock[];
  currentHourFloat: number;
  sleepHour: number;
  hasSeenWelcome: boolean;
  justCompletedBlockTitle: string | null;
  dismissedSleepPrompt: boolean;
  ignoredOverdueIds: string[];
  audioPlaying?: boolean;
  rescueActive?: boolean;
}

export function computeMioState(input: MioEvaluationInput): MioBehavioralState {
  // Priority 1: Domino Rescue preview confirmation
  if (input.rescueActive) {
    return {
      trigger: 'rescue',
      textAr: 'هل طرأ تغيير على خطتك؟ لا تقلق، أعدت ترتيب بقية اليوم بعناية!',
      textEn: 'Schedule shifted? No worries, I carefully reorganized the rest of your day!',
      headphonesOn: Boolean(input.audioPlaying),
      chips: [
        { id: 'confirm_rescue', labelAr: 'اعتمد الترتيب', labelEn: 'Approve Order', variant: 'primary' },
        { id: 'cancel_rescue', labelAr: 'إلغاء التعديل', labelEn: 'Cancel Change', variant: 'secondary' },
      ],
    };
  }

  // Priority 2: Task completion celebration
  if (input.justCompletedBlockTitle) {
    return {
      trigger: 'completed',
      textAr: 'رائع! أنجزت كتلة العمل بنجاح.',
      textEn: 'Great job! You completed the focus block.',
      headphonesOn: Boolean(input.audioPlaying),
      chips: [
        { id: 'next_block', labelAr: 'التالي', labelEn: 'Next', variant: 'primary' },
        { id: 'reward_break', labelAr: 'مكافأة راحة', labelEn: 'Take Break', variant: 'secondary' },
      ],
    };
  }

  // Priority 2: Synthetic Ambient Audio Mixer active
  if (input.audioPlaying) {
    return {
      trigger: 'audio',
      textAr: 'تم تفعيل خالط التركيز اللاسلكي.. ركّز بهدوء!',
      textEn: 'Wireless focus mixer enabled.. stay deeply focused!',
      headphonesOn: true,
      chips: [
        { id: 'stop_audio', labelAr: 'أوقف الصوت', labelEn: 'Stop Audio', variant: 'primary' },
        { id: 'tune_mixer', labelAr: 'تعديل الخالط', labelEn: 'Tune Mixer', variant: 'secondary' },
      ],
    };
  }

  // Priority 3: Overdue flexible task (>= 30 minutes past start)
  const overdueBlock = input.blocks.find(
    (b) =>
      b.type === 'flexible' &&
      !input.ignoredOverdueIds.includes(b.id) &&
      isBlockOverdue(b, input.currentHourFloat)
  );
  if (overdueBlock && input.hasSeenWelcome) {
    return {
      trigger: 'overdue',
      textAr: 'مضت 30 دقيقة عن موعد خطتك.. هل نرحّلها للمساء؟',
      textEn: '30 minutes past schedule.. move this block to evening?',
      targetBlockId: overdueBlock.id,
      chips: [
        { id: 'reschedule_evening', labelAr: 'نعم، رحّلها', labelEn: 'Yes, Move', variant: 'primary' },
        { id: 'do_now', labelAr: 'سأنجزها الآن', labelEn: 'Do It Now', variant: 'secondary' },
      ],
    };
  }

  // Priority 4: Late night sleep wind-down
  if (!input.dismissedSleepPrompt && input.currentHourFloat >= input.sleepHour) {
    return {
      trigger: 'sleep',
      textAr: 'ساعة نومك تقترب.. نغلق المهام ونبدأ السكون؟',
      textEn: 'Bedtime is near.. close tasks and start wind-down?',
      chips: [
        { id: 'start_wind_down', labelAr: 'ابدأ السكون', labelEn: 'Wind Down', variant: 'primary' },
        { id: 'need_time', labelAr: 'أحتاج وقتاً', labelEn: 'Need Time', variant: 'secondary' },
      ],
    };
  }

  // Priority 5: First open welcome
  if (!input.hasSeenWelcome) {
    return {
      trigger: 'welcome',
      textAr: 'أهلاً بك في نَسَق! جاهز لتنظيم وقتك اليوم؟',
      textEn: 'Welcome to Nasaq! Ready to organize your day?',
      chips: [
        { id: 'start_day', labelAr: 'نعم، لنبدأ', labelEn: "Yes, Let's Go", variant: 'primary' },
        { id: 'explore_app', labelAr: 'استكشاف', labelEn: 'Explore', variant: 'secondary' },
      ],
    };
  }

  if (overdueBlock) {
    return {
      trigger: 'overdue',
      textAr: 'مضت 30 دقيقة عن موعد خطتك.. هل نرحّلها للمساء؟',
      textEn: '30 minutes past schedule.. move this block to evening?',
      targetBlockId: overdueBlock.id,
      chips: [
        { id: 'reschedule_evening', labelAr: 'نعم، رحّلها', labelEn: 'Yes, Move', variant: 'primary' },
        { id: 'do_now', labelAr: 'سأنجزها الآن', labelEn: 'Do It Now', variant: 'secondary' },
      ],
    };
  }

  return {
    trigger: 'steady',
    textAr: 'إيقاعك اليوم متزن. اختر كتلة مرنة للبدء أو راجع جدولك.',
    textEn: 'Your rhythm is balanced. Pick a flexible block to focus.',
    chips: [
      { id: 'quick_focus', labelAr: 'جلسة تركيز', labelEn: 'Focus Now', variant: 'primary' },
      { id: 'add_block', labelAr: 'كتلة جديدة', labelEn: 'New Block', variant: 'secondary' },
    ],
  };
}

/**
 * Finds the active ("الآن جاري") slot, remaining minutes, and next upcoming slot for a day.
 */
export function evaluateWeeklyDaySlots(
  slots: WeeklySlot[],
  dayIndex: WeekdayIndex,
  currentHourFloat: number,
  isTodaySelected: boolean
): {
  daySlots: WeeklySlot[];
  activeSlot: WeeklySlot | null;
  remainingMinutes: number;
  nextSlot: WeeklySlot | null;
} {
  const daySlots = slots
    .filter((s) => s.dayIndex === dayIndex)
    .sort((a, b) => a.startHour - b.startHour);

  if (!isTodaySelected) {
    return {
      daySlots,
      activeSlot: null,
      remainingMinutes: 0,
      nextSlot: daySlots[0] || null,
    };
  }

  let activeSlot: WeeklySlot | null = null;
  let remainingMinutes = 0;
  let nextSlot: WeeklySlot | null = null;

  for (const slot of daySlots) {
    const endHour = slot.startHour + slot.durationMinutes / 60;
    if (currentHourFloat >= slot.startHour && currentHourFloat < endHour) {
      activeSlot = slot;
      remainingMinutes = Math.max(1, Math.round((endHour - currentHourFloat) * 60));
    } else if (slot.startHour > currentHourFloat && !nextSlot) {
      nextSlot = slot;
    }
  }

  return { daySlots, activeSlot, remainingMinutes, nextSlot };
}

/**
 * Computes days, hours, minutes remaining and a shrinking progress percentage (100% -> 0%).
 */
export function computeDeadlineCountdown(
  deadline: DeadlineItem,
  nowMs: number
): {
  days: number;
  hours: number;
  minutes: number;
  expired: boolean;
  remainingPct: number;
} {
  const diff = deadline.dueTimestamp - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, expired: true, remainingPct: 0 };
  }

  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const span = Math.max(60 * 60 * 1000, deadline.dueTimestamp - deadline.createdAt);
  const remainingPct = Math.min(100, Math.max(4, Math.round((diff / span) * 100)));

  return { days, hours, minutes, expired: false, remainingPct };
}

export function validateDeadlineInput(
  title: string,
  dateStr: string,
  timeStr: string
): { valid: boolean; timestamp?: number; errorAr?: string; errorEn?: string } {
  if (!title.trim()) {
    return {
      valid: false,
      errorAr: 'يرجى كتابة اسم التسليم أو الاختبار',
      errorEn: 'Please enter a deadline title',
    };
  }
  const iso = `${dateStr.trim()}T${timeStr.trim() || '09:00'}:00`;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) {
    return {
      valid: false,
      errorAr: 'صيغة التاريخ أو الوقت غير صالحة (YYYY-MM-DD)',
      errorEn: 'Invalid date or time format (YYYY-MM-DD)',
    };
  }
  return { valid: true, timestamp: ts };
}

export function detectPlatformOS(userAgent: string): DetectedOS {
  const ua = userAgent.toLowerCase();
  if (/harmonyos|hms/.test(ua)) return 'harmony';
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  return 'desktop';
}

export function validateTimeBlockInput(
  title: string,
  startHour: number,
  durationMinutes: number
): { valid: boolean; errorAr?: string; errorEn?: string } {
  const trimmed = title.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorAr: 'يرجى كتابة عنوان الكتلة الزمنية',
      errorEn: 'Please enter a block title',
    };
  }
  if (!Number.isFinite(startHour) || startHour < 0 || startHour >= 24) {
    return {
      valid: false,
      errorAr: 'وقت البداية يجب أن يكون بين 00:00 و 23:45',
      errorEn: 'Start hour must be between 00:00 and 23:45',
    };
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) {
    return {
      valid: false,
      errorAr: 'المدة يجب أن تكون بين 15 و 480 دقيقة',
      errorEn: 'Duration must be between 15 and 480 minutes',
    };
  }
  return { valid: true };
}

export function buildBackupJson(
  blocks: TimeBlock[],
  habits: Habit[],
  sessions: FocusSession[],
  settings: AppSettings,
  weeklySlots: WeeklySlot[] = [],
  deadlines: DeadlineItem[] = [],
  activityHistory: DailyActivityRecord[] = [],
  bridgeEvents: MivraSyncEvent[] = []
): string {
  const payload: NasaqBackupPayload = {
    app: 'nasaq',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    blocks,
    habits,
    sessions,
    weeklySlots,
    deadlines,
    activityHistory,
    bridgeEvents,
    settings,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(raw: string): NasaqBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<NasaqBackupPayload>;
    if (
      !parsed ||
      parsed.app !== 'nasaq' ||
      !Array.isArray(parsed.blocks) ||
      !Array.isArray(parsed.habits)
    ) {
      return null;
    }
    return {
      app: 'nasaq',
      version: parsed.version || APP_VERSION,
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      blocks: parsed.blocks,
      habits: parsed.habits,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      weeklySlots: Array.isArray(parsed.weeklySlots) ? parsed.weeklySlots : [],
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
      activityHistory: Array.isArray(parsed.activityHistory)
        ? parsed.activityHistory
        : [],
      bridgeEvents: Array.isArray(parsed.bridgeEvents) ? parsed.bridgeEvents : [],
      settings: parsed.settings
        ? { ...DEFAULT_SETTINGS, ...parsed.settings }
        : DEFAULT_SETTINGS,
    };
  } catch {
    return null;
  }
}

export function createSeedBlocks(currentHourFloat: number, dateKey: string): TimeBlock[] {
  const overdueHour = currentHourFloat >= 2 ? Math.max(1, Math.floor(currentHourFloat - 1)) : 8;
  const activeHour = Math.floor(currentHourFloat);
  const nextEveningHour = Math.min(21, Math.max(18, activeHour + 2));

  return [
    {
      id: 'seed-fajr',
      title: 'صلاة الفجر والذكر الصباحي',
      titleEn: 'Fajr & Morning Reflection',
      type: 'fixed',
      startHour: 5.5,
      durationMinutes: 45,
      completed: currentHourFloat > 6.5,
      category: 'prayer',
      dateKey,
      createdAt: 1,
    },
    {
      id: 'seed-lecture',
      title: 'محاضرة معمارية النظم',
      titleEn: 'Systems Architecture Lecture',
      type: 'fixed',
      startHour: 9,
      durationMinutes: 90,
      completed: currentHourFloat > 10.5,
      category: 'work',
      dateKey,
      createdAt: 2,
    },
    {
      id: 'seed-overdue-study',
      title: 'مراجعة الخوارزميات والنماذج',
      titleEn: 'Algorithms & Models Review',
      type: 'flexible',
      startHour: overdueHour,
      durationMinutes: 60,
      completed: false,
      category: 'study',
      dateKey,
      createdAt: 3,
    },
    {
      id: 'seed-deep-build',
      title: 'جلسة بناء وتطبيق عملي',
      titleEn: 'Deep Engineering Block',
      type: 'flexible',
      startHour: Math.min(22, activeHour + 0.5),
      durationMinutes: 60,
      completed: false,
      category: 'work',
      dateKey,
      createdAt: 4,
    },
    {
      id: 'seed-workout',
      title: 'تدريب بدني ومشي مسائي',
      titleEn: 'Evening Training & Walk',
      type: 'flexible',
      startHour: nextEveningHour,
      durationMinutes: 45,
      completed: false,
      category: 'health',
      dateKey,
      createdAt: 5,
    },
    {
      id: 'seed-sleep',
      title: 'سكون ما قبل النوم',
      titleEn: 'Pre-Sleep Wind Down',
      type: 'fixed',
      startHour: 22.5,
      durationMinutes: 60,
      completed: false,
      category: 'sleep',
      dateKey,
      createdAt: 6,
    },
  ];
}

export function createSeedHabits(): Habit[] {
  return [
    {
      id: 'habit-water',
      title: 'شرب 2 لتر ماء',
      titleEn: '2L Hydration',
      icon: 'water',
      streak: 7,
      completedToday: false,
      lastCompletedDate: null,
    },
    {
      id: 'habit-reading',
      title: 'قراءة 20 صفحة',
      titleEn: 'Read 20 Pages',
      icon: 'book',
      streak: 12,
      completedToday: true,
      lastCompletedDate: getDateKey(),
    },
    {
      id: 'habit-prayer',
      title: 'الصلوات في وقتها',
      titleEn: 'Daily Prayers',
      icon: 'moon',
      streak: 21,
      completedToday: false,
      lastCompletedDate: null,
    },
    {
      id: 'habit-desk',
      title: 'تنظيم مساحة العمل',
      titleEn: 'Reset Workspace',
      icon: 'sparkles',
      streak: 4,
      completedToday: false,
      lastCompletedDate: null,
    },
  ];
}

export function createSeedWeeklySlots(
  todayIndex: WeekdayIndex,
  currentHourFloat: number
): WeeklySlot[] {
  const activeStart = Math.max(8, Math.floor(currentHourFloat));
  const nextStart = Math.min(22.5, activeStart + 1.5);

  const base: WeeklySlot[] = [
    {
      id: 'wk-sat-1',
      dayIndex: 0,
      title: 'مختبر هندسة البرمجيات',
      titleEn: 'Software Engineering Lab',
      location: 'قاعة B-204',
      startHour: 9,
      durationMinutes: 90,
      kind: 'lecture',
    },
    {
      id: 'wk-sat-2',
      dayIndex: 0,
      title: 'واجب معمارية الحاسوب',
      titleEn: 'Computer Architecture HW',
      location: 'مكتبة الكلية',
      startHour: 13,
      durationMinutes: 60,
      kind: 'homework',
    },
    {
      id: 'wk-sun-1',
      dayIndex: 1,
      title: 'محاضرة قواعد البيانات',
      titleEn: 'Database Systems',
      location: 'مدرج 3',
      startHour: 10,
      durationMinutes: 90,
      kind: 'lecture',
    },
    {
      id: 'wk-mon-1',
      dayIndex: 2,
      title: 'تحليل الخوارزميات',
      titleEn: 'Algorithms Analysis',
      location: 'قاعة A-102',
      startHour: 9.5,
      durationMinutes: 90,
      kind: 'lecture',
    },
    {
      id: 'wk-tue-1',
      dayIndex: 3,
      title: 'تطوير واجهات الويب',
      titleEn: 'Web Systems Studio',
      location: 'مختبر 5',
      startHour: 11,
      durationMinutes: 120,
      kind: 'work',
    },
    {
      id: 'wk-wed-1',
      dayIndex: 4,
      title: 'مراجعة أسبوعية وورديات العمل',
      titleEn: 'Weekly Review & Shift',
      location: 'استوديو العمل',
      startHour: 15,
      durationMinutes: 90,
      kind: 'shift',
    },
    {
      id: 'wk-thu-1',
      dayIndex: 5,
      title: 'تسليم التمارين الأسبوعية',
      titleEn: 'Weekly Lab Submission',
      location: 'بوابة المقرر',
      startHour: 12,
      durationMinutes: 60,
      kind: 'homework',
    },
  ];

  // Ensure today's weekday always has a live active slot and an upcoming next slot
  const liveTodaySlots: WeeklySlot[] = [
    {
      id: `wk-live-now-${todayIndex}`,
      dayIndex: todayIndex,
      title: 'جلسة المعمارية المتقدمة (مباشر)',
      titleEn: 'Advanced Systems Session',
      location: 'قاعة نَسَق الرئيسية',
      startHour: activeStart,
      durationMinutes: 75,
      kind: 'lecture',
    },
    {
      id: `wk-live-next-${todayIndex}`,
      dayIndex: todayIndex,
      title: 'حل تمارين التركيز العميق',
      titleEn: 'Deep Work Problem Set',
      location: 'المكتب الرقمي',
      startHour: nextStart,
      durationMinutes: 60,
      kind: 'homework',
    },
  ];

  return [...base, ...liveTodaySlots];
}

export function createSeedDeadlines(nowMs: number = Date.now()): DeadlineItem[] {
  const hour = 3600 * 1000;
  const day = 24 * hour;
  return [
    {
      id: 'dl-exam-arch',
      title: 'اختبار معمارية النظم النهائي',
      titleEn: 'Systems Architecture Final Exam',
      kind: 'exam' as DeadlineKind,
      dueTimestamp: nowMs + 3 * day + 6 * hour,
      createdAt: nowMs - 7 * day,
    },
    {
      id: 'dl-assign-ui',
      title: 'تسليم مشروع واجهات MIVRA',
      titleEn: 'MIVRA UI Project Submission',
      kind: 'assignment' as DeadlineKind,
      dueTimestamp: nowMs + 1 * day + 14 * hour,
      createdAt: nowMs - 4 * day,
    },
    {
      id: 'dl-event-review',
      title: 'مناقشة خطة الفصل القادم',
      titleEn: 'Next Term Planning Review',
      kind: 'event' as DeadlineKind,
      dueTimestamp: nowMs + 6 * day + 4 * hour,
      createdAt: nowMs - 5 * day,
    },
  ];
}
