// Records docs/demo.gif: a synthetic tune is split in the Studio, slowed and looped in Practice
// (with the metronome and speed trainer), then mashed up in Mashup.
// Needs the local model (spike/public/models/htdemucs_6s.onnx) and a build: npm run build && node scripts/make-demo-gif.mjs
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import gifenc from 'gifenc'
import pngjs from 'pngjs'
import { preview } from 'vite'

const { GIFEncoder, applyPalette, quantize } = gifenc
const { PNG } = pngjs

const MODEL = resolve('spike/public/models/htdemucs_6s.onnx')
const MODEL_URL = 'https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx/resolve/main/htdemucs_6s.onnx'
const W = 960
const H = 620
if (!existsSync(MODEL)) throw new Error('local model not found: ' + MODEL)

// An original 12 s loop: drums, bass, chords and a lead line (no third-party audio).
function tune(seconds = 12, rate = 44100) {
  const n = seconds * rate
  const l = new Float32Array(n)
  const r = new Float32Array(n)
  const beat = 60 / 110
  let seed = 7
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1
  const bass = [55, 55, 43.65, 49]
  const chords = [[220, 261.6, 329.6], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]]
  const lead = [659.3, 587.3, 523.3, 587.3, 659.3, 659.3, 659.3, 0, 587.3, 587.3, 659.3, 783.99, 659.3, 587.3, 523.3, 0]
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const b = t / beat
    const bi = Math.floor(b)
    const bp = (b - bi) * beat
    const bar = Math.floor(bi / 4) % 4
    let d = bi % 2 === 0 ? Math.sin(2 * Math.PI * (55 - 35 * bp) * bp) * Math.exp(-bp * 14) : rnd() * Math.exp(-bp * 22) * 0.45
    const hp = ((b * 2) % 1) * (beat / 2)
    d += rnd() * Math.exp(-hp * 90) * 0.12
    const bf = bass[bar]
    const bs = (Math.sin(2 * Math.PI * bf * t) + 0.3 * Math.sin(4 * Math.PI * bf * t)) * 0.3 * Math.min(1, bp * 40)
    let pad = 0
    for (const f of chords[bar]) pad += Math.sin(2 * Math.PI * f * t + Math.sin(2 * Math.PI * 2 * f * t) * 0.6) * 0.05
    const lf = lead[Math.floor(b * 2) % lead.length]
    const lp = ((b * 2) % 1) * (beat / 2)
    const ld = lf ? (Math.sin(2 * Math.PI * lf * t) + 0.4 * Math.sin(4 * Math.PI * lf * t)) * 0.14 * Math.exp(-lp * 3) : 0
    l[i] = 0.8 * d + bs + pad * 1.2 + ld * 0.8
    r[i] = 0.8 * d + bs + pad * 0.8 + ld * 1.2
  }
  return wav([l, r], rate)
}

function wav(ch, rate) {
  const n = ch[0].length
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40)
  for (let i = 0, o = 44; i < n; i++) for (const c of ch) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), o), (o += 2)
  return buf
}

const modelServer = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': statSync(MODEL).size, 'Access-Control-Allow-Origin': '*' })
  createReadStream(MODEL).pipe(res)
})
await new Promise((done) => modelServer.listen(0, '127.0.0.1', done))
const local = `http://127.0.0.1:${modelServer.address().port}/model.onnx`

const site = await preview({ preview: { port: 4173, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', colorScheme: 'dark' })
await ctx.addInitScript(() => {
  localStorage.setItem('stemdeck.theme', 'dark')
  localStorage.setItem('stemdeck.lang', 'en')
})
const page = await ctx.newPage()
await page.route(MODEL_URL, (route) => route.fulfill({ status: 302, headers: { Location: local, 'Access-Control-Allow-Origin': '*' } }))

const frames = [] // { png, delay }
const shot = async (delay) => frames.push({ png: await page.screenshot(), delay })
const hold = async (ms) => shot(ms)

await page.goto('http://localhost:4173/#/studio')
await page.getByRole('heading', { level: 1 }).waitFor()
await hold(1800)

await page.getByTestId('file-input').setInputFiles({ name: 'demo-tune.wav', mimeType: 'audio/wav', buffer: tune() })
// Progress frames are sampled every 600 ms and played back at 180 ms (sped up).
const rows = page.getByTestId('stem-row')
for (let i = 0; i < 400 && (await rows.count()) < 6; i++) {
  await shot(180)
  await page.waitForTimeout(600)
}
await rows.nth(5).waitFor()
await page.waitForTimeout(400)
await hold(1500)
await page.mouse.wheel(0, 400)
await page.waitForTimeout(300)
await hold(1200)
await rows.nth(3).getByRole('button', { name: 'S', exact: true }).click()
await hold(1200)

await page.goto('http://localhost:4173/#/practice')
await page.getByTestId('practice-ready').waitFor({ timeout: 30_000 })
await page.waitForTimeout(300)
await hold(1200)
for (const v of ['0.9', '0.8', '0.75']) {
  await page.getByTestId('tempo').fill(v)
  await shot(350)
}
for (const v of ['-1', '-2']) {
  await page.getByTestId('pitch').fill(v)
  await shot(350)
}
await page.getByRole('button', { name: /play/i }).first().click()
await page.getByTestId('loop-bar').scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
const bar = await page.getByTestId('loop-bar').boundingBox()
const y = bar.y + bar.height / 2
await page.mouse.move(bar.x + bar.width * 0.3, y)
await page.mouse.down()
for (let k = 1; k <= 5; k++) {
  await page.mouse.move(bar.x + bar.width * (0.3 + 0.08 * k), y)
  await shot(160)
}
await page.mouse.up()
await page.getByTestId('loop-range').waitFor()
for (let k = 0; k < 8; k++) {
  await page.waitForTimeout(250)
  await shot(250)
}
await hold(1200)

// Metronome and speed trainer (the trainer needs the loop set above).
const metronome = page.getByTestId('metronome-toggle')
await metronome.scrollIntoViewIfNeeded()
if (await metronome.isEnabled()) {
  await metronome.click()
  await shot(700)
}
await page.getByTestId('trainer').scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
await shot(600)
for (const [key, v] of [['start', '70'], ['step', '10'], ['max', '100'], ['everyN', '1']]) {
  await page.getByTestId(`trainer-${key}`).fill(v)
  await shot(300)
}
await page.getByTestId('trainer-toggle').click()
for (let k = 0; k < 10; k++) {
  await page.waitForTimeout(400)
  await shot(300)
}
await hold(1200)
await page.getByRole('button', { name: /pause/i }).first().click().catch(() => {})

// Mashup: deck A from the Studio, deck B from the library.
await page.goto('http://localhost:4173/#/mashup')
await page.getByTestId('slot-a').waitFor()
await page.waitForTimeout(300)
await hold(1200)
await page.getByTestId('slot-a').getByRole('button', { name: /studio/i }).click()
await shot(500)
const lib = page.getByTestId('library-b')
await lib.selectOption({ index: 1 })
await page.getByTestId('mashup-controls').waitFor({ timeout: 30_000 })
await page.getByTestId('timeline').waitFor({ timeout: 30_000 })
await page.waitForTimeout(500)
await hold(1500)
await page.getByTestId('timeline').scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
await hold(1200)
await page.getByTestId('mashup-controls').getByRole('button', { name: /play/i }).first().click()
for (let k = 0; k < 6; k++) {
  await page.waitForTimeout(350)
  await shot(300)
}
await hold(2000)

await browser.close()
await new Promise((done) => site.httpServer.close(done))
modelServer.close()

if (process.env.FRAMES_DIR) frames.forEach((f, i) => writeFileSync(`${process.env.FRAMES_DIR}/f${String(i).padStart(3, '0')}.png`, f.png))

// One shared palette keeps the GIF small and free of per-frame colour flicker.
const decoded = frames.map((f) => ({ ...PNG.sync.read(f.png), delay: f.delay }))
const sample = Buffer.concat(decoded.filter((_, i) => i % Math.ceil(decoded.length / 12) === 0).map((d) => d.data))
const palette = quantize(new Uint8Array(sample.buffer, sample.byteOffset, sample.length), 256)
const gif = GIFEncoder()
for (const d of decoded) {
  const index = applyPalette(new Uint8Array(d.data.buffer, d.data.byteOffset, d.data.length), palette)
  gif.writeFrame(index, d.width, d.height, { palette, delay: d.delay })
}
gif.finish()
writeFileSync('docs/demo.gif', gif.bytes())
console.log(`docs/demo.gif: ${frames.length} frames, ${(gif.bytes().length / 1e6).toFixed(2)} MB`)
