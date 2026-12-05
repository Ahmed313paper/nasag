import React from 'react';
import {
  CheckCircle2,
  CloudRain,
  Maximize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
  Waves,
  Wind,
} from 'lucide-react';
import type {
  AppSettings,
  AudioMixLevels,
  FocusPhase,
  FocusPresetId,
  MioBehavioralState,
  TimeBlock,
} from '../types/nasaq';
import { formatTimerMMSS, isAudioMixActive } from '../utils/logic';
import { t } from '../utils/i18n';
import { MioStageCapsule } from './mio/MioStageCapsule';

interface FocusViewProps {
  activeBlock: TimeBlock | null;
  todayTasks: TimeBlock[];
  presetId: FocusPresetId;
  phase: FocusPhase;
  isOpenWatch: boolean;
  customMinutes: number;
  secondsValue: number;
  totalSeconds: number;
  isRunning: boolean;
  audioMix: AudioMixLevels;
  settings: AppSettings;
  accentColor: string;
  mioState: MioBehavioralState;
  onToggleMioMute?: (muted: boolean) => void;
  onMioAction: (chipId: string, targetBlockId?: string) => void;
  onSelectPreset: (preset: FocusPresetId) => void;
  onSetCustomMinutes: (minutes: number) => void;
  onToggleOpenWatch: () => void;
  onSwitchPhase: (phase: FocusPhase) => void;
  onSelectTargetBlock: (block: TimeBlock | null) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onCompleteSession: () => void;
  onOpenZenMode: () => void;
  onUpdateAudioMix: (patch: Partial<AudioMixLevels>) => void;
  onMuteAudio: () => void;
}

export const FocusView: React.FC<FocusViewProps> = ({
  activeBlock,
  todayTasks,
  presetId,
  phase,
  isOpenWatch,
  customMinutes,
  secondsValue,
  totalSeconds,
  isRunning,
  audioMix,
  settings,
  accentColor,
  mioState,
  onToggleMioMute,
  onMioAction,
  onSelectPreset,
  onSetCustomMinutes,
  onToggleOpenWatch,
  onSwitchPhase,
  onSelectTargetBlock,
  onToggleRun,
  onReset,
  onCompleteSession,
  onOpenZenMode,
  onUpdateAudioMix,
  onMuteAudio,
}) => {
  const lang = settings.language;
  const copy = t(lang);
  const isLight = settings.theme === 'light';
  const audioOn = isAudioMixActive(audioMix);

  const ringColor = phase === 'break' ? '#F472B6' : accentColor;
  const progress = isOpenWatch
    ? (secondsValue % 60) / 60
    : totalSeconds > 0
      ? Math.min(1, Math.max(0, (totalSeconds - secondsValue) / totalSeconds))
      : 0;
  const radius = 88;
  const circumference = 2 * Math.PI * radius;

  const blockTitle = activeBlock
    ? lang === 'en' && activeBlock.titleEn
      ? activeBlock.titleEn
      : activeBlock.title
    : copy.focus.noBlockSelected;

  const stateBadgeLabel = !isRunning
    ? copy.focus.phasePaused
    : phase === 'break'
      ? copy.focus.phaseBreak
      : copy.focus.phaseFocus;

  const cardClass = isLight
    ? 'bg-white border-[#E5E7EB] text-[#111827]'
    : 'bg-[#141418] border-white/[0.07] text-zinc-100';
  const mutedText = isLight ? 'text-[#4B5563]' : 'text-zinc-400';

  const channels: Array<{
    key: keyof AudioMixLevels;
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }> = [
    { key: 'rain', label: copy.focus.channels.rain, icon: CloudRain },
    { key: 'brown', label: copy.focus.channels.brown, icon: Waves },
    { key: 'wind', label: copy.focus.channels.wind, icon: Wind },
    { key: 'ambient', label: copy.focus.channels.ambient, icon: Music },
  ];

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-3.5 overflow-y-auto flex flex-col gap-4">
      {settings.mioVisible && (
        <MioStageCapsule
          state={mioState}
          lang={lang}
          theme={settings.theme}
          tone={settings.mioTone}
          accentColor={accentColor}
          mioMuted={settings.mioMuted}
          isFocusRunning={isRunning}
          focusPhase={phase}
          onToggleMute={onToggleMioMute}
          onChipAction={onMioAction}
          compact
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch shrink-0 pb-2">
        {/* Left/Primary Column: Pomodoro & Deep Work Engine */}
        <section
          className={`lg:col-span-7 rounded-3xl border p-5 sm:p-6 flex flex-col items-center text-center justify-between ${cardClass}`}
        >
          {/* Header Row: Mode Status + Zen Desk Clock Toggle */}
          <div className="w-full flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: ringColor }}
              />
              <span style={{ color: ringColor }}>{stateBadgeLabel}</span>
            </div>

            <button
              type="button"
              onClick={onOpenZenMode}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                  : 'border-white/10 text-zinc-200 hover:bg-white/5'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>{copy.focus.zenModeBtn}</span>
            </button>
          </div>

          {/* Preset Selector: 25/5, 50/10, Custom / Open Watch */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            {(
              [
                { id: '25_5', label: copy.focus.preset25 },
                { id: '50_10', label: copy.focus.preset50 },
                { id: 'custom', label: copy.focus.presetCustom },
              ] as Array<{ id: FocusPresetId; label: string }>
            ).map((p) => {
              const selected = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPreset(p.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'text-white'
                      : isLight
                        ? 'bg-[#F6F7FB] border border-[#E5E7EB] text-[#111827] hover:bg-zinc-200/70'
                        : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                  style={selected ? { backgroundColor: ringColor } : undefined}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom / Open Watch Controls when custom is selected */}
          {presetId === 'custom' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 mb-3 text-xs">
              <button
                type="button"
                onClick={onToggleOpenWatch}
                aria-pressed={isOpenWatch}
                className={`min-h-[36px] px-3 py-1 rounded-xl border font-semibold cursor-pointer ${
                  isOpenWatch
                    ? 'text-white border-transparent'
                    : isLight
                      ? 'border-[#E5E7EB] text-[#111827]'
                      : 'border-white/15 text-zinc-300'
                }`}
                style={isOpenWatch ? { backgroundColor: ringColor } : undefined}
              >
                {copy.focus.openWatchLabel}
              </button>

              {!isOpenWatch && (
                <div className="flex items-center gap-2">
                  <span className={mutedText}>{copy.focus.customMinutesLabel}:</span>
                  <input
                    type="search"
                    inputMode="decimal"
                    autoComplete="off"
                    value={String(customMinutes)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onSetCustomMinutes(Math.min(180, Math.max(1, Math.round(val))));
                      }
                    }}
                    className={`w-16 min-h-[36px] px-2 rounded-xl border text-center font-mono-tabular outline-none ${
                      isLight
                        ? 'bg-[#F6F7FB] border-[#E5E7EB] text-[#111827]'
                        : 'bg-[#0B0B0E] border-white/15 text-zinc-100'
                    }`}
                  />
                </div>
              )}
            </div>
          )}

          {/* Active Focus Target Title */}
          <div className="mb-4">
            <span className={`text-xs ${mutedText}`}>{copy.focus.focusingOn} </span>
            <h1 className="text-base sm:text-lg font-bold inline">{blockTitle}</h1>
          </div>

          {/* Radial Progress Circle around Large Countdown Typography */}
          <div className="relative w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center mb-5">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle
                cx="100"
                cy="100"
                r={radius}
                stroke={isLight ? '#E5E7EB' : 'rgba(255,255,255,0.08)'}
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="100"
                cy="100"
                r={radius}
                stroke={ringColor}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`text-4xl sm:text-5xl font-bold font-mono-tabular tracking-tight ${
                  isRunning ? 'animate-pulse' : ''
                }`}
                style={{ color: isRunning ? ringColor : undefined }}
                data-testid="focus-clock"
              >
                {formatTimerMMSS(secondsValue)}
              </span>
              <span className={`text-[11px] mt-1 ${mutedText}`}>
                {isOpenWatch
                  ? copy.focus.openWatchLabel
                  : phase === 'break'
                    ? copy.focus.phaseBreak
                    : copy.focus.phaseFocus}
              </span>
            </div>
          </div>

          {/* Timer Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-3">
            <button
              type="button"
              onClick={onToggleRun}
              className="min-h-[44px] px-5 py-2 rounded-2xl text-white font-semibold text-sm flex items-center gap-2 shadow-sm active:scale-95 transition-transform cursor-pointer"
              style={{ backgroundColor: ringColor }}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{isRunning ? copy.focus.pause : copy.focus.start}</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className={`min-h-[44px] px-4 py-2 rounded-2xl border font-semibold text-sm flex items-center gap-2 cursor-pointer ${
                isLight
                  ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                  : 'border-white/10 text-zinc-200 hover:bg-white/5'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{copy.focus.reset}</span>
            </button>

            {!isOpenWatch && (
              <button
                type="button"
                onClick={() => onSwitchPhase(phase === 'focus' ? 'break' : 'focus')}
                className={`min-h-[44px] px-3.5 py-2 rounded-2xl border text-xs font-semibold cursor-pointer ${
                  isLight
                    ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {phase === 'focus' ? copy.focus.switchBreak : copy.focus.switchFocus}
              </button>
            )}

            <button
              type="button"
              onClick={onCompleteSession}
              className={`min-h-[44px] px-4 py-2 rounded-2xl border font-semibold text-xs flex items-center gap-1.5 cursor-pointer ${
                isLight
                  ? 'border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                  : 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{copy.focus.completeSession}</span>
            </button>
          </div>

          <p className={`text-[11px] ${mutedText}`}>{copy.focus.shortcutsHint}</p>
        </section>

        {/* Right Column: "Focus on This" Today Bridge + Synthetic Ambient Audio Mixer */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* "Focus on This" Today Bridge */}
          <section className={`rounded-2xl border p-4 ${cardClass}`}>
            <div className="flex items-center gap-2 text-sm font-bold mb-2.5">
              <Target className="w-4 h-4" style={{ color: accentColor }} />
              <span>{copy.focus.pickTaskLabel}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSelectTargetBlock(null)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  activeBlock === null
                    ? 'text-white border-transparent'
                    : isLight
                      ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                      : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
                style={activeBlock === null ? { backgroundColor: accentColor } : undefined}
              >
                {copy.focus.noBlockSelected}
              </button>
              {todayTasks.slice(0, 5).map((task) => {
                const title = lang === 'en' && task.titleEn ? task.titleEn : task.title;
                const active = activeBlock?.id === task.id;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTargetBlock(task)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border truncate max-w-[200px] cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : isLight
                          ? 'border-[#E5E7EB] text-[#111827] hover:bg-[#F6F7FB]'
                          : 'border-white/10 text-zinc-300 hover:bg-white/5'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {title}
                  </button>
                );
              })}
            </div>
          </section>

          {/* PWA-Native Web Audio API Synthetic Ambient Audio Mixer */}
          <section
            className={`rounded-2xl border p-4 flex-1 flex flex-col justify-between ${cardClass}`}
            data-testid="ambient-mixer"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Volume2 className="w-4 h-4" style={{ color: accentColor }} />
                  <span>{copy.focus.mixerTitle}</span>
                </h2>

                {audioOn && (
                  <button
                    type="button"
                    onClick={onMuteAudio}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                      isLight
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>{copy.focus.muteAll}</span>
                  </button>
                )}
              </div>
              <p className={`text-[11px] mb-4 ${mutedText}`}>{copy.focus.mixerDesc}</p>

              <div className="flex flex-col gap-3.5">
                {channels.map((ch) => {
                  const Icon = ch.icon;
                  const val = audioMix[ch.key];
                  return (
                    <div key={ch.key} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-semibold">
                          <Icon
                            className="w-3.5 h-3.5"
                            style={{ color: val > 0 ? accentColor : undefined }}
                          />
                          <span>{ch.label}</span>
                        </span>
                        <span className={`font-mono-tabular ${mutedText}`}>{val}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        aria-label={ch.label}
                        value={val}
                        onChange={(e) =>
                          onUpdateAudioMix({ [ch.key]: Number(e.target.value) })
                        }
                        className="w-full h-2 rounded-lg cursor-pointer accent-pink-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
