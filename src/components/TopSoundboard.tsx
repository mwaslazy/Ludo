import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Play,
  Search,
  Shuffle,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { type SoundClipMeta } from '../audio/cacheStore';
import {
  downloadAndCacheMyInstantsClip,
  type MyInstantsSearchItem,
  parseMyInstantsInput,
  resolveMyInstantsUrl,
  searchMyInstantsEffects,
} from '../audio/myinstants';
import {
  buildTwelveSoundPads,
  type PadDisplayMode,
  type SoundboardConfig,
  soundboardEngine,
  type SoundPadBinding,
} from '../audio/soundboardEngine';

interface TopSoundboardProps {
  config: SoundboardConfig;
  clips: SoundClipMeta[];
  activePadIndex: number | null;
  onTriggerPad: (pad: SoundPadBinding) => void;
  onUpdateConfig: (next: SoundboardConfig) => void;
  onClipsChanged: () => Promise<void>;
  onOpenManager: () => void;
}

export const TopSoundboard: React.FC<TopSoundboardProps> = ({
  config,
  clips,
  activePadIndex,
  onTriggerPad,
  onUpdateConfig,
  onClipsChanged,
  onOpenManager,
}) => {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<MyInstantsSearchItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [randomSeed, setRandomSeed] = useState(1);

  const searchFormRef = useRef<HTMLFormElement>(null);
  const searchDrawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (searchFormRef.current?.contains(target)) return;
      if (searchDrawerRef.current?.contains(target)) return;
      setDrawerOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen]);

  const cachedByMp3OrId = new Map<string, SoundClipMeta>();
  for (const c of clips) {
    if (c.status === 'cached' || c.status === 'local') {
      cachedByMp3OrId.set(c.id, c);
      if (c.mp3Url) cachedByMp3OrId.set(c.mp3Url, c);
    }
  }

  const displayMode: PadDisplayMode = config.padDisplayMode || 'most_used';
  const orderedPads = buildTwelveSoundPads(config, clips, randomSeed);

  const handleSelectMode = (mode: PadDisplayMode) => {
    if (mode === 'random') {
      setRandomSeed((s) => s + 1);
    }
    if (displayMode !== mode) {
      onUpdateConfig({
        ...config,
        padDisplayMode: mode,
        sortByMostUsed: mode === 'most_used',
      });
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseMyInstantsInput(query);
    setStatusMessage(null);
    setDrawerOpen(true);

    if (parsed.kind === 'invalid_url') {
      setStatusMessage(parsed.reason);
      setResults([]);
      return;
    }

    setSearching(true);
    try {
      if (parsed.kind === 'myinstants_page' || parsed.kind === 'direct_audio') {
        const resolved = await resolveMyInstantsUrl(parsed.url);
        setResults([{ ...resolved, color: '#2563EB' }]);
        setStatusMessage('Resolved MyInstants link. Tap Cache to save offline.');
      } else {
        const data = await searchMyInstantsEffects(parsed.query);
        setResults(data.results);
        if (data.source === 'catalog-fallback') {
          setStatusMessage('Showing offline-ready MyInstants starter effects.');
        }
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleImport = async (item: MyInstantsSearchItem) => {
    setImportingId(item.id);
    setStatusMessage(null);
    const saved = await downloadAndCacheMyInstantsClip(item);
    await onClipsChanged();
    setImportingId(null);

    if (saved.status === 'cached') {
      setStatusMessage(`Cached "${saved.title}" offline! Switch to Newest or Assign in Pools.`);
    } else {
      setStatusMessage(saved.errorMessage || 'Download failed — retry or upload a local file.');
    }
  };

  const handlePreviewSearchItem = async (item: MyInstantsSearchItem) => {
    if (previewingId === item.id) {
      soundboardEngine.stopActiveAudio();
      setPreviewingId(null);
      return;
    }

    const volume = config.masterVolume > 0.01 ? config.masterVolume : 0.85;
    setPreviewingId(item.id);
    const clearIfSame = () => {
      setPreviewingId((curr) => (curr === item.id ? null : curr));
    };

    const cachedClip = cachedByMp3OrId.get(item.mp3Url) || cachedByMp3OrId.get(item.id);
    if (cachedClip) {
      const ok = await soundboardEngine.playCachedClip(cachedClip.id, volume, clearIfSame);
      if (!ok) clearIfSame();
      return;
    }

    const proxyUrl = `/api/myinstants/audio?url=${encodeURIComponent(item.mp3Url)}`;
    const ok = await soundboardEngine.playUrl(proxyUrl, volume, clearIfSame);
    if (!ok) {
      setStatusMessage(`Could not stream "${item.title}" directly. Try clicking Cache or upload a local file.`);
      clearIfSame();
    }
  };

  return (
    <section
      aria-label="Top Soundboard"
      className="w-full rounded-xl p-[2px] bg-gradient-to-b from-[#60A5FA]/70 via-[#2563EB]/60 to-[#1E3A8A]/80 shadow-[0_6px_22px_rgba(2,10,36,0.5)]"
    >
      <div className="rounded-[10px] bg-gradient-to-b from-[#1346A8] to-[#0A296E] p-1.5 sm:p-3">
        {/* Search Effects Bar */}
        <form ref={searchFormRef} onSubmit={handleSearchSubmit} className="flex items-center gap-1.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-blue-200 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search Effects or paste MyInstants link"
              placeholder="Search MyInstants or paste link..."
              className="w-full h-[34px] sm:h-[42px] pl-8 pr-2.5 rounded-lg bg-[#071E52] border border-[#60A5FA]/35 text-xs sm:text-sm text-white placeholder:text-blue-200/65 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <button
            type="submit"
            className="h-[34px] sm:h-[42px] px-2.5 sm:px-3 rounded-lg bg-gradient-to-b from-[#FDE047] to-[#EAB308] hover:from-[#FEF08A] hover:to-[#FACC15] border border-amber-200 text-slate-950 font-extrabold text-xs whitespace-nowrap shrink-0 shadow-md transition-transform active:scale-95 cursor-pointer"
          >
            Search Effects
          </button>
        </form>

        {/* 12-Button Mode Switcher (Most Used / Newest / Random) & Pools Toggle */}
        <div className="mt-1 flex items-center justify-between gap-1.5">
          <div
            role="group"
            aria-label="12 sound button mode"
            className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#061A47] border border-white/15 min-w-0 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => handleSelectMode('most_used')}
              className={`min-h-[24px] sm:min-h-[28px] px-1.5 sm:px-2 rounded text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                displayMode === 'most_used'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              Most Used
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode('newest')}
              aria-label="Newly downloaded sound effects"
              className={`min-h-[24px] sm:min-h-[28px] px-1.5 sm:px-2 rounded text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                displayMode === 'newest'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode('random')}
              aria-label="Randomised 12 sound effects"
              className={`min-h-[24px] sm:min-h-[28px] px-1.5 sm:px-2 rounded text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                displayMode === 'random'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Shuffle className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              Random
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenManager}
            aria-label="Open Sound Manager and Event Pools"
            className="min-h-[24px] sm:min-h-[30px] px-2 rounded-md bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[10px] sm:text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3 text-amber-300" aria-hidden="true" />
            Manage Pools
          </button>
        </div>

        {/* Expandable Search Results Drawer */}
        {drawerOpen && (
          <div
            ref={searchDrawerRef}
            data-testid="search-results-drawer"
            className="mt-2 rounded-lg bg-[#061C49] border border-white/20 p-2"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-blue-100">
                MyInstants Effects {results.length > 0 ? `(${results.length})` : ''}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Search Effects results"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusMessage && (
              <p className="text-xs text-amber-200 mb-2">{statusMessage}</p>
            )}

            {searching ? (
              <div className="flex items-center gap-2 py-3 justify-center text-xs text-blue-200">
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching MyInstants...
              </div>
            ) : results.length === 0 ? (
              <p className="text-xs text-blue-200/75 py-2">
                Enter a sound name like &quot;vine boom&quot;, &quot;airhorn&quot;, or paste a MyInstants URL.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {results.map((item) => {
                  const isCached = cachedByMp3OrId.has(item.mp3Url) || cachedByMp3OrId.has(item.id);
                  const isDownloading = importingId === item.id;
                  const isPlaying = previewingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white/8 border border-white/15"
                    >
                      <button
                        type="button"
                        onClick={() => void handlePreviewSearchItem(item)}
                        aria-label={isPlaying ? `Stop ${item.title}` : `Play ${item.title}`}
                        className={`min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isPlaying
                            ? 'bg-amber-400 text-slate-950 shadow-xs'
                            : 'bg-white/12 hover:bg-white/25 text-white'
                        }`}
                      >
                        {isPlaying ? (
                          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        )}
                      </button>

                      <span className="text-xs font-medium text-white truncate flex-1 min-w-0">
                        {item.title}
                      </span>

                      {isCached ? (
                        <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0 px-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Cached
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleImport(item)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 disabled:opacity-60 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isDownloading ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Download className="w-3 h-3" />
                          )}
                          {isDownloading ? 'Saving...' : 'Cache'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 12-Button Most-Used Arcade Soundboard Grid */}
        <div
          data-testid="soundboard-pad-grid"
          className="mt-1 grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-3 gap-1 sm:gap-1.5"
        >
          {orderedPads.map((pad, slotIndex) => {
            const boundClip = pad.clipId
              ? clips.find((c) => c.id === pad.clipId)
              : null;
            const isActive = activePadIndex === pad.padIndex;
            const isReady = !!boundClip && (boundClip.status === 'cached' || boundClip.status === 'local');
            const plays = pad.clipId ? (config.usageCounts[pad.clipId] ?? 0) : 0;

            return (
              <button
                key={`${pad.clipId ?? 'empty'}-${slotIndex}`}
                type="button"
                onClick={() => onTriggerPad(pad)}
                aria-label={`Play sound pad ${slotIndex + 1}: ${pad.label}`}
                style={{
                  borderColor: isActive ? '#FFFFFF' : `${pad.accentColor}95`,
                  background: isActive
                    ? pad.accentColor
                    : `linear-gradient(180deg, ${pad.accentColor}44 0%, #0E3585 100%)`,
                }}
                className={`min-h-[32px] sm:min-h-[42px] px-1.5 py-0.5 sm:py-1 rounded-lg border text-left transition-transform active:scale-95 flex flex-col justify-between shadow-xs cursor-pointer ${
                  isActive ? 'scale-[1.03] shadow-[0_0_12px_rgba(255,255,255,0.45)]' : 'hover:brightness-110'
                } ${!isReady && !isActive ? 'opacity-70' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    style={{ backgroundColor: pad.accentColor }}
                    className="w-2.5 h-1 rounded-xs shrink-0"
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-0.5 text-[9px] sm:text-[10px] font-mono font-bold tabular-nums text-white/85 leading-none">
                    {plays > 0 ? plays : ''}
                    <Volume2
                      className={`w-2.5 h-2.5 shrink-0 ${isReady ? 'opacity-90' : 'opacity-40'}`}
                      aria-hidden="true"
                    />
                  </span>
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold leading-tight text-white truncate w-full">
                  {pad.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
