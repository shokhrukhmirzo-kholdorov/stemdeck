/**
 * Microphone recording as raw PCM through an AudioWorklet, timed on the
 * AudioContext clock, so a take can be lined up with the song it was played
 * over. The browser's voice processing (echo cancellation, noise suppression,
 * gain control) is turned off: it would smear the onsets that latency
 * calibration looks for, and it is made for calls, not instruments.
 */

// The processor is a plain-JS string loaded from a Blob URL, so it needs no
// bundler support and no AudioWorkletGlobalScope types. It posts 4096-frame
// batches with the context frame of their first sample.
const WORKLET = `
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(4096);
    this.fill = 0;
    this.first = -1;
    this.live = true;
    this.port.onmessage = () => {
      this.flush();
      this.port.postMessage({ done: true });
      this.live = false;
    };
  }
  flush() {
    if (this.fill === 0) return;
    const out = this.buf.slice(0, this.fill);
    this.port.postMessage({ frame: this.first, samples: out }, [out.buffer]);
    this.fill = 0;
    this.first = -1;
  }
  process(inputs) {
    if (!this.live) return false;
    const input = inputs[0];
    const n = input && input[0] ? input[0].length : 128;
    if (this.first < 0) this.first = currentFrame;
    for (let i = 0; i < n; i++) {
      let s = 0;
      if (input) for (let c = 0; c < input.length; c++) s += input[c][i];
      this.buf[this.fill++] = input && input.length ? s / input.length : 0;
      if (this.fill === this.buf.length) {
        this.flush();
        if (i + 1 < n) this.first = currentFrame + i + 1;
      }
    }
    return true;
  }
}
registerProcessor('stemdeck-recorder', RecorderProcessor);
`;

export type MicErrorKind = 'denied' | 'missing' | 'unsupported';

export class MicError extends Error {
  readonly kind: MicErrorKind;
  constructor(kind: MicErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

/** Sorts a getUserMedia failure into what the UI can tell the user. */
export function micErrorKind(err: unknown): MicErrorKind {
  const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') return 'missing';
  return 'unsupported';
}

export interface Take {
  /** Mono samples at the context's sample rate. */
  samples: Float32Array;
  /** Context time (seconds) of samples[0]. */
  startTime: number;
  sampleRate: number;
}

export interface Recording {
  stop(): Promise<Take>;
}

const loaded = new WeakSet<BaseAudioContext>();

async function loadWorklet(ctx: AudioContext) {
  if (loaded.has(ctx)) return;
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  loaded.add(ctx);
}

export async function openMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported', 'getUserMedia is not available');
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    throw new MicError(micErrorKind(err), err instanceof Error ? err.message : String(err));
  }
}

/**
 * Starts recording `stream` (the microphone when omitted). Samples arrive from
 * the moment the worklet runs; `stop()` resolves with everything captured and
 * releases the microphone if this call opened it.
 */
export async function startRecording(ctx: AudioContext, stream?: MediaStream): Promise<Recording> {
  if (!ctx.audioWorklet) throw new MicError('unsupported', 'AudioWorklet is not available');
  await loadWorklet(ctx);
  const own = !stream;
  const media = stream ?? (await openMic());
  const source = ctx.createMediaStreamSource(media);
  const node = new AudioWorkletNode(ctx, 'stemdeck-recorder', { numberOfInputs: 1, numberOfOutputs: 1 });
  // A silent path to the destination keeps the node pulled by the graph.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(node);
  node.connect(mute).connect(ctx.destination);

  const chunks: Float32Array[] = [];
  let firstFrame = -1;
  let finish: (() => void) | null = null;
  node.port.onmessage = (e: MessageEvent<{ frame?: number; samples?: Float32Array; done?: boolean }>) => {
    if (e.data.samples) {
      if (firstFrame < 0) firstFrame = e.data.frame!;
      chunks.push(e.data.samples);
    }
    if (e.data.done) finish?.();
  };

  return {
    async stop() {
      await new Promise<void>((resolve) => {
        finish = resolve;
        node.port.postMessage('stop');
      });
      source.disconnect();
      node.disconnect();
      mute.disconnect();
      if (own) media.getTracks().forEach((t) => t.stop());
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const samples = new Float32Array(total);
      let at = 0;
      for (const c of chunks) {
        samples.set(c, at);
        at += c.length;
      }
      return { samples, startTime: Math.max(0, firstFrame) / ctx.sampleRate, sampleRate: ctx.sampleRate };
    },
  };
}
