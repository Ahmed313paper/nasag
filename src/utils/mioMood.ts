import type { LanguageCode, MioBehavioralState, MioMood } from '../types/nasaq';

export const MIO_SPRITE_SRC = '/assets/aistudio/1796421048174.jpg_a858964a.jpeg';

/**
 * Multi-Expression Sprite Architecture:
 * Each mood slot maps cleanly to its transparent sprite asset (ready to accept
 * dedicated per-expression PNG/JPEG art with 150ms crossfade transitions).
 */
export const MIO_EXPRESSIONS: Record<MioMood, string> = {
  idle: MIO_SPRITE_SRC,
  happy: MIO_SPRITE_SRC,
  alert: MIO_SPRITE_SRC,
  focus: MIO_SPRITE_SRC,
  sleepy: MIO_SPRITE_SRC,
};

export interface MioReactionLine {
  textAr: string;
  textEn: string;
}

export const MIO_TAP_REACTIONS: MioReactionLine[] = [
  {
    textAr: 'أنا هنا معك! لننجز خطوة صغيرة الآن ✨',
    textEn: "I'm right here with you! Let's finish one small step now ✨",
  },
  {
    textAr: 'تركيزك اليوم رائع، استمر! 🩷',
    textEn: 'Your focus today is awesome, keep going! 🩷',
  },
  {
    textAr: 'خطوة هادئة واحدة الآن تساوي ساعة من التوتر لاحقاً.',
    textEn: 'One calm step now saves an hour of stress later.',
  },
  {
    textAr: 'كل كتلة تنجزها تقرّبك من هدفك.. أنا فخورة بك!',
    textEn: "Every block you finish brings you closer—I'm proud of you!",
  },
  {
    textAr: 'تنفس بعمق.. جدولك تحت السيطرة تماماً!',
    textEn: 'Take a deep breath.. your schedule is completely under control!',
  },
  {
    textAr: 'أحسنت! هل نبدأ مؤقت تركيز قصير الآن؟ ⏱️',
    textEn: 'Nice! Ready to launch a quick focus sprint now? ⏱️',
  },
  {
    textAr: 'تذكر شرب القليل من الماء وأنت تواصل العمل 💧',
    textEn: 'Remember to take a sip of water while you keep flowing 💧',
  },
];

export function getNextMioTapReaction(
  tapCount: number,
  lang: LanguageCode
): string {
  const safeIdx = Math.abs(Math.floor(tapCount)) % MIO_TAP_REACTIONS.length;
  const item = MIO_TAP_REACTIONS[safeIdx];
  return lang === 'ar' ? item.textAr : item.textEn;
}

export function deriveMioMood(
  state: MioBehavioralState,
  options: {
    isTapReacting?: boolean;
    isFocusRunning?: boolean;
    focusPhase?: 'focus' | 'break';
  } = {}
): MioMood {
  if (options.isTapReacting) return 'happy';
  if (state.trigger === 'completed') return 'happy';
  if (state.trigger === 'rescue' || state.trigger === 'overdue') return 'alert';
  if (state.trigger === 'audio' || state.headphonesOn || (options.isFocusRunning && options.focusPhase !== 'break')) {
    return 'focus';
  }
  if (options.isFocusRunning && options.focusPhase === 'break') return 'idle';
  if (state.trigger === 'sleep') return 'sleepy';
  return 'idle';
}

export function getMioMoodLabel(mood: MioMood, lang: LanguageCode): string {
  const labels: Record<MioMood, { ar: string; en: string }> = {
    idle: { ar: 'هادئة', en: 'Calm' },
    happy: { ar: 'متحمسة', en: 'Excited' },
    focus: { ar: 'تركيز', en: 'Focus' },
    alert: { ar: 'تنبيه', en: 'Alert' },
    sleepy: { ar: 'سكون', en: 'Sleepy' },
  };
  return lang === 'ar' ? labels[mood].ar : labels[mood].en;
}
