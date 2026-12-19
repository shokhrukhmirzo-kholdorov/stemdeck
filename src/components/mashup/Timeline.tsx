import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Grid } from '../../audio/analysis'
import { barCount, barLines, snapOffset, timeToX, xToTime, type Range, type View } from '../../audio/timeline'

const W = 1000
const ROW = 40
const RULER = 18
const H = RULER + 2 * ROW + 4
const LABEL_STEPS = [1, 2, 4, 8, 16, 32, 64, 128]

interface Props {
  peaksA: Float32Array
  peaksB: Float32Array
  durA: number
  durB: number
  gridA: Grid | null
  gridB: Grid | null
  rateA: number
  offset: number
  /** Selected section; null when the whole song is used. */
  range: Range | null
  position: number
  /** Seconds moved by one arrow key press on the A row. */
  beat: number
  offsetLimit: number
  onOffset: (offset: number) => void
  onSeek: (time: number) => void
}

/** Filled, mirrored waveform of `peaks` drawn from x0 to x1 around the middle of a row at y. */
function wavePath(peaks: Float32Array, x0: number, x1: number, y: number): string {
  const n = peaks.length
  if (n === 0 || x1 <= x0) return ''
  const mid = y + ROW / 2
  const half = ROW / 2 - 2
  const dx = (x1 - x0) / n
  let top = `M${x0.toFixed(1)} ${mid}`
  let bottom = ''
  for (let i = 0; i < n; i++) {
    const x = (x0 + (i + 0.5) * dx).toFixed(1)
    const h = Math.min(1, peaks[i]) * half
    top += `L${x} ${(mid - h).toFixed(1)}`
    bottom = `L${x} ${(mid + h).toFixed(1)}` + bottom
  }
  return `${top}L${x1.toFixed(1)} ${mid}${bottom}Z`
}

const round3 = (v: number) => Math.round(v * 1000) / 1000

export function Timeline(p: Props) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; offset: number } | null>(null)

  const view: View = { start: 0, end: Math.max(p.durB, 0.001), width: W }
  const x = (time: number) => timeToX(time, view)
  const yA = RULER
  const yB = RULER + ROW + 4

  const pathB = useMemo(() => wavePath(p.peaksB, 0, W, yB), [p.peaksB, yB])
  const lenA = (p.durA / p.rateA / view.end) * W
  // Shape of A in its own coordinates; moved with a transform so dragging does not rebuild it.
  const pathA = useMemo(() => wavePath(p.peaksA, 0, Math.max(lenA, 0.001), yA), [p.peaksA, lenA, yA])

  const bars = useMemo(() => (p.gridB ? barLines(p.gridB, 0, p.durB) : []), [p.gridB, p.durB])
  const step = useMemo(() => {
    const total = p.gridB ? barCount(p.gridB, p.durB) : 0
    return LABEL_STEPS.find((s) => total / s <= 16) ?? LABEL_STEPS[LABEL_STEPS.length - 1]
  }, [p.gridB, p.durB])

  const limit = (o: number) => round3(Math.min(Math.max(o, -p.offsetLimit), p.offsetLimit))

  const timeAt = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.min(Math.max(xToTime(clientX - rect.left, { ...view, width: rect.width }), 0), p.durB)
  }

  const onDown = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, offset: p.offset }
  }
  const onMove = (e: React.PointerEvent<SVGGElement>) => {
    const d = drag.current
    const rect = box.current?.getBoundingClientRect()
    if (!d || !rect || rect.width === 0) return
    let o = d.offset + ((e.clientX - d.x) * view.end) / rect.width
    if (!e.shiftKey && p.gridA && p.gridB) o = snapOffset(o, p.gridA, p.gridB, p.rateA)
    const next = limit(o)
    if (next !== p.offset) p.onOffset(next)
  }
  const onUp = () => {
    drag.current = null
  }
  const onKey = (e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 4 * p.beat : p.beat
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') p.onOffset(limit(p.offset - by))
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') p.onOffset(limit(p.offset + by))
    else return
    e.preventDefault()
  }

  const seekAt = (e: React.PointerEvent) => p.onSeek(timeAt(e.clientX))
  const pct = (time: number) => `${(x(time) / W) * 100}%`

  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900" data-testid="timeline">
      <div className="mb-1 flex justify-between text-xs text-slate-500">
        <span>{t('mashup.timeline')}</span>
        <span>{t('mashup.timelineHint')}</span>
      </div>
      <div className="flex gap-2">
        <div className="flex w-4 shrink-0 flex-col text-xs font-semibold text-slate-500" style={{ paddingTop: RULER }}>
          <span className="flex items-center" style={{ height: ROW }}>A</span>
          <span className="mt-1 flex items-center" style={{ height: ROW }}>B</span>
        </div>
        <div ref={box} className="relative w-full select-none overflow-hidden" style={{ height: H }}>
          {bars
            .filter((l) => l.bar >= 1 && (l.bar - 1) % step === 0)
            .map((l) => (
              <span
                key={l.bar}
                className="pointer-events-none absolute top-0 -translate-x-1/2 text-[10px] tabular-nums text-slate-400"
                style={{ left: pct(l.time) }}
              >
                {l.bar}
              </span>
            ))}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden={false}
          >
            {p.range && (
              <rect
                x={x(p.range.start)}
                y={RULER}
                width={Math.max(0, x(p.range.end) - x(p.range.start))}
                height={H - RULER}
                className="fill-violet-500/15"
              />
            )}
            <rect x={0} y={0} width={W} height={RULER} className="cursor-pointer fill-transparent" onPointerDown={seekAt} />
            {bars.map((l) => (
              <line
                key={l.bar}
                x1={x(l.time)}
                x2={x(l.time)}
                y1={l.bar >= 1 && (l.bar - 1) % step === 0 ? RULER - 4 : RULER}
                y2={H}
                vectorEffect="non-scaling-stroke"
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth={1}
              />
            ))}
            <g className="cursor-pointer" onPointerDown={seekAt}>
              <rect x={0} y={yB} width={W} height={ROW} className="fill-slate-100 dark:fill-slate-800/60" />
              <path d={pathB} className="fill-slate-500 dark:fill-slate-400" />
            </g>
            <g
              transform={`translate(${x(p.offset)} 0)`}
              className="cursor-grab outline-none active:cursor-grabbing"
              role="slider"
              tabIndex={0}
              aria-label={t('mashup.offset')}
              aria-valuemin={-p.offsetLimit}
              aria-valuemax={p.offsetLimit}
              aria-valuenow={p.offset}
              aria-valuetext={`${p.offset.toFixed(2)} s`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey}
              data-testid="timeline-a"
            >
              <rect x={0} y={yA} width={Math.max(lenA, 0)} height={ROW} rx={3} className="fill-violet-100 dark:fill-violet-950/60" />
              <path d={pathA} className="fill-accent" />
            </g>
            <line
              x1={x(p.position)}
              x2={x(p.position)}
              y1={0}
              y2={H}
              vectorEffect="non-scaling-stroke"
              className="pointer-events-none stroke-red-500"
              strokeWidth={2}
            />
          </svg>
        </div>
      </div>
    </div>
  )
}
