// Web Audio API procedural sound effects for SakuArcade mini-games

const MUTE_STORAGE_KEY = 'sakuarcade_muted';

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(this.muted));
    } catch {
      // Ignore storage errors
    }
    return this.muted;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(520, 0.06, 'triangle', 0.06);
  }

  playMove() {
    this.tone(360, 0.05, 'sine', 0.05);
  }

  playEat() {
    this.tone(587.33, 0.08, 'triangle', 0.09);
    this.tone(880, 0.1, 'triangle', 0.08, 0.05);
  }

  playBonus() {
    this.tone(659.25, 0.08, 'sine', 0.09);
    this.tone(880, 0.08, 'sine', 0.09, 0.06);
    this.tone(1174.66, 0.14, 'triangle', 0.09, 0.12);
  }

  playFlip() {
    this.tone(440, 0.055, 'sine', 0.05);
  }

  playMatch() {
    this.tone(523.25, 0.09, 'triangle', 0.08);
    this.tone(659.25, 0.12, 'triangle', 0.08, 0.06);
  }

  playMismatch() {
    this.tone(240, 0.09, 'sawtooth', 0.04);
    this.tone(190, 0.12, 'sawtooth', 0.04, 0.06);
  }

  playWhack() {
    this.tone(320, 0.05, 'square', 0.06);
    this.tone(640, 0.07, 'triangle', 0.08, 0.03);
  }

  playBomb() {
    this.tone(150, 0.18, 'sawtooth', 0.08);
    this.tone(95, 0.24, 'square', 0.07, 0.07);
  }

  playWin() {
    this.tone(523.25, 0.1, 'triangle', 0.08);
    this.tone(659.25, 0.1, 'triangle', 0.08, 0.08);
    this.tone(783.99, 0.1, 'triangle', 0.08, 0.16);
    this.tone(1046.5, 0.22, 'triangle', 0.1, 0.24);
  }

  playGameOver() {
    this.tone(349.23, 0.12, 'sawtooth', 0.06);
    this.tone(293.66, 0.12, 'sawtooth', 0.06, 0.11);
    this.tone(220, 0.24, 'sawtooth', 0.06, 0.22);
  }
}

export const soundEngine = new ArcadeSoundEngine();
