import { hashString, Rng } from '../core/math/rng';
import { audioMixer } from './mixer';

export interface NoteEvent {
  step: number;
  midi: number;
  bassMidi: number;
  durSec: number;
  accent: boolean;
}

export interface BiomeTrack {
  biomeId: string;
  bpm: number;
  notes: NoteEvent[];
}

const BIOME_SCALES: Record<string, { root: number; scale: number[]; bpm: number }> = {
  garden: { root: 60, scale: [0, 2, 4, 7, 9, 12], bpm: 112 },
  forest: { root: 57, scale: [0, 2, 3, 5, 7, 10], bpm: 104 },
  desert: { root: 62, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 118 },
  swamp: { root: 55, scale: [0, 2, 3, 6, 7, 9], bpm: 96 },
  city: { root: 60, scale: [0, 3, 5, 6, 7, 10, 12], bpm: 126 },
  jungle: { root: 58, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 122 },
  abyss: { root: 52, scale: [0, 1, 3, 6, 7, 8, 11], bpm: 132 },
};

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Sequenciador deterministico (usado em testes e fallback offline). */
export function generateBiomeTrack(biomeId: string, seed: number, bossActive = false, steps = 32): BiomeTrack {
  const spec = BIOME_SCALES[biomeId] ?? BIOME_SCALES.garden!;
  const bpm = bossActive ? Math.round(spec.bpm * 1.22) : spec.bpm;
  const stepDur = 60 / bpm / 2;
  const rng = new Rng(hashString(`${biomeId}:${seed}:${bossActive ? 'boss' : 'calm'}`));
  const notes: NoteEvent[] = [];
  let cursor = 0;

  for (let i = 0; i < steps; i++) {
    const rest = !bossActive && i % 4 === 3 && rng.next() < 0.45;
    if (!rest) {
      const jump = rng.next() < 0.7 ? (rng.next() < 0.5 ? 1 : -1) : rng.next() < 0.5 ? 2 : -2;
      cursor = Math.max(0, Math.min(spec.scale.length - 1, cursor + jump));
      const deg = spec.scale[cursor]!;
      const oct = bossActive && i % 2 === 0 ? 12 : 0;
      const bassDeg = spec.scale[Math.floor(i / 8) % Math.min(4, spec.scale.length)]!;
      notes.push({
        step: i,
        midi: spec.root + deg + oct,
        bassMidi: spec.root - 12 + bassDeg,
        durSec: stepDur * (bossActive ? 0.75 : 0.9),
        accent: i % 4 === 0 || (bossActive && i % 2 === 0),
      });
    }
  }
  return { biomeId, bpm, notes };
}

type MusicTrackId = 'bgm_garden' | 'bgm_adventure' | 'bgm_boss';

function pickTrackId(biomeId: string, bossActive: boolean): MusicTrackId {
  if (bossActive) return 'bgm_boss';
  if (biomeId === 'garden' || biomeId === 'forest' || biomeId === 'jungle') return 'bgm_garden';
  return 'bgm_adventure';
}

/**
 * Tocador de trilha sonora real CC0 (OpenGameArt: Flowerbed Fields, Happy Adventure, Epic Boss Battle)
 * com troca fluida por bioma/chefe e fallback automatico para o sequenciador procedural.
 */
export class ProceduralMusicPlayer {
  private biomeId = 'garden';
  private bossActive = false;
  private track: BiomeTrack = generateBiomeTrack('garden', 1, false);
  private stepIdx = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private buffers = new Map<MusicTrackId, AudioBuffer>();
  private loading = new Set<MusicTrackId>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeTrackId: MusicTrackId | null = null;

  setContext(biomeId: string, bossActive: boolean): void {
    if (this.biomeId === biomeId && this.bossActive === bossActive) return;
    this.biomeId = biomeId;
    this.bossActive = bossActive;
    this.track = generateBiomeTrack(biomeId, 1, bossActive);
    if (this.running) {
      this.syncRealTrack();
    }
  }

  start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    this.syncRealTrack();
  }

  stop(): void {
    this.running = false;
    this.stopFallbackTimer();
    this.stopRealSource();
  }

  private stopRealSource(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource.disconnect();
      this.activeSource = null;
      this.activeTrackId = null;
    }
  }

  private stopFallbackTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startFallbackTimer(): void {
    if (this.timer || !this.running) return;
    const ms = Math.round((60 / this.track.bpm / 2) * 1000);
    this.timer = setInterval(() => this.tickNote(), ms);
  }

  private syncRealTrack(): void {
    const wanted = pickTrackId(this.biomeId, this.bossActive);
    if (this.activeTrackId === wanted && this.activeSource) return;

    const ctx = audioMixer.context;
    const out = audioMixer.musicOut;
    if (!ctx || !out || typeof fetch === 'undefined') {
      this.startFallbackTimer();
      return;
    }

    const buf = this.buffers.get(wanted);
    if (buf) {
      this.playBufferLoop(wanted, buf);
      return;
    }

    // Inicia carregamento assincrono da faixa CC0
    if (!this.loading.has(wanted)) {
      this.loading.add(wanted);
      void fetch(`./assets/audio/music/${wanted}.mp3`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
        .then((decoded) => {
          this.loading.delete(wanted);
          if (!decoded) {
            this.startFallbackTimer();
            return;
          }
          this.buffers.set(wanted, decoded);
          if (this.running && pickTrackId(this.biomeId, this.bossActive) === wanted) {
            this.playBufferLoop(wanted, decoded);
          }
        })
        .catch(() => {
          this.loading.delete(wanted);
          this.startFallbackTimer();
        });
    }
  }

  private playBufferLoop(id: MusicTrackId, buf: AudioBuffer): void {
    const ctx = audioMixer.context;
    const out = audioMixer.musicOut;
    if (!ctx || !out) return;
    this.stopFallbackTimer();
    this.stopRealSource();
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(out);
      src.start();
      this.activeSource = src;
      this.activeTrackId = id;
    } catch {
      this.startFallbackTimer();
    }
  }

  private tickNote(): void {
    const ctx = audioMixer.context;
    const out = audioMixer.musicOut;
    if (!ctx || !out || audioMixer.getMusicVol() <= 0) return;
    const step = this.stepIdx++ % 32;
    const ev = this.track.notes.find((n) => n.step === step);
    if (!ev) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = this.bossActive ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(midiToHz(ev.midi), now);
    const amp = ev.accent ? 0.18 : 0.11;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + ev.durSec);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + ev.durSec + 0.02);

    if (step % 4 === 0) {
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(midiToHz(ev.bassMidi), now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.22, now + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + ev.durSec * 1.8);
      bass.connect(bg);
      bg.connect(out);
      bass.start(now);
      bass.stop(now + ev.durSec * 1.8 + 0.02);
    }
  }
}

export const musicPlayer = new ProceduralMusicPlayer();
