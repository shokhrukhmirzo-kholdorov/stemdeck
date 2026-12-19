import * as ort from 'onnxruntime-web';

const q = new URLSearchParams(location.search);
const MODEL = q.get('model') || 'htdemucs_6s.onnx';
const AUDIO = q.get('audio') || 'test-30s';
const EP = q.get('ep') || 'webgpu';
const MAX_CHUNKS = Number(q.get('chunks') || 0); // 0 = hammasi
const SEG = 343980; // modelning qat'iy kirish uzunligi (7.8 s @ 44.1k)
const OVERLAP = 0.25;

const logEl = document.getElementById('log');
const log = (...a) => { const s = a.join(' '); console.log(s); logEl.textContent += s + '\n'; };

// wasm fayllar import.meta.url orqali node_modules dan olinadi
ort.env.wasm.numThreads = navigator.hardwareConcurrency ? Math.min(8, navigator.hardwareConcurrency) : 4;

async function gpuInfo() {
  if (!navigator.gpu) return 'navigator.gpu yo\'q';
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!ad) return 'adapter yo\'q';
  const i = ad.info || {};
  return `${i.vendor} | ${i.architecture} | ${i.device} | ${i.description}`;
}

async function run() {
  const res = { model: MODEL, audio: AUDIO, ep: EP, coi: self.crossOriginIsolated };
  res.gpu = await gpuInfo();
  log('GPU:', res.gpu, '| crossOriginIsolated:', res.coi);

  const raw = new Float32Array(await (await fetch(`/audio/${AUDIO}.f32`)).arrayBuffer());
  const N = raw.length / 2;
  const L = raw.subarray(0, N), R = raw.subarray(N);
  res.audioSec = N / 44100;

  let t0 = performance.now();
  const modelBuf = await (await fetch(`/models/${MODEL}`)).arrayBuffer();
  res.fetchMs = Math.round(performance.now() - t0);
  t0 = performance.now();
  const sess = await ort.InferenceSession.create(modelBuf, {
    executionProviders: [EP],
    graphOptimizationLevel: 'all',
  });
  res.createMs = Math.round(performance.now() - t0);
  res.inputs = sess.inputNames; res.outputs = sess.outputNames;
  log('session:', res.createMs, 'ms', JSON.stringify(sess.inputNames), '->', JSON.stringify(sess.outputNames));

  // bo'laklash: qadam = SEG*(1-OVERLAP), uchburchak og'irlik bilan overlap-add
  const step = Math.round(SEG * (1 - OVERLAP));
  const starts = [];
  for (let s = 0; s < N; s += step) { starts.push(s); if (s + SEG >= N) break; }
  const total = MAX_CHUNKS ? Math.min(MAX_CHUNKS, starts.length) : starts.length;
  const w = new Float32Array(SEG);
  for (let i = 0; i < SEG; i++) w[i] = Math.min(i + 1, SEG - i); // uchburchak
  let out = null, S = 0;
  const wsum = new Float32Array(N);
  const chunkMs = [];
  const tAll = performance.now();
  const inp = new Float32Array(2 * SEG);
  for (let c = 0; c < total; c++) {
    const s = starts[c];
    inp.fill(0);
    const len = Math.min(SEG, N - s);
    inp.set(L.subarray(s, s + len), 0);
    inp.set(R.subarray(s, s + len), SEG);
    const tc = performance.now();
    const o = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', inp, [1, 2, SEG]) });
    const y = o[sess.outputNames[0]];
    const data = await y.getData();
    chunkMs.push(Math.round(performance.now() - tc));
    if (!out) { S = y.dims[1]; out = Array.from({ length: S * 2 }, () => new Float32Array(N)); res.outDims = y.dims; }
    for (let k = 0; k < S * 2; k++) {
      const off = k * SEG, dst = out[k];
      for (let i = 0; i < len; i++) dst[s + i] += data[off + i] * w[i];
    }
    for (let i = 0; i < len; i++) wsum[s + i] += w[i];
    y.dispose?.();
    log(`bo'lak ${c + 1}/${total}: ${chunkMs[c]} ms`);
  }
  res.totalMs = Math.round(performance.now() - tAll);
  const covered = total < starts.length ? Math.min(N, starts[total - 1] + SEG) : N;
  for (const ch of out) for (let i = 0; i < covered; i++) ch[i] /= wsum[i] || 1;

  // tekshiruv: stemlar yig'indisi ≈ mix; har stem RMS
  let errSq = 0, mixSq = 0;
  for (let i = 0; i < covered; i++) {
    let sl = 0, sr = 0;
    for (let k = 0; k < S; k++) { sl += out[k * 2][i]; sr += out[k * 2 + 1][i]; }
    errSq += (sl - L[i]) ** 2 + (sr - R[i]) ** 2; mixSq += L[i] ** 2 + R[i] ** 2;
  }
  res.reconSNRdB = +(10 * Math.log10(mixSq / Math.max(errSq, 1e-12))).toFixed(1);
  res.stemRms = [];
  for (let k = 0; k < S; k++) {
    let a = 0; for (let i = 0; i < covered; i++) a += out[k * 2][i] ** 2 + out[k * 2 + 1][i] ** 2;
    res.stemRms.push(+Math.sqrt(a / (2 * covered)).toFixed(4));
  }
  res.chunks = total; res.chunkMs = chunkMs;
  res.coveredSec = +(covered / 44100).toFixed(1);
  res.realtimeX = +((covered / 44100) / (res.totalMs / 1000)).toFixed(2);
  log('NATIJA', JSON.stringify(res));
  window.__result = res;
}

run().catch((e) => { log('XATO', e?.stack || e); window.__result = { error: String(e?.message || e) }; });
