import { describe, expect, it } from 'vitest';
import type { Grid } from './analysis';
import { clickTimes, clicksInWindow, countIn } from './metronome';

// 120 BPM: a beat every 0.5 s; the first downbeat at 0.25 + 1 * 0.5 = 0.75 s.
const grid: Grid = { bpm: 120, firstBeat: 0.25, downbeat: 1 };

describe('clickTimes', () => {
  it('puts a click on every beat and accents bar starts', () => {
    const clicks = clickTimes(grid, 0.75, 2.75, 1);
    expect(clicks.map((c) => c.at)).toEqual([0, 0.5, 1, 1.5]);
    expect(clicks.map((c) => c.accent)).toEqual([true, false, false, false]);
    const next = clickTimes(grid, 2.75, 3, 1);
    expect(next).toEqual([{ at: 0, accent: true }]);
  });

  it('accents bar starts before the first downbeat too', () => {
    const clicks = clickTimes(grid, -1.25, 0.8, 1);
    expect(clicks[0]).toEqual({ at: 0, accent: true });
    expect(clicks.filter((c) => c.accent)).toHaveLength(2);
  });

  it('is half-open: a beat at `to` is left for the next window', () => {
    expect(clickTimes(grid, 0.8, 1.25, 1)).toEqual([]);
    expect(clickTimes(grid, 1.25, 1.3, 1)).toHaveLength(1);
  });

  it('spaces clicks in real time by the playback rate', () => {
    const clicks = clickTimes(grid, 0.75, 2.25, 1.5);
    expect(clicks.map((c) => c.at)).toEqual([0, 0.5 / 1.5, 1 / 1.5]);
    const slow = clickTimes(grid, 1, 2, 0.5);
    expect(slow.map((c) => c.at)).toEqual([0.5, 1.5]);
  });

  it('gives nothing for an empty window or a bad rate', () => {
    expect(clickTimes(grid, 2, 2, 1)).toEqual([]);
    expect(clickTimes(grid, 0, 2, 0)).toEqual([]);
  });
});

describe('clicksInWindow', () => {
  it('equals clickTimes without a loop', () => {
    expect(clicksInWindow(grid, 0.75, 2, 1, null)).toEqual(clickTimes(grid, 0.75, 2.75, 1));
  });

  it('follows the loop back to its start', () => {
    // Loop of one bar from 0.75 to 2.75; start half a beat before the end.
    const clicks = clicksInWindow(grid, 2.5, 1, 1, { start: 0.75, end: 2.75 });
    // 2.5 → 2.75 has no beat (2.25 passed, 2.75 is the end); then 0.75 and 1.25 after 0.25 s.
    expect(clicks.map((c) => c.at)).toEqual([0.25, 0.75]);
    expect(clicks[0].accent).toBe(true);
  });

  it('wraps a short loop more than once', () => {
    const clicks = clicksInWindow(grid, 0.75, 2, 2, { start: 0.75, end: 1.25 });
    // One beat per 0.5 s loop, 4 loops, each 0.25 s of real time at rate 2.
    expect(clicks.map((c) => c.at)).toEqual([0, 0.25, 0.5, 0.75]);
  });
});

describe('countIn', () => {
  it('gives four beats at the played tempo, the first accented', () => {
    const { clicks, lead } = countIn(grid, 0.75, 1);
    expect(clicks.map((c) => c.at)).toEqual([0, 0.5, 1, 1.5]);
    expect(clicks.map((c) => c.accent)).toEqual([true, false, false, false]);
    expect(lead).toBe(2);
    expect(countIn(grid, 0.75, 2).lead).toBe(1);
  });
});
