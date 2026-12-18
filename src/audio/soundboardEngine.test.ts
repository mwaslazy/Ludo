import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTwelveSoundPads,
  DEFAULT_SOUNDBOARD_CONFIG,
  getReferencedClipIds,
  getSortedPadsByUsage,
  incrementUsageCount,
  ShuffleBagRandomizer,
  validateAndNormalizeConfig,
} from './soundboardEngine';
import type { SoundClipMeta } from './cacheStore';
import { type StarterWavPreset, synthesizeWavBlob } from './naturalLudoAudio';

test('shuffle-bag randomizer returns null on empty pool and single item on size 1', () => {
  const bag = new ShuffleBagRandomizer();
  assert.equal(bag.next('kill', []), null);
  assert.equal(bag.next('kill', ['only-one']), 'only-one');
  assert.equal(bag.next('kill', ['only-one']), 'only-one');
});

test('shuffle-bag randomizer guarantees zero back-to-back repeats for pool size >= 2', () => {
  const bag = new ShuffleBagRandomizer();
  const pool = ['clip-a', 'clip-b'];
  let prev = bag.next('kill', pool);
  for (let i = 0; i < 40; i++) {
    const curr = bag.next('kill', pool);
    assert.notEqual(curr, prev, `Repeated clip back-to-back at step ${i}`);
    prev = curr;
  }

  // Test with 3-item pool across multiple bag cycles
  const pool3 = ['x', 'y', 'z'];
  let prev3 = bag.next('complete', pool3);
  for (let i = 0; i < 50; i++) {
    const curr = bag.next('complete', pool3);
    assert.notEqual(curr, prev3, `Repeated 3-pool clip back-to-back at step ${i}`);
    prev3 = curr;
  }
});

test('validateAndNormalizeConfig safely normalizes partial/corrupt JSON backups', () => {
  const normalized = validateAndNormalizeConfig({
    masterVolume: 2.5,
    muteBotSfx: true,
    killPoolIds: ['k1', 123 as unknown as string],
    pads: [{ padIndex: 0, label: '  Vine Boom  ', clipId: 'k1', accentColor: '#FF0000' }],
  });

  assert.equal(normalized.masterVolume, 1);
  assert.equal(normalized.muteBotSfx, true);
  assert.deepEqual(normalized.killPoolIds, ['k1']);
  assert.equal(normalized.pads.length, 12);
  assert.equal(normalized.pads[0].label, 'Vine Boom');
  assert.equal(normalized.pads[1].label, DEFAULT_SOUNDBOARD_CONFIG.pads[1].label);
  assert.equal(normalized.padDisplayMode, 'most_used');
});

test('getReferencedClipIds collects all pool and pad clip IDs', () => {
  const refs = getReferencedClipIds(DEFAULT_SOUNDBOARD_CONFIG);
  assert.equal(refs.has('builtin-boom'), true);
  assert.equal(refs.has('builtin-tada'), true);
  assert.equal(refs.has('builtin-alert'), true);
});

test('getSortedPadsByUsage orders 12 pads by highest usage count and incrementUsageCount updates counts', () => {
  let cfg = structuredClone(DEFAULT_SOUNDBOARD_CONFIG);
  for (let i = 0; i < 30; i++) {
    cfg = incrementUsageCount(cfg, 'builtin-chuckle');
  }
  const sorted = getSortedPadsByUsage(cfg);
  assert.equal(sorted.length, 12);
  assert.equal(sorted[0].clipId, 'builtin-chuckle');
});

test('buildTwelveSoundPads switches cleanly between most_used, newest, and random modes', () => {
  const baseClips: SoundClipMeta[] = DEFAULT_SOUNDBOARD_CONFIG.pads.map((p, idx) => ({
    id: p.clipId!,
    title: p.label,
    sourceType: 'builtin',
    status: 'cached',
    byteSize: 1024,
    mimeType: 'audio/wav',
    createdAt: 1000 + idx,
  }));

  const downloadedClip: SoundClipMeta = {
    id: 'mi-fresh-1',
    title: 'Fresh Meme Horn',
    sourceType: 'myinstants',
    status: 'cached',
    byteSize: 4096,
    mimeType: 'audio/mpeg',
    createdAt: 9999,
  };

  const allClips = [...baseClips, downloadedClip];
  const cfgMostUsed = { ...DEFAULT_SOUNDBOARD_CONFIG, padDisplayMode: 'most_used' as const };
  const mostUsedPads = buildTwelveSoundPads(cfgMostUsed, allClips);
  assert.equal(mostUsedPads.length, 12);
  assert.equal(mostUsedPads[0].clipId, 'builtin-boom');

  const cfgNewest = { ...DEFAULT_SOUNDBOARD_CONFIG, padDisplayMode: 'newest' as const };
  const newestPads = buildTwelveSoundPads(cfgNewest, allClips);
  assert.equal(newestPads.length, 12);
  assert.equal(newestPads[0].clipId, 'mi-fresh-1');
  assert.equal(newestPads[0].label, 'Fresh Meme Horn');

  const cfgRandom = { ...DEFAULT_SOUNDBOARD_CONFIG, padDisplayMode: 'random' as const };
  const randA = buildTwelveSoundPads(cfgRandom, allClips, 1).map((p) => p.clipId);
  const randB = buildTwelveSoundPads(cfgRandom, allClips, 2).map((p) => p.clipId);
  assert.equal(randA.length, 12);
  assert.equal(randB.length, 12);
  assert.notDeepEqual(randA, randB);
});

test('synthesizeWavBlob generates valid 44.1kHz PCM WAV blobs with non-zero audio for all 12 starter presets', async () => {
  const presets: StarterWavPreset[] = [
    'boom',
    'bonk',
    'bruh',
    'airhorn',
    'tada',
    'oof',
    'yeet',
    'rimshot',
    'victory',
    'alert',
    'chime',
    'chuckle',
  ];

  for (const preset of presets) {
    const blob = synthesizeWavBlob(preset);
    assert.equal(blob.type, 'audio/wav');
    const ab = await blob.arrayBuffer();
    const view = new DataView(ab);
    assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), 'RIFF');
    assert.equal(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11)), 'WAVE');
    assert.equal(view.getUint32(24, true), 44100);
    assert.equal(view.getUint16(34, true), 16);

    let peak = 0;
    for (let offset = 44; offset + 1 < ab.byteLength; offset += 2) {
      const sample = Math.abs(view.getInt16(offset, true));
      if (sample > peak) peak = sample;
    }
    assert.ok(peak > 3000, `Expected audible peak for preset ${preset}, got ${peak}`);
  }
});
