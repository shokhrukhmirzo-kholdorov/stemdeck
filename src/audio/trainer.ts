/** Speed trainer: the tempo climbs by `step` every `everyN` loop passes, up to `max`. */
export interface TrainerSettings {
  /** Rate the trainer starts from (1 = 100%). */
  start: number;
  /** Rate added after every `everyN` passes. */
  step: number;
  /** Rate the trainer never goes above. */
  max: number;
  /** Loop passes between two steps. */
  everyN: number;
}

export const DEFAULT_TRAINER: TrainerSettings = { start: 0.7, step: 0.05, max: 1, everyN: 2 };

/** Rounds to whole percent, so repeated steps never drift (0.7 + 0.05 × 6 is exactly 1). */
const percent = (rate: number) => Math.round(rate * 100) / 100;

/**
 * Rate after loop pass number `lap` (1 for the first pass that finished).
 * The rate only moves on every `everyN`-th pass and stops at `max`.
 */
export function nextRate(rate: number, step: number, max: number, everyN: number, lap: number): number {
  const n = Math.max(1, Math.round(everyN));
  if (lap < 1 || lap % n !== 0 || rate >= max) return rate;
  return Math.min(percent(max), percent(rate + step));
}
