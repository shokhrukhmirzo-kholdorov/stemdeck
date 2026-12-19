# Contributing to StemDeck

Thanks for your interest! Bug reports, ideas and pull requests are welcome.

## Before you start

- For bigger changes, open an issue or a discussion first so we can agree on the approach.
- Questions and "how do I" topics go to [Discussions](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/discussions).

## Setup

```bash
npm install
npm run dev        # http://localhost:5173 (sets COOP/COEP headers)
```

Windows: double-click `dev.bat`.

## Checks before a pull request

```bash
npm run typecheck
npm test           # unit tests (vitest)
npm run build
npm run test:e2e   # Playwright smoke tests
```

## Project rules

- **Everything runs in the browser.** No server, no paid API, no accounts.
- **No downloading from YouTube, Spotify or other streaming services.**
- **Licenses:** dependencies must be permissive (MIT, BSD, Apache and similar). No GPL, AGPL or LGPL packages.
- **No copyrighted audio and no model files in the repo.** Tests and demos use synthetic audio generated in code.
- **Three languages:** every UI string lives in `src/i18n/en.ts`, `uz.ts` and `ru.ts`. The `Dict` type fails the build if a key is missing; add the English text and, if you can, the others.
- TypeScript strict, no `enum` (use string unions).

## Project layout

```
src/engine/   decoding, chunking, separation worker, model cache, WAV export
src/audio/    player, time-stretch, metronome, recorder
src/pages/    Studio, Practice, Mashup, About
src/i18n/     UI strings (en, uz, ru)
e2e/          Playwright tests
```

## License

By contributing you agree that your contribution is licensed under the MIT License.
