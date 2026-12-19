import { describe, expect, it } from 'vitest';
import { STEMS } from '../engine/constants';
import { defaultMix, effectiveGains, mixStems } from './mix';

describe('effectiveGains', () => {
  it('applies volume and mute', () => {
    const m = defaultMix();
    m.drums.volume = 0.5;
    m.bass.muted = true;
    const g = effectiveGains(m);
    expect(g.drums).toBe(0.5);
    expect(g.bass).toBe(0);
    expect(g.vocals).toBe(1);
  });

  it('lets only soloed stems sound, unless they are muted', () => {
    const m = defaultMix();
    m.vocals.solo = true;
    m.piano.solo = true;
    m.piano.muted = true;
    const g = effectiveGains(m);
    expect(g.vocals).toBe(1);
    expect(g.piano).toBe(0);
    expect(g.drums).toBe(0);
  });
});

describe('mixStems', () => {
  it('sums stems with gains', () => {
    const stems = Object.fromEntries(
      STEMS.map((s, i) => [s, [new Float32Array([i, 1]), new Float32Array([1, -i])] as const]),
    ) as Parameters<typeof mixStems>[0];
    const gains = Object.fromEntries(STEMS.map((s) => [s, s === 'bass' ? 2 : 0])) as Parameters<typeof mixStems>[1];
    const [l, r] = mixStems(stems, gains);
    expect(Array.from(l)).toEqual([2, 2]); // bass is index 1
    expect(Array.from(r)).toEqual([2, -2]);
  });
});
