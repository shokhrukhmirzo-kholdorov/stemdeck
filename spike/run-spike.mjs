// Ishlatish: node run-spike.mjs "<query>" [headed] [channel]
import { chromium } from 'playwright';
const query = process.argv[2] || 'ep=webgpu&audio=test-30s';
const headed = process.argv[3] === 'headed';
const channel = process.argv[4] || undefined;
const browser = await chromium.launch({
  headless: !headed,
  channel,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPUDeveloperFeatures', '--ignore-gpu-blocklist', '--use-angle=d3d11', ...(process.env.LOWPOWER ? ['--use-webgpu-power-preference=force-low-power'] : [])],
});
const page = await browser.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
await page.goto(`http://localhost:5199${process.env.SPIKE_PATH || "/"}?${query}`);
await page.waitForFunction(() => window.__result, null, { timeout: 30 * 60 * 1000, polling: 1000 });
console.log('RESULT', JSON.stringify(await page.evaluate(() => window.__result)));
await browser.close();
