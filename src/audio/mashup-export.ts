import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';
import { StretchPlayer } from './stretch';
import { applyFades, type Range } from './timeline';

export type StemSet = Record<StemName, readonly [Float32Array, Float32Array]>;

export interface DeckSettings {
  stems: StemSet;
  gains: Record<StemName, number>;
  rate: number;
  semitones: number;
  volume: number;
}

export interface MashupSettings {
  /** Deck A follows deck B: A is stretched by `a.rate`, B always plays at rate 1. */
  a: DeckSettings;
  b: DeckSettings;
  /** Timeline time (s) at which deck A's first sample plays; may be negative. */
  offset: number;
  /** Part of the timeline to render; whole song when left out. */
  range?: Range;
}

/** Fade at the edges of a rendered section, so a cut does not click (10 ms). */
const FADE_SAMPLES = Math.round(0.01 * SAMPLE_RATE);

const stemSeconds = (s: StemSet) => s[STEMS[0]][0].length / SAMPLE_RATE;

/** Rendered timeline range: deck B sets the timeline. */
export function mashupRange(m: MashupSettings): Range {
  const total = stemSeconds(m.b.stems);
  if (!m.range) return { start: 0, end: total };
  const start = Math.min(Math.max(m.range.start, 0), total);
  return { start, end: Math.min(Math.max(m.range.end, start), total) };
}

/** Length of the rendered mashup in seconds. */
export function mashupDuration(m: MashupSettings): number {
  const r = mashupRange(m);
  return r.end - r.start;
}

/**
 * Renders the mashup (or its `range`) faster than real time in an OfflineAudioContext and
 * returns stereo channels. Same Stretch processing as live playback.
 */
export async function renderMashup(m: MashupSettings): Promise<[Float32Array, Float32Array]> {
  const { start } = mashupRange(m);
  const length = Math.max(1, Math.round(mashupDuration(m) * SAMPLE_RATE));
  const ctx = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const [a, b] = await Promise.all([
    StretchPlayer.create(m.a.stems, { ctx }),
    StretchPlayer.create(m.b.stems, { ctx }),
  ]);
  for (const [p, d] of [[a, m.a], [b, m.b]] as const) {
    for (const s of STEMS) p.setGain(s, d.gains[s], true);
    p.setVolume(d.volume, true);
    p.setSemitones(d.semitones);
  }
  a.setRate(m.a.rate);
  b.seek(start);
  await b.play(0);
  // Deck A's own time at the range start; before its first sample it waits.
  const local = start - m.offset;
  if (local >= 0) {
    a.seek(local * m.a.rate);
    await a.play(0);
  } else {
    await a.play(-local);
  }
  const buf = await ctx.startRendering();
  const out: [Float32Array, Float32Array] = [buf.getChannelData(0), buf.getChannelData(1)];
  if (m.range) applyFades(out, FADE_SAMPLES);
  return out;
}
