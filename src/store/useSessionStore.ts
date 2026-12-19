import { create } from 'zustand'
import { defaultMix, type MixState, type StemMix } from '../audio/mix'
import type { StemName } from '../engine/constants'
import type { Stems } from '../engine/separator'

/** The song currently open in the studio. Lives in memory only. */
interface SessionState {
  fileName: string
  stems: Stems | null
  sampleRate: number
  mix: MixState
  setResult: (fileName: string, stems: Stems, sampleRate: number) => void
  clear: () => void
  setStem: (stem: StemName, patch: Partial<StemMix>) => void
  setMix: (mix: MixState) => void
}

export const useSessionStore = create<SessionState>((set) => ({
  fileName: '',
  stems: null,
  sampleRate: 44100,
  mix: defaultMix(),
  setResult: (fileName, stems, sampleRate) => set({ fileName, stems, sampleRate, mix: defaultMix() }),
  clear: () => set({ fileName: '', stems: null, mix: defaultMix() }),
  setStem: (stem, patch) => set((s) => ({ mix: { ...s.mix, [stem]: { ...s.mix[stem], ...patch } } })),
  setMix: (mix) => set({ mix }),
}))
