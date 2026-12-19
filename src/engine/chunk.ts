/** Start offsets of fixed-size chunks that cover `n` samples with the given overlap. */
export function planChunks(n: number, seg: number, overlap: number): number[] {
  const step = Math.max(1, Math.round(seg * (1 - overlap)));
  const starts: number[] = [];
  for (let s = 0; s < n; s += step) {
    starts.push(s);
    if (s + seg >= n) break;
  }
  return starts;
}

/** Triangular weights: small at the edges, where the model sees less context. */
export function triangleWindow(seg: number): Float32Array {
  const w = new Float32Array(seg);
  for (let i = 0; i < seg; i++) w[i] = Math.min(i + 1, seg - i);
  return w;
}

/** Copies one chunk of planar stereo audio into a zero-padded [2 * seg] buffer. */
export function fillChunk(
  dst: Float32Array,
  left: Float32Array,
  right: Float32Array,
  start: number,
  seg: number,
): number {
  const len = Math.min(seg, left.length - start);
  dst.fill(0);
  dst.set(left.subarray(start, start + len), 0);
  dst.set(right.subarray(start, start + len), seg);
  return len;
}

/**
 * Weighted overlap-add of model output chunks laid out as [tracks * seg].
 * After all chunks are added, `finish()` divides by the weight sum.
 */
export class OverlapAdd {
  readonly tracks: Float32Array[];
  private readonly wsum: Float32Array;
  private readonly w: Float32Array;
  private readonly seg: number;

  constructor(trackCount: number, n: number, seg: number) {
    this.seg = seg;
    this.w = triangleWindow(seg);
    this.wsum = new Float32Array(n);
    this.tracks = Array.from({ length: trackCount }, () => new Float32Array(n));
  }

  add(data: ArrayLike<number>, start: number, len: number): void {
    const { w, seg } = this;
    for (let k = 0; k < this.tracks.length; k++) {
      const dst = this.tracks[k];
      const off = k * seg;
      for (let i = 0; i < len; i++) dst[start + i] += data[off + i] * w[i];
    }
    for (let i = 0; i < len; i++) this.wsum[start + i] += w[i];
  }

  finish(): Float32Array[] {
    const { wsum } = this;
    for (const t of this.tracks) for (let i = 0; i < t.length; i++) t[i] /= wsum[i] || 1;
    return this.tracks;
  }
}
