import { useTranslation } from 'react-i18next'
import { keyName } from '../../audio/analysis'
import type { Deck } from '../../audio/mashup'
import type { Song } from '../../store/useMashupStore'
import { DropZone } from '../studio/DropZone'

interface Props {
  deck: Deck
  song: Song | null
  /** True while this slot's song is being separated or analysed. */
  busy: boolean
  /** True while the other slot is busy: one separation at a time. */
  locked: boolean
  canTakeStudio: boolean
  onFile: (f: File) => void
  onTakeStudio: () => void
  onClear: () => void
  onBpm: (bpm: number) => void
}

/** One mashup deck's song: a drop zone when empty, the song's tempo and key when loaded. */
export function Slot({ deck, song, busy, locked, canTakeStudio, onFile, onTakeStudio, onClear, onBpm }: Props) {
  const { t } = useTranslation()
  const title = t(deck === 'a' ? 'mashup.slotA' : 'mashup.slotB')

  return (
    <section data-testid={`slot-${deck}`} className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {song ? (
        <div className="mt-3">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-medium" title={song.fileName}>
              {song.fileName}
            </p>
            <button
              type="button"
              onClick={onClear}
              disabled={locked}
              className="shrink-0 rounded-md px-2 py-1 text-sm text-accent hover:bg-violet-50 disabled:opacity-40 dark:hover:bg-violet-950/40"
            >
              {t('mashup.replace')}
            </button>
          </div>
          {busy ? (
            <p className="mt-2 text-sm text-slate-500">{t('mashup.analysing')}</p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-1">
                <span className="tabular-nums">
                  {song.bpm ? t('mashup.bpm', { bpm: Math.round(song.bpm * 10) / 10 }) : `BPM: ${t('mashup.unknown')}`}
                </span>
                {song.bpm && (
                  <>
                    <SmallButton label="÷2" title={t('mashup.half')} onClick={() => onBpm(song.bpm! / 2)} />
                    <SmallButton label="×2" title={t('mashup.double')} onClick={() => onBpm(song.bpm! * 2)} />
                  </>
                )}
              </span>
              <span>
                {t('mashup.key')}: {song.key ? keyName(song.key) : t('mashup.unknown')}
              </span>
            </div>
          )}
        </div>
      ) : locked || busy ? (
        <p className="mt-3 text-sm text-slate-500">{busy ? t('mashup.analysing') : t('mashup.needBoth')}</p>
      ) : (
        <>
          <DropZone onFile={onFile} note={t('mashup.limit')} />
          {canTakeStudio && (
            <button
              type="button"
              onClick={onTakeStudio}
              className="mt-3 rounded-md px-3 py-1.5 text-sm font-medium text-accent hover:bg-violet-50 dark:hover:bg-violet-950/40"
            >
              {t('mashup.fromStudio')}
            </button>
          )}
        </>
      )}
    </section>
  )
}

function SmallButton({ label, title, onClick }: { label: string; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="rounded px-1.5 py-0.5 text-xs text-accent hover:bg-violet-50 dark:hover:bg-violet-950/40"
    >
      {label}
    </button>
  )
}
