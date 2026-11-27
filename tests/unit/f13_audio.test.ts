import { describe, expect, it } from 'vitest';
import { AudioMixer } from '../../src/audio/mixer';
import { generateBiomeTrack, midiToHz } from '../../src/audio/music';
import { SFX_KINDS } from '../../src/audio/sfx';

describe('F13 — Audio procedural', () => {
  it('sequenciador de musica e deterministico por seed, bioma e intensidade de chefe', () => {
    const t1 = generateBiomeTrack('garden', 42, false);
    const t2 = generateBiomeTrack('garden', 42, false);
    expect(t1).toEqual(t2);
    expect(t1.notes.length).toBeGreaterThan(10);

    const boss = generateBiomeTrack('garden', 42, true);
    expect(boss.bpm).toBeGreaterThan(t1.bpm);
    expect(boss.notes).not.toEqual(t1.notes);

    const desert = generateBiomeTrack('desert', 42, false);
    expect(desert.notes).not.toEqual(t1.notes);
    expect(midiToHz(69)).toBeCloseTo(440, 4);
  });

  it('possui ao menos 12 SFX sintetizados e mixer seguro sem AudioContext', () => {
    expect(SFX_KINDS.length).toBeGreaterThanOrEqual(12);
    const mixer = new AudioMixer();
    mixer.setMusicVol(0.25);
    mixer.setSfxVol(0.8);
    expect(mixer.getMusicVol()).toBe(0.25);
    expect(mixer.getSfxVol()).toBe(0.8);
    mixer.setHiddenMuted(true);
    expect(mixer.context).toBeNull();
  });
});
