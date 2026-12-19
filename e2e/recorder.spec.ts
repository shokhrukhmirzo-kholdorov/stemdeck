import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import ts from 'typescript'

// Serves src/audio modules to the page, transpiled on the fly, so the real
// recorder and latency code run against Chrome's fake microphone.
const AUDIO = resolve(import.meta.dirname, '../src/audio')

test.use({
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
  permissions: ['microphone'],
})

async function serveAudio(page: Page) {
  await page.route('**/__audio/*', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()!
    const source = readFileSync(resolve(AUDIO, `${name}.ts`), 'utf8')
    const js = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: true },
    }).outputText
    return route.fulfill({ contentType: 'text/javascript', body: js })
  })
}

test('records the microphone as PCM on the context clock', async ({ page }) => {
  await serveAudio(page)
  await page.goto('/')

  const r = await page.evaluate(`(async () => {
    const { startRecording } = await import('/__audio/recorder')
    const ctx = new AudioContext()
    await ctx.resume()
    const before = ctx.currentTime
    const rec = await startRecording(ctx)
    await new Promise((r) => setTimeout(r, 1500))
    const after = ctx.currentTime
    const take = await rec.stop()
    let peak = 0
    for (const s of take.samples) peak = Math.max(peak, Math.abs(s))
    await ctx.close()
    return { n: take.samples.length, sr: take.sampleRate, start: take.startTime, before, after, peak }
  })()`) as { n: number; sr: number; start: number; before: number; after: number; peak: number }

  const seconds = r.n / r.sr
  expect(r.start).toBeGreaterThanOrEqual(r.before)
  expect(r.start).toBeLessThan(r.after)
  // The take covers the time between its first sample and stop().
  expect(seconds).toBeGreaterThan(r.after - r.start - 0.15)
  expect(seconds).toBeLessThan(r.after - r.start + 0.25)
  // Chrome's fake device plays a beep, so the take is not silent.
  expect(r.peak).toBeGreaterThan(0.01)
})

test('calibration measures a known loopback delay', async ({ page }) => {
  await serveAudio(page)
  await page.goto('/')

  const runs = await page.evaluate(`(async () => {
    const { calibrate } = await import('/__audio/latency')
    const ctx = new AudioContext()
    await ctx.resume()
    const out = []
    for (let k = 0; k < 3; k++) {
      // Clicks -> 50 ms delay -> a stream the recorder reads, instead of speakers -> mic.
      const delay = ctx.createDelay(1)
      delay.delayTime.value = 0.05
      const dest = ctx.createMediaStreamDestination()
      delay.connect(dest)
      out.push(await calibrate(ctx, { stream: dest.stream, output: delay }))
      delay.disconnect()
    }
    await ctx.close()
    return out
  })()`) as ({ latency: number; spread: number; found: number } | null)[]

  for (const r of runs) {
    expect(r).not.toBeNull()
    expect(r!.found).toBe(4)
    // 50 ms plus whatever the MediaStream hop adds; the point is that it is stable.
    expect(r!.latency).toBeGreaterThan(0.045)
    expect(r!.latency).toBeLessThan(0.2)
  }
  const ls = runs.map((r) => r!.latency)
  console.log('loopback latency (ms):', ls.map((l) => (l * 1000).toFixed(1)).join(', '))
  expect(Math.max(...ls) - Math.min(...ls)).toBeLessThan(0.01)
})
