import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';
import { StretchPlayer } from './stretch';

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
}

const stemSeconds = (s: StemSet) => s[STEMS[0]][0].length / SAMPLE_RATE;

/** Mashup length: deck B sets the timeline. */
export function mashupDuration(m: MashupSettings): number {
  return stemSeconds(m.b.stems);
}

/**
 * Renders the whole mashup faster than real time in an OfflineAudioContext and
 * returns stereo channels. Same Stretch processing as live playback.
 */
export async function renderMashup(m: MashupSettings): Promise<[Float32Array, Float32Array]> {
  const length = Math.ceil(mashupDuration(m) * SAMPLE_RATE);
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
  await b.play(0);
  if (m.offset >= 0) {
    await a.play(m.offset);
  } else {
    a.seek(-m.offset * m.a.rate);
    await a.play(0);
  }
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}
