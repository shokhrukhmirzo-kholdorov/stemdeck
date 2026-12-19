import { MODEL_URL, STEMS, type StemName } from './constants';
import type { StereoAudio } from './decode';
import type { Phase, WorkerMessage } from './protocol';

export type Stems = Record<StemName, [Float32Array, Float32Array]>;

export interface SeparateOptions {
  signal?: AbortSignal;
  onProgress?: (phase: Phase, done: number, total: number) => void;
  onBackend?: (backend: 'webgpu' | 'wasm') => void;
  modelUrl?: string;
}

/**
 * Runs HTDemucs in a dedicated worker. Aborting terminates the worker,
 * which frees GPU memory at once.
 */
export function separate(audio: StereoAudio, opts: SeparateOptions = {}): Promise<Stems> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const worker = new Worker(new URL('./separator.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      opts.signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.type === 'progress') opts.onProgress?.(m.phase, m.done, m.total);
      else if (m.type === 'backend') opts.onBackend?.(m.backend);
      else if (m.type === 'error') {
        cleanup();
        reject(new Error(m.message));
      } else if (m.type === 'done') {
        cleanup();
        const stems = {} as Stems;
        STEMS.forEach((name, i) => (stems[name] = [m.channels[i * 2], m.channels[i * 2 + 1]]));
        resolve(stems);
      }
    };
    worker.onerror = (e) => {
      cleanup();
      reject(new Error(e.message || 'Separator worker crashed'));
    };

    // Copies, not transfers: the caller keeps the original mix for playback.
    worker.postMessage({
      type: 'separate',
      left: audio.left.slice(),
      right: audio.right.slice(),
      modelUrl: opts.modelUrl ?? MODEL_URL,
    });
  });
}
