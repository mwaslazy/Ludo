import { synthesizeWavBlob } from './naturalLudoAudio';

export type CacheStatus = 'cached' | 'downloading' | 'needs_retry' | 'local';

export interface SoundClipMeta {
  id: string;
  title: string;
  sourceType: 'myinstants' | 'local' | 'builtin';
  pageUrl?: string;
  mp3Url?: string;
  status: CacheStatus;
  byteSize: number;
  mimeType: string;
  createdAt: number;
  errorMessage?: string;
}

/**
 * Clean storage adapter interface so Capacitor Filesystem on Android APK
 * can swap in app-private file persistence alongside Web IndexedDB + Cache Storage.
 */
export interface AudioStorageAdapter {
  putAudioBlob(id: string, blob: Blob, meta: SoundClipMeta): Promise<void>;
  getAudioBlob(id: string): Promise<Blob | null>;
  deleteAudioBlob(id: string): Promise<void>;
  listClipMeta(): Promise<SoundClipMeta[]>;
  saveClipMeta(meta: SoundClipMeta): Promise<void>;
}

const DB_NAME = 'ludo_soundboard_audio_v1';
const DB_VERSION = 1;
const STORE_META = 'clip_meta';
const STORE_BLOBS = 'clip_blobs';
const CACHE_STORAGE_NAME = 'ludo-soundboard-audio-v1';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

class WebAudioStorageAdapter implements AudioStorageAdapter {
  private memoryMeta = new Map<string, SoundClipMeta>();
  private memoryBlobs = new Map<string, Blob>();

  async putAudioBlob(id: string, blob: Blob, meta: SoundClipMeta): Promise<void> {
    this.memoryMeta.set(id, meta);
    this.memoryBlobs.set(id, blob);

    try {
      const db = await openAudioDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
        tx.objectStore(STORE_META).put(meta);
        tx.objectStore(STORE_BLOBS).put(blob, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Fallback kept in memory if IndexedDB is restricted
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(CACHE_STORAGE_NAME);
        const response = new Response(blob, {
          headers: {
            'Content-Type': meta.mimeType || blob.type || 'audio/mpeg',
            'X-Sound-Title': encodeURIComponent(meta.title),
          },
        });
        await cache.put(`/cached-audio/${encodeURIComponent(id)}`, response);
      } catch {
        // Ignore Cache Storage quota/privacy errors gracefully
      }
    }
  }

  async saveClipMeta(meta: SoundClipMeta): Promise<void> {
    this.memoryMeta.set(meta.id, meta);
    try {
      const db = await openAudioDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_META], 'readwrite');
        tx.objectStore(STORE_META).put(meta);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore
    }
  }

  async getAudioBlob(id: string): Promise<Blob | null> {
    const mem = this.memoryBlobs.get(id);
    if (mem) return mem;

    try {
      const db = await openAudioDb();
      const fromIdb = await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction([STORE_BLOBS], 'readonly');
        const req = tx.objectStore(STORE_BLOBS).get(id);
        req.onsuccess = () => resolve((req.result as Blob) || null);
        req.onerror = () => reject(req.error);
      });
      if (fromIdb) {
        this.memoryBlobs.set(id, fromIdb);
        return fromIdb;
      }
    } catch {
      // Fall through to Cache Storage
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(CACHE_STORAGE_NAME);
        const match = await cache.match(`/cached-audio/${encodeURIComponent(id)}`);
        if (match) {
          const blob = await match.blob();
          this.memoryBlobs.set(id, blob);
          return blob;
        }
      } catch {
        // Ignore
      }
    }

    return null;
  }

  async deleteAudioBlob(id: string): Promise<void> {
    this.memoryMeta.delete(id);
    this.memoryBlobs.delete(id);

    try {
      const db = await openAudioDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
        tx.objectStore(STORE_META).delete(id);
        tx.objectStore(STORE_BLOBS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(CACHE_STORAGE_NAME);
        await cache.delete(`/cached-audio/${encodeURIComponent(id)}`);
      } catch {
        // Ignore
      }
    }
  }

  async listClipMeta(): Promise<SoundClipMeta[]> {
    try {
      const db = await openAudioDb();
      const rows = await new Promise<SoundClipMeta[]>((resolve, reject) => {
        const tx = db.transaction([STORE_META], 'readonly');
        const req = tx.objectStore(STORE_META).getAll();
        req.onsuccess = () => resolve((req.result as SoundClipMeta[]) || []);
        req.onerror = () => reject(req.error);
      });
      for (const row of rows) {
        this.memoryMeta.set(row.id, row);
      }
      return rows.sort((a, b) => a.createdAt - b.createdAt);
    } catch {
      return Array.from(this.memoryMeta.values()).sort((a, b) => a.createdAt - b.createdAt);
    }
  }
}

const BUILTIN_AUDIO_VERSION = '2';
const BUILTIN_VERSION_KEY = 'ludo_builtin_audio_version';

export class AudioCacheStore {
  private adapter: AudioStorageAdapter;
  private objectUrlCache = new Map<string, string>();
  private seeded = false;

  constructor(adapter: AudioStorageAdapter = new WebAudioStorageAdapter()) {
    this.adapter = adapter;
  }

  /** Allows Capacitor APK builds to inject a Filesystem-backed adapter */
  setAdapter(adapter: AudioStorageAdapter) {
    this.adapter = adapter;
  }

  async ensureStarterClips(): Promise<SoundClipMeta[]> {
    const existing = await this.adapter.listClipMeta();
    const existingById = new Map(existing.map((c) => [c.id, c]));
    const currentVersion =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(BUILTIN_VERSION_KEY)
        : BUILTIN_AUDIO_VERSION;
    const needsBuiltinUpgrade = currentVersion !== BUILTIN_AUDIO_VERSION;

    if (this.seeded && !needsBuiltinUpgrade && existing.length >= 12) {
      return existing;
    }
    this.seeded = true;

    const starters: {
      id: string;
      title: string;
      preset:
        | 'boom'
        | 'bonk'
        | 'bruh'
        | 'airhorn'
        | 'tada'
        | 'oof'
        | 'yeet'
        | 'rimshot'
        | 'victory'
        | 'alert'
        | 'chime'
        | 'chuckle';
    }[] = [
      { id: 'builtin-boom', title: 'Vine Boom', preset: 'boom' },
      { id: 'builtin-bonk', title: 'Bonk!', preset: 'bonk' },
      { id: 'builtin-bruh', title: 'Bruh Drop', preset: 'bruh' },
      { id: 'builtin-airhorn', title: 'MLG Airhorn', preset: 'airhorn' },
      { id: 'builtin-tada', title: 'Ta-Da!', preset: 'tada' },
      { id: 'builtin-oof', title: 'Classic Oof', preset: 'oof' },
      { id: 'builtin-yeet', title: 'Yeet!', preset: 'yeet' },
      { id: 'builtin-rimshot', title: 'Ba Dum Tss', preset: 'rimshot' },
      { id: 'builtin-victory', title: 'Victory Horn', preset: 'victory' },
      { id: 'builtin-alert', title: 'Clutch Alert', preset: 'alert' },
      { id: 'builtin-chime', title: 'Home Chime', preset: 'chime' },
      { id: 'builtin-chuckle', title: 'Haha Laugh', preset: 'chuckle' },
    ];

    const starterIds = new Set(starters.map((s) => s.id));
    const result: SoundClipMeta[] = existing.filter((c) => !starterIds.has(c.id));

    for (let i = 0; i < starters.length; i++) {
      const s = starters[i];
      const prev = existingById.get(s.id);
      if (prev && !needsBuiltinUpgrade) {
        result.push(prev);
        continue;
      }
      const blob = synthesizeWavBlob(s.preset);
      const meta: SoundClipMeta = {
        id: s.id,
        title: s.title,
        sourceType: 'builtin',
        status: 'cached',
        byteSize: blob.size,
        mimeType: 'audio/wav',
        createdAt: prev?.createdAt ?? Date.now() + i,
      };
      const oldUrl = this.objectUrlCache.get(s.id);
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
        this.objectUrlCache.delete(s.id);
      }
      await this.adapter.putAudioBlob(s.id, blob, meta);
      result.push(meta);
    }

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(BUILTIN_VERSION_KEY, BUILTIN_AUDIO_VERSION);
      } catch {
        // Ignore storage errors
      }
    }

    return result.sort((a, b) => a.createdAt - b.createdAt);
  }

  async listClips(): Promise<SoundClipMeta[]> {
    return this.adapter.listClipMeta();
  }

  async saveClip(meta: SoundClipMeta, blob: Blob): Promise<SoundClipMeta> {
    const updated: SoundClipMeta = {
      ...meta,
      byteSize: blob.size,
      mimeType: blob.type || meta.mimeType || 'audio/mpeg',
    };
    await this.adapter.putAudioBlob(updated.id, blob, updated);
    // Invalidate previous object URL if replacing
    const prevUrl = this.objectUrlCache.get(updated.id);
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
      this.objectUrlCache.delete(updated.id);
    }
    return updated;
  }

  async savePendingOrFailedMeta(meta: SoundClipMeta): Promise<void> {
    await this.adapter.saveClipMeta(meta);
  }

  /**
   * Cache-First Rule: Checks memory object URL -> IndexedDB -> Cache Storage.
   * Never performs any network request during playback.
   */
  async getPlayableUrl(id: string): Promise<string | null> {
    const cachedUrl = this.objectUrlCache.get(id);
    if (cachedUrl) return cachedUrl;

    const blob = await this.adapter.getAudioBlob(id);
    if (!blob) return null;

    const url = URL.createObjectURL(blob);
    this.objectUrlCache.set(id, url);
    return url;
  }

  async hasCachedBlob(id: string): Promise<boolean> {
    if (this.objectUrlCache.has(id)) return true;
    const blob = await this.adapter.getAudioBlob(id);
    return blob !== null;
  }

  async deleteClip(id: string): Promise<void> {
    const url = this.objectUrlCache.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      this.objectUrlCache.delete(id);
    }
    await this.adapter.deleteAudioBlob(id);
  }

  async clearUnusedCache(usedClipIds: Set<string>): Promise<number> {
    const clips = await this.listClips();
    let removedCount = 0;
    for (const clip of clips) {
      if (!usedClipIds.has(clip.id)) {
        await this.deleteClip(clip.id);
        removedCount++;
      }
    }
    return removedCount;
  }

  async getTotalCachedBytes(): Promise<number> {
    const clips = await this.listClips();
    return clips.reduce((sum, c) => sum + (c.byteSize || 0), 0);
  }
}

export const audioCacheStore = new AudioCacheStore();
