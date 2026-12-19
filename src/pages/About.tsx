import { useTranslation } from 'react-i18next'

export default function About() {
  const { t } = useTranslation()
  return (
    <section className="max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">{t('about.title')}</h1>
      <p>{t('about.p1')}</p>
      <p>{t('about.p2')}</p>
      <p className="text-sm text-slate-500">{t('about.p3')}</p>
    </section>
  )
}
