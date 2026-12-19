import { MODEL_BYTES, MODEL_URL } from './constants';

const CACHE_NAME = 'stemdeck-models-v1';

export type DownloadProgress = (loaded: number, total: number) => void;

async function openCache(): Promise<Cache | null> {
  try {
    return 'caches' in globalThis ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null; // private mode or a blocked storage: download every time
  }
}

/** True when the model is already in Cache Storage (no download needed). */
export async function isModelCached(url = MODEL_URL): Promise<boolean> {
  const cache = await openCache();
  return !!(cache && (await cache.match(url)));
}

/** Returns the model bytes, from Cache Storage or the network (then cached). */
export async function loadModel(onProgress?: DownloadProgress, url = MODEL_URL): Promise<ArrayBuffer> {
  const cache = await openCache();
  const hit = cache ? await cache.match(url) : undefined;
  if (hit) {
    const buf = await hit.arrayBuffer();
    onProgress?.(buf.byteLength, buf.byteLength);
    return buf;
  }

  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Model download failed: HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || MODEL_BYTES;
  const out: Uint8Array<ArrayBuffer> = new Uint8Array(total);
  const parts: Uint8Array[] = [];
  let loaded = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length <= out.length) out.set(value, loaded);
    else parts.push(value);
    loaded += value.length;
    onProgress?.(loaded, total);
  }

  let bytes: Uint8Array<ArrayBuffer>;
  if (parts.length === 0) {
    bytes = loaded === out.length ? out : out.slice(0, loaded);
  } else {
    // Content-Length was wrong (smaller than the body): stitch the overflow on.
    bytes = new Uint8Array(loaded);
    bytes.set(out, 0);
    let off = out.length;
    for (const p of parts) {
      bytes.set(p, off);
      off += p.length;
    }
  }

  if (cache) {
    try {
      await cache.put(url, new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }));
    } catch {
      // Quota exceeded: keep working, the next visit downloads again.
    }
  }
  return bytes.buffer as ArrayBuffer;
}
