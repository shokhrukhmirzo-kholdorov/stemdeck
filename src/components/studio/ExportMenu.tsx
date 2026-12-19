import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { baseName, downloadBlob } from '../../audio/format'
import { effectiveGains, mixStems, type MixState } from '../../audio/mix'
import { STEMS } from '../../engine/constants'
import type { Stems } from '../../engine/separator'
import { encodeWav } from '../../engine/wav'
import { zipStore } from '../../engine/zip'

interface Props {
  fileName: string
  stems: Stems
  sampleRate: number
  mix: MixState
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0))

export function ExportMenu({ fileName, stems, sampleRate, mix }: Props) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const base = baseName(fileName)

  const run = async (job: () => void) => {
    setBusy(true)
    await nextFrame() // let the button show its busy state before heavy work
    try {
      job()
    } finally {
      setBusy(false)
    }
  }

  const exportMix = () =>
    run(() => {
      const wav = encodeWav(mixStems(stems, effectiveGains(mix)), sampleRate)
      downloadBlob(new Blob([wav], { type: 'audio/wav' }), `${base}-mix.wav`)
    })

  const exportZip = () =>
    run(() => {
      const entries = STEMS.map((s) => ({
        name: `${base}-${s}.wav`,
        data: new Uint8Array(encodeWav(stems[s], sampleRate)),
      }))
      downloadBlob(new Blob(zipStore(entries), { type: 'application/zip' }), `${base}-stems.zip`)
    })

  const cls =
    'rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700'

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={cls} disabled={busy} onClick={exportMix}>
        {t('studio.export.mix')}
      </button>
      <button type="button" className={cls} disabled={busy} onClick={exportZip}>
        {t('studio.export.zip')}
      </button>
    </div>
  )
}
