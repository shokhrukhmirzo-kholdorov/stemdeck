// Sintetik test audio: baraban + bas + akkord + "vokal" ohang. Faqat tezlikni o'lchash uchun.
// Chiqish: public/audio/test-<sek>s.f32 — planar stereo Float32 (L kanal, keyin R), 44100 Hz.
import { writeFileSync, mkdirSync } from 'node:fs';

const SR = 44100;
const BPM = 120;
const beat = 60 / BPM;

function gen(seconds) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  const bassNotes = [41.2, 41.2, 55, 49];
  const chords = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 293.7]];
  const melody = [440, 493.9, 523.3, 587.3, 523.3, 493.9, 440, 392];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const b = t / beat;
    const bi = Math.floor(b);
    const bp = (b - bi) * beat; // beat ichidagi vaqt (s)
    const bar = Math.floor(bi / 4);
    // baraban: kick 1,3; snare 2,4; hi-hat har 1/2
    let drums = 0;
    if (bi % 2 === 0) drums += Math.sin(2 * Math.PI * (60 - 40 * bp) * bp) * Math.exp(-bp * 18) * 0.9;
    else drums += rnd() * Math.exp(-bp * 25) * 0.5;
    const hp = ((b * 2) % 1) * (beat / 2);
    drums += rnd() * Math.exp(-hp * 120) * 0.15;
    // bas
    const bf = bassNotes[bar % 4];
    const bass = Math.sin(2 * Math.PI * bf * t) * 0.35 + Math.sin(4 * Math.PI * bf * t) * 0.1;
    // akkord (pad)
    let pad = 0;
    for (const f of chords[bar % 4]) pad += ((((f * t) % 1) * 2 - 1)) * 0.05;
    // "vokal": vibratoli ohang
    const mf = melody[Math.floor(b / 2) % melody.length] * (1 + 0.01 * Math.sin(2 * Math.PI * 5.5 * t));
    const ph = 2 * Math.PI * mf * t;
    const voc = (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph)) * 0.15;
    L[i] = drums * 0.8 + bass + pad * 1.1 + voc * 0.9;
    R[i] = drums * 0.8 + bass + pad * 0.9 + voc * 1.1;
  }
  return { L, R };
}

mkdirSync('public/audio', { recursive: true });
for (const s of [30, 240]) {
  const { L, R } = gen(s);
  const buf = Buffer.alloc((L.length + R.length) * 4);
  Buffer.from(L.buffer).copy(buf, 0);
  Buffer.from(R.buffer).copy(buf, L.length * 4);
  writeFileSync(`public/audio/test-${s}s.f32`, buf);
  console.log(`test-${s}s.f32`, buf.length, 'bayt');
}
