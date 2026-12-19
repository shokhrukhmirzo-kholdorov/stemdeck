import { describe, expect, it } from 'vitest';
import { computePeaks } from './peaks';

describe('computePeaks', () => {
  it('takes the loudest sample of any channel per bucket', () => {
    const l = new Float32Array([0.1, -0.5, 0.2, 0.0]);
    const r = new Float32Array([0.0, 0.3, -0.9, 0.4]);
    expect(Array.from(computePeaks([l, r], 2))).toEqual([0.5, Math.fround(0.9)]);
  });

  it('handles more buckets than samples and empty input', () => {
    const p = computePeaks([new Float32Array([1, -1])], 4);
    expect(p.length).toBe(4);
    expect(Array.from(p)).toEqual([1, 1, 1, 1]);
    expect(computePeaks([], 3)).toEqual(new Float32Array(3));
  });
});
