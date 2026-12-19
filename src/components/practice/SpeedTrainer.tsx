import { useTranslation } from 'react-i18next'
import { RATE_MAX, RATE_MIN } from '../../audio/stretch'
import type { TrainerSettings } from '../../audio/trainer'

interface Props {
  on: boolean
  /** A loop is set and nothing is recording. */
  available: boolean
  settings: TrainerSettings
  laps: number
  onToggle: () => void
  onChange: (settings: TrainerSettings) => void
}

const ON = 'rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40'
const OFF =
  'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-violet-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-slate-700 dark:hover:bg-violet-950/40'
const INPUT =
  'w-16 rounded-md border border-slate-300 bg-transparent px-2 py-1 text-sm tabular-nums disabled:opacity-40 dark:border-slate-700'

const pct = (rate: number) => Math.round(rate * 100)
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

export function SpeedTrainer({ on, available, settings, laps, onToggle, onChange }: Props) {
  const { t } = useTranslation()
  const lo = pct(RATE_MIN)
  const hi = pct(RATE_MAX)

  // Values are typed as whole percent and kept within the player's tempo range.
  const set = (key: keyof TrainerSettings, raw: string) => {
    const v = Number(raw)
    if (!Number.isFinite(v)) return
    const next = { ...settings }
    if (key === 'everyN') next.everyN = clamp(Math.round(v), 1, 16)
    else if (key === 'step') next.step = clamp(Math.round(v), 1, 25) / 100
    else next[key] = clamp(Math.round(v), lo, hi) / 100
    if (next.max < next.start) {
      if (key === 'max') next.start = next.max
      else next.max = next.start
    }
    onChange(next)
  }

  const field = (key: keyof TrainerSettings, label: string, value: number, min: number, max: number) => (
    <label className="flex items-center gap-1.5 text-sm">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={on}
        data-testid={`trainer-${key}`}
        onChange={(e) => set(key, e.target.value)}
        className={INPUT}
      />
    </label>
  )

  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900" data-testid="trainer">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          data-testid="trainer-toggle"
          aria-pressed={on}
          disabled={!on && !available}
          onClick={onToggle}
          className={on ? ON : OFF}
        >
          {t('practice.trainer')}
        </button>
        {field('start', t('practice.trainerStart'), pct(settings.start), lo, hi)}
        {field('step', t('practice.trainerStep'), pct(settings.step), 1, 25)}
        {field('max', t('practice.trainerMax'), pct(settings.max), lo, hi)}
        {field('everyN', t('practice.trainerEvery'), settings.everyN, 1, 16)}
        {on && (
          <span className="text-sm tabular-nums text-slate-600 dark:text-slate-400" data-testid="trainer-laps">
            {t('practice.trainerLaps', { count: laps })}
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {available ? t('practice.trainerHint') : t('practice.trainerNeedsLoop')}
      </p>
    </div>
  )
}
