import { describe, expect, it } from 'vitest';
import { STEMS } from './constants';
import { createLibrary, LibraryError, parseMeta, type Dir } from './library';
import type { Stems } from './separator';

type Node = Map<string, Node | ArrayBuffer>;

/** In-memory Dir. failOn: file name whose write throws the given error. */
function memDir(node: Node = new Map(), fail?: { name: string; error: Error }): Dir {
  return {
    async dir(name, create) {
      let child = node.get(name);
      if (child === undefined) {
        if (!create) throw Object.assign(new Error('not found'), { name: 'NotFoundError' });
        child = new Map();
        node.set(name, child);
      }
      if (!(child instanceof Map)) throw new Error('not a directory');
      return memDir(child, fail);
    },
    async names() {
      return [...node.keys()];
    },
    async write(name, data) {
      if (fail && fail.name === name) throw fail.error;
      node.set(name, typeof data === 'string' ? new TextEncoder().encode(data).buffer : data.slice(0));
    },
    async read(name) {
      const f = node.get(name);
      if (!(f instanceof ArrayBuffer)) throw Object.assign(new Error('not found'), { name: 'NotFoundError' });
      return f.slice(0);
    },
    async remove(name) {
      node.delete(name);
    },
  };
}

function fakeStems(frames: number): Stems {
  const out = {} as Stems;
  STEMS.forEach((s, k) => {
    const l = new Float32Array(frames);
    const r = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      l[i] = Math.sin((i + k) * 0.1) * 0.8;
      r[i] = Math.cos((i + k) * 0.1) * 0.8;
    }
    out[s] = [l, r];
  });
  return out;
}

describe('library', () => {
  it('saves, lists and loads a song', async () => {
    const root = new Map();
    const lib = createLibrary(async () => memDir(root), async () => ({ usage: 500, quota: 1000 }));
    const stems = fakeStems(100);
    const meta = await lib.save('song.mp3', stems, 44100, { bpm: 120 });
    expect(meta).toMatchObject({ name: 'song.mp3', frames: 100, sampleRate: 44100, version: 1, bpm: 120 });
    expect(meta.bytes).toBe(STEMS.length * 100 * 4);
    expect(meta.duration).toBeCloseTo(100 / 44100);

    expect((await lib.list()).map((m) => m.id)).toEqual([meta.id]);

    const song = await lib.load(meta.id);
    expect(song.meta).toEqual(meta);
    for (const s of STEMS)
      for (const ch of [0, 1] as const)
        song.stems[s][ch].forEach((v, i) => expect(Math.abs(v - stems[s][ch][i])).toBeLessThanOrEqual(1 / 32768));

    expect(await lib.usage()).toEqual({ bytes: meta.bytes, quota: 1000, used: 500 });
  });

  it('lists newest first and deletes', async () => {
    const root = new Map();
    const lib = createLibrary(async () => memDir(root));
    const a = await lib.save('a', fakeStems(10), 44100);
    await new Promise((r) => setTimeout(r, 5));
    const b = await lib.save('b', fakeStems(10), 44100);
    expect((await lib.list()).map((m) => m.name)).toEqual(['b', 'a']);

    await lib.remove(b.id);
    expect((await lib.list()).map((m) => m.id)).toEqual([a.id]);
    await expect(lib.load(b.id)).rejects.toMatchObject({ code: 'missing' });
    expect(await lib.usage()).toEqual({ bytes: a.bytes, quota: null, used: null });
  });

  it('cleans up and reports quota when a write fails', async () => {
    const root = new Map();
    const quota = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    const lib = createLibrary(async () => memDir(root, { name: 'vocals.pcm', error: quota }));
    const err = await lib.save('big', fakeStems(10), 44100).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LibraryError);
    expect((err as LibraryError).code).toBe('quota');
    expect([...(root.get('songs') as Map<string, unknown>).keys()]).toEqual([]);
  });

  it('reports other write errors as write', async () => {
    const lib = createLibrary(async () => memDir(new Map(), { name: 'meta.json', error: new Error('io') }));
    await expect(lib.save('x', fakeStems(4), 44100)).rejects.toMatchObject({ code: 'write' });
    expect(await lib.list()).toEqual([]);
  });

  it('skips folders without valid meta and loads fail on damaged stems', async () => {
    const root = new Map();
    const lib = createLibrary(async () => memDir(root));
    const meta = await lib.save('ok', fakeStems(8), 44100);
    const songs = root.get('songs') as Map<string, unknown>;
    songs.set('half-written', new Map([['drums.pcm', new ArrayBuffer(4)]]));
    expect((await lib.list()).map((m) => m.id)).toEqual([meta.id]);

    (songs.get(meta.id) as Map<string, ArrayBuffer>).set('bass.pcm', new ArrayBuffer(3));
    await expect(lib.load(meta.id)).rejects.toMatchObject({ code: 'missing' });
  });
});

describe('parseMeta', () => {
  const good = { id: 'x', name: 'n', duration: 1, frames: 44100, sampleRate: 44100, createdAt: 1, bytes: 4, version: 1 };
  it('accepts valid meta', () => expect(parseMeta(JSON.stringify(good))).toEqual(good));
  it('rejects bad meta', () => {
    expect(parseMeta('not json')).toBeNull();
    expect(parseMeta(JSON.stringify({ ...good, version: 2 }))).toBeNull();
    expect(parseMeta(JSON.stringify({ ...good, frames: -1 }))).toBeNull();
    expect(parseMeta(JSON.stringify({ ...good, bpm: 'fast' }))).toBeNull();
  });
});
