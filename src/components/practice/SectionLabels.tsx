import { useTranslation } from 'react-i18next'
import type { Loop } from '../../audio/stretch'
import type { Section, SectionKind } from '../../audio/structure'

const COLORS: Record<SectionKind, string> = {
  intro: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
  verse: 'bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-100',
  chorus: 'bg-violet-200 text-violet-900 dark:bg-violet-800/60 dark:text-violet-100',
  bridge: 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100',
  outro: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
}

interface Props {
  sections: Section[]
  duration: number
  loop: Loop | null
  onLoop: (loop: Loop) => void
}

/** Detected song sections as a coloured strip; clicking one loops it. */
export function SectionLabels({ sections, duration, loop, onLoop }: Props) {
  const { t } = useTranslation()
  if (sections.length === 0 || duration <= 0) return null
  const pct = (v: number) => `${(v / duration) * 100}%`

  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <p className="text-sm font-medium">
        {t('sections.title')}{' '}
        <span className="font-normal text-slate-500 dark:text-slate-400">({t('sections.approx')})</span>
      </p>
      <div className="relative mt-2 h-9" data-testid="section-labels">
        {sections.map((s) => {
          const active = loop !== null && Math.abs(loop.start - s.start) < 0.01 && Math.abs(loop.end - s.end) < 0.01
          return (
            <button
              key={s.startBar}
              type="button"
              onClick={() => onLoop({ start: s.start, end: s.end })}
              title={`${t(`sections.kind.${s.kind}`)} ${s.letter} · ${s.bars}`}
              aria-pressed={active}
              className={`absolute top-0 h-full overflow-hidden truncate rounded-md border-2 px-1 text-xs font-medium ${COLORS[s.kind]} ${active ? 'border-accent' : 'border-transparent'}`}
              style={{ left: pct(s.start), width: `calc(${pct(s.end - s.start)} - 2px)` }}
            >
              {t(`sections.kind.${s.kind}`)}
            </button>
          )
        })}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('sections.hint')}</p>
    </div>
  )
}
