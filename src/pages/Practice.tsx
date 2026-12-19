import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { detectBpm, detectGrid, toMono, type Grid } from '../audio/analysis'
import { Metronome } from '../audio/metronome'
import { MetronomePanel } from '../components/practice/MetronomePanel'
import { PRESETS, presetFor, type PresetId } from '../audio/effects'
import { baseName, downloadBlob } from '../audio/format'
import { effectiveGains } from '../audio/mix'
import { renderPractice } from '../audio/practice-export'
import { StretchPlayer, type Loop } from '../audio/stretch'
import { detectSections, type Section } from '../audio/structure'
import { applyRecipe, type Recipe } from '../audio/recipes'
import { LoopBar } from '../components/practice/LoopBar'
import { Presets } from '../components/practice/Presets'
import { Recipes } from '../components/practice/Recipes'
import { SectionLabels } from '../components/practice/SectionLabels'
import { TempoPitch } from '../components/practice/TempoPitch'
import { StemRow } from '../components/studio/StemRow'
import { Transport } from '../components/studio/Transport'
import { SAMPLE_RATE, STEMS } from '../engine/constants'
import { encodeWav } from '../engine/wav'
import { useSessionStore } from '../store/useSessionStore'

const MIN_LOOP = 0.1

type Status = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string }

export default function Practice() {
  const { t } = useTranslation()
  const { fileName, stems, mix, setStem, setMix } = useSessionStore()
  const [status, setStatus] = useState<Status>({ kind: 'loading' })

  const player = useRef<StretchPlayer | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [semitones, setSemitones] = useState(0)
  const [reverb, setReverb] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [loop, setLoop] = useState<Loop | null>(null)
  const markA = useRef<number | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [grid, setGrid] = useState<Grid | null>(null)
  const metronome = useRef<Metronome | null>(null)
  const [clickOn, setClickOn] = useState(false)
  const [countInOn, setCountInOn] = useState(false)
  const [clickVolume, setClickVolume] = useState(0.6)
  const [counting, setCounting] = useState(false)

  // Section detection runs after the first paint; without a beat grid there are no labels.
  useEffect(() => {
    setSections([])
    setGrid(null)
    if (!stems) return
    const id = setTimeout(() => {
      const drums = toMono(stems.drums[0], stems.drums[1])
      const bpm = detectBpm(drums, SAMPLE_RATE)
      const g = bpm ? detectGrid(drums, SAMPLE_RATE, bpm) : null
      setGrid(g)
      setSections(g ? detectSections(stems, g) : [])
    }, 0)
    return () => clearTimeout(id)
  }, [stems])

  // Settings are read when a player is created, without recreating it on change.
  const settings = useRef({ rate, semitones, reverb })
  settings.current = { rate, semitones, reverb }

  useEffect(() => {
    if (!stems) return
    let cancelled = false
    let created: StretchPlayer | null = null
    setStatus({ kind: 'loading' })
    setPlaying(false)
    setPosition(0)
    setLoop(null)
    markA.current = null
    StretchPlayer.create(stems).then(
      (p) => {
        if (cancelled) {
          p.dispose()
          return
        }
        created = p
        p.setRate(settings.current.rate)
        p.setSemitones(settings.current.semitones)
        p.setReverb(settings.current.reverb, true)
        player.current = p
        metronome.current = new Metronome(p.ctx)
        setDuration(p.duration)
        setStatus({ kind: 'ready' })
      },
      (err: unknown) => {
        if (!cancelled) setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
      },
    )
    return () => {
      cancelled = true
      metronome.current?.dispose()
      metronome.current = null
      created?.dispose()
      player.current = null
    }
  }, [stems])

  const ready = status.kind === 'ready'

  useEffect(() => {
    const p = player.current
    if (!p) return
    const g = effectiveGains(mix)
    for (const s of STEMS) p.setGain(s, g[s])
  }, [mix, ready])

  // Playhead loop. Without a loop, playback stops at the end.
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      const p = player.current
      if (!p) return
      if (!loop && p.currentTime >= p.duration) {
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
  }, [playing, loop])

  // The click follows the player while it plays; it has its own output, so the WAV export never hears it.
  const metronomeOn = clickOn && grid !== null
  useEffect(() => {
    const m = metronome.current
    const p = player.current
    if (!m || !p || !grid || !metronomeOn || !playing) return
    m.start(p, grid)
    return () => m.stop()
  }, [metronomeOn, playing, grid, ready])

  useEffect(() => {
    metronome.current?.setVolume(clickVolume)
  }, [clickVolume, ready])

  const countingRef = useRef(false)
  const toggle = useCallback(() => {
    const p = player.current
    if (!p || countingRef.current) return
    if (p.isPlaying) {
      p.pause()
      setPlaying(false)
      setPosition(p.currentTime)
      return
    }
    const m = metronome.current
    if (!countInOn || !grid || !m) {
      void p.play().then(() => setPlaying(true))
      return
    }
    // Count-in: four clicks at the played tempo, then playback from the loop start (or the playhead).
    const ctx = p.ctx
    const resumed = ctx instanceof AudioContext && ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()
    countingRef.current = true
    setCounting(true)
    void resumed.then(() => {
      const l = p.loopRange
      if (l) p.seek(l.start)
      const begin = m.countIn(grid, p.currentTime, p.playbackRate, ctx.currentTime + 0.05)
      return p.play(begin)
    }).then(() => {
      setPlaying(true)
    }).finally(() => {
      countingRef.current = false
      setCounting(false)
    })
  }, [countInOn, grid])

  const seek = useCallback((time: number) => {
    const p = player.current
    if (!p) return
    p.seek(time)
    metronome.current?.resync()
    setPosition(p.currentTime)
  }, [])

  const applyLoop = useCallback((l: Loop | null) => {
    const p = player.current
    if (!p) return
    const next = l && l.end - l.start >= MIN_LOOP ? l : null
    p.setLoop(next)
    metronome.current?.resync()
    setLoop(next)
    if (!next) markA.current = null
    setPosition(p.currentTime)
  }, [])

  const setA = useCallback(() => {
    const p = player.current
    if (!p) return
    const pos = p.currentTime
    markA.current = pos
    if (loop && loop.end - pos >= MIN_LOOP) applyLoop({ start: pos, end: loop.end })
  }, [loop, applyLoop])

  const setB = useCallback(() => {
    const p = player.current
    if (!p) return
    const pos = p.currentTime
    const start = loop?.start ?? markA.current ?? 0
    if (pos - start >= MIN_LOOP) applyLoop({ start, end: pos })
  }, [loop, applyLoop])

  const changeRate = (r: number) => {
    player.current?.setRate(r)
    metronome.current?.resync()
    setRate(r)
  }
  const changeSemitones = (n: number) => {
    player.current?.setSemitones(n)
    setSemitones(n)
  }
  const changeReverb = (m: number) => {
    player.current?.setReverb(m)
    setReverb(m)
  }
  const preset = presetFor(rate, semitones, reverb)
  const applyPreset = (id: PresetId) => {
    const p = PRESETS[id]
    changeRate(p.rate)
    changeSemitones(p.semitones)
    changeReverb(p.reverb)
  }

  const applyMixRecipe = (r: Recipe) => setMix(applyRecipe(mix, r, STEMS))

  const exportWav = async () => {
    if (!stems) return
    setExporting(true)
    setExportError(null)
    try {
      const [l, r] = await renderPractice({ stems, gains: effectiveGains(mix), rate, semitones, reverb, loop })
      const blob = new Blob([encodeWav([l, r], SAMPLE_RATE)], { type: 'audio/wav' })
      downloadBlob(blob, `${baseName(fileName || 'stemdeck')}-${preset}.wav`)
    } catch (e) {
      setExportError(e instanceof Error ? e.message : String(e))
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    if (!ready) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.isContentEditable)) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      } else if (e.key === '[') {
        setA()
      } else if (e.key === ']') {
        setB()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, toggle, setA, setB])

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('practice.title')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('practice.lead')}</p>

      {!stems && (
        <div className="mt-6 rounded-xl border-2 border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
          <p className="text-slate-500">{t('practice.empty')}</p>
          <a
            href="#/studio"
            className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            {t('practice.toStudio')}
          </a>
        </div>
      )}

      {stems && status.kind === 'loading' && (
        <p className="mt-6 text-sm text-slate-500" aria-live="polite">
          {t('practice.loading')}
        </p>
      )}

      {stems && status.kind === 'error' && (
        <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {t('practice.error', { message: status.message })}
        </p>
      )}

      {stems && ready && (
        <div className="mt-6 space-y-3" data-testid="practice-ready">
          <p className="truncate font-medium">{fileName}</p>
          <Transport playing={playing} position={position} duration={duration} onToggle={toggle} onSeek={seek} />
          <TempoPitch rate={rate} semitones={semitones} onRate={changeRate} onSemitones={changeSemitones} />
          <MetronomePanel
            bpm={grid ? grid.bpm * rate : null}
            clickOn={metronomeOn}
            countIn={countInOn && grid !== null}
            counting={counting}
            volume={clickVolume}
            onClick={() => setClickOn((v) => !v)}
            onCountIn={() => setCountInOn((v) => !v)}
            onVolume={setClickVolume}
          />
          <Presets
            preset={preset}
            reverb={reverb}
            exporting={exporting}
            onPreset={applyPreset}
            onReverb={changeReverb}
            onExport={() => void exportWav()}
          />
          {exportError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
              {t('practice.error', { message: exportError })}
            </p>
          )}
          <SectionLabels sections={sections} duration={duration} loop={loop} onLoop={applyLoop} />
          <LoopBar
            loop={loop}
            position={position}
            duration={duration}
            onLoop={applyLoop}
            onSetA={setA}
            onSetB={setB}
          />
          <Recipes mix={mix} onApply={applyMixRecipe} />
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
                loop={loop}
                onChange={(patch) => setStem(s, patch)}
                onSeek={seek}
              />
            ))
          })()}
        </div>
      )}
    </section>
  )
}
