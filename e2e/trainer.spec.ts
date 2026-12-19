import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import ts from 'typescript'

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } })

const ENGINE = resolve(import.meta.dirname, '../src/engine')

async function serveEngine(page: Page) {
  await page.route('**/__engine/*', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()!
    const source = readFileSync(resolve(ENGINE, `${name}.ts`), 'utf8')
    const js = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: true },
    }).outputText
    return route.fulfill({ contentType: 'text/javascript', body: js })
  })
}

test('speed trainer raises the tempo as the loop repeats', async ({ page }) => {
  await serveEngine(page)
  await page.goto('./#/studio')

  // Eight seconds of quiet sine stems, saved through the engine: no model needed.
  await page.evaluate(`(async () => {
    const { library } = await import('/__engine/library')
    const { STEMS } = await import('/__engine/constants')
    const frames = 44100 * 8
    const stems = {}
    STEMS.forEach((s, k) => {
      const l = new Float32Array(frames)
      for (let i = 0; i < frames; i++) l[i] = Math.sin((i + k) * 0.05) * 0.1
      stems[s] = [l, l.slice()]
    })
    await library.save('trainer-song.wav', stems, 44100)
  })()`)
  await page.reload()
  await page.getByTestId('library-song').getByRole('button', { name: 'Open' }).click()
  await expect(page.getByTestId('stem-row')).toHaveCount(6)

  await page.goto('./#/practice')
  await expect(page.getByTestId('practice-ready')).toBeVisible({ timeout: 30_000 })

  // Without a loop the trainer cannot start.
  const toggle = page.getByTestId('trainer-toggle')
  await expect(toggle).toBeDisabled()

  // A loop of about one second.
  await page.getByTestId('loop-bar').scrollIntoViewIfNeeded()
  const bar = (await page.getByTestId('loop-bar').boundingBox())!
  await page.mouse.move(bar.x + bar.width * 0.3, bar.y + bar.height / 2)
  await page.mouse.down()
  await page.mouse.move(bar.x + bar.width * 0.45, bar.y + bar.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('loop-range')).toBeVisible()

  await page.getByTestId('trainer-start').fill('80')
  await page.getByTestId('trainer-step').fill('10')
  await page.getByTestId('trainer-max').fill('120')
  await page.getByTestId('trainer-everyN').fill('1')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('tempo')).toHaveValue('0.8')

  await page.getByRole('button', { name: 'Play' }).first().click()
  await expect(page.getByTestId('trainer-laps')).not.toHaveText(/: 0$/, { timeout: 10_000 })
  await expect
    .poll(async () => Number(await page.getByTestId('tempo').inputValue()), { timeout: 10_000 })
    .toBeGreaterThan(0.8)
})
