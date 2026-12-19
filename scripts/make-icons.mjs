// Renders the PWA icons (PNG) from the logo with the local Chrome.
// Usage: node scripts/make-icons.mjs
import { chromium } from '@playwright/test'

const bars = '<g fill="#fff"><rect x="6" y="12" width="3" height="8" rx="1.5"/><rect x="11" y="7" width="3" height="18" rx="1.5"/><rect x="16" y="10" width="3" height="12" rx="1.5"/><rect x="21" y="5" width="3" height="22" rx="1.5"/></g>'

// "any": rounded tile. "maskable": full bleed, logo inside the 80% safe zone.
const svg = (maskable) =>
  maskable
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#6d28d9"/><g transform="translate(4.8 4.8) scale(0.7)">${bars}</g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#6d28d9"/>${bars}</svg>`

const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' })
const page = await browser.newPage()
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg(maskable)}`,
  )
  await page.locator('svg').screenshot({ path: `public/${name}`, omitBackground: true })
  console.log('public/' + name)
}
await browser.close()
