import { useTranslation } from 'react-i18next'

interface Props {
  recording: boolean
  calibrating: boolean
  /** A take is kept; it plays over the song at the tempo it was recorded at. */
  hasTake: boolean
  /** The take was recorded at another tempo, so it is silent and left out of the export. */
  rateMismatch: boolean
  takeVolume: number
  takeMuted: boolean
  includeTake: boolean
  /** Latency in use, milliseconds; `measured` says whether it came from a calibration. */
  latencyMs: number
  measured: boolean
  nudgeMs: number
  error: string | null
  onRecord: () => void
  onCalibrate: () => void
  onTakeVolume: (volume: number) => void
  onMute: () => void
  onIncludeTake: () => void
  onNudge: (ms: number) => void
}

const ON = 'rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40'
const OFF =
  'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-violet-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-slate-700 dark:hover:bg-violet-950/40'
const RANGE = 'ml-auto flex min-w-40 flex-1 items-center gap-2 text-sm sm:max-w-60'

export function RecordPanel(props: Props) {
  const { t } = useTranslation()
  const { recording, calibrating, hasTake, rateMismatch, takeVolume, takeMuted, includeTake } = props
  const busy = calibrating
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="record-toggle"
          aria-pressed={recording}
          disabled={busy}
          onClick={props.onRecord}
          className={recording ? ON : OFF}
        >
          {recording ? t('practice.stopRecording') : t('practice.record')}
        </button>
        <button type="button" data-testid="calibrate" disabled={recording || busy} onClick={props.onCalibrate} className={OFF}>
          {calibrating ? t('practice.calibrating') : t('practice.calibrate')}
        </button>
        <span className="text-sm tabular-nums text-slate-600 dark:text-slate-400" title={t('practice.calibrateHint')}>
          {t('practice.latency')}: {Math.round(props.latencyMs)} ms{props.measured ? ' ✓' : ''}
        </span>
        {recording && (
          <span className="text-sm text-red-600 dark:text-red-400" aria-live="polite">
            ● {t('practice.recording')}
          </span>
        )}
        <label className={RANGE}>
          <span>{t('practice.nudge')}</span>
          <input
            type="range"
            min={-100}
            max={100}
            step={1}
            value={props.nudgeMs}
            onChange={(e) => props.onNudge(Number(e.target.value))}
            className="flex-1 accent-accent"
          />
          <span className="w-14 text-right tabular-nums">{props.nudgeMs > 0 ? '+' : ''}{props.nudgeMs} ms</span>
        </label>
      </div>

      {hasTake && (
        <div className="mt-3 flex flex-wrap items-center gap-2" data-testid="take-row">
          <span className="text-sm font-medium">{t('practice.take')}</span>
          <button type="button" aria-pressed={takeMuted} onClick={props.onMute} className={takeMuted ? ON : OFF}>
            {t('practice.mute')}
          </button>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={includeTake} onChange={props.onIncludeTake} className="accent-accent" />
            {t('practice.includeTake')}
          </label>
          <label className={RANGE}>
            <span>{t('practice.takeVolume')}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={takeVolume}
              onChange={(e) => props.onTakeVolume(Number(e.target.value))}
              className="flex-1 accent-accent"
            />
          </label>
        </div>
      )}
      {hasTake && rateMismatch && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">{t('practice.takeRateMismatch')}</p>}
      {props.error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {props.error}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">{t('practice.headphoneTip')}</p>
    </div>
  )
}
