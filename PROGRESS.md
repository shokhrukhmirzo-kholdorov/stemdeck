# PROGRESS

## Keyingi navbat
- Tanitish rejasi (`plans/pending/launch.md`): matnlar `launch/schedule.md` jadvali bo'yicha joylanadi; Phase 29 (o'lchov) oxirgi post qo'yilgandan ~1 hafta keyin.

## 2026-12-19 (Phase 28, e'lon matnlari)
- Lokal `launch/` papka (repoga tushmaydi): Show HN sarlavha va birinchi izoh, Reddit (har subreddit uchun alohida burchak va qoida eslatmasi), Telegram uz/ru, LinkedIn (en, ixtiyoriy uz).
- `launch/schedule.md`: Telegram 22–23-dekabr, Show HN 2027-01-05, qolgan kanallar alohida kunlarda; 4 ta awesome-list PR matni.
- Tekshiruv: har matnda sayt va repo havolasi bor; izlar grepi toza.

## 2026-12-19 (Phase 27, yangi demo GIF)
- `scripts/make-demo-gif.mjs`: Studio, Practice (tempo, ton, loop, metronom, tezlik trenajori) va Mashup (A Studio'dan, B kutubxonadan, timeline, ijro). Loop chizishdan oldin `loop-bar` ko'rinishga suriladi: avval loop umuman belgilanmagan ekan.
- `docs/demo.gif`: 60 kadr, 1.31 MB. README (en/uz/ru) izohlari yangilandi.
- Tekshiruv: typecheck, build, kadrlar ko'z bilan tekshirildi.

## 2026-12-19 (Phase 26, ijtimoiy preview)
- `scripts/make-og.mjs`: Playwright HTML kartadan `public/og.png` (1280x640, 218 KB) yasaydi: nom, shior, 4 ta belgi va Studio ranglaridagi 6 ta stem qatori. Audio va model kerak emas.
- `index.html`: og: (type, site_name, url, title, description, image, o'lcham, alt) va twitter: (summary_large_image) teglar; rasm manzili to'liq Pages URL. og.png service worker keshiga kirmaydi.
- Tekshiruv: typecheck, build, Playwright 12/12.

## 2026-12-19 (Phase 25, repo sayqali)
- GitHub API: 12 ta topic va Discussions yoqildi.
- `.github/ISSUE_TEMPLATE`: bug (brauzer, qurilma, backend, konsol xatolari), feature, config (bo'sh issue o'chiq, savollar Discussions'ga).
- `CONTRIBUTING.md`: sozlash, PR oldidan tekshiruvlar, loyiha qoidalari, tuzilma.
- README (en/uz/ru): demo, release, CI, litsenziya badge'lari.
- Tekshiruv: build.

## 2026-12-19 (Phase 24, v0.6.0)
- README (en/uz/ru): mikrofon yozuvi (faqat xotirada, quloqchin tavsiya) va tezlik trenajori.
- Versiya 0.6.0, `v0.6.0` tegi va GitHub Release; v0.6 rejasi arxivga ko'chirildi.

## 2026-12-19 (Phase 23, tezlik trenajori)
- `audio/trainer`: `nextRate` har N-o'tishda temponi qadam bilan oshiradi, maksimumda to'xtaydi, butun foizga yaxlitlanadi. 5 ta test.
- `SpeedTrainer` paneli (Practice, LoopBar ostida): boshlang'ich tempo, qadam (%), maksimum, har necha o'tishda; yoqilganda maydonlar qulflanadi va o'tishlar soni ko'rinadi. Faqat loop belgilanganda ishlaydi; loop olib tashlansa o'chadi, yozish paytida o'tishlar sanalmaydi.
- O'tish pleer vaqtining loop ichida orqaga sakrashi bilan aniqlanadi; tempo mavjud `changeRate` orqali o'zgaradi (metronom va take bilan sinxron).
- i18n: `practice.trainer` … `trainerNeedsLoop` (en/uz/ru). E2E: loop belgilab trenajorni yoqish, o'tishdan keyin tempo oshishi.
- Tekshiruv: typecheck, vitest 111/111, build, Playwright 12/12.

## 2026-12-19 (Phase 22, Practice'da yozib olish)
- `audio/take`: take qo'shiq vaqtiga bog'lanadi (`takeSongStart`: count-in kesiladi, kechikish ayiriladi, tempo hisobga olinadi). `takeSchedule` ijro uchun bo'lak va siljishni hisoblaydi, `mixTake` eksport miksiga qo'shadi. `TakeVoice` qo'shiq bilan sinxron ijro qiladi (play, seek, loop, tempo). 11 ta test.
- `RecordPanel`: Yozish/To'xtatish, take qatori (ovoz balandligi, o'chirish, eksportga qo'shish; yangi yozuv eskisini almashtiradi), kalibrlash, ±ms surish, quloqchin maslahati, mikrofon xatolari. Yozuv loop boshidan count-in bilan boshlanadi va bitta o'tishdan keyin yoki qo'shiq oxirida o'zi to'xtaydi.
- Take faqat yozilgan tempoda eshitiladi (boshqa tempoda ogohlantirish). Take faqat xotirada.
- i18n: `practice.record` … `calibrationFailed` (en/uz/ru). E2E: soxta mikrofon bilan Practice'da yozib, take qatori paydo bo'lishi.
- Tekshiruv: typecheck, vitest 106/106, build, Playwright 11/11.

## 2026-12-19 (Phase 21, mikrofon va kechikish spike)
- `audio/recorder`: AudioWorklet orqali xom mono PCM, bo'laklar AudioContext soatiga (`currentFrame`) bog'langan; `openMic` ovoz ishlovlarisiz, xatolar `denied`/`missing`/`unsupported`.
- `audio/latency`: chertkilar bo'yicha kechikishni o'lchash (mediana, shovqin chegarasi), `calibrate`, `reportedLatency`. 6 ta test.
- `e2e/recorder.spec.ts`: soxta mikrofon yozuvi va ichki loopback (50 ms + MediaStream) 3 marta 71.0 ms, tarqoqlik 0. Haqiqiy karnay→mikrofon o'lchovi foydalanuvchi qurilmasida qoladi; qaror: kalibrlash + qo'lda surish. Natija `docs/spike.md` da.
- Tekshiruv: typecheck, vitest 95/95, build, Playwright 10/10.

## 2026-12-19 (Phase 20, v0.5.0)
- README (en/uz/ru): kutubxona (ma'lumot faqat brauzerda), metronom va count-in, WASM 8 oqimgacha.
- Versiya 0.5.0, `v0.5.0` tegi va GitHub Release; v0.5 rejasi arxivga ko'chirildi.

## 2026-12-19 (Phase 19, metronom va count-in)
- `audio/metronome`: zarb panjarasidan chertki vaqtlari (`clickTimes`, loop chegarasidan o'tishi bilan `clicksInWindow`), 4 zarbli `countIn`. `Metronome` klassi 25 ms tik va 0.12 s oldindan rejalashtirish bilan oscillator chertkilarini qo'yadi; takt boshi baland va urg'uli. Tempo, seek va loop o'zgarganda qayta sinxronlanadi. 9 ta test.
- StretchPlayer: `positionAt(t)`, `startTime`, `loopRange` (metronom pleer vaqtiga bog'lanadi).
- Practice: `MetronomePanel` (Metronom, Sanab kirish, eshitiladigan BPM, chertki balandligi). Count-in yoqilgan bo'lsa Play 4 chertkidan keyin loop boshidan (yoki joriy joydan) boshlaydi. Panjara topilmasa tugmalar o'chiq va izoh chiqadi. Chertkilar alohida chiqishda, WAV eksportiga tushmaydi.
- i18n: `practice.metronome`, `countIn`, `counting`, `clickVolume`, `noGrid` (en/uz/ru). Tekshiruv: typecheck, vitest 89/89, build, Playwright 8/8.

## 2026-12-19 (Phase 18, kutubxona interfeysi)
- Studio: ajratish tugashi bilan qo'shiq avtomatik kutubxonaga saqlanadi ("Saqlanmoqda…" → "Kutubxonada saqlandi"); joy yetmasa yoki yozish xatosida sariq ogohlantirish, sessiya buzilmaydi. Birinchi saqlashda `navigator.storage.persist()` bir marta so'raladi.
- `components/studio/Library`: bo'sh holatda DropZone ostida ro'yxat (nom, davomiylik, hajm), egallangan joy; "Ochish" qo'shiqni qayta ajratmasdan sessiyaga yuklaydi (Practice ham ishlaydi), "O'chirish" tasdiq bilan.
- Mashup: bo'sh slotda "Kutubxonadan ochish…" tanlovi (faqat 44.1 kHz va ≤ 8 daqiqa qo'shiqlar), Studio'dan olish bilan bir xil yo'ldan yuklanadi.
- i18n: `library` bo'limi va `mashup.fromLibrary` (en/uz/ru). E2E: kutubxonadan Studio, Practice va Mashup'da ochish, o'chirish. Vitest 80/80, Playwright 8/8, build xatosiz.

## 2026-12-19 (Phase 17, kutubxona saqlash qatlami)
- `engine/pcm16`: Float32 ↔ Int16 (wav.ts bilan bir xil xaritalash, kesish, NaN → 0), stereo planar kodlash; noto'g'ri hajm rad etiladi. Qaytish xatosi ≤ 1/32768.
- `engine/library`: OPFS'da `songs/<id>/<stem>.pcm` + `meta.json` (avval stemlar, oxirida meta, shuning uchun chala papka ro'yxatga chiqmaydi). `list` (yangisi birinchi), `save`, `load`, `remove`, `usage`; xatolar `LibraryError` kodlari bilan (`quota`, `write`, `missing`, `unsupported`), yozish xatosida papka tozalanadi. Meta'ga `frames` qo'shildi.
- Testlar: pcm16 (4), library xotiradagi papka bilan (7); `e2e/library.spec.ts` haqiqiy OPFS'da saqlash, yuklash, solishtirish va o'chirishni tekshiradi (engine modullari `page.route` orqali joyida transpilyatsiya qilinadi, ilovaga debug kodi tushmaydi).
- Tekshiruv: typecheck, vitest 80/80, build, Playwright 7/7.

## 2026-12-19 (Phase 16, WASM threadlar)
- Ildiz sabab: ORT pthread worker'lari (`em-pthread`) bizning worker skriptidan ishga tushadi, `self.onmessage` esa ularning ishlovchisini almashtirib, oqimlar hovuzini qotirib qo'yardi. Endi ishlovchi faqat asosiy worker'da o'rnatiladi.
- `numThreads = crossOriginIsolated ? min(hardwareConcurrency, 8) : 1`. O'lchov (WASM, 30 s, 6 bo'lak): 1 oqim 65.2 s, 8 oqim 17.1 s (3.8×). Natija `docs/spike.md` da.
- Service worker o'z javoblariga COOP same-origin va COEP credentialless qo'shadi; birinchi tashrifda bitta qayta yuklash (sessionStorage bayrog'i). Sarlavhasiz serverda tekshirildi: sahifa va worker izolyatsiyada, Hugging Face'dan model yuklanadi. Safari 1 oqimda qoladi.
- Tekshiruv: typecheck, vitest 69/69, build, Playwright 6/6.

## 2026-12-19 (Phase 15, v0.4.0)
- README (en/uz/ru): Practice'da avtomatik bo'laklar va mix retseptlari, Mashup'da aniqlangan bo'lakni tanlash qo'shildi. Vokal rejimi tashlangani uchun model jadvali o'zgarmadi.
- Versiya 0.4.0, reja `plans/archive/v0.4.md` ga bajarilish yozuvi bilan ko'chirildi; tag v0.4.0 va GitHub Release.
- Tekshiruv: typecheck, vitest 69/69, build, Playwright 6/6.

## 2026-12-19 (Phase 14, mix retseptlari)
- `audio/recipes`: tayyor retseptlar (Karaoke, Akapella, Barabansiz, Bassiz, Faqat ritm) faqat o'chirishni o'zgartiradi, balandlik saqlanadi. `applyRecipe`, `matchesRecipe` (solo ham hisobga olinadi), `recipeFromMix`; localStorage (`stemdeck.recipes`) try/catch va tekshiruv bilan, buzilgan yozuvlar tashlanadi. 9 ta test.
- Practice: `Recipes` paneli LoopBar ostida; faol retsept `aria-pressed` bilan belgilanadi, "Joriy mixni saqlash" maydoni va o'chirish tugmasi. Tempo, ton va preset tegilmaydi. Store'ga `setMix` qo'shildi.
- i18n: `recipes` bloki (en/uz/ru).
- Tekshiruv: typecheck, vitest 69/69, build, Playwright 6/6 (Karaoke bir bosishda yoqiladi; saqlangan retsept ro'yxatda va localStorage'da; loop sudrashdan oldin lenta ko'rinishga aylantiriladi).

## 2026-12-19 (Phase 13, avtomatik bo'laklar)
- `audio/structure`: 4 taktli bloklar, xroma + energiya belgilari, o'z-o'ziga o'xshashlik matritsasi va shaxmat yadroli yangilik egri chizig'i; o'xshash bloklar bir harfga guruhlanadi, turi (intro/verse/chorus/bridge/outro) evristika bilan. `detectSections(stems, grid)`; 5 ta test.
- Practice: `SectionLabels` lentasi ("taxminiy" belgisi bilan); bo'lakni bosish loop'ni shu oraliqqa qo'yadi.
- Mashup: A va B uchun "Aniqlangan bo'lak" tanlovi; B boshlang'ich takti va uzunligini, A taktini to'ldiradi, qo'lda o'zgartirish saqlanadi.
- i18n: `sections` bloki (en/uz/ru).
- Tekshiruv: typecheck, vitest 60/60, build, Playwright 6/6 (sof tonli e2e'da lenta bo'lsa bosiladi, bo'lmasa o'tkaziladi; sahifa xatosi yo'q). Lentani bosish faqat haqiqiy qo'shiqda qo'lda tekshiriladi.
- Eslatma: vitest Git Bash'dan (`/c/...`) ishga tushirilsa hamma suite "no tests" bilan yiqiladi; avvalgi "tasodifiy" nosozlik shu edi. PowerShell'da `C:\` dan ishlating.

## 2026-12-19 (Phase 11, vokal modeli spike)
- monteslu'ning `htdemucs_ft_vocals` (fp16, 87.7 MB) va 6 stemli model bir xil qo'shiqda, bo'lakma-bo'lak navbatma-navbat (WebGPU, RTX 3090) o'lchandi: `spike/vocals/`.
- Natija: tezlik 0.28–1.44× (barqaror emas, navbatma-navbat o'lchovda 0.5–0.85×), vokallar korrelyatsiyasi 0.80 (farq SNR 4.1 dB). NaN yo'q. Chegara (≥0.9 va ≥1.5×) o'tmadi.
- Qaror: "faqat vokal" rejimi tashlandi, Phase 12 o'tkazib yuborildi; retseptlar 6 stem ustida. STFT/iSTFT kodi `spike/vocals/` ga ko'chirildi (ilovada ishlatilmaydi). Tafsilotlar: `docs/spike.md`.
- Tekshiruv: typecheck, vitest 55/55 (stft testi spike ichida 4/4), build.

## 2026-12-19 (Phase 10, v0.3.0)
- README (en/uz/ru): takt to'ri, vaqt chizig'i, bo'laklar, presetlar va Practice eksporti qo'shildi.
- `docs/ideas/stem-studio.md`: fp16 xulosasi va "faqat vokal" g'oyasi.
- Versiya 0.3.0, reja `plans/archive/v0.3.md` ga ko'chirildi; tag v0.3.0 va GitHub Release.

## 2026-12-19 (Phase 9, trend presetlar)
- `audio/effects`: presetlar (Asl, Slowed + reverb 0.85× −2.8 st 35%, Nightcore 1.25× +3.9 st, Sped up 1.15× +2.4 st), `presetFor` (qo'lda o'zgarsa "custom"), deterministik reverb impulsi (2.5 s, seed).
- `StretchPlayer`: reverb (ConvolverNode, wet/dry), ixtiyoriy chiqish tuguni; ton qadami 0.1.
- Practice: presetlar paneli, reverb slayderi, WAV eksport (`audio/practice-export`, OfflineAudioContext; loop bo'lsa faqat oraliq). Fayl nomi `<qo'shiq>-<preset>.wav`.
- Tekshiruv: typecheck, vitest 55/55, build, Playwright 6/6 (eksport fayli va uzunligi ≈ oraliq / tezlik).

## 2026-12-19 (Phase 8, mashup bo'laklari)
- `audio/timeline`: takt vaqtlari, piksel ↔ vaqt, taktga yopishish, `offsetForBars`, `sectionRange` (12 ta test).
- Mashup: vaqt chizig'i (`components/mashup/Timeline`): ikki to'lqin shakli va takt chiziqlari; A sudraladi va taktga yopishadi (Shift — erkin), klaviatura ±zarb, bosib joyga o'tish.
- Bo'lak: B boshlang'ich takti, uzunlik 4/8/16/32 takt yoki butun qo'shiq, A takti. Pleer bo'lakni aylantiradi, WAV eksport faqat bo'lakni (10 ms fade bilan) yozadi.
- Tekshiruv: typecheck, vitest 50/50, build, Playwright 6/6.

## 2026-12-19 (Phase 7, bit to'ri)
- `audio/analysis`: `detectGrid` (birinchi zarb va downbeat drums stemidan, past chastotali onset bo'yicha), `alignOffset`, `barBeat`.
- Mashup: avto moslashda A ning downbeat'i B ning downbeat'iga tushadi; ±1 takt tugmalari; "B: takt N, zarb M" yorlig'i; BPM qo'lda o'zgarsa to'r qayta hisoblanadi.
- Tekshiruv: typecheck, vitest 38/38 (sintetik treklar, ±20 ms), build, Playwright 6/6.

## 2026-12-19 (Phase 6, v0.2.0)
- Mashup sahifasi (`#/mashup`): ikki slot (fayl yoki Studio'dagi qo'shiq), 8 daqiqa cheklovi. A qo'shiq vokali B musiqasi ustiga.
- Tahlil (`audio/analysis`): BPM drums stemidan, tonallik bass+other+piano+guitar'dan; A avtomatik B tempi va toniga moslanadi, qo'lda tempo, ton, siljish (±zarb) va stem tanlash.
- Pleer `audio/mashup` (ikki Signalsmith tugun), eksport `audio/mashup-export` (OfflineAudioContext) WAV.
- Tekshiruv: typecheck, vitest 30/30, build, Playwright 6/6 (Studio → Practice → Mashup → WAV oqimi lokal model bilan).

## 2026-12-19 (Phase 5, v0.1.0)
- PWA: manifest, ikonalar (`scripts/make-icons.mjs`), o'z service worker'imiz (`sw-plugin.ts`, build hash'li kesh); ilova internetsiz qayta ochiladi, Practice ishlaydi.
- README en/uz/ru: demo GIF (`docs/demo.gif`, `scripts/make-demo-gif.mjs` sintetik kuy bilan yaratadi), "qanday ishlaydi / xarajat 0" mermaid sxemasi.
- coi-serviceworker kerak emas: ORT `numThreads = 1`. Versiya 0.1.0, reja arxivlandi.
- Tekshiruv: typecheck, vitest 17/17, build, Playwright 5/5.

## 2026-12-19 (Phase 4)
- Practice: Studio'da ajratilgan stemlar bilan mashq. Tempo 0.5–1.5x (ton o'zgarmaydi), ton ±6 yarim ton, A–B loop (polosada sudrab tanlash yoki [ va ] tugmalari), stem mute/solo/ovoz saqlanadi, Space — ijro/pauza.
- Dvigatel: Signalsmith Stretch 1.3.2 (MIT) AudioWorklet; bitta 12 kanalli tugun hamma stemni sinxron cho'zadi, keyin har stem o'z GainNode'iga ajratiladi. Yangi: `audio/stretch`, `components/practice/{TempoPitch,LoopBar}`.
- E2E: ajratish testi Practice'gacha davom etadi (tempo, ton, ijro, loop sudrash); prod build'da worklet COEP ostida yuklanadi. Vitest 17/17, Playwright 3/3.

## 2026-12-19 (Phase 3)
- Studio: fayl tashlash, ajratish jarayoni (bosqich, %, vaqt, bekor qilish), 6 stemli sinxron pleer (mute/solo/ovoz, to'lqin shakli), eksport: stem WAV, mix WAV, hammasi ZIP. Yangi modullar: `engine/zip`, `audio/{peaks,mix,player,format}`, `store/useSessionStore`.
- Tuzatish: bundle qilingan worker'da ORT WASM threadlari osilib qolardi (pthread worker bizning skriptimizni ishga tushiradi), endi `numThreads = 1`. WebGPU bunga bog'liq emas.
- E2E: `e2e/separate.spec.ts` lokal model bilan 5 s faylni 6 stemga ajratadi (~4 s, WebGPU); model yo'q joyda (CI) o'tkazib yuboriladi. Vitest 17/17, Playwright 3/3.

## 2026-12-19 (repo)
- Public repo ochildi: https://github.com/shokhrukhmirzo-kholdorov/stemdeck, Pages yoqildi, CI yashil, sayt jonli.

## 2026-12-19
- Phase 2: dvigatel — `src/engine/`: chunk (overlap-add), wav, decode (44.1k stereo), model-cache (Cache Storage, progress), separator.worker (WebGPU, WASM zaxira) va `separate()` mijozi (AbortSignal). Vitest 8/8, `tsc` va `build` xatosiz.
- Phase 1.1: ilova skeleti — Vite + React 19 + TS strict + Tailwind v4 + zustand + i18next (en/uz/ru), hash routing, qorong'i/yorug' mavzu. `tsc` va `build` xatosiz, Playwright smoke 2/2.
- GitHub Actions: typecheck, test, build, e2e, Pages deploy.
- Phase 0 spike: `kramp/htdemucs-6s-webgpu-onnx` tanlandi. RTX 3090'da 4 daqiqalik qo'shiq 16.7 s (14x realtime), WASM ~1.7x realtime. Batafsil: `docs/spike.md`.
- G'oya (`docs/ideas/stem-studio.md`) va reja (`plans/archive/stem-studio-mvp.md`) tasdiqlandi.
