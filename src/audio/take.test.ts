import { describe, expect, it } from 'vitest';
import { mixTake, resampleNearest, takeSchedule, takeSongStart, type PracticeTake } from './take';

const SR = 48000;

describe('takeSongStart', () => {
  it('moves the take earlier by the latency, scaled by the recorded rate', () => {
    const take: PracticeTake = { samples: new Float32Array(1), sampleRate: SR, rate: 0.5, songAt: 10 };
    expect(takeSongStart(take, 0)).toBe(10);
    expect(takeSongStart(take, 0.1)).toBeCloseTo(9.95, 10);
  });
});

describe('takeSchedule', () => {
  it('waits for a take that starts later in the song', () => {
    expect(takeSchedule(12, 10, 1, 100, 5)).toEqual({ when: 102, offset: 0 });
    // half speed: two song seconds take four real seconds
    expect(takeSchedule(12, 10, 0.5, 100, 5)).toEqual({ when: 104, offset: 0 });
  });

  it('starts inside a take that is already running', () => {
    const s = takeSchedule(10, 11, 0.5, 100, 5);
    expect(s).toEqual({ when: 100, offset: 2 });
  });

  it('skips a take that is already over', () => {
    expect(takeSchedule(10, 20, 1, 100, 5)).toBeNull();
  });

  it('stops at the loop end', () => {
    expect(takeSchedule(10, 10, 0.5, 100, 30, 14)).toEqual({ when: 100, offset: 0, stopAt: 108 });
  });

  it('skips a take that starts after the loop end', () => {
    expect(takeSchedule(15, 10, 1, 100, 5, 14)).toBeNull();
  });
});

describe('mixTake', () => {
  it('adds a mono take to both channels at an offset', () => {
    const out = [new Float32Array(10), new Float32Array(10).fill(1)];
    mixTake(out, new Float32Array([1, 2, 3]), 4, 0.5);
    expect(Array.from(out[0])).toEqual([0, 0, 0, 0, 0.5, 1, 1.5, 0, 0, 0]);
    expect(Array.from(out[1])).toEqual([1, 1, 1, 1, 1.5, 2, 2.5, 1, 1, 1]);
  });

  it('clips at both edges', () => {
    const out = [new Float32Array(3)];
    mixTake(out, new Float32Array([1, 2, 3, 4, 5]), -1, 1);
    expect(Array.from(out[0])).toEqual([2, 3, 4]);
    const end = [new Float32Array(3)];
    mixTake(end, new Float32Array([1, 2]), 2, 1);
    expect(Array.from(end[0])).toEqual([0, 0, 1]);
  });

  it('lands a recorded click where it was played in a slowed render', () => {
    // A click at song second 3, recorded at rate 0.5 with 20 ms latency, the take
    // starting at song second 2 (raw). Rendering from song second 1 at rate 0.5.
    const rate = 0.5;
    const latency = 0.02;
    const songAt = 2;
    const clickReal = (3 - songAt) / rate + latency; // seconds into the take
    const samples = new Float32Array(SR * 4);
    samples[Math.round(clickReal * SR)] = 1;
    const s0 = takeSongStart({ samples, sampleRate: SR, rate, songAt }, latency);
    const out = [new Float32Array(SR * 8)];
    mixTake(out, samples, Math.round(((s0 - 1) / rate) * SR), 1);
    const expected = Math.round(((3 - 1) / rate) * SR);
    expect(out[0].indexOf(1)).toBe(expected);
  });
});

describe('resampleNearest', () => {
  it('returns the same array at the same rate', () => {
    const a = new Float32Array([1, 2]);
    expect(resampleNearest(a, SR, SR)).toBe(a);
  });

  it('keeps the duration', () => {
    expect(resampleNearest(new Float32Array(441), 44100, 48000).length).toBe(480);
  });
});
