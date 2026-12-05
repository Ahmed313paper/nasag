import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  DeadlineKind,
  LanguageCode,
  ThemeMode,
  WeekdayIndex,
  WeeklySlot,
} from '../types/nasaq';
import { getDateKey, validateDeadlineInput, validateTimeBlockInput } from '../utils/logic';
import { t } from '../utils/i18n';

interface ScheduleModalProps {
  mode: 'slot' | 'deadline';
  defaultDay: WeekdayIndex;
  lang: LanguageCode;
  theme: ThemeMode;
  accentColor: string;
  onClose: () => void;
  onSaveSlot: (payload: Omit<WeeklySlot, 'id'>) => void;
  onSaveDeadline: (payload: {
    title: string;
    kind: DeadlineKind;
    dueTimestamp: number;
  }) => void;
}

/**
 * Rule 12 compliant non-<form> modal for adding Weekly Slots or Deadlines
 * using type="search" and inputMode="decimal" to suppress autofill bars.
 */
export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  mode,
  defaultDay,
  lang,
  theme,
  accentColor,
  onClose,
  onSaveSlot,
  onSaveDeadline,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [dayIndex, setDayIndex] = useState<WeekdayIndex>(defaultDay);
  const [hourText, setHourText] = useState('10');
  const [durationText, setDurationText] = useState('90');
  const [slotKind, setSlotKind] = useState<WeeklySlot['kind']>('lecture');

  const [deadlineKind, setDeadlineKind] = useState<DeadlineKind>('exam');
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 3600 * 1000);
    return getDateKey(d);
  });
  const [timeStr, setTimeStr] = useState('09:00');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inputClass = `w-full min-h-[44px] px-3.5 rounded-xl border text-sm outline-none transition-colors ${
    isLight
      ? 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-pink-500'
      : 'bg-[#0B0B0E] border-white/10 text-zinc-100 focus:border-pink-500'
  }`;

  const handleSave = () => {
    if (mode === 'slot') {
      const hr = Number(hourText);
      const dur = Number(durationText);
      const check = validateTimeBlockInput(title, hr, dur);
      if (!check.valid) {
        setErrorMsg(lang === 'ar' ? check.errorAr || null : check.errorEn || null);
        return;
      }
      onSaveSlot({
        dayIndex,
        title: title.trim(),
        location: location.trim() || undefined,
        startHour: hr,
        durationMinutes: dur,
        kind: slotKind,
      });
      onClose();
      return;
    }

    const dlCheck = validateDeadlineInput(title, dateStr, timeStr);
    if (!dlCheck.valid || !dlCheck.timestamp) {
      setErrorMsg(lang === 'ar' ? dlCheck.errorAr || null : dlCheck.errorEn || null);
      return;
    }
    onSaveDeadline({
      title: title.trim(),
      kind: deadlineKind,
      dueTimestamp: dlCheck.timestamp,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'slot' ? copy.modals.addSlotTitle : copy.modals.addDeadlineTitle
      }
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#141418] border-white/10 text-zinc-100'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold">
            {mode === 'slot'
              ? copy.modals.addSlotTitle
              : copy.modals.addDeadlineTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.modals.cancel}
            className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer ${
              isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
              {mode === 'slot'
                ? copy.modals.blockNameLabel
                : copy.modals.deadlineNameLabel}
            </label>
            <input
              type="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              data-form-type="other"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={
                mode === 'slot'
                  ? copy.modals.slotNamePlaceholder
                  : copy.modals.deadlineNamePlaceholder
              }
              className={inputClass}
            />
          </div>

          {mode === 'slot' ? (
            <>
              <div className="grid grid-cols-6 gap-1.5">
                {copy.schedule.weekdays.map((d, idx) => {
                  const active = dayIndex === idx;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDayIndex(idx as WeekdayIndex)}
                      className={`min-h-[36px] rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        active
                          ? 'text-white border-transparent'
                          : isLight
                            ? 'border-zinc-300 text-zinc-700'
                            : 'border-white/10 text-zinc-300'
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(['lecture', 'work', 'homework', 'shift'] as const).map((k) => {
                  const active = slotKind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSlotKind(k)}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'text-white border-transparent'
                          : isLight
                            ? 'border-zinc-300 text-zinc-700'
                            : 'border-white/10 text-zinc-300'
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                    >
                      {copy.schedule.slotKinds[k]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.startHourLabel}
                  </label>
                  <input
                    type="search"
                    inputMode="decimal"
                    autoComplete="off"
                    value={hourText}
                    onChange={(e) => setHourText(e.target.value)}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.durationLabel}
                  </label>
                  <input
                    type="search"
                    inputMode="decimal"
                    autoComplete="off"
                    value={durationText}
                    onChange={(e) => setDurationText(e.target.value)}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                  {copy.modals.slotLocationLabel}
                </label>
                <input
                  type="search"
                  autoComplete="off"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={copy.modals.slotLocationPlaceholder}
                  className={inputClass}
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(['exam', 'assignment', 'event'] as DeadlineKind[]).map((k) => {
                  const active = deadlineKind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setDeadlineKind(k)}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'text-white border-transparent'
                          : isLight
                            ? 'border-zinc-300 text-zinc-700'
                            : 'border-white/10 text-zinc-300'
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                    >
                      {copy.schedule.kinds[k]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.deadlineDateLabel}
                  </label>
                  <input
                    type="search"
                    autoComplete="off"
                    value={dateStr}
                    onChange={(e) => {
                      setDateStr(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="2026-12-20"
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.deadlineTimeLabel}
                  </label>
                  <input
                    type="search"
                    autoComplete="off"
                    value={timeStr}
                    onChange={(e) => {
                      setTimeStr(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="09:00"
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
              </div>
            </>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-rose-400" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 min-h-[44px] rounded-xl text-white font-semibold text-sm cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              {mode === 'slot' ? copy.modals.saveSlot : copy.modals.saveDeadline}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium cursor-pointer ${
                isLight ? 'border-zinc-300 text-zinc-700' : 'border-white/10 text-zinc-300'
              }`}
            >
              {copy.modals.cancel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
