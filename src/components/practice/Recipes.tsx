import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MixState } from '../../audio/mix'
import {
  BUILTIN_IDS,
  BUILTIN_RECIPES,
  loadRecipes,
  matchesRecipe,
  recipeFromMix,
  saveRecipes,
  type Recipe,
} from '../../audio/recipes'
import { STEMS } from '../../engine/constants'

interface Props {
  mix: MixState
  onApply: (recipe: Recipe) => void
}

const chip = (active: boolean) =>
  active
    ? 'rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white'
    : 'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-violet-50 dark:border-slate-700 dark:hover:bg-violet-950/40'

/** One-click mute patterns: built-in ones plus mixes the user saved in this browser. */
export function Recipes({ mix, onApply }: Props) {
  const { t } = useTranslation()
  const [mine, setMine] = useState<Recipe[]>(() => loadRecipes())
  const [name, setName] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)

  const persist = (next: Recipe[]) => {
    setMine(next)
    setSaveFailed(!saveRecipes(next))
  }

  const save = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    persist([...mine, recipeFromMix(mix, trimmed, STEMS, id)])
    setName('')
  }

  return (
    <div className="rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900" data-testid="recipes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{t('recipes.title')}</span>
        <span className="text-xs text-slate-500">{t('recipes.hint')}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {BUILTIN_IDS.map((id) => {
          const active = matchesRecipe(mix, BUILTIN_RECIPES[id], STEMS)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              data-testid={`recipe-${id}`}
              onClick={() => onApply(BUILTIN_RECIPES[id])}
              className={chip(active)}
            >
              {t(`recipes.builtin.${id}`)}
            </button>
          )
        })}
      </div>

      {mine.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" data-testid="recipes-mine">
          {mine.map((r) => {
            const active = matchesRecipe(mix, r, STEMS)
            return (
              <li key={r.id} className="flex items-center">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onApply(r)}
                  className={`${chip(active)} rounded-r-none`}
                >
                  {r.name}
                </button>
                <button
                  type="button"
                  aria-label={t('recipes.delete', { name: r.name })}
                  title={t('recipes.delete', { name: r.name })}
                  onClick={() => persist(mine.filter((x) => x.id !== r.id))}
                  className="rounded-md rounded-l-none border border-l-0 border-slate-300 px-2 py-1.5 text-sm text-slate-500 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:hover:bg-red-950/40"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          type="text"
          value={name}
          maxLength={40}
          placeholder={t('recipes.namePlaceholder')}
          aria-label={t('recipes.name')}
          data-testid="recipe-name"
          onChange={(e) => setName(e.target.value)}
          className="min-w-40 flex-1 rounded-md border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          data-testid="recipe-save"
          className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {t('recipes.save')}
        </button>
      </form>
      {saveFailed && (
        <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
          {t('recipes.storageError')}
        </p>
      )}
    </div>
  )
}
