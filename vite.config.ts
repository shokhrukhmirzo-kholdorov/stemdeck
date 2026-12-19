/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { serviceWorker } from './sw-plugin.ts'

// COOP/COEP: WASM threads (SharedArrayBuffer) need crossOriginIsolated.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  // Relative base + hash routing: works on any GitHub Pages path.
  base: './',
  plugins: [react(), tailwindcss(), serviceWorker()],
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  worker: { format: 'es' },
  server: { port: 5173, headers: isolation },
  preview: { port: 4173, headers: isolation },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
