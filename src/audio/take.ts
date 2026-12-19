import type { StretchPlayer } from './stretch';

/**
 * A microphone take recorded over the practice player. It is bound to the
 * tempo it was played at: the samples are real time, the song was stretched.
 */
export interface PracticeTake {
  /** Mono samples, count-in already trimmed off. */
  samples: Float32Array;
  sampleRate: number;
  /** Playback rate the song ran at while recording. */
  rate: number;
  /** Song position (seconds) under samples[0], before latency correction. */
  songAt: number;
}

/** Song position the take's first sample belongs to once the round-trip latency is removed. */
export function takeSongStart(take: PracticeTake, latency: number): number {
  return take.songAt - latency * take.rate;
}

export interface TakeSlot {
  /** Context time the source starts. */
  when: number;
  /** Seconds into the take at `when`. */
  offset: number;
  /** Context time the source stops (a loop end), if any. */
  stopAt?: number;
}

/**
 * Where to start a take of `duration` seconds that begins at song position `s0`,
 * given that the player is at song position `pos` at context time `at` and moves
 * at `rate`. Returns null when the take is already over at `pos`.
 */
export function takeSchedule(
  s0: number,
  pos: number,
  rate: number,
  at: number,
  duration: number,
  loopEnd?: number,
): TakeSlot | null {
  let when: number;
  let offset: number;
  if (s0 >= pos) {
    when = at + (s0 - pos) / rate;
    offset = 0;
  } else {
    when = at;
    offset = (pos - s0) / rate;
    if (offset >= duration) return null;
  }
  if (loopEnd === undefined) return { when, offset };
  const stopAt = at + (loopEnd - pos) / rate;
  if (stopAt <= when) return null;
  return { when, offset, stopAt };
}

/** Adds mono `samples` × `gain` into both channels from sample `at` (may be negative), clipped to the output. */
export function mixTake(out: Float32Array[], samples: Float32Array, at: number, gain: number): void {
  const n = out[0].length;
  const from = Math.max(0, -at);
  const to = Math.min(samples.length, n - at);
  for (let i = from; i < to; i++) {
    const v = samples[i] * gain;
    for (const ch of out) ch[at + i] += v;
  }
}

/** Nearest-sample conversion; a take normally already has the song's rate. */
export function resampleNearest(samples: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return samples;
  const out = new Float32Array(Math.round((samples.length * to) / from));
  const k = from / to;
  for (let i = 0; i < out.length; i++) out[i] = samples[Math.min(samples.length - 1, Math.round(i * k))];
  return out;
}

const LEAD = 0.03;
const AHEAD = 1;

/** Plays a take in step with a StretchPlayer, through its own gain on the context output. */
export class TakeVoice {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private buffer: AudioBuffer | null = null;
  private s0 = 0;
  private sources: AudioBufferSourceNode[] = [];
  /** Context time the next loop pass starts, for passes not scheduled yet. */
  private horizon = Infinity;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
  }

  setTake(take: PracticeTake | null, latency: number): void {
    this.stop();
    if (!take) {
      this.buffer = null;
      return;
    }
    const b = this.ctx.createBuffer(1, Math.max(1, take.samples.length), take.sampleRate);
    b.copyToChannel(take.samples as Float32Array<ArrayBuffer>, 0);
    this.buffer = b;
    this.s0 = takeSongStart(take, latency);
  }

  setVolume(v: number): void {
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
  }

  /** Reschedules from the player's state; call after play, seek, loop or rate changes. */
  sync(p: StretchPlayer): void {
    this.stop();
    if (!this.buffer || !p.isPlaying) return;
    const at = Math.max(this.ctx.currentTime + LEAD, p.startTime);
    const pos = p.positionAt(at);
    const l = p.loopRange;
    this.slot(takeSchedule(this.s0, pos, p.playbackRate, at, this.buffer.duration, l?.end));
    this.horizon = l ? at + (l.end - pos) / p.playbackRate : Infinity;
    this.pump(p);
  }

  /** Schedules the coming loop passes; call regularly while playing. */
  pump(p: StretchPlayer): void {
    const l = p.loopRange;
    if (!this.buffer || !l || !p.isPlaying) return;
    const pass = (l.end - l.start) / p.playbackRate;
    while (this.horizon < this.ctx.currentTime + AHEAD) {
      const at = this.horizon;
      this.slot(takeSchedule(this.s0, l.start, p.playbackRate, at, this.buffer.duration, l.end));
      this.horizon = at + pass;
    }
  }

  stop(): void {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        // never started
      }
      s.disconnect();
    }
    this.sources = [];
    this.horizon = Infinity;
  }

  dispose(): void {
    this.stop();
    this.out.disconnect();
  }

  private slot(s: TakeSlot | null): void {
    if (!s || !this.buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.connect(this.out);
    src.start(s.when, s.offset);
    if (s.stopAt !== undefined) src.stop(s.stopAt);
    src.onended = () => {
      const i = this.sources.indexOf(src);
      if (i >= 0) this.sources.splice(i, 1);
      src.disconnect();
    };
    this.sources.push(src);
  }
}
