import { describe, expect, it } from 'vitest';
import { OverlapAdd, fillChunk, planChunks, triangleWindow } from './chunk';

function noise(n: number, seed: number): Float32Array {
  const a = new Float32Array(n);
  let x = seed;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    a[i] = x / 1073741824 - 1;
  }
  return a;
}

describe('planChunks', () => {
  it('covers the whole signal', () => {
    for (const n of [1, 99, 100, 101, 1000, 12345]) {
      const s = planChunks(n, 100, 0.25);
      expect(s[0]).toBe(0);
      expect(s[s.length - 1] + 100).toBeGreaterThanOrEqual(n);
    }
  });
  it('uses a 75% step for 25% overlap', () => {
    expect(planChunks(1000, 100, 0.25).slice(0, 3)).toEqual([0, 75, 150]);
  });
});

describe('triangleWindow', () => {
  it('is symmetric and positive', () => {
    const w = triangleWindow(10);
    expect(Array.from(w)).toEqual([1, 2, 3, 4, 5, 5, 4, 3, 2, 1]);
  });
});

describe('OverlapAdd', () => {
  it('rebuilds the input exactly when the "model" is identity', () => {
    const seg = 128;
    for (const n of [50, 128, 129, 1000, 4096 + 7]) {
      const left = noise(n, 1);
      const right = noise(n, 2);
      const ola = new OverlapAdd(2, n, seg);
      const buf = new Float32Array(2 * seg);
      for (const s of planChunks(n, seg, 0.25)) {
        const len = fillChunk(buf, left, right, s, seg);
        ola.add(buf, s, len);
      }
      const [l, r] = ola.finish();
      for (let i = 0; i < n; i++) {
        expect(l[i]).toBeCloseTo(left[i], 5);
        expect(r[i]).toBeCloseTo(right[i], 5);
      }
    }
  });
});
