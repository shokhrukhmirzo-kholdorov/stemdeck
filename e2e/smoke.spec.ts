import { expect, test } from '@playwright/test'

test('pages open in every language without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('./#/studio')
  await expect(page.locator('h1')).toHaveText('Split a song into stems')

  for (const [lang, heading] of [
    ['uz', 'Qo‘shiqni stemlarga ajratish'],
    ['ru', 'Разделить песню на стемы'],
    ['en', 'Split a song into stems'],
  ] as const) {
    await page.selectOption('#lang', lang)
    await expect(page.locator('h1')).toHaveText(heading)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
  }

  for (const p of ['practice', 'about', 'studio']) {
    await page.goto(`./#/${p}`)
    await expect(page.locator('h1')).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('theme toggles and persists', async ({ page }) => {
  await page.goto('./#/studio')
  const html = page.locator('html')
  const wasDark = await html.evaluate((el) => el.classList.contains('dark'))
  await page.getByTestId('theme-toggle').click()
  await expect(html).toHaveClass(wasDark ? /^(?!.*dark)/ : /dark/)
  await page.reload()
  expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(!wasDark)
})
