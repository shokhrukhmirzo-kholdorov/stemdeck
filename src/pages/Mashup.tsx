import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  alignOffset,
  barBeat,
  detectBpm,
  detectGrid,
  detectKey,
  firstDownbeat,
  semitoneShift,
  sumToMono,
  tempoRatio,
  toMono,
} from '../audio/analysis'
import { baseName, downloadBlob, formatTime } from '../audio/format'
import { MashupPlayer, type Deck } from '../audio/mashup'
import { renderMashup, type DeckSettings } from '../audio/mashup-export'
import { computePeaks } from '../audio/peaks'
import { RATE_MAX, RATE_MIN } from '../audio/stretch'
import { detectSections, type Section } from '../audio/structure'
import { barCount, offsetForBars, sectionRange } from '../audio/timeline'
import { Progress } from '../components/Progress'
import { DeckPanel, type DeckMix } from '../components/mashup/DeckPanel'
import { Slot } from '../components/mashup/Slot'
import { Timeline } from '../components/mashup/Timeline'
import { useLibrarySongs } from '../components/studio/Library'
import { Transport } from '../components/studio/Transport'
import { SAMPLE_RATE, STEMS, type StemName } from '../engine/constants'
import { decodeFile } from '../engine/decode'
import { library } from '../engine/library'
import { separate, type Stems } from '../engine/separator'
import { encodeWav } from '../engine/wav'
import { useMashupStore, type Song } from '../store/useMashupStore'
import { useSessionStore } from '../store/useSessionStore'

const MAX_SECONDS = 8 * 60
const OFFSET_RANGE = 60
const PEAK_BUCKETS = 600
const LENGTHS = [4, 8, 16, 32] as const

type Phase = 'decode' | 'download' | 'init' | 'separate'
interface Work {
  deck: Deck
  phase: Phase
  done: number
  total: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
const mixOf = (only: (s: StemName) => boolean): DeckMix => ({
  on: Object.fromEntries(STEMS.map((s) => [s, only(s)])) as Record<StemName, boolean>,
  volume: 1,
})
const gainsOf = (m: DeckMix) => Object.fromEntries(STEMS.map((s) => [s, m.on[s] ? 1 : 0])) as Record<StemName, number>

const round3 = (v: number) => Math.round(v * 1000) / 1000
const durationOf = (stems: Stems) => stems.drums[0].length / SAMPLE_RATE

/** Waveform of the whole song, scaled so its loudest bucket is 1. */
function peaksOf(stems: Stems): Float32Array {
  const peaks = computePeaks([sumToMono(STEMS.map((s) => stems[s]))], PEAK_BUCKETS)
  let max = 0
  for (const v of peaks) if (v > max) max = v
  if (max > 0) for (let i = 0; i < peaks.length; i++) peaks[i] /= max
  return peaks
}

const drumsOf = (stems: Stems) => toMono(stems.drums[0], stems.drums[1])
const gridOf = (drums: Float32Array, bpm: number | null) => (bpm ? detectGrid(drums, SAMPLE_RATE, bpm) : null)

/** Tempo, beat grid and key of a separated song: drums give the beat, the harmonic stems the key. */
function analyse(stems: Stems) {
  const drums = drumsOf(stems)
  const bpm = detectBpm(drums, SAMPLE_RATE)
  const grid = gridOf(drums, bpm)
  const key = detectKey(sumToMono([stems.bass, stems.other, stems.piano, stems.guitar]), SAMPLE_RATE)
  return { bpm, key, grid }
}

/** Waits a frame so the "analysing" message paints before the blocking work. */
const nextFrame = () => new Promise<void>((r) => setTimeout(r, 30))

function autoMatch(a: Song, b: Song) {
  const rate = a.bpm && b.bpm ? clamp(tempoRatio(a.bpm, b.bpm), RATE_MIN, RATE_MAX) : 1
  const semitones = a.key && b.key ? semitoneShift(a.key, b.key) : 0
  const rounded = Math.round(rate * 1000) / 1000
  // First downbeat of A on a downbeat of B.
  const offset = a.grid && b.grid ? alignOffset(a.grid, b.grid, rounded, OFFSET_RANGE) : 0
  return { rate: rounded, semitones, offset: Math.round(offset * 1000) / 1000 }
}

export default function Mashup() {
  const { t } = useTranslation()
  const { a, b, setSong, setBpm } = useMashupStore()
  const studio = useSessionStore()

  const [work, setWork] = useState<Work | null>(null)
  const [analysing, setAnalysing] = useState<Deck | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [backend, setBackend] = useState<'webgpu' | 'wasm' | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const abort = useRef<AbortController | null>(null)

  const [rateA, setRateA] = useState(1)
  const [semA, setSemA] = useState(0)
  const [semB, setSemB] = useState(0)
  const [offset, setOffset] = useState(0)
  const [mixA, setMixA] = useState<DeckMix>(() => mixOf((s) => s === 'vocals'))
  const [mixB, setMixB] = useState<DeckMix>(() => mixOf((s) => s !== 'vocals'))
  // Section of B to loop and export: start bar and length in bars (null = whole song).
  const [startB, setStartB] = useState(1)
  const [bars, setBars] = useState<number | null>(null)

  const player = useRef<MashupPlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [exporting, setExporting] = useState(false)

  useEffect(() => () => abort.current?.abort(), [])

  useEffect(() => {
    if (!work) return
    setElapsed(0)
    const started = Date.now()
    const id = setInterval(() => setElapsed((Date.now() - started) / 1000), 500)
    return () => clearInterval(id)
  }, [work?.deck]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(
    async (deck: Deck, fileName: string, stems: Stems) => {
      setSong(deck, { fileName, stems, bpm: null, key: null, grid: null })
      setAnalysing(deck)
      await nextFrame()
      try {
        setSong(deck, { fileName, stems, ...analyse(stems) })
      } finally {
        setAnalysing(null)
      }
    },
    [setSong],
  )

  const { songs: saved } = useLibrarySongs()
  const librarySongs = useMemo(
    () => saved.filter((s) => s.sampleRate === SAMPLE_RATE && s.duration <= MAX_SECONDS),
    [saved],
  )

  const takeLibrary = async (deck: Deck, id: string) => {
    setNote(null)
    setError(null)
    setAnalysing(deck)
    try {
      const song = await library.load(id)
      await load(deck, song.meta.name, song.stems)
    } catch (e) {
      setAnalysing(null)
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const onFile = async (deck: Deck, file: File) => {
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setNote(null)
    setError(null)
    setBackend(null)
    setWork({ deck, phase: 'decode', done: 0, total: 1 })
    try {
      const audio = await decodeFile(file)
      if (audio.left.length / audio.sampleRate > MAX_SECONDS) {
        setWork(null)
        setNote(t('mashup.tooLong'))
        return
      }
      const stems = await separate(audio, {
        signal: ctl.signal,
        onBackend: setBackend,
        onProgress: (phase, done, total) => setWork({ deck, phase, done, total }),
      })
      setWork(null)
      await load(deck, file.name, stems)
    } catch (e) {
      setWork(null)
      if (e instanceof DOMException && e.name === 'AbortError') setNote(t('studio.cancelled'))
      else setError(e instanceof Error ? e.message : String(e))
    }
  }

  // Songs changed: start again from the automatic match.
  const pairKey = a && b && !analysing ? `${a.fileName}|${b.fileName}|${a.bpm}|${b.bpm}` : ''
  const match = useCallback(() => {
    if (!a || !b) return
    const m = autoMatch(a, b)
    setRateA(m.rate)
    setSemA(m.semitones)
    setSemB(0)
    setOffset(m.offset)
    setStartB(1)
    setBars(null)
  }, [a, b])
  useEffect(() => {
    if (pairKey) match()
  }, [pairKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // One player per pair of songs.
  const stemsA = a?.stems
  const stemsB = b?.stems
  const peaksA = useMemo(() => (stemsA ? peaksOf(stemsA) : null), [stemsA])
  const peaksB = useMemo(() => (stemsB ? peaksOf(stemsB) : null), [stemsB])
  const durA = stemsA ? durationOf(stemsA) : 0
  const durB = stemsB ? durationOf(stemsB) : 0
  const gridA = a?.grid ?? null
  const gridB = b?.grid ?? null
  const totalBars = gridB ? barCount(gridB, durB) : 0
  const sectionsA = useMemo(() => (stemsA && gridA ? detectSections(stemsA, gridA) : []), [stemsA, gridA])
  const sectionsB = useMemo(() => (stemsB && gridB ? detectSections(stemsB, gridB) : []), [stemsB, gridB])
  const range = sectionRange(gridB, startB, bars, durB)
  const section = bars !== null && gridB ? range : null
  const looping = useRef(false)
  looping.current = section !== null
  useEffect(() => {
    if (!stemsA || !stemsB) return
    let cancelled = false
    let p: MashupPlayer | null = null
    setReady(false)
    setPlaying(false)
    setPosition(0)
    MashupPlayer.create(stemsA, stemsB).then(
      (created) => {
        if (cancelled) return created.dispose()
        p = created
        player.current = created
        setReady(true)
      },
      (e: unknown) => !cancelled && setError(t('mashup.error', { message: e instanceof Error ? e.message : String(e) })),
    )
    return () => {
      cancelled = true
      p?.dispose()
      player.current = null
      setReady(false)
    }
  }, [stemsA, stemsB]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ready) player.current?.setRateA(rateA)
  }, [ready, rateA])
  useEffect(() => {
    if (ready) player.current?.setOffset(offset)
  }, [ready, offset])
  useEffect(() => {
    if (ready) player.current?.setRange(section)
  }, [ready, section?.start, section?.end]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready) player.current?.setSemitones('a', semA)
  }, [ready, semA])
  useEffect(() => {
    if (ready) player.current?.setSemitones('b', semB)
  }, [ready, semB])
  useEffect(() => {
    const p = player.current
    if (!ready || !p) return
    for (const s of STEMS) p.setGain('a', s, mixA.on[s] ? 1 : 0)
    p.setVolume('a', mixA.volume)
  }, [ready, mixA])
  useEffect(() => {
    const p = player.current
    if (!ready || !p) return
    for (const s of STEMS) p.setGain('b', s, mixB.on[s] ? 1 : 0)
    p.setVolume('b', mixB.volume)
  }, [ready, mixB])

  // Playhead loop.
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      const p = player.current
      if (!p) return
      const end = p.loopRange.end
      if (looping.current && p.currentTime >= end) {
        p.seek(p.loopRange.start)
        setPosition(p.loopRange.start)
        id = requestAnimationFrame(tick)
        return
      }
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
    } else {
      void p.play().then(() => setPlaying(true))
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.isContentEditable) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  const seek = (time: number) => {
    player.current?.seek(time)
    setPosition(time)
  }

  const exportWav = async () => {
    if (!a || !b) return
    setExporting(true)
    try {
      const deck = (song: Song, mix: DeckMix, rate: number, semitones: number): DeckSettings => ({
        stems: song.stems,
        gains: gainsOf(mix),
        rate,
        semitones,
        volume: mix.volume,
      })
      const [l, r] = await renderMashup({ a: deck(a, mixA, rateA, semA), b: deck(b, mixB, 1, semB), offset, range: section ?? undefined })
      const blob = new Blob([encodeWav([l, r], SAMPLE_RATE)], { type: 'audio/wav' })
      downloadBlob(blob, `mashup-${baseName(a.fileName)}-${baseName(b.fileName)}.wav`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setExporting(false)
    }
  }

  const beat = b?.bpm ? 60 / b.bpm : 0.5
  const nudge = (by: number) => setOffset((o) => clamp(Math.round((o + by) * 1000) / 1000, -OFFSET_RANGE, OFFSET_RANGE))
  // Where the first downbeat of A falls in B.
  const landing = a?.grid && b?.grid ? barBeat(b.grid, offset + firstDownbeat(a.grid) / rateA) : null
  const nudgeClass = 'shrink-0 rounded px-2 py-0.5 text-xs text-accent hover:bg-violet-50 dark:hover:bg-violet-950/40'
  const busy = work !== null || analysing !== null
  const both = a && b && !analysing
  const toggleStem = (set: typeof setMixA) => (s: StemName) =>
    set((m) => ({ ...m, on: { ...m.on, [s]: !m.on[s] } }))
  const signed = (n: number) => (n > 0 ? `+${n}` : String(n))
  // Bar of A heard at the start of the section; changing it moves A so that bar lands there.
  const barA = gridA && gridB ? barBeat(gridA, (range.start - offset) * rateA).bar : null
  const setBarA = (n: number) => {
    if (!gridA || !gridB || !Number.isFinite(n)) return
    setOffset(clamp(round3(offsetForBars(gridA, gridB, rateA, Math.round(n), startB)), -OFFSET_RANGE, OFFSET_RANGE))
  }
  const fieldClass =
    'w-20 rounded border border-slate-300 bg-transparent px-2 py-1 text-sm tabular-nums disabled:opacity-50 dark:border-slate-700'

  const slot = (deck: Deck) => (
    <Slot
      deck={deck}
      song={deck === 'a' ? a : b}
      busy={work?.deck === deck || analysing === deck}
      locked={busy && work?.deck !== deck && analysing !== deck}
      canTakeStudio={studio.stems !== null && studio.sampleRate === SAMPLE_RATE}
      onFile={(f) => void onFile(deck, f)}
      onTakeStudio={() => studio.stems && void load(deck, studio.fileName, studio.stems)}
      librarySongs={librarySongs}
      onTakeLibrary={(id) => void takeLibrary(deck, id)}
      onClear={() => setSong(deck, null)}
      onBpm={(bpm) => {
        const song = deck === 'a' ? a : b
        if (song) setBpm(deck, bpm, gridOf(drumsOf(song.stems), bpm))
      }}
    />
  )

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">{t('mashup.title')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('mashup.lead')}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {slot('a')}
        {slot('b')}
      </div>

      {work && (
        <Progress
          label={t(`studio.phase.${work.phase}`)}
          done={work.done}
          total={work.total}
          bytes={work.phase === 'download'}
          elapsed={t('studio.elapsed', { time: formatTime(elapsed) })}
          backend={backend && t(`studio.backend.${backend}`)}
          cancel={t('studio.cancel')}
          onCancel={() => abort.current?.abort()}
        />
      )}

      {note && (
        <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">{note}</p>
      )}
      {error && (
        <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">{error}</p>
      )}

      {!both && !busy && <p className="mt-6 text-sm text-slate-500">{t('mashup.needBoth')}</p>}

      {both && (
        <div className="mt-8 space-y-4" data-testid="mashup-controls">
          {!ready && !error && <p className="text-sm text-slate-500">{t('mashup.loading')}</p>}
          <Transport playing={playing} position={position} duration={player.current?.duration ?? 0} onToggle={toggle} onSeek={seek} />

          {peaksA && peaksB && (
            <Timeline
              peaksA={peaksA}
              peaksB={peaksB}
              durA={durA}
              durB={durB}
              gridA={gridA}
              gridB={gridB}
              rateA={rateA}
              offset={offset}
              range={section}
              position={position}
              beat={beat}
              offsetLimit={OFFSET_RANGE}
              onOffset={setOffset}
              onSeek={seek}
            />
          )}

          <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900" data-testid="section">
            <p className="text-sm font-medium">{t('mashup.section')}</p>
            {!(gridA && gridB) && <p className="mt-1 text-xs text-slate-500">{t('mashup.sectionNoGrid')}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              {sectionsB.length > 0 && (
                <SectionPick
                  label={`B: ${t('sections.pick')}`}
                  sections={sectionsB}
                  testId="section-pick-b"
                  onPick={(sec) => {
                    setStartB(sec.startBar)
                    setBars(sec.bars)
                  }}
                />
              )}
              <label className="flex items-center gap-2">
                <span>{t('mashup.startBar')}</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, totalBars)}
                  value={startB}
                  disabled={!gridB}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value))
                    if (Number.isFinite(n)) setStartB(clamp(n, 1, Math.max(1, totalBars)))
                  }}
                  className={fieldClass}
                />
              </label>
              <label className="flex items-center gap-2">
                <span>{t('mashup.length')}</span>
                <select
                  value={bars ?? ''}
                  disabled={!gridB}
                  onChange={(e) => setBars(e.target.value ? Number(e.target.value) : null)}
                  className={`${fieldClass} w-auto dark:bg-slate-900`}
                >
                  <option value="">{t('mashup.whole')}</option>
                  {(bars !== null && !(LENGTHS as readonly number[]).includes(bars) ? [...LENGTHS, bars] : LENGTHS).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {sectionsA.length > 0 && gridB && (
                <SectionPick
                  label={`A: ${t('sections.pick')}`}
                  sections={sectionsA}
                  testId="section-pick-a"
                  onPick={(sec) => setBarA(sec.startBar)}
                />
              )}
              <label className="flex items-center gap-2">
                <span>{t('mashup.barA')}</span>
                <input
                  type="number"
                  value={barA ?? ''}
                  disabled={barA === null}
                  onChange={(e) => setBarA(Number(e.target.value))}
                  className={fieldClass}
                />
              </label>
            </div>
          </div>

          <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">{t('mashup.matchHint')}</p>
              <button
                type="button"
                onClick={match}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                {t('mashup.match')}
              </button>
            </div>
            <label className="mt-3 flex items-center gap-3 text-sm">
              <span className="w-28 shrink-0">{t('mashup.tempoA')}</span>
              <input
                type="range"
                min={RATE_MIN}
                max={RATE_MAX}
                step={0.005}
                value={rateA}
                onChange={(e) => setRateA(Number(e.target.value))}
                className="w-full accent-accent"
              />
              <span className="w-16 text-right tabular-nums text-slate-600 dark:text-slate-400">
                {a.bpm ? `${Math.round(a.bpm * rateA)}` : `${Math.round(rateA * 100)}%`}
              </span>
            </label>
            <label className="mt-2 flex items-center gap-3 text-sm">
              <span className="w-28 shrink-0">{t('mashup.offset')}</span>
              <button type="button" onClick={() => nudge(-4 * beat)} className={nudgeClass}>
                {t('mashup.barBack')}
              </button>
              <button type="button" onClick={() => nudge(-beat)} className={nudgeClass}>
                {t('mashup.beatBack')}
              </button>
              <input
                type="range"
                min={-OFFSET_RANGE}
                max={OFFSET_RANGE}
                step={0.05}
                value={offset}
                onChange={(e) => setOffset(Number(e.target.value))}
                className="w-full accent-accent"
              />
              <button type="button" onClick={() => nudge(beat)} className={nudgeClass}>
                {t('mashup.beatForward')}
              </button>
              <button type="button" onClick={() => nudge(4 * beat)} className={nudgeClass}>
                {t('mashup.barForward')}
              </button>
              <span className="w-16 text-right tabular-nums text-slate-600 dark:text-slate-400">{signed(Math.round(offset * 100) / 100)} s</span>
            </label>
            {landing && (
              <p className="mt-1 text-right text-xs text-slate-500" data-testid="bar-beat">
                {t('mashup.barBeat', landing)}
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <DeckPanel
              title={t('mashup.slotA')}
              testId="deck-a"
              mix={mixA}
              semitones={semA}
              pitchLabel={t('mashup.pitchA')}
              onToggle={toggleStem(setMixA)}
              onVolume={(v) => setMixA((m) => ({ ...m, volume: v }))}
              onSemitones={setSemA}
            />
            <DeckPanel
              title={t('mashup.slotB')}
              testId="deck-b"
              mix={mixB}
              semitones={semB}
              pitchLabel={t('mashup.pitchB')}
              onToggle={toggleStem(setMixB)}
              onVolume={(v) => setMixB((m) => ({ ...m, volume: v }))}
              onSemitones={setSemB}
            />
          </div>

          <button
            type="button"
            onClick={() => void exportWav()}
            disabled={exporting}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {exporting ? t('mashup.exporting') : t('mashup.export')}
          </button>
        </div>
      )}
    </main>
  )
}

/** Picks a detected section; the select resets so the manual fields stay the source of truth. */
function SectionPick({
  label,
  sections,
  testId,
  onPick,
}: {
  label: string
  sections: Section[]
  testId: string
  onPick: (s: Section) => void
}) {
  const { t } = useTranslation()
  return (
    <label className="flex items-center gap-2">
      <span>
        {label} <span className="text-xs text-slate-500">({t('sections.approx')})</span>
      </span>
      <select
        value=""
        data-testid={testId}
        onChange={(e) => {
          const sec = sections[Number(e.target.value)]
          if (sec) onPick(sec)
        }}
        className="rounded border border-slate-300 bg-transparent px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
      >
        <option value="">{t('sections.none')}</option>
        {sections.map((sec, i) => (
          <option key={sec.startBar} value={i}>
            {t(`sections.kind.${sec.kind}`)} {sec.letter} · {sec.startBar}–{sec.startBar + sec.bars - 1}
          </option>
        ))}
      </select>
    </label>
  )
}
