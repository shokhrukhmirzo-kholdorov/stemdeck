import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatTime } from '../../audio/format'
import { library, opfsSupported, type LibraryUsage, type SongMeta } from '../../engine/library'

const MB = 1024 * 1024
export const formatSize = (bytes: number) =>
  bytes >= 1024 * MB ? `${(bytes / 1024 / MB).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / MB))} MB`

/** The saved songs, newest first; reloads when `version` changes. Empty when OPFS is missing. */
export function useLibrarySongs(version = 0) {
  const [songs, setSongs] = useState<SongMeta[]>([])
  const [usage, setUsage] = useState<LibraryUsage | null>(null)
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((n) => n + 1), [])

  useEffect(() => {
    if (!opfsSupported()) return
    let cancelled = false
    void Promise.all([library.list(), library.usage()]).then(
      ([list, use]) => {
        if (cancelled) return
        setSongs(list)
        setUsage(use)
      },
      () => !cancelled && setSongs([]),
    )
    return () => {
      cancelled = true
    }
  }, [version, tick])

  return { songs, usage, reload }
}

interface Props {
  version: number
  /** Id of the song being opened, so its button can show progress. */
  opening: string | null
  onOpen: (meta: SongMeta) => void
}

/** Songs separated earlier on this device, with open and delete. Hidden when there are none. */
export function Library({ version, opening, onOpen }: Props) {
  const { t, i18n } = useTranslation()
  const { songs, usage, reload } = useLibrarySongs(version)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!opfsSupported() || songs.length === 0) return null

  const remove = async (id: string) => {
    setConfirm(null)
    setError(null)
    try {
      await library.remove(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    reload()
  }

  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { dateStyle: 'medium' })

  return (
    <section data-testid="library" className="mt-8">
      <h2 className="text-lg font-semibold">{t('library.title')}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('library.lead')}</p>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {t('studio.error', { message: error })}
        </p>
      )}
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl bg-white shadow-sm dark:divide-slate-800 dark:bg-slate-900">
        {songs.map((s) => (
          <li key={s.id} data-testid="library-song" className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="min-w-0">
              <p className="truncate font-medium" title={s.name}>
                {s.name}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {formatTime(s.duration)} · {formatSize(s.bytes)} · {date(s.createdAt)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              {confirm === s.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => void remove(s.id)}
                    className="rounded-md px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    {t('library.confirmDelete')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm(null)}
                    className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {t('library.keep')}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={opening !== null}
                    onClick={() => onOpen(s)}
                    className="rounded-md px-3 py-1.5 text-sm font-medium text-accent hover:bg-violet-50 disabled:opacity-40 dark:hover:bg-violet-950/40"
                  >
                    {opening === s.id ? t('library.opening') : t('library.open')}
                  </button>
                  <button
                    type="button"
                    disabled={opening !== null}
                    onClick={() => setConfirm(s.id)}
                    className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {t('library.delete')}
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {usage && (
        <p data-testid="library-usage" className="mt-2 text-xs text-slate-500 tabular-nums">
          {usage.quota !== null && usage.used !== null
            ? t('library.usage', { songs: formatSize(usage.bytes), free: formatSize(Math.max(0, usage.quota - usage.used)) })
            : t('library.usageOnly', { songs: formatSize(usage.bytes) })}
        </p>
      )}
    </section>
  )
}
