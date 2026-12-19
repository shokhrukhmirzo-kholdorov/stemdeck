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
    drop: 'Drop an audio file here or click to choose',
    formats: 'MP3, WAV, FLAC, OGG, M4A. Up to 20 minutes.',
    firstRun: 'The first run downloads the 285 MB model once. After that it works offline.',
    cached: 'Model is ready on this device.',
    phase: {
      decode: 'Reading the file',
      download: 'Downloading the model',
      init: 'Starting the model',
      separate: 'Separating stems',
    },
    cancel: 'Cancel',
    cancelled: 'Cancelled.',
    newFile: 'Open another file',
    error: 'Something went wrong: {{message}}',
    tooLong: 'This file is longer than 20 minutes. Please trim it first.',
    backend: { webgpu: 'WebGPU', wasm: 'WASM (slower)' },
    elapsed: 'Elapsed: {{time}}',
    done: 'Done in {{time}}',
    play: 'Play',
    pause: 'Pause',
    seek: 'Position',
    mute: 'Mute',
    solo: 'Solo',
    volume: 'Volume',
    stems: { drums: 'Drums', bass: 'Bass', other: 'Other', vocals: 'Vocals', guitar: 'Guitar', piano: 'Piano' },
    export: { mix: 'Download mix (WAV)', zip: 'Download all stems (ZIP)', stem: 'Download {{stem}} (WAV)' },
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
