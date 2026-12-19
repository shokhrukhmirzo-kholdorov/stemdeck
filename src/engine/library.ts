// Saved songs: separated stems kept in the browser's private file system
// (OPFS) as Int16 PCM, so a song opens again without re-running the model.
// Layout: songs/<id>/meta.json + songs/<id>/<stem>.pcm (planar L then R).

import { STEMS } from './constants';
import { decodeStereo, encodeStereo } from './pcm16';
import type { Stems } from './separator';

export interface SongMeta {
  id: string;
  name: string;
  duration: number;
  frames: number;
  sampleRate: number;
  createdAt: number;
  bytes: number;
  version: 1;
  bpm?: number;
  key?: string;
}

export interface Song {
  meta: SongMeta;
  stems: Stems;
}

export interface LibraryUsage {
  /** Bytes taken by saved songs. */
  bytes: number;
  /** Browser storage quota for this site, if the browser reports it. */
  quota: number | null;
  /** Bytes this site uses in total (models, cache, songs), if reported. */
  used: number | null;
}

/** The few directory operations the library needs; OPFS or an in-memory fake. */
export interface Dir {
  dir(name: string, create: boolean): Promise<Dir>;
  names(): Promise<string[]>;
  write(name: string, data: ArrayBuffer | string): Promise<void>;
  read(name: string): Promise<ArrayBuffer>;
  remove(name: string): Promise<void>;
}

export type LibraryErrorCode = 'quota' | 'write' | 'missing' | 'unsupported';

export class LibraryError extends Error {
  readonly code: LibraryErrorCode;
  constructor(code: LibraryErrorCode, message: string) {
    super(message);
    this.name = 'LibraryError';
    this.code = code;
  }
}

const SONGS = 'songs';
const META = 'meta.json';
const stemFile = (s: string) => `${s}.pcm`;

export function parseMeta(text: string): SongMeta | null {
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (o.version !== 1 || typeof o.id !== 'string' || typeof o.name !== 'string') return null;
  if (!num(o.duration) || !num(o.frames) || !num(o.sampleRate) || !num(o.createdAt) || !num(o.bytes)) return null;
  if (o.bpm !== undefined && !num(o.bpm)) return null;
  if (o.key !== undefined && typeof o.key !== 'string') return null;
  return o as unknown as SongMeta;
}

function newId(): string {
  const c = globalThis.crypto;
  if (c && 'randomUUID' in c) return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const isQuota = (e: unknown) =>
  e instanceof DOMException ? e.name === 'QuotaExceededError' : (e as { name?: string } | null)?.name === 'QuotaExceededError';

export interface Library {
  list(): Promise<SongMeta[]>;
  save(name: string, stems: Stems, sampleRate: number, extra?: { bpm?: number; key?: string }): Promise<SongMeta>;
  load(id: string): Promise<Song>;
  remove(id: string): Promise<void>;
  usage(): Promise<LibraryUsage>;
}

export function createLibrary(
  root: () => Promise<Dir>,
  estimate: () => Promise<{ usage?: number; quota?: number }> = async () => ({}),
): Library {
  const songs = async () => (await root()).dir(SONGS, true);
  const text = new TextDecoder();

  async function readMeta(dir: Dir): Promise<SongMeta | null> {
    try {
      return parseMeta(text.decode(await dir.read(META)));
    } catch {
      return null;
    }
  }

  async function list(): Promise<SongMeta[]> {
    const all = await songs();
    const metas: SongMeta[] = [];
    for (const id of await all.names()) {
      try {
        const meta = await readMeta(await all.dir(id, false));
        if (meta && meta.id === id) metas.push(meta);
      } catch {
        // not a folder or unreadable: skip
      }
    }
    return metas.sort((a, b) => b.createdAt - a.createdAt);
  }

  async function save(
    name: string,
    stems: Stems,
    sampleRate: number,
    extra: { bpm?: number; key?: string } = {},
  ): Promise<SongMeta> {
    const frames = stems[STEMS[0]][0].length;
    const id = newId();
    const all = await songs();
    const dir = await all.dir(id, true);
    let bytes = 0;
    try {
      // Stems first, meta last: a folder without meta.json is never listed.
      for (const s of STEMS) {
        const buf = encodeStereo(stems[s]);
        await dir.write(stemFile(s), buf);
        bytes += buf.byteLength;
      }
      const meta: SongMeta = {
        id,
        name,
        duration: frames / sampleRate,
        frames,
        sampleRate,
        createdAt: Date.now(),
        bytes,
        version: 1,
        ...(extra.bpm !== undefined ? { bpm: extra.bpm } : {}),
        ...(extra.key !== undefined ? { key: extra.key } : {}),
      };
      await dir.write(META, JSON.stringify(meta));
      return meta;
    } catch (e) {
      await all.remove(id).catch(() => {});
      if (isQuota(e)) throw new LibraryError('quota', 'Not enough browser storage to save this song');
      throw new LibraryError('write', `Could not save the song: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function load(id: string): Promise<Song> {
    const all = await songs();
    let dir: Dir;
    try {
      dir = await all.dir(id, false);
    } catch {
      throw new LibraryError('missing', 'This song is no longer saved');
    }
    const meta = await readMeta(dir);
    if (!meta) throw new LibraryError('missing', 'This song is no longer saved');
    const stems = {} as Stems;
    try {
      for (const s of STEMS) stems[s] = decodeStereo(await dir.read(stemFile(s)), meta.frames);
    } catch {
      throw new LibraryError('missing', 'This saved song is damaged');
    }
    return { meta, stems };
  }

  async function remove(id: string): Promise<void> {
    await (await songs()).remove(id);
  }

  async function usage(): Promise<LibraryUsage> {
    const bytes = (await list()).reduce((sum, m) => sum + m.bytes, 0);
    let est: { usage?: number; quota?: number } = {};
    try {
      est = await estimate();
    } catch {
      // estimate is optional
    }
    return { bytes, quota: est.quota ?? null, used: est.usage ?? null };
  }

  return { list, save, load, remove, usage };
}

// ---- OPFS adapter ----

function opfsDir(handle: FileSystemDirectoryHandle): Dir {
  return {
    async dir(name, create) {
      return opfsDir(await handle.getDirectoryHandle(name, { create }));
    },
    async names() {
      const out: string[] = [];
      const iter = (handle as unknown as { keys(): AsyncIterable<string> }).keys();
      for await (const n of iter) out.push(n);
      return out;
    },
    async write(name, data) {
      const file = await handle.getFileHandle(name, { create: true });
      const w = await file.createWritable();
      try {
        await w.write(data);
        await w.close();
      } catch (e) {
        await w.abort().catch(() => {});
        throw e;
      }
    },
    async read(name) {
      const file = await handle.getFileHandle(name);
      return (await file.getFile()).arrayBuffer();
    },
    async remove(name) {
      try {
        await handle.removeEntry(name, { recursive: true });
      } catch (e) {
        if ((e as { name?: string } | null)?.name !== 'NotFoundError') throw e;
      }
    },
  };
}

export function opfsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
}

async function opfsRoot(): Promise<Dir> {
  if (!opfsSupported()) throw new LibraryError('unsupported', 'This browser cannot save songs');
  return opfsDir(await navigator.storage.getDirectory());
}

export const library: Library = createLibrary(opfsRoot, () => navigator.storage.estimate());
