import { firstDownbeat, type Grid } from './analysis';
import type { Loop } from './stretch';

/** One metronome click: `at` seconds of real time after the window start; `accent` on beat 1 of a bar. */
export interface Click {
  at: number;
  accent: boolean;
}

const EPS = 1e-9;

/**
 * Beats of the grid with from ≤ time < to (song seconds), as real-time
 * offsets from `from` when the song plays at `rate`. Bar starts are accented.
 */
export function clickTimes(grid: Grid, from: number, to: number, rate: number): Click[] {
  if (!(grid.bpm > 0) || !(rate > 0) || !(to > from)) return [];
  const beat = 60 / grid.bpm;
  const fd = firstDownbeat(grid);
  const out: Click[] = [];
  for (let n = Math.ceil((from - fd) / beat - EPS); ; n++) {
    const time = fd + n * beat;
    if (time >= to - EPS) break;
    out.push({ at: (time - from) / rate, accent: ((n % 4) + 4) % 4 === 0 });
  }
  return out;
}

/**
 * Clicks for `span` song seconds of playback starting at song time `from`,
 * following the loop back to its start whenever playback reaches its end.
 */
export function clicksInWindow(grid: Grid, from: number, span: number, rate: number, loop: Loop | null): Click[] {
  if (!(span > 0)) return [];
  if (!loop || loop.end - loop.start <= EPS || from >= loop.end) {
    return clickTimes(grid, from, from + span, rate);
  }
  const out: Click[] = [];
  let pos = from;
  let left = span;
  let offset = 0;
  // A short loop can wrap more than once inside one window.
  while (left > EPS) {
    const end = Math.min(loop.end, pos + left);
    for (const c of clickTimes(grid, pos, end, rate)) out.push({ at: c.at + offset, accent: c.accent });
    const used = end - pos;
    offset += used / rate;
    left -= used;
    pos = loop.start;
  }
  return out;
}

/**
 * Count-in before playback starts at `start`: four clicks one beat apart at
 * the played tempo, the first accented. Playback begins `lead` seconds after
 * the first click, i.e. one beat after the fourth.
 */
export function countIn(grid: Grid, start: number, rate: number): { clicks: Click[]; lead: number } {
  void start;
  if (!(grid.bpm > 0) || !(rate > 0)) return { clicks: [], lead: 0 };
  const beat = 60 / grid.bpm / rate;
  const clicks = [0, 1, 2, 3].map((k) => ({ at: k * beat, accent: k === 0 }));
  return { clicks, lead: 4 * beat };
}

/** How far ahead clicks are scheduled (seconds of real time). */
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

/** What the metronome needs to know about the player it follows. */
export interface ClickSource {
  readonly isPlaying: boolean;
  readonly playbackRate: number;
  readonly loopRange: Loop | null;
  /** Context time when playback (re)starts; the song does not move before it. */
  readonly startTime: number;
  positionAt(contextTime: number): number;
}

/**
 * Synthesised click track (an oscillator per click, no audio file) that
 * follows a player's position, tempo and loop through a short look-ahead.
 * It has its own volume and output, so it never reaches the WAV export.
 */
export class Metronome {
  private readonly ctx: BaseAudioContext;
  private readonly gain: GainNode;
  private scheduled: { osc: OscillatorNode; at: number }[] = [];
  private until = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private source: ClickSource | null = null;
  private grid: Grid | null = null;

  constructor(ctx: BaseAudioContext, destination: AudioNode = ctx.destination) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.6;
    this.gain.connect(destination);
  }

  setVolume(value: number): void {
    this.gain.gain.setTargetAtTime(Math.min(Math.max(value, 0), 1), this.ctx.currentTime, 0.01);
  }

  /** Starts following `source`; clicks are scheduled while it plays. */
  start(source: ClickSource, grid: Grid): void {
    this.stop();
    this.source = source;
    this.grid = grid;
    this.until = 0;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  /** Stops following and silences every click not yet heard. */
  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.source = null;
    this.cancel();
  }

  /** Drops clicks already scheduled (after a seek, tempo or loop change) and schedules again. */
  resync(): void {
    this.cancel();
    this.until = 0;
    this.tick();
  }

  /** Four count-in clicks starting at context time `at`; returns when playback should begin. */
  countIn(grid: Grid, start: number, rate: number, at: number): number {
    const { clicks, lead } = countIn(grid, start, rate);
    for (const c of clicks) this.click(at + c.at, c.accent);
    return at + lead;
  }

  dispose(): void {
    this.stop();
    this.gain.disconnect();
  }

  private tick(): void {
    const s = this.source;
    const g = this.grid;
    const now = this.ctx.currentTime;
    this.scheduled = this.scheduled.filter((c) => c.at > now - 0.2);
    if (!s || !g || !s.isPlaying) {
      this.until = 0;
      return;
    }
    const from = Math.max(this.until, now, s.startTime);
    const to = now + LOOKAHEAD;
    if (to <= from) return;
    const rate = s.playbackRate;
    for (const c of clicksInWindow(g, s.positionAt(from), (to - from) * rate, rate, s.loopRange)) {
      this.click(from + c.at, c.accent);
    }
    this.until = to;
  }

  private click(at: number, accent: boolean): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = accent ? 1760 : 1100;
    const peak = accent ? 1 : 0.45;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.002);
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    osc.connect(env);
    env.connect(this.gain);
    osc.start(at);
    osc.stop(at + 0.07);
    osc.onended = () => env.disconnect();
    this.scheduled.push({ osc, at });
  }

  private cancel(): void {
    const now = this.ctx.currentTime;
    for (const c of this.scheduled) {
      if (c.at > now) {
        try {
          c.osc.stop();
        } catch {
          // Already stopped.
        }
      }
    }
    this.scheduled = this.scheduled.filter((c) => c.at <= now);
  }
}
