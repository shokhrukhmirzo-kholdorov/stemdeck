import { useTranslation } from 'react-i18next'

export default function Studio() {
  const { t } = useTranslation()
  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('studio.title')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('studio.lead')}</p>
      <div className="mt-6 rounded-xl border-2 border-dashed border-slate-300 p-10 text-center text-slate-500 dark:border-slate-700">
        {t('studio.soon')}
      </div>
    </section>
  )
}
