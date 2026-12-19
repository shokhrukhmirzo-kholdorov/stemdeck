/** Messages between the main thread and separator.worker.ts. */

export interface SeparateRequest {
  type: 'separate';
  left: Float32Array;
  right: Float32Array;
  modelUrl: string;
}

export type Phase = 'download' | 'init' | 'separate';

export type WorkerMessage =
  | { type: 'progress'; phase: Phase; done: number; total: number }
  | { type: 'backend'; backend: 'webgpu' | 'wasm' }
  | { type: 'done'; channels: Float32Array[] }
  | { type: 'error'; message: string };
