import { defineConfig } from 'vite';
// COOP/COEP: WASM ko'p oqimli (threads) rejim uchun crossOriginIsolated kerak
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};
export default defineConfig({
  server: { port: 5199, strictPort: true, headers, fs: { allow: ['..'] } },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
