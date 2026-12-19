# StemDeck

**English** · [O'zbekcha](README.uz.md) · [Русский](README.ru.md)

[![Live demo](https://img.shields.io/badge/demo-live-6d28d9)](https://shokhrukhmirzo-kholdorov.github.io/stemdeck/) [![Release](https://img.shields.io/github/v/release/shokhrukhmirzo-kholdorov/stemdeck)](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/releases/latest) [![CI](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/actions/workflows/deploy.yml/badge.svg)](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/actions/workflows/deploy.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**Split any song into stems in your browser, then practice with them.**
No server, no upload, no account. Free and open source (MIT).

**Try it:** https://shokhrukhmirzo-kholdorov.github.io/stemdeck/

![StemDeck demo: a song is split into 6 stems, then slowed down, transposed and looped with the speed trainer in Practice, and mashed up with a second song](docs/demo.gif)

<sub>The demo uses a short synthetic tune made for it, not a copyrighted song.</sub>

## What it does

- **Studio**: drop an audio file you own and get 6 stems (drums, bass, vocals, guitar, piano, other) with the open [HTDemucs](https://github.com/facebookresearch/demucs) model. Mute, solo and mix them, then download each stem as WAV, the mix, or everything as a ZIP.
- **Library**: every separated song is saved in your browser (Origin Private File System), so you can open it again later in Studio, Practice or Mashup without separating it a second time. Delete songs you no longer need. Nothing is uploaded anywhere.
- **Practice**: slow a song down to 50% or speed it up to 150% without changing its pitch, transpose it in 0.1-semitone steps (up to ±6), and loop any section (drag across the bar, or press `[` and `]`). One-click presets for Slowed + reverb, Nightcore and Sped up, a reverb slider, and WAV export of the result (or just the loop). StemDeck also marks the song's likely sections (intro, verse, chorus...): click one to loop it. Mix recipes switch stems in one click (Karaoke, A cappella, No drums, No bass, Rhythm only), and you can save your own mix under a name. A metronome clicks along with the detected beat (it follows the tempo), and an optional count-in gives you four clicks before playback starts. Record yourself over the song with your microphone: the take starts at the loop start after a count-in, a one-time latency calibration lines it up (plus a manual ±ms nudge), and you can set its volume and include it in the WAV export. The take stays in memory only and is never uploaded; headphones are recommended. The speed trainer raises the tempo of a loop step by step: start slow, and every N laps it speeds up until it reaches your target.
- **Mashup**: put the vocals of one song over the backing of another. StemDeck detects the tempo, key and beat grid of both, stretches and transposes song A to fit song B, and lines up their downbeats. Drag A along a timeline that snaps to bars, pick a section of B (start bar, 4/8/16/32 bars or the whole song, or one of the detected sections), and download the mashup or just that section as WAV.
- **Works offline**: install it as an app (PWA). After the first visit the app and the model stay on your device.
- **Three languages**: English, Uzbek, Russian.

## How it works, and why it costs nothing

```mermaid
flowchart LR
    A["Your audio file"] --> B["Your browser"]
    M["Hugging Face<br/>model, 285 MB<br/>downloaded once"] --> B
    G["GitHub Pages<br/>static app"] --> B
    B --> C["Your GPU via WebGPU<br/>(CPU fallback)"]
    C --> D["6 stems,<br/>on your device"]
```

1. GitHub Pages serves the app as static files. Hosting is free and there is no backend.
2. The first time you separate a song, your browser downloads the model from Hugging Face once and keeps it in its cache.
3. Your own GPU does the work through WebGPU: on an RTX 3090 a 4-minute song takes about 17 seconds. Without WebGPU it falls back to the CPU (WebAssembly) on up to 8 threads, which is still several times slower.
4. Your audio never leaves your device. Nobody pays for servers or API calls, so the project can stay free.

Only use audio you have the rights to.

## Browser support

| Browser | Separation |
| --- | --- |
| Chrome / Edge 113+ (desktop) | Fast (WebGPU) |
| Other browsers | Works, slower (WebAssembly) |

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build
npm run test:e2e   # Playwright smoke tests
```

Windows: double-click `dev.bat`.

## Tech

Vite, React 19, TypeScript, Tailwind CSS, [onnxruntime-web](https://github.com/microsoft/onnxruntime) (WebGPU), [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) for time-stretching and pitch shifting, i18next.

## License

MIT. The separation model is [kramp/htdemucs-6s-webgpu-onnx](https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx) (MIT), an ONNX export of Meta's HTDemucs.
