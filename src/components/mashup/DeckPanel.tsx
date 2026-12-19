import { useTranslation } from 'react-i18next'
import { SEMITONES_MAX } from '../../audio/stretch'
import { STEMS, type StemName } from '../../engine/constants'

export interface DeckMix {
  on: Record<StemName, boolean>
  volume: number
}

interface Props {
  title: string
  testId: string
  mix: DeckMix
  semitones: number
  pitchLabel: string
  onToggle: (stem: StemName) => void
  onVolume: (v: number) => void
  onSemitones: (st: number) => void
}

/** Stem switches, volume and pitch for one mashup deck. */
export function DeckPanel({ title, testId, mix, semitones, pitchLabel, onToggle, onVolume, onSemitones }: Props) {
  const { t } = useTranslation()
  return (
    <div data-testid={testId} className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {STEMS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={mix.on[s]}
            onClick={() => onToggle(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              mix.on[s]
                ? 'bg-accent text-white'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700'
            }`}
          >
            {t(`studio.stems.${s}`)}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-3 text-sm">
        <span className="w-28 shrink-0">{t('mashup.volume')}</span>
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.01}
          value={mix.volume}
          onChange={(e) => onVolume(Number(e.target.value))}
          className="w-full accent-accent"
        />
        <span className="w-10 text-right tabular-nums text-slate-600 dark:text-slate-400">{Math.round(mix.volume * 100)}</span>
      </label>
      <label className="mt-2 flex items-center gap-3 text-sm">
        <span className="w-28 shrink-0">{pitchLabel}</span>
        <input
          type="range"
          min={-SEMITONES_MAX}
          max={SEMITONES_MAX}
          step={1}
          value={semitones}
          onChange={(e) => onSemitones(Number(e.target.value))}
          className="w-full accent-accent"
        />
        <span className="w-10 text-right tabular-nums text-slate-600 dark:text-slate-400">
          {semitones > 0 ? `+${semitones}` : semitones}
        </span>
      </label>
    </div>
  )
}
