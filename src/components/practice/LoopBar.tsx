import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatTime } from '../../audio/format'
import type { Loop } from '../../audio/stretch'

interface Props {
  loop: Loop | null
  position: number
  duration: number
  onLoop: (loop: Loop | null) => void
  onSetA: () => void
  onSetB: () => void
}

const MIN_LOOP = 0.1

export function LoopBar({ loop, position, duration, onLoop, onSetA, onSetB }: Props) {
  const { t } = useTranslation()
  const bar = useRef<HTMLDivElement>(null)
  const drag = useRef<number | null>(null)
  const [preview, setPreview] = useState<Loop | null>(null)

  const timeAt = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect()
    if (!r || r.width === 0) return 0
    return Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * duration
  }
  const span = (a: number, b: number): Loop => ({ start: Math.min(a, b), end: Math.max(a, b) })

  const shown = preview ?? loop
  const pct = (v: number) => (duration > 0 ? (v / duration) * 100 : 0)
  const btn =
    'rounded-md px-3 py-1.5 text-sm font-medium text-accent hover:bg-violet-50 disabled:opacity-40 disabled:hover:bg-transparent dark:hover:bg-violet-950/40'

  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {t('practice.loop')}:{' '}
          <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400" data-testid="loop-range">
            {shown ? `${formatTime(shown.start)} – ${formatTime(shown.end)}` : t('practice.loopOff')}
          </span>
        </span>
        <span className="flex flex-wrap gap-1">
          <button type="button" onClick={onSetA} className={btn} title={`${t('practice.setA')} ([)`}>
            {t('practice.setA')}
          </button>
          <button type="button" onClick={onSetB} className={btn} title={`${t('practice.setB')} (])`}>
            {t('practice.setB')}
          </button>
          <button type="button" onClick={() => onLoop(null)} disabled={!loop} className={btn}>
            {t('practice.clearLoop')}
          </button>
        </span>
      </div>
      <div
        ref={bar}
        data-testid="loop-bar"
        className="relative mt-2 h-8 cursor-crosshair touch-none rounded bg-slate-100 dark:bg-slate-800"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const t0 = timeAt(e.clientX)
          drag.current = t0
          setPreview({ start: t0, end: t0 })
        }}
        onPointerMove={(e) => {
          if (drag.current === null) return
          setPreview(span(drag.current, timeAt(e.clientX)))
        }}
        onPointerUp={(e) => {
          if (drag.current === null) return
          const l = span(drag.current, timeAt(e.clientX))
          drag.current = null
          setPreview(null)
          // A click without a drag keeps the current loop.
          if (l.end - l.start >= MIN_LOOP) onLoop(l)
        }}
        onPointerCancel={() => {
          drag.current = null
          setPreview(null)
        }}
      >
        {shown && (
          <div
            className="absolute inset-y-0 rounded bg-accent/25 ring-1 ring-accent/50 ring-inset"
            style={{ left: `${pct(shown.start)}%`, width: `${pct(shown.end - shown.start)}%` }}
          />
        )}
        <div className="absolute inset-y-0 w-px bg-accent" style={{ left: `${pct(position)}%` }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{t('practice.loopHint')}</p>
    </div>
  )
}
