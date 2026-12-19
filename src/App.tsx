import { lazy, Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Header } from './components/Header'
import { pageFromHash, useAppStore } from './store/useAppStore'

const Studio = lazy(() => import('./pages/Studio'))
const Practice = lazy(() => import('./pages/Practice'))
const Mashup = lazy(() => import('./pages/Mashup'))
const About = lazy(() => import('./pages/About'))

export default function App() {
  const page = useAppStore((s) => s.page)
  const theme = useAppStore((s) => s.theme)
  const lang = useAppStore((s) => s.lang)
  const { i18n } = useTranslation()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    void i18n.changeLanguage(lang)
    document.documentElement.lang = lang
  }, [lang, i18n])

  useEffect(() => {
    const onHash = () => useAppStore.setState({ page: pageFromHash(location.hash) })
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    <div className="min-h-full bg-slate-100 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Suspense fallback={<div className="h-40" />}>
          {page === 'studio' && <Studio />}
          {page === 'practice' && <Practice />}
          {page === 'mashup' && <Mashup />}
          {page === 'about' && <About />}
        </Suspense>
      </main>
    </div>
  )
}
