export class AudioMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicVol = 0.4;
  private sfxVol = 0.7;
  private hiddenMuted = false;
  private unlocked = false;

  init(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyGains();
      } catch {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    return true;
  }

  get context(): AudioContext | null {
    return this.unlocked ? this.ctx : null;
  }

  get musicOut(): GainNode | null {
    return this.musicGain;
  }

  get sfxOut(): GainNode | null {
    return this.sfxGain;
  }

  setMusicVol(v: number): void {
    this.musicVol = Math.max(0, Math.min(1, v));
    this.applyGains();
  }

  setSfxVol(v: number): void {
    this.sfxVol = Math.max(0, Math.min(1, v));
    this.applyGains();
  }

  getMusicVol(): number {
    return this.musicVol;
  }

  getSfxVol(): number {
    return this.sfxVol;
  }

  setHiddenMuted(muted: boolean): void {
    this.hiddenMuted = muted;
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.hiddenMuted ? 0 : 1, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.28, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.45, now, 0.02);
  }
}

export const audioMixer = new AudioMixer();
