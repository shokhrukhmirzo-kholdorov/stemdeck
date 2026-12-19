import { describe, expect, it } from 'vitest';
import { SAMPLE_RATE, SEGMENT } from '../../src/engine/constants';
import { BINS, FRAMES, prepareInput, reflectPad, specToWave } from './stft';

function tone(freq: number, phase = 0): Float32Array {
  const x = new Float32Array(SEGMENT);
  for (let i = 0; i < SEGMENT; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE + phase);
  return x;
}

describe('stft', () => {
  it('model sees 2048 bins x 336 frames', () => {
    expect(BINS).toBe(2048);
    expect(FRAMES).toBe(336);
    const { mix, mag } = prepareInput(tone(440), tone(220));
    expect(mix.length).toBe(2 * SEGMENT);
    expect(mag.length).toBe(4 * BINS * FRAMES);
  });

  it('reflectPad mirrors without repeating the edge', () => {
    const p = reflectPad(new Float32Array([1, 2, 3, 4]), 2, 2);
    expect(Array.from(p)).toEqual([3, 2, 1, 2, 3, 4, 3, 2]);
  });

  it('puts a tone in the right bin', () => {
    const { mag } = prepareInput(tone(1000), tone(1000));
    const f = 100;
    let best = 0;
    let bestBin = 0;
    for (let b = 0; b < BINS; b++) {
      const re = mag[b * FRAMES + f];
      const im = mag[BINS * FRAMES + b * FRAMES + f];
      const m = re * re + im * im;
      if (m > best) {
        best = m;
        bestBin = b;
      }
    }
    expect(bestBin).toBe(Math.round((1000 * 4096) / SAMPLE_RATE));
  });

  it('spectrogram round-trips to the same audio away from the chunk edges', () => {
    const left = tone(440);
    const right = tone(1234.5, 1);
    const { mag } = prepareInput(left, right);
    // Treat the input spectrogram as a one-source frequency-branch output.
    const back = specToWave(mag, 0);
    let err = 0;
    for (let i = 2048; i < SEGMENT - 2048; i++) {
      err = Math.max(err, Math.abs(back.left[i] - left[i]), Math.abs(back.right[i] - right[i]));
    }
    expect(err).toBeLessThan(1e-4);
  });
});
