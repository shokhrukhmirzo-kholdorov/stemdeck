import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4173',
    // Local: system Chrome (no bundled browser). CI: installed chromium.
    channel: process.env.CI ? undefined : 'chrome',
    headless: true,
    // The app SW could bypass page.route mocks; pwa.spec.ts opts back in.
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
