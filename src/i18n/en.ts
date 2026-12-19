export const en = {
  app: {
    tagline: 'Split, practice, mash up. All in your browser.',
  },
  nav: { studio: 'Studio', practice: 'Practice', about: 'About' },
  header: {
    theme: 'Toggle dark mode',
    language: 'Language',
    github: 'Source code on GitHub',
  },
  studio: {
    title: 'Split a song into stems',
    lead: 'Drop an audio file you own. It is processed on your device and never uploaded.',
    soon: 'The separator arrives in the next step.',
  },
  practice: {
    title: 'Practice',
    lead: 'Slow down, loop and transpose any stem without changing its pitch or tempo.',
    soon: 'Practice tools arrive after the Studio.',
  },
  about: {
    title: 'About StemDeck',
    p1: 'StemDeck splits music into drums, bass, vocals, guitar, piano and other with the open HTDemucs model, running fully in your browser with WebGPU.',
    p2: 'There is no server and no account. Your files never leave your device.',
    p3: 'Only use audio you have the rights to.',
  },
} as const

type Widen<T> = { -readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }
export type Dict = Widen<typeof en>
