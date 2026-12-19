import { SAMPLE_RATE, type StemName } from '../engine/constants';
import type { StemSet } from './mashup-export';
import type { Range } from './timeline';
import { StretchPlayer } from './stretch';

export type Deck = 'a' | 'b';

const START_DELAY = 0.05;

/**
 * Live mashup: two Stretch players on one AudioContext. Deck B is the master
 * (rate 1) and defines the timeline; deck A is stretched by `rateA` and its
 * first sample sits at timeline time `offset` (may be negative).
 */
export class MashupPlayer {
  private readonly ctx: AudioContext;
  private readonly a: StretchPlayer;
  private readonly b: StretchPlayer;
  private offset = 0;
  private rateA = 1;
  private playing = false;
  private range: Range | null = null;

  private constructor(ctx: AudioContext, a: StretchPlayer, b: StretchPlayer) {
    this.ctx = ctx;
    this.a = a;
    this.b = b;
  }

  static async create(stemsA: StemSet, stemsB: StemSet): Promise<MashupPlayer> {
    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    try {
      const [a, b] = await Promise.all([
        StretchPlayer.create(stemsA, { ctx }),
        StretchPlayer.create(stemsB, { ctx }),
      ]);
      return new MashupPlayer(ctx, a, b);
    } catch (e) {
      void ctx.close();
      throw e;
    }
  }

  get duration(): number {
    return this.b.duration;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get currentTime(): number {
    return this.b.currentTime;
  }

  async play(): Promise<void> {
    if (this.playing) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    let pos = this.b.currentTime;
    const { start, end } = this.loopRange;
    if (pos < start || pos >= end) {
      pos = start;
      this.b.seek(start);
    }
    const t = this.ctx.currentTime + START_DELAY;
    this.playing = true;
    await this.b.play(t);
    await this.startA(pos, t);
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.a.pause();
    this.b.pause();
  }

  seek(t: number): void {
    void this.resync(() => this.b.seek(Math.min(Math.max(t, 0), this.duration)));
  }

  /** Playback range on the timeline; playback starts inside it. null = whole song. */
  setRange(range: Range | null): void {
    this.range = range;
  }

  get loopRange(): Range {
    return this.range ?? { start: 0, end: this.duration };
  }

  setRateA(rate: number): void {
    void this.resync(() => {
      this.a.setRate(rate);
      this.rateA = this.a.playbackRate;
    });
  }

  setOffset(offset: number): void {
    void this.resync(() => {
      this.offset = offset;
    });
  }

  setSemitones(deck: Deck, semitones: number): void {
    this.deck(deck).setSemitones(semitones);
  }

  setGain(deck: Deck, stem: StemName, value: number): void {
    this.deck(deck).setGain(stem, value);
  }

  setVolume(deck: Deck, value: number): void {
    this.deck(deck).setVolume(value);
  }

  dispose(): void {
    this.playing = false;
    this.a.dispose();
    this.b.dispose();
    void this.ctx.close();
  }

  private deck(d: Deck): StretchPlayer {
    return d === 'a' ? this.a : this.b;
  }

  /** Pauses both decks, applies a change, then restarts them in sync. */
  private async resync(change: () => void): Promise<void> {
    const was = this.playing;
    this.pause();
    change();
    if (was) await this.play();
    else this.placeA(this.b.currentTime);
  }

  /** Puts deck A's playhead where the timeline position `pos` maps to. */
  private placeA(pos: number): void {
    const local = (pos - this.offset) * this.rateA;
    this.a.seek(Math.min(Math.max(local, 0), this.a.duration));
  }

  private async startA(pos: number, t: number): Promise<void> {
    const local = pos - this.offset;
    if (local >= 0) {
      if (local * this.rateA >= this.a.duration) return;
      this.a.seek(local * this.rateA);
      await this.a.play(t);
    } else {
      this.a.seek(0);
      await this.a.play(t - local);
    }
  }
}
