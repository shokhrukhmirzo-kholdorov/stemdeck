interface ProgressProps {
  label: string
  done: number
  total: number
  bytes: boolean
  elapsed: string
  backend: string | null
  cancel: string
  onCancel: () => void
}

export function Progress({ label, done, total, bytes, elapsed, backend, cancel, onCancel }: ProgressProps) {
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0
  const mb = (n: number) => (n / 1e6).toFixed(0)
  return (
    <div className="mt-6 rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">{label}</p>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          {cancel}
        </button>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-slate-500 tabular-nums">
        <span>{bytes ? `${mb(done)} / ${mb(total)} MB` : `${Math.round(pct)}%`}</span>
        <span>{elapsed}</span>
        {backend && <span>{backend}</span>}
      </p>
    </div>
  )
}
