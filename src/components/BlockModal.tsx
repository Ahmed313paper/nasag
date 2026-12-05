import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { BlockCategory, BlockType, LanguageCode, ThemeMode } from '../types/nasaq';
import { validateTimeBlockInput } from '../utils/logic';
import { t } from '../utils/i18n';

interface BlockModalProps {
  mode: 'block' | 'habit';
  defaultHour: number;
  lang: LanguageCode;
  theme: ThemeMode;
  accentColor: string;
  onClose: () => void;
  onSaveBlock: (payload: {
    title: string;
    type: BlockType;
    startHour: number;
    durationMinutes: number;
    category: BlockCategory;
  }) => void;
  onSaveHabit: (title: string) => void;
}

/**
 * Rule 12: Aggressive Autofill Accessory Bar Suppression
 * Never wraps inputs in <form>. Uses type="search" and inputMode="decimal"
 * with autoComplete="off" to prevent password/credit-card/address accessory bars.
 */
export const BlockModal: React.FC<BlockModalProps> = ({
  mode,
  defaultHour,
  lang,
  theme,
  accentColor,
  onClose,
  onSaveBlock,
  onSaveHabit,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';

  const [title, setTitle] = useState('');
  const [blockType, setBlockType] = useState<BlockType>('flexible');
  const [hourText, setHourText] = useState(String(defaultHour));
  const [durationText, setDurationText] = useState('60');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = () => {
    if (mode === 'habit') {
      if (!title.trim()) {
        setErrorMsg(
          lang === 'ar' ? 'يرجى كتابة اسم العادة' : 'Please enter a habit name'
        );
        return;
      }
      onSaveHabit(title.trim());
      onClose();
      return;
    }

    const parsedHour = Number(hourText);
    const parsedDuration = Number(durationText);
    const check = validateTimeBlockInput(title, parsedHour, parsedDuration);
    if (!check.valid) {
      setErrorMsg(lang === 'ar' ? check.errorAr || null : check.errorEn || null);
      return;
    }

    onSaveBlock({
      title: title.trim(),
      type: blockType,
      startHour: parsedHour,
      durationMinutes: parsedDuration,
      category: blockType === 'fixed' ? 'work' : 'study',
    });
    onClose();
  };

  const inputClass = `w-full min-h-[46px] px-3.5 rounded-xl border text-sm outline-none transition-colors ${
    isLight
      ? 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-pink-500'
      : 'bg-[#0B0B0E] border-white/10 text-zinc-100 focus:border-pink-500'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'block' ? copy.modals.addBlockTitle : copy.modals.addHabitTitle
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
            {mode === 'block'
              ? copy.modals.addBlockTitle
              : copy.modals.addHabitTitle}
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

        <div className="flex flex-col gap-3.5">
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
              {mode === 'block'
                ? copy.modals.blockNameLabel
                : copy.modals.habitNameLabel}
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
                mode === 'block'
                  ? copy.modals.blockNamePlaceholder
                  : copy.modals.habitNamePlaceholder
              }
              className={inputClass}
            />
          </div>

          {mode === 'block' && (
            <>
              <div>
                <div className={`text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                  {copy.modals.blockTypeLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['flexible', 'fixed'] as BlockType[]).map((bt) => {
                    const active = blockType === bt;
                    return (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => setBlockType(bt)}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'text-white border-transparent'
                            : isLight
                              ? 'border-zinc-300 text-zinc-700'
                              : 'border-white/10 text-zinc-300'
                        }`}
                        style={active ? { backgroundColor: accentColor } : undefined}
                      >
                        {bt === 'fixed'
                          ? copy.today.fixedBadge
                          : copy.today.flexibleBadge}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.startHourLabel}
                  </label>
                  <input
                    type="search"
                    inputMode="decimal"
                    autoComplete="off"
                    data-form-type="other"
                    value={hourText}
                    onChange={(e) => {
                      setHourText(e.target.value);
                      setErrorMsg(null);
                    }}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                    {copy.modals.durationLabel}
                  </label>
                  <input
                    type="search"
                    inputMode="decimal"
                    autoComplete="off"
                    data-form-type="other"
                    value={durationText}
                    onChange={(e) => {
                      setDurationText(e.target.value);
                      setErrorMsg(null);
                    }}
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
              className="flex-1 min-h-[46px] rounded-xl text-white font-semibold text-sm cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              {mode === 'block' ? copy.modals.saveBlock : copy.modals.saveHabit}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[46px] px-4 rounded-xl border text-sm font-medium cursor-pointer ${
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
