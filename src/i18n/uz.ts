import type { Dict } from './en'

export const uz: Dict = {
  app: {
    tagline: 'Ajrating, mashq qiling, aralashtiring. Hammasi brauzerda.',
  },
  nav: { studio: 'Studiya', practice: 'Mashq', about: 'Loyiha haqida' },
  header: {
    theme: 'Qorong‘i rejimni almashtirish',
    language: 'Til',
    github: 'GitHub’dagi manba kodi',
  },
  studio: {
    title: 'Qo‘shiqni stemlarga ajratish',
    lead: 'O‘zingizga tegishli audio faylni tashlang. U qurilmangizda qayta ishlanadi va hech qayerga yuklanmaydi.',
    drop: 'Audio faylni shu yerga tashlang yoki tanlash uchun bosing',
    formats: 'MP3, WAV, FLAC, OGG, M4A. 20 daqiqagacha.',
    firstRun: 'Birinchi ishga tushirishda 285 MB model bir marta yuklab olinadi. Keyin internetsiz ishlaydi.',
    cached: 'Model bu qurilmada tayyor.',
    phase: {
      decode: 'Fayl o‘qilmoqda',
      download: 'Model yuklab olinmoqda',
      init: 'Model ishga tushirilmoqda',
      separate: 'Stemlar ajratilmoqda',
    },
    cancel: 'Bekor qilish',
    cancelled: 'Bekor qilindi.',
    newFile: 'Boshqa fayl ochish',
    error: 'Xatolik yuz berdi: {{message}}',
    tooLong: 'Bu fayl 20 daqiqadan uzun. Avval uni qisqartiring.',
    backend: { webgpu: 'WebGPU', wasm: 'WASM (sekinroq)' },
    elapsed: 'O‘tgan vaqt: {{time}}',
    done: '{{time}} da tayyor',
    play: 'Ijro etish',
    pause: 'To‘xtatish',
    seek: 'Joylashuv',
    mute: 'Ovozsiz',
    solo: 'Yakka',
    volume: 'Ovoz balandligi',
    stems: { drums: 'Barabanlar', bass: 'Bas', other: 'Boshqa', vocals: 'Vokal', guitar: 'Gitara', piano: 'Pianino' },
    export: { mix: 'Miksni yuklab olish (WAV)', zip: 'Barcha stemlarni yuklab olish (ZIP)', stem: '{{stem}} ni yuklab olish (WAV)' },
  },
  practice: {
    title: 'Mashq',
    lead: 'Istalgan stemni balandligini o‘zgartirmasdan sekinlashtiring, takrorlang va tonini o‘zgartiring.',
    soon: 'Mashq vositalari Studiyadan keyin qo‘shiladi.',
  },
  about: {
    title: 'StemDeck haqida',
    p1: 'StemDeck musiqani ochiq HTDemucs modeli yordamida baraban, bas, vokal, gitara, pianino va boshqa qismlarga ajratadi. Hisob-kitob WebGPU orqali to‘liq brauzeringizda bajariladi.',
    p2: 'Server ham, hisob ham yo‘q. Fayllaringiz qurilmangizdan chiqmaydi.',
    p3: 'Faqat huquqi sizga tegishli audiodan foydalaning.',
  },
}
