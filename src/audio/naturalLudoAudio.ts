/**
 * Procedural Web Audio API synthesizer modeled after classic Ludo King cues.
 * Works 100% offline with zero external audio files.
 */

let sharedCtx: AudioContext | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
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

function getAudioContext(): AudioContext | null {
  return getSharedAudioContext();
}

let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.12);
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

  /** Realistic physical acrylic die rattling & bouncing on a wooden Ludo board */
  playDiceRoll() {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const noiseBuf = getNoiseBuffer(ctx);

    // Accelerating cup rattle followed by natural decelerating table bounces
    const impacts = [
      { offset: 0.0, amp: 0.52, clickHz: 2450, woodHz: 520, dur: 0.028 },
      { offset: 0.052, amp: 0.65, clickHz: 2800, woodHz: 580, dur: 0.024 },
      { offset: 0.105, amp: 0.72, clickHz: 2250, woodHz: 490, dur: 0.026 },
      { offset: 0.165, amp: 0.68, clickHz: 3100, woodHz: 610, dur: 0.022 },
      { offset: 0.235, amp: 0.78, clickHz: 2600, woodHz: 540, dur: 0.025 },
      { offset: 0.325, amp: 0.6, clickHz: 2150, woodHz: 460, dur: 0.028 },
      { offset: 0.43, amp: 0.46, clickHz: 1950, woodHz: 410, dur: 0.032 },
      { offset: 0.545, amp: 0.34, clickHz: 1750, woodHz: 380, dur: 0.036 },
    ];

    impacts.forEach((hit) => {
      const t = now + hit.offset;

      // 1. Crisp acrylic edge-click burst (bandpass-filtered noise)
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(hit.clickHz, t);
      bp.Q.setValueAtTime(2.4, t);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, t);
      noiseGain.gain.linearRampToValueAtTime(hit.amp * 0.55 * this.volume, t + 0.002);
      noiseGain.gain.exponentialRampToValueAtTime(0.0008, t + hit.dur);

      noiseSrc.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noiseSrc.start(t);
      noiseSrc.stop(t + hit.dur + 0.01);

      // 2. Warm wooden board resonance thump
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(hit.woodHz, t);
      body.frequency.exponentialRampToValueAtTime(140, t + hit.dur);

      bodyGain.gain.setValueAtTime(hit.amp * 0.22 * this.volume, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.0008, t + hit.dur + 0.008);

      body.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      body.start(t);
      body.stop(t + hit.dur + 0.012);
    });
  }

  /** Crisp Ludo King physical pawn tap on board square */
  playStepTick(stepIndex = 0) {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const noiseBuf = getNoiseBuffer(ctx);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900 + Math.min(stepIndex, 6) * 90, now);
    bp.Q.setValueAtTime(3.0, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.32 * this.volume, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + 0.026);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freq = 520 + Math.min(stepIndex, 6) * 40;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.032);

    gain.gain.setValueAtTime(0.2 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Bright Ludo King token-out-of-yard upward pop chime */
  playTokenOut() {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.22 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  /** Classic Ludo King capture whack + descending slide whistle */
  playCaptureThud() {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    // Punchy whack
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(220, now);
    thud.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    thudGain.gain.setValueAtTime(0.35 * this.volume, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.19);

    // Descending slide whistle
    const slide = ctx.createOscillator();
    const slideGain = ctx.createGain();
    slide.type = 'sine';
    slide.frequency.setValueAtTime(760, now + 0.04);
    slide.frequency.exponentialRampToValueAtTime(190, now + 0.34);
    slideGain.gain.setValueAtTime(0.2 * this.volume, now + 0.04);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    slide.connect(slideGain);
    slideGain.connect(ctx.destination);
    slide.start(now + 0.04);
    slide.stop(now + 0.38);
  }

  /** Celebratory Ludo King token-home sparkle arpeggio */
  playHomeEntry() {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.24 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /** Full victory fanfare when a player completes all 4 tokens */
  playVictoryFanfare() {
    const ctx = getAudioContext();
    if (!ctx || this.volume <= 0.01) return;

    const now = ctx.currentTime;
    const fanfare = [
      { freq: 523.25, t: 0, d: 0.14 },
      { freq: 659.25, t: 0.11, d: 0.14 },
      { freq: 783.99, t: 0.22, d: 0.14 },
      { freq: 1046.5, t: 0.34, d: 0.48 },
    ];
    fanfare.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      gain.gain.setValueAtTime(0.26 * this.volume, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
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

/**
 * Generates compact playable offline WAV audio Blobs for the 12 default soundboard pads.
 */
export function synthesizeWavBlob(preset: StarterWavPreset): Blob {
  const sampleRate = 22050;
  const durationSec =
    preset === 'tada' || preset === 'victory'
      ? 0.56
      : preset === 'airhorn' || preset === 'chuckle'
      ? 0.48
      : 0.36;
  const numSamples = Math.floor(sampleRate * durationSec);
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
    const t = i / sampleRate;
    const env = Math.exp(-t * (preset === 'tada' || preset === 'victory' ? 3.8 : 6.2));
    let sample = 0;

    switch (preset) {
      case 'boom': {
        const freq = 140 * Math.exp(-t * 5.2) + 40;
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.9;
        break;
      }
      case 'bonk': {
        const freq = 360 * Math.exp(-t * 9.5) + 130;
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.8;
        break;
      }
      case 'bruh': {
        const freq = 165 - t * 145;
        sample =
          (Math.sin(2 * Math.PI * freq * t) * 0.65 +
            Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) *
          env;
        break;
      }
      case 'airhorn': {
        const pulse = t < 0.1 || (t > 0.14 && t < 0.24) || t > 0.28 ? 1 : 0.15;
        sample =
          (Math.sin(2 * Math.PI * 440 * t) +
            0.55 * Math.sin(2 * Math.PI * 554.37 * t) +
            0.35 * Math.sin(2 * Math.PI * 659.25 * t)) *
          0.38 *
          pulse *
          env;
        break;
      }
      case 'tada': {
        const noteFreq = t < 0.14 ? 523.25 : t < 0.28 ? 659.25 : 783.99;
        sample =
          (Math.sin(2 * Math.PI * noteFreq * t) * 0.65 +
            Math.sin(2 * Math.PI * noteFreq * 1.5 * t) * 0.25) *
          env;
        break;
      }
      case 'oof': {
        const freq = 420 * Math.exp(-t * 4.5) + 95;
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.82;
        break;
      }
      case 'yeet': {
        const freq = 240 + t * 1400;
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.72;
        break;
      }
      case 'rimshot': {
        const hit = t < 0.08 ? 220 : t < 0.17 ? 310 : 620;
        const burst = (Math.random() * 2 - 1) * (t > 0.18 ? 0.35 : 0.12);
        sample = (Math.sin(2 * Math.PI * hit * t) * 0.55 + burst) * env;
        break;
      }
      case 'victory': {
        const chord = t < 0.15 ? 523.25 : t < 0.3 ? 659.25 : 1046.5;
        sample =
          (Math.sin(2 * Math.PI * chord * t) * 0.6 +
            Math.sin(2 * Math.PI * chord * 1.25 * t) * 0.3) *
          env;
        break;
      }
      case 'alert': {
        sample = Math.sin(2 * Math.PI * (540 + 240 * Math.sin(t * 32)) * t) * env * 0.7;
        break;
      }
      case 'chime': {
        const f1 = t < 0.13 ? 659.25 : 987.77;
        sample = Math.sin(2 * Math.PI * f1 * t) * env * 0.75;
        break;
      }
      case 'chuckle': {
        const gate = Math.sin(t * Math.PI * 16) > 0 ? 1 : 0.1;
        sample = Math.sin(2 * Math.PI * (340 + 70 * Math.sin(t * 14)) * t) * gate * env * 0.7;
        break;
      }
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.floor(clamped * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
