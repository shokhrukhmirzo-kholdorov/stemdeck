/**
 * Trend presets for the practice page ("slowed + reverb", nightcore, sped up)
 * and the synthetic reverb impulse they use. No samples ship with the app:
 * the impulse is seeded noise with an exponential decay, so it is the same
 * in every browser and in tests.
 */

export type PresetId = 'original' | 'slowed' | 'nightcore' | 'spedup';

export interface Preset {
  rate: number;
  semitones: number;
  /** Reverb wet amount, 0..1. */
  reverb: number;
}

export const PRESET_IDS: readonly PresetId[] = ['original', 'slowed', 'nightcore', 'spedup'];

export const PRESETS: Record<PresetId, Preset> = {
  original: { rate: 1, semitones: 0, reverb: 0 },
  slowed: { rate: 0.85, semitones: -2.8, reverb: 0.35 },
  nightcore: { rate: 1.25, semitones: 3.9, reverb: 0 },
  spedup: { rate: 1.15, semitones: 2.4, reverb: 0 },
};

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** The preset these settings match exactly, or 'custom'. */
export function presetFor(rate: number, semitones: number, reverb: number): PresetId | 'custom' {
  for (const id of PRESET_IDS) {
    const p = PRESETS[id];
    if (near(p.rate, rate) && near(p.semitones, semitones) && near(p.reverb, reverb)) return id;
  }
  return 'custom';
}

export const IMPULSE_SECONDS = 2.5;
const IMPULSE_DECAY = 4;

/** Small, fast seeded PRNG (mulberry32); returns values in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stereo decaying noise; each channel has its own seed for width. */
export function impulseResponse(sampleRate: number, seconds = IMPULSE_SECONDS): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const n = Math.max(1, Math.round(sampleRate * seconds));
  const make = (seed: number) => {
    const rand = mulberry32(seed);
    const out = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) out[i] = (rand() * 2 - 1) * Math.pow(1 - i / n, IMPULSE_DECAY);
    return out;
  };
  return [make(1), make(2)];
}

export function createImpulse(ctx: BaseAudioContext): AudioBuffer {
  const [l, r] = impulseResponse(ctx.sampleRate);
  const buf = ctx.createBuffer(2, l.length, ctx.sampleRate);
  buf.copyToChannel(l, 0);
  buf.copyToChannel(r, 1);
  return buf;
}
