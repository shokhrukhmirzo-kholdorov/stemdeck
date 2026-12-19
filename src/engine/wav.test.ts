import { describe, expect, it } from 'vitest';
import { encodeWav } from './wav';

describe('encodeWav', () => {
  it('writes a valid 16-bit stereo header and interleaved samples', () => {
    const l = new Float32Array([0, 1, -1]);
    const r = new Float32Array([0.5, -0.5, 2]);
    const v = new DataView(encodeWav([l, r], 44100));
    const tag = (o: number) => String.fromCharCode(...new Uint8Array(v.buffer, o, 4));
    expect(tag(0)).toBe('RIFF');
    expect(tag(8)).toBe('WAVE');
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint32(40, true)).toBe(3 * 2 * 2);
    expect(v.byteLength).toBe(44 + 12);
    expect(v.getInt16(46, true)).toBe(Math.trunc(0.5 * 0x7fff));
    expect(v.getInt16(48, true)).toBe(0x7fff);
    expect(v.getInt16(52, true)).toBe(-0x8000);
    expect(v.getInt16(54, true)).toBe(0x7fff); // clipped
  });
});
