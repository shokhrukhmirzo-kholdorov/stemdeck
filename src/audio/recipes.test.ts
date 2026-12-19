import { describe, expect, it } from 'vitest'
import { STEMS } from '../engine/constants'
import { defaultMix, effectiveGains } from './mix'
import {
  BUILTIN_RECIPES,
  STORAGE_KEY,
  applyRecipe,
  loadRecipes,
  matchesRecipe,
  recipeFromMix,
  saveRecipes,
} from './recipes'

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v
    },
  }
}

describe('applyRecipe', () => {
  it('karaoke mutes only vocals and keeps volumes', () => {
    const mix = defaultMix()
    mix.bass.volume = 0.4
    const out = applyRecipe(mix, BUILTIN_RECIPES.karaoke, STEMS)
    const g = effectiveGains(out)
    expect(g.vocals).toBe(0)
    expect(g.bass).toBeCloseTo(0.4)
    expect(STEMS.filter((s) => g[s] > 0)).toHaveLength(5)
  })

  it('acapella and rhythm leave only their stems audible', () => {
    const a = effectiveGains(applyRecipe(defaultMix(), BUILTIN_RECIPES.acapella, STEMS))
    expect(STEMS.filter((s) => a[s] > 0)).toEqual(['vocals'])
    const r = effectiveGains(applyRecipe(defaultMix(), BUILTIN_RECIPES.rhythm, STEMS))
    expect(STEMS.filter((s) => r[s] > 0)).toEqual(['drums', 'bass'])
  })

  it('clears solo so the pattern is what plays', () => {
    const mix = defaultMix()
    mix.vocals.solo = true
    const out = applyRecipe(mix, BUILTIN_RECIPES.karaoke, STEMS)
    expect(STEMS.every((s) => !out[s].solo)).toBe(true)
    expect(effectiveGains(out).drums).toBe(1)
  })

  it('touches only the given stems and does not mutate the input', () => {
    const mix = defaultMix()
    const out = applyRecipe(mix, BUILTIN_RECIPES.acapella, ['drums'])
    expect(out.drums.muted).toBe(true)
    expect(out.bass.muted).toBe(false)
    expect(mix.drums.muted).toBe(false)
  })
})

describe('matchesRecipe / recipeFromMix', () => {
  it('recognises a built-in after applying it, and solo as muting', () => {
    expect(matchesRecipe(applyRecipe(defaultMix(), BUILTIN_RECIPES.noBass, STEMS), BUILTIN_RECIPES.noBass, STEMS)).toBe(true)
    expect(matchesRecipe(defaultMix(), BUILTIN_RECIPES.noBass, STEMS)).toBe(false)
    const solo = defaultMix()
    solo.vocals.solo = true
    expect(matchesRecipe(solo, BUILTIN_RECIPES.acapella, STEMS)).toBe(true)
  })

  it('round-trips a user mix with volumes, folding solo into mutes', () => {
    const mix = defaultMix()
    mix.piano.volume = 1.3
    mix.drums.solo = true
    mix.piano.solo = true
    const r = recipeFromMix(mix, '  Piano + drums ', STEMS, 'u1')
    expect(r.name).toBe('Piano + drums')
    expect(r.stems.bass).toEqual({ volume: 1, muted: true })
    const back = applyRecipe(defaultMix(), r, STEMS)
    expect(effectiveGains(back)).toEqual(effectiveGains(mix))
    expect(matchesRecipe(back, r, STEMS)).toBe(true)
  })
})

describe('storage', () => {
  it('saves and loads user recipes', () => {
    const store = memoryStore()
    const r = recipeFromMix(defaultMix(), 'Mine', STEMS, 'u1')
    expect(saveRecipes([r], store)).toBe(true)
    expect(loadRecipes(store)).toEqual([r])
  })

  it('skips broken JSON and malformed entries', () => {
    expect(loadRecipes(memoryStore({ [STORAGE_KEY]: '{oops' }))).toEqual([])
    const good = { id: 'a', name: 'A', stems: { vocals: { muted: true } } }
    const bad = [{ id: 'b', stems: {} }, { id: 'c', name: 'C', stems: { kazoo: { muted: true } } }, 5]
    expect(loadRecipes(memoryStore({ [STORAGE_KEY]: JSON.stringify([good, ...bad]) }))).toEqual([good])
  })

  it('reports a refusing store instead of throwing', () => {
    const store = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadRecipes(store)).toEqual([])
    expect(saveRecipes([], store)).toBe(false)
    expect(loadRecipes(null)).toEqual([])
  })
})
