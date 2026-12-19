import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { baseName, downloadBlob, formatTime } from '../audio/format'
import { effectiveGains } from '../audio/mix'
import { StemPlayer, toAudioBuffers } from '../audio/player'
import { Progress } from '../components/Progress'
import { DropZone } from '../components/studio/DropZone'
import { ExportMenu } from '../components/studio/ExportMenu'
import { Library } from '../components/studio/Library'
import { StemRow } from '../components/studio/StemRow'
import { Transport } from '../components/studio/Transport'
import { STEMS } from '../engine/constants'
import { decodeFile } from '../engine/decode'
import { library, LibraryError, opfsSupported, type SongMeta } from '../engine/library'
import { isModelCached } from '../engine/model-cache'
import { separate, type Stems } from '../engine/separator'
import { encodeWav } from '../engine/wav'
import { useSessionStore } from '../store/useSessionStore'

const MAX_SECONDS = 20 * 60

type Saved = 'saving' | 'saved' | 'quota' | 'failed' | null

let persistAsked = false
/** Asks once per page load that the browser keep the library when space runs low. */
function askPersist() {
  if (persistAsked) return
  persistAsked = true
  void navigator.storage?.persist?.().catch(() => false)
}

type Phase = 'decode' | 'download' | 'init' | 'separate'
type Status =
  | { kind: 'idle'; note?: 'cancelled' | 'tooLong'; error?: string }
  | { kind: 'working'; phase: Phase; done: number; total: number }

export default function Studio() {
  const { t } = useTranslation()
  const { fileName, stems, sampleRate, mix, setResult, clear, setStem } = useSessionStore()
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [cached, setCached] = useState<boolean | null>(null)
  const [backend, setBackend] = useState<'webgpu' | 'wasm' | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [took, setTook] = useState<number | null>(null)
  const abort = useRef<AbortController | null>(null)
  const [saved, setSaved] = useState<Saved>(null)
  const [libVersion, setLibVersion] = useState(0)
  const [opening, setOpening] = useState<string | null>(null)
  const [openError, setOpenError] = useState<string | null>(null)

  const player = useRef<StemPlayer | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    void isModelCached().then(setCached, () => setCached(false))
    return () => abort.current?.abort()
  }, [])

  // One player per result; closed when the result changes or the page unmounts.
  useEffect(() => {
    if (!stems) return
    const p = new StemPlayer(toAudioBuffers(stems, sampleRate))
    player.current = p
    setDuration(p.duration)
    setPosition(0)
    setPlaying(false)
    return () => {
      p.dispose()
      player.current = null
    }
  }, [stems, sampleRate])

  useEffect(() => {
    const p = player.current
    if (!p) return
    const g = effectiveGains(mix)
    for (const s of STEMS) p.setGain(s, g[s])
  }, [mix, stems])

  // Playhead loop.
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      const p = player.current
      if (!p) return
      if (p.currentTime >= p.duration) {
        p.pause()
        p.seek(0)
        setPlaying(false)
        setPosition(0)
        return
      }
      setPosition(p.currentTime)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing])

  const toggle = useCallback(() => {
    const p = player.current
    if (!p) return
    if (p.isPlaying) {
      p.pause()
      setPlaying(false)
      setPosition(p.currentTime)
    } else {
      void p.play().then(() => setPlaying(true))
    }
  }, [])

  const seek = useCallback((time: number) => {
    const p = player.current
    if (!p) return
    p.seek(time)
    setPosition(p.currentTime)
  }, [])

  useEffect(() => {
    if (!stems) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.isContentEditable)) return
      e.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stems, toggle])

  const working = status.kind === 'working'
  useEffect(() => {
    if (!working) return
    const start = performance.now()
    setElapsed(0)
    const id = setInterval(() => setElapsed((performance.now() - start) / 1000), 500)
    return () => clearInterval(id)
  }, [working])

  const onFile = async (file: File) => {
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    clear()
    setTook(null)
    setBackend(null)
    setSaved(null)
    setOpenError(null)
    const started = performance.now()
    setStatus({ kind: 'working', phase: 'decode', done: 0, total: 1 })
    try {
      const audio = await decodeFile(file)
      if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
      if (audio.left.length / audio.sampleRate > MAX_SECONDS) {
        setStatus({ kind: 'idle', note: 'tooLong' })
        return
      }
      const result = await separate(audio, {
        signal: ac.signal,
        onBackend: setBackend,
        onProgress: (phase, done, total) => setStatus({ kind: 'working', phase, done, total }),
      })
      setResult(file.name, result, audio.sampleRate)
      setTook((performance.now() - started) / 1000)
      setCached(true)
      setStatus({ kind: 'idle' })
      void save(file.name, result, audio.sampleRate)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatus({ kind: 'idle', note: 'cancelled' })
      } else {
        setStatus({ kind: 'idle', error: err instanceof Error ? err.message : String(err) })
      }
    } finally {
      if (abort.current === ac) abort.current = null
    }
  }

  const save = async (name: string, result: Stems, rate: number) => {
    if (!opfsSupported()) return
    setSaved('saving')
    try {
      await library.save(name, result, rate)
      askPersist()
      setSaved('saved')
    } catch (err) {
      setSaved(err instanceof LibraryError && err.code === 'quota' ? 'quota' : 'failed')
    }
    setLibVersion((v) => v + 1)
  }

  const open = async (meta: SongMeta) => {
    setOpening(meta.id)
    setOpenError(null)
    try {
      const song = await library.load(meta.id)
      setResult(song.meta.name, song.stems, song.meta.sampleRate)
      setTook(null)
      setBackend(null)
      setSaved(null)
      setStatus({ kind: 'idle' })
    } catch (err) {
      setOpenError(err instanceof Error ? err.message : String(err))
      setLibVersion((v) => v + 1)
    } finally {
      setOpening(null)
    }
  }

  const reset = () => {
    clear()
    setTook(null)
    setSaved(null)
    setStatus({ kind: 'idle' })
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('studio.title')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('studio.lead')}</p>

      {status.kind === 'working' && (
        <Progress
          label={t(`studio.phase.${status.phase}`)}
          done={status.done}
          total={status.total}
          bytes={status.phase === 'download'}
          elapsed={t('studio.elapsed', { time: formatTime(elapsed) })}
          backend={backend && t(`studio.backend.${backend}`)}
          cancel={t('studio.cancel')}
          onCancel={() => abort.current?.abort()}
        />
      )}

      {status.kind === 'idle' && !stems && (
        <>
          {status.note && (
            <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {t(status.note === 'tooLong' ? 'studio.tooLong' : 'studio.cancelled')}
            </p>
          )}
          {openError && (
            <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
              {t('library.openError', { message: openError })}
            </p>
          )}
          {status.error && (
            <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
              {t('studio.error', { message: status.error })}
            </p>
          )}
          <DropZone
            onFile={(f) => void onFile(f)}
            note={cached === null ? undefined : t(cached ? 'studio.cached' : 'studio.firstRun')}
          />
          <Library version={libVersion} opening={opening} onOpen={(m) => void open(m)} />
        </>
      )}

      {status.kind === 'idle' && stems && (
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{fileName}</p>
              <p className="text-xs text-slate-500">
                {took !== null && t('studio.done', { time: formatTime(took) })}
                {backend && ` · ${t(`studio.backend.${backend}`)}`}
                {(saved === 'saving' || saved === 'saved') && (
                  <span data-testid="saved-note">
                    {`${took !== null || backend ? ' · ' : ''}${t(saved === 'saved' ? 'library.saved' : 'library.saving')}`}
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ExportMenu fileName={fileName} stems={stems} sampleRate={sampleRate} mix={mix} />
              <button
                type="button"
                onClick={reset}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-accent hover:bg-violet-50 dark:hover:bg-violet-950/40"
              >
                {t('studio.newFile')}
              </button>
            </div>
          </div>
          {(saved === 'quota' || saved === 'failed') && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {t(saved === 'quota' ? 'library.quota' : 'library.saveFailed')}
            </p>
          )}
          <Transport playing={playing} position={position} duration={duration} onToggle={toggle} onSeek={seek} />
          {(() => {
            const g = effectiveGains(mix)
            return STEMS.map((s) => (
              <StemRow
                key={s}
                stem={s}
                channels={stems[s]}
                mix={mix[s]}
                silent={g[s] === 0}
                duration={duration}
                position={position}
                onChange={(patch) => setStem(s, patch)}
                onSeek={seek}
                onDownload={() =>
                  downloadBlob(
                    new Blob([encodeWav(stems[s], sampleRate)], { type: 'audio/wav' }),
                    `${baseName(fileName)}-${s}.wav`,
                  )
                }
              />
            ))
          })()}
        </div>
      )}
    </section>
  )
}
