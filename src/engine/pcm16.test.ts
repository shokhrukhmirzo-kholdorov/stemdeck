import { describe, expect, it } from 'vitest';
import { decodePcm16, decodeStereo, encodePcm16, encodeStereo } from './pcm16';

describe('pcm16', () => {
  it('round-trips within one Int16 step', () => {
    const src = new Float32Array(1000);
    for (let i = 0; i < src.length; i++) src[i] = Math.sin(i * 0.37) * 0.999;
    const back = decodePcm16(encodePcm16(src));
    let worst = 0;
    for (let i = 0; i < src.length; i++) worst = Math.max(worst, Math.abs(back[i] - src[i]));
    expect(worst).toBeLessThanOrEqual(1 / 32768);
  });

  it('clips out-of-range values and maps the extremes exactly', () => {
    const enc = encodePcm16(new Float32Array([2, -2, 1, -1, 0, NaN]));
    expect(Array.from(enc)).toEqual([32767, -32768, 32767, -32768, 0, 0]);
    expect(Array.from(decodePcm16(enc))).toEqual([1, -1, 1, -1, 0, 0]);
  });

  it('stores stereo as planar L then R', () => {
    const l = new Float32Array([0.5, -0.5, 0.25]);
    const r = new Float32Array([-1, 1, 0]);
    const buf = encodeStereo([l, r]);
    expect(buf.byteLength).toBe(12);
    const [l2, r2] = decodeStereo(buf, 3);
    expect(Array.from(r2)).toEqual([-1, 1, 0]);
    l2.forEach((v, i) => expect(Math.abs(v - l[i])).toBeLessThanOrEqual(1 / 32768));
  });

  it('rejects a buffer of the wrong size', () => {
    expect(() => decodeStereo(new ArrayBuffer(10), 3)).toThrow(/Bad stem size/);
  });
});
