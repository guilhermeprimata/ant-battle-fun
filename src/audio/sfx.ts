import { audioMixer } from './mixer';

export const SFX_KINDS = [
  'click',
  'place',
  'upgrade',
  'sell',
  'attack',
  'aoe',
  'kill',
  'crumb',
  'ability',
  'boss',
  'waveClear',
  'queenHit',
  'achievement',
  'swarm',
] as const;

export type SfxKind = (typeof SFX_KINDS)[number];

const lastPlayed: Partial<Record<SfxKind, number>> = {};
const bufferCache = new Map<SfxKind, AudioBuffer>();
let preloadStarted = false;

/** Carrega os 14 efeitos sonoros reais Kenney.nl (CC0) de forma assincrona com fallback WebAudio. */
export function preloadSfxAssets(): void {
  if (preloadStarted || typeof window === 'undefined' || typeof fetch === 'undefined') return;
  const ctx = audioMixer.context;
  if (!ctx) return;
  preloadStarted = true;
  for (const kind of SFX_KINDS) {
    void fetch(`./assets/audio/sfx/${kind}.mp3`)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) bufferCache.set(kind, buf);
      })
      .catch(() => {});
  }
}

const SFX_GAIN: Record<SfxKind, number> = {
  click: 0.55,
  place: 0.72,
  upgrade: 0.65,
  sell: 0.62,
  attack: 0.24,
  aoe: 0.52,
  kill: 0.36,
  crumb: 0.65,
  ability: 0.7,
  boss: 0.85,
  waveClear: 0.72,
  queenHit: 0.75,
  achievement: 0.72,
  swarm: 0.75,
};

function tone(
  ctx: AudioContext,
  out: GainNode,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  gain = 0.25,
  delay = 0,
): void {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(ctx: AudioContext, out: GainNode, dur: number, freq: number, gain = 0.2): void {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (i % 7 === 0 ? 1 : -1) * Math.sin(i * 0.37) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(out);
  src.start();
}

export function playSfx(kind: SfxKind): void {
  const ctx = audioMixer.context;
  const out = audioMixer.sfxOut;
  if (!ctx || !out || audioMixer.getSfxVol() <= 0) return;
  if (!preloadStarted) preloadSfxAssets();

  const now = performance.now();
  const minGap = kind === 'attack' || kind === 'kill' ? 75 : 35;
  if (lastPlayed[kind] !== undefined && now - lastPlayed[kind]! < minGap) return;
  lastPlayed[kind] = now;

  // Toca sample real Kenney.nl CC0 se ja decodificado
  const cached = bufferCache.get(kind);
  if (cached) {
    try {
      const src = ctx.createBufferSource();
      src.buffer = cached;
      // leve variacao organica de pitch em sons repetitivos
      if (kind === 'attack' || kind === 'kill' || kind === 'place') {
        src.playbackRate.value = 0.94 + ((Math.floor(now) % 13) / 100);
      }
      const g = ctx.createGain();
      g.gain.value = SFX_GAIN[kind];
      src.connect(g);
      g.connect(out);
      src.start();
      return;
    } catch {
      // cai no fallback sintetizado abaixo
    }
  }

  // Fallback procedural WebAudio (instantaneo antes do preload ou em testes)
  switch (kind) {
    case 'click':
      tone(ctx, out, 'triangle', 520, 380, 0.045, 0.2);
      break;
    case 'place':
      tone(ctx, out, 'sine', 220, 440, 0.09, 0.28);
      break;
    case 'upgrade':
      tone(ctx, out, 'triangle', 440, 554, 0.08, 0.25, 0);
      tone(ctx, out, 'triangle', 554, 659, 0.1, 0.25, 0.06);
      break;
    case 'sell':
      tone(ctx, out, 'sine', 660, 330, 0.11, 0.22);
      break;
    case 'attack':
      tone(ctx, out, 'square', 360, 180, 0.035, 0.09);
      break;
    case 'aoe':
      noiseBurst(ctx, out, 0.16, 480, 0.28);
      tone(ctx, out, 'sawtooth', 140, 55, 0.16, 0.2);
      break;
    case 'kill':
      tone(ctx, out, 'sine', 420, 740, 0.055, 0.14);
      break;
    case 'crumb':
      tone(ctx, out, 'sine', 784, 1046, 0.08, 0.22, 0);
      tone(ctx, out, 'sine', 1046, 1318, 0.1, 0.22, 0.06);
      break;
    case 'ability':
      noiseBurst(ctx, out, 0.28, 1200, 0.24);
      tone(ctx, out, 'sawtooth', 260, 780, 0.25, 0.2);
      break;
    case 'boss':
      tone(ctx, out, 'sawtooth', 110, 82, 0.4, 0.3, 0);
      tone(ctx, out, 'sawtooth', 138, 98, 0.35, 0.25, 0.12);
      break;
    case 'waveClear':
      tone(ctx, out, 'triangle', 523, 523, 0.09, 0.22, 0);
      tone(ctx, out, 'triangle', 659, 659, 0.09, 0.22, 0.08);
      tone(ctx, out, 'triangle', 784, 784, 0.16, 0.25, 0.16);
      break;
    case 'queenHit':
      tone(ctx, out, 'sawtooth', 160, 70, 0.18, 0.3);
      break;
    case 'achievement':
      [523, 659, 784, 1046].forEach((f, i) => tone(ctx, out, 'triangle', f, f, 0.14, 0.24, i * 0.07));
      break;
    case 'swarm':
      [330, 440, 554, 659, 880].forEach((f, i) => tone(ctx, out, 'sine', f, f * 1.03, 0.22, 0.22, i * 0.06));
      break;
  }
}
