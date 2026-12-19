import { useTranslation } from 'react-i18next'
import { PRESET_IDS, type PresetId } from '../../audio/effects'

interface Props {
  preset: PresetId | 'custom'
  reverb: number
  exporting: boolean
  onPreset: (id: PresetId) => void
  onReverb: (mix: number) => void
  onExport: () => void
}

export function Presets({ preset, reverb, exporting, onPreset, onReverb, onExport }: Props) {
  const { t } = useTranslation()
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{t('practice.presets')}</span>
        {preset === 'custom' && <span className="text-xs text-slate-500">{t('practice.presetCustom')}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESET_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={preset === id}
            data-testid={`preset-${id}`}
            onClick={() => onPreset(id)}
            className={
              preset === id
                ? 'rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white'
                : 'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-violet-50 dark:border-slate-700 dark:hover:bg-violet-950/40'
            }
          >
            {t(`practice.preset.${id}`)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex min-w-48 flex-1 items-center gap-2 text-sm">
          <span>{t('practice.reverb')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={reverb}
            data-testid="reverb"
            onChange={(e) => onReverb(Number(e.target.value))}
            className="flex-1 accent-accent"
          />
          <span className="w-10 text-right tabular-nums text-slate-600 dark:text-slate-400">{Math.round(reverb * 100)}%</span>
        </label>
        <button
          type="button"
          disabled={exporting}
          data-testid="practice-export"
          onClick={onExport}
          className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {exporting ? t('practice.exporting') : t('practice.export')}
        </button>
      </div>
    </div>
  )
}
