import { describe, expect, it } from 'vitest';
import { IMPULSE_SECONDS, PRESETS, PRESET_IDS, impulseResponse, presetFor } from './effects';
import { RATE_MAX, RATE_MIN, SEMITONES_MAX } from './stretch';

const rms = (a: Float32Array, from: number, to: number) => {
  let s = 0;
  for (let i = from; i < to; i++) s += a[i] * a[i];
  return Math.sqrt(s / (to - from));
};

describe('impulseResponse', () => {
  it('is deterministic and has the expected length', () => {
    const [l1, r1] = impulseResponse(8000);
    const [l2, r2] = impulseResponse(8000);
    expect(l1.length).toBe(Math.round(8000 * IMPULSE_SECONDS));
    expect(r1.length).toBe(l1.length);
    expect(l1).toEqual(l2);
    expect(r1).toEqual(r2);
  });

  it('has decorrelated channels within [-1, 1]', () => {
    const [l, r] = impulseResponse(8000);
    expect(l).not.toEqual(r);
    for (const v of l) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  });

  it('decays over time', () => {
    const [l] = impulseResponse(8000);
    const q = l.length / 4;
    expect(rms(l, 0, q)).toBeGreaterThan(rms(l, q, 2 * q) * 2);
    expect(rms(l, q, 2 * q)).toBeGreaterThan(rms(l, 3 * q, 4 * q) * 2);
  });
});

describe('presets', () => {
  it('stay within the player limits', () => {
    for (const id of PRESET_IDS) {
      const p = PRESETS[id];
      expect(p.rate).toBeGreaterThanOrEqual(RATE_MIN);
      expect(p.rate).toBeLessThanOrEqual(RATE_MAX);
      expect(Math.abs(p.semitones)).toBeLessThanOrEqual(SEMITONES_MAX);
      expect(p.reverb).toBeGreaterThanOrEqual(0);
      expect(p.reverb).toBeLessThanOrEqual(1);
    }
  });

  it('presetFor finds each preset and falls back to custom', () => {
    for (const id of PRESET_IDS) {
      const p = PRESETS[id];
      expect(presetFor(p.rate, p.semitones, p.reverb)).toBe(id);
    }
    expect(presetFor(0.75, -2, 0)).toBe('custom');
    expect(presetFor(0.85, -2.8, 0)).toBe('custom');
  });
});
