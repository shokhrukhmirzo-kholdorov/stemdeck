import { STEMS, type StemName } from '../engine/constants';

export interface StemMix {
  volume: number; // 0..1.5
  muted: boolean;
  solo: boolean;
}

export type MixState = Record<StemName, StemMix>;

export function defaultMix(): MixState {
  const m = {} as MixState;
  for (const s of STEMS) m[s] = { volume: 1, muted: false, solo: false };
  return m;
}

/** Gain each stem plays at: when any stem is soloed, only soloed ones sound. */
export function effectiveGains(mix: MixState): Record<StemName, number> {
  const anySolo = STEMS.some((s) => mix[s].solo);
  const g = {} as Record<StemName, number>;
  for (const s of STEMS) {
    const m = mix[s];
    g[s] = m.muted || (anySolo && !m.solo) ? 0 : m.volume;
  }
  return g;
}

/** Sums stereo stems with the given gains into one stereo pair. */
export function mixStems(
  stems: Record<StemName, readonly [Float32Array, Float32Array]>,
  gains: Record<StemName, number>,
): [Float32Array, Float32Array] {
  const n = stems[STEMS[0]][0].length;
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (const s of STEMS) {
    const g = gains[s];
    if (g === 0) continue;
    const [sl, sr] = stems[s];
    for (let i = 0; i < n; i++) {
      l[i] += sl[i] * g;
      r[i] += sr[i] * g;
    }
  }
  return [l, r];
}
