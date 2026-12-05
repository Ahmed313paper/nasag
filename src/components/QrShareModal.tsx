import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, X } from 'lucide-react';
import type { LanguageCode, ThemeMode } from '../types/nasaq';
import { t } from '../utils/i18n';

interface QrShareModalProps {
  lang: LanguageCode;
  theme: ThemeMode;
  accentColor: string;
  onClose: () => void;
}

export const QrShareModal: React.FC<QrShareModalProps> = ({
  lang,
  theme,
  accentColor,
  onClose,
}) => {
  const copy = t(lang);
  const isLight = theme === 'light';
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://nasaq.mivra.app';

  useEffect(() => {
    QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
    })
      .then(setSvgMarkup)
      .catch(() => setSvgMarkup(''));
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modals.qrTitle}
    >
      <div
        className={`w-full max-w-sm rounded-3xl border p-5 text-center shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#141418] border-white/10 text-zinc-100'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold">{copy.modals.qrTitle}</h2>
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

        <div className="mx-auto w-48 h-48 rounded-2xl bg-white p-3 mb-4 flex items-center justify-center">
          {svgMarkup ? (
            <div
              className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <span className="text-xs text-zinc-500">QR</span>
          )}
        </div>

        <p className={`text-xs font-mono-tabular truncate mb-4 ${isLight ? 'text-[#4B5563]' : 'text-zinc-400'}`}>{shareUrl}</p>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full min-h-[44px] rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: accentColor }}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? copy.modals.copied : copy.modals.copyLink}</span>
        </button>
      </div>
    </div>
  );
};
