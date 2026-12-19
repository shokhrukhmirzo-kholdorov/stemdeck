/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web';
import { OverlapAdd, fillChunk, planChunks } from './chunk';
import { OVERLAP, SEGMENT, STEMS } from './constants';
import { loadModel } from './model-cache';
import type { SeparateRequest, WorkerMessage } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

const post = (m: WorkerMessage, transfer: Transferable[] = []) => self.postMessage(m, transfer);

async function hasWebGpu(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

async function createSession(model: ArrayBuffer): Promise<ort.InferenceSession> {
  // In the bundled build ORT's pthread workers would start this script instead of their own entry and hang,
  // so the WASM side stays single-threaded. WebGPU does the heavy work and does not need threads.
  ort.env.wasm.numThreads = 1;
  if (await hasWebGpu()) {
    try {
      const s = await ort.InferenceSession.create(model, {
        executionProviders: ['webgpu'],
        graphOptimizationLevel: 'all',
      });
      post({ type: 'backend', backend: 'webgpu' });
      return s;
    } catch {
      // fall through to WASM
    }
  }
  const s = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  post({ type: 'backend', backend: 'wasm' });
  return s;
}

async function separate({ left, right, modelUrl }: SeparateRequest): Promise<void> {
  const model = await loadModel((done, total) => post({ type: 'progress', phase: 'download', done, total }), modelUrl);
  post({ type: 'progress', phase: 'init', done: 0, total: 1 });
  const session = await createSession(model);
  post({ type: 'progress', phase: 'init', done: 1, total: 1 });

  const n = left.length;
  const starts = planChunks(n, SEGMENT, OVERLAP);
  const ola = new OverlapAdd(STEMS.length * 2, n, SEGMENT);
  const input = new Float32Array(2 * SEGMENT);
  const [inName] = session.inputNames;
  const [outName] = session.outputNames;

  post({ type: 'progress', phase: 'separate', done: 0, total: starts.length });
  for (let c = 0; c < starts.length; c++) {
    const len = fillChunk(input, left, right, starts[c], SEGMENT);
    const out = await session.run({ [inName]: new ort.Tensor('float32', input, [1, 2, SEGMENT]) });
    const y = out[outName];
    ola.add((await y.getData()) as Float32Array, starts[c], len);
    y.dispose();
    post({ type: 'progress', phase: 'separate', done: c + 1, total: starts.length });
  }
  await session.release();

  const channels = ola.finish();
  post({ type: 'done', channels }, channels.map((ch) => ch.buffer));
}

self.onmessage = (e: MessageEvent<SeparateRequest>) => {
  if (e.data?.type !== 'separate') return;
  separate(e.data).catch((err: unknown) =>
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) }),
  );
};
