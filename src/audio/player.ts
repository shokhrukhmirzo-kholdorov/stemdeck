import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants';

/**
 * Plays the six stems in sync. Each stem has its own GainNode, so mute,
 * solo and volume change live without restarting playback.
 */
export class StemPlayer {
  readonly ctx: AudioContext;
  readonly duration: number;
  private readonly buffers: Record<StemName, AudioBuffer>;
  private readonly gains: Record<StemName, GainNode>;
  private readonly master: GainNode;
  private sources: AudioBufferSourceNode[] = [];
  private offset = 0; // seconds into the song when playback (re)started
  private startedAt = 0; // ctx.currentTime matching `offset`
  private playing = false;

  constructor(buffers: Record<StemName, AudioBuffer>) {
    this.ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    this.buffers = buffers;
    this.duration = buffers[STEMS[0]].duration;
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.gains = {} as Record<StemName, GainNode>;
    for (const s of STEMS) {
      const g = this.ctx.createGain();
      g.connect(this.master);
      this.gains[s] = g;
    }
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get currentTime(): number {
    const t = this.playing ? this.offset + (this.ctx.currentTime - this.startedAt) : this.offset;
    return Math.min(Math.max(t, 0), this.duration);
  }

  async play(): Promise<void> {
    if (this.playing) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (this.offset >= this.duration) this.offset = 0;
    const when = this.ctx.currentTime + 0.03;
    this.sources = STEMS.map((s) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[s];
      src.connect(this.gains[s]);
      src.start(when, this.offset);
      return src;
    });
    this.startedAt = when;
    this.playing = true;
  }

  pause(): void {
    if (!this.playing) return;
    this.offset = this.currentTime;
    this.stopSources();
    this.playing = false;
  }

  seek(t: number): void {
    const wasPlaying = this.playing;
    if (wasPlaying) {
      this.stopSources();
      this.playing = false;
    }
    this.offset = Math.min(Math.max(t, 0), this.duration);
    if (wasPlaying) void this.play();
  }

  setGain(stem: StemName, value: number): void {
    this.gains[stem].gain.setTargetAtTime(value, this.ctx.currentTime, 0.01);
  }

  dispose(): void {
    this.stopSources();
    this.playing = false;
    void this.ctx.close();
  }

  private stopSources(): void {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* never started */
      }
      s.disconnect();
    }
    this.sources = [];
  }
}

/** Wraps separated stems in AudioBuffers for the Web Audio graph. */
export function toAudioBuffers(
  stems: Record<StemName, readonly [Float32Array, Float32Array]>,
  sampleRate: number,
): Record<StemName, AudioBuffer> {
  const out = {} as Record<StemName, AudioBuffer>;
  for (const s of STEMS) {
    const [l, r] = stems[s];
    const buf = new AudioBuffer({ numberOfChannels: 2, length: l.length, sampleRate });
    buf.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
    out[s] = buf;
  }
  return out;
}
