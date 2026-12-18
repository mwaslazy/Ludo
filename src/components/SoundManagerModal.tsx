import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Shuffle,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { audioCacheStore, type SoundClipMeta } from '../audio/cacheStore';
import { downloadAndCacheMyInstantsClip, importLocalAudioFile } from '../audio/myinstants';
import {
  getReferencedClipIds,
  type SoundboardConfig,
  soundboardEngine,
  validateAndNormalizeConfig,
} from '../audio/soundboardEngine';

interface SoundManagerModalProps {
  config: SoundboardConfig;
  clips: SoundClipMeta[];
  totalCachedBytes: number;
  onUpdateConfig: (next: SoundboardConfig) => void;
  onClipsChanged: () => Promise<void>;
  onClose: () => void;
}

type TabId = 'pools' | 'pads' | 'cache' | 'apk';

export const SoundManagerModal: React.FC<SoundManagerModalProps> = ({
  config,
  clips,
  totalCachedBytes,
  onUpdateConfig,
  onClipsChanged,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('pools');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const playableClips = clips.filter(
    (c) => c.status === 'cached' || c.status === 'local'
  );

  const togglePoolItem = (pool: 'killPoolIds' | 'completePoolIds', clipId: string) => {
    const current = config[pool];
    const next = current.includes(clipId)
      ? current.filter((id) => id !== clipId)
      : [...current, clipId];
    onUpdateConfig({ ...config, [pool]: next });
  };

  const handleLocalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    let count = 0;
    for (const file of Array.from(files)) {
      await importLocalAudioFile(file);
      count++;
    }
    await onClipsChanged();
    setFeedback(`Saved ${count} local audio file${count > 1 ? 's' : ''} into offline storage.`);
    e.target.value = '';
  };

  const handleDeleteClip = async (clip: SoundClipMeta) => {
    await audioCacheStore.deleteClip(clip.id);
    const next: SoundboardConfig = {
      ...config,
      killPoolIds: config.killPoolIds.filter((id) => id !== clip.id),
      completePoolIds: config.completePoolIds.filter((id) => id !== clip.id),
      pads: config.pads.map((p) =>
        p.clipId === clip.id ? { ...p, clipId: null } : p
      ),
    };
    onUpdateConfig(next);
    await onClipsChanged();
    setFeedback(`Deleted "${clip.title}" from offline cache.`);
  };

  const handleRetryClip = async (clip: SoundClipMeta) => {
    if (!clip.mp3Url) return;
    const updated = await downloadAndCacheMyInstantsClip({
      id: clip.id,
      title: clip.title,
      pageUrl: clip.pageUrl,
      mp3Url: clip.mp3Url,
    });
    await onClipsChanged();
    setFeedback(
      updated.status === 'cached'
        ? `Cached "${updated.title}" offline.`
        : updated.errorMessage || 'Retry failed.'
    );
  };

  const handleClearUnused = async () => {
    const used = getReferencedClipIds(config);
    const removed = await audioCacheStore.clearUnusedCache(used);
    await onClipsChanged();
    setFeedback(
      removed > 0
        ? `Cleared ${removed} unused audio clip${removed > 1 ? 's' : ''} from storage.`
        : 'All cached clips are currently assigned to a pad or event pool.'
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ludo-soundboard-config.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Exported soundboard configuration JSON.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const normalized = validateAndNormalizeConfig(parsed);
      onUpdateConfig(normalized);
      setFeedback('Imported soundboard configuration JSON.');
    } catch {
      setFeedback('Invalid JSON backup file.');
    }
    e.target.value = '';
  };

  const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const renderStatusLabel = (clip: SoundClipMeta) => {
    if (clip.status === 'cached') {
      return (
        <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          Cached (Offline)
        </span>
      );
    }
    if (clip.status === 'local') {
      return (
        <span className="text-[11px] font-semibold text-sky-300 flex items-center gap-1">
          <FileAudio className="w-3.5 h-3.5" aria-hidden="true" />
          Local File
        </span>
      );
    }
    if (clip.status === 'downloading') {
      return (
        <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          Downloading...
        </span>
      );
    }
    return (
      <span className="text-[11px] font-semibold text-red-300 flex items-center gap-1">
        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
        Needs Retry
      </span>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Soundboard and Offline Cache Manager"
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#0B2E73] border border-white/20 text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/15 shrink-0">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Soundboard &amp; Offline Cache</h2>
            <p className="text-xs text-blue-200 mt-0.5 tabular-nums">
              {clips.length} clips stored · {formatBytes(totalCachedBytes)} used · Cache-first playback
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sound Manager"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(
            [
              { id: 'pools', label: 'Event Pools' },
              { id: 'pads', label: '12-Pad Editor' },
              { id: 'cache', label: 'Cache & Backup' },
              { id: 'apk', label: 'Android APK' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-blue-100 hover:bg-white/20'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {feedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#071E4F] border border-amber-400/40 text-xs text-amber-200 font-medium">
              {feedback}
            </div>
          )}

          {activeTab === 'pools' && (
            <div className="space-y-5">
              {/* Audio Settings */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="master-vol" className="text-sm font-semibold">
                    Master Volume ({Math.round(config.masterVolume * 100)}%)
                  </label>
                  <input
                    id="master-vol"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.masterVolume}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        masterVolume: parseFloat(e.target.value),
                      })
                    }
                    className="w-44 accent-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#071E4F] border border-white/10 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.useNaturalBaseSounds}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          useNaturalBaseSounds: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-amber-400"
                    />
                    <span>Use Natural Ludo Base Sounds</span>
                  </label>

                  <label className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#071E4F] border border-white/10 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.muteBotSfx}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          muteBotSfx: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-amber-400"
                    />
                    <span>Mute Bot Turn Event SFX</span>
                  </label>
                </div>
              </div>

              {/* Kill Pool */}
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-1.5">
                      <Shuffle className="w-4 h-4 text-red-400" aria-hidden="true" />
                      Kill / Capture Pool ({config.killPoolIds.length} selected)
                    </h3>
                    <p className="text-xs text-blue-200/80">
                      Shuffle-bag randomizer — never repeats the same clip back-to-back
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => soundboardEngine.triggerGameEvent('kill', config, false)}
                    className="min-h-[38px] px-3 rounded-lg bg-red-500 hover:bg-red-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Test Random Kill
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {playableClips.map((clip) => {
                    const checked = config.killPoolIds.includes(clip.id);
                    return (
                      <label
                        key={`kill-${clip.id}`}
                        className={`flex items-center justify-between gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                          checked
                            ? 'bg-red-500/20 border-red-400/60 text-white'
                            : 'bg-[#071E4F] border-white/10 text-blue-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePoolItem('killPoolIds', clip.id)}
                            className="w-4 h-4 accent-red-500 shrink-0"
                          />
                          <span className="truncate">{clip.title}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Piece Complete Pool */}
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-1.5">
                      <Shuffle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      Piece Complete (Home) Pool ({config.completePoolIds.length} selected)
                    </h3>
                    <p className="text-xs text-blue-200/80">
                      Triggers a randomized sound whenever any piece reaches center home
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => soundboardEngine.triggerGameEvent('complete', config, false)}
                    className="min-h-[38px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Test Random Home
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {playableClips.map((clip) => {
                    const checked = config.completePoolIds.includes(clip.id);
                    return (
                      <label
                        key={`comp-${clip.id}`}
                        className={`flex items-center justify-between gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-white'
                            : 'bg-[#071E4F] border-white/10 text-blue-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePoolItem('completePoolIds', clip.id)}
                            className="w-4 h-4 accent-emerald-500 shrink-0"
                          />
                          <span className="truncate">{clip.title}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pads' && (
            <div className="space-y-2.5">
              <p className="text-xs text-blue-200">
                Assign any cached MyInstants or local audio clip to the 12 top soundboard pads.
              </p>
              {config.pads.map((pad, idx) => (
                <div
                  key={pad.padIndex}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-[#071E4F] border border-white/10"
                >
                  <span
                    style={{ backgroundColor: pad.accentColor }}
                    className="w-7 h-7 rounded-lg text-xs font-bold text-white flex items-center justify-center shrink-0 tabular-nums"
                  >
                    {idx + 1}
                  </span>

                  <input
                    type="text"
                    value={pad.label}
                    maxLength={22}
                    aria-label={`Pad ${idx + 1} name`}
                    onChange={(e) => {
                      const nextPads = config.pads.map((p) =>
                        p.padIndex === idx ? { ...p, label: e.target.value } : p
                      );
                      onUpdateConfig({ ...config, pads: nextPads });
                    }}
                    className="w-28 sm:w-36 min-h-[40px] px-2.5 rounded-lg bg-[#0B2E73] border border-white/15 text-xs font-semibold text-white"
                  />

                  <select
                    value={pad.clipId || ''}
                    aria-label={`Assign audio clip to pad ${idx + 1}`}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      const matched = playableClips.find((c) => c.id === val);
                      const nextPads = config.pads.map((p) =>
                        p.padIndex === idx
                          ? {
                              ...p,
                              clipId: val,
                              label:
                                matched && p.label.startsWith('Pad ')
                                  ? matched.title.slice(0, 18)
                                  : p.label,
                            }
                          : p
                      );
                      onUpdateConfig({ ...config, pads: nextPads });
                    }}
                    className="flex-1 min-w-[140px] min-h-[40px] px-2.5 rounded-lg bg-[#0B2E73] border border-white/15 text-xs text-white"
                  >
                    <option value="">-- Unassigned (Synth Tick) --</option>
                    {playableClips.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => soundboardEngine.triggerPad(pad, config)}
                    aria-label={`Preview pad ${idx + 1}`}
                    className="min-h-[40px] min-w-[40px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'cache' && (
            <div className="space-y-4">
              {/* Storage Actions */}
              <div className="p-4 rounded-2xl bg-[#071E4F] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <HardDrive className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span className="tabular-nums">
                      Total Offline Cache: {formatBytes(totalCachedBytes)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearUnused}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                  >
                    Clear Unused Cache
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.ogg,.m4a,audio/*"
                    multiple
                    onChange={handleLocalFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Upload Local Audio (.mp3/.wav/.ogg)
                  </button>

                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Export Config (JSON)
                  </button>

                  <input
                    ref={jsonInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                  >
                    Import Config (JSON)
                  </button>
                </div>
              </div>

              {/* Cached Items List */}
              <div className="space-y-2">
                {clips.map((clip) => (
                  <div
                    key={clip.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#071E4F] border border-white/10"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{clip.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        {renderStatusLabel(clip)}
                        <span className="text-blue-300/60" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[11px] text-blue-200 tabular-nums">
                          {formatBytes(clip.byteSize)}
                        </span>
                      </div>
                      {clip.errorMessage && (
                        <p className="text-[11px] text-red-300 mt-1">{clip.errorMessage}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {clip.status === 'needs_retry' && clip.mp3Url && (
                        <button
                          type="button"
                          onClick={() => handleRetryClip(clip)}
                          aria-label={`Retry downloading ${clip.title}`}
                          className="min-h-[40px] px-2.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}

                      {(clip.status === 'cached' || clip.status === 'local') && (
                        <button
                          type="button"
                          onClick={() =>
                            soundboardEngine.playCachedClip(clip.id, config.masterVolume)
                          }
                          aria-label={`Preview ${clip.title}`}
                          className="min-h-[40px] min-w-[40px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteClip(clip)}
                        aria-label={`Delete ${clip.title}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-200 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'apk' && (
            <div className="space-y-3 text-xs text-blue-100 leading-relaxed">
              <div className="p-4 rounded-2xl bg-[#071E4F] border border-white/10 space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  Capacitor Android APK Build Guide
                </h3>
                <p>
                  This web app uses a modular <code className="text-amber-300">AudioStorageAdapter</code>{' '}
                  in <code className="text-amber-300">src/audio/cacheStore.ts</code> so downloaded
                  MyInstants clips persist in IndexedDB + Cache Storage on web, or Android app-private
                  storage via <code className="text-amber-300">@capacitor/filesystem</code>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#071E4F] border border-white/10 space-y-2">
                <h4 className="font-bold text-white">1. Install Capacitor &amp; Build Web Bundle</h4>
                <pre className="p-3 rounded-xl bg-[#041233] text-emerald-300 font-mono text-[11px] overflow-x-auto">
{`npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/filesystem
npx cap init "Ludo Soundboard" "com.personal.ludosoundboard" --web-dir dist
npx cap add android`}
                </pre>
              </div>

              <div className="p-4 rounded-2xl bg-[#071E4F] border border-white/10 space-y-2">
                <h4 className="font-bold text-white">
                  2. Android Permissions &amp; Network Config
                </h4>
                <p>
                  In <code className="text-amber-300">android/app/src/main/AndroidManifest.xml</code>,
                  ensure these permissions are present for initial MyInstants downloads:
                </p>
                <pre className="p-3 rounded-xl bg-[#041233] text-emerald-300 font-mono text-[11px] overflow-x-auto">
{`<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />`}
                </pre>
                <p>
                  In <code className="text-amber-300">capacitor.config.ts</code>, enable{' '}
                  <code className="text-amber-300">CapacitorHttp: &#123; enabled: true &#125;</code> so
                  native Android fetches bypass WebView CORS, and keep{' '}
                  <code className="text-amber-300">androidScheme: &apos;https&apos;</code> so IndexedDB
                  and Cache Storage remain intact across app restarts and APK updates.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#071E4F] border border-white/10 space-y-2">
                <h4 className="font-bold text-white">3. Build Signed / Debug APK</h4>
                <pre className="p-3 rounded-xl bg-[#041233] text-emerald-300 font-mono text-[11px] overflow-x-auto">
{`npx cap sync android
cd android && ./gradlew assembleDebug`}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
