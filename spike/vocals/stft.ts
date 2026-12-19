/**
 * STFT / iSTFT helpers for the hybrid HTDemucs ONNX export (htdemucs_ft).
 *
 * That export leaves the spectrogram outside the graph: the caller feeds the
 * complex STFT of the mix (`mag`) and turns the frequency branch output back
 * into audio here. The padding and framing match Demucs' `_spec` / `_ispec`.
 *
 * Ported from demucs-web 1.0.2 (src/fft.js, src/processor.js),
 * https://github.com/timcsy/demucs-web, MIT License, Copyright (c) 2024.
 */

import { SEGMENT } from '../../src/engine/constants';

export const FFT_SIZE = 4096;
export const HOP = 1024;
/** Frequency bins the model sees (the Nyquist bin is dropped). */
export const BINS = FFT_SIZE / 2;
/** STFT frames the model sees per segment. */
export const FRAMES = Math.ceil(SEGMENT / HOP);

const CENTER = FFT_SIZE / 2;
const PAD = Math.floor(HOP / 2) * 3;
const FULL_BINS = BINS + 1;
/** Frames of the full centered STFT; the model uses FRAMES of them from FRAME_OFFSET. */
const FULL_FRAMES = FRAMES + 4;
const FRAME_OFFSET = 2;

function makeTables(n: number) {
  const bits = Math.log2(n) | 0;
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0, x = i; b < bits; b++, x >>= 1) r = (r << 1) | (x & 1);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let k = 0; k < n / 2; k++) {
    cos[k] = Math.cos((2 * Math.PI * k) / n);
    sin[k] = Math.sin((2 * Math.PI * k) / n);
  }
  // Periodic Hann window, as torch.hann_window(n).
  const win = new Float64Array(n);
  for (let i = 0; i < n; i++) win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / n));
  return { rev, cos, sin, win };
}

const T = makeTables(FFT_SIZE);

/** In-place radix-2 FFT on (re, im) already in bit-reversed order. sign -1 = forward. */
function butterflies(re: Float64Array, im: Float64Array, sign: 1 | -1): void {
  const n = re.length;
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < half; j++) {
        const c = T.cos[j * step];
        const s = sign * T.sin[j * step];
        const a = i + j;
        const b = a + half;
        const oRe = re[b] * c - im[b] * s;
        const oIm = re[b] * s + im[b] * c;
        re[b] = re[a] - oRe;
        im[b] = im[a] - oIm;
        re[a] += oRe;
        im[a] += oIm;
      }
    }
  }
}

/** Reflect padding without repeating the edge sample (numpy 'reflect'). */
export function reflectPad(x: Float32Array, left: number, right: number): Float32Array {
  const n = x.length;
  const out = new Float32Array(left + n + right);
  for (let i = 0; i < left; i++) out[i] = x[Math.min(left - i, n - 1)];
  out.set(x, left);
  for (let i = 0; i < right; i++) out[left + n + i] = x[Math.max(0, n - 2 - i)];
  return out;
}

/**
 * Writes the model's view of one channel's STFT into `mag` at channel offsets
 * (re, im): layout [4, BINS, FRAMES], index c*BINS*FRAMES + b*FRAMES + f.
 */
function specChannel(x: Float32Array, mag: Float32Array, reCh: number, imCh: number): void {
  const padRight = PAD + FRAMES * HOP - SEGMENT;
  const signal = reflectPad(reflectPad(x, PAD, padRight), CENTER, CENTER);
  const scale = 1 / Math.sqrt(FFT_SIZE);
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  const plane = BINS * FRAMES;
  for (let f = 0; f < FRAMES; f++) {
    const start = (f + FRAME_OFFSET) * HOP;
    for (let i = 0; i < FFT_SIZE; i++) {
      const j = T.rev[i];
      re[i] = signal[start + j] * T.win[j];
      im[i] = 0;
    }
    butterflies(re, im, -1);
    for (let b = 0; b < BINS; b++) {
      mag[reCh * plane + b * FRAMES + f] = re[b] * scale;
      mag[imCh * plane + b * FRAMES + f] = im[b] * scale;
    }
  }
}

export interface ModelInput {
  /** [2, SEGMENT]: left then right. */
  mix: Float32Array;
  /** [4, BINS, FRAMES]: channels Lre, Lim, Rre, Rim. */
  mag: Float32Array;
}

/** Builds both inputs of the htdemucs_ft export from one SEGMENT-long stereo chunk. */
export function prepareInput(left: Float32Array, right: Float32Array): ModelInput {
  if (left.length !== SEGMENT || right.length !== SEGMENT) {
    throw new Error(`prepareInput expects ${SEGMENT} samples per channel`);
  }
  const mix = new Float32Array(2 * SEGMENT);
  mix.set(left, 0);
  mix.set(right, SEGMENT);
  const mag = new Float32Array(4 * BINS * FRAMES);
  specChannel(left, mag, 0, 1);
  specChannel(right, mag, 2, 3);
  return { mix, mag };
}

/**
 * Inverse of the model's spectrogram for one channel: reads planes (reCh, imCh)
 * of `spec` starting at `base`, returns SEGMENT samples.
 */
function ispecChannel(spec: ArrayLike<number>, base: number, reCh: number, imCh: number): Float32Array {
  const length = (FULL_FRAMES - 1) * HOP + FFT_SIZE;
  const out = new Float64Array(length);
  const wsum = new Float64Array(length);
  const scale = Math.sqrt(FFT_SIZE) / FFT_SIZE; // undo 1/sqrt(N) and the 1/N of the inverse FFT
  const plane = BINS * FRAMES;
  const full = new Float64Array(FFT_SIZE * 2);
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  for (let F = 0; F < FULL_FRAMES; F++) {
    const start = F * HOP;
    const f = F - FRAME_OFFSET;
    if (f >= 0 && f < FRAMES) {
      // Hermitian spectrum: bins 0..BINS-1 from the model, Nyquist bin is zero.
      full.fill(0);
      for (let b = 0; b < BINS; b++) {
        full[2 * b] = spec[base + reCh * plane + b * FRAMES + f];
        full[2 * b + 1] = spec[base + imCh * plane + b * FRAMES + f];
      }
      for (let b = 1; b < FULL_BINS - 1; b++) {
        full[2 * (FFT_SIZE - b)] = full[2 * b];
        full[2 * (FFT_SIZE - b) + 1] = -full[2 * b + 1];
      }
      for (let i = 0; i < FFT_SIZE; i++) {
        const j = T.rev[i];
        re[i] = full[2 * j];
        im[i] = full[2 * j + 1];
      }
      butterflies(re, im, 1);
      for (let i = 0; i < FFT_SIZE; i++) out[start + i] += re[i] * scale * T.win[i];
    }
    // Zero-padded frames still count in the window normalisation, as in torch.istft.
    for (let i = 0; i < FFT_SIZE; i++) wsum[start + i] += T.win[i] * T.win[i];
  }
  const res = new Float32Array(SEGMENT);
  const offset = CENTER + PAD;
  for (let i = 0; i < SEGMENT; i++) {
    const w = wsum[offset + i];
    res[i] = w > 1e-8 ? out[offset + i] / w : 0;
  }
  return res;
}

/**
 * Frequency-branch output `x` [1, sources, 4, BINS, FRAMES] back to audio for
 * one source. Add the time branch `xt` to get the final stem.
 */
export function specToWave(
  x: ArrayLike<number>,
  source: number,
): { left: Float32Array; right: Float32Array } {
  const base = source * 4 * BINS * FRAMES;
  return { left: ispecChannel(x, base, 0, 1), right: ispecChannel(x, base, 2, 3) };
}
