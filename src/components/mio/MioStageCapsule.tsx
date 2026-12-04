import React, { useEffect, useRef, useState } from 'react';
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
  const [isEnteringWave, setIsEnteringWave] = useState(true);
  const [isTalking, setIsTalking] = useState(false);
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

  const triggerTalkingWindow = () => {
    if (talkTimerRef.current) window.clearTimeout(talkTimerRef.current);
    setIsTalking(true);
    talkTimerRef.current = window.setTimeout(() => {
      setIsTalking(false);
    }, 1200);
  };

  // Entrance wave on mount (arm wave only, without overriding active focus/sleep/alert mood)
  useEffect(() => {
    const id = window.setTimeout(() => setIsEnteringWave(false), 900);
    return () => window.clearTimeout(id);
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
      if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
      if (talkTimerRef.current) window.clearTimeout(talkTimerRef.current);
    };
  }, []);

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

  // Trigger audio cues & lip-sync when automated behavioral state changes
  useEffect(() => {
    const firstRun = prevStateSpeechRef.current === null;
    const speechChanged = prevStateSpeechRef.current !== baseSpeech;
    const triggerChanged = prevTriggerRef.current !== state.trigger;
    prevStateSpeechRef.current = baseSpeech;
    prevTriggerRef.current = state.trigger;

    if (firstRun) return;

    if (speechChanged || triggerChanged) {
      // Automated state transition overrides transient tap text so real alerts show immediately
      setTapSpeechOverride(null);
      triggerTalkingWindow();

      if (state.trigger === 'completed') {
        setBurstKey((k) => k + 1);
        setIsReacting(true);
        if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
        reactTimerRef.current = window.setTimeout(() => setIsReacting(false), 1200);
        playMioCelebrate();
      } else if (state.trigger === 'rescue' || state.trigger === 'overdue') {
        playMioAlert();
      } else {
        playMioSpeak();
      }
    }
  }, [baseSpeech, state.trigger]);

  // External celebration pulse (e.g., habit checked on Today view)
  useEffect(() => {
    if (celebrateTick === prevCelebrateTickRef.current) return;
    prevCelebrateTickRef.current = celebrateTick;
    if (celebrateTick <= 0) return;

    mioSounds.unlock();
    playMioCelebrate();
    setBurstKey((k) => k + 1);
    setIsReacting(true);
    triggerTalkingWindow();

    const celebrateMsg =
      lang === 'ar'
        ? 'عمل رائع! أضفت عادة جديدة لسلسلة نجاحك اليوم ✨'
        : 'Awesome! Another streak point locked in today ✨';
    setTapSpeechOverride(celebrateMsg);

    if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
    reactTimerRef.current = window.setTimeout(() => setIsReacting(false), 650);

    if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
    tapSpeechTimerRef.current = window.setTimeout(() => {
      setTapSpeechOverride(null);
    }, 3400);
  }, [celebrateTick, lang]);

  const handleTapPuppet = () => {
    mioSounds.unlock();
    playMioTap();

    const nextCount = tapCount + 1;
    setTapCount(nextCount);
    setTapSpeechOverride(getNextMioTapReaction(nextCount - 1, lang));
    setBurstKey((k) => k + 1);
    setIsReacting(true);
    triggerTalkingWindow();

    if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
    reactTimerRef.current = window.setTimeout(() => {
      setIsReacting(false);
    }, 650);

    if (tapSpeechTimerRef.current) window.clearTimeout(tapSpeechTimerRef.current);
    tapSpeechTimerRef.current = window.setTimeout(() => {
      setTapSpeechOverride(null);
    }, 4500);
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
      ? 'border-amber-500/40'
      : effectiveMood === 'happy'
        ? 'border-pink-500/45'
        : isLight
          ? 'border-pink-300/70'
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
          ? 'bg-gradient-to-br from-white via-pink-50/40 to-white text-zinc-900'
          : 'bg-[#111116] text-zinc-100'
      }`}
    >
      <div className="relative z-10 w-full flex items-center gap-3 sm:gap-5">
        {/* Right Side in RTL (Left in LTR): Interactive Animated Puppet Stage */}
        <div className="relative shrink-0 flex items-center justify-center">

          <button
            type="button"
            onClick={handleTapPuppet}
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
              isReacting={isReacting || isEnteringWave}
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

        {/* Left Side in RTL (Right in LTR): Header + Mood + Typewriter Speech + 2 Action Chips + Mute Corner */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 self-stretch py-0.5">
          {/* Top Row: Identity Badge + Live Mood Tag + Unobtrusive Sound Toggle in Top-End */}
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
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                    : isLight
                      ? 'bg-pink-50 border-pink-200 text-pink-700'
                      : 'bg-pink-500/12 border-pink-500/25 text-pink-300'
                }`}
              >
                {moodLabel}
              </span>

              {toneNote && (
                <span
                  className={`hidden sm:inline text-[11px] ${
                    isLight ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  · {toneNote}
                </span>
              )}
            </div>

            {/* Compact Unobtrusive Sound Toggle (top-left in RTL / top-right in LTR) */}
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
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-zinc-700'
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
                ? 'bg-zinc-50 border-zinc-200 text-zinc-900'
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
                  onClick={() => {
                    mioSounds.unlock();
                    onChipAction(chip.id, state.targetBlockId);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    isPrimary
                      ? 'text-white font-bold shadow-sm'
                      : isLight
                        ? 'bg-[#F4F4F8] hover:bg-zinc-200 text-zinc-900 border border-[#EC4899]/45'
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
