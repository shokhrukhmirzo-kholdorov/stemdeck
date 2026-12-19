import { firstDownbeat, type Grid } from './analysis';

/** Length of one 4/4 bar in seconds. */
export function barSeconds(grid: Grid): number {
  return (4 * 60) / grid.bpm;
}

/** Time of the start of bar `bar` (1-based; bar 1 starts on the first downbeat). */
export function barTime(grid: Grid, bar: number): number {
  return firstDownbeat(grid) + (bar - 1) * barSeconds(grid);
}

/** Number of bars (from bar 1) that start before `duration`. */
export function barCount(grid: Grid, duration: number): number {
  return Math.max(0, Math.ceil((duration - firstDownbeat(grid)) / barSeconds(grid)));
}

export interface BarLine {
  bar: number;
  time: number;
}

/** Bar starts with from ≤ time ≤ to, in order. Bars before bar 1 (pickup) have bar ≤ 0. */
export function barLines(grid: Grid, from: number, to: number): BarLine[] {
  const sec = barSeconds(grid);
  const fd = firstDownbeat(grid);
  const out: BarLine[] = [];
  for (let k = Math.ceil((from - fd) / sec - 1e-9); ; k++) {
    const time = fd + k * sec;
    if (time > to + 1e-9) break;
    out.push({ bar: k + 1, time });
  }
  return out;
}

/** A visible stretch of the timeline mapped onto `width` pixels. */
export interface View {
  start: number;
  end: number;
  width: number;
}

export function timeToX(t: number, v: View): number {
  return ((t - v.start) / (v.end - v.start)) * v.width;
}

export function xToTime(x: number, v: View): number {
  return v.start + (x / v.width) * (v.end - v.start);
}

/**
 * Moves `offset` by the least amount so that deck A's first downbeat (played
 * at `rateA`) lands on the start of one of B's bars.
 */
export function snapOffset(offset: number, a: Grid, b: Grid, rateA: number): number {
  const sec = barSeconds(b);
  const t = offset + firstDownbeat(a) / rateA;
  const k = Math.round((t - firstDownbeat(b)) / sec);
  return offset + (firstDownbeat(b) + k * sec - t);
}

/** Offset that puts the start of A's bar `barA` on the start of B's bar `barB`. */
export function offsetForBars(a: Grid, b: Grid, rateA: number, barA: number, barB: number): number {
  return barTime(b, barB) - barTime(a, barA) / rateA;
}

export interface Range {
  start: number;
  end: number;
}

/**
 * Timeline range of a section: `bars` bars of B from bar `startBar`, clamped to
 * [0, duration]. Without a grid or with bars = null the whole song.
 */
export function sectionRange(grid: Grid | null, startBar: number, bars: number | null, duration: number): Range {
  if (!grid || bars === null) return { start: 0, end: duration };
  const start = Math.min(Math.max(barTime(grid, startBar), 0), duration);
  const end = Math.min(Math.max(barTime(grid, startBar + bars), start), duration);
  return { start, end };
}

/** Linear fade-in and fade-out of `samples` samples, in place. */
export function applyFades(channels: readonly Float32Array[], samples: number): void {
  for (const ch of channels) {
    const n = Math.min(samples, Math.floor(ch.length / 2));
    for (let i = 0; i < n; i++) {
      const g = i / n;
      ch[i] *= g;
      ch[ch.length - 1 - i] *= g;
    }
  }
}
