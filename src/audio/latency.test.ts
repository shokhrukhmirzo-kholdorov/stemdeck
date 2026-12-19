import { describe, expect, it } from 'vitest';
import { measureLatency } from './latency';
import { micErrorKind } from './recorder';

const SR = 48000;

/** A take with a short 1760 Hz burst `delay` seconds after each click, plus noise. */
function take(clicks: number[], delay: number, opts: { startTime?: number; noise?: number; gain?: number; skip?: number[] } = {}) {
  const startTime = opts.startTime ?? 0;
  const noise = opts.noise ?? 0.002;
  const gain = opts.gain ?? 0.5;
  const len = Math.round((clicks[clicks.length - 1] - startTime + 1) * SR);
  const samples = new Float32Array(len);
  let seed = 1;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    samples[i] = (seed / 2147483647 - 0.5) * 2 * noise;
  }
  clicks.forEach((t, k) => {
    if (opts.skip?.includes(k)) return;
    const at = Math.round((t + delay - startTime) * SR);
    for (let i = 0; i < 0.04 * SR && at + i < len; i++)
      samples[at + i] += gain * Math.exp(-i / (0.008 * SR)) * Math.sin((2 * Math.PI * 1760 * i) / SR + 0.3);
  });
  return { samples, startTime, sampleRate: SR };
}

const CLICKS = [1, 1.6, 2.2, 2.8];

describe('measureLatency', () => {
  it('finds a known delay within a millisecond', () => {
    for (const delay of [0, 0.012, 0.087, 0.21]) {
      const r = measureLatency(CLICKS, take(CLICKS, delay))!;
      expect(r.found).toBe(4);
      expect(Math.abs(r.latency - delay)).toBeLessThan(0.001);
      expect(r.spread).toBeLessThan(0.001);
    }
  });

  it('respects the take start time on the context clock', () => {
    const clicks = CLICKS.map((t) => t + 10);
    const r = measureLatency(clicks, take(clicks, 0.05, { startTime: 9.3 }))!;
    expect(Math.abs(r.latency - 0.05)).toBeLessThan(0.001);
  });

  it('works for a quiet microphone', () => {
    const r = measureLatency(CLICKS, take(CLICKS, 0.03, { gain: 0.03, noise: 0.001 }))!;
    expect(Math.abs(r.latency - 0.03)).toBeLessThan(0.002);
  });

  it('tolerates one missed click', () => {
    const r = measureLatency(CLICKS, take(CLICKS, 0.04, { skip: [2] }))!;
    expect(r.found).toBe(3);
    expect(Math.abs(r.latency - 0.04)).toBeLessThan(0.001);
  });

  it('gives up on silence or a recording that is too short', () => {
    expect(measureLatency(CLICKS, take(CLICKS, 0.04, { gain: 0 }))).toBeNull();
    expect(measureLatency(CLICKS, { samples: new Float32Array(100), startTime: 0, sampleRate: SR })).toBeNull();
  });
});

describe('micErrorKind', () => {
  it('sorts getUserMedia failures', () => {
    expect(micErrorKind(new DOMException('x', 'NotAllowedError'))).toBe('denied');
    expect(micErrorKind(new DOMException('x', 'NotFoundError'))).toBe('missing');
    expect(micErrorKind(new TypeError('x'))).toBe('unsupported');
    expect(micErrorKind(null)).toBe('unsupported');
  });
});
