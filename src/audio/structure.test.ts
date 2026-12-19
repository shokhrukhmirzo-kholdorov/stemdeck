import { describe, expect, it } from 'vitest';
import type { Grid } from './analysis';
import { sectionsFromSignals, type Section } from './structure';

const SR = 22050;
const BPM = 120;
const BAR = (4 * 60) / BPM;
const GRID: Grid = { bpm: BPM, firstBeat: 0, downbeat: 0 };

const NOTE_HZ = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const PROG: Record<string, number[][]> = {
  verse: [
    [48, 52, 55],
    [45, 48, 52],
    [41, 45, 48],
    [43, 47, 50],
  ],
  chorus: [
    [50, 54, 57],
    [47, 50, 54],
    [55, 59, 62],
    [57, 61, 64],
  ],
  bridge: [
    [52, 56, 59],
    [59, 63, 66],
    [49, 52, 56],
    [54, 57, 61],
  ],
  intro: [
    [46, 50, 53],
    [46, 50, 53],
    [51, 55, 58],
    [51, 55, 58],
  ],
};

interface Part {
  prog: keyof typeof PROG;
  bars: number;
  amp: number;
}

/** One chord per bar from the part's progression, at the part's loudness. */
function song(parts: Part[]): Float32Array {
  const total = parts.reduce((a, p) => a + p.bars, 0);
  const out = new Float32Array(Math.round(total * BAR * SR));
  let bar = 0;
  for (const p of parts) {
    for (let b = 0; b < p.bars; b++, bar++) {
      const chord = PROG[p.prog][b % 4];
      const s0 = Math.round(bar * BAR * SR);
      const s1 = Math.round((bar + 1) * BAR * SR);
      for (let i = s0; i < s1; i++) {
        let v = 0;
        for (const m of chord) v += Math.sin((2 * Math.PI * NOTE_HZ(m) * i) / SR);
        out[i] = (p.amp * v) / chord.length;
      }
    }
  }
  return out;
}

function starts(parts: Part[]): number[] {
  const out: number[] = [];
  let bar = 1;
  for (const p of parts) {
    out.push(bar);
    bar += p.bars;
  }
  return out;
}

function check(parts: Part[], got: Section[]) {
  const want = starts(parts);
  expect(got.length).toBe(want.length);
  got.forEach((s, i) => expect(Math.abs(s.startBar - want[i])).toBeLessThanOrEqual(1));
}

const V = (bars = 8): Part => ({ prog: 'verse', bars, amp: 0.4 });
const C = (bars = 8): Part => ({ prog: 'chorus', bars, amp: 0.9 });

describe('sectionsFromSignals', () => {
  it('finds A B A B C B with B as the chorus', () => {
    const parts = [V(), C(), V(), C(), { prog: 'bridge', bars: 8, amp: 0.5 } as Part, C()];
    const x = song(parts);
    const got = sectionsFromSignals(x, x, SR, GRID);
    check(parts, got);
    expect(got.map((s) => s.letter).join('')).toBe('ABABCB');
    expect(got.map((s) => s.kind)).toEqual(['verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus']);
  });

  it('finds a quiet intro and outro around verse/chorus', () => {
    const quiet: Part = { prog: 'intro', bars: 4, amp: 0.15 };
    const parts = [quiet, V(), C(), V(), C(), { ...quiet, prog: 'bridge' } as Part];
    const x = song(parts);
    const got = sectionsFromSignals(x, x, SR, GRID);
    check(parts, got);
    expect(got[0].kind).toBe('intro');
    expect(got[2].kind).toBe('chorus');
    expect(got[got.length - 1].kind).toBe('outro');
  });

  it('handles sections of different lengths', () => {
    const parts = [V(16), C(8), V(16), C(16)];
    const x = song(parts);
    const got = sectionsFromSignals(x, x, SR, GRID);
    check(parts, got);
    expect(got[1].kind).toBe('chorus');
    expect(got[1].letter).toBe(got[3].letter);
  });

  it('returns one section for steady noise', () => {
    let s = 12345;
    const x = new Float32Array(Math.round(32 * BAR * SR));
    for (let i = 0; i < x.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      x[i] = (s / 0x100000000 - 0.5) * 0.5;
    }
    const got = sectionsFromSignals(x, x, SR, GRID);
    expect(got).toHaveLength(1);
    expect(got[0].bars).toBe(32);
  });

  it('returns nothing for a clip shorter than two blocks', () => {
    const x = song([V(4)]);
    expect(sectionsFromSignals(x, x, SR, GRID)).toEqual([]);
  });
});
