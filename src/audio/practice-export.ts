import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';
import type { StemSet } from './mashup-export';
import { StretchPlayer, type Loop } from './stretch';
import { mixTake, resampleNearest } from './take';
import { applyFades } from './timeline';

export interface PracticeSettings {
  stems: StemSet;
  gains: Record<StemName, number>;
  rate: number;
  semitones: number;
  reverb: number;
  /** Only this section is rendered when set; otherwise the whole song. */
  loop: Loop | null;
  /** A recorded take mixed over the song; `songStart` is its latency-corrected song position. */
  take?: { samples: Float32Array; sampleRate: number; songStart: number; gain: number };
}

/** Fade at the edges of a rendered section, so a cut does not click (10 ms). */
const FADE_SAMPLES = Math.round(0.01 * SAMPLE_RATE);

/** Source seconds that the render covers (before tempo change). */
export function practiceSourceRange(p: PracticeSettings): { start: number; end: number } {
  const total = p.stems[STEMS[0]][0].length / SAMPLE_RATE;
  if (!p.loop) return { start: 0, end: total };
  const start = Math.min(Math.max(p.loop.start, 0), total);
  return { start, end: Math.min(Math.max(p.loop.end, start), total) };
}

/** Length of the rendered file in seconds: tempo changes the length. */
export function practiceDuration(p: PracticeSettings): number {
  const r = practiceSourceRange(p);
  return (r.end - r.start) / p.rate;
}

/**
 * Renders the practice mix with its tempo, pitch and reverb faster than real time
 * and returns stereo channels. Same processing as live playback.
 */
export async function renderPractice(p: PracticeSettings): Promise<[Float32Array, Float32Array]> {
  const { start } = practiceSourceRange(p);
  const length = Math.max(1, Math.round(practiceDuration(p) * SAMPLE_RATE));
  const ctx = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const player = await StretchPlayer.create(p.stems, { ctx });
  for (const s of STEMS) player.setGain(s, p.gains[s], true);
  player.setSemitones(p.semitones);
  player.setRate(p.rate);
  player.setReverb(p.reverb, true);
  player.seek(start);
  await player.play(0);
  const buf = await ctx.startRendering();
  const out: [Float32Array, Float32Array] = [buf.getChannelData(0), buf.getChannelData(1)];
  if (p.take && p.take.gain > 0) {
    const samples = resampleNearest(p.take.samples, p.take.sampleRate, SAMPLE_RATE);
    mixTake(out, samples, Math.round(((p.take.songStart - start) / p.rate) * SAMPLE_RATE), p.take.gain);
  }
  if (p.loop) applyFades(out, FADE_SAMPLES);
  return out;
}
