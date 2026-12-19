import { describe, expect, it } from 'vitest';
import { detectBpm, detectKey, foldBpm, keyName, semitoneShift, tempoRatio } from './analysis';

const SR = 44100;

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000 - 0.5;
  };
}

/** Short decaying noise bursts on every beat, a little louder on the downbeat. */
function clickTrack(bpm: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  const rnd = lcg(bpm * 1000);
  const period = (60 / bpm) * SR;
  const burst = Math.floor(0.03 * SR);
  for (let beat = 0; beat * period < out.length; beat++) {
    const start = Math.round(beat * period);
    const amp = beat % 4 === 0 ? 1 : 0.7;
    for (let i = 0; i < burst && start + i < out.length; i++) {
      out[start + i] += amp * rnd() * Math.exp(-i / (0.006 * SR));
    }
  }
  for (let i = 0; i < out.length; i++) out[i] += 0.01 * rnd();
  return out;
}

const NOTE_HZ = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Cycles through the given chords (MIDI notes), one per second. */
function chords(progression: number[][], seconds: number): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  for (let i = 0; i < out.length; i++) {
    const chord = progression[Math.floor(i / SR) % progression.length];
    let v = 0;
    for (const m of chord) v += Math.sin((2 * Math.PI * NOTE_HZ(m) * i) / SR);
    out[i] = v / chord.length;
  }
  return out;
}

describe('detectBpm', () => {
  for (const bpm of [90, 120, 128]) {
    it(`finds ${bpm} BPM within 1 BPM`, () => {
      const got = detectBpm(clickTrack(bpm, 30), SR);
      expect(got).not.toBeNull();
      expect(Math.abs(got! - bpm)).toBeLessThanOrEqual(1);
    });
  }

  it('finds 174 BPM up to an octave (87 is the same pulse; matching tries x2 and /2)', () => {
    const got = detectBpm(clickTrack(174, 30), SR);
    expect(got).not.toBeNull();
    const err = Math.min(Math.abs(got! - 174), Math.abs(got! * 2 - 174));
    expect(err).toBeLessThanOrEqual(1);
  });

  it('returns null for too-short input', () => {
    expect(detectBpm(new Float32Array(SR), SR)).toBeNull();
  });

  it('folds tempos into 70..180', () => {
    expect(foldBpm(60)).toBe(120);
    expect(foldBpm(200)).toBe(100);
    expect(foldBpm(128)).toBe(128);
  });
});

describe('detectKey', () => {
  it('finds C major from I-IV-V-I', () => {
    const k = detectKey(chords([[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], 12), SR);
    expect(k && keyName(k)).toBe('C');
  });

  it('finds A minor from i-iv-v-i', () => {
    const k = detectKey(chords([[57, 60, 64], [62, 65, 69], [64, 67, 71], [57, 60, 64]], 12), SR);
    expect(k && keyName(k)).toBe('Am');
  });

  it('finds F# major', () => {
    const k = detectKey(chords([[66, 70, 73], [71, 75, 78], [73, 77, 80], [66, 70, 73]], 12), SR);
    expect(k && keyName(k)).toBe('F#');
  });

  it('returns null for silence', () => {
    expect(detectKey(new Float32Array(SR * 2), SR)).toBeNull();
  });
});

describe('semitoneShift', () => {
  it('is zero for relative keys', () => {
    expect(semitoneShift({ tonic: 9, mode: 'minor' }, { tonic: 0, mode: 'major' })).toBe(0);
  });
  it('takes the short way round', () => {
    expect(semitoneShift({ tonic: 0, mode: 'major' }, { tonic: 2, mode: 'major' })).toBe(2);
    expect(semitoneShift({ tonic: 0, mode: 'major' }, { tonic: 10, mode: 'major' })).toBe(-2);
    expect(semitoneShift({ tonic: 0, mode: 'major' }, { tonic: 6, mode: 'major' })).toBe(6);
  });
});

describe('tempoRatio', () => {
  it('picks plain, double or half tempo, whichever is closest to 1', () => {
    expect(tempoRatio(120, 126)).toBeCloseTo(1.05);
    expect(tempoRatio(170, 88)).toBeCloseTo(176 / 170);
    expect(tempoRatio(80, 150)).toBeCloseTo(75 / 80);
  });
});
