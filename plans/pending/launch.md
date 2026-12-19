# Tanitish (launch) rejasi
Maqsad: StemDeck'ni GitHub'da ko'rinadigan qilish va birinchi tashrif buyuruvchilarni olib kelish. Hozirgi holat (2026-12-19): 1 star, 0 fork, 0 ko'rish, referrer yo'q, topics bo'sh, Discussions o'chiq.

## Fazalar

### Phase 25: Repo sayqali
Verified when: API repo metadata'da topics va Discussions ko'rinadi, README badge'lari va shablonlar main'da, AI izlari grepi toza.
Files to touch: `.github/ISSUE_TEMPLATE/bug.yml`, `.github/ISSUE_TEMPLATE/feature.yml`, `.github/ISSUE_TEMPLATE/config.yml`, `CONTRIBUTING.md`, `README.md`, `README.uz.md`, `README.ru.md`

#### Step 25.1: Topics va Discussions (Size: XS)
- Acceptance criteria: 10 ga yaqin topic (stem-separation, demucs, htdemucs, webgpu, onnxruntime-web, music-practice, audio, pwa, react, vite); Discussions yoqilgan.
- Verification command: `node repo.mjs` (scratchpad) topics va has_discussions ni chiqaradi.
- Files likely touched: yo'q (faqat GitHub API).
- Test seams: GitHub REST API javobi.
- Blocked by: none

#### Step 25.2: Issue shablonlari va CONTRIBUTING (Size: S)
- Acceptance criteria: bug va feature formalari (brauzer, GPU, qadamlar); CONTRIBUTING'da dev buyruqlari, "audio fayl yuklamang" qoidasi va GPL taqiqi.
- Verification command: `npm run build` (o'zgarish yo'q, lekin CI uchun) va AI izlari grepi.
- Files likely touched: `.github/ISSUE_TEMPLATE/*`, `CONTRIBUTING.md`
- Test seams: GitHub "New issue" sahifasi push'dan keyin.
- Blocked by: none

#### Step 25.3: README badge'lari (Size: XS)
- Acceptance criteria: uch README boshida license, latest release, live demo, CI badge'lari (shields.io, statik URL, kuzatuv yo'q).
- Verification command: AI izlari grepi; GitHub'da README ko'rinishi.
- Files likely touched: `README.md`, `README.uz.md`, `README.ru.md`
- Test seams: GitHub README renderi.
- Blocked by: none

### Phase 26: Ijtimoiy preview (OG)
Verified when: jonli saytda `og:title`, `og:description`, `og:image`, `twitter:card` bor; og rasm 1280x640 va 1 MB dan kichik.
Files to touch: `index.html`, `public/og.png`, `scripts/make-og.mjs`

#### Step 26.1: OG rasm generatori (Size: S)
- Acceptance criteria: `scripts/make-og.mjs` Playwright bilan Studio/Practice skrinshotidan va sarlavhadan 1280x640 PNG yasaydi; uchinchi tomon audio yo'q.
- Verification command: `node scripts/make-og.mjs` va fayl o'lchami tekshiruvi.
- Files likely touched: `scripts/make-og.mjs`, `public/og.png`
- Test seams: hosil bo'lgan PNG'ni ko'z bilan tekshirish.
- Blocked by: none

#### Step 26.2: Meta teglar (Size: XS)
- Acceptance criteria: `index.html` da og: va twitter: teglar, og:image to'liq URL (Pages manzili bilan).
- Verification command: `npm run typecheck`, `npm run build`, `npm run test:e2e` (pwa/smoke buzilmaganini ko'rish).
- Files likely touched: `index.html`
- Test seams: build qilingan `dist/index.html`; push'dan keyin jonli HTML.
- Blocked by: 26.1

Foydalanuvchi ishi: GitHub Settings > Social preview'ga `public/og.png` ni yuklash (API bilan qilib bo'lmaydi).

### Phase 27: Yangi demo GIF
Verified when: `docs/demo.gif` Studio, Practice (loop, tempo, metronom, trenajor) va Mashup'ni ko'rsatadi, 3 MB dan kichik, README'da yangilangan.
Files to touch: `scripts/make-demo-gif.mjs`, `docs/demo.gif`, README'lar (izoh matni)

#### Step 27.1: Skriptni kengaytirish (Size: M)
- Acceptance criteria: mavjud sintetik kuy bilan Studio ajratish, Practice'da loop + tempo + trenajor, Mashup sahifasi; kadrlar soni GIF 3 MB dan oshmaydigan darajada.
- Verification command: `npm run build && node scripts/make-demo-gif.mjs`, fayl o'lchami.
- Files likely touched: `scripts/make-demo-gif.mjs`, `docs/demo.gif`
- Test seams: GIF'ni ko'z bilan ko'rish.
- Blocked by: none

#### Step 27.2: Release va push (Size: XS)
- Acceptance criteria: PROGRESS.md yozuvi, lokal commit, AI izlari grepi toza, main push, Actions yashil. Versiya o'zgarmaydi (faqat hujjat va meta).
- Verification command: `node runs.mjs`, `node live6.mjs` (og teglarini qidirish).
- Files likely touched: `PROGRESS.md`
- Test seams: jonli sayt va repo sahifasi.
- Blocked by: 25.2, 25.3, 26.2, 27.1

### Phase 28: E'lon matnlari
Verified when: har tanlangan kanal uchun tayyor matn bor, har biri AI izlari grepidan o'tgan, kanal qoidalari (self-promo) tekshirilgan.
Files to touch: repodan tashqarida (qarang: Decision log)

#### Step 28.1: Matnlar (Size: S)
- Acceptance criteria: Show HN (sarlavha + birinchi izoh), Reddit (har subreddit uchun alohida burchak), Telegram uz/ru posti, LinkedIn posti (shaxsiy hikoya ohangida, demo GIF postga yuklanadi, havola birinchi izohda); har birida jonli havola va repo havolasi.
- Verification command: matnlar papkasi bo'yicha AI izlari grepi.
- Files likely touched: `launch/*.md` (gitignore qilingan)
- Test seams: foydalanuvchi o'qib tasdiqlaydi.
- Blocked by: 27.2

#### Step 28.2: Joylash jadvali va awesome-list nomzodlari (Size: XS)
- Acceptance criteria: qaysi kun qaysi kanal (bir kunda hammasi emas); 3-5 awesome-list nomzodi va PR matni.
- Verification command: yo'q (hujjat).
- Files likely touched: `launch/schedule.md`
- Test seams: foydalanuvchi tasdig'i.
- Blocked by: 28.1

Foydalanuvchi ishi: postlarni o'z akkauntlaridan joylash, izohlarga javob berish.

### Phase 29: O'lchov (1 haftadan keyin)
Verified when: stars, ko'rishlar, referrerlar jadvali va keyingi qadam bo'yicha taklif yozilgan.
Files to touch: `PROGRESS.md`, rejani arxivlash

#### Step 29.1: Hisobot (Size: XS)
- Acceptance criteria: traffic/views, referrers, stars raqamlari; qaysi kanal ishlagani; v0.7 uchun issue/feedback'dan xulosa.
- Verification command: `node repo.mjs`
- Files likely touched: `PROGRESS.md`, `plans/archive/launch.md`
- Test seams: GitHub traffic API.
- Blocked by: 28.2 va foydalanuvchi postlarni joylagani (tasdiqlanadi)

## Decision log
| Decision | Chosen option | Why |
| --- | --- | --- |
| OG rasm mazmuni | Skrinshot o'rniga Studio ranglarida chizilgan 6 ta stem qatori | Kichik preview o'lchamida skrinshot o'qilmaydi; model va audio kerak bo'lmaydi |
| Joylashni kim qiladi | Foydalanuvchi o'z akkauntlaridan | Tashqi saytlarga post tashqi harakat; akkauntlar foydalanuvchiniki |
| Versiya | Yangi versiya yo'q, faqat push | Kod o'zgarmaydi, faqat hujjat va meta |
| Demo audio | Faqat sintetik kuy | Mualliflik huquqi cheklovi |
| Topics va Discussions | API orqali men qilaman | Gate javobi; faqat o'z repo metadatasi |
| Demo formati | Yangi GIF, MP4 yo'q | Gate javobi; README'da darhol o'ynaydi |
| Kanallar | Show HN, Reddit, Telegram uz/ru, LinkedIn | Gate javobi + foydalanuvchi LinkedIn'ni qo'shdi; dev.to va X hozircha yo'q |
| Matnlar joyi | Lokal `launch/`, .git/info/exclude bilan | Gate javobi; repoga tushmaydi, o'chib ketmaydi |

## Not yet specified
- Phase 28: har subreddit'ning self-promo qoidalari joylashdan oldin tekshiriladi (qoidalar o'zgarib turadi).
- Phase 29: natijaga qarab v0.7 yo'nalishi; hozir tuman.

## Always / Never
- Always: matnlar va fayllar AI izlari grepidan o'tadi; sintetik audio; foydalanuvchi joylaydi.
- Never: pullik reklama, bot/soxta star, bir kunda hamma joyga spam, uchinchi tomon audio, foydalanuvchi nomidan tashqi saytga post.

## Progress
| Phase | Status |
| --- | --- |
| 25 Repo sayqali | bajarildi |
| 26 Ijtimoiy preview | bajarildi |
| 27 Demo GIF + push | kutilmoqda |
| 28 E'lon matnlari | kutilmoqda |
| 29 O'lchov | kutilmoqda |
