// Phase 11 spike: htdemucs_ft vocals (fp16) vs htdemucs_6s vocals.
// Har bo'lak alohida (overlap-add yo'q); ikkala model har bo'lakda navbatma-navbat
// ishlaydi (GPU holati tebranishi ikkalasiga teng ta'sir qilsin).
import * as ort from 'onnxruntime-web';
import { prepareInput, specToWave } from './stft.ts';

const q = new URLSearchParams(location.search);
const AUDIO = q.get('audio') || 'test-30s';
const EP = q.get('ep') || 'webgpu';
const CHUNKS = Number(q.get('chunks') || 2);
const SEG = 343980;
const EDGE = 2048;

const logEl = document.getElementById('log');
const log = (...a) => { const s = a.join(' '); console.log(s); logEl.textContent += s + '\n'; };
ort.env.wasm.numThreads = navigator.hardwareConcurrency ? Math.min(8, navigator.hardwareConcurrency) : 4;

const countNaN = (d) => { let n = 0; for (let i = 0; i < d.length; i++) if (!Number.isFinite(d[i])) n++; return n; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

async function session(file, level) {
  const t0 = performance.now();
  const buf = await (await fetch(`/models/${file}`)).arrayBuffer();
  const sess = await ort.InferenceSession.create(buf, { executionProviders: [EP], graphOptimizationLevel: level });
  return { sess, createMs: Math.round(performance.now() - t0) };
}

async function runFt(sess, l, r, res) {
  const t0 = performance.now();
  const { mix, mag } = prepareInput(l, r);
  const t1 = performance.now();
  const o = await sess.run({
    [sess.inputNames[0]]: new ort.Tensor('float32', mix, [1, 2, SEG]),
    [sess.inputNames[1]]: new ort.Tensor('float32', mag, [1, 4, 2048, 336]),
  });
  let x, xt;
  for (const name of sess.outputNames) { const t = o[name]; if (t.dims.length === 5) x = t; else xt = t; }
  const xd = await x.getData(), xtd = await xt.getData();
  const t2 = performance.now();
  res.ftNaN += countNaN(xd) + countNaN(xtd);
  const w = specToWave(xd, 3);
  const off = 3 * 2 * SEG;
  for (let i = 0; i < SEG; i++) { w.left[i] += xtd[off + i]; w.right[i] += xtd[off + SEG + i]; }
  const t3 = performance.now();
  x.dispose?.(); xt.dispose?.();
  res.ftBreak.push([Math.round(t1 - t0), Math.round(t2 - t1), Math.round(t3 - t2)]);
  return { w, ms: Math.round(t3 - t0) };
}

async function runRef(sess, l, r, res) {
  const inp = new Float32Array(2 * SEG); inp.set(l, 0); inp.set(r, SEG);
  const t0 = performance.now();
  const o = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', inp, [1, 2, SEG]) });
  const y = o[sess.outputNames[0]];
  const d = await y.getData();
  const ms = Math.round(performance.now() - t0);
  res.refNaN += countNaN(d);
  const voc = d.slice(3 * 2 * SEG, 4 * 2 * SEG); // vocals = 3
  y.dispose?.();
  return { voc, ms };
}

async function run() {
  const res = { ep: EP, audio: AUDIO, coi: self.crossOriginIsolated, ftNaN: 0, refNaN: 0, ftBreak: [] };
  const raw = new Float32Array(await (await fetch(`/audio/${AUDIO}.f32`)).arrayBuffer());
  const N = raw.length / 2;
  const L = raw.subarray(0, N), R = raw.subarray(N);
  const n = Math.min(CHUNKS, Math.floor(N / SEG));

  const ft = await session('htdemucs_ft_vocals_safe16.onnx', 'basic');
  const ref = await session('htdemucs_6s.onnx', 'all');
  res.ftCreateMs = ft.createMs; res.refCreateMs = ref.createMs;
  log('sessions', ft.createMs, ref.createMs, 'ms');

  const ftMs = [], refMs = [];
  let sxy = 0, sxx = 0, syy = 0, errSq = 0;
  for (let c = 0; c < n; c++) {
    const l = L.slice(c * SEG, (c + 1) * SEG), r = R.slice(c * SEG, (c + 1) * SEG);
    // navbatni almashtirish: juft bo'lakda ft oldin, toqda 6s oldin
    let a, b;
    if (c % 2 === 0) { a = await runFt(ft.sess, l, r, res); b = await runRef(ref.sess, l, r, res); }
    else { b = await runRef(ref.sess, l, r, res); a = await runFt(ft.sess, l, r, res); }
    ftMs.push(a.ms); refMs.push(b.ms);
    for (const [ch, x] of [[0, a.w.left], [1, a.w.right]]) {
      for (let i = EDGE; i < SEG - EDGE; i++) {
        const yv = b.voc[ch * SEG + i], xv = x[i];
        sxy += xv * yv; sxx += xv * xv; syy += yv * yv; errSq += (xv - yv) ** 2;
      }
    }
    log(`bo'lak ${c + 1}/${n}: ft ${a.ms} ms, 6s ${b.ms} ms`);
  }
  const cnt = 2 * n * (SEG - 2 * EDGE);
  res.ftMs = ftMs; res.refMs = refMs;
  res.corr = +(sxy / Math.sqrt(sxx * syy || 1)).toFixed(4);
  res.ftRms = +Math.sqrt(sxx / cnt).toFixed(4);
  res.refRms = +Math.sqrt(syy / cnt).toFixed(4);
  res.diffSnrDb = +(10 * Math.log10(syy / Math.max(errSq, 1e-12))).toFixed(1);
  const steady = (v) => median(v.length > 1 ? v.slice(1) : v); // 1-bo'lak isinish
  res.ftMedian = steady(ftMs); res.refMedian = steady(refMs);
  res.speedup = +(res.refMedian / res.ftMedian).toFixed(2);
  log('NATIJA', JSON.stringify(res));
  window.__result = res;
}

run().catch((e) => { log('XATO', e?.stack || e); window.__result = { error: String(e?.message || e) }; });
