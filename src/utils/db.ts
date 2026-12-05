import type {
  AppSettings,
  DailyActivityRecord,
  DeadlineItem,
  FocusSession,
  Habit,
  MivraSyncEvent,
  TimeBlock,
  WeeklySlot,
} from '../types/nasaq';
import {
  DEFAULT_SETTINGS,
  createSeedBlocks,
  createSeedDeadlines,
  createSeedHabits,
  createSeedWeeklySlots,
  getCurrentHourFloat,
  getCurrentWeekdayIndex,
  getDateKey,
} from './logic';
import { createSeedActivityHistory } from './timeRescue';

const DB_NAME = 'nasaq_db';
const DB_VERSION = 3;
const STORE_BLOCKS = 'blocks';
const STORE_HABITS = 'habits';
const STORE_SESSIONS = 'sessions';
const STORE_WEEKLY = 'weeklySlots';
const STORE_DEADLINES = 'deadlines';
const STORE_ACTIVITY = 'activityHistory';
const STORE_BRIDGE = 'bridgeEvents';
const STORE_META = 'meta';

const LS_FALLBACK_KEY = 'nasaq_db_fallback_v3';
const LS_THEME_KEY = 'nasaq_theme';

export function readSavedThemeSync(): AppSettings['theme'] {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(LS_THEME_KEY);
      if (val === 'light' || val === 'dark') return val;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS.theme;
}

function writeSavedThemeSync(theme: AppSettings['theme']): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_THEME_KEY, theme);
    }
  } catch {
    // ignore
  }
}

export interface PersistedState {
  blocks: TimeBlock[];
  habits: Habit[];
  sessions: FocusSession[];
  weeklySlots: WeeklySlot[];
  deadlines: DeadlineItem[];
  activityHistory: DailyActivityRecord[];
  bridgeEvents: MivraSyncEvent[];
  settings: AppSettings;
  hasSeenWelcome: boolean;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BLOCKS)) {
        db.createObjectStore(STORE_BLOCKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HABITS)) {
        db.createObjectStore(STORE_HABITS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_WEEKLY)) {
        db.createObjectStore(STORE_WEEKLY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DEADLINES)) {
        db.createObjectStore(STORE_DEADLINES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ACTIVITY)) {
        db.createObjectStore(STORE_ACTIVITY, { keyPath: 'dateKey' });
      }
      if (!db.objectStoreNames.contains(STORE_BRIDGE)) {
        db.createObjectStore(STORE_BRIDGE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open nasaq_db'));
  });
}

function readAllStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error || new Error(`Failed reading ${storeName}`));
  });
}

function replaceStoreItems<T>(
  db: IDBDatabase,
  storeName: string,
  items: T[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed writing ${storeName}`));
  });
}

function readMetaMap(db: IDBDatabase): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const store = tx.objectStore(STORE_META);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as Array<{ key: string; value: unknown }>) || [];
      const map: Record<string, unknown> = {};
      for (const r of rows) {
        map[r.key] = r.value;
      }
      resolve(map);
    };
    req.onerror = () => reject(req.error || new Error('Failed reading meta'));
  });
}

function writeMetaEntry(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed writing meta'));
  });
}

export async function loadPersistedState(): Promise<PersistedState> {
  const todayKey = getDateKey();
  const currentHour = getCurrentHourFloat();
  const todayWeekday = getCurrentWeekdayIndex();

  try {
    const db = await openDatabase();
    const [
      blocks,
      habits,
      sessions,
      weeklySlots,
      deadlines,
      activityHistory,
      bridgeEvents,
      meta,
    ] = await Promise.all([
      readAllStore<TimeBlock>(db, STORE_BLOCKS),
      readAllStore<Habit>(db, STORE_HABITS),
      readAllStore<FocusSession>(db, STORE_SESSIONS),
      readAllStore<WeeklySlot>(db, STORE_WEEKLY),
      readAllStore<DeadlineItem>(db, STORE_DEADLINES),
      readAllStore<DailyActivityRecord>(db, STORE_ACTIVITY),
      readAllStore<MivraSyncEvent>(db, STORE_BRIDGE),
      readMetaMap(db),
    ]);

    const seededV1 = Boolean(meta.initialized);
    const seededV2 = Boolean(meta.initializedV2);
    const seededV3 = Boolean(meta.initializedV3);

    let nextBlocks = blocks;
    let nextHabits = habits;
    let nextWeekly = weeklySlots;
    let nextDeadlines = deadlines;
    let nextActivity = activityHistory;

    const writes: Array<Promise<void>> = [];

    if (!seededV1 && blocks.length === 0 && habits.length === 0) {
      nextBlocks = createSeedBlocks(currentHour, todayKey);
      nextHabits = createSeedHabits();
      writes.push(
        replaceStoreItems(db, STORE_BLOCKS, nextBlocks),
        replaceStoreItems(db, STORE_HABITS, nextHabits),
        writeMetaEntry(db, 'initialized', true),
        writeMetaEntry(db, 'settings', DEFAULT_SETTINGS),
        writeMetaEntry(db, 'hasSeenWelcome', false)
      );
    }

    if (!seededV2 && weeklySlots.length === 0 && deadlines.length === 0) {
      nextWeekly = createSeedWeeklySlots(todayWeekday, currentHour);
      nextDeadlines = createSeedDeadlines();
      writes.push(
        replaceStoreItems(db, STORE_WEEKLY, nextWeekly),
        replaceStoreItems(db, STORE_DEADLINES, nextDeadlines),
        writeMetaEntry(db, 'initializedV2', true)
      );
    }

    if (!seededV3 && activityHistory.length === 0) {
      nextActivity = createSeedActivityHistory();
      writes.push(
        replaceStoreItems(db, STORE_ACTIVITY, nextActivity),
        writeMetaEntry(db, 'initializedV3', true)
      );
    }

    if (writes.length > 0) {
      await Promise.all(writes);
    }

    const storedSettings = (meta.settings as Partial<AppSettings> | undefined) || {};
    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...storedSettings,
      accent: 'pink',
    };
    writeSavedThemeSync(mergedSettings.theme);
    const normalizedHabits = nextHabits.map((h) => ({
      ...h,
      completedToday: h.lastCompletedDate === todayKey ? h.completedToday : false,
    }));

    db.close();
    return {
      blocks: nextBlocks,
      habits: normalizedHabits,
      sessions,
      weeklySlots: nextWeekly,
      deadlines: nextDeadlines,
      activityHistory: nextActivity,
      bridgeEvents,
      settings: mergedSettings,
      hasSeenWelcome: Boolean(meta.hasSeenWelcome),
    };
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        return JSON.parse(raw) as PersistedState;
      }
    } catch {
      // ignore
    }
    return {
      blocks: createSeedBlocks(currentHour, todayKey),
      habits: createSeedHabits(),
      sessions: [],
      weeklySlots: createSeedWeeklySlots(todayWeekday, currentHour),
      deadlines: createSeedDeadlines(),
      activityHistory: createSeedActivityHistory(),
      bridgeEvents: [],
      settings: DEFAULT_SETTINGS,
      hasSeenWelcome: false,
    };
  }
}

export async function saveBlocks(blocks: TimeBlock[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_BLOCKS, blocks);
    db.close();
  } catch {
    syncFallback('blocks', blocks);
  }
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_HABITS, habits);
    db.close();
  } catch {
    syncFallback('habits', habits);
  }
}

export async function saveSessions(sessions: FocusSession[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_SESSIONS, sessions);
    db.close();
  } catch {
    syncFallback('sessions', sessions);
  }
}

export async function saveWeeklySlots(weeklySlots: WeeklySlot[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_WEEKLY, weeklySlots);
    db.close();
  } catch {
    syncFallback('weeklySlots', weeklySlots);
  }
}

export async function saveDeadlines(deadlines: DeadlineItem[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_DEADLINES, deadlines);
    db.close();
  } catch {
    syncFallback('deadlines', deadlines);
  }
}

export async function saveActivityHistory(
  activityHistory: DailyActivityRecord[]
): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_ACTIVITY, activityHistory);
    db.close();
  } catch {
    syncFallback('activityHistory', activityHistory);
  }
}

export async function saveBridgeEvents(bridgeEvents: MivraSyncEvent[]): Promise<void> {
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_BRIDGE, bridgeEvents);
    db.close();
  } catch {
    syncFallback('bridgeEvents', bridgeEvents);
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const lockedSettings: AppSettings = { ...settings, accent: 'pink' };
  writeSavedThemeSync(lockedSettings.theme);
  try {
    const db = await openDatabase();
    await writeMetaEntry(db, 'settings', lockedSettings);
    db.close();
  } catch {
    syncFallback('settings', lockedSettings);
  }
}

export async function saveHasSeenWelcome(hasSeenWelcome: boolean): Promise<void> {
  try {
    const db = await openDatabase();
    await writeMetaEntry(db, 'hasSeenWelcome', hasSeenWelcome);
    db.close();
  } catch {
    syncFallback('hasSeenWelcome', hasSeenWelcome);
  }
}

export async function clearAllNasaqData(): Promise<PersistedState> {
  const todayKey = getDateKey();
  const currentHour = getCurrentHourFloat();
  const todayWeekday = getCurrentWeekdayIndex();
  const fresh: PersistedState = {
    blocks: createSeedBlocks(currentHour, todayKey),
    habits: createSeedHabits(),
    sessions: [],
    weeklySlots: createSeedWeeklySlots(todayWeekday, currentHour),
    deadlines: createSeedDeadlines(),
    activityHistory: createSeedActivityHistory(),
    bridgeEvents: [],
    settings: DEFAULT_SETTINGS,
    hasSeenWelcome: false,
  };
  writeSavedThemeSync(DEFAULT_SETTINGS.theme);
  try {
    const db = await openDatabase();
    await Promise.all([
      replaceStoreItems(db, STORE_BLOCKS, fresh.blocks),
      replaceStoreItems(db, STORE_HABITS, fresh.habits),
      replaceStoreItems(db, STORE_SESSIONS, []),
      replaceStoreItems(db, STORE_WEEKLY, fresh.weeklySlots),
      replaceStoreItems(db, STORE_DEADLINES, fresh.deadlines),
      replaceStoreItems(db, STORE_ACTIVITY, fresh.activityHistory),
      replaceStoreItems(db, STORE_BRIDGE, []),
      writeMetaEntry(db, 'settings', DEFAULT_SETTINGS),
      writeMetaEntry(db, 'hasSeenWelcome', false),
      writeMetaEntry(db, 'initialized', true),
      writeMetaEntry(db, 'initializedV2', true),
      writeMetaEntry(db, 'initializedV3', true),
    ]);
    db.close();
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }
  return fresh;
}

function syncFallback(key: keyof PersistedState, value: unknown): void {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    const current = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    current[key] = value;
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}
