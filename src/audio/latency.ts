import { startRecording, type Take } from './recorder';

/**
 * Round-trip latency: how long after a click is scheduled on the context clock
 * it shows up in the microphone recording (output + input latency). A take is
 * shifted earlier by this much to line up with the song.
 */
export interface LatencyResult {
  /** Median delay in seconds. */
  latency: number;
  /** Largest minus smallest per-click delay, seconds. */
  spread: number;
  /** Clicks that were found in the recording. */
  found: number;
}

/** How far after a click its echo may arrive (seconds). */
const SEARCH = 0.5;

/**
 * Finds each click's onset in `take` and returns the median delay, or null
 * when fewer than three clicks stand out from the noise. Pure, so it can be
 * tested on synthetic signals.
 */
export function measureLatency(clicks: number[], take: Take): LatencyResult | null {
  const { samples, startTime, sampleRate: sr } = take;
  const delays: number[] = [];
  for (const t of clicks) {
    const from = Math.round((t - startTime) * sr);
    const to = Math.min(samples.length, from + Math.round(SEARCH * sr));
    if (from < 0 || to - from < 64) continue;
    // Noise floor: the 50 ms before the click was scheduled.
    const pre = Math.max(0, from - Math.round(0.05 * sr));
    let noise = 0;
    for (let i = pre; i < from; i++) noise = Math.max(noise, Math.abs(samples[i]));
    let peak = 0;
    for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(samples[i]));
    if (peak < Math.max(0.01, noise * 4)) continue;
    const threshold = noise + (peak - noise) * 0.3;
    let onset = from;
    while (onset < to && Math.abs(samples[onset]) < threshold) onset++;
    delays.push((onset - from) / sr);
  }
  if (delays.length < 3) return null;
  delays.sort((a, b) => a - b);
  const mid = delays.length >> 1;
  const latency = delays.length % 2 ? delays[mid] : (delays[mid - 1] + delays[mid]) / 2;
  return { latency, spread: delays[delays.length - 1] - delays[0], found: delays.length };
}

/** What the browser itself reports, for comparison (seconds). */
export function reportedLatency(ctx: AudioContext): number {
  return (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
}

/**
 * Plays four short clicks and records them back through the microphone (or
 * `stream`), then measures the delay. `output` defaults to the speakers; a
 * test can route clicks through a known delay into `stream` instead.
 */
export async function calibrate(
  ctx: AudioContext,
  opts: { stream?: MediaStream; output?: AudioNode; count?: number; gap?: number } = {},
): Promise<LatencyResult | null> {
  const count = opts.count ?? 4;
  const gap = opts.gap ?? 0.6;
  const output = opts.output ?? ctx.destination;
  const rec = await startRecording(ctx, opts.stream);
  const first = ctx.currentTime + 0.4;
  const clicks: number[] = [];
  for (let k = 0; k < count; k++) {
    const at = first + k * gap;
    clicks.push(at);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = 1760;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(1, at + 0.001);
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
    osc.connect(env).connect(output);
    osc.start(at);
    osc.stop(at + 0.05);
    osc.onended = () => env.disconnect();
  }
  const end = first + (count - 1) * gap + SEARCH + 0.1;
  await new Promise((r) => setTimeout(r, (end - ctx.currentTime) * 1000));
  return measureLatency(clicks, await rec.stop());
}
