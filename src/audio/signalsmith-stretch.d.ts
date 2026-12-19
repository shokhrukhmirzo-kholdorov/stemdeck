declare module 'signalsmith-stretch' {
  interface StretchSegment {
    active?: boolean;
    input?: number;
    output?: number;
    rate?: number;
    semitones?: number;
    tonalityHz?: number;
    loopStart?: number;
    loopEnd?: number;
  }

  interface StretchNode extends AudioWorkletNode {
    inputTime: number;
    schedule(segment: StretchSegment, adjustPrevious?: boolean): Promise<StretchSegment>;
    start(segment?: StretchSegment): Promise<StretchSegment>;
    stop(when?: number): Promise<StretchSegment>;
    addBuffers(channels: Float32Array[], transfer?: Transferable[]): Promise<number>;
    dropBuffers(): Promise<{ start: number; end: number }>;
    latency(): Promise<number>;
    setUpdateInterval(seconds: number, callback?: (inputTime: number) => void): Promise<void>;
  }

  export type { StretchNode, StretchSegment };
  export default function SignalsmithStretch(ctx: BaseAudioContext, options?: AudioWorkletNodeOptions): Promise<StretchNode>;
}
