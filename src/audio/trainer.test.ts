import { describe, expect, it } from 'vitest';
import { nextRate } from './trainer';

describe('nextRate', () => {
  it('steps up after every pass when everyN is 1', () => {
    expect(nextRate(0.7, 0.05, 1, 1, 1)).toBe(0.75);
    expect(nextRate(0.75, 0.05, 1, 1, 2)).toBe(0.8);
  });

  it('waits for every N-th pass', () => {
    expect(nextRate(0.7, 0.1, 1, 3, 1)).toBe(0.7);
    expect(nextRate(0.7, 0.1, 1, 3, 2)).toBe(0.7);
    expect(nextRate(0.7, 0.1, 1, 3, 3)).toBe(0.8);
    expect(nextRate(0.8, 0.1, 1, 3, 4)).toBe(0.8);
    expect(nextRate(0.8, 0.1, 1, 3, 6)).toBe(0.9);
  });

  it('never goes above the maximum', () => {
    expect(nextRate(0.95, 0.1, 1, 1, 1)).toBe(1);
    expect(nextRate(1, 0.1, 1, 1, 2)).toBe(1);
    expect(nextRate(1.2, 0.05, 1, 1, 1)).toBe(1.2);
  });

  it('does not drift over many steps', () => {
    let r = 0.5;
    for (let lap = 1; lap <= 20; lap++) r = nextRate(r, 0.05, 1.5, 1, lap);
    expect(r).toBe(1.5);
    r = 0.7;
    for (let lap = 1; lap <= 6; lap++) r = nextRate(r, 0.05, 2, 1, lap);
    expect(r).toBe(1);
  });

  it('ignores pass zero and a bad everyN', () => {
    expect(nextRate(0.7, 0.05, 1, 2, 0)).toBe(0.7);
    expect(nextRate(0.7, 0.05, 1, 0, 1)).toBe(0.75);
  });
});
