import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { StemMix } from '../../audio/mix'
import { computePeaks } from '../../audio/peaks'
import type { StemName } from '../../engine/constants'

export const STEM_COLORS: Record<StemName, string> = {
  drums: '#f59e0b',
  bass: '#ef4444',
  other: '#64748b',
  vocals: '#8b5cf6',
  guitar: '#10b981',
  piano: '#0ea5e9',
}

const BUCKETS = 1000

interface Props {
  stem: StemName
  channels: readonly [Float32Array, Float32Array]
  mix: StemMix
  silent: boolean
  duration: number
  position: number
  onChange: (patch: Partial<StemMix>) => void
  onSeek: (t: number) => void
  onDownload?: () => void
  loop?: { start: number; end: number } | null
}

export function StemRow({ stem, channels, mix, silent, duration, position, onChange, onSeek, onDownload, loop }: Props) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const peaks = useMemo(() => computePeaks(channels, BUCKETS), [channels])
  const color = STEM_COLORS[stem]
  const name = t(`studio.stems.${stem}`)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const w = el.clientWidth
      const h = el.clientHeight
      if (!w || !h) return
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      const ctx = el.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = color
      const mid = h / 2
      const step = w / peaks.length
      for (let i = 0; i < peaks.length; i++) {
        const a = Math.max(0.5, peaks[i] * mid)
        ctx.fillRect(i * step, mid - a, Math.max(step, 1), a * 2)
      }
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [peaks, color])

  const btn = (active: boolean) =>
    `w-8 rounded-md py-1 text-xs font-semibold ${
      active ? 'bg-accent text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
    }`

  return (
    <div data-testid="stem-row" className="flex items-center gap-3 rounded-lg bg-white p-2 shadow-sm dark:bg-slate-900">
      <div className="flex w-32 shrink-0 flex-col gap-1.5 sm:w-40">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <span className="truncate text-sm font-medium">{name}</span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className={btn(mix.muted)} aria-pressed={mix.muted} title={t('studio.mute')} onClick={() => onChange({ muted: !mix.muted })}>
            M
          </button>
          <button type="button" className={btn(mix.solo)} aria-pressed={mix.solo} title={t('studio.solo')} onClick={() => onChange({ solo: !mix.solo })}>
            S
          </button>
          {onDownload && (
          <button
            type="button"
            className="ml-auto rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
            title={t('studio.export.stem', { stem: name })}
            aria-label={t('studio.export.stem', { stem: name })}
            onClick={onDownload}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
            </svg>
          </button>
          )}
        </div>
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.01}
          value={mix.volume}
          aria-label={`${name}: ${t('studio.volume')}`}
          onChange={(e) => onChange({ volume: Number(e.target.value) })}
          className="w-full accent-[color:var(--color-accent)]"
        />
      </div>
      <div
        className={`relative h-16 min-w-0 flex-1 cursor-pointer transition-opacity ${silent ? 'opacity-30' : ''}`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          onSeek(((e.clientX - r.left) / r.width) * duration)
        }}
      >
        <canvas ref={canvas} className="h-full w-full" />
        {loop && duration > 0 && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 bg-accent/15 ring-1 ring-accent/40 ring-inset"
            style={{ left: `${(loop.start / duration) * 100}%`, width: `${((loop.end - loop.start) / duration) * 100}%` }}
          />
        )}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-px bg-slate-900 dark:bg-white"
          style={{ left: `${duration ? (position / duration) * 100 : 0}%` }}
        />
      </div>
    </div>
  )
}
