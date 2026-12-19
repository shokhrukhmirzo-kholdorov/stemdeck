// Float32 <-> Int16 PCM. Same mapping as wav.ts, so a saved stem and an
// exported WAV hold identical sample values.

export function encodePcm16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i] || 0));
    out[i] = x < 0 ? x * 0x8000 : x * 0x7fff;
  }
  return out;
}

export function decodePcm16(samples: Int16Array): Float32Array {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    out[i] = v < 0 ? v / 0x8000 : v / 0x7fff;
  }
  return out;
}

/** One stereo stem as a single planar buffer: all of L, then all of R. */
export function encodeStereo([l, r]: [Float32Array, Float32Array]): ArrayBuffer {
  const out = new Int16Array(l.length * 2);
  out.set(encodePcm16(l), 0);
  out.set(encodePcm16(r.length === l.length ? r : r.subarray(0, l.length)), l.length);
  return out.buffer;
}

export function decodeStereo(buf: ArrayBuffer, frames: number): [Float32Array, Float32Array] {
  if (buf.byteLength !== frames * 4) throw new Error(`Bad stem size: ${buf.byteLength} bytes for ${frames} frames`);
  const all = new Int16Array(buf);
  return [decodePcm16(all.subarray(0, frames)), decodePcm16(all.subarray(frames))];
}
