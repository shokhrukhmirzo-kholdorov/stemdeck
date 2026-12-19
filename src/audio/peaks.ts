/**
 * Peak amplitude per bucket across all channels, for drawing a waveform.
 * Returns `buckets` values in 0..1 (more if the input is clipped).
 */
export function computePeaks(channels: readonly Float32Array[], buckets: number): Float32Array {
  const out = new Float32Array(Math.max(0, buckets));
  const n = channels[0]?.length ?? 0;
  if (n === 0 || buckets <= 0) return out;
  const step = n / buckets;
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * step);
    const end = Math.min(n, Math.max(start + 1, Math.floor((b + 1) * step)));
    let peak = 0;
    for (const ch of channels) {
      for (let i = start; i < end; i++) {
        const v = ch[i] < 0 ? -ch[i] : ch[i];
        if (v > peak) peak = v;
      }
    }
    out[b] = peak;
  }
  return out;
}
