import { audioCacheStore, type SoundClipMeta } from './cacheStore';

export interface MyInstantsSearchItem {
  id: string;
  title: string;
  pageUrl: string;
  mp3Url: string;
  color: string;
}

export type ParsedInputKind =
  | { kind: 'myinstants_page'; url: string }
  | { kind: 'direct_audio'; url: string }
  | { kind: 'search_query'; query: string }
  | { kind: 'invalid_url'; reason: string };

export function parseMyInstantsInput(rawInput: string): ParsedInputKind {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'search_query', query: '' };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (/\.(mp3|wav|ogg)(\?.*)?$/i.test(parsed.pathname)) {
        if (host === 'myinstants.com' || host.endsWith('.myinstants.com')) {
          return { kind: 'direct_audio', url: parsed.toString() };
        }
        return {
          kind: 'invalid_url',
          reason: 'Direct links are restricted to myinstants.com audio files. Use Local File Upload for other files.',
        };
      }
      if (host === 'myinstants.com' || host.endsWith('.myinstants.com')) {
        return { kind: 'myinstants_page', url: parsed.toString() };
      }
      return {
        kind: 'invalid_url',
        reason: 'Please enter a MyInstants link (myinstants.com) or search by sound name.',
      };
    } catch {
      return { kind: 'invalid_url', reason: 'Malformed URL.' };
    }
  }

  return { kind: 'search_query', query: trimmed };
}

export async function searchMyInstantsEffects(
  query: string
): Promise<{ results: MyInstantsSearchItem[]; source: string }> {
  const res = await fetch(`/api/myinstants/search?q=${encodeURIComponent(query.trim())}`);
  if (!res.ok) {
    throw new Error(`Search failed (${res.status})`);
  }
  return res.json();
}

export async function resolveMyInstantsUrl(
  url: string
): Promise<MyInstantsSearchItem> {
  const res = await fetch(`/api/myinstants/resolve?url=${encodeURIComponent(url.trim())}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Resolve failed (${res.status})`);
  }
  return data;
}

/**
 * Downloads a MyInstants audio clip ONCE via the CORS-safe backend proxy (or direct in Capacitor)
 * and persists it into IndexedDB + Cache Storage. If already cached, returns immediately without network.
 */
export async function downloadAndCacheMyInstantsClip(
  item: { id: string; title: string; pageUrl?: string; mp3Url: string },
  onProgress?: (meta: SoundClipMeta) => void
): Promise<SoundClipMeta> {
  const existingClips = await audioCacheStore.listClips();
  const already = existingClips.find(
    (c) =>
      (c.id === item.id || (c.mp3Url && c.mp3Url === item.mp3Url)) &&
      (c.status === 'cached' || c.status === 'local')
  );
  if (already && (await audioCacheStore.hasCachedBlob(already.id))) {
    return already;
  }

  const downloadingMeta: SoundClipMeta = {
    id: item.id,
    title: item.title,
    sourceType: 'myinstants',
    pageUrl: item.pageUrl,
    mp3Url: item.mp3Url,
    status: 'downloading',
    byteSize: 0,
    mimeType: 'audio/mpeg',
    createdAt: Date.now(),
  };
  await audioCacheStore.savePendingOrFailedMeta(downloadingMeta);
  onProgress?.(downloadingMeta);

  try {
    // Use local CORS-safe Express proxy first; if running in native Capacitor shell without proxy, direct fetch is fallback
    const proxyEndpoint = `/api/myinstants/audio?url=${encodeURIComponent(item.mp3Url)}`;
    let response = await fetch(proxyEndpoint);
    if (!response.ok) {
      // Attempt direct fetch (works in Capacitor native WebView with CORS/native HTTP)
      response = await fetch(item.mp3Url).catch(() => response);
    }

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} — remote audio blocked or unavailable. Use Local File Upload as offline fallback.`
      );
    }

    const blob = await response.blob();
    if (!blob || blob.size < 128) {
      throw new Error('Downloaded file was empty or invalid audio.');
    }

    const cachedMeta = await audioCacheStore.saveClip(
      {
        ...downloadingMeta,
        status: 'cached',
        errorMessage: undefined,
      },
      blob
    );
    onProgress?.(cachedMeta);
    return cachedMeta;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Download failed (CORS or offline). Retry when online or pick a local file.';
    const failedMeta: SoundClipMeta = {
      ...downloadingMeta,
      status: 'needs_retry',
      errorMessage: message,
    };
    await audioCacheStore.savePendingOrFailedMeta(failedMeta);
    onProgress?.(failedMeta);
    return failedMeta;
  }
}

export async function importLocalAudioFile(file: File): Promise<SoundClipMeta> {
  const cleanTitle = file.name.replace(/\.(mp3|wav|ogg|m4a|webm)$/i, '').replace(/[-_]+/g, ' ').trim();
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const meta: SoundClipMeta = {
    id,
    title: cleanTitle || 'Local Sound',
    sourceType: 'local',
    status: 'local',
    byteSize: file.size,
    mimeType: file.type || 'audio/mpeg',
    createdAt: Date.now(),
  };
  return audioCacheStore.saveClip(meta, file);
}
