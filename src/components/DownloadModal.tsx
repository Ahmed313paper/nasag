import React from 'react';
import { Download, ExternalLink, Laptop, Share, Smartphone, X } from 'lucide-react';
import type { DetectedOS, LanguageCode, ThemeMode } from '../types/nasaq';
import { t } from '../utils/i18n';

interface DownloadModalProps {
  os: DetectedOS;
  isInstallable: boolean;
  lang: LanguageCode;
  theme: ThemeMode;
  accentColor: string;
  onInstallPWA: () => Promise<boolean>;
  onClose: () => void;
}

const GITHUB_RELEASES_URL = 'https://github.com/Ahmed313paper/project/releases/download/v1.2.0.0/nasag.apk';

export const DownloadModal: React.FC<DownloadModalProps> = ({
  os,
  isInstallable,
  lang,
  theme,
  accentColor,
  onInstallPWA,
  onClose,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';

  const sectionClass = `rounded-2xl border p-4 ${
    isLight
      ? 'bg-zinc-50 border-zinc-200'
      : 'bg-[#0B0B0E] border-white/[0.08]'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modals.downloadTitle}
    >
      <div
        className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border p-5 shadow-2xl max-h-[88dvh] overflow-y-auto ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#141418] border-white/10 text-zinc-100'
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold">{copy.modals.downloadTitle}</h2>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>{copy.modals.downloadSubtitle}</p>
          </div>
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
          {/* Android / HarmonyOS APK */}
          <div
            className={`${sectionClass} ${
              os === 'android' || os === 'harmony' ? 'ring-1 ring-pink-500/60' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 mb-2">
              <Smartphone className="w-4 h-4" style={{ color: accentColor }} />
              <h3 className="text-sm font-bold">{copy.modals.androidSection}</h3>
            </div>
            <p className={`text-xs mb-3 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>{copy.modals.androidDesc}</p>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2"
              style={{ backgroundColor: accentColor }}
            >
              <Download className="w-4 h-4" />
              <span>{copy.modals.androidBtn}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>

          {/* iOS Safari Guide */}
          <div className={`${sectionClass} ${os === 'ios' ? 'ring-1 ring-pink-500/60' : ''}`}>
            <div className="flex items-center gap-2.5 mb-2">
              <Share className="w-4 h-4" style={{ color: accentColor }} />
              <h3 className="text-sm font-bold">{copy.modals.iosSection}</h3>
            </div>
            <div className={`text-xs space-y-1.5 leading-relaxed ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
              <p>{copy.modals.iosStep1}</p>
              <p>{copy.modals.iosStep2}</p>
            </div>
          </div>

          {/* Desktop / Standalone PWA Prompt */}
          <div
            className={`${sectionClass} ${os === 'desktop' ? 'ring-1 ring-pink-500/60' : ''}`}
          >
            <div className="flex items-center gap-2.5 mb-2">
              <Laptop className="w-4 h-4" style={{ color: accentColor }} />
              <h3 className="text-sm font-bold">{copy.modals.desktopSection}</h3>
            </div>
            {isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  const accepted = await onInstallPWA();
                  if (accepted) onClose();
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                <Download className="w-4 h-4" />
                <span>{copy.modals.desktopBtn}</span>
              </button>
            ) : (
              <p className={`text-xs leading-relaxed ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>
                {copy.modals.desktopFallback}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
