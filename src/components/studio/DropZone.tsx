import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function DropZone({ onFile, note }: { onFile: (f: File) => void; note?: string }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const pick = (files: FileList | null) => {
    const f = files?.[0]
    if (f) onFile(f)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          input.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        pick(e.dataTransfer.files)
      }}
      className={`mt-6 cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        over
          ? 'border-accent bg-violet-50 dark:bg-violet-950/30'
          : 'border-slate-300 hover:border-accent dark:border-slate-700'
      }`}
    >
      <svg viewBox="0 0 24 24" className="mx-auto h-10 w-10 text-accent" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
      <p className="mt-3 font-medium">{t('studio.drop')}</p>
      <p className="mt-1 text-sm text-slate-500">{t('studio.formats')}</p>
      {note && <p className="mt-3 text-xs text-slate-500">{note}</p>}
      <input
        ref={input}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
        className="hidden"
        data-testid="file-input"
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
