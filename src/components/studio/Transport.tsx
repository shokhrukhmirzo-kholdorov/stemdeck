import { useTranslation } from 'react-i18next'
import { formatTime } from '../../audio/format'

interface Props {
  playing: boolean
  position: number
  duration: number
  onToggle: () => void
  onSeek: (t: number) => void
}

export function Transport({ playing, position, duration, onToggle, onSeek }: Props) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? t('studio.pause') : t('studio.play')}
        title={`${playing ? t('studio.pause') : t('studio.play')} (Space)`}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white hover:opacity-90"
      >
        {playing ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true">
            <path d="M7 5v14l12-7z" />
          </svg>
        )}
      </button>
      <span className="w-24 shrink-0 text-sm tabular-nums text-slate-600 dark:text-slate-400">
        {formatTime(position)} / {formatTime(duration)}
      </span>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.01}
        value={position}
        aria-label={t('studio.seek')}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
      />
    </div>
  )
}
