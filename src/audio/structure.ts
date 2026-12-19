import { SAMPLE_RATE } from '../engine/constants';
import type { Stems } from '../engine/separator';
import { chroma, sumToMono, type Grid } from './analysis';
import { barCount, barTime } from './timeline';

export type SectionKind = 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro';

export interface Section {
  /** First bar (1-based, bar 1 starts on the first downbeat). */
  startBar: number;
  bars: number;
  /** Repetition group: sections with the same letter sound alike. */
  letter: string;
  kind: SectionKind;
  start: number;
  end: number;
}

/** Sections are built from blocks of this many bars. */
const BLOCK = 4;
/** Checkerboard half-width, in blocks. */
const HALF = 2;
const NOVELTY_MIN = 0.12;
const SAME_GROUP = 0.85;

function normalize(v: Float64Array): Float64Array {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n);
  if (n > 0) for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

function dot(a: Float64Array, b: Float64Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function rms(x: Float32Array): number {
  if (x.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

/**
 * Song sections from a harmonic signal (chords/melody, no drums) and the full
 * mix, on a known bar grid. Blocks of four bars are compared by their bar-by-bar
 * chroma; a checkerboard over that self-similarity (plus energy jumps) marks the
 * boundaries, alike sections share a letter, and the loudest repeated group is
 * the chorus. Approximate by nature: meant as a starting point for a loop.
 */
export function sectionsFromSignals(
  harmonic: Float32Array,
  full: Float32Array,
  sampleRate: number,
  grid: Grid,
): Section[] {
  const duration = full.length / sampleRate;
  const bars = barCount(grid, duration);
  const blocks = Math.floor(bars / BLOCK);
  if (blocks < 2) return [];

  const slice = (x: Float32Array, b0: number, b1: number) =>
    x.subarray(
      Math.max(0, Math.round(barTime(grid, b0) * sampleRate)),
      Math.min(x.length, Math.round(barTime(grid, b1) * sampleRate)),
    );

  // Features per block: four bar chromas side by side, and loudness.
  const feat: Float64Array[] = [];
  const energy: number[] = [];
  for (let k = 0; k < blocks; k++) {
    const v = new Float64Array(12 * BLOCK);
    for (let j = 0; j < BLOCK; j++) {
      const bar = 1 + k * BLOCK + j;
      v.set(normalize(chroma(slice(harmonic, bar, bar + 1), sampleRate)), 12 * j);
    }
    feat.push(normalize(v));
    energy.push(rms(slice(full, 1 + k * BLOCK, 1 + (k + 1) * BLOCK)));
  }
  const sim = feat.map((a) => feat.map((b) => dot(a, b)));
  const logE = energy.map((e) => Math.log(e + 1e-6));

  // Novelty at the start of each block (boundary between block t-1 and t).
  const novelty = new Float64Array(blocks);
  for (let t = 1; t < blocks; t++) {
    const lo = Math.max(0, t - HALF);
    const hi = Math.min(blocks, t + HALF);
    let within = 0;
    let nw = 0;
    let across = 0;
    let na = 0;
    let eL = 0;
    let eR = 0;
    for (let i = lo; i < hi; i++) {
      if (i < t) eL += logE[i];
      else eR += logE[i];
      for (let j = i + 1; j < hi; j++) {
        if (i < t === j < t) {
          within += sim[i][j];
          nw++;
        } else {
          across += sim[i][j];
          na++;
        }
      }
    }
    const w = nw ? within / nw : 1;
    const jump = Math.abs(eR / (hi - t) - eL / (t - lo));
    novelty[t] = w - across / na + 0.25 * jump;
  }

  const cuts = [0];
  for (let t = 1; t < blocks; t++) {
    const peak = novelty[t] >= novelty[t - 1] && (t + 1 >= blocks || novelty[t] >= novelty[t + 1]);
    if (peak && novelty[t] > NOVELTY_MIN) cuts.push(t);
  }
  cuts.push(blocks);

  // Group sections by block-aligned similarity.
  const spans = cuts.slice(0, -1).map((c, i) => ({ from: c, to: cuts[i + 1] }));
  const alike = (a: (typeof spans)[number], b: (typeof spans)[number]) => {
    const n = Math.min(a.to - a.from, b.to - b.from);
    let s = 0;
    for (let i = 0; i < n; i++) s += sim[a.from + i][b.from + i];
    return s / n;
  };
  const group: number[] = [];
  spans.forEach((s, i) => {
    let g = -1;
    let best = SAME_GROUP;
    for (let j = 0; j < i; j++) {
      const v = alike(s, spans[j]);
      if (v > best) {
        best = v;
        g = group[j];
      }
    }
    group.push(g >= 0 ? g : Math.max(-1, ...group) + 1);
  });

  const secEnergy = spans.map((s) => {
    let e = 0;
    for (let k = s.from; k < s.to; k++) e += energy[k];
    return e / (s.to - s.from);
  });
  const meanE = secEnergy.reduce((a, b) => a + b, 0) / secEnergy.length;
  const count = (g: number) => group.filter((x) => x === g).length;

  let chorus = -1;
  let chorusE = -1;
  for (const g of new Set(group)) {
    if (count(g) < 2) continue;
    const idx = group.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0);
    const e = idx.reduce((a, i) => a + secEnergy[i], 0) / idx.length;
    if (e > chorusE) {
      chorusE = e;
      chorus = g;
    }
  }

  const last = spans.length - 1;
  const kinds: SectionKind[] = spans.map((_, i) => {
    const quiet = secEnergy[i] < 0.75 * meanE;
    if (spans.length > 1 && i === 0 && quiet && count(group[i]) === 1) return 'intro';
    if (spans.length > 1 && i === last && quiet && group[i] !== chorus) return 'outro';
    if (group[i] === chorus) return 'chorus';
    if (count(group[i]) >= 2) return 'verse';
    return i === 0 ? 'verse' : 'bridge';
  });

  return spans.map((s, i) => {
    const startBar = 1 + s.from * BLOCK;
    // The last section also takes the bars left over after the final block.
    const n = i === last ? bars - s.from * BLOCK : (s.to - s.from) * BLOCK;
    return {
      startBar,
      bars: n,
      letter: String.fromCharCode(65 + group[i]),
      kind: kinds[i],
      start: barTime(grid, startBar),
      end: Math.min(duration, barTime(grid, startBar + n)),
    };
  });
}

/** Sections of separated stems: harmony from the pitched stems, energy from all. */
export function detectSections(stems: Stems, grid: Grid): Section[] {
  const harmonic = sumToMono([stems.other, stems.vocals, stems.guitar, stems.piano]);
  const full = sumToMono(Object.values(stems));
  return sectionsFromSignals(harmonic, full, SAMPLE_RATE, grid);
}
