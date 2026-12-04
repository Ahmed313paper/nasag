/**
 * 100% Offline Web Audio API Kawaii Anime Sound Engine for Mio (مِيو).
 * Zero external audio files, zero network usage, gentle soft sine/triangle tones
 * filtered through a warm low-pass envelope.
 */

const STORAGE_MUTE_KEY = 'nasaq_mio_muted';

class MioSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    this.muted = this.readStoredMute();
  }

  private readStoredMute(): boolean {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(STORAGE_MUTE_KEY) === 'true';
      }
    } catch {
      // ignore storage errors
    }
    return false;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = Boolean(nextMuted);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_MUTE_KEY, String(this.muted));
      }
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  private playSoftNote(
    ctx: AudioContext,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
    wave: OscillatorType = 'sine'
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        startTime + durationSec * 0.8
      );
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, startTime);
    filter.Q.setValueAtTime(0.7, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  /**
   * 1. Cute rising two-note "chirp-boop" (E5 -> A5) when tapping Mio.
   */
  public playMioTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      this.playSoftNote(ctx, 659.25, 698.46, t, 0.09, 0.085, 'triangle'); // E5
      this.playSoftNote(ctx, 880.0, 932.33, t + 0.075, 0.14, 0.09, 'sine'); // A5
    } catch {
      // safe no-op
    }
  }

  /**
   * 2. Cheerful sparkle arpeggio (C5 -> E5 -> G5 -> C6) on completion.
   */
  public playMioCelebrate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playSoftNote(
          ctx,
          freq,
          freq * 1.01,
          t + idx * 0.065,
          idx === notes.length - 1 ? 0.24 : 0.12,
          0.08,
          idx % 2 === 0 ? 'triangle' : 'sine'
        );
      });
    } catch {
      // safe no-op
    }
  }

  /**
   * 3. Ultra-soft subtle bubble-pop chime when Mio speaks a new line.
   */
  public playMioSpeak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      this.playSoftNote(ctx, 540, 720, t, 0.075, 0.04, 'sine');
    } catch {
      // safe no-op
    }
  }

  /**
   * 4. Gentle double-chime attention tone for overdue blocks or rescue prompts.
   */
  public playMioAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      this.playSoftNote(ctx, 587.33, 587.33, t, 0.11, 0.065, 'triangle'); // D5
      this.playSoftNote(ctx, 739.99, 739.99, t + 0.12, 0.16, 0.07, 'sine'); // F#5
    } catch {
      // safe no-op
    }
  }
}

export const mioSounds = new MioSoundEngine();

export const playMioTap = () => mioSounds.playMioTap();
export const playMioCelebrate = () => mioSounds.playMioCelebrate();
export const playMioSpeak = () => mioSounds.playMioSpeak();
export const playMioAlert = () => mioSounds.playMioAlert();
