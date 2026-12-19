import { SAMPLE_RATE } from './constants';

export interface StereoAudio {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

/** Mono becomes two copies; more than two channels keep the first two. */
export function toStereo(channels: Float32Array[]): [Float32Array, Float32Array] {
  if (channels.length === 0) throw new Error('Audio has no channels');
  const left = channels[0];
  const right = channels.length > 1 ? channels[1] : channels[0].slice();
  return [left, right];
}

/** Decodes any browser-supported file and resamples it to 44.1 kHz stereo. */
export async function decodeFile(file: Blob): Promise<StereoAudio> {
  const bytes = await file.arrayBuffer();
  // A throwaway context only to decode; it is closed right after.
  const probe = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  const decoded = await probe.decodeAudioData(bytes);
  let buf = decoded;
  if (decoded.sampleRate !== SAMPLE_RATE) {
    const length = Math.ceil(decoded.duration * SAMPLE_RATE);
    const ctx = new OfflineAudioContext(decoded.numberOfChannels, length, SAMPLE_RATE);
    const src = ctx.createBufferSource();
    src.buffer = decoded;
    src.connect(ctx.destination);
    src.start();
    buf = await ctx.startRendering();
  }
  const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const [left, right] = toStereo(chans);
  return { left, right, sampleRate: SAMPLE_RATE };
}
