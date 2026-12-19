# StemDeck: MVP texnik rejasi
G'oya: [docs/ideas/stem-studio.md](../../docs/ideas/stem-studio.md)
Holat: **tasdiqlangan** (2026-12-19), bajarilmoqda.

## Kontekst (tadqiqot natijasi, 2026-12-19)
- Brauzerda HTDemucs bilan ajratadigan loyihalar allaqachon bor: timcsy/demucs-web, qualitycoding/stem-splitter (GitHub Pages), arnvG17/stemify (React+TS), HRSadeghi/demucs-onnx (JS paketi, WebGPU).
  **Xulosa:** ajratishning o'zi farqlovchi jihat emas. Farqni **Practice + Mashup + yaxshi UX** beradi.
- Hugging Face'da WebGPU uchun tayyor ONNX eksportlar bor (masalan `monteslu/htdemucs-web-onnx`, `StemSplitio/htdemucs-onnx`, `kramp/htdemucs-6s-webgpu-onnx`). Ba'zi server eksportlari onnxruntime-web WebGPU'da ishlamaydi, buni spike tekshiradi.
- Model kirish formati: `[1, 2, 343980]`, ya'ni 7.8 soniyalik stereo bo'lak, 44.1 kHz. To'liq qo'shiq bo'laklarga bo'linadi va qoplama bilan qayta yig'iladi (overlap-add).
- Bir manbaga ko'ra, model WASM'ning 4 GB xotirasiga sig'maydi, ya'ni CPU fallback bo'lmasligi mumkin. Spike buni tekshiradi.

## Bosqichlar

### Phase 0: Spike (eng katta xavf birinchi)
Tasdiqlanadi: 30 soniyalik va 4 daqiqalik qo'shiqda vaqt, xotira va sifat o'lchanib, natija `docs/spike.md` ga yoziladi.
Fayllar: `spike/` (vaqtinchalik, MVP'ga kirmaydi), `docs/spike.md`

#### Step 0.1: WebGPU'da bitta tayyor modelni ishga tushirish (Hajm: S)
- Qabul mezonlari: 30 soniyalik clip 4 ta WAV stemga ajraladi; vaqt va GPU nomi qayd etiladi
- Tekshiruv: `npm run dev` (spike), qo'lda tinglash va `docs/spike.md` dagi raqamlar
- Bog'liqlik: yo'q

#### Step 0.2: Modellarni solishtirish va to'liq qo'shiq (Hajm: S)
- Qabul mezonlari: 4 stem va 6 stem (gitara+piano) modellari, fp32 va fp16 variantlarida 4 daqiqalik qo'shiq sinaladi; WASM fallback bor yoki yo'qligi aniqlanadi; model tanlanadi
- Tekshiruv: `docs/spike.md` dagi jadval
- Bog'liqlik: 0.1

**To'xtash nuqtasi:** agar o'rtacha noutbukda 4 daqiqalik qo'shiq 5 daqiqadan uzoq ajralsa, foydalanuvchiga raqamlar bilan qaytiladi (qisqa bo'lak rejimi yoki kichikroq model taklif qilinadi).

### Phase 1: Loyiha skeleti va deploy
Tasdiqlanadi: bo'sh ilova GitHub Pages'da ochiladi, CI yashil.
Fayllar: `package.json`, `vite.config.ts`, `tsconfig*.json`, `src/main.tsx`, `src/App.tsx`, `src/store/`, `src/i18n/{en,uz,ru}.ts`, `.github/workflows/deploy.yml`, `PROGRESS.md`, `README.md`, `LICENSE`, `dev.bat`, `build.bat`

#### Step 1.1: Vite + React 19 + TS strict + Tailwind v4 + zustand + i18next (Hajm: M)
- Qabul mezonlari: til (en/uz/ru) va mavzu (qorong'i/yorug') almashinadi; `tsc` va `build` xatosiz
- Tekshiruv: `npx tsc --noEmit && npm run build`
- Bog'liqlik: 0.2

#### Step 1.2: GitHub Actions orqali GitHub Pages deploy (Hajm: S)
- Qabul mezonlari: `main` ga push qilinganda sayt yangilanadi
- Tekshiruv: Actions yashil, Pages URL ochiladi
- Bog'liqlik: 1.1 va GitHub repo yaratilgan bo'lishi (foydalanuvchi qiladi)

### Phase 2: Ajratish dvigateli (UI'siz, sof modul)
Tasdiqlanadi: `separate(file) → {vocals, drums, bass, other}` Web Worker'da ishlaydi, progress beradi; birlik testlari yashil.
Fayllar: `src/engine/decode.ts`, `src/engine/chunk.ts`, `src/engine/separator.worker.ts`, `src/engine/model-cache.ts`, `src/engine/wav.ts`, `src/engine/*.test.ts`

#### Step 2.1: Dekodlash, resample va bo'laklash (Hajm: S)
- Qabul mezonlari: mp3/wav 44.1 kHz stereo'ga keltiriladi; bo'laklash + overlap-add identity testida xatosiz qayta yig'iladi
- Tekshiruv: `npx vitest run src/engine`
- Bog'liqlik: 1.1

#### Step 2.2: Worker'da ORT session, progress va bekor qilish (Hajm: M)
- Qabul mezonlari: UI qotmaydi; progress 0..1 oralig'ida; "Bekor qilish" ishlaydi
- Tekshiruv: Playwright smoke (`npm run test:e2e`), 10 soniyalik fixture bilan
- Bog'liqlik: 2.1

#### Step 2.3: Modelni keshlash va WebGPU yo'qligida xabar (Hajm: S)
- Qabul mezonlari: model faqat birinchi marta yuklanadi (Cache Storage); yuklanish progressi ko'rinadi; WebGPU yo'q bo'lsa tushunarli xabar chiqadi (yoki spike tasdiqlasa, WASM ishlatiladi)
- Tekshiruv: qo'lda tekshirish, sahifani qayta yuklaganda tarmoqdan model so'ralmaydi
- Bog'liqlik: 2.2

### Phase 3: Studio rejimi
Tasdiqlanadi: fayl yuklanadi, ajratiladi, mix qilinadi va export qilinadi. Hammasi bitta oqimda ishlaydi.
Fayllar: `src/components/{Header,DropZone,Transport,StemRow,ExportMenu}.tsx`, `src/audio/player.ts`, `src/pages/Studio.tsx`

#### Step 3.1: Sinxron 6 stemli pleer (Hajm: M)
- Qabul mezonlari: play/pause/seek; har bir stem uchun volume, mute, solo; stemlar sinxron qoladi
- Tekshiruv: Playwright smoke + qo'lda tinglash
- Bog'liqlik: 2.2

#### Step 3.2: Waveform va export (Hajm: M)
- Qabul mezonlari: har stem uchun waveform; mixni WAV qilib, stemlarni ZIP qilib export qilish
- Tekshiruv: `npx vitest run` (WAV encoder) + qo'lda yuklab olish
- Bog'liqlik: 3.1

### Phase 4: Practice rejimi
Tasdiqlanadi: musiqachi gitarani/barabanni o'chirib, 0.5x–1.5x tezlikda (pitch o'zgarmagan holda) A–B loop bilan mashq qila oladi.
Fayllar: `src/audio/stretch.ts`, `src/pages/Practice.tsx`, `src/components/{LoopBar,TempoKnob}.tsx`

#### Step 4.1: Pitch'ni saqlagan holda tezlikni o'zgartirish (Hajm: M)
- Qabul mezonlari: 0.5x–1.5x tezlik, pitch o'zgarmaydi, stemlar sinxron qoladi
- Tekshiruv: qo'lda tinglash va Playwright smoke
- Kutubxona: Signalsmith Stretch (MIT); litsenziya shu bosqichni boshlashda tasdiqlanadi
- Bog'liqlik: 3.1

#### Step 4.2: A–B loop va ±semiton pitch (Hajm: S)
- Qabul mezonlari: loop chegaralari waveform'da sudrab belgilanadi; pitch ±6 semiton
- Tekshiruv: Playwright smoke
- Bog'liqlik: 4.1

### Phase 5: v0.1 relizi
Tasdiqlanadi: README'da demo GIF bor, GitHub release qilingan, 3 tilda smoke test yashil.
Fayllar: `README.md`, `README.uz.md`, `docs/demo.gif`, `public/` (PWA manifest)

#### Step 5.1: PWA, README va demo (Hajm: S)
- Qabul mezonlari: PWA o'rnatiladi; README'da "qanday ishlaydi / xarajat 0" sxemasi va GIF bor
- Tekshiruv: `npm run build && npm run test:e2e`
- Bog'liqlik: 3.2, 4.2

### Phase 6: Mashup (v0.2, alohida reja)
Hozircha **tuman** (fog): bu bosqich boshlanganda alohida tadqiq qilinadi. Hozirdan ma'lum bo'lgan savollar quyidagi bo'limda.

## Qarorlar jurnali
| Qaror | Tanlov | Nega |
| --- | --- | --- |
| Model | O'zimiz eksport qilmaymiz, HF'dagi tayyor WebGPU ONNX'dan foydalanamiz | Eksport qilish qiyin (op muammolari), tayyorlari bor |
| Aniq model | `kramp/htdemucs-6s-webgpu-onnx` (MIT, 285 MB, 6 stem) | Spike: 4 min qo'shiq RTX 3090'da 16.7 s; WebGPU = WASM natijasi; StemSplitio fp16 WebGPU'da ochilmadi (docs/spike.md) |
| Stek | Vite + React 19 + TS strict + Tailwind v4 + zustand + i18next | Foydalanuvchining sinalgan andozasi |
| Hisoblash | Faqat brauzerda, Web Worker ichida | Xarajat 0, maxfiylik, UI qotmaydi |
| Hosting | GitHub Pages (sayt) + Hugging Face (model) | Ikkalasi ham bepul; Pages'da 1 GB cheklov bor |
| Tezlik/pitch | Signalsmith Stretch (MIT) | Sifatli; GPL/LGPL kutubxonalar litsenziya bilan to'qnashadi |
| Testlar | Vitest (sof funksiyalar) + Playwright smoke | Andoza qoidasi |
| Nom | **StemDeck** | Qisqa, inglizcha qidiruvga mos (foydalanuvchi tanlovi) |
| Pozitsiya | "Practice & mashup studio", ajratish faqat dvigatel | Brauzerda splitterlar allaqachon bor |
| Tillar | en (standart) + uz + ru | Star uchun inglizcha, qo'shimcha auditoriya uchun uz/ru |
| Litsenziya / git | MIT; repo github.com/shokhrukhmirzo-kholdorov/stemdeck API orqali ochildi; commitlar noreply email bilan | gh CLI yo'q; push'ni foydalanuvchi topshirdi |
| coi-serviceworker | Qo'shilmadi | ORT `numThreads = 1` (Phase 3), SharedArrayBuffer kerak emas; WebGPU izolyatsiyasiz ishlaydi |
| PWA | O'z `sw.js` (vite plagin, `sw-plugin.ts`), kesh nomi build hash'i bilan | Qo'shimcha bog'liqliksiz; model Cache Storage'da alohida saqlanadi |
| E2E va SW | Playwright'da SW standart bloklangan, faqat `pwa.spec.ts` yoqadi | Boshqa testlar keshdan eski build olmasin |
| Demo GIF | `scripts/make-demo-gif.mjs`: sintetik kuy, Playwright kadrlari, gifenc + pngjs (MIT, dev) | Mualliflik huquqi yo'q, qayta yaratiladi |

## Hali aniqlanmagan
- Phase 0: WASM fallback mumkinmi (WebGPU'siz brauzerlar uchun)
- Phase 0: model vaznlarining litsenziyasi (Demucs kodi MIT; vaznlar HF repo kartasidan tasdiqlanadi)
- Phase 6: BPM va tonallikni aniqlash. essentia.js **AGPL**, ya'ni MIT loyihaga qo'shib bo'lmaydi. MIT alternativa qidiriladi yoki o'zimiz yozamiz
- Phase 6: tonallikni moslash uchun pitch-shift sifati yetarlimi

## Doim / Hech qachon
- Doim: hamma hisoblash brauzerda; foydalanuvchi faqat o'z faylini yuklaydi; interfeys 3 tilda; har bosqichdan keyin `tsc`, `build` va testlar
- Hech qachon: server yoki pullik API; YouTube/Spotify'dan yuklab olish; akkaunt; GPL/AGPL bog'liqliklar; to'liq DAW funksiyalari

## Progress
| Bosqich | Holat |
| --- | --- |
| 0 Spike | bajarildi (docs/spike.md) |
| 1 Skelet | bajarildi: repo public, Pages jonli (shokhrukhmirzo-kholdorov.github.io/stemdeck), CI yashil |
| 2 Dvigatel | bajarildi (birlik testlari; worker e2e Phase 3 da tasdiqlandi) |
| 3 Studio | bajarildi: 6 stem pleer, WAV/ZIP eksport, ajratish e2e (lokal model) |
| 4 Practice | bajarildi: Signalsmith Stretch (MIT), tempo/ton/A–B loop, e2e |
| 5 Reliz v0.1 | bajarildi: PWA (offline), README en/uz/ru + demo GIF + sxema, v0.1.0 reliz |
| 6 Mashup | tuman (v0.2) |

## Bajarilish yozuvi (2026-12-19)
- Phase 0–5 bajarildi, v0.1.0 relizi chiqdi. Phase 6 (Mashup) alohida reja sifatida qoladi.
- Rejadan chetlanishlar: coi-serviceworker kerak bo'lmadi (`numThreads = 1`); PWA o'z plaginimiz bilan qilindi.
- Tekshiruv: `npm run typecheck`, vitest 17/17, `npm run build`, Playwright 5/5 (smoke 3 tilda, PWA offline, lokal model bilan ajratish va Practice).
