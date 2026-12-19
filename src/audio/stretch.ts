import SignalsmithStretch, { type StretchNode } from 'signalsmith-stretch';
import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';
import { createImpulse } from './effects';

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
export interface StretchOptions {
  /** Shared context (e.g. the mashup's, or an OfflineAudioContext for export). */
  ctx?: BaseAudioContext;
  /** Where the player's output goes; defaults to ctx.destination. */
  destination?: AudioNode;
}

export class StretchPlayer {
  readonly ctx: BaseAudioContext;
  readonly duration: number;
  private readonly node: StretchNode;
  private readonly gains: Record<StemName, GainNode>;
  private readonly master: GainNode;
  private readonly dry: GainNode;
  private readonly out: AudioNode;
  private wet: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private readonly ownsCtx: boolean;
  private playing = false;
  private rate = 1;
  private semitones = 0;
  private loop: Loop | null = null;
  // Playhead model: input position `anchor` at context time `anchorAt`.
  private anchor = 0;
  private anchorAt = 0;

  private constructor(ctx: BaseAudioContext, node: StretchNode, duration: number, opts: StretchOptions) {
    this.ctx = ctx;
    this.node = node;
    this.duration = duration;
    this.ownsCtx = !opts.ctx;
    const master = ctx.createGain();
    this.out = opts.destination ?? ctx.destination;
    this.dry = ctx.createGain();
    master.connect(this.dry);
    this.dry.connect(this.out);
    this.master = master;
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

  static async create(
    stems: Record<StemName, readonly [Float32Array, Float32Array]>,
    opts: StretchOptions = {},
  ): Promise<StretchPlayer> {
    const ctx = opts.ctx ?? new AudioContext({ sampleRate: SAMPLE_RATE });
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
      return new StretchPlayer(ctx, node, channels[0].length / SAMPLE_RATE, opts);
    } catch (e) {
      if (!opts.ctx && ctx instanceof AudioContext) void ctx.close();
      throw e;
    }
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get playbackRate(): number {
    return this.rate;
  }

  /** Context time playback started (or will start) from the current anchor. */
  get startTime(): number {
    return this.anchorAt;
  }

  get loopRange(): Loop | null {
    return this.loop;
  }

  get currentTime(): number {
    return this.positionAt(this.ctx.currentTime);
  }

  /** Song position at context time `contextTime` (not earlier than the last start). */
  positionAt(contextTime: number): number {
    let t = this.anchor;
    if (this.playing) t += Math.max(0, contextTime - this.anchorAt) * this.rate;
    const l = this.loop;
    if (l && t >= l.end) t = l.start + ((t - l.start) % (l.end - l.start));
    return clamp(t, 0, this.duration);
  }

  /** Starts playback now, or at context time `at` (for starting several players in sync). */
  async play(at?: number): Promise<void> {
    if (this.playing) return;
    if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') await this.ctx.resume();
    if (this.anchor >= this.duration) this.anchor = this.loop?.start ?? 0;
    this.anchorAt = at ?? this.ctx.currentTime;
    this.playing = true;
    void this.node.schedule({ active: true, input: this.anchor, rate: this.rate, output: at });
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
    this.semitones = clamp(Math.round(semitones * 10) / 10, -SEMITONES_MAX, SEMITONES_MAX);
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

  /** `immediate` sets the value at once (needed before offline rendering starts). */
  setGain(stem: StemName, value: number, immediate = false): void {
    const g = this.gains[stem].gain;
    if (immediate) g.value = value;
    else g.setTargetAtTime(value, this.ctx.currentTime, 0.01);
  }

  /** Overall level of this player (used by the mashup's crossfader). */
  setVolume(value: number, immediate = false): void {
    const g = this.master.gain;
    if (immediate) g.value = value;
    else g.setTargetAtTime(value, this.ctx.currentTime, 0.01);
  }

  /**
   * Reverb amount 0..1 (synthetic room). The convolver is only built the
   * first time reverb is turned on, so players without it cost nothing.
   */
  setReverb(mix: number, immediate = false): void {
    const m = clamp(mix, 0, 1);
    if (!this.wet) {
      if (m === 0) return;
      const conv = this.ctx.createConvolver();
      conv.buffer = createImpulse(this.ctx);
      const wet = this.ctx.createGain();
      wet.gain.value = 0;
      this.master.connect(conv);
      conv.connect(wet);
      wet.connect(this.out);
      this.reverb = conv;
      this.wet = wet;
    }
    const set = (p: AudioParam, v: number) => {
      if (immediate) p.value = v;
      else p.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    };
    set(this.wet.gain, m);
    set(this.dry.gain, 1 - m * 0.4);
  }

  dispose(): void {
    this.playing = false;
    this.node.disconnect();
    this.master.disconnect();
    this.dry.disconnect();
    this.reverb?.disconnect();
    this.wet?.disconnect();
    if (this.ownsCtx && this.ctx instanceof AudioContext) void this.ctx.close();
  }

  private reanchor(): void {
    this.anchor = this.currentTime;
    this.anchorAt = this.ctx.currentTime;
  }
}
