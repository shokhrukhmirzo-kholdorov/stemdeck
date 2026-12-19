# PROGRESS

## Keyingi navbat
- Phase 3: Studio sahifasi (DropZone, 6 stem pleer, WAV/ZIP eksport) va ajratishning e2e testi.

## 2026-12-19 (repo)
- Public repo ochildi: https://github.com/shokhrukhmirzo-kholdorov/stemdeck, Pages yoqildi, CI yashil, sayt jonli.
- Tarix tozalandi: Co-Authored-By qatorlari va CLAUDE.md olib tashlandi (CLAUDE.md endi gitignore'da, lokal qoladi).

## 2026-12-19
- Phase 2: dvigatel — `src/engine/`: chunk (overlap-add), wav, decode (44.1k stereo), model-cache (Cache Storage, progress), separator.worker (WebGPU, WASM zaxira) va `separate()` mijozi (AbortSignal). Vitest 8/8, `tsc` va `build` xatosiz.
- Phase 1.1: ilova skeleti — Vite + React 19 + TS strict + Tailwind v4 + zustand + i18next (en/uz/ru), hash routing, qorong'i/yorug' mavzu. `tsc` va `build` xatosiz, Playwright smoke 2/2.
- GitHub Actions: typecheck, test, build, e2e, Pages deploy.
- Phase 0 spike: `kramp/htdemucs-6s-webgpu-onnx` tanlandi. RTX 3090'da 4 daqiqalik qo'shiq 16.7 s (14x realtime), WASM ~1.7x realtime. Batafsil: `docs/spike.md`.
- G'oya (`docs/ideas/stem-studio.md`) va reja (`plans/pending/stem-studio-mvp.md`) tasdiqlandi.
