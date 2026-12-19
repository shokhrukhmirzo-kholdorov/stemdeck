# Mashup (v0.2)
Asos: `docs/ideas/stem-studio.md` (A vokali + B musiqasi), `plans/archive/stem-studio-mvp.md` Phase 6.

## Phases

### Phase 6.1: Tahlil (BPM va ton), xavfli qism birinchi
Verified when: vitest sintetik signallarda BPM ±1, tonni to'g'ri topadi; 10 juftlik qo'lda sinovi PROGRESS.md'ga yoziladi.
Files to touch: `src/audio/analysis.ts`, `src/audio/analysis.test.ts`

#### Step 6.1.1: BPM aniqlash (Size: S)
- Acceptance: drums stemidan onset konvert (spektral flux) + autokorrelyatsiya, 70–180 BPM oralig'iga normalizatsiya; sintetik klik-trekda (90, 120, 128, 174) xato ≤1 BPM.
- Verification: `npm test`
- Files: `src/audio/analysis.ts`, `analysis.test.ts`
- Test seams: sof funksiya `detectBpm(mono, sr)`
- Blocked by: none

#### Step 6.1.2: Ton (key) aniqlash (Size: S)
- Acceptance: bass+other+piano+guitar yig'indisidan chroma (FFT), Krumhansl-Schmuckler profillari bilan 24 tondan biri; sintetik akkord ketma-ketligida (C major, A minor, F# major) to'g'ri.
- Verification: `npm test`
- Files: `src/audio/analysis.ts`, `analysis.test.ts`
- Test seams: sof funksiya `detectKey(mono, sr)`, `semitoneShift(from, to)` (±6 ichida eng yaqin)
- Blocked by: none

### Phase 6.2: Ikki dekli pleer
Verified when: ikki StretchPlayer bir ctx vaqtida boshlanadi, A ning rate/semitones o'zgaradi, sinxron qoladi (qo'lda, 2 daqiqa).
Files to touch: `src/audio/mashup.ts`, `src/audio/stretch.ts` (kerak bo'lsa `startAt(ctxTime)`)

#### Step 6.2.1: MashupPlayer (Size: M)
- Acceptance: bitta AudioContext, ikki Signalsmith node; play/pause/seek ikkalasiga; deck A: rate = bpmB/bpmA (0.5–1.5 ga cheklangan), semitones; har dekda stem gainlari; offset (ms) nudge.
- Verification: `npm run typecheck`, qo'lda tinglash
- Files: `src/audio/mashup.ts`
- Test seams: rate/offset hisoblari sof funksiya sifatida (`matchParams(a, b)`) vitest bilan
- Blocked by: 6.1.1, 6.1.2

### Phase 6.3: Mashup sahifasi
Verified when: Playwright smoke: `#/mashup` ochiladi, ikki slot ko'rinadi, konsol xatosi yo'q, 3 til.
Files to touch: `src/store/useAppStore.ts`, `src/store/useMashupStore.ts`, `src/App.tsx`, `src/pages/Mashup.tsx`, `src/components/mashup/*`, `src/components/Progress.tsx` (Studio'dan ajratiladi), `src/i18n/{en,uz,ru}.ts`, `e2e/mashup.spec.ts`

#### Step 6.3.1: Sahifa, slotlar, ajratish (Size: M)
- Acceptance: A va B slotlari: fayl tashlash → `separate()` progress bilan; yoki "Studio'dagi qo'shiqni olish"; ajratilgandan keyin BPM/ton ko'rsatiladi.
- Verification: `npm run typecheck && npm run build`
- Blocked by: 6.1.1, 6.1.2

#### Step 6.3.2: Boshqaruv va preset (Size: S)
- Acceptance: standart preset "A vokal + B instrumental"; har dekda stem tugmalari; Auto-match (BPM+ton) yoqilgan, qo'lda override (rate, semitones, offset); Space — play/pause.
- Verification: `npm run test:e2e`
- Blocked by: 6.2.1, 6.3.1

### Phase 6.4: Eksport, hujjat, reliz
Verified when: WAV yuklab olinadi va tinglanadi; README'da Mashup bo'limi; v0.2.0 reliz.
Files to touch: `src/audio/mashup-export.ts`, `README*.md`, `PROGRESS.md`

#### Step 6.4.1: WAV eksport (Size: S)
- Acceptance: avval Signalsmith'ning OfflineAudioContext'da ishlashi sinab ko'riladi (probe); ishlasa offline render, ishlamasa real vaqtda yozib olish (MediaStreamDestination → PCM → WAV) progress bilan.
- Verification: qo'lda: eksport qilingan fayl tinglanadi
- Blocked by: 6.3.2

#### Step 6.4.2: README, PROGRESS, reliz (Size: S)
- Blocked by: 6.4.1

## Decision log
| Decision | Chosen option | Why |
| --- | --- | --- |
| BPM/ton kutubxonasi | O'z kodimiz, bog'liqliksiz | essentia.js AGPL; vazifa kichik, testlanadigan sof funksiyalar |
| BPM manbasi | drums stemi | Ajratilgan barabanlarda onset aniq |
| Kim moslashadi | A (vokal) B tempi va toniga | Instrumental o'zgarmasa artefakt kamroq eshitiladi |
| Xotira | Mashup'da har qo'shiq ≤ 8 daqiqa | 2 × 6 stem Float32 ≈ 1 GB bo'lmasligi uchun |
| Eksport | Probe → offline yoki real vaqt | Signalsmith offline'ni hujjatlamagan |

## Not yet specified
- 6.4.1: Signalsmith OfflineAudioContext'da ishlaydimi — step boshida probe bilan aniqlanadi.
- Beat-grid (birinchi zarbani avtomatik tekislash): v0.2'da yo'q, faqat qo'lda offset.

## Always / Never
- Always: hamma hisob brauzerda; testlar sof funksiyalarda; 3 til.
- Never: DAW (timeline, ko'p trek, effektlar zanjiri); YouTube/Spotify; server; GPL/AGPL/LGPL; IndexedDB'da qo'shiq saqlash.

## Progress
| Phase | Status |
| --- | --- |
| 6.1 Tahlil | bajarildi |
| 6.2 Pleer | bajarildi |
| 6.3 Sahifa | bajarildi |
| 6.4 Eksport, reliz | bajarildi |

## Bajarilish yozuvi (2026-12-19)
- Hamma bosqich rejadagidek bajarildi, chetga chiqish yo'q.
- Tekshiruv: typecheck, vitest 30/30, build, Playwright 6/6; e2e Studio'dan Mashup'gacha to'liq oqimni va WAV yuklab olishni tekshiradi.
- Reliz: v0.2.0.
