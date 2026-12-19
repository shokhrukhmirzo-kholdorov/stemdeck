import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect } from '@playwright/test'
import ts from 'typescript'

// Serves src/engine modules to the page, transpiled on the fly, so the real
// library.ts runs against the browser's real OPFS.
const ENGINE = resolve(import.meta.dirname, '../src/engine')

test('library saves a song to OPFS and reads it back', async ({ page }) => {
  await page.route('**/__engine/*', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()!
    const source = readFileSync(resolve(ENGINE, `${name}.ts`), 'utf8')
    const js = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: true },
    }).outputText
    return route.fulfill({ contentType: 'text/javascript', body: js })
  })
  await page.goto('/')

  const result = await page.evaluate(`(async () => {
    const { library, opfsSupported } = await import('/__engine/library')
    const { STEMS } = await import('/__engine/constants')
    if (!opfsSupported()) return { supported: false }
    const frames = 4410
    const stems = {}
    STEMS.forEach((s, k) => {
      const l = new Float32Array(frames), r = new Float32Array(frames)
      for (let i = 0; i < frames; i++) { l[i] = Math.sin((i + k) * 0.05) * 0.9; r[i] = -l[i] }
      stems[s] = [l, r]
    })
    const meta = await library.save('e2e.wav', stems, 44100)
    const listed = (await library.list()).map((m) => m.id)
    const song = await library.load(meta.id)
    let worst = 0
    for (const s of STEMS) for (const c of [0, 1])
      for (let i = 0; i < frames; i++) worst = Math.max(worst, Math.abs(song.stems[s][c][i] - stems[s][c][i]))
    const usage = await library.usage()
    await library.remove(meta.id)
    const after = (await library.list()).map((m) => m.id)
    return { supported: true, id: meta.id, bytes: meta.bytes, listed, worst, usage, after }
  })()`) as {
    supported: boolean; id: string; bytes: number; listed: string[]; worst: number
    usage: { bytes: number; quota: number | null }; after: string[]
  }

  expect(result.supported).toBe(true)
  expect(result.listed).toContain(result.id)
  expect(result.bytes).toBe(6 * 4410 * 4)
  expect(result.worst).toBeLessThanOrEqual(1 / 32768)
  expect(result.usage.bytes).toBeGreaterThanOrEqual(result.bytes)
  expect(result.usage.quota).toBeGreaterThan(0)
  expect(result.after).not.toContain(result.id)
})
