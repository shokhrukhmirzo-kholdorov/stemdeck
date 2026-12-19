import { describe, expect, it } from 'vitest';
import { crc32, zipStore } from './zip';

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe('zipStore', () => {
  it('writes local headers, a central directory and an end record', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new TextEncoder().encode('hello');
    const zip = concat(zipStore([
      { name: 'a.wav', data: a },
      { name: 'ovoz‘.wav', data: b },
    ]));
    const v = new DataView(zip.buffer);

    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(14, true)).toBe(crc32(a));
    expect(v.getUint32(18, true)).toBe(3);
    expect(Array.from(zip.subarray(35, 38))).toEqual([1, 2, 3]);

    const end = zip.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    const cdOffset = v.getUint32(end + 16, true);
    const cdSize = v.getUint32(end + 12, true);
    expect(cdOffset + cdSize).toBe(end);

    // Second central entry points at the second local header.
    const firstNameLen = v.getUint16(cdOffset + 28, true);
    const second = cdOffset + 46 + firstNameLen;
    expect(v.getUint32(second, true)).toBe(0x02014b50);
    const localOff = v.getUint32(second + 42, true);
    expect(v.getUint32(localOff, true)).toBe(0x04034b50);
    const nameLen = v.getUint16(localOff + 26, true);
    expect(new TextDecoder().decode(zip.subarray(localOff + 30, localOff + 30 + nameLen))).toBe('ovoz‘.wav');
  });
});
