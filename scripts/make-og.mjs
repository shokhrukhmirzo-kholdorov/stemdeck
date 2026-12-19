// Renders public/og.png (1280x640), the social preview card: title, tagline and six stem lanes
// drawn like the Studio rows. No audio and no model needed: node scripts/make-og.mjs
import { statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const OUT = resolve('public/og.png')
const W = 1280
const H = 640

// Same colors as STEM_COLORS in src/components/studio/StemRow.tsx.
const STEMS = [
  ['Drums', '#f59e0b'],
  ['Bass', '#ef4444'],
  ['Vocals', '#8b5cf6'],
  ['Guitar', '#10b981'],
  ['Piano', '#0ea5e9'],
  ['Other', '#64748b'],
]

let seed = 11
const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296

// A deterministic waveform per stem: drums are spiky, bass steady, vocals come in phrases.
function bars(kind, n) {
  const out = []
  for (let i = 0; i < n; i++) {
    const r = rnd()
    let v
    if (kind === 0) v = i % 4 === 0 ? 0.85 + r * 0.15 : i % 2 === 0 ? 0.45 + r * 0.2 : 0.15 + r * 0.15
    else if (kind === 1) v = 0.45 + 0.15 * Math.sin(i / 3) + r * 0.1
    else if (kind === 2) v = (i % 32) < 22 ? 0.3 + 0.5 * Math.abs(Math.sin(i / 5)) + r * 0.15 : 0.04
    else if (kind === 3) v = 0.3 + 0.35 * Math.abs(Math.sin(i / 7)) + r * 0.2
    else if (kind === 4) v = (i % 16) < 12 ? 0.2 + 0.4 * Math.abs(Math.cos(i / 4)) + r * 0.1 : 0.06
    else v = 0.15 + r * 0.25
    out.push(Math.min(1, v))
  }
  return out
}

const LANE_W = 560
const LANE_H = 64
const BAR = 5
const GAP = 3
const N = Math.floor((LANE_W - 96 - 16) / (BAR + GAP))

const lanes = STEMS.map(([name, color], k) => {
  const wave = bars(k, N)
    .map((v, i) => {
      const h = Math.max(2, v * (LANE_H - 18))
      return `<rect x="${96 + i * (BAR + GAP)}" y="${(LANE_H - h) / 2}" width="${BAR}" height="${h}" rx="2" fill="${color}"/>`
    })
    .join('')
  return `<svg width="${LANE_W}" height="${LANE_H}" viewBox="0 0 ${LANE_W} ${LANE_H}">
    <rect width="${LANE_W}" height="${LANE_H}" rx="12" fill="#0f172a" stroke="#1e293b"/>
    <circle cx="22" cy="${LANE_H / 2}" r="6" fill="${color}"/>
    <text x="36" y="${LANE_H / 2 + 6}" font-size="17" font-weight="600" fill="#e2e8f0">${name}</text>
    ${wave}
  </svg>`
}).join('')

const html = `<!doctype html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; background: #020617; font-family: Inter, 'Segoe UI', system-ui, sans-serif; color: #f8fafc;
    display: flex; align-items: center; padding: 0 64px; gap: 56px; overflow: hidden;
    background-image: radial-gradient(circle at 18% 20%, rgba(109,40,217,.35), transparent 55%); }
  .left { flex: 1; }
  .brand { display: flex; align-items: center; gap: 18px; margin-bottom: 28px; }
  .brand span { font-size: 64px; font-weight: 800; letter-spacing: -1.5px; }
  h1 { font-size: 40px; line-height: 1.15; font-weight: 700; letter-spacing: -.5px; margin-bottom: 26px; }
  h1 em { font-style: normal; color: #a78bfa; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 30px; }
  .chip { font-size: 19px; font-weight: 600; padding: 8px 16px; border-radius: 999px; background: #1e1b4b; color: #ddd6fe; border: 1px solid #4c1d95; }
  .url { font-size: 20px; color: #94a3b8; }
  .lanes { display: flex; flex-direction: column; gap: 12px; }
</style></head><body>
  <div class="left">
    <div class="brand">
      <svg width="72" height="72" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#6d28d9"/><g fill="#fff"><rect x="6" y="12" width="3" height="8" rx="1.5"/><rect x="11" y="7" width="3" height="18" rx="1.5"/><rect x="16" y="10" width="3" height="12" rx="1.5"/><rect x="21" y="5" width="3" height="22" rx="1.5"/></g></svg>
      <span>StemDeck</span>
    </div>
    <h1>Split any song into <em>6 stems</em> right in your browser. Then practice and mash up.</h1>
    <div class="chips"><span class="chip">WebGPU</span><span class="chip">No server</span><span class="chip">No upload</span><span class="chip">Open source</span></div>
    <div class="url">shokhrukhmirzo-kholdorov.github.io/stemdeck</div>
  </div>
  <div class="lanes">${lanes}</div>
</body></html>`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: W, height: H } })
await page.setContent(html)
writeFileSync(OUT, await page.screenshot({ type: 'png' }))
await browser.close()
const kb = statSync(OUT).size / 1024
console.log(`og.png ${W}x${H}, ${kb.toFixed(0)} KB`)
if (kb > 1024) throw new Error('og.png is over 1 MB')
