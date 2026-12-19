# Stem Studio (vaqtinchalik nom)

## Muammo
Qanday qilib har kim brauzerni ochib, qo'shiqni AI bilan qismlarga ajratsin, cholg'u ustidan mashq qilsin yoki mashup yasasin: bepul, ro'yxatdan o'tmasdan, fayli hech qayerga yuklanmasdan?

## Tanlangan yo'nalish
Bitta veb-ilova, uchta rejim: **Studio**, **Practice**, **Mashup**. Hammasi brauzerda ishlaydi (ONNX Runtime Web + WebGPU, zaxira yo'l sifatida WASM). Sayt GitHub Pages'da, AI modeli Hugging Face'da turadi. Server ham, pullik API ham, xarajat ham yo'q.

Asosiy farqlovchi jihatlar: **maxfiylik** (fayl kompyuterdan chiqmaydi), **bepullik** va **mashup**.

Qurish tartibi: Studio, keyin Practice, keyin Mashup. Har bosqich oldingisining ustiga quriladi.

### Qanday ishlaydi (xarajat nega 0)
```
Foydalanuvchi brauzeri
 ├─ saytni GitHub Pages'dan oladi        (bepul)
 ├─ modelni Hugging Face'dan oladi       (bepul, bir marta, keyin keshda)
 └─ qo'shiqni O'Z kompyuterida ajratadi  (server yo'q, API yo'q)
```

## Rejimlar
| Rejim | Kim uchun | Qiymati | Qiyinligi | Star olish salohiyati |
|---|---|---|---|---|
| Studio (ajratish, aralashtirish, export) | Hamma | O'rtacha | O'rtacha (asosiy ish) | Yuqori |
| Practice (cholg'uni o'chirish, sekinlashtirish, loop) | Musiqachilar | Yuqori | Oson | O'rtacha |
| Mashup (A vokali + B musiqasi) | Kontent yaratuvchilar | Qiziqarli | Eng qiyini | Eng yuqori |

## Tekshirilishi kerak bo'lgan taxminlar
- [ ] Demucs ONNX brauzerda 4 daqiqalik qo'shiqni 3 daqiqadan kam vaqtda ajratadi: 1-hafta prototipida o'rtacha noutbukda o'lchanadi
- [ ] Model hajmi (~80–300 MB) foydalanuvchilarni qochirib yubormaydi: progress, keshlash, kichikroq model varianti
- [ ] WebGPU yo'q kompyuterlarda WASM varianti ham ishlaydi
- [ ] Mavjud loyihalarda bu allaqachon yaxshi qilinmagan: GitHub va Hugging Face'da qidiriladi
- [ ] Avtomatik BPM va tonallik moslashuvi kamida yarim holatlarda yaxshi eshitiladi: 10 ta juftlik bilan sinaladi

## MVP (birinchi versiya)
**Kiradi:**
- Audio fayl yuklash (mp3/wav)
- 4 stemga ajratish (vokal, baraban, bass, boshqa) va progress ko'rsatish
- Har bir stem uchun ovoz balandligi, mute, solo
- Practice: tezlikni o'zgartirish (pitch saqlangan holda) va A–B loop
- Mix yoki alohida stemlarni WAV qilib export qilish
- README: demo GIF va "server yo'q" tushuntirishi

**Keyingi versiyaga qoladi:** Mashup, trend presetlar (slowed/nightcore), remix retseptlari, Telegram Mini App.

## v0.3 natijalari (2026-12-19)
- **fp16 tezkor rejim qilinmadi**: mos model topilmadi. `kramp` repoda fp16 fayl yo'q; `StemSplitio` fp16 WebGPU'da `std::bad_alloc` bilan yiqiladi; `monteslu/htdemucs-ft-webgpu` 4 ta model (jami ~350 MB), faqat 4 stem, STFT/iSTFT JS tomonda bo'lishi kerak.
- **"Faqat vokal" rejimi: tashlandi (v0.4 spike)**. monteslu'ning ft vokal modeli (87.7 MB) WebGPU'da 6 stemli modeldan tezroq emas (0.5–1.4×) va natijasi undan farq qiladi (korrelyatsiya 0.80). Tafsilotlar: `docs/spike.md`.
- Qilindi: mashup'da takt to'ri, vaqt chizig'i va bo'laklar; Practice'da trend presetlar (Slowed + reverb, Nightcore, Sped up) va WAV eksport.

## Qilinmaydiganlar (va nega)
- **YouTube/Spotify'dan yuklab olish**: DMCA xavfi, repo o'chirilishi mumkin
- **Server yoki pullik API**: xarajat bo'ladi va "maxfiylik" ustunligi yo'qoladi
- **Akkaunt yoki ro'yxatdan o'tish**: kerak emas, faqat to'siq bo'ladi
- **To'liq DAW (multitrack muharrir)**: juda katta ish, mavjud vositalar bilan raqobat qilib bo'lmaydi
- **Mobil ilova**: avval veb ishlasin, keyin Telegram Mini App orqali mobilga chiqiladi

## Ochiq savollar
- Loyiha nomi (GitHub'da band emasligini tekshirish kerak)
- Interfeys tillari: faqat inglizcha yoki uz/ru/en
- Qaysi Demucs varianti tanlanadi: sifatliroq va og'irroq yoki tezroq va yengilroq (prototipdan keyin)
