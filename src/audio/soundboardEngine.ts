import { audioCacheStore, type SoundClipMeta } from './cacheStore';
import { naturalLudoAudio } from './naturalLudoAudio';

export type PadDisplayMode = 'most_used' | 'newest' | 'random';

export interface SoundPadBinding {
  padIndex: number; // 0..11
  label: string;
  clipId: string | null;
  accentColor: string;
}

export interface SoundboardConfig {
  version: number;
  masterVolume: number; // 0..1
  useNaturalBaseSounds: boolean;
  muteBotSfx: boolean;
  sortByMostUsed: boolean;
  padDisplayMode: PadDisplayMode;
  usageCounts: Record<string, number>;
  killPoolIds: string[];
  completePoolIds: string[];
  pads: SoundPadBinding[];
}

export type PoolEventType = 'kill' | 'complete';

export const PAD_ACCENT_COLORS = [
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#16A34A',
  '#0D9488',
  '#2563EB',
  '#4F46E5',
  '#9333EA',
  '#DB2777',
  '#0284C7',
  '#059669',
  '#CA8A04',
];

export const DEFAULT_SOUNDBOARD_CONFIG: SoundboardConfig = {
  version: 2,
  masterVolume: 0.85,
  useNaturalBaseSounds: true,
  muteBotSfx: false,
  sortByMostUsed: true,
  padDisplayMode: 'most_used',
  usageCounts: {
    'builtin-boom': 24,
    'builtin-bonk': 21,
    'builtin-bruh': 19,
    'builtin-airhorn': 17,
    'builtin-tada': 15,
    'builtin-oof': 13,
    'builtin-yeet': 11,
    'builtin-rimshot': 9,
    'builtin-victory': 8,
    'builtin-alert': 6,
    'builtin-chime': 5,
    'builtin-chuckle': 4,
  },
  killPoolIds: ['builtin-boom', 'builtin-bonk', 'builtin-bruh', 'builtin-oof'],
  completePoolIds: ['builtin-tada', 'builtin-victory', 'builtin-chime', 'builtin-airhorn'],
  pads: [
    { padIndex: 0, label: 'Vine Boom', clipId: 'builtin-boom', accentColor: PAD_ACCENT_COLORS[0] },
    { padIndex: 1, label: 'Bonk!', clipId: 'builtin-bonk', accentColor: PAD_ACCENT_COLORS[1] },
    { padIndex: 2, label: 'Bruh Drop', clipId: 'builtin-bruh', accentColor: PAD_ACCENT_COLORS[2] },
    { padIndex: 3, label: 'Airhorn', clipId: 'builtin-airhorn', accentColor: PAD_ACCENT_COLORS[3] },
    { padIndex: 4, label: 'Ta-Da!', clipId: 'builtin-tada', accentColor: PAD_ACCENT_COLORS[4] },
    { padIndex: 5, label: 'Classic Oof', clipId: 'builtin-oof', accentColor: PAD_ACCENT_COLORS[5] },
    { padIndex: 6, label: 'Yeet!', clipId: 'builtin-yeet', accentColor: PAD_ACCENT_COLORS[6] },
    { padIndex: 7, label: 'Ba Dum Tss', clipId: 'builtin-rimshot', accentColor: PAD_ACCENT_COLORS[7] },
    { padIndex: 8, label: 'Victory', clipId: 'builtin-victory', accentColor: PAD_ACCENT_COLORS[8] },
    { padIndex: 9, label: 'Clutch Alert', clipId: 'builtin-alert', accentColor: PAD_ACCENT_COLORS[9] },
    { padIndex: 10, label: 'Home Chime', clipId: 'builtin-chime', accentColor: PAD_ACCENT_COLORS[10] },
    { padIndex: 11, label: 'Haha Laugh', clipId: 'builtin-chuckle', accentColor: PAD_ACCENT_COLORS[11] },
  ],
};

const CONFIG_STORAGE_KEY = 'ludo_soundboard_config_v1';

/**
 * Pure shuffle-bag randomizer with last-played guard.
 * Guarantees no back-to-back repeats whenever poolIds.length >= 2.
 */
export class ShuffleBagRandomizer {
  private bags: Record<PoolEventType, string[]> = {
    kill: [],
    complete: [],
  };
  private lastPlayed: Record<PoolEventType, string | null> = {
    kill: null,
    complete: null,
  };

  next(
    poolType: PoolEventType,
    poolIds: string[],
    rng: () => number = Math.random
  ): string | null {
    if (poolIds.length === 0) return null;
    if (poolIds.length === 1) {
      this.lastPlayed[poolType] = poolIds[0];
      return poolIds[0];
    }

    // Filter bag to valid IDs still present in poolIds
    const validSet = new Set(poolIds);
    let bag = this.bags[poolType].filter((id) => validSet.has(id));

    if (bag.length === 0) {
      bag = [...poolIds];
      // Fisher-Yates shuffle
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      // Prevent back-to-back repeat across bag refills
      const last = this.lastPlayed[poolType];
      if (last && bag[0] === last && bag.length > 1) {
        const swapIdx = 1 + Math.floor(rng() * (bag.length - 1));
        const tmp = bag[0];
        bag[0] = bag[swapIdx];
        bag[swapIdx] = tmp;
      }
    }

    const picked = bag.shift()!;
    this.bags[poolType] = bag;
    this.lastPlayed[poolType] = picked;
    return picked;
  }

  reset(poolType?: PoolEventType) {
    if (poolType) {
      this.bags[poolType] = [];
      this.lastPlayed[poolType] = null;
    } else {
      this.bags = { kill: [], complete: [] };
      this.lastPlayed = { kill: null, complete: null };
    }
  }
}

export function loadSoundboardConfig(): SoundboardConfig {
  if (typeof localStorage === 'undefined') return structuredClone(DEFAULT_SOUNDBOARD_CONFIG);
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SOUNDBOARD_CONFIG);
    const parsed = JSON.parse(raw) as Partial<SoundboardConfig>;
    return validateAndNormalizeConfig(parsed);
  } catch {
    return structuredClone(DEFAULT_SOUNDBOARD_CONFIG);
  }
}

export function saveSoundboardConfig(config: SoundboardConfig): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function validateAndNormalizeConfig(
  raw: Partial<SoundboardConfig>
): SoundboardConfig {
  const base = structuredClone(DEFAULT_SOUNDBOARD_CONFIG);
  const isV1Upgrade = !raw.version || raw.version < 2;

  const pads: SoundPadBinding[] = base.pads.map((defPad, i) => {
    const incoming = Array.isArray(raw.pads) ? raw.pads[i] : undefined;
    // Upgrade legacy unassigned default pads 7..12 to the new 12 most-used starter pads
    const shouldUseDefaultForUnassigned =
      isV1Upgrade && incoming && incoming.clipId === null && incoming.label.startsWith('Pad ');
    if (shouldUseDefaultForUnassigned) {
      return defPad;
    }
    return {
      padIndex: i,
      label:
        incoming && typeof incoming.label === 'string' && incoming.label.trim()
          ? incoming.label.trim().slice(0, 24)
          : defPad.label,
      clipId: incoming && (typeof incoming.clipId === 'string' || incoming.clipId === null)
        ? incoming.clipId
        : defPad.clipId,
      accentColor:
        incoming && typeof incoming.accentColor === 'string'
          ? incoming.accentColor
          : defPad.accentColor,
    };
  });

  const usageCounts: Record<string, number> = { ...base.usageCounts };
  if (raw.usageCounts && typeof raw.usageCounts === 'object') {
    for (const [k, v] of Object.entries(raw.usageCounts)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        usageCounts[k] = v;
      }
    }
  }

  return {
    version: 2,
    masterVolume:
      typeof raw.masterVolume === 'number'
        ? Math.max(0, Math.min(1, raw.masterVolume))
        : base.masterVolume,
    useNaturalBaseSounds:
      typeof raw.useNaturalBaseSounds === 'boolean'
        ? raw.useNaturalBaseSounds
        : base.useNaturalBaseSounds,
    muteBotSfx:
      typeof raw.muteBotSfx === 'boolean' ? raw.muteBotSfx : base.muteBotSfx,
    sortByMostUsed:
      typeof raw.sortByMostUsed === 'boolean' ? raw.sortByMostUsed : true,
    padDisplayMode:
      raw.padDisplayMode === 'newest' ||
      raw.padDisplayMode === 'random' ||
      raw.padDisplayMode === 'most_used'
        ? raw.padDisplayMode
        : raw.sortByMostUsed === false
        ? 'newest'
        : 'most_used',
    usageCounts,
    killPoolIds: Array.isArray(raw.killPoolIds)
      ? raw.killPoolIds.filter((x): x is string => typeof x === 'string')
      : base.killPoolIds,
    completePoolIds: Array.isArray(raw.completePoolIds)
      ? raw.completePoolIds.filter((x): x is string => typeof x === 'string')
      : base.completePoolIds,
    pads,
  };
}

export function getSortedPadsByUsage(config: SoundboardConfig): SoundPadBinding[] {
  if (!config.sortByMostUsed) return config.pads;
  return [...config.pads].sort((a, b) => {
    const countA = a.clipId ? (config.usageCounts[a.clipId] ?? 0) : -1;
    const countB = b.clipId ? (config.usageCounts[b.clipId] ?? 0) : -1;
    if (countB !== countA) return countB - countA;
    return a.padIndex - b.padIndex;
  });
}

function seededPrng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Builds the 12 top soundboard buttons from all cached/local clips + custom pad bindings,
 * supporting 'most_used', 'newest' (newly downloaded first), and 'random' (shuffled 12).
 */
export function buildTwelveSoundPads(
  config: SoundboardConfig,
  clips: SoundClipMeta[],
  randomSeed = 1
): SoundPadBinding[] {
  const mode: PadDisplayMode = config.padDisplayMode || 'most_used';
  const readyClips = clips.filter(
    (c) => c.status === 'cached' || c.status === 'local'
  );

  // Fallback to static pad order before clips finish loading from IndexedDB
  if (readyClips.length === 0) {
    if (mode === 'random') {
      const copy = [...config.pads];
      const rng = seededPrng(randomSeed);
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, 12);
    }
    return getSortedPadsByUsage(config);
  }

  const boundPadByClipId = new Map<string, SoundPadBinding>();
  for (const pad of config.pads) {
    if (pad.clipId && !boundPadByClipId.has(pad.clipId)) {
      boundPadByClipId.set(pad.clipId, pad);
    }
  }

  const candidates = readyClips.map((clip, idx) => {
    const bound = boundPadByClipId.get(clip.id);
    return {
      clip,
      usage: config.usageCounts[clip.id] ?? 0,
      isUserAdded: clip.sourceType === 'myinstants' || clip.sourceType === 'local',
      padIndex: bound ? bound.padIndex : 100 + idx,
      label: bound ? bound.label : clip.title.slice(0, 22),
      accentColor: bound
        ? bound.accentColor
        : PAD_ACCENT_COLORS[idx % PAD_ACCENT_COLORS.length],
    };
  });

  if (mode === 'newest') {
    candidates.sort((a, b) => {
      if (a.isUserAdded !== b.isUserAdded) {
        return a.isUserAdded ? -1 : 1;
      }
      if (b.clip.createdAt !== a.clip.createdAt) {
        return b.clip.createdAt - a.clip.createdAt;
      }
      return a.padIndex - b.padIndex;
    });
  } else if (mode === 'random') {
    const rng = seededPrng(randomSeed);
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
  } else {
    candidates.sort((a, b) => {
      if (b.usage !== a.usage) return b.usage - a.usage;
      return a.padIndex - b.padIndex;
    });
  }

  const picked: SoundPadBinding[] = candidates.slice(0, 12).map((item, slotIdx) => ({
    padIndex: item.padIndex < 12 ? item.padIndex : slotIdx,
    label: item.label,
    clipId: item.clip.id,
    accentColor: item.accentColor,
  }));

  // Ensure always 12 buttons if fewer than 12 ready clips exist
  if (picked.length < 12) {
    const usedClipIds = new Set(picked.map((p) => p.clipId));
    for (const fallbackPad of config.pads) {
      if (picked.length >= 12) break;
      if (!fallbackPad.clipId || !usedClipIds.has(fallbackPad.clipId)) {
        picked.push(fallbackPad);
      }
    }
  }

  return picked;
}

export function incrementUsageCount(
  config: SoundboardConfig,
  clipId: string | null
): SoundboardConfig {
  if (!clipId) return config;
  return {
    ...config,
    usageCounts: {
      ...config.usageCounts,
      [clipId]: (config.usageCounts[clipId] ?? 0) + 1,
    },
  };
}

export function getReferencedClipIds(config: SoundboardConfig): Set<string> {
  const ids = new Set<string>();
  for (const id of config.killPoolIds) ids.add(id);
  for (const id of config.completePoolIds) ids.add(id);
  for (const pad of config.pads) {
    if (pad.clipId) ids.add(pad.clipId);
  }
  return ids;
}

export class SoundboardEngine {
  private randomizer = new ShuffleBagRandomizer();
  private activeAudio: HTMLAudioElement | null = null;

  stopActiveAudio() {
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio = null;
    }
  }

  async playUrl(url: string, volume: number, onEnded?: () => void): Promise<boolean> {
    if (volume <= 0.01) return false;
    try {
      this.stopActiveAudio();
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      if (onEnded) {
        audio.addEventListener('ended', onEnded, { once: true });
        audio.addEventListener('error', onEnded, { once: true });
      }
      this.activeAudio = audio;
      await audio.play();
      return true;
    } catch {
      onEnded?.();
      return false;
    }
  }

  async playCachedClip(
    clipId: string,
    volume: number,
    onEnded?: () => void
  ): Promise<boolean> {
    if (volume <= 0.01) return false;
    const url = await audioCacheStore.getPlayableUrl(clipId);
    if (!url) return false;
    return this.playUrl(url, volume, onEnded);
  }

  async triggerPad(
    pad: SoundPadBinding,
    config: SoundboardConfig
  ): Promise<{ played: boolean; fallbackUsed: boolean }> {
    naturalLudoAudio.setVolume(config.masterVolume);
    if (pad.clipId) {
      const ok = await this.playCachedClip(pad.clipId, config.masterVolume);
      if (ok) return { played: true, fallbackUsed: false };
    }
    naturalLudoAudio.playSynthCue('tick');
    return { played: false, fallbackUsed: true };
  }

  async triggerGameEvent(
    eventType: PoolEventType,
    config: SoundboardConfig,
    isBotTurn: boolean
  ): Promise<string | null> {
    if (isBotTurn && config.muteBotSfx) return null;
    naturalLudoAudio.setVolume(config.masterVolume);

    const pool = eventType === 'kill' ? config.killPoolIds : config.completePoolIds;
    const pickedId = this.randomizer.next(eventType, pool);

    if (pickedId) {
      const ok = await this.playCachedClip(pickedId, config.masterVolume);
      if (ok) return pickedId;
    }

    // Automatic fallback to natural Ludo sound if custom/cached clip is missing or pool is empty
    if (config.useNaturalBaseSounds || !pickedId) {
      if (eventType === 'kill') {
        naturalLudoAudio.playCaptureThud();
      } else {
        naturalLudoAudio.playHomeEntry();
      }
    }
    return null;
  }
}

export const soundboardEngine = new SoundboardEngine();
