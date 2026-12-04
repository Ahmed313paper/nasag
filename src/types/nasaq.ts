export type TabId = 'today' | 'focus' | 'schedule' | 'stats' | 'settings';

export type BlockType = 'fixed' | 'flexible';

export type BlockCategory = 'study' | 'work' | 'health' | 'prayer' | 'rest' | 'sleep';

export interface TimeBlock {
  id: string;
  title: string;
  titleEn?: string;
  type: BlockType;
  startHour: number; // Decimal hours 0..23.75 (e.g., 9.5 = 09:30)
  durationMinutes: number;
  completed: boolean;
  category: BlockCategory;
  dateKey: string; // YYYY-MM-DD
  createdAt: number;
  linkedDeadlineId?: string;
  sourceApp?: string;
}

export interface Habit {
  id: string;
  title: string;
  titleEn?: string;
  icon: 'water' | 'book' | 'moon' | 'sparkles' | 'check';
  streak: number;
  completedToday: boolean;
  lastCompletedDate: string | null;
}

export interface FocusSession {
  id: string;
  blockId: string | null;
  title: string;
  durationMinutes: number;
  completedAt: number;
}

export type FocusPresetId = '25_5' | '50_10' | 'custom';

export type FocusPhase = 'focus' | 'break';

export interface AudioMixLevels {
  rain: number; // 0..100
  brown: number; // 0..100
  wind: number; // 0..100
  ambient: number; // 0..100
}

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5; // 0=Sat .. 5=Thu

export interface WeeklySlot {
  id: string;
  dayIndex: WeekdayIndex;
  title: string;
  titleEn?: string;
  location?: string;
  startHour: number; // Decimal hours e.g. 9.5
  durationMinutes: number;
  kind: 'lecture' | 'work' | 'homework' | 'shift';
}

export type DeadlineKind = 'exam' | 'assignment' | 'event';

export interface DeadlineItem {
  id: string;
  title: string;
  titleEn?: string;
  kind: DeadlineKind;
  dueTimestamp: number;
  createdAt: number;
  estimatedHours?: number;
  slicedBlockIds?: string[];
}

export interface DailyActivityRecord {
  dateKey: string; // YYYY-MM-DD
  focusMinutes: number;
  completedBlocks: number;
  habitsCompleted: number;
  morningMinutes: number;
  eveningMinutes: number;
}

export interface MivraSyncEvent {
  id: string;
  sourceApp: string;
  title: string;
  kind: 'booking' | 'task';
  blockType: BlockType;
  startHour: number;
  durationMinutes: number;
  dateKey: string;
  receivedAt: number;
}

export type MioTone = 'calm' | 'strict' | 'playful';

export type MioMood = 'idle' | 'happy' | 'focus' | 'alert' | 'sleepy';

export type AccentTheme = 'pink' | 'rose' | 'fuchsia';

export type LanguageCode = 'ar' | 'en';

export type TimeFormat = '12h' | '24h';

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentTheme;
  language: LanguageCode;
  timeFormat: TimeFormat;
  mioVisible: boolean;
  mioTone: MioTone;
  mioMuted?: boolean;
  sleepHour: number;
}

export type MioTriggerKind =
  | 'welcome'
  | 'rescue'
  | 'overdue'
  | 'sleep'
  | 'completed'
  | 'audio'
  | 'steady';

export interface MioChipAction {
  id: string;
  labelAr: string;
  labelEn: string;
  variant: 'primary' | 'secondary';
}

export interface MioBehavioralState {
  trigger: MioTriggerKind;
  textAr: string;
  textEn: string;
  targetBlockId?: string;
  headphonesOn?: boolean;
  chips: [MioChipAction, MioChipAction];
}

export type DetectedOS = 'android' | 'harmony' | 'ios' | 'desktop';

export interface NasaqBackupPayload {
  app: 'nasaq';
  version: string;
  exportedAt: string;
  blocks: TimeBlock[];
  habits: Habit[];
  sessions: FocusSession[];
  weeklySlots?: WeeklySlot[];
  deadlines?: DeadlineItem[];
  activityHistory?: DailyActivityRecord[];
  bridgeEvents?: MivraSyncEvent[];
  settings: AppSettings;
}
