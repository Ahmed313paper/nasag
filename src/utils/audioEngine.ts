import type { AudioMixLevels } from '../types/nasaq';

/**
 * 100% Web Audio API Synthetic Ambient Audio Engine.
 * Zero external audio files, zero streams, zero network requests.
 */
class NasaqAmbientSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private rainGain: GainNode | null = null;
  private brownGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private rainDropTimer: number | null = null;
  private ambientChordTimer: number | null = null;
  private currentLevels: AudioMixLevels = { rain: 0, brown: 0, wind: 0, ambient: 0 };

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, mode: 'pink' | 'brown', seconds = 4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (mode === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.4;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private setupGraph(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. RAIN: Pink noise -> oscillating bandpass filter + random impulse snaps
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = this.createNoiseBuffer(ctx, 'pink', 5);
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1350;
    rainFilter.Q.value = 0.7;

    const rainLfo = ctx.createOscillator();
    rainLfo.frequency.value = 0.18;
    const rainLfoGain = ctx.createGain();
    rainLfoGain.gain.value = 260;
    rainLfo.connect(rainLfoGain);
    rainLfoGain.connect(rainFilter.frequency);
    rainLfo.start();

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSource.start();
    this.rainGain = rainGain;

    // Subtle rain droplet impulse snaps
    this.rainDropTimer = window.setInterval(() => {
      if (!this.ctx || !this.rainGain || this.currentLevels.rain <= 5) return;
      if (Math.random() > 0.45) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const dropGain = this.ctx.createGain();
      osc.type = 'sine';
      const baseFreq = 1800 + Math.random() * 2200;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.035);
      const level = (this.currentLevels.rain / 100) * 0.03;
      dropGain.gain.setValueAtTime(0.0001, now);
      dropGain.gain.exponentialRampToValueAtTime(level, now + 0.006);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      osc.connect(dropGain);
      dropGain.connect(master);
      osc.start(now);
      osc.stop(now + 0.045);
    }, 180);

    // 2. BROWN NOISE: Brownian rumble through warm lowpass filter
    const brownSource = ctx.createBufferSource();
    brownSource.buffer = this.createNoiseBuffer(ctx, 'brown', 5);
    brownSource.loop = true;

    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = 'lowpass';
    brownFilter.frequency.value = 420;

    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    brownSource.connect(brownFilter);
    brownFilter.connect(brownGain);
    brownGain.connect(master);
    brownSource.start();
    this.brownGain = brownGain;

    // 3. NIGHT WIND: LFO-modulated bandpass swell
    const windSource = ctx.createBufferSource();
    windSource.buffer = this.createNoiseBuffer(ctx, 'pink', 5);
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 2.6;

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 240;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
    this.windGain = windGain;

    // 4. AMBIENT TONE: Generative pentatonic sine wave pad progressions
    const ambientGain = ctx.createGain();
    ambientGain.gain.value = 0;
    ambientGain.connect(master);
    this.ambientGain = ambientGain;

    const pentatonicHz = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const triggerPadVoice = () => {
      if (!this.ctx || !this.ambientGain || this.currentLevels.ambient <= 2) return;
      const now = this.ctx.currentTime;
      const freq = pentatonicHz[Math.floor(Math.random() * pentatonicHz.length)];
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14, now + 1.6);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
      osc.connect(env);
      env.connect(ambientGain);
      osc.start(now);
      osc.stop(now + 5.4);
    };

    this.ambientChordTimer = window.setInterval(triggerPadVoice, 2400);
  }

  public updateMix(levels: AudioMixLevels) {
    this.currentLevels = levels;
    const anyActive =
      levels.rain > 0 || levels.brown > 0 || levels.wind > 0 || levels.ambient > 0;
    if (!anyActive && !this.ctx) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.rainGain?.gain.setTargetAtTime((levels.rain / 100) * 0.48, now, 0.08);
    this.brownGain?.gain.setTargetAtTime((levels.brown / 100) * 0.55, now, 0.08);
    this.windGain?.gain.setTargetAtTime((levels.wind / 100) * 0.45, now, 0.08);
    this.ambientGain?.gain.setTargetAtTime((levels.ambient / 100) * 0.45, now, 0.08);
  }

  public stopAll() {
    this.currentLevels = { rain: 0, brown: 0, wind: 0, ambient: 0 };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.rainGain?.gain.setTargetAtTime(0, now, 0.05);
    this.brownGain?.gain.setTargetAtTime(0, now, 0.05);
    this.windGain?.gain.setTargetAtTime(0, now, 0.05);
    this.ambientGain?.gain.setTargetAtTime(0, now, 0.05);
  }

  public dispose() {
    if (this.rainDropTimer) window.clearInterval(this.rainDropTimer);
    if (this.ambientChordTimer) window.clearInterval(this.ambientChordTimer);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

export const nasaqAudioEngine = new NasaqAmbientSynthEngine();
