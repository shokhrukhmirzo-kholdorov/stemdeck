import { test, expect } from '@playwright/test'

test.use({ serviceWorkers: 'allow' })

test('manifest is valid and linked', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const res = await request.get(href!)
  expect(res.ok()).toBe(true)
  const m = await res.json()
  expect(m.name).toBe('StemDeck')
  expect(m.display).toBe('standalone')
  const sizes = m.icons.map((i: { sizes: string }) => i.sizes)
  expect(sizes).toContain('192x192')
  expect(sizes).toContain('512x512')
  for (const icon of m.icons) {
    expect((await request.get(icon.src)).ok()).toBe(true)
  }
})

test('service worker activates and the app reloads offline', async ({ page, context }) => {
  await page.goto('/#/studio')
  // String form: the e2e tsconfig has no DOM lib.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  // The first load happened before the SW took control; reload so it caches the page.
  await page.reload()
  await expect(page.locator('h1')).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('h1')).toBeVisible()
  await page.goto('/#/practice')
  await expect(page.locator('h1')).toBeVisible()
  await context.setOffline(false)
})
