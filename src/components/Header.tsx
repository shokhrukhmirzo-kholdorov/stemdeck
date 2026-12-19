import { useTranslation } from 'react-i18next'
import { LANGS, PAGES, useAppStore } from '../store/useAppStore'
import type { Lang } from '../store/useAppStore'

const REPO_URL = 'https://github.com/shokhrukhmirzo-kholdorov/stemdeck'

export function Header() {
  const { t } = useTranslation()
  const { page, setPage, lang, setLang, theme, toggleTheme } = useAppStore()

  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
        <a href="#/studio" className="flex items-center gap-2 font-semibold">
          <img src="./favicon.svg" alt="" className="h-7 w-7" />
          <span>StemDeck</span>
        </a>
        <nav className="flex gap-1">
          {PAGES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              aria-current={page === p ? 'page' : undefined}
              className={
                'rounded-md px-3 py-1.5 text-sm transition-colors ' +
                (page === p
                  ? 'bg-accent text-white'
                  : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800')
              }
            >
              {t(`nav.${p}`)}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <label className="sr-only" htmlFor="lang">
            {t('header.language')}
          </label>
          <select
            id="lang"
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="rounded-md border border-slate-300 bg-transparent px-2 py-1 text-sm dark:border-slate-700"
          >
            {LANGS.map((l) => (
              <option key={l} value={l} className="text-slate-900">
                {l.toUpperCase()}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleTheme}
            title={t('header.theme')}
            aria-label={t('header.theme')}
            data-testid="theme-toggle"
            className="rounded-md p-2 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded-md p-2 text-sm text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            title={t('header.github')}
          >
            GitHub
          </a>
        </div>
      </div>
    </header>
  )
}
