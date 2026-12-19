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
