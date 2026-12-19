import { create } from 'zustand'
import type { Key } from '../audio/analysis'
import type { Deck } from '../audio/mashup'
import type { Stems } from '../engine/separator'

/** A song loaded into one mashup deck, with what analysis found in it. */
export interface Song {
  fileName: string
  stems: Stems
  bpm: number | null
  key: Key | null
}

/** The two mashup decks. Lives in memory only, so it survives page switches. */
interface MashupState {
  a: Song | null
  b: Song | null
  setSong: (deck: Deck, song: Song | null) => void
  setBpm: (deck: Deck, bpm: number) => void
}

export const useMashupStore = create<MashupState>((set) => ({
  a: null,
  b: null,
  setSong: (deck, song) => set({ [deck]: song }),
  setBpm: (deck, bpm) =>
    set((s) => {
      const song = s[deck]
      return song ? { [deck]: { ...song, bpm } } : {}
    }),
}))
