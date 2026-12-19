import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { detectBpm, detectGrid, toMono, type Grid } from '../audio/analysis'
import { calibrate, reportedLatency } from '../audio/latency'
import { Metronome } from '../audio/metronome'
import { MicError, openMic, startRecording, type Recording } from '../audio/recorder'
import { TakeVoice, takeSongStart, type PracticeTake } from '../audio/take'
import { MetronomePanel } from '../components/practice/MetronomePanel'
import { SpeedTrainer } from '../components/practice/SpeedTrainer'
import { DEFAULT_TRAINER, nextRate, type TrainerSettings } from '../audio/trainer'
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
import { RecordPanel } from '../components/practice/RecordPanel'
import { SectionLabels } from '../components/practice/SectionLabels'
import { TempoPitch } from '../components/practice/TempoPitch'
import { StemRow } from '../components/studio/StemRow'
import { Transport } from '../components/studio/Transport'
import { SAMPLE_RATE, STEMS } from '../engine/constants'
import { encodeWav } from '../engine/wav'
import { useSessionStore } from '../store/useSessionStore'

const MIN_LOOP = 0.1

/** A recording in progress: the song was at `songStart` when playback began at context time `begin`. */
interface ActiveRec {
  recording: Recording
  stream: MediaStream
  begin: number
  songStart: number
  rate: number
}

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
  const voice = useRef<TakeVoice | null>(null)
  const rec = useRef<ActiveRec | null>(null)
  const [recording, setRecording] = useState(false)
  const [take, setTake] = useState<PracticeTake | null>(null)
  const [takeVolume, setTakeVolume] = useState(0.8)
  const [takeMuted, setTakeMuted] = useState(false)
  const [includeTake, setIncludeTake] = useState(true)
  const [calibrated, setCalibrated] = useState<number | null>(null)
  const [nudgeMs, setNudgeMs] = useState(0)
  const [calibrating, setCalibrating] = useState(false)
  const [recError, setRecError] = useState<string | null>(null)
  const [trainerOn, setTrainerOn] = useState(false)
  const [trainer, setTrainer] = useState<TrainerSettings>(DEFAULT_TRAINER)
  const [laps, setLaps] = useState(0)
  const trainerRef = useRef({ on: false, settings: DEFAULT_TRAINER, laps: 0 })
  trainerRef.current = { on: trainerOn, settings: trainer, laps }
  /** Where the playhead was on the previous frame: a jump back inside the loop is one finished lap. */
  const lastPos = useRef(0)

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
    setTake(null)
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
        voice.current = new TakeVoice(p.ctx as AudioContext)
        setDuration(p.duration)
        setStatus({ kind: 'ready' })
      },
      (err: unknown) => {
        if (!cancelled) setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
      },
    )
    return () => {
      cancelled = true
      const r = rec.current
      if (r) {
        rec.current = null
        void r.recording.stop().catch(() => undefined)
        r.stream.getTracks().forEach((tr) => tr.stop())
        setRecording(false)
      }
      voice.current?.dispose()
      voice.current = null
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

  // Ends a recording: the count-in is cut off and the take is pinned to the song position it began at.
  const stopRec = useCallback(async () => {
    const r = rec.current
    if (!r) return
    rec.current = null
    const p = player.current
    if (p?.isPlaying) p.pause()
    voice.current?.stop()
    setPlaying(false)
    setRecording(false)
    if (p) setPosition(p.currentTime)
    try {
      const raw = await r.recording.stop()
      const sr = raw.sampleRate
      const idx0 = Math.max(0, Math.ceil((r.begin - raw.startTime) * sr))
      const samples = raw.samples.slice(idx0)
      if (samples.length < sr * 0.2) return
      const songAt = r.songStart + (raw.startTime + idx0 / sr - r.begin) * r.rate
      setTake({ samples, sampleRate: sr, rate: r.rate, songAt })
    } catch (e) {
      setRecError(e instanceof Error ? e.message : String(e))
    } finally {
      r.stream.getTracks().forEach((tr) => tr.stop())
    }
  }, [])

  // Playhead loop. Without a loop, playback stops at the end; a recording stops after one loop pass or at the end.
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      const p = player.current
      if (!p) return
      const r = rec.current
      if (r) {
        const l = p.loopRange
        const done = l
          ? p.ctx.currentTime >= r.begin + (l.end - l.start) / p.playbackRate + 0.15
          : p.currentTime >= p.duration
        if (done) {
          void stopRec()
          return
        }
      }
      if (!loop && p.currentTime >= p.duration) {
        voice.current?.stop()
        p.pause()
        p.seek(0)
        setPlaying(false)
        setPosition(0)
        return
      }
      const now = p.currentTime
      const tr = trainerRef.current
      if (loop && tr.on && !rec.current && now < lastPos.current - 0.05) {
        const lap = tr.laps + 1
        tr.laps = lap
        setLaps(lap)
        const { step, max, everyN } = tr.settings
        const r = nextRate(p.playbackRate, step, max, everyN, lap)
        if (r !== p.playbackRate) changeRateRef.current(r)
      }
      lastPos.current = now
      voice.current?.pump(p)
      setPosition(now)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, loop, stopRec])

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

  // A take plays only at the tempo it was recorded at, and never over a new recording.
  const ctxLatency = ready && player.current ? reportedLatency(player.current.ctx as AudioContext) : 0
  const latency = (calibrated ?? ctxLatency) + nudgeMs / 1000
  const rateMismatch = take !== null && Math.abs(take.rate - rate) > 1e-6
  const usableTake = take && !rateMismatch ? take : null
  useEffect(() => {
    const v = voice.current
    const p = player.current
    if (!v || !p) return
    v.setTake(recording ? null : usableTake, latency)
    v.sync(p)
  }, [usableTake, latency, recording, ready])

  useEffect(() => {
    voice.current?.setVolume(takeMuted ? 0 : takeVolume)
  }, [takeVolume, takeMuted, ready])

  const countingRef = useRef(false)
  const toggle = useCallback(() => {
    const p = player.current
    if (!p || countingRef.current) return
    if (rec.current) {
      void stopRec()
      return
    }
    if (p.isPlaying) {
      p.pause()
      voice.current?.stop()
      setPlaying(false)
      setPosition(p.currentTime)
      return
    }
    const m = metronome.current
    if (!countInOn || !grid || !m) {
      void p.play().then(() => {
        voice.current?.sync(p)
        setPlaying(true)
      })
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
      voice.current?.sync(p)
      setPlaying(true)
    }).finally(() => {
      countingRef.current = false
      setCounting(false)
    })
  }, [countInOn, grid, stopRec])

  const seek = useCallback((time: number) => {
    const p = player.current
    if (!p) return
    if (rec.current) void stopRec()
    p.seek(time)
    metronome.current?.resync()
    voice.current?.sync(p)
    lastPos.current = p.currentTime
    setPosition(p.currentTime)
  }, [stopRec])

  const applyLoop = useCallback((l: Loop | null) => {
    const p = player.current
    if (!p) return
    const next = l && l.end - l.start >= MIN_LOOP ? l : null
    if (rec.current) void stopRec()
    p.setLoop(next)
    metronome.current?.resync()
    voice.current?.sync(p)
    setLoop(next)
    if (!next) {
      markA.current = null
      setTrainerOn(false)
    }
    lastPos.current = p.currentTime
    setPosition(p.currentTime)
  }, [stopRec])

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
    if (rec.current) void stopRec()
    player.current?.setRate(r)
    metronome.current?.resync()
    setRate(r)
  }
  const changeRateRef = useRef(changeRate)
  changeRateRef.current = changeRate
  const toggleTrainer = () => {
    if (trainerOn) {
      setTrainerOn(false)
      return
    }
    setLaps(0)
    setTrainerOn(true)
    lastPos.current = player.current?.currentTime ?? 0
    changeRate(trainer.start)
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

  const micMessage = (e: unknown) => {
    if (e instanceof MicError) {
      const key = { denied: 'micDenied', missing: 'micMissing', unsupported: 'micUnsupported' } as const
      return t(`practice.${key[e.kind]}`)
    }
    return e instanceof Error ? e.message : String(e)
  }

  // Recording starts from the loop start (or the playhead), after the count-in when it is on.
  const startRec = async () => {
    const p = player.current
    if (!p || rec.current || countingRef.current || calibrating) return
    setRecError(null)
    if (p.isPlaying) {
      p.pause()
      voice.current?.stop()
      setPlaying(false)
    }
    let stream: MediaStream
    try {
      stream = await openMic()
    } catch (e) {
      setRecError(micMessage(e))
      return
    }
    const ctx = p.ctx as AudioContext
    try {
      if (ctx.state === 'suspended') await ctx.resume()
      const l = p.loopRange
      if (l) p.seek(l.start)
      const songStart = p.currentTime
      const recording = await startRecording(ctx, stream)
      const m = metronome.current
      const begin =
        countInOn && grid && m
          ? m.countIn(grid, songStart, p.playbackRate, ctx.currentTime + 0.05)
          : ctx.currentTime + 0.05
      rec.current = { recording, stream, begin, songStart, rate: p.playbackRate }
      setRecording(true)
      await p.play(begin)
      setPlaying(true)
    } catch (e) {
      rec.current = null
      setRecording(false)
      stream.getTracks().forEach((tr) => tr.stop())
      setRecError(micMessage(e))
    }
  }

  const runCalibration = async () => {
    const p = player.current
    if (!p || rec.current || calibrating) return
    if (p.isPlaying) {
      p.pause()
      voice.current?.stop()
      setPlaying(false)
      setPosition(p.currentTime)
    }
    setRecError(null)
    setCalibrating(true)
    try {
      const ctx = p.ctx as AudioContext
      if (ctx.state === 'suspended') await ctx.resume()
      const res = await calibrate(ctx)
      if (res) setCalibrated(res.latency)
      else setRecError(t('practice.calibrationFailed'))
    } catch (e) {
      setRecError(micMessage(e))
    } finally {
      setCalibrating(false)
    }
  }

  const applyMixRecipe = (r: Recipe) => setMix(applyRecipe(mix, r, STEMS))

  const exportWav = async () => {
    if (!stems) return
    setExporting(true)
    setExportError(null)
    try {
      const withTake =
        includeTake && usableTake && !takeMuted
          ? {
              samples: usableTake.samples,
              sampleRate: usableTake.sampleRate,
              songStart: takeSongStart(usableTake, latency),
              gain: takeVolume,
            }
          : undefined
      const [l, r] = await renderPractice({
        stems,
        gains: effectiveGains(mix),
        rate,
        semitones,
        reverb,
        loop,
        take: withTake,
      })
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
          <RecordPanel
            recording={recording}
            calibrating={calibrating}
            hasTake={take !== null}
            rateMismatch={rateMismatch}
            takeVolume={takeVolume}
            takeMuted={takeMuted}
            includeTake={includeTake}
            latencyMs={Math.round(latency * 1000)}
            measured={calibrated !== null}
            nudgeMs={nudgeMs}
            error={recError}
            onRecord={() => (recording ? void stopRec() : void startRec())}
            onCalibrate={() => void runCalibration()}
            onTakeVolume={setTakeVolume}
            onMute={() => setTakeMuted((v) => !v)}
            onIncludeTake={() => setIncludeTake((v) => !v)}
            onNudge={setNudgeMs}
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
          <SpeedTrainer
            on={trainerOn}
            available={loop !== null && !recording}
            settings={trainer}
            laps={laps}
            onToggle={toggleTrainer}
            onChange={setTrainer}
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
