import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { encodeWav } from '../src/engine/wav'
import { MODEL_URL } from '../src/engine/constants'

// Full separation needs the 285 MB model locally (gitignored); skipped elsewhere, e.g. CI.
const MODEL = resolve('spike/public/models/htdemucs_6s.onnx')


test('a dropped file is split into six playable stems', async ({ page }) => {
  test.skip(!existsSync(MODEL), 'local model file not found')
  test.setTimeout(400_000)

  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // CDP cannot carry a 285 MB body, so a local server streams it and the request is redirected there.
  const server = createServer((_req, res) => {
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Length': statSync(MODEL).size,
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    })
    createReadStream(MODEL).pipe(res)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}/model.onnx`
  await page.route(MODEL_URL, (route) =>
    route.fulfill({ status: 302, headers: { Location: local, 'Access-Control-Allow-Origin': '*' } }),
  )

  const rate = 44100
  const n = rate * 5
  const l = new Float32Array(n)
  const r = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    l[i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / rate)
    r[i] = 0.3 * Math.sin((2 * Math.PI * 330 * i) / rate)
  }
  const wav = Buffer.from(encodeWav([l, r], rate))

  await page.goto('./#/studio')
  await page.getByTestId('file-input').setInputFiles({ name: 'tone.wav', mimeType: 'audio/wav', buffer: wav })

  await expect(page.getByTestId('stem-row')).toHaveCount(6, { timeout: 170_000 })
  await expect(page.getByText('tone.wav')).toBeVisible()

  // Practice mode reuses the separated stems through the time-stretch worklet.
  await page.goto('./#/practice')
  await expect(page.getByTestId('practice-ready')).toBeVisible({ timeout: 30_000 })
  // Metronome is off by default; it is only usable when the song has a beat grid.
  await expect(page.getByTestId('metronome-toggle')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('countin-toggle')).toBeVisible()
  await page.getByTestId('tempo').fill('0.75')
  await expect(page.getByText('75%')).toBeVisible()
  await page.getByTestId('pitch').fill('-2')
  await page.getByRole('button', { name: /play/i }).first().click()
  await page.waitForTimeout(500)

  // Section labels need a beat grid; a plain tone may have none, so the strip is optional here.
  const labels = page.getByTestId('section-labels').getByRole('button')
  if ((await labels.count()) > 0) {
    await labels.first().click()
    await expect(labels.first()).toHaveAttribute('aria-pressed', 'true')
  }

  // Recipes: a built-in one applies in one click; a saved one lands in localStorage.
  await page.getByTestId('recipe-karaoke').click()
  await expect(page.getByTestId('recipe-karaoke')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('recipe-name').fill('No vocals')
  await page.getByTestId('recipe-save').click()
  const mine = page.getByTestId('recipes-mine').getByRole('button', { name: 'No vocals', exact: true })
  await expect(mine).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('recipe-acapella').click()
  await expect(page.getByTestId('recipe-karaoke')).toHaveAttribute('aria-pressed', 'false')
  await expect(mine).toHaveAttribute('aria-pressed', 'false')
  const stored = await page.evaluate(() => localStorage.getItem('stemdeck.recipes'))
  expect(JSON.parse(stored ?? '[]')).toEqual([expect.objectContaining({ name: 'No vocals' })])
  await mine.click()

  await page.getByTestId('loop-bar').scrollIntoViewIfNeeded()
  const bar = (await page.getByTestId('loop-bar').boundingBox())!
  await page.mouse.move(bar.x + bar.width * 0.3, bar.y + bar.height / 2)
  await page.mouse.down()
  await page.mouse.move(bar.x + bar.width * 0.7, bar.y + bar.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('loop-range')).toHaveText(/0:01\s*–\s*0:03/)

  // Export renders the loop through the same stretch + pitch chain offline.
  const practiceDownload = page.waitForEvent('download')
  await page.getByTestId('practice-export').click()
  const practiceFile = await practiceDownload
  expect(practiceFile.suggestedFilename()).toBe('tone-custom.wav')
  const seconds = (statSync(await practiceFile.path()).size - 44) / 4 / 44100
  expect(seconds).toBeGreaterThan(1)
  expect(seconds).toBeLessThan(4)

  // Mashup: song A comes from the Studio, song B is separated in place.
  await page.goto('./#/mashup')
  await page.getByTestId('slot-a').getByRole('button', { name: 'Use the song from the Studio' }).click()
  await expect(page.getByTestId('slot-a')).toContainText('tone.wav')
  await page.getByTestId('slot-b').getByTestId('file-input').setInputFiles({ name: 'tone-b.wav', mimeType: 'audio/wav', buffer: wav })
  await expect(page.getByTestId('slot-b')).toContainText('tone-b.wav', { timeout: 120_000 })
  await expect(page.getByTestId('mashup-controls')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('timeline')).toBeVisible()
  await expect(page.getByTestId('timeline-a')).toBeVisible()
  await page.getByTestId('mashup-controls').getByRole('button', { name: /play/i }).first().click()
  await page.waitForTimeout(500)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download mashup (WAV)' }).click()
  expect((await download).suggestedFilename()).toBe('mashup-tone-tone-b.wav')
  expect(errors).toEqual([])
  server.close()
})
