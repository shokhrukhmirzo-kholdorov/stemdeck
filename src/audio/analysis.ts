// Tempo and key detection for the mashup page. Pure functions, no dependencies:
// essentia.js would do this, but it is AGPL.

const BPM_MIN = 60;
const BPM_MAX = 200;
/** Detected tempos are folded into this range (doubling or halving). */
export const BPM_FOLD_LOW = 70;
export const BPM_FOLD_HIGH = 180;
const HOP = 256;
const FRAME = 1024;
/** At most this much audio is analysed (seconds), from the middle of the song. */
const MAX_ANALYSIS_SECONDS = 120;

export function toMono(left: Float32Array, right: Float32Array): Float32Array {
  const out = new Float32Array(left.length);
  for (let i = 0; i < left.length; i++) out[i] = (left[i] + right[i]) * 0.5;
  return out;
}

/** Sums several stereo stems into one mono signal. */
export function sumToMono(stems: readonly (readonly [Float32Array, Float32Array])[]): Float32Array {
  const n = stems[0]?.[0].length ?? 0;
  const out = new Float32Array(n);
  for (const [l, r] of stems) for (let i = 0; i < n; i++) out[i] += (l[i] + r[i]) * 0.5;
  return out;
}

function middle(signal: Float32Array, sampleRate: number): Float32Array {
  const max = Math.floor(MAX_ANALYSIS_SECONDS * sampleRate);
  if (signal.length <= max) return signal;
  const start = Math.floor((signal.length - max) / 2);
  return signal.subarray(start, start + max);
}

/** Half-wave rectified log-energy difference per hop: peaks at drum hits. */
export function onsetEnvelope(signal: Float32Array): Float32Array {
  const frames = Math.max(0, Math.floor((signal.length - FRAME) / HOP) + 1);
  const env = new Float32Array(frames);
  let prev = 0;
  for (let f = 0; f < frames; f++) {
    let e = 0;
    const off = f * HOP;
    for (let i = 0; i < FRAME; i++) e += signal[off + i] * signal[off + i];
    const le = Math.log1p(1000 * e);
    env[f] = f === 0 ? 0 : Math.max(0, le - prev);
    prev = le;
  }
  let mean = 0;
  for (const v of env) mean += v;
  mean /= env.length || 1;
  for (let f = 0; f < frames; f++) env[f] = Math.max(0, env[f] - mean);
  return env;
}

function autocorrelate(env: Float32Array, maxLag: number): Float32Array {
  const acf = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = lag; i < env.length; i++) s += env[i] * env[i - lag];
    acf[lag] = s / (env.length - lag);
  }
  return acf;
}

function interp(a: Float32Array, x: number): number {
  const i = Math.floor(x);
  if (i + 1 >= a.length) return 0;
  const t = x - i;
  return a[i] * (1 - t) + a[i + 1] * t;
}

export function foldBpm(bpm: number): number {
  let b = bpm;
  while (b > BPM_FOLD_HIGH) b /= 2;
  while (b < BPM_FOLD_LOW) b *= 2;
  return b;
}

/**
 * Tempo in BPM from a (preferably drums-only) mono signal, or null when the
 * signal has no clear pulse. Rounded to 0.1.
 */
export function detectBpm(signal: Float32Array, sampleRate: number): number | null {
  const env = onsetEnvelope(middle(signal, sampleRate));
  const fps = sampleRate / HOP;
  const maxLag = Math.ceil((fps * 60 * 4) / BPM_MIN);
  if (env.length < maxLag * 2) return null;
  const acf = autocorrelate(env, maxLag);
  let best = 0;
  let bestScore = 0;
  for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm += 0.05) {
    const lag = (fps * 60) / bpm;
    let s = 0;
    for (let k = 1; k <= 4; k++) s += interp(acf, lag * k) / k;
    // Mild preference for tempos around 120, to settle double/half ambiguity.
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 1) ** 2);
    const score = s * prior;
    if (score > bestScore) {
      bestScore = score;
      best = bpm;
    }
  }
  if (bestScore <= 0) return null;
  return Math.round(foldBpm(best) * 10) / 10;
}

// ---------- Key ----------

export type Mode = 'major' | 'minor';
export interface Key {
  /** Pitch class of the tonic, 0 = C … 11 = B. */
  tonic: number;
  mode: Mode;
}

export const PITCH_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function keyName(k: Key): string {
  return `${PITCH_NAMES[k.tonic]}${k.mode === 'minor' ? 'm' : ''}`;
}

// Krumhansl-Kessler key profiles.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const FFT_SIZE = 8192;

function fftMagnitudes(frame: Float32Array): Float32Array {
  const n = frame.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = frame[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  const mag = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}

/** 12-bin pitch-class profile summed over up to 64 frames across the signal. */
export function chroma(signal: Float32Array, sampleRate: number): Float64Array {
  const out = new Float64Array(12);
  const frames = Math.floor(signal.length / FFT_SIZE);
  if (frames === 0) return out;
  const step = Math.max(1, Math.floor(frames / 64));
  const pcOfBin = new Int8Array(FFT_SIZE / 2).fill(-1);
  for (let b = 1; b < FFT_SIZE / 2; b++) {
    const f = (b * sampleRate) / FFT_SIZE;
    if (f < 55 || f > 2000) continue;
    const midi = 69 + 12 * Math.log2(f / 440);
    pcOfBin[b] = ((Math.round(midi) % 12) + 12) % 12;
  }
  for (let fr = 0; fr < frames; fr += step) {
    const mag = fftMagnitudes(signal.subarray(fr * FFT_SIZE, (fr + 1) * FFT_SIZE));
    for (let b = 0; b < mag.length; b++) if (pcOfBin[b] >= 0) out[pcOfBin[b]] += mag[b];
  }
  return out;
}

function correlation(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < 12; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= 12;
  mb /= 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Krumhansl-Schmuckler key estimate, or null for silence. */
export function detectKey(signal: Float32Array, sampleRate: number): Key | null {
  const c = chroma(signal, sampleRate);
  if (c.every((v) => v === 0)) return null;
  let best: Key | null = null;
  let bestR = -Infinity;
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = Array.from({ length: 12 }, (_, i) => c[(i + tonic) % 12]);
    for (const [mode, profile] of [['major', MAJOR], ['minor', MINOR]] as const) {
      const r = correlation(rotated, profile);
      if (r > bestR) {
        bestR = r;
        best = { tonic, mode };
      }
    }
  }
  return best;
}

// ---------- Matching ----------

/** Relative-major pitch class, so A minor and C major count as the same key. */
function majorEquivalent(k: Key): number {
  return k.mode === 'minor' ? (k.tonic + 3) % 12 : k.tonic;
}

/** Semitones to shift key `from` so it matches `to`, in -5..+6. */
export function semitoneShift(from: Key, to: Key): number {
  let s = (((majorEquivalent(to) - majorEquivalent(from)) % 12) + 12) % 12;
  if (s > 6) s -= 12;
  return s;
}

/**
 * Playback rate for a song at `fromBpm` to follow `toBpm`, choosing between the
 * plain, double and half tempo whichever needs the least stretch.
 */
export function tempoRatio(fromBpm: number, toBpm: number): number {
  const candidates = [toBpm / fromBpm, (toBpm * 2) / fromBpm, toBpm / 2 / fromBpm];
  return candidates.reduce((a, b) => (Math.abs(Math.log(b)) < Math.abs(Math.log(a)) ? b : a));
}
