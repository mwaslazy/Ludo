/**
 * Procedural Web Audio API synthesizer + 44.1 kHz WAV generator
 * crafted for crisp Ludo King sound cues and punchy starter pads.
 * Works 100% offline with zero external audio files.
 */

let sharedCtx: AudioContext | null = null;
let sharedLimiter: DynamicsCompressorNode | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
    sharedLimiter = sharedCtx.createDynamicsCompressor();
    sharedLimiter.threshold.value = -14;
    sharedLimiter.knee.value = 12;
    sharedLimiter.ratio.value = 4;
    sharedLimiter.attack.value = 0.003;
    sharedLimiter.release.value = 0.12;
    sharedLimiter.connect(sharedCtx.destination);
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function resumeSharedAudioContext(): void {
  const ctx = getSharedAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function getOutputNode(ctx: AudioContext): AudioNode {
  return sharedLimiter ?? ctx.destination;
}

let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.45);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

export type StarterWavPreset =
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

export class NaturalLudoAudio {
  private volume = 0.85;

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  getVolume(): number {
    return this.volume;
  }

  /** Realistic physical acrylic die rattling & settling onto a wooden Ludo board */
  playDiceRoll() {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const noiseBuf = getNoiseBuffer(ctx);

    // Quick cup rattle followed by natural decelerating wood-board bounces
    const impacts = [
      { offset: 0.0, amp: 0.55, woodHz: 880, clickHz: 2600, dur: 0.016, noiseOffset: 0.01 },
      { offset: 0.044, amp: 0.68, woodHz: 960, clickHz: 3100, dur: 0.015, noiseOffset: 0.06 },
      { offset: 0.092, amp: 0.72, woodHz: 820, clickHz: 2350, dur: 0.017, noiseOffset: 0.12 },
      { offset: 0.145, amp: 0.8, woodHz: 1020, clickHz: 2900, dur: 0.015, noiseOffset: 0.18 },
      { offset: 0.21, amp: 0.86, woodHz: 780, clickHz: 2450, dur: 0.019, noiseOffset: 0.24 },
      { offset: 0.295, amp: 0.64, woodHz: 710, clickHz: 2150, dur: 0.02, noiseOffset: 0.3 },
      { offset: 0.395, amp: 0.44, woodHz: 650, clickHz: 1850, dur: 0.022, noiseOffset: 0.35 },
      { offset: 0.505, amp: 0.28, woodHz: 590, clickHz: 1650, dur: 0.024, noiseOffset: 0.4 },
    ];

    impacts.forEach((hit) => {
      const t = now + hit.offset;

      // 1. Short crisp acrylic corner tap (high-passed noise burst)
      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(hit.clickHz, t);

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.0001, t);
      clickGain.gain.linearRampToValueAtTime(hit.amp * 0.28 * this.volume, t + 0.0015);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);

      clickSrc.connect(hp);
      hp.connect(clickGain);
      clickGain.connect(out);
      clickSrc.start(t, hit.noiseOffset, 0.014);

      // 2. Damped hardwood knock resonance (tight bandpass noise + short non-sweeping body)
      const woodNoise = ctx.createBufferSource();
      woodNoise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(hit.woodHz, t);
      bp.Q.setValueAtTime(4.2, t);

      const woodNoiseGain = ctx.createGain();
      woodNoiseGain.gain.setValueAtTime(0.0001, t);
      woodNoiseGain.gain.linearRampToValueAtTime(hit.amp * 0.42 * this.volume, t + 0.002);
      woodNoiseGain.gain.exponentialRampToValueAtTime(0.0001, t + hit.dur);

      woodNoise.connect(bp);
      bp.connect(woodNoiseGain);
      woodNoiseGain.connect(out);
      woodNoise.start(t, hit.noiseOffset, hit.dur + 0.005);

      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(hit.woodHz * 0.36, t);
      body.frequency.exponentialRampToValueAtTime(hit.woodHz * 0.28, t + hit.dur);

      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.linearRampToValueAtTime(hit.amp * 0.16 * this.volume, t + 0.002);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + hit.dur);

      body.connect(bodyGain);
      bodyGain.connect(out);
      body.start(t);
      body.stop(t + hit.dur + 0.004);
    });
  }

  /** Crisp Ludo King marimba-wood pawn hop tap on board square */
  playStepTick(stepIndex = 0) {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseFreq = scale[Math.min(stepIndex, scale.length - 1)];

    // Warm marimba fundamental + subtle wooden overtone
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(baseFreq * 2.0, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24 * this.volume, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    overGain.gain.setValueAtTime(0.0001, now);
    overGain.gain.linearRampToValueAtTime(0.06 * this.volume, now + 0.002);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

    osc.connect(gain);
    overtone.connect(overGain);
    gain.connect(out);
    overGain.connect(out);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.072);
    overtone.stop(now + 0.032);
  }

  /** Bright Ludo King token-out-of-yard chime */
  playTokenOut() {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const notes = [587.33, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.044;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, t);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.25, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.22 * this.volume, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      osc.connect(lp);
      harm.connect(hGain);
      hGain.connect(lp);
      lp.connect(gain);
      gain.connect(out);

      osc.start(t);
      harm.start(t);
      osc.stop(t + 0.17);
      harm.stop(t + 0.17);
    });
  }

  /** Punchy Ludo capture impact + warm wood knock */
  playCaptureThud() {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const noiseBuf = getNoiseBuffer(ctx);

    // 1. Punchy sub-kick thump
    const kick = ctx.createOscillator();
    const kickGain = ctx.createGain();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(165, now);
    kick.frequency.exponentialRampToValueAtTime(46, now + 0.12);

    kickGain.gain.setValueAtTime(0.0001, now);
    kickGain.gain.linearRampToValueAtTime(0.45 * this.volume, now + 0.003);
    kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    kick.connect(kickGain);
    kickGain.connect(out);
    kick.start(now);
    kick.stop(now + 0.22);

    // 2. Crisp slap transient
    const snap = ctx.createBufferSource();
    snap.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.Q.setValueAtTime(1.6, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.0001, now);
    snapGain.gain.linearRampToValueAtTime(0.28 * this.volume, now + 0.002);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    snap.connect(bp);
    bp.connect(snapGain);
    snapGain.connect(out);
    snap.start(now, 0, 0.05);

    // 3. Warm downward drop
    const drop = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const dropGain = ctx.createGain();
    drop.type = 'triangle';
    drop.frequency.setValueAtTime(520, now + 0.03);
    drop.frequency.exponentialRampToValueAtTime(185, now + 0.24);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, now + 0.03);

    dropGain.gain.setValueAtTime(0.0001, now + 0.03);
    dropGain.gain.linearRampToValueAtTime(0.2 * this.volume, now + 0.04);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    drop.connect(lp);
    lp.connect(dropGain);
    dropGain.connect(out);
    drop.start(now + 0.03);
    drop.stop(now + 0.28);
  }

  /** Celebratory Ludo King token-home celesta shimmer arpeggio */
  playHomeEntry() {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.052;
      const osc = ctx.createOscillator();
      const bell = ctx.createOscillator();
      const gain = ctx.createGain();
      const bellGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.22 * this.volume, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

      bellGain.gain.setValueAtTime(0.0001, t);
      bellGain.gain.linearRampToValueAtTime(0.055 * this.volume, t + 0.003);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      osc.connect(gain);
      bell.connect(bellGain);
      gain.connect(out);
      bellGain.connect(out);

      osc.start(t);
      bell.start(t);
      osc.stop(t + 0.3);
      bell.stop(t + 0.16);
    });
  }

  /** Warm brass-chime victory fanfare */
  playVictoryFanfare() {
    const ctx = getSharedAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const out = getOutputNode(ctx);
    const fanfare = [
      { freq: 523.25, t: 0, d: 0.13 },
      { freq: 659.25, t: 0.11, d: 0.13 },
      { freq: 783.99, t: 0.22, d: 0.13 },
      { freq: 1046.5, t: 0.34, d: 0.55 },
      { freq: 523.25, t: 0.34, d: 0.55 },
      { freq: 783.99, t: 0.34, d: 0.55 },
    ];

    fanfare.forEach((n) => {
      const t = now + n.t;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + n.d);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14 * this.volume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.d);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + n.d + 0.02);
    });
  }

  playSynthCue(kind: 'boom' | 'chime' | 'horn' | 'bonk' | 'tada' | 'tick') {
    if (kind === 'boom') return this.playCaptureThud();
    if (kind === 'tada') return this.playVictoryFanfare();
    if (kind === 'chime') return this.playHomeEntry();
    if (kind === 'horn') return this.playTokenOut();
    if (kind === 'bonk') return this.playCaptureThud();
    return this.playStepTick(3);
  }
}

export const naturalLudoAudio = new NaturalLudoAudio();

function adsr(t: number, dur: number, attack: number, releaseStart: number): number {
  if (t < 0 || t > dur) return 0;
  const att = attack > 0 ? Math.min(1, t / attack) : 1;
  const rel = t > releaseStart ? Math.max(0, 1 - (t - releaseStart) / Math.max(0.001, dur - releaseStart)) : 1;
  return att * rel;
}

function softClip(x: number): number {
  return Math.tanh(x);
}

/**
 * Generates clean 44.1 kHz phase-continuous WAV audio Blobs for the 12 default soundboard pads.
 */
export function synthesizeWavBlob(preset: StarterWavPreset): Blob {
  const sampleRate = 44100;
  const durationMap: Record<StarterWavPreset, number> = {
    boom: 0.72,
    bonk: 0.28,
    bruh: 0.52,
    airhorn: 0.68,
    tada: 0.68,
    oof: 0.34,
    yeet: 0.4,
    rimshot: 0.62,
    victory: 0.78,
    alert: 0.48,
    chime: 0.6,
    chuckle: 0.52,
  };
  const durationSec = durationMap[preset];
  const numSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(numSamples);

  // Deterministic pseudo-noise generator so WAV synthesis has crisp transients without clipping
  let noiseSeed = 1337;
  const nextNoise = () => {
    noiseSeed = (noiseSeed * 1664525 + 1013904223) >>> 0;
    return (noiseSeed / 0x100000000) * 2 - 1;
  };

  let p1 = 0;
  let p2 = 0;
  let p3 = 0;
  let p4 = 0;
  let lpState = 0;
  let lpState2 = 0;
  let hpPrevIn = 0;
  let hpPrevOut = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const edgeEnv = adsr(t, durationSec, 0.004, durationSec - 0.04);
    let sample = 0;

    switch (preset) {
      case 'boom': {
        // Authentic 808 Vine Boom: punchy sub-drop + warm saturation + room air
        const kickFreq = 165 * Math.exp(-t * 28) + 46 * Math.exp(-t * 1.4) + 34;
        p1 += (2 * Math.PI * kickFreq) / sampleRate;
        const sub = Math.sin(p1) * 0.85 + Math.sin(p1 * 2) * 0.18;
        const click = nextNoise() * Math.exp(-t * 95) * 0.35;
        const boomEnv = Math.exp(-t * 3.1);
        sample = softClip((sub + click) * 1.45) * boomEnv * 0.85;
        break;
      }
      case 'bonk': {
        // Hollow wood-mallet bonk: crisp slap + upward-then-downward wood resonance
        const freq = t < 0.05 ? 280 + (t / 0.05) * 240 : 520 * Math.exp(-(t - 0.05) * 7.5) + 180;
        p1 += (2 * Math.PI * freq) / sampleRate;
        const slap = nextNoise() * Math.exp(-t * 110) * 0.45;
        const body = (Math.sin(p1) * 0.78 + Math.sin(p1 * 2.4) * 0.18) * Math.exp(-t * 10.5);
        sample = softClip((body + slap) * 1.25) * 0.82;
        break;
      }
      case 'bruh': {
        // Low resonant brass/formant downward slide
        const freq = 148 * Math.exp(-t * 1.35) + 58;
        p1 += (2 * Math.PI * freq) / sampleRate;
        const rawSaw = ((p1 / (2 * Math.PI)) % 1) * 2 - 1;
        const cutoff = Math.min(0.28, 0.06 + Math.exp(-t * 3.2) * 0.14);
        lpState += cutoff * (rawSaw - lpState);
        lpState2 += cutoff * (lpState - lpState2);
        sample = softClip(lpState2 * 1.7) * Math.exp(-t * 2.8) * 0.82;
        break;
      }
      case 'airhorn': {
        // MLG Airhorn: detuned saw triad + warm horn filter + 3-pulse hype pattern
        const gate =
          t < 0.095
            ? adsr(t, 0.095, 0.004, 0.075)
            : t >= 0.115 && t < 0.21
            ? adsr(t - 0.115, 0.095, 0.004, 0.075)
            : t >= 0.23
            ? adsr(t - 0.23, durationSec - 0.23, 0.005, durationSec - 0.34)
            : 0;
        const fBase = 370 * (1 - 0.03 * Math.max(0, t - 0.3));
        p1 += (2 * Math.PI * fBase) / sampleRate;
        p2 += (2 * Math.PI * fBase * 1.252) / sampleRate;
        p3 += (2 * Math.PI * fBase * 1.498) / sampleRate;
        p4 += (2 * Math.PI * fBase * 1.005) / sampleRate;
        const saw = (p: number) => ((p / (2 * Math.PI)) % 1) * 2 - 1;
        const hornRaw = (saw(p1) + saw(p4) + 0.72 * saw(p2) + 0.65 * saw(p3)) * 0.32;
        lpState += 0.26 * (hornRaw - lpState);
        sample = softClip(lpState * 1.45) * gate * 0.78;
        break;
      }
      case 'tada': {
        // Bright fanfare triad chord transition with bell shimmer
        const seg1 = t < 0.13;
        const noteEnv = seg1
          ? adsr(t, 0.13, 0.006, 0.095)
          : adsr(t - 0.13, durationSec - 0.13, 0.008, durationSec - 0.26);
        const f1 = seg1 ? 392.0 : 523.25;
        const f2 = seg1 ? 493.88 : 659.25;
        const f3 = seg1 ? 587.33 : 783.99;
        const f4 = seg1 ? 783.99 : 1046.5;
        p1 += (2 * Math.PI * f1) / sampleRate;
        p2 += (2 * Math.PI * f2) / sampleRate;
        p3 += (2 * Math.PI * f3) / sampleRate;
        p4 += (2 * Math.PI * f4) / sampleRate;
        const brass =
          (Math.sin(p1) + 0.85 * Math.sin(p2) + 0.78 * Math.sin(p3) + 0.65 * Math.sin(p4)) * 0.28 +
          0.12 * (Math.sin(p1 * 2) + Math.sin(p2 * 2) + Math.sin(p3 * 2));
        sample = softClip(brass * 1.2) * noteEnv * 0.82;
        break;
      }
      case 'oof': {
        // Punchy classic knock-oof
        const freq = 275 * Math.exp(-t * 8.5) + 92;
        p1 += (2 * Math.PI * freq) / sampleRate;
        p2 += (2 * Math.PI * (freq * 1.98)) / sampleRate;
        const thump = nextNoise() * Math.exp(-t * 85) * 0.28;
        const tone = (Math.sin(p1) * 0.78 + Math.sin(p2) * 0.2) * Math.exp(-t * 7.2);
        sample = softClip((tone + thump) * 1.2) * 0.82;
        break;
      }
      case 'yeet': {
        // Snappy upward zip-whoosh
        const freq = 185 + Math.pow(t / durationSec, 1.35) * 860;
        p1 += (2 * Math.PI * freq) / sampleRate;
        const air = nextNoise();
        lpState += 0.18 * (air - lpState);
        const env = adsr(t, durationSec, 0.008, durationSec - 0.14);
        sample = softClip((Math.sin(p1) * 0.65 + lpState * 0.35) * 1.2) * env * 0.78;
        break;
      }
      case 'rimshot': {
        // Ba Dum Tss: Kick-tom -> Snare -> Hi-hat sizzle
        if (t < 0.13) {
          const lt = t;
          const kf = 165 * Math.exp(-lt * 22) + 65;
          p1 += (2 * Math.PI * kf) / sampleRate;
          sample = Math.sin(p1) * Math.exp(-lt * 18) * 0.85;
        } else if (t < 0.27) {
          const lt = t - 0.13;
          const sf = 225 * Math.exp(-lt * 16) + 125;
          p2 += (2 * Math.PI * sf) / sampleRate;
          const snNoise = nextNoise() * Math.exp(-lt * 24) * 0.45;
          sample = (Math.sin(p2) * 0.6 * Math.exp(-lt * 18) + snNoise) * 0.85;
        } else {
          const lt = t - 0.27;
          const raw = nextNoise();
          const hp = 0.85 * (hpPrevOut + raw - hpPrevIn);
          hpPrevIn = raw;
          hpPrevOut = hp;
          sample = softClip(hp * 1.4) * Math.exp(-lt * 9.5) * 0.75;
        }
        break;
      }
      case 'victory': {
        // 4-step major triumph fanfare (C5 - E5 - G5 - C6 chord)
        const noteLen = 0.125;
        const idx = Math.min(3, Math.floor(t / noteLen));
        const lt = idx === 3 ? t - 3 * noteLen : t - idx * noteLen;
        const segDur = idx === 3 ? durationSec - 3 * noteLen : noteLen;
        const freqs = [523.25, 659.25, 783.99, 1046.5];
        const f = freqs[idx];
        p1 += (2 * Math.PI * f) / sampleRate;
        p2 += (2 * Math.PI * (idx === 3 ? 523.25 : f * 0.5)) / sampleRate;
        p3 += (2 * Math.PI * (idx === 3 ? 783.99 : f * 1.5)) / sampleRate;
        const env = adsr(lt, segDur, 0.006, idx === 3 ? segDur - 0.22 : segDur - 0.03);
        const mix = Math.sin(p1) * 0.5 + Math.sin(p2) * 0.28 + Math.sin(p3) * 0.22;
        sample = softClip(mix * 1.25) * env * 0.82;
        break;
      }
      case 'alert': {
        // Clean 3-note electric stadium chime
        const step = t < 0.12 ? 0 : t < 0.24 ? 1 : 2;
        const lt = t - step * 0.12;
        const segDur = step === 2 ? durationSec - 0.24 : 0.12;
        const f = step === 0 ? 659.25 : step === 1 ? 830.61 : 987.77;
        p1 += (2 * Math.PI * f) / sampleRate;
        p2 += (2 * Math.PI * f * 2) / sampleRate;
        const env = adsr(lt, segDur, 0.004, segDur - 0.04);
        sample = (Math.sin(p1) * 0.72 + Math.sin(p2) * 0.14) * env * 0.8;
        break;
      }
      case 'chime': {
        // Sparkling celesta triad (E5 -> G#5 -> B5 -> E6)
        const step = Math.min(3, Math.floor(t / 0.08));
        const lt = t - step * 0.08;
        const segDur = durationSec - step * 0.08;
        const notes = [659.25, 830.61, 987.77, 1318.51];
        const f = notes[step];
        p1 += (2 * Math.PI * f) / sampleRate;
        p2 += (2 * Math.PI * f * 2) / sampleRate;
        const env = Math.exp(-lt * 6.5) * Math.min(1, lt / 0.004);
        sample = (Math.sin(p1) * 0.65 + Math.sin(p2) * 0.18) * env * (segDur > 0 ? 0.82 : 0);
        break;
      }
      case 'chuckle': {
        // Playful bouncy marimba staccato pops (C5-E5-G5-E5)
        const step = Math.min(3, Math.floor(t / 0.11));
        const lt = t - step * 0.11;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const f = notes[step];
        p1 += (2 * Math.PI * f) / sampleRate;
        p2 += (2 * Math.PI * f * 2) / sampleRate;
        const env = Math.exp(-lt * 16.0) * Math.min(1, lt / 0.003);
        sample = (Math.sin(p1) * 0.78 + Math.sin(p2) * 0.16) * env * 0.82;
        break;
      }
    }

    samples[i] = softClip(sample * edgeEnv);
  }

  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
