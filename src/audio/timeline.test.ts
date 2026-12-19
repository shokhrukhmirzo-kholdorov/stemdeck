import { describe, expect, it } from 'vitest';
import { barBeat, firstDownbeat, type Grid } from './analysis';
import {
  applyFades,
  barCount,
  barLines,
  barSeconds,
  barTime,
  offsetForBars,
  sectionRange,
  snapOffset,
  timeToX,
  xToTime,
} from './timeline';

// 120 BPM: beat 0.5 s, bar 2 s; first downbeat at 0.1 + 2 * 0.5 = 1.1 s.
const B: Grid = { bpm: 120, firstBeat: 0.1, downbeat: 2 };
// 100 BPM: bar 2.4 s; first downbeat at 0.3 s.
const A: Grid = { bpm: 100, firstBeat: 0.3, downbeat: 0 };

describe('bars', () => {
  it('places bar starts on the downbeat grid', () => {
    expect(barSeconds(B)).toBe(2);
    expect(barTime(B, 1)).toBeCloseTo(1.1);
    expect(barTime(B, 5)).toBeCloseTo(9.1);
    expect(barBeat(B, barTime(B, 7))).toEqual({ bar: 7, beat: 1 });
  });

  it('counts bars that start before the end', () => {
    expect(barCount(B, 1.1)).toBe(0);
    expect(barCount(B, 1.2)).toBe(1);
    expect(barCount(B, 9.1)).toBe(4);
    expect(barCount(B, 9.2)).toBe(5);
  });

  it('lists bar lines inside a window, pickup bar included', () => {
    const lines = barLines(B, 0, 6);
    expect(lines.map((l) => l.bar)).toEqual([1, 2, 3]);
    expect(barLines(B, -1, 1.1).map((l) => l.bar)).toEqual([0, 1]);
    expect(lines[2].time).toBeCloseTo(5.1);
  });
});

describe('pixels and time', () => {
  const v = { start: 10, end: 30, width: 400 };
  it('round-trips', () => {
    expect(timeToX(15, v)).toBe(100);
    expect(xToTime(100, v)).toBe(15);
    expect(xToTime(timeToX(23.7, v), v)).toBeCloseTo(23.7);
  });
});

describe('snapOffset', () => {
  it('puts A\'s first downbeat on a bar of B', () => {
    const rate = 1.2;
    for (const o of [-7.3, -0.4, 0, 0.9, 3.3, 12.01]) {
      const s = snapOffset(o, A, B, rate);
      const landing = s + firstDownbeat(A) / rate;
      expect(barBeat(B, landing).beat).toBe(1);
      expect(Math.abs(s - o)).toBeLessThanOrEqual(1 + 1e-9);
      const k = (landing - firstDownbeat(B)) / barSeconds(B);
      expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9);
    }
  });

  it('is idempotent', () => {
    const s = snapOffset(2.2, A, B, 1.2);
    expect(snapOffset(s, A, B, 1.2)).toBeCloseTo(s, 12);
  });
});

describe('offsetForBars', () => {
  it('lines A bar n up with B bar m', () => {
    const rate = 1.2;
    const o = offsetForBars(A, B, rate, 3, 9);
    expect(o + barTime(A, 3) / rate).toBeCloseTo(barTime(B, 9));
  });
});

describe('sectionRange', () => {
  it('whole song without a grid or a length', () => {
    expect(sectionRange(null, 5, 8, 100)).toEqual({ start: 0, end: 100 });
    expect(sectionRange(B, 5, null, 100)).toEqual({ start: 0, end: 100 });
  });

  it('spans whole bars', () => {
    const r = sectionRange(B, 3, 8, 100);
    expect(r.start).toBeCloseTo(5.1);
    expect(r.end - r.start).toBeCloseTo(8 * barSeconds(B));
  });

  it('clamps to the song', () => {
    const r = sectionRange(B, 45, 32, 100);
    expect(r.start).toBeCloseTo(89.1);
    expect(r.end).toBe(100);
    expect(sectionRange(B, 80, 4, 100)).toEqual({ start: 100, end: 100 });
  });
});

describe('applyFades', () => {
  it('ramps the edges and leaves the middle', () => {
    const ch = new Float32Array(100).fill(1);
    applyFades([ch], 10);
    expect(ch[0]).toBe(0);
    expect(ch[99]).toBe(0);
    expect(ch[5]).toBeCloseTo(0.5);
    expect(ch[94]).toBeCloseTo(0.5);
    expect(ch[50]).toBe(1);
  });

  it('copes with a buffer shorter than two fades', () => {
    const ch = new Float32Array(6).fill(1);
    applyFades([ch], 10);
    expect(Array.from(ch).every((x) => x >= 0 && x <= 1)).toBe(true);
  });
});
