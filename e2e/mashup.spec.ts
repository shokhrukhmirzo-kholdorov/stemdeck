import { expect, test } from '@playwright/test'

test('mashup page opens in every language without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('./#/mashup')
  for (const lang of ['uz', 'ru', 'en'] as const) {
    await page.selectOption('#lang', lang)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.getByTestId('slot-a')).toBeVisible()
    await expect(page.getByTestId('slot-b')).toBeVisible()
  }
  await expect(page.getByTestId('file-input')).toHaveCount(2)
  await expect(page.getByTestId('mashup-controls')).toHaveCount(0)
  expect(errors).toEqual([])
})
