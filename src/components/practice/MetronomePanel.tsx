import { useTranslation } from 'react-i18next'

interface Props {
  /** Tempo as heard (detected BPM × playback rate); null when no beat grid was found. */
  bpm: number | null
  clickOn: boolean
  countIn: boolean
  counting: boolean
  volume: number
  onClick: () => void
  onCountIn: () => void
  onVolume: (volume: number) => void
}

const ON = 'rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40'
const OFF =
  'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-violet-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-slate-700 dark:hover:bg-violet-950/40'

export function MetronomePanel({ bpm, clickOn, countIn, counting, volume, onClick, onCountIn, onVolume }: Props) {
  const { t } = useTranslation()
  const noGrid = bpm === null
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="metronome-toggle"
          aria-pressed={clickOn}
          disabled={noGrid}
          onClick={onClick}
          className={clickOn ? ON : OFF}
        >
          {t('practice.metronome')}
        </button>
        <button
          type="button"
          data-testid="countin-toggle"
          aria-pressed={countIn}
          disabled={noGrid}
          onClick={onCountIn}
          className={countIn ? ON : OFF}
        >
          {t('practice.countIn')}
        </button>
        {bpm !== null && (
          <span className="text-sm tabular-nums text-slate-600 dark:text-slate-400">
            {Math.round(bpm)} BPM
          </span>
        )}
        {counting && <span className="text-sm text-accent">{t('practice.counting')}</span>}
        <label className="ml-auto flex min-w-40 flex-1 items-center gap-2 text-sm sm:max-w-60">
          <span>{t('practice.clickVolume')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            disabled={noGrid}
            onChange={(e) => onVolume(Number(e.target.value))}
            className="flex-1 accent-accent"
          />
        </label>
      </div>
      {noGrid && <p className="mt-2 text-xs text-slate-500">{t('practice.noGrid')}</p>}
    </div>
  )
}
