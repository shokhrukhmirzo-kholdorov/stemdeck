import { create } from 'zustand'
import type { Grid, Key } from '../audio/analysis'
import type { Deck } from '../audio/mashup'
import type { Stems } from '../engine/separator'

/** A song loaded into one mashup deck, with what analysis found in it. */
export interface Song {
  fileName: string
  stems: Stems
  bpm: number | null
  key: Key | null
  /** Beat and bar positions, found from the drums at `bpm`. */
  grid: Grid | null
}

/** The two mashup decks. Lives in memory only, so it survives page switches. */
interface MashupState {
  a: Song | null
  b: Song | null
  setSong: (deck: Deck, song: Song | null) => void
  /** A tempo typed by hand, with the grid found again at that tempo. */
  setBpm: (deck: Deck, bpm: number, grid: Grid | null) => void
}

export const useMashupStore = create<MashupState>((set) => ({
  a: null,
  b: null,
  setSong: (deck, song) => set({ [deck]: song }),
  setBpm: (deck, bpm, grid) =>
    set((s) => {
      const song = s[deck]
      return song ? { [deck]: { ...song, bpm, grid } } : {}
    }),
}))
