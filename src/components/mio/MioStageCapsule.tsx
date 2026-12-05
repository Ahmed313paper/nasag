import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  FocusPhase,
  LanguageCode,
  MioBehavioralState,
  MioTone,
  ThemeMode,
} from '../../types/nasaq';
import { deriveMioMood, getMioMoodLabel, getNextMioTapReaction } from '../../utils/mioMood';
import {
  mioSounds,
  playMioAlert,
  playMioCelebrate,
  playMioSpeak,
  playMioTap,
} from '../../utils/mioSounds';
import { t } from '../../utils/i18n';
import { MioLivePuppet } from './MioLivePuppet';

interface MioStageCapsuleProps {
  state: MioBehavioralState;
  lang: LanguageCode;
  theme: ThemeMode;
  tone: MioTone;
  accentColor: string;
  mioMuted?: boolean;
  isFocusRunning?: boolean;
  focusPhase?: FocusPhase;
  celebrateTick?: number;
  compact?: boolean;
  onToggleMute?: (muted: boolean) => void;
  onChipAction: (chipId: string, targetBlockId?: string) => void;
}

const CELEBRATORY_CHIP_IDS = new Set([
  'confirm_rescue',
  'start_day',
  'reschedule_evening',
  'do_now',
  'start_wind_down',
  'next_block',
  'reward_break',
  'quick_focus',
  'explore_app',
  'add_block',
]);

export const MioStageCapsule: React.FC<MioStageCapsuleProps> = ({
  state,
  lang,
  theme,
  tone,
  accentColor,
  mioMuted,
  isFocusRunning = false,
  focusPhase = 'focus',
  celebrateTick = 0,
  compact = false,
  onToggleMute,
  onChipAction,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';

  const [muted, setMuted] = useState<boolean>(() =>
    typeof mioMuted === 'boolean' ? mioMuted : mioSounds.isMuted()
  );
  const [tapCount, setTapCount] = useState(0);
  const [tapSpeechOverride, setTapSpeechOverride] = useState<string | null>(null);
  const [isReacting, setIsReacting] = useState(false);
  const [isTalking, setIsTalking] = useState(true);
  const [burstKey, setBurstKey] = useState(0);
  const [displayedText, setDisplayedText] = useState('');

  const reactTimerRef = useRef<number | null>(null);
  const tapSpeechTimerRef = useRef<number | null>(null);
  const talkTimerRef = useRef<number | null>(null);
  const prevStateSpeechRef = useRef<string | null>(null);
  const prevTriggerRef = useRef<string | null>(null);
  const prevCelebrateTickRef = useRef<number>(celebrateTick);

  // Sync external mioMuted setting <-> sound engine
  useEffect(() => {
    if (typeof mioMuted === 'boolean') {
      setMuted(mioMuted);
      mioSounds.setMuted(mioMuted);
    }
  }, [mioMuted]);

  const baseSpeech = lang === 'ar' ? state.textAr : state.textEn;
  const activeSpeech = tapSpeechOverride ?? baseSpeech;

  const isTapCelebration = celebrateTick > 0 && isReacting;
  const effectiveMood = deriveMioMood(state, {
    isTapReacting: isReacting || isTapCelebration,
    isFocusRunning,
    focusPhase,
  });

  const triggerTalkingWindow = useCallback(() => {
    if (talkTimerRef.current) window.clearTimeout(talkTimerRef.current);
    setIsTalking(true);
    talkTimerRef.current = window.setTimeout(() => {
      setIsTalking(false);
    }, 1400);
  }, []);

  const triggerHappyBurst = useCallback((durationMs = 1400) => {
    setBurstKey((k) => k + 1);
    setIsReacting(true);
    if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
    reactTimerRef.current = window.setTimeout(() => {
      setIsReacting(false);
    }, durationMs);
  }, []);

  // Initial opening speaking window (1.4s) on mount
  useEffect(() => {
    triggerTalkingWindow();
    return () => {
      if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
      if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
      if (talkTimerRef.current) window.clearTimeout(talkTimerRef.current);
    };
  }, [triggerTalkingWindow]);

  // Typewriter reveal for displayed speech
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !activeSpeech) {
      setDisplayedText(activeSpeech);
      return;
    }

    let idx = 0;
    setDisplayedText('');
    const step = Math.max(1, Math.ceil(activeSpeech.length / 38));
    const interval = window.setInterval(() => {
      idx = Math.min(activeSpeech.length, idx + step);
      setDisplayedText(activeSpeech.slice(0, idx));
      if (idx >= activeSpeech.length) {
        window.clearInterval(interval);
      }
    }, 18);

    return () => window.clearInterval(interval);
  }, [activeSpeech]);

  // Trigger audio cues & 1.4s speaking bounce whenever Mio's message or trigger changes
  useEffect(() => {
    const firstRun = prevStateSpeechRef.current === null;
    const speechChanged = prevStateSpeechRef.current !== baseSpeech;
    const triggerChanged = prevTriggerRef.current !== state.trigger;
    prevStateSpeechRef.current = baseSpeech;
    prevTriggerRef.current = state.trigger;

    if (firstRun) return;

    if (speechChanged || triggerChanged) {
      setTapSpeechOverride(null);
      triggerTalkingWindow();

      if (state.trigger === 'completed') {
        triggerHappyBurst(1100);
        playMioCelebrate();
      } else if (state.trigger === 'rescue' || state.trigger === 'overdue') {
        playMioAlert();
      } else {
        playMioSpeak();
      }
    }
  }, [baseSpeech, state.trigger, triggerHappyBurst, triggerTalkingWindow]);

  // External celebration pulse (e.g., habit checked on Today view)
  useEffect(() => {
    if (celebrateTick === prevCelebrateTickRef.current) return;
    prevCelebrateTickRef.current = celebrateTick;
    if (celebrateTick <= 0) return;

    mioSounds.unlock();
    playMioCelebrate();
    triggerHappyBurst(820);
    triggerTalkingWindow();

    const celebrateMsg =
      lang === 'ar'
        ? 'عمل رائع! أضفت عادة جديدة لسلسلة نجاحك اليوم ✨'
        : 'Awesome! Another streak point locked in today ✨';
    setTapSpeechOverride(celebrateMsg);

    if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
    tapSpeechTimerRef.current = window.setTimeout(() => {
      setTapSpeechOverride(null);
    }, 3400);
  }, [celebrateTick, lang, triggerHappyBurst, triggerTalkingWindow]);

  const handleTapPuppet = () => {
    mioSounds.unlock();
    playMioTap();

    const nextCount = tapCount + 1;
    setTapCount(nextCount);
    setTapSpeechOverride(getNextMioTapReaction(nextCount - 1, lang));
    triggerHappyBurst(1400);
    triggerTalkingWindow();

    if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
    tapSpeechTimerRef.current = window.setTimeout(() => {
      setTapSpeechOverride(null);
    }, 4500);
  };

  const handleChipClick = (chipId: string) => {
    mioSounds.unlock();
    triggerTalkingWindow();

    if (CELEBRATORY_CHIP_IDS.has(chipId)) {
      playMioCelebrate();
      triggerHappyBurst(1400);
    } else {
      playMioSpeak();
    }

    onChipAction(chipId, state.targetBlockId);
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mioSounds.setMuted(nextMuted);
    if (!nextMuted) {
      mioSounds.unlock();
      playMioSpeak();
    }
    onToggleMute?.(nextMuted);
  };

  const moodLabel = getMioMoodLabel(effectiveMood, lang);
  const headerBadge =
    lang === 'ar' ? 'مِيو • رفيقة الوقت' : 'Mio • Time Companion';

  const toneNote =
    tone === 'strict'
      ? lang === 'ar'
        ? 'تركيز'
        : 'Focused'
      : tone === 'playful'
        ? lang === 'ar'
          ? 'لطيفة'
          : 'Playful'
        : null;

  const borderTint =
    effectiveMood === 'alert'
      ? isLight
        ? 'border-rose-300'
        : 'border-rose-500/45'
      : effectiveMood === 'happy'
        ? 'border-pink-500/50'
        : isLight
          ? 'border-[#E5E7EB]'
          : 'border-[#EC4899]/25';

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      aria-label={copy.mio.name}
      data-testid="mio-stage-capsule"
      className={`relative rounded-3xl border ${borderTint} ${
        compact ? 'min-h-[170px] sm:min-h-[174px] p-3.5 sm:p-4' : 'min-h-[170px] sm:min-h-[188px] p-4 sm:p-5'
      } shadow-sm overflow-hidden flex items-center ${
        isLight
          ? 'bg-white text-[#111827]'
          : 'bg-[#111116] text-zinc-100'
      }`}
    >
      <div className="relative z-10 w-full flex items-center gap-3 sm:gap-5">
        {/* Right Side in RTL (Left in LTR): Interactive Animated Puppet Stage */}
        <div className="relative shrink-0 flex items-center justify-center">
          <button
            type="button"
            onClick={handleTapPuppet}
            data-testid="mio-tap-target"
            aria-label={
              lang === 'ar'
                ? 'تفاعل مع مِيو — انقر لتغيير الحالة والتحدث'
                : 'Interact with Mio — tap for a reaction'
            }
            className="relative group flex items-center justify-center rounded-2xl p-0.5 cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-pink-500"
          >
            <MioLivePuppet
              mood={effectiveMood}
              isTalking={isTalking}
              isReacting={isReacting}
              headphonesOn={state.headphonesOn}
              accentColor={accentColor}
              burstKey={burstKey}
              sizeClass="w-[135px] h-[135px] sm:w-[144px] sm:h-[144px]"
            />
          </button>

          {(state.headphonesOn || effectiveMood === 'focus') && (
            <span
              className={`absolute top-1 start-1 w-7 h-7 rounded-full flex items-center justify-center text-white shadow-md border-2 pointer-events-none ${
                isLight ? 'border-white' : 'border-[#111116]'
              }`}
              style={{ backgroundColor: accentColor }}
              title={copy.mio.headphonesBadge}
              data-testid="mio-headphones"
            >
              <Headphones className="w-3.5 h-3.5" />
            </span>
          )}
        </div>

        {/* Left Side in RTL (Right in LTR): Header + Mood + Voice Equalizer + Typewriter Speech + 2 Action Chips + Mute */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 self-stretch py-0.5">
          {/* Top Row: Identity Badge + Live Mood Tag + Voice-Wave Equalizer + Sound Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center flex-wrap gap-1.5 min-w-0">
              <span
                className="inline-flex items-center gap-1 text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap"
                style={{ color: accentColor }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{headerBadge}</span>
              </span>

              <span
                data-testid="mio-mood"
                className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap ${
                  effectiveMood === 'alert'
                    ? isLight
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-rose-500/12 border-rose-500/35 text-rose-300'
                    : isLight
                      ? 'bg-pink-50 border-pink-200 text-pink-700'
                      : 'bg-pink-500/12 border-pink-500/25 text-pink-300'
                }`}
              >
                {moodLabel}
              </span>

              {/* Animated Pink Voice-Wave Equalizer Bars while Mio speaks */}
              {isTalking && (
                <span
                  data-testid="mio-voice-eq"
                  aria-hidden="true"
                  className="inline-flex items-end gap-[2.5px] h-3.5 px-1"
                >
                  <span
                    className="w-[2.5px] h-3 rounded-full mio-voice-bar-1"
                    style={{ backgroundColor: accentColor }}
                  />
                  <span
                    className="w-[2.5px] h-3.5 rounded-full mio-voice-bar-2"
                    style={{ backgroundColor: accentColor }}
                  />
                  <span
                    className="w-[2.5px] h-2.5 rounded-full mio-voice-bar-3"
                    style={{ backgroundColor: accentColor }}
                  />
                </span>
              )}

              {toneNote && (
                <span
                  className={`hidden sm:inline text-[11px] ${
                    isLight ? 'text-[#4B5563]' : 'text-zinc-400'
                  }`}
                >
                  · {toneNote}
                </span>
              )}
            </div>

            {/* Compact Sound Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-pressed={muted}
              aria-label={
                muted
                  ? lang === 'ar'
                    ? 'تشغيل صوت مِيو'
                    : 'Unmute Mio sounds'
                  : lang === 'ar'
                    ? 'كتم صوت مِيو'
                    : 'Mute Mio sounds'
              }
              title={
                muted
                  ? lang === 'ar'
                    ? 'صوت مِيو مكتوم'
                    : 'Mio sounds muted'
                  : lang === 'ar'
                    ? 'صوت مِيو مفعّل'
                    : 'Mio sounds enabled'
              }
              data-testid="mio-mute-btn"
              className={`min-w-[34px] min-h-[34px] w-[34px] h-[34px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isLight
                  ? muted
                    ? 'bg-zinc-100 border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
                    : 'bg-pink-50 border-pink-200 text-pink-600 hover:bg-pink-100'
                  : muted
                    ? 'bg-white/[0.04] border-white/10 text-zinc-500 hover:text-zinc-300'
                    : 'bg-pink-500/12 border-pink-500/30 text-pink-300 hover:bg-pink-500/20'
              }`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Animated Typewriter Speech Bubble */}
          <div
            className={`rounded-2xl border px-3.5 py-2.5 ${
              isLight
                ? 'bg-[#F6F7FB] border-[#E5E7EB] text-[#111827]'
                : 'bg-[#191922] border-white/[0.08] text-white'
            }`}
          >
            <p
              className="text-xs sm:text-sm font-medium leading-relaxed min-h-[2.4em]"
              data-testid="mio-speech"
              data-full-speech={activeSpeech}
            >
              {displayedText}
              {displayedText.length < activeSpeech.length && (
                <span
                  aria-hidden="true"
                  className="inline-block w-1.5 h-3.5 ms-0.5 align-middle rounded-sm animate-pulse"
                  style={{ backgroundColor: accentColor }}
                />
              )}
            </p>
          </div>

          {/* 2 Quick Interactive High-Contrast Action Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {state.chips.map((chip) => {
              const isPrimary = chip.variant === 'primary';
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleChipClick(chip.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    isPrimary
                      ? 'text-white font-bold shadow-sm'
                      : isLight
                        ? 'bg-[#F6F7FB] hover:bg-zinc-200 text-[#111827] border border-[#EC4899]/45'
                        : 'bg-[#1E1E26] hover:bg-[#282834] text-white border border-[#EC4899]/40'
                  }`}
                  style={isPrimary ? { backgroundColor: accentColor } : undefined}
                >
                  {lang === 'ar' ? chip.labelAr : chip.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.section>
  );
};
