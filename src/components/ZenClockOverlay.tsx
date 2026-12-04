import React, { useEffect, useState } from 'react';
import { Headphones, Minimize2, Pause, Play } from 'lucide-react';
import type { FocusPhase, LanguageCode, TimeFormat } from '../types/nasaq';
import { formatTimerMMSS } from '../utils/logic';
import { t } from '../utils/i18n';

interface ZenClockOverlayProps {
  lang: LanguageCode;
  timeFormat: TimeFormat;
  accentColor: string;
  phase: FocusPhase;
  isRunning: boolean;
  isOpenWatch: boolean;
  secondsValue: number;
  totalSeconds: number;
  taskTitle: string;
  audioPlaying: boolean;
  onToggleRun: () => void;
  onExit: () => void;
}

const MIO_IMAGE_SRC = '/assets/aistudio/1796421048174.jpg_a858964a.jpeg';

export const ZenClockOverlay: React.FC<ZenClockOverlayProps> = ({
  lang,
  timeFormat,
  accentColor,
  phase,
  isRunning,
  isOpenWatch,
  secondsValue,
  totalSeconds,
  taskTitle,
  audioPlaying,
  onToggleRun,
  onExit,
}) => {
  const copy = t(lang);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours24 = now.getHours();
  const displayHour =
    timeFormat === '24h'
      ? String(hours24).padStart(2, '0')
      : String(hours24 % 12 === 0 ? 12 : hours24 % 12).padStart(2, '0');
  const displayMin = String(now.getMinutes()).padStart(2, '0');
  const ampm =
    timeFormat === '12h'
      ? lang === 'ar'
        ? hours24 >= 12
          ? 'م'
          : 'ص'
        : hours24 >= 12
          ? 'PM'
          : 'AM'
      : '';

  const ringColor = phase === 'break' ? '#F472B6' : accentColor;
  const progress = isOpenWatch
    ? ((secondsValue % 60) / 60)
    : totalSeconds > 0
      ? Math.min(1, Math.max(0, secondsValue / totalSeconds))
      : 0;
  const radius = 108;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050507] text-zinc-100 flex flex-col justify-between p-5 sm:p-8 select-none"
      data-testid="zen-desk-clock"
      role="dialog"
      aria-modal="true"
      aria-label={copy.focus.zenModeBtn}
    >
      {/* Top minimal bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: ringColor }}
          />
          <span className="font-semibold text-zinc-200">
            {phase === 'break' ? copy.focus.zenBreakStatus : copy.focus.zenStudyStatus}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[220px] sm:max-w-md">{taskTitle}</span>
        </div>

        <button
          type="button"
          onClick={onExit}
          aria-label={copy.focus.exitZenBtn}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
          <span>{copy.focus.exitZenBtn}</span>
        </button>
      </div>

      {/* Main Landscape / Centered OLED Clock + Thin Visualizer + Cozy Mio */}
      <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-8 sm:gap-14 my-auto">
        {/* Huge Glowing Pink Digit Clock */}
        <div className="text-center sm:text-start">
          <div className="inline-flex items-baseline gap-3">
            <span
              dir="ltr"
              className="font-mono-tabular font-bold leading-none tracking-tight text-6xl sm:text-8xl md:text-9xl"
              style={{
                color: ringColor,
                textShadow: `0 0 36px ${ringColor}55`,
              }}
            >
              {displayHour}:{displayMin}
            </span>
            {ampm && (
              <span className="text-xl sm:text-2xl font-medium text-zinc-400">
                {ampm}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-3">
            {copy.focus.focusingOn} <span className="text-zinc-200 font-semibold">{taskTitle}</span>
          </p>
        </div>

        {/* Thin Circular Remaining Visualizer + Mio Stance */}
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="4"
              fill="none"
            />
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke={ringColor}
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <div className="relative">
              <img
                src={MIO_IMAGE_SRC}
                alt={copy.mio.name}
                referrerPolicy="no-referrer"
                className={`w-20 h-20 rounded-2xl object-cover object-top border border-white/10 transition-opacity ${
                  phase === 'break' ? 'opacity-80' : 'opacity-100'
                }`}
              />
              {audioPlaying && (
                <span
                  className="absolute -top-1.5 -end-1.5 w-6 h-6 rounded-full flex items-center justify-center text-white border border-[#050507]"
                  style={{ backgroundColor: accentColor }}
                >
                  <Headphones className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="text-2xl font-bold font-mono-tabular text-zinc-100">
              {formatTimerMMSS(secondsValue)}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom minimal Play/Pause */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleRun}
          className="min-h-[46px] px-7 py-2.5 rounded-2xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer shadow-lg"
          style={{ backgroundColor: ringColor }}
        >
          {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{isRunning ? copy.focus.pause : copy.focus.start}</span>
        </button>
      </div>
    </div>
  );
};
