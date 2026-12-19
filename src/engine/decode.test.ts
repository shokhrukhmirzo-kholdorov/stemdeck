import { describe, expect, it } from 'vitest';
import { toStereo } from './decode';

describe('toStereo', () => {
  it('duplicates mono into an independent copy', () => {
    const m = new Float32Array([1, 2, 3]);
    const [l, r] = toStereo([m]);
    expect(Array.from(r)).toEqual([1, 2, 3]);
    expect(r).not.toBe(l);
  });
  it('keeps the first two of many channels', () => {
    const a = new Float32Array([1]), b = new Float32Array([2]), c = new Float32Array([3]);
    expect(toStereo([a, b, c])).toEqual([a, b]);
  });
  it('rejects empty input', () => {
    expect(() => toStereo([])).toThrow();
  });
});
