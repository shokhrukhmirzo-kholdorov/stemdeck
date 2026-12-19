# StemDeck

[English](README.md) · **O'zbekcha** · [Русский](README.ru.md)

[![Live demo](https://img.shields.io/badge/demo-live-6d28d9)](https://shokhrukhmirzo-kholdorov.github.io/stemdeck/) [![Release](https://img.shields.io/github/v/release/shokhrukhmirzo-kholdorov/stemdeck)](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/releases/latest) [![CI](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/actions/workflows/deploy.yml/badge.svg)](https://github.com/shokhrukhmirzo-kholdorov/stemdeck/actions/workflows/deploy.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**Istalgan qo'shiqni brauzerning o'zida stemlarga ajrating va ular bilan mashq qiling.**
Server yo'q, fayl hech qayerga yuklanmaydi, akkaunt kerak emas. Bepul va ochiq manbali (MIT).

**Sinab ko'ring:** https://shokhrukhmirzo-kholdorov.github.io/stemdeck/

![StemDeck namoyishi: qo'shiq 6 ta stemga ajratiladi, keyin Practice'da sekinlashtiriladi, toni o'zgartiriladi, tezlik trenajori bilan takrorlanadi, so'ng ikkinchi qo'shiq bilan mashup qilinadi](docs/demo.gif)

<sub>Namoyishda shu maqsadda yaratilgan qisqa sintetik kuy ishlatilgan, mualliflik huquqi bor qo'shiq emas.</sub>

## Imkoniyatlar

- **Studio**: o'zingizga tegishli audio faylni tashlang va ochiq [HTDemucs](https://github.com/facebookresearch/demucs) modeli yordamida 6 ta stem oling: drums, bass, vocals, guitar, piano, other. Ularni o'chirish, yakka eshitish va aralashtirish mumkin; har bir stemni WAV, umumiy miksni yoki hammasini ZIP qilib yuklab olasiz.
- **Kutubxona**: ajratilgan har bir qo‘shiq brauzeringizda saqlanadi (Origin Private File System), keyin uni Studio, Practice yoki Mashup’da qayta ajratmasdan ochasiz. Keraksizlarini o‘chirishingiz mumkin. Hech narsa hech qayerga yuklanmaydi.
- **Practice**: qo‘shiqni tonini o‘zgartirmasdan 50% gacha sekinlashtiring yoki 150% gacha tezlashtiring, tonini 0.1 yarim ton qadam bilan ±6 gacha suring, istalgan bo‘lakni takrorlang (polosada sichqoncha bilan tortib yoki `[` va `]` tugmalari bilan). Bir bosishda presetlar: Slowed + reverb, Nightcore, Sped up; reverb slayderi; natijani (yoki faqat loopni) WAV qilib yuklab olish. StemDeck qo‘shiqning taxminiy bo‘laklarini (intro, kuplet, naqarot...) belgilaydi: bittasini bossangiz, o‘sha bo‘lak takrorlanadi. Mix retseptlari stemlarni bir bosishda almashtiradi (Karaoke, Akapella, Barabansiz, Bassiz, Faqat ritm), o‘z mixingizni esa nom berib saqlab qo‘yishingiz mumkin. Metronom aniqlangan zarb bilan birga chertadi (tempoga moslashadi), sanab kirish yoqilsa, ijrodan oldin 4 ta chertki chaladi. Qo‘shiq ustidan mikrofon orqali o‘zingizni yozib oling: yozuv sanab kirishdan keyin loop boshidan boshlanadi, bir martalik kechikish kalibrlashi uni moslaydi (qo‘lda ±ms surish ham bor), ovozini sozlab, WAV eksportga qo‘shishingiz mumkin. Yozuv faqat xotirada turadi va hech qayerga yuborilmaydi; quloqchin tavsiya etiladi. Tezlik trenajori loop tempini bosqichma-bosqich oshiradi: sekin boshlang, har N ta o‘tishda tempo maqsadingizga yetguncha tezlashadi.
- **Mashup**: bir qo‘shiqning vokalini boshqasining musiqasi ustiga qo‘ying. StemDeck ikkalasining tempi, tonalligi va takt to‘rini aniqlaydi, A qo‘shiqni B ga moslab cho‘zadi va transpozitsiya qiladi, kuchli zarblarini bir joyga tushiradi. A ni taktga yopishadigan vaqt chizig‘ida suring, B dan bo‘lak tanlang (boshlanish takti, 4/8/16/32 takt yoki butun qo‘shiq, yoki aniqlangan bo‘laklardan biri) va mashupni yoki faqat shu bo‘lakni WAV qilib yuklab oling.
- **Internetsiz ishlaydi**: ilova sifatida o'rnatiladi (PWA). Birinchi tashrifdan keyin ilova ham, model ham qurilmangizda qoladi.
- **Uch til**: ingliz, o'zbek, rus.

## Qanday ishlaydi va nega bepul

```mermaid
flowchart LR
    A["Sizning audio faylingiz"] --> B["Sizning brauzeringiz"]
    M["Hugging Face<br/>model, 285 MB<br/>bir marta yuklanadi"] --> B
    G["GitHub Pages<br/>statik ilova"] --> B
    B --> C["WebGPU orqali GPU<br/>(zaxira: CPU)"]
    C --> D["6 ta stem,<br/>qurilmangizda"]
```

1. Ilovani GitHub Pages statik fayllar sifatida beradi. Hosting bepul, backend yo'q.
2. Birinchi marta qo'shiq ajratganingizda brauzer modelni Hugging Face'dan bir marta yuklab oladi va keshda saqlaydi.
3. Hisobni WebGPU orqali sizning GPU'ingiz bajaradi: RTX 3090 da 4 daqiqalik qo'shiq taxminan 17 soniyada ajraladi. WebGPU bo'lmasa, CPU'da (WebAssembly, 8 tagacha oqimda) ishlaydi, bu baribir bir necha barobar sekinroq.
4. Audio faylingiz qurilmangizdan chiqmaydi. Server yoki API uchun hech kim pul to'lamaydi, shuning uchun loyiha bepul qoladi.

Faqat o'zingiz huquqiga ega bo'lgan audiodan foydalaning.

## Brauzerlar

| Brauzer | Ajratish |
| --- | --- |
| Chrome / Edge 113+ (kompyuter) | Tez (WebGPU) |
| Boshqa brauzerlar | Ishlaydi, sekinroq (WebAssembly) |

## Lokal ishga tushirish

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit testlar
npm run build
npm run test:e2e   # Playwright smoke testlar
```

Windows: `dev.bat` faylini ikki marta bosing.

## Texnologiyalar

Vite, React 19, TypeScript, Tailwind CSS, [onnxruntime-web](https://github.com/microsoft/onnxruntime) (WebGPU), tempo va tonni o'zgartirish uchun [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch), i18next.

## Litsenziya

MIT. Ajratish modeli: [kramp/htdemucs-6s-webgpu-onnx](https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx) (MIT), Meta'ning HTDemucs modelining ONNX eksporti.
