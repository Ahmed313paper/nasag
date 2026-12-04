import type { LanguageCode, TimeFormat, WeekdayIndex, WeeklySlot } from '../types/nasaq';
import { formatDuration, formatHourLabel } from './logic';
import { t } from './i18n';

/**
 * Generates and downloads a high-contrast OLED Dark + Vital Pink PNG timetable card
 * suitable for sharing or setting as a mobile lockscreen background.
 */
export function exportWeeklyScheduleAsPng(
  slots: WeeklySlot[],
  selectedDay: WeekdayIndex,
  lang: LanguageCode,
  timeFormat: TimeFormat,
  accentColor: string
): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const copy = t(lang);
  const isRtl = lang === 'ar';
  const dayName = copy.schedule.weekdays[selectedDay];
  const daySlots = slots
    .filter((s) => s.dayIndex === selectedDay)
    .sort((a, b) => a.startHour - b.startHour);

  // OLED dark background
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top subtle glow
  const grad = ctx.createRadialGradient(540, 140, 40, 540, 140, 620);
  grad.addColorStop(0, `${accentColor}44`);
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 700);

  // Header Banner
  ctx.fillStyle = accentColor;
  roundRect(ctx, 64, 72, 952, 168, 36);
  ctx.fill();

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.font = 'bold 52px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isRtl ? `نَسَق — جدول يوم ${dayName}` : `Nasaq — ${dayName} Schedule`,
    isRtl ? 964 : 116,
    148
  );

  ctx.font = '500 28px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(
    isRtl ? 'منظومة MIVRA • الإصدار V1.1' : 'MIVRA Suite • Version V1.1',
    isRtl ? 964 : 116,
    200
  );

  // Slots list
  let y = 290;
  if (daySlots.length === 0) {
    ctx.fillStyle = '#141418';
    roundRect(ctx, 64, y, 952, 140, 28);
    ctx.fill();
    ctx.fillStyle = '#A1A1AA';
    ctx.textAlign = 'center';
    ctx.font = '500 32px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(copy.schedule.emptyDay, 540, y + 80);
  } else {
    for (const slot of daySlots.slice(0, 6)) {
      ctx.fillStyle = '#141418';
      roundRect(ctx, 64, y, 952, 152, 28);
      ctx.fill();

      ctx.strokeStyle = 'rgba(236, 72, 153, 0.35)';
      ctx.lineWidth = 2;
      roundRect(ctx, 64, y, 952, 152, 28);
      ctx.stroke();

      const title = lang === 'en' && slot.titleEn ? slot.titleEn : slot.title;
      const timeStr = `\u2066${formatHourLabel(slot.startHour, timeFormat, lang)}\u2069`;
      const durStr = `\u2066${formatDuration(slot.durationMinutes, lang)}\u2069`;
      const locStr = slot.location ? ` · \u2066${slot.location}\u2069` : '';
      const timeMeta = `${timeStr} · ${durStr}${locStr}`;

      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillStyle = '#FAFAFA';
      ctx.font = 'bold 34px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(title, isRtl ? 964 : 116, y + 66);

      ctx.fillStyle = '#F472B6';
      ctx.font = '500 24px "IBM Plex Sans Arabic", "IBM Plex Mono", sans-serif';
      ctx.fillText(timeMeta, isRtl ? 964 : 116, y + 114);

      y += 176;
    }
  }

  // Signature Footer
  ctx.fillStyle = '#141418';
  roundRect(ctx, 64, 1270, 952, 100, 28);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E4E4E7';
  ctx.font = 'bold 26px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('نَسَق — Nasaq  •  MIVRA', 540, 1330);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `nasaq-schedule-${selectedDay}.png`;
  link.click();
  return true;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
