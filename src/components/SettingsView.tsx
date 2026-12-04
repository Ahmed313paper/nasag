import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Clock,
  Database,
  Download,
  FileJson,
  Globe,
  Info,
  Link2,
  Palette,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppBridge } from '../context/AppBridgeContext';
import type {
  AccentTheme,
  AppSettings,
  MioTone,
} from '../types/nasaq';
import { ACCENT_PALETTES } from '../utils/logic';
import { t } from '../utils/i18n';
import { NasaqAppIconBadge, NasaqHourglassMark } from './NasaqLogo';

export type SettingsRowId =
  | 'dataManager'
  | 'backupJson'
  | 'visualAccent'
  | 'mioOptions'
  | 'timeFormat'
  | 'language'
  | 'ecosystemSync'
  | 'downloads'
  | 'updates'
  | 'shareQr'
  | 'about';

interface SettingsViewProps {
  settings: AppSettings;
  accentColor: string;
  isOnline: boolean;
  storedItemCount: number;
  expandedRow: SettingsRowId | null;
  onToggleRow: (row: SettingsRowId) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onResetAllData: () => Promise<void>;
  onOpenDownloads: () => void;
  onOpenQrShare: () => void;
}

const MIVRA_LEAF_SRC =
  '/assets/aistudio/file_00000000a428820a80a922d87790a97c_4476b990.png';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  accentColor,
  isOnline,
  storedItemCount,
  expandedRow,
  onToggleRow,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetAllData,
  onOpenDownloads,
  onOpenQrShare,
}) => {
  const lang = settings.language;
  const copy = t(lang);
  const isLight = settings.theme === 'light';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const { bridgeEvents, simulateEcosystemBooking } = useAppBridge();

  const cardBg = isLight
    ? 'bg-white border-zinc-200 text-zinc-900'
    : 'bg-[#141418] border-white/[0.06] text-zinc-100';
  const dividerColor = isLight ? 'divide-zinc-200' : 'divide-white/[0.06]';
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400';

  const handleCheckUpdate = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      }
    } catch {
      // Offline / no SW registration
    }
    setUpdateMsg(copy.settings.updateDone);
    window.setTimeout(() => setUpdateMsg(null), 3000);
  };

  const renderRow = (
    id: SettingsRowId,
    icon: React.ReactNode,
    title: string,
    valueText: string,
    expandedContent: React.ReactNode
  ) => {
    const isExpanded = expandedRow === id;
    return (
      <div key={id}>
        <button
          type="button"
          onClick={() => onToggleRow(id)}
          aria-expanded={isExpanded}
          className={`w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
            isLight ? 'hover:bg-zinc-50' : 'hover:bg-white/[0.03]'
          }`}
        >
          {/* Right side in RTL: tinted pink icon + title */}
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `rgba(${ACCENT_PALETTES[settings.accent].rgb}, 0.14)`,
                color: accentColor,
              }}
            >
              {icon}
            </span>
            <span className="text-sm font-semibold truncate">{title}</span>
          </div>

          {/* Left side in RTL: value + chevron */}
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs font-medium tabular-nums ${mutedText}`}>
              {valueText}
            </span>
            {isExpanded ? (
              <ChevronDown className={`w-4 h-4 ${mutedText}`} />
            ) : (
              <ChevronLeft
                className={`w-4 h-4 ${mutedText} ${
                  lang === 'en' ? 'rotate-180' : ''
                }`}
              />
            )}
          </div>
        </button>

        {isExpanded && (
          <div
            className={`px-4 pb-4 pt-1 border-t ${
              isLight
                ? 'bg-zinc-50/70 border-zinc-200/70'
                : 'bg-[#0D0D11] border-white/[0.05]'
            }`}
          >
            {expandedContent}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full w-full max-w-3xl mx-auto px-3.5 sm:px-6 py-4 overflow-y-auto flex flex-col gap-4">
      {/* (a) Hero Banner #EC4899 */}
      <section
        className="rounded-3xl p-5 sm:p-6 text-white shadow-md flex items-center justify-between gap-4"
        style={{
          background: `linear-gradient(135deg, ${accentColor} 0%, #db2777 100%)`,
        }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <NasaqHourglassMark className="w-10 h-10 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
              {copy.settings.heroTitle}
            </h1>
            <p className="text-xs sm:text-sm text-white/90 mt-1 truncate">
              {copy.settings.heroSubtitle}
            </p>
          </div>
        </div>
      </section>

      {/* (b) Settings Header + V1.0 & offline status */}
      <div className="flex items-center justify-between px-1">
        <h2 className="text-base font-bold">{copy.settings.headerTitle}</h2>
        <div className={`flex items-center gap-2 text-xs ${mutedText}`}>
          <span className="font-mono-tabular font-semibold">
            {copy.settings.versionBadge}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {isOnline ? copy.settings.onlineBadge : copy.settings.offlineBadge}
          </span>
        </div>
      </div>

      {/* (c) Dark Privacy Card */}
      <section
        className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
          isLight
            ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
            : 'bg-[#101014] border-white/[0.08] text-zinc-100'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `rgba(${ACCENT_PALETTES[settings.accent].rgb}, 0.16)`,
              color: accentColor,
            }}
          >
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-snug">
              {copy.settings.privacyTitle}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
              {copy.settings.privacySub}
            </p>
          </div>
        </div>

        <div className="text-end shrink-0">
          <div
            className="text-lg font-bold font-mono-tabular"
            style={{ color: accentColor }}
            data-testid="stored-item-count"
          >
            {storedItemCount}
          </div>
          <div className="text-[11px] text-zinc-400">
            {copy.settings.itemsStored}
          </div>
        </div>
      </section>

      {/* (d) Group 1: البيانات والتخزين */}
      <div>
        <h3 className={`text-xs font-semibold px-2 mb-2 ${mutedText}`}>
          {copy.settings.groupData}
        </h3>
        <div className={`rounded-2xl border overflow-hidden divide-y ${cardBg} ${dividerColor}`}>
          {renderRow(
            'dataManager',
            <Database className="w-4 h-4" />,
            copy.settings.dataManager,
            `${storedItemCount}`,
            <div className="pt-2 flex flex-col gap-3">
              <p className={`text-xs ${mutedText}`}>{copy.settings.dataManagerDesc}</p>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{copy.settings.resetBtn}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetAllData();
                      setConfirmReset(false);
                    }}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {copy.settings.resetBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-white/10 text-xs cursor-pointer"
                  >
                    {copy.modals.cancel}
                  </button>
                </div>
              )}
            </div>
          )}

          {renderRow(
            'backupJson',
            <FileJson className="w-4 h-4" />,
            copy.settings.backupJson,
            'JSON',
            <div className="pt-2 flex flex-col gap-2.5">
              <p className={`text-xs ${mutedText}`}>{copy.settings.backupJsonDesc}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="min-h-[42px] px-3 py-2 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: accentColor }}
                >
                  <Download className="w-4 h-4" />
                  <span>{copy.settings.exportBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    isLight
                      ? 'border-zinc-300 text-zinc-800 hover:bg-zinc-100'
                      : 'border-white/15 text-zinc-200 hover:bg-white/5'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>{copy.settings.importBtn}</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    await onImportJson(file);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* (e) Group 2: التخصيص وميو */}
      <div>
        <h3 className={`text-xs font-semibold px-2 mb-2 ${mutedText}`}>
          {copy.settings.groupCustom}
        </h3>
        <div className={`rounded-2xl border overflow-hidden divide-y ${cardBg} ${dividerColor}`}>
          {renderRow(
            'visualAccent',
            <Palette className="w-4 h-4" />,
            copy.settings.visualAccent,
            lang === 'ar'
              ? ACCENT_PALETTES[settings.accent].labelAr
              : ACCENT_PALETTES[settings.accent].labelEn,
            <div className="pt-2 grid grid-cols-3 gap-2">
              {(['pink', 'rose', 'fuchsia'] as AccentTheme[]).map((key) => {
                const pal = ACCENT_PALETTES[key];
                const active = settings.accent === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdateSettings({ accent: key })}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      active
                        ? 'border-pink-400 bg-pink-500/15'
                        : isLight
                          ? 'border-zinc-200'
                          : 'border-white/10'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <span className="truncate">
                      {lang === 'ar' ? pal.labelAr : pal.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {renderRow(
            'mioOptions',
            <Sparkles className="w-4 h-4" />,
            copy.settings.mioOptions,
            settings.mioVisible
              ? copy.settings.tones[settings.mioTone]
              : lang === 'ar'
                ? 'مخفية'
                : 'Hidden',
            <div className="pt-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">
                  {copy.settings.mioShowLabel}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.mioVisible}
                  onClick={() =>
                    onUpdateSettings({ mioVisible: !settings.mioVisible })
                  }
                  className="w-12 h-7 rounded-full p-1 transition-colors flex items-center cursor-pointer"
                  style={{
                    backgroundColor: settings.mioVisible
                      ? accentColor
                      : isLight
                        ? '#d4d4d8'
                        : '#27272a',
                    justifyContent: settings.mioVisible ? 'flex-end' : 'flex-start',
                  }}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>

              <div>
                <div className={`text-xs mb-2 ${mutedText}`}>
                  {copy.settings.mioToneLabel}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['calm', 'strict', 'playful'] as MioTone[]).map((tone) => {
                    const active = settings.mioTone === tone;
                    return (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => onUpdateSettings({ mioTone: tone })}
                        className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'text-white border-transparent'
                            : isLight
                              ? 'border-zinc-200 text-zinc-700'
                              : 'border-white/10 text-zinc-300'
                        }`}
                        style={active ? { backgroundColor: accentColor } : undefined}
                      >
                        {copy.settings.tones[tone]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {renderRow(
            'timeFormat',
            <Clock className="w-4 h-4" />,
            copy.settings.timeFormat,
            settings.timeFormat === '12h' ? '12h' : '24h',
            <div className="pt-2 grid grid-cols-2 gap-2">
              {(['12h', '24h'] as const).map((fmt) => {
                const active = settings.timeFormat === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onUpdateSettings({ timeFormat: fmt })}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : isLight
                          ? 'border-zinc-200 text-zinc-700'
                          : 'border-white/10 text-zinc-300'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {fmt === '12h' ? copy.settings.format12 : copy.settings.format24}
                  </button>
                );
              })}
            </div>
          )}

          {renderRow(
            'language',
            <Globe className="w-4 h-4" />,
            copy.settings.language,
            settings.language === 'ar' ? 'العربية' : 'English',
            <div className="pt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'ar' })}
                className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                  settings.language === 'ar'
                    ? 'text-white border-transparent'
                    : isLight
                      ? 'border-zinc-200 text-zinc-700'
                      : 'border-white/10 text-zinc-300'
                }`}
                style={
                  settings.language === 'ar'
                    ? { backgroundColor: accentColor }
                    : undefined
                }
              >
                العربية (RTL)
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'en' })}
                className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                  settings.language === 'en'
                    ? 'text-white border-transparent'
                    : isLight
                      ? 'border-zinc-200 text-zinc-700'
                      : 'border-white/10 text-zinc-300'
                }`}
                style={
                  settings.language === 'en'
                    ? { backgroundColor: accentColor }
                    : undefined
                }
              >
                English (LTR)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* (f) Group 3: النظام والتطبيق */}
      <div>
        <h3 className={`text-xs font-semibold px-2 mb-2 ${mutedText}`}>
          {copy.settings.groupSystem}
        </h3>
        <div className={`rounded-2xl border overflow-hidden divide-y ${cardBg} ${dividerColor}`}>
          {renderRow(
            'ecosystemSync',
            <Link2 className="w-4 h-4" />,
            copy.settings.syncRow,
            bridgeEvents.length > 0
              ? `${bridgeEvents.length}`
              : copy.settings.syncAction,
            <div className="pt-2 flex flex-col gap-2.5">
              <p className={`text-xs ${mutedText}`}>{copy.settings.syncDesc}</p>
              <button
                type="button"
                onClick={() => simulateEcosystemBooking(lang)}
                className="w-full min-h-[42px] px-3 rounded-xl text-white text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                {copy.settings.syncPullBtn}
              </button>
              {bridgeEvents.length === 0 ? (
                <p className={`text-[11px] ${mutedText}`}>{copy.settings.syncEmpty}</p>
              ) : (
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className={`text-[11px] font-semibold ${mutedText}`}>
                    {copy.settings.syncRecentTitle}
                  </div>
                  {bridgeEvents.slice(0, 3).map((ev) => (
                    <div
                      key={ev.id}
                      className={`text-xs rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                        isLight
                          ? 'bg-white border-zinc-200'
                          : 'bg-[#141418] border-white/[0.06]'
                      }`}
                    >
                      <span className="font-medium truncate">{ev.title}</span>
                      <span
                        className="text-[11px] font-semibold shrink-0"
                        style={{ color: accentColor }}
                      >
                        {ev.sourceApp}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {renderRow(
            'downloads',
            <Download className="w-4 h-4" />,
            copy.settings.downloadsRow,
            copy.settings.downloadsAction,
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenDownloads}
                className="w-full min-h-[42px] rounded-xl text-white text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                {copy.modals.downloadTitle}
              </button>
            </div>
          )}

          {renderRow(
            'updates',
            <RefreshCw className="w-4 h-4" />,
            copy.settings.updateRow,
            copy.settings.updateAction,
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCheckUpdate}
                className="w-full min-h-[42px] rounded-xl text-white text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                {copy.settings.updateAction}
              </button>
              {updateMsg && (
                <p className="text-xs text-center font-medium text-emerald-400">
                  {updateMsg}
                </p>
              )}
            </div>
          )}

          {renderRow(
            'shareQr',
            <QrCode className="w-4 h-4" />,
            copy.settings.shareRow,
            copy.settings.shareAction,
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenQrShare}
                className="w-full min-h-[42px] rounded-xl text-white text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                {copy.modals.qrTitle}
              </button>
            </div>
          )}

          {renderRow(
            'about',
            <Info className="w-4 h-4" />,
            copy.settings.aboutRow,
            'MIVRA',
            <p className={`pt-2 text-xs leading-relaxed ${mutedText}`}>
              {copy.settings.aboutText}
            </p>
          )}
        </div>
      </div>

      {/* (g) Signature Footer Card #141418 */}
      <footer
        className={`rounded-2xl border p-4 flex items-center justify-between gap-3 mb-2 ${cardBg}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <NasaqAppIconBadge sizeClass="w-10 h-10 rounded-xl" accentColor={accentColor} />
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">
              {copy.settings.footerVersion}
            </div>
            <div className={`text-[11px] truncate ${mutedText}`}>
              {copy.settings.footerRights}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 bg-[#050507] px-3 py-1.5 rounded-xl border border-white/10">
          <img
            src={MIVRA_LEAF_SRC}
            alt="MIVRA"
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-md object-cover"
          />
          <span className="text-xs font-bold tracking-wider text-white">MIVRA</span>
        </div>
      </footer>
    </div>
  );
};
