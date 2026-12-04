import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Clock,
  Download,
  Moon,
  Settings as SettingsIcon,
  Sun,
  Timer,
} from 'lucide-react';
import type {
  AppSettings,
  AudioMixLevels,
  BlockCategory,
  BlockType,
  DailyActivityRecord,
  DeadlineItem,
  DeadlineKind,
  FocusPhase,
  FocusPresetId,
  FocusSession,
  Habit,
  MivraSyncEvent,
  TabId,
  TimeBlock,
  WeekdayIndex,
  WeeklySlot,
} from './types/nasaq';
import {
  ACCENT_PALETTES,
  DEFAULT_AUDIO_MIX,
  DEFAULT_SETTINGS,
  buildBackupJson,
  computeMioState,
  getCurrentHourFloat,
  getDateKey,
  isAudioMixActive,
  parseBackupJson,
  rescheduleBlockToEvening,
  toggleHabitStreak,
} from './utils/logic';
import {
  buildSlicedBlocksForDeadline,
  computeDominoRescue,
  type GoldenGapSlice,
} from './utils/timeRescue';
import {
  clearAllNasaqData,
  loadPersistedState,
  saveActivityHistory,
  saveBlocks,
  saveBridgeEvents,
  saveDeadlines,
  saveHabits,
  saveHasSeenWelcome,
  saveSessions,
  saveSettings,
  saveWeeklySlots,
} from './utils/db';
import { AppBridgeProvider } from './context/AppBridgeContext';
import { nasaqAudioEngine } from './utils/audioEngine';
import { mioSounds } from './utils/mioSounds';
import { t } from './utils/i18n';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useBackGuard } from './hooks/useBackGuard';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NasaqAppIconBadge } from './components/NasaqLogo';
import { TodayView } from './components/TodayView';
import { FocusView } from './components/FocusView';
import { ScheduleView } from './components/ScheduleView';
import { StatsView } from './components/StatsView';
import { SettingsView, type SettingsRowId } from './components/SettingsView';
import { BlockModal } from './components/BlockModal';
import { ScheduleModal } from './components/ScheduleModal';
import { DeadlineSlicerModal } from './components/DeadlineSlicerModal';
import { ZenClockOverlay } from './components/ZenClockOverlay';
import { DownloadModal } from './components/DownloadModal';
import { QrShareModal } from './components/QrShareModal';
import { SplashScreen } from './components/SplashScreen';

const TAB_ORDER: TabId[] = ['today', 'focus', 'schedule', 'stats', 'settings'];

function getPresetSeconds(
  preset: FocusPresetId,
  phase: FocusPhase,
  customMinutes: number
): number {
  if (preset === '25_5') return (phase === 'focus' ? 25 : 5) * 60;
  if (preset === '50_10') return (phase === 'focus' ? 50 : 10) * 60;
  return (phase === 'focus' ? customMinutes : 5) * 60;
}

function NasaqShell() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [weeklySlots, setWeeklySlots] = useState<WeeklySlot[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([]);
  const [activityHistory, setActivityHistory] = useState<DailyActivityRecord[]>([]);
  const [bridgeEvents, setBridgeEvents] = useState<MivraSyncEvent[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hasSeenWelcome, setHasSeenWelcome] = useState(false);

  const [currentHourFloat, setCurrentHourFloat] = useState(() => getCurrentHourFloat());

  // Mio interactive transient states
  const [justCompletedTitle, setJustCompletedTitle] = useState<string | null>(null);
  const [mioCelebrateTick, setMioCelebrateTick] = useState(0);
  const [dismissedSleepPrompt, setDismissedSleepPrompt] = useState(false);
  const [ignoredOverdueIds, setIgnoredOverdueIds] = useState<string[]>([]);

  // Stage 3 Domino Rescue & Deadline Slicer state
  const [rescueActive, setRescueActive] = useState(false);
  const [rescueDelayText, setRescueDelayText] = useState('60');
  const [sliceTargetDeadline, setSliceTargetDeadline] = useState<DeadlineItem | null>(
    null
  );

  // Stage 2 Focus & Pomodoro Engine state
  const [activeFocusBlockId, setActiveFocusBlockId] = useState<string | null>(null);
  const [focusPreset, setFocusPreset] = useState<FocusPresetId>('25_5');
  const [focusPhase, setFocusPhase] = useState<FocusPhase>('focus');
  const [isOpenWatch, setIsOpenWatch] = useState(false);
  const [customFocusMinutes, setCustomFocusMinutes] = useState(30);
  const [focusTotalSeconds, setFocusTotalSeconds] = useState(25 * 60);
  const [focusSecondsValue, setFocusSecondsValue] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [zenModeOpen, setZenModeOpen] = useState(false);

  // Stage 2 Web Audio Ambient Mixer state (persists across tabs)
  const [audioMix, setAudioMix] = useState<AudioMixLevels>(DEFAULT_AUDIO_MIX);

  // Overlays & Settings accordion
  const [addModalMode, setAddModalMode] = useState<'block' | 'habit' | null>(null);
  const [addModalDefaultHour, setAddModalDefaultHour] = useState<number>(12);
  const [scheduleModalMode, setScheduleModalMode] = useState<'slot' | 'deadline' | null>(
    null
  );
  const [scheduleModalDay, setScheduleModalDay] = useState<WeekdayIndex>(0);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [expandedSettingsRow, setExpandedSettingsRow] = useState<SettingsRowId | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const { isInstallable, isInstalled, os, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const accentPalette = ACCENT_PALETTES[settings.accent] || ACCENT_PALETTES.pink;
  const accentColor = accentPalette.primary;
  const copy = t(settings.language);
  const audioPlaying = useMemo(() => isAudioMixActive(audioMix), [audioMix]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Load IndexedDB state on mount
  useEffect(() => {
    let active = true;
    loadPersistedState().then((data) => {
      if (!active) return;
      setBlocks(data.blocks);
      setHabits(data.habits);
      setSessions(data.sessions);
      setWeeklySlots(data.weeklySlots);
      setDeadlines(data.deadlines);
      setActivityHistory(data.activityHistory);
      setBridgeEvents(data.bridgeEvents);
      setSettings(data.settings);
      if (typeof data.settings.mioMuted === 'boolean') {
        mioSounds.setMuted(data.settings.mioMuted);
      }
      setHasSeenWelcome(data.hasSeenWelcome);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup Web Audio on unmount
  useEffect(() => {
    return () => nasaqAudioEngine.dispose();
  }, []);

  // Sync HTML dir, lang, and .dark class with settings
  useEffect(() => {
    const html = document.documentElement;
    html.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    html.lang = settings.language;
    if (settings.theme === 'dark') {
      html.classList.add('dark');
      document.body.className = 'bg-[#050507] text-zinc-100 antialiased';
    } else {
      html.classList.remove('dark');
      document.body.className = 'bg-[#F4F4F6] text-zinc-900 antialiased';
    }
    html.style.setProperty('--nasaq-accent', accentPalette.primary);
    html.style.setProperty('--nasaq-accent-soft', accentPalette.soft);
    html.style.setProperty('--nasaq-accent-rgb', accentPalette.rgb);
  }, [settings.language, settings.theme, accentPalette]);

  // Live current hour tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setCurrentHourFloat(getCurrentHourFloat());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-detect mobile horizontal orientation for Zen Desk Clock when on Focus tab
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    const handleOrientation = () => {
      if (activeTab === 'focus' && mq.matches) {
        setZenModeOpen(true);
      } else if (!mq.matches) {
        setZenModeOpen(false);
      }
    };
    mq.addEventListener('change', handleOrientation);
    return () => mq.removeEventListener('change', handleOrientation);
  }, [activeTab]);

  // Focus & Pomodoro Timer tick (supports countdown & open count-up watch + auto phase switch)
  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecondsValue((prev) => {
        if (isOpenWatch) {
          return prev + 1;
        }
        if (prev <= 1) {
          const nextPhase: FocusPhase = focusPhase === 'focus' ? 'break' : 'focus';
          const nextTotal = getPresetSeconds(focusPreset, nextPhase, customFocusMinutes);
          setFocusPhase(nextPhase);
          setFocusTotalSeconds(nextTotal);
          setFocusRunning(false);
          return nextTotal;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [customFocusMinutes, focusPhase, focusPreset, focusRunning, isOpenWatch]);

  // Rule 11: Prevent browser context menu on non-inputs
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('contextmenu', handleContextMenu);
    return () => window.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  // Overlay priority helpers for Rule 3 Back Guard & Escape key
  const hasOverlayOpen = Boolean(
    zenModeOpen ||
      sliceTargetDeadline ||
      rescueActive ||
      addModalMode ||
      scheduleModalMode ||
      showDownloadModal ||
      showQrModal
  );
  const closeTopOverlay = useCallback(() => {
    if (zenModeOpen) {
      setZenModeOpen(false);
      return;
    }
    if (showQrModal) {
      setShowQrModal(false);
      return;
    }
    if (showDownloadModal) {
      setShowDownloadModal(false);
      return;
    }
    if (sliceTargetDeadline) {
      setSliceTargetDeadline(null);
      return;
    }
    if (scheduleModalMode) {
      setScheduleModalMode(null);
      return;
    }
    if (addModalMode) {
      setAddModalMode(null);
      return;
    }
    if (rescueActive) {
      setRescueActive(false);
      return;
    }
    if (expandedSettingsRow) {
      setExpandedSettingsRow(null);
    }
  }, [
    zenModeOpen,
    showQrModal,
    showDownloadModal,
    sliceTargetDeadline,
    scheduleModalMode,
    addModalMode,
    rescueActive,
    expandedSettingsRow,
  ]);

  useBackGuard({
    activeTab,
    hasOverlayOpen,
    hasExpandedSettingsRow: activeTab === 'settings' && expandedSettingsRow !== null,
    onCloseTopOverlay: closeTopOverlay,
    onCollapseSettingsRow: () => setExpandedSettingsRow(null),
    onReturnToToday: () => setActiveTab('today'),
    onShowExitToast: () => showToast(copy.backExitToast),
  });

  // Rule 5: Desktop Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (hasOverlayOpen || expandedSettingsRow) {
          e.preventDefault();
          closeTopOverlay();
        }
        return;
      }

      if (isTyping || (hasOverlayOpen && !zenModeOpen)) return;

      if (e.key >= '1' && e.key <= '5' && !zenModeOpen) {
        const idx = Number(e.key) - 1;
        setActiveTab(TAB_ORDER[idx]);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (activeTab === 'focus' || zenModeOpen) {
          setFocusRunning((r) => !r);
        } else {
          setActiveTab('focus');
          setFocusRunning(true);
        }
        return;
      }

      if (e.key === 'Backspace' && activeTab === 'focus') {
        e.preventDefault();
        setFocusRunning(false);
        setFocusSecondsValue(isOpenWatch ? 0 : focusTotalSeconds);
        return;
      }

      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !zenModeOpen) {
        const currentIdx = TAB_ORDER.indexOf(activeTab);
        const isRtl = settings.language === 'ar';
        const delta =
          e.key === 'ArrowRight' ? (isRtl ? -1 : 1) : isRtl ? 1 : -1;
        const nextIdx = (currentIdx + delta + TAB_ORDER.length) % TAB_ORDER.length;
        setActiveTab(TAB_ORDER[nextIdx]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTab,
    closeTopOverlay,
    expandedSettingsRow,
    focusTotalSeconds,
    hasOverlayOpen,
    isOpenWatch,
    settings.language,
    zenModeOpen,
  ]);

  // Persistence mutators
  const updateBlocks = useCallback((next: TimeBlock[]) => {
    setBlocks(next);
    saveBlocks(next);
  }, []);

  const updateHabits = useCallback((next: Habit[]) => {
    setHabits(next);
    saveHabits(next);
  }, []);

  const updateWeeklySlots = useCallback((next: WeeklySlot[]) => {
    setWeeklySlots(next);
    saveWeeklySlots(next);
  }, []);

  const updateDeadlines = useCallback((next: DeadlineItem[]) => {
    setDeadlines(next);
    saveDeadlines(next);
  }, []);

  const updateActivityHistory = useCallback((next: DailyActivityRecord[]) => {
    setActivityHistory(next);
    saveActivityHistory(next);
  }, []);

  const updateBridgeEvents = useCallback((next: MivraSyncEvent[]) => {
    setBridgeEvents(next);
    saveBridgeEvents(next);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleUpdateAudioMix = useCallback((patch: Partial<AudioMixLevels>) => {
    setAudioMix((prev) => {
      const next = { ...prev, ...patch };
      nasaqAudioEngine.updateMix(next);
      return next;
    });
  }, []);

  const handleMuteAudio = useCallback(() => {
    setAudioMix(DEFAULT_AUDIO_MIX);
    nasaqAudioEngine.stopAll();
  }, []);

  const handleToggleHabit = useCallback(
    (habitId: string) => {
      const todayKey = getDateKey();
      const target = habits.find((h) => h.id === habitId);
      const next = habits.map((h) =>
        h.id === habitId ? toggleHabitStreak(h, todayKey) : h
      );
      updateHabits(next);
      if (target && !target.completedToday) {
        setMioCelebrateTick((n) => n + 1);
      }
    },
    [habits, updateHabits]
  );

  const handleToggleBlockComplete = useCallback(
    (blockId: string) => {
      mioSounds.unlock();
      const target = blocks.find((b) => b.id === blockId);
      const next = blocks.map((b) =>
        b.id === blockId ? { ...b, completed: !b.completed } : b
      );
      updateBlocks(next);
      if (target && !target.completed) {
        setJustCompletedTitle(target.title);
      }
    },
    [blocks, updateBlocks]
  );

  const handleDeleteBlock = useCallback(
    (blockId: string) => {
      updateBlocks(blocks.filter((b) => b.id !== blockId));
    },
    [blocks, updateBlocks]
  );

  const handleSelectFocusTarget = useCallback((block: TimeBlock | null) => {
    setActiveFocusBlockId(block ? block.id : null);
    if (block) {
      setIsOpenWatch(false);
      setFocusPhase('focus');
      const secs = Math.min(120, Math.max(15, block.durationMinutes)) * 60;
      setFocusTotalSeconds(secs);
      setFocusSecondsValue(secs);
    }
  }, []);

  const handleStartFocusBlock = useCallback((block: TimeBlock) => {
    setActiveFocusBlockId(block.id);
    setIsOpenWatch(false);
    setFocusPhase('focus');
    const secs = Math.min(120, Math.max(15, block.durationMinutes)) * 60;
    setFocusTotalSeconds(secs);
    setFocusSecondsValue(secs);
    setFocusRunning(true);
    setActiveTab('focus');
  }, []);

  const handleSelectPreset = useCallback(
    (preset: FocusPresetId) => {
      setFocusRunning(false);
      setFocusPreset(preset);
      setFocusPhase('focus');
      if (preset !== 'custom') {
        setIsOpenWatch(false);
      }
      const nextTotal = getPresetSeconds(preset, 'focus', customFocusMinutes);
      setFocusTotalSeconds(nextTotal);
      setFocusSecondsValue(isOpenWatch && preset === 'custom' ? 0 : nextTotal);
    },
    [customFocusMinutes, isOpenWatch]
  );

  const handleSwitchPhase = useCallback(
    (phase: FocusPhase) => {
      setFocusRunning(false);
      setIsOpenWatch(false);
      setFocusPhase(phase);
      const nextTotal = getPresetSeconds(focusPreset, phase, customFocusMinutes);
      setFocusTotalSeconds(nextTotal);
      setFocusSecondsValue(nextTotal);
    },
    [customFocusMinutes, focusPreset]
  );

  const handleCompleteFocusSession = useCallback(() => {
    mioSounds.unlock();
    setFocusRunning(false);
    const mins = isOpenWatch
      ? Math.max(1, Math.round(focusSecondsValue / 60))
      : Math.max(1, Math.round(focusTotalSeconds / 60));
    const targetBlock = blocks.find((b) => b.id === activeFocusBlockId) || null;
    const newSession: FocusSession = {
      id: `sess-${Date.now()}`,
      blockId: targetBlock?.id || null,
      title: targetBlock?.title || copy.focus.noBlockSelected,
      durationMinutes: mins,
      completedAt: Date.now(),
    };
    const nextSessions = [newSession, ...sessions];
    setSessions(nextSessions);
    saveSessions(nextSessions);

    if (targetBlock && !targetBlock.completed) {
      updateBlocks(
        blocks.map((b) =>
          b.id === targetBlock.id ? { ...b, completed: true } : b
        )
      );
    }
    setJustCompletedTitle(targetBlock?.title || copy.focus.noBlockSelected);
    setFocusSecondsValue(isOpenWatch ? 0 : focusTotalSeconds);
  }, [
    activeFocusBlockId,
    blocks,
    copy.focus.noBlockSelected,
    focusSecondsValue,
    focusTotalSeconds,
    isOpenWatch,
    sessions,
    updateBlocks,
  ]);

  // Domino Rescue live calculation & handlers
  const rescueDelayMinutes = useMemo(() => {
    const parsed = Number(rescueDelayText);
    if (!Number.isFinite(parsed) || parsed < 15) return 30;
    return Math.min(480, Math.round(parsed));
  }, [rescueDelayText]);

  const rescueResult = useMemo(() => {
    if (!rescueActive) return null;
    return computeDominoRescue(
      blocks,
      currentHourFloat,
      rescueDelayMinutes,
      settings.sleepHour,
      getDateKey()
    );
  }, [blocks, currentHourFloat, rescueActive, rescueDelayMinutes, settings.sleepHour]);

  const handleCommitRescue = useCallback(() => {
    if (!rescueResult) return;
    updateBlocks(rescueResult.rescuedBlocks);
    setRescueActive(false);
    showToast(copy.today.rescueAppliedToast);
  }, [copy.today.rescueAppliedToast, rescueResult, showToast, updateBlocks]);

  const handleCancelRescue = useCallback(() => {
    setRescueActive(false);
    showToast(copy.today.rescueCanceledToast);
  }, [copy.today.rescueCanceledToast, showToast]);

  const handleConfirmSliceDeadline = useCallback(
    (deadline: DeadlineItem, slices: GoldenGapSlice[], hoursNeeded: number) => {
      if (slices.length === 0) return;
      const newBlocks = buildSlicedBlocksForDeadline(
        deadline,
        slices,
        settings.language
      );
      const existingRemaining = blocks.filter(
        (b) => b.linkedDeadlineId !== deadline.id
      );
      updateBlocks([...existingRemaining, ...newBlocks]);
      updateDeadlines(
        deadlines.map((d) =>
          d.id === deadline.id
            ? {
                ...d,
                estimatedHours: hoursNeeded,
                slicedBlockIds: newBlocks.map((b) => b.id),
              }
            : d
        )
      );
      setSliceTargetDeadline(null);
      showToast(copy.slicer.successToast);
    },
    [blocks, copy.slicer.successToast, deadlines, settings.language, showToast, updateBlocks, updateDeadlines]
  );

  const handleReceiveEcosystemBlock = useCallback(
    (newBlock: TimeBlock, syncEvent: MivraSyncEvent) => {
      setBlocks((prev) => {
        const next = [...prev, newBlock];
        saveBlocks(next);
        return next;
      });
      setBridgeEvents((prev) => {
        const next = [syncEvent, ...prev].slice(0, 30);
        saveBridgeEvents(next);
        return next;
      });
    },
    []
  );

  // Mio Behavioral Engine state
  const mioState = useMemo(
    () =>
      computeMioState({
        blocks,
        currentHourFloat,
        sleepHour: settings.sleepHour,
        hasSeenWelcome,
        justCompletedBlockTitle: justCompletedTitle,
        dismissedSleepPrompt,
        ignoredOverdueIds,
        audioPlaying,
        rescueActive,
      }),
    [
      audioPlaying,
      blocks,
      currentHourFloat,
      dismissedSleepPrompt,
      hasSeenWelcome,
      ignoredOverdueIds,
      justCompletedTitle,
      rescueActive,
      settings.sleepHour,
    ]
  );

  const handleMioAction = useCallback(
    (chipId: string, targetBlockId?: string) => {
      if (chipId === 'confirm_rescue') {
        handleCommitRescue();
        return;
      }
      if (chipId === 'cancel_rescue') {
        handleCancelRescue();
        return;
      }
      if (chipId === 'start_day') {
        setHasSeenWelcome(true);
        saveHasSeenWelcome(true);
        return;
      }
      if (chipId === 'explore_app') {
        setHasSeenWelcome(true);
        saveHasSeenWelcome(true);
        setActiveTab('schedule');
        return;
      }
      if (chipId === 'stop_audio') {
        handleMuteAudio();
        return;
      }
      if (chipId === 'tune_mixer') {
        setActiveTab('focus');
        return;
      }
      if (chipId === 'reschedule_evening' && targetBlockId) {
        const target = blocks.find((b) => b.id === targetBlockId);
        if (target) {
          const nextHour = rescheduleBlockToEvening(
            target,
            currentHourFloat,
            blocks
          );
          updateBlocks(
            blocks.map((b) =>
              b.id === targetBlockId ? { ...b, startHour: nextHour } : b
            )
          );
          showToast(
            settings.language === 'ar'
              ? 'تم ترحيل الكتلة إلى المساء'
              : 'Moved block to evening'
          );
        }
        return;
      }
      if (chipId === 'do_now' && targetBlockId) {
        setIgnoredOverdueIds((prev) => [...prev, targetBlockId]);
        const target = blocks.find((b) => b.id === targetBlockId);
        if (target) handleStartFocusBlock(target);
        return;
      }
      if (chipId === 'start_wind_down') {
        setDismissedSleepPrompt(true);
        const sleepBlock = blocks.find((b) => b.category === 'sleep');
        if (sleepBlock) {
          handleStartFocusBlock(sleepBlock);
        } else {
          setActiveTab('focus');
        }
        return;
      }
      if (chipId === 'need_time') {
        setDismissedSleepPrompt(true);
        return;
      }
      if (chipId === 'next_block') {
        setJustCompletedTitle(null);
        const nextFlex = blocks.find((b) => b.type === 'flexible' && !b.completed);
        if (nextFlex) handleStartFocusBlock(nextFlex);
        else setActiveTab('today');
        return;
      }
      if (chipId === 'reward_break') {
        setJustCompletedTitle(null);
        setActiveFocusBlockId(null);
        setIsOpenWatch(false);
        setFocusPhase('break');
        setFocusTotalSeconds(5 * 60);
        setFocusSecondsValue(5 * 60);
        setFocusRunning(true);
        setActiveTab('focus');
        return;
      }
      if (chipId === 'quick_focus') {
        const nextFlex = blocks.find((b) => b.type === 'flexible' && !b.completed);
        if (nextFlex) handleStartFocusBlock(nextFlex);
        else setActiveTab('focus');
        return;
      }
      if (chipId === 'add_block') {
        setAddModalDefaultHour(Math.min(23, Math.ceil(currentHourFloat)));
        setAddModalMode('block');
      }
    },
    [
      blocks,
      currentHourFloat,
      handleCancelRescue,
      handleCommitRescue,
      handleMuteAudio,
      handleStartFocusBlock,
      settings.language,
      showToast,
      updateBlocks,
    ]
  );

  // Backup Export / Import
  const handleExportJson = useCallback(() => {
    const json = buildBackupJson(
      blocks,
      habits,
      sessions,
      settings,
      weeklySlots,
      deadlines,
      activityHistory,
      bridgeEvents
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nasaq-backup-${getDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [
    activityHistory,
    blocks,
    bridgeEvents,
    deadlines,
    habits,
    sessions,
    settings,
    weeklySlots,
  ]);

  const handleImportJson = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        showToast(
          settings.language === 'ar'
            ? 'ملف النسخة الاحتياطية غير صالح'
            : 'Invalid backup JSON file'
        );
        return;
      }
      updateBlocks(parsed.blocks);
      updateHabits(parsed.habits);
      setSessions(parsed.sessions);
      saveSessions(parsed.sessions);
      if (parsed.weeklySlots) updateWeeklySlots(parsed.weeklySlots);
      if (parsed.deadlines) updateDeadlines(parsed.deadlines);
      if (parsed.activityHistory && parsed.activityHistory.length > 0) {
        updateActivityHistory(parsed.activityHistory);
      }
      if (parsed.bridgeEvents) {
        updateBridgeEvents(parsed.bridgeEvents);
      }
      updateSettings(parsed.settings);
      showToast(
        settings.language === 'ar'
          ? 'تم استعادة النسخة الاحتياطية بنجاح'
          : 'Backup restored successfully'
      );
    },
    [
      settings.language,
      showToast,
      updateActivityHistory,
      updateBlocks,
      updateBridgeEvents,
      updateDeadlines,
      updateHabits,
      updateSettings,
      updateWeeklySlots,
    ]
  );

  const handleResetAllData = useCallback(async () => {
    const fresh = await clearAllNasaqData();
    setBlocks(fresh.blocks);
    setHabits(fresh.habits);
    setSessions(fresh.sessions);
    setWeeklySlots(fresh.weeklySlots);
    setDeadlines(fresh.deadlines);
    setActivityHistory(fresh.activityHistory);
    setBridgeEvents(fresh.bridgeEvents);
    setSettings(fresh.settings);
    setHasSeenWelcome(fresh.hasSeenWelcome);
    setJustCompletedTitle(null);
    setIgnoredOverdueIds([]);
    setRescueActive(false);
    handleMuteAudio();
    showToast(
      settings.language === 'ar'
        ? 'تمت إعادة التهيئة الافتراضية'
        : 'Reset to defaults'
    );
  }, [handleMuteAudio, settings.language, showToast]);

  const activeFocusBlock = useMemo(
    () => blocks.find((b) => b.id === activeFocusBlockId) || null,
    [activeFocusBlockId, blocks]
  );

  const todayTasksForFocus = useMemo(
    () => blocks.filter((b) => !b.completed && b.category !== 'sleep'),
    [blocks]
  );

  const isLight = settings.theme === 'light';
  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'today', label: copy.tabs.today, icon: Clock },
    { id: 'focus', label: copy.tabs.focus, icon: Timer },
    { id: 'schedule', label: copy.tabs.schedule, icon: CalendarDays },
    { id: 'stats', label: copy.tabs.stats, icon: BarChart3 },
    { id: 'settings', label: copy.tabs.settings, icon: SettingsIcon },
  ];

  if (!hydrated) {
    return (
      <div className="h-[100dvh] w-full bg-[#050507] flex items-center justify-center">
        <NasaqAppIconBadge sizeClass="w-14 h-14 rounded-2xl" accentColor={accentColor} />
      </div>
    );
  }

  return (
    <AppBridgeProvider
      events={bridgeEvents}
      lang={settings.language}
      onReceiveSyncedBlock={handleReceiveEcosystemBlock}
      onNotify={showToast}
    >
      <div
        className={`h-[100dvh] w-full overflow-hidden flex flex-col px-safe ${
          isLight ? 'bg-[#F4F4F6] text-zinc-900' : 'bg-[#050507] text-zinc-100'
        }`}
      >
      {/* Top Header Bar */}
      <header
        className={`pt-safe pb-2 px-4 border-b flex items-center justify-between gap-4 shrink-0 ${
          isLight
            ? 'bg-white/90 border-zinc-200'
            : 'bg-[#09090B]/95 border-white/[0.06]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <NasaqAppIconBadge sizeClass="w-8 h-8 rounded-lg" accentColor={accentColor} />
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            {copy.brandTitle} - {copy.brandSub}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.downloadApp}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label={
              settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
              isLight
                ? 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                : 'border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Scrollable Main Viewport */}
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {activeTab === 'today' && (
          <TodayView
            blocks={blocks}
            habits={habits}
            settings={settings}
            accentColor={accentColor}
            currentHourFloat={currentHourFloat}
            mioState={mioState}
            celebrateTick={mioCelebrateTick}
            onToggleMioMute={(muted) => updateSettings({ mioMuted: muted })}
            onMioAction={handleMioAction}
            onToggleHabit={handleToggleHabit}
            onOpenAddHabit={() => setAddModalMode('habit')}
            onOpenAddBlock={(hr) => {
              setAddModalDefaultHour(hr ?? 12);
              setAddModalMode('block');
            }}
            onToggleBlockComplete={handleToggleBlockComplete}
            onDeleteBlock={handleDeleteBlock}
            onStartFocusBlock={handleStartFocusBlock}
            rescueActive={rescueActive}
            rescueDelayText={rescueDelayText}
            rescueResult={rescueResult}
            onOpenRescue={() => {
              mioSounds.unlock();
              setRescueActive(true);
            }}
            onChangeRescueDelay={setRescueDelayText}
            onCommitRescue={handleCommitRescue}
            onCancelRescue={handleCancelRescue}
          />
        )}

        {activeTab === 'focus' && (
          <FocusView
            activeBlock={activeFocusBlock}
            todayTasks={todayTasksForFocus}
            presetId={focusPreset}
            phase={focusPhase}
            isOpenWatch={isOpenWatch}
            customMinutes={customFocusMinutes}
            secondsValue={focusSecondsValue}
            totalSeconds={focusTotalSeconds}
            isRunning={focusRunning}
            audioMix={audioMix}
            settings={settings}
            accentColor={accentColor}
            mioState={mioState}
            onToggleMioMute={(muted) => updateSettings({ mioMuted: muted })}
            onMioAction={handleMioAction}
            onSelectPreset={handleSelectPreset}
            onSetCustomMinutes={(mins) => {
              setCustomFocusMinutes(mins);
              if (!isOpenWatch && focusPreset === 'custom') {
                setFocusRunning(false);
                setFocusTotalSeconds(mins * 60);
                setFocusSecondsValue(mins * 60);
              }
            }}
            onToggleOpenWatch={() => {
              setFocusRunning(false);
              setIsOpenWatch((prev) => {
                const next = !prev;
                if (next) {
                  setFocusSecondsValue(0);
                } else {
                  const total = getPresetSeconds(focusPreset, focusPhase, customFocusMinutes);
                  setFocusTotalSeconds(total);
                  setFocusSecondsValue(total);
                }
                return next;
              });
            }}
            onSwitchPhase={handleSwitchPhase}
            onSelectTargetBlock={handleSelectFocusTarget}
            onToggleRun={() => setFocusRunning((r) => !r)}
            onReset={() => {
              setFocusRunning(false);
              setFocusSecondsValue(isOpenWatch ? 0 : focusTotalSeconds);
            }}
            onCompleteSession={handleCompleteFocusSession}
            onOpenZenMode={() => setZenModeOpen(true)}
            onUpdateAudioMix={handleUpdateAudioMix}
            onMuteAudio={handleMuteAudio}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            weeklySlots={weeklySlots}
            deadlines={deadlines}
            settings={settings}
            accentColor={accentColor}
            currentHourFloat={currentHourFloat}
            onOpenAddSlot={(dayIdx) => {
              setScheduleModalDay(dayIdx);
              setScheduleModalMode('slot');
            }}
            onDeleteSlot={(slotId) =>
              updateWeeklySlots(weeklySlots.filter((s) => s.id !== slotId))
            }
            onOpenAddDeadline={() => setScheduleModalMode('deadline')}
            onDeleteDeadline={(dlId) =>
              updateDeadlines(deadlines.filter((d) => d.id !== dlId))
            }
            onOpenSliceDeadline={(dl) => setSliceTargetDeadline(dl)}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            blocks={blocks}
            habits={habits}
            sessions={sessions}
            activityHistory={activityHistory}
            settings={settings}
            accentColor={accentColor}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            accentColor={accentColor}
            isOnline={isOnline}
            storedItemCount={
              blocks.length +
              habits.length +
              sessions.length +
              weeklySlots.length +
              deadlines.length +
              activityHistory.length +
              bridgeEvents.length
            }
            expandedRow={expandedSettingsRow}
            onToggleRow={(row) =>
              setExpandedSettingsRow((prev) => (prev === row ? null : row))
            }
            onUpdateSettings={updateSettings}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetAllData={handleResetAllData}
            onOpenDownloads={() => setShowDownloadModal(true)}
            onOpenQrShare={() => setShowQrModal(true)}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (5 Tabs, RTL order) */}
      <nav
        aria-label="Primary Navigation"
        className={`pb-safe pt-1.5 px-2 border-t shrink-0 ${
          isLight
            ? 'bg-white/95 border-zinc-200'
            : 'bg-[#09090B]/95 border-white/[0.07]'
        }`}
      >
        <div className="max-w-3xl mx-auto grid grid-cols-5 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                  active
                    ? ''
                    : isLight
                      ? 'text-zinc-500 hover:text-zinc-800'
                      : 'text-zinc-400 hover:text-zinc-200'
                }`}
                style={active ? { color: accentColor } : undefined}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Zen Desk Clock Mode Full-Screen OLED Overlay */}
      {zenModeOpen && (
        <ZenClockOverlay
          lang={settings.language}
          timeFormat={settings.timeFormat}
          accentColor={accentColor}
          phase={focusPhase}
          isRunning={focusRunning}
          isOpenWatch={isOpenWatch}
          secondsValue={focusSecondsValue}
          totalSeconds={focusTotalSeconds}
          taskTitle={
            activeFocusBlock
              ? settings.language === 'en' && activeFocusBlock.titleEn
                ? activeFocusBlock.titleEn
                : activeFocusBlock.title
              : copy.focus.noBlockSelected
          }
          audioPlaying={audioPlaying}
          onToggleRun={() => setFocusRunning((r) => !r)}
          onExit={() => setZenModeOpen(false)}
        />
      )}

      {/* Modals */}
      {addModalMode && (
        <BlockModal
          mode={addModalMode}
          defaultHour={addModalDefaultHour}
          lang={settings.language}
          theme={settings.theme}
          accentColor={accentColor}
          onClose={() => setAddModalMode(null)}
          onSaveBlock={(payload: {
            title: string;
            type: BlockType;
            startHour: number;
            durationMinutes: number;
            category: BlockCategory;
          }) => {
            const newBlock: TimeBlock = {
              id: `blk-${Date.now()}`,
              title: payload.title,
              type: payload.type,
              startHour: payload.startHour,
              durationMinutes: payload.durationMinutes,
              completed: false,
              category: payload.category,
              dateKey: getDateKey(),
              createdAt: Date.now(),
            };
            updateBlocks([...blocks, newBlock]);
          }}
          onSaveHabit={(title: string) => {
            const newHabit: Habit = {
              id: `hab-${Date.now()}`,
              title,
              icon: 'sparkles',
              streak: 1,
              completedToday: true,
              lastCompletedDate: getDateKey(),
            };
            updateHabits([...habits, newHabit]);
          }}
        />
      )}

      {scheduleModalMode && (
        <ScheduleModal
          mode={scheduleModalMode}
          defaultDay={scheduleModalDay}
          lang={settings.language}
          theme={settings.theme}
          accentColor={accentColor}
          onClose={() => setScheduleModalMode(null)}
          onSaveSlot={(payload) => {
            const nextSlot: WeeklySlot = {
              id: `wk-${Date.now()}`,
              ...payload,
            };
            updateWeeklySlots([...weeklySlots, nextSlot]);
          }}
          onSaveDeadline={(payload: {
            title: string;
            kind: DeadlineKind;
            dueTimestamp: number;
          }) => {
            const nextDl: DeadlineItem = {
              id: `dl-${Date.now()}`,
              title: payload.title,
              kind: payload.kind,
              dueTimestamp: payload.dueTimestamp,
              createdAt: Date.now(),
            };
            updateDeadlines([...deadlines, nextDl]);
          }}
        />
      )}

      {sliceTargetDeadline && (
        <DeadlineSlicerModal
          deadline={sliceTargetDeadline}
          weeklySlots={weeklySlots}
          blocks={blocks}
          lang={settings.language}
          timeFormat={settings.timeFormat}
          theme={settings.theme}
          accentColor={accentColor}
          onConfirmSlice={handleConfirmSliceDeadline}
          onClose={() => setSliceTargetDeadline(null)}
        />
      )}

      {showDownloadModal && (
        <DownloadModal
          os={os}
          isInstallable={isInstallable}
          lang={settings.language}
          theme={settings.theme}
          accentColor={accentColor}
          onInstallPWA={install}
          onClose={() => setShowDownloadModal(false)}
        />
      )}

      {showQrModal && (
        <QrShareModal
          lang={settings.language}
          theme={settings.theme}
          accentColor={accentColor}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#18181F] border border-pink-500/40 text-white text-xs font-semibold shadow-xl whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
      </div>
    </AppBridgeProvider>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <ErrorBoundary>
      <NasaqShell />
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
    </ErrorBoundary>
  );
}
