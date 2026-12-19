import SignalsmithStretch, { type StretchNode } from 'signalsmith-stretch';
import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';

export const RATE_MIN = 0.5;
export const RATE_MAX = 1.5;
export const SEMITONES_MAX = 6;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export interface Loop {
  start: number;
  end: number;
}

/**
 * Practice player: all six stems go through one Signalsmith Stretch node
 * (12 channels, a stereo pair per stem), so tempo and pitch change without
 * the stems drifting apart. A splitter after the node feeds per-stem gains.
 */
export class StretchPlayer {
  readonly ctx: AudioContext;
  readonly duration: number;
  private readonly node: StretchNode;
  private readonly gains: Record<StemName, GainNode>;
  private playing = false;
  private rate = 1;
  private semitones = 0;
  private loop: Loop | null = null;
  // Playhead model: input position `anchor` at context time `anchorAt`.
  private anchor = 0;
  private anchorAt = 0;

  private constructor(ctx: AudioContext, node: StretchNode, duration: number) {
    this.ctx = ctx;
    this.node = node;
    this.duration = duration;
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const splitter = ctx.createChannelSplitter(STEMS.length * 2);
    node.connect(splitter);
    this.gains = {} as Record<StemName, GainNode>;
    STEMS.forEach((s, i) => {
      const merger = ctx.createChannelMerger(2);
      splitter.connect(merger, i * 2, 0);
      splitter.connect(merger, i * 2 + 1, 1);
      const g = ctx.createGain();
      merger.connect(g);
      g.connect(master);
      this.gains[s] = g;
    });
  }

  static async create(stems: Record<StemName, readonly [Float32Array, Float32Array]>): Promise<StretchPlayer> {
    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    try {
      // One (unconnected) input: the processor then reads the stored buffers.
      const node = await SignalsmithStretch(ctx, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [STEMS.length * 2],
      });
      const channels = STEMS.flatMap((s) => [stems[s][0], stems[s][1]]);
      await node.addBuffers(channels);
      await node.schedule({ active: false, input: 0, rate: 1, semitones: 0 });
      return new StretchPlayer(ctx, node, channels[0].length / SAMPLE_RATE);
    } catch (e) {
      void ctx.close();
      throw e;
    }
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get playbackRate(): number {
    return this.rate;
  }

  get currentTime(): number {
    let t = this.anchor;
    if (this.playing) t += (this.ctx.currentTime - this.anchorAt) * this.rate;
    const l = this.loop;
    if (l && t >= l.end) t = l.start + ((t - l.start) % (l.end - l.start));
    return clamp(t, 0, this.duration);
  }

  async play(): Promise<void> {
    if (this.playing) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (this.anchor >= this.duration) this.anchor = this.loop?.start ?? 0;
    this.anchorAt = this.ctx.currentTime;
    this.playing = true;
    void this.node.schedule({ active: true, input: this.anchor, rate: this.rate });
  }

  pause(): void {
    if (!this.playing) return;
    this.reanchor();
    this.playing = false;
    void this.node.schedule({ active: false, input: this.anchor });
  }

  seek(t: number): void {
    this.anchor = clamp(t, 0, this.duration);
    this.anchorAt = this.ctx.currentTime;
    void this.node.schedule({ input: this.anchor });
  }

  setRate(rate: number): void {
    this.reanchor();
    this.rate = clamp(rate, RATE_MIN, RATE_MAX);
    void this.node.schedule({ input: this.anchor, rate: this.rate });
  }

  setSemitones(semitones: number): void {
    this.semitones = clamp(Math.round(semitones), -SEMITONES_MAX, SEMITONES_MAX);
    void this.node.schedule({ semitones: this.semitones });
  }

  /** Loops between `start` and `end`; jumps to `start` when the playhead is outside. */
  setLoop(loop: Loop | null): void {
    this.reanchor();
    if (loop && loop.end - loop.start > 0.05) {
      this.loop = { start: clamp(loop.start, 0, this.duration), end: clamp(loop.end, 0, this.duration) };
      if (this.anchor < this.loop.start || this.anchor >= this.loop.end) this.anchor = this.loop.start;
      void this.node.schedule({ input: this.anchor, loopStart: this.loop.start, loopEnd: this.loop.end });
    } else {
      this.loop = null;
      void this.node.schedule({ input: this.anchor, loopStart: 0, loopEnd: 0 });
    }
  }

  setGain(stem: StemName, value: number): void {
    this.gains[stem].gain.setTargetAtTime(value, this.ctx.currentTime, 0.01);
  }

  dispose(): void {
    this.playing = false;
    this.node.disconnect();
    void this.ctx.close();
  }

  private reanchor(): void {
    this.anchor = this.currentTime;
    this.anchorAt = this.ctx.currentTime;
  }
}
