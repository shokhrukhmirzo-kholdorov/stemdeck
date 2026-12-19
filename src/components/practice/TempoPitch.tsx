import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RATE_MAX, RATE_MIN, SEMITONES_MAX } from '../../audio/stretch'

interface Props {
  rate: number
  semitones: number
  onRate: (rate: number) => void
  onSemitones: (semitones: number) => void
}

export function TempoPitch({ rate, semitones, onRate, onSemitones }: Props) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Control
        label={t('practice.tempo')}
        value={`${Math.round(rate * 100)}%`}
        reset={t('practice.reset')}
        canReset={rate !== 1}
        onReset={() => onRate(1)}
      >
        <input
          type="range"
          min={RATE_MIN}
          max={RATE_MAX}
          step={0.05}
          value={rate}
          aria-label={t('practice.tempo')}
          data-testid="tempo"
          onChange={(e) => onRate(Number(e.target.value))}
          className="w-full accent-accent"
        />
      </Control>
      <Control
        label={t('practice.pitch')}
        value={formatSemitones(semitones)}
        reset={t('practice.reset')}
        canReset={semitones !== 0}
        onReset={() => onSemitones(0)}
      >
        <input
          type="range"
          min={-SEMITONES_MAX}
          max={SEMITONES_MAX}
          step={0.1}
          value={semitones}
          aria-label={t('practice.pitch')}
          data-testid="pitch"
          onChange={(e) => onSemitones(Number(e.target.value))}
          className="w-full accent-accent"
        />
      </Control>
    </div>
  )
}

interface ControlProps {
  label: string
  value: string
  reset: string
  canReset: boolean
  onReset: () => void
  children: ReactNode
}

function Control({ label, value, reset, canReset, onReset, children }: ControlProps) {
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="flex items-center gap-2">
          <span className="text-sm tabular-nums text-slate-600 dark:text-slate-400">{value}</span>
          <button
            type="button"
            onClick={onReset}
            disabled={!canReset}
            className="rounded px-2 py-0.5 text-xs text-accent hover:bg-violet-50 disabled:opacity-40 disabled:hover:bg-transparent dark:hover:bg-violet-950/40"
          >
            {reset}
          </button>
        </span>
      </div>
      <div className="mt-2">{children}</div>
    </div>
  )
}

function formatSemitones(s: number): string {
  const v = Number.isInteger(s) ? String(s) : s.toFixed(1)
  return s > 0 ? `+${v}` : v
}
