# Phase 0 spike: brauzerda Demucs (2026-12-19)

## Xulosa
**Tanlangan model: `kramp/htdemucs-6s-webgpu-onnx` (MIT, 285 MB, 6 stem).**
U WebGPU'da ham, WASM'da ham ishlaydi va natijalari bir xil. STFT/iSTFT modelning ichida, shuning uchun JS tomonida faqat bo'laklash va overlap-add qilinadi.
Stemlar: drums, bass, other, vocals, guitar, piano. Gitara va pianino stemlari Practice rejimi uchun ortiqcha emas, aksincha foydali.

## Muhit
- Chrome (barqaror), headless, Playwright orqali; `--enable-unsafe-webgpu`
- GPU: NVIDIA RTX 3090 (ampere); CPU: Ryzen 9 7950X; onnxruntime-web 1.31.1
- Test audio: sintetik (baraban, bas, akkord, "vokal"), 44.1 kHz stereo. Sifat emas, faqat tezlik o'lchandi.
- Bo'laklash: 343 980 namuna (7.8 s), 25% ustma-ust, uchburchak og'irlik

## O'lchovlar
| Model | EP | Audio | Sessiya | Bo'lak (barqaror) | Jami | Realtime |
| --- | --- | --- | --- | --- | --- | --- |
| kramp 6s fp32 | webgpu | 30 s | 1.2 s | 347 ms (1-chi 3.5 s) | 5.0 s | 6x |
| kramp 6s fp32 | webgpu | 4 min | 1.6 s | ~355 ms (1-chi 2.0 s) | **16.7 s** | 14.4x |
| kramp 6s fp32 | wasm (8 oqim) | 2 bo'lak | 1.2 s | 3.7–4.2 s | – | ~1.7x |
| StemSplitio fp16w | webgpu | – | **xato**: `std::bad_alloc` | – | – | – |

- WebGPU va WASM bir xil stem RMS qiymatlarini berdi (0.0942 / 0.2571 / 0.0945 / 0.038 / 0.0267 / 0.0007), ya'ni GPU yo'li to'g'ri.
- Stemlar yig'indisi va mix orasidagi SNR 19–25 dB. Sintetik signal uchun bu normal.
- Model faylini yuklash (lokal) 0.6–0.7 s. Haqiqiy foydalanuvchi HF'dan 285 MB'ni bir marta yuklab oladi, keyin Cache Storage'dan oladi.

## "O'rtacha noutbuk" bahosi (to'xtash nuqtasi: 4 min > 5 min)
- Integratsiyalangan Radeon'ni Chrome'da sinab bo'lmadi: `force-low-power` bilan adapter qaytmadi. Shu sababli baho hisob-kitobga asoslangan.
- WebGPU: noutbuk iGPU (Iris Xe / Radeon 680M, ~2–4 TFLOPS) RTX 3090 (~35 TFLOPS) dan taxminan 10–15 marta sekin. 41 bo'lak × ~4–5 s ≈ **3–3.5 min**.
- WASM: 4–8 yadroli noutbuk 7950X'dan 2–3 marta sekin. 41 bo'lak × ~8–11 s ≈ **6–8 min**.
- Xulosa: WebGPU'li noutbukda chegara (5 min) ichida. WebGPU'siz brauzerda (Firefox/Safari'ning eski versiyalari) sekin, lekin ishlaydi. UI'da buni oldindan ogohlantiramiz.

## Xavflar va keyingi qadamlar
- 285 MB yuklash: birinchi ochilishda progress va "bir marta yuklanadi" degan xabar kerak (Step 2.3).
- Mobil: 285 MB va xotira og'ir. v0.1'da faqat desktop tavsiya qilinadi.
- Sifat haqiqiy qo'shiqda tekshirilmagan (repoda mualliflik huquqi bo'lgan audio saqlamaymiz). Phase 3'da foydalanuvchining o'z faylida qo'lda tekshiriladi.
- monteslu split fp16 (126 MB, tezroq) ham variant, lekin unga o'z STFT/iSTFT kodimiz kerak. v0.2'da "tezkor rejim" sifatida qaraladi.

# Phase 11 spike: "faqat vokal" modeli (2026-12-19)

## Xulosa
**Chegara bajarilmadi. Vokal rejimi tashlandi, Phase 12 o'tkazib yuboriladi.**
`monteslu/htdemucs-ft-webgpu` `htdemucs_ft_vocals_safe16.onnx` (87.7 MB, MIT, fp16) WebGPU'da NaN bermadi va ishlaydi, lekin mavjud 6 stemli modeldan tezroq emas, natijasi ham undan sezilarli farq qiladi.

## Usul
- Kod: `spike/vocals/` (`main.js`, `stft.ts` — demucs-web 1.0.2'dan ko'chirilgan STFT/iSTFT, MIT; `stft.test.ts`).
- Ishga tushirish: `spike/` ichida `npx vite` (5199), keyin `MSYS2_ENV_CONV_EXCL=SPIKE_PATH SPIKE_PATH=/vocals/ node run-spike.mjs "ep=webgpu&chunks=8&audio=test-240s" "" chrome`.
- Har bo'lak (343 980 namuna) alohida: ft modeli (`graphOptimizationLevel: basic`) va 6s modeli navbatma-navbat (juft bo'lakda ft oldin, toqda 6s oldin), shunda GPU holati ikkalasiga teng ta'sir qiladi.
- Korrelyatsiya: ft vokali va 6s vokali orasida, bo'lak chetlaridan 2048 namuna tashlab (iSTFT chetlari aniq emas).
- Tezlik: 1-bo'lak (isinish)siz mediana; ft vaqti = STFT + inference + `getData` + iSTFT.
- Audio sintetik (vokal o'rnida vibratoli sintez tovushi). Haqiqiy qo'shiq repoda yo'q.

## O'lchovlar (WebGPU, RTX 3090, Chrome)
| Ishga tushirish | NaN (ft / 6s) | ft mediana | 6s mediana | Tezlik | Korrelyatsiya | Farq SNR |
| --- | --- | --- | --- | --- | --- | --- |
| 3 bo'lak, 30 s, ketma-ket | 0 / 0 | 1.7 s | 0.5 s | 0.28× | 0.799 | 4.1 dB |
| 6 bo'lak, 4 min, ketma-ket | 0 / 0 | 1.35 s | 1.95 s | 1.44× | 0.799 | 4.1 dB |
| 8 bo'lak, 4 min, navbatma-navbat | 0 / 0 | 3.1 s | 2.6 s | 0.85× | 0.799 | 4.1 dB |
| 8 bo'lak, 4 min, navbatma-navbat | 0 / 0 | 1.29 s | 0.69 s | 0.53× | 0.799 | 4.1 dB |

- ft bo'lagi taqsimoti: STFT ~65 ms, inference ~0.8–1.6 s (tebranish katta), iSTFT ~90 ms. JS STFT tor joy emas.
- fp16 model kichik (87.7 MB va 285 MB), lekin GPU'da fp32 6s modelidan tezroq ishlamadi.
- RMS yaqin (0.019 va 0.020), ya'ni ikkala model vokalni bir xil kuchda ajratadi, lekin to'lqin shakli farq qiladi. Sintetik "vokal" bunga sabab bo'lishi mumkin.

## Qaror
- Chegaralar (rejada oldindan belgilangan, yumshatilmaydi): korrelyatsiya ≥ 0.9 **va** tezlik ≥ 1.5×. Ikkalasi ham bajarilmadi.
- Vokal rejimi va Phase 12 tashlandi. Phase 13–15 davom etadi.
- Yagona aniq foyda yuklash hajmi (87.7 MB va 285 MB). Faqat shu sababli ikkinchi modelni qo'llab-quvvatlash qiymatli emas: foydalanuvchi baribir 6 stemni xohlaydi.
- STFT kodi `src/` dan `spike/vocals/` ga ko'chirildi (ilovada ishlatilmaydi). Kelajakda haqiqiy qo'shiqda qayta sinash uchun qoldi.
