import { STEMS, type StemName } from '../engine/constants'
import type { MixState } from './mix'

/** What a recipe sets for one stem. Solo is never stored: a recipe is a plain mute/volume pattern. */
export interface StemSetting {
  volume?: number
  muted: boolean
}

export interface Recipe {
  id: string
  /** User recipes carry their own name; built-in ones are named through i18n. */
  name?: string
  stems: Partial<Record<StemName, StemSetting>>
}

export const BUILTIN_IDS = ['karaoke', 'acapella', 'noDrums', 'noBass', 'rhythm'] as const
export type BuiltinId = (typeof BUILTIN_IDS)[number]

const ALL: readonly StemName[] = STEMS

function onlyHeard(heard: readonly StemName[]): Recipe['stems'] {
  const out: Recipe['stems'] = {}
  for (const s of ALL) out[s] = { muted: !heard.includes(s) }
  return out
}

function silenced(off: readonly StemName[]): Recipe['stems'] {
  return onlyHeard(ALL.filter((s) => !off.includes(s)))
}

export const BUILTIN_RECIPES: Record<BuiltinId, Recipe> = {
  karaoke: { id: 'karaoke', stems: silenced(['vocals']) },
  acapella: { id: 'acapella', stems: onlyHeard(['vocals']) },
  noDrums: { id: 'noDrums', stems: silenced(['drums']) },
  noBass: { id: 'noBass', stems: silenced(['bass']) },
  rhythm: { id: 'rhythm', stems: onlyHeard(['drums', 'bass']) },
}

/**
 * Applies a recipe to the stems it names. Solo is cleared so the pattern is exactly what plays;
 * a stem the recipe leaves out, or one the song lacks, keeps its state.
 */
export function applyRecipe(mix: MixState, recipe: Recipe, stemNames: readonly StemName[]): MixState {
  const next = { ...mix }
  for (const s of stemNames) {
    const set = recipe.stems[s]
    const cur = mix[s]
    if (!cur) continue
    next[s] = set ? { volume: set.volume ?? cur.volume, muted: set.muted, solo: false } : { ...cur, solo: false }
  }
  return next
}

/** True when the mix plays exactly the recipe's pattern (solo counted as muting the others). */
export function matchesRecipe(mix: MixState, recipe: Recipe, stemNames: readonly StemName[]): boolean {
  const anySolo = stemNames.some((s) => mix[s]?.solo)
  return stemNames.every((s) => {
    const set = recipe.stems[s]
    const m = mix[s]
    if (!set || !m) return true
    const silent = m.muted || (anySolo && !m.solo)
    if (silent !== set.muted) return false
    return set.volume === undefined || Math.abs(set.volume - m.volume) < 1e-6
  })
}

/** Captures the current mix as a recipe, folding solo into mutes. */
export function recipeFromMix(mix: MixState, name: string, stemNames: readonly StemName[], id: string): Recipe {
  const anySolo = stemNames.some((s) => mix[s]?.solo)
  const stems: Recipe['stems'] = {}
  for (const s of stemNames) {
    const m = mix[s]
    if (m) stems[s] = { volume: m.volume, muted: m.muted || (anySolo && !m.solo) }
  }
  return { id, name: name.trim(), stems }
}

export const STORAGE_KEY = 'stemdeck.recipes'

type Store = Pick<Storage, 'getItem' | 'setItem'>

function isRecipe(v: unknown): v is Recipe {
  if (!v || typeof v !== 'object') return false
  const r = v as Record<string, unknown>
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.stems || typeof r.stems !== 'object') return false
  return Object.entries(r.stems as Record<string, unknown>).every(([k, s]) => {
    if (!ALL.includes(k as StemName) || !s || typeof s !== 'object') return false
    const st = s as Record<string, unknown>
    return typeof st.muted === 'boolean' && (st.volume === undefined || (typeof st.volume === 'number' && Number.isFinite(st.volume)))
  })
}

function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** User recipes; anything unreadable or malformed is skipped. */
export function loadRecipes(store: Store | null = defaultStore()): Recipe[] {
  if (!store) return []
  try {
    const raw = store.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter(isRecipe) : []
  } catch {
    return []
  }
}

/** Returns false when storage refuses (private mode, quota). */
export function saveRecipes(list: readonly Recipe[], store: Store | null = defaultStore()): boolean {
  if (!store) return false
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
