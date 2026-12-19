import { create } from 'zustand'

export type Lang = 'en' | 'uz' | 'ru'
export type Theme = 'light' | 'dark'
export type Page = 'studio' | 'practice' | 'mashup' | 'about'

export const LANGS: readonly Lang[] = ['en', 'uz', 'ru']
export const PAGES: readonly Page[] = ['studio', 'practice', 'mashup', 'about']

const KEY = 'stemdeck.'

function load<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(KEY + name)
    return v && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
  } catch {
    return fallback
  }
}

function save(name: string, value: string): void {
  try {
    localStorage.setItem(KEY + name, value)
  } catch {
    /* private mode: ignore */
  }
}

function initialLang(): Lang {
  const nav = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'en'
  return load('lang', LANGS, (LANGS as readonly string[]).includes(nav) ? (nav as Lang) : 'en')
}

function initialTheme(): Theme {
  const dark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
  return load('theme', ['light', 'dark'] as const, dark ? 'dark' : 'light')
}

export function pageFromHash(hash: string): Page {
  const p = hash.replace(/^#\/?/, '').split('/')[0]
  return (PAGES as readonly string[]).includes(p) ? (p as Page) : 'studio'
}

interface AppState {
  lang: Lang
  theme: Theme
  page: Page
  setLang: (l: Lang) => void
  toggleTheme: () => void
  setPage: (p: Page) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  lang: initialLang(),
  theme: initialTheme(),
  page: typeof location !== 'undefined' ? pageFromHash(location.hash) : 'studio',
  setLang: (lang) => {
    save('lang', lang)
    set({ lang })
  },
  toggleTheme: () => {
    const theme: Theme = get().theme === 'dark' ? 'light' : 'dark'
    save('theme', theme)
    set({ theme })
  },
  setPage: (page) => {
    if (pageFromHash(location.hash) !== page) location.hash = `#/${page}`
    set({ page })
  },
}))
