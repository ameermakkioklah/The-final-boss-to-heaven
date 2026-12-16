import type { WeaponType } from './types';

export type DragonHitSource =
  | 'melee'
  | 'slash_wave'
  | 'lightning'
  | 'slam'
  | 'parry'
  | 'reflect'
  | 'skill_aoe';

export interface DragonHitLayerOptions {
  isCrit: boolean;
  comboStep: number;
  awakened: boolean;
  stunned: boolean;
  phase2: boolean;
  source?: DragonHitSource;
}

class RealisticBattleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private noiseBuffer: AudioBuffer | null = null;
  private distCurve: Float32Array<ArrayBuffer> | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.005) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : this.volume;
          this.masterGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Rich pink-brown noise blend for realistic combustion, wind, and heavy impacts
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.42) * 0.65));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getDistortionCurve(): Float32Array<ArrayBuffer> {
    if (this.distCurve) return this.distCurve;
    const samples = 256;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const k = 18;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    this.distCurve = curve;
    return curve;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(
          muted ? 0 : this.volume,
          this.ctx.currentTime,
          0.02,
        );
      } catch {
        // Ignore
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume,
          this.ctx.currentTime,
          0.02,
        );
      } catch {
        // Ignore
      }
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public playUiTick(): void {
    this.playMenuMove();
  }

  /** Subtle iron-and-wood dark-fantasy cursor hover / navigation tick */
  public playMenuMove(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.026);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.048);

    const shimmer = ctx.createOscillator();
    const sGain = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(1180, now);
    shimmer.frequency.exponentialRampToValueAtTime(860, now + 0.022);
    sGain.gain.setValueAtTime(0.018, now);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.026);
    shimmer.connect(sGain);
    sGain.connect(out);
    shimmer.start(now);
    shimmer.stop(now + 0.03);
  }

  /** Crisp forged-steel resonant confirm chime */
  public playMenuConfirm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165, now);
    thump.frequency.exponentialRampToValueAtTime(72, now + 0.11);
    tGain.gain.setValueAtTime(0.11, now);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.14);

    const notes = [440, 659.25, 880];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      const start = now + idx * 0.022;
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.0008, start);
      g.gain.linearRampToValueAtTime(idx === 2 ? 0.045 : 0.055, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.24 - idx * 0.03);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  /** Soft low stone/leather dismiss sound */
  public playMenuBack(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.09);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.105);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Distinct, visceral multi-layered weapon swing whoosh & steel synthesis
  public playComboSlash(
    comboStep: number,
    isCrit = false,
    weapon: WeaponType = 'broadsword',
    buffedElement: 'blade' | 'fire' | null = null
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const stepBoost = comboStep === 3 ? 1.15 : 1.0;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const playAirWhoosh = (
      startOffset: number,
      type: BiquadFilterType,
      fStart: number,
      fEnd: number,
      q: number,
      vol: number,
      dur: number
    ) => {
      const t0 = now + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(fStart * jitter, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd * jitter), t0 + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(Math.min(0.32, vol * stepBoost), t0 + dur * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutput(ctx));
      src.start(t0, Math.random() * 0.5, dur + 0.02);
    };

    const playSteelRing = (
      baseFreq: number,
      dur: number,
      vol: number,
      offset = 0,
      type: OscillatorType = 'sine'
    ) => {
      const t0 = now + offset;
      [1, 1.54, 2.38].forEach((ratio, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? type : 'sine';
        osc.frequency.setValueAtTime(baseFreq * ratio * jitter, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio * 0.86, t0 + dur);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol / (i + 1), t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(g);
        g.connect(this.getOutput(ctx));
        osc.start(t0);
        osc.stop(t0 + dur + 0.015);
      });
    };

    const playSubHeave = (fStart: number, fEnd: number, dur: number, vol: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + dur + 0.02);
    };

    if (weapon === 'daggers') {
      // Ultra-fast high-pitched twin razor "shing-shing!" double slice
      playAirWhoosh(0, 'highpass', 2850, 5400, 2.1, 0.145, 0.052);
      playSteelRing(2650, 0.068, 0.044, 0);
      playAirWhoosh(0.036, 'highpass', 3250, 5900, 2.3, 0.14, 0.055);
      playSteelRing(3120, 0.072, 0.04, 0.036);
    } else if (weapon === 'katana') {
      // Crisp steel "schwing!" draw-cut + whistling high-velocity air slice
      playAirWhoosh(0, 'bandpass', 3500, 1380, 4.2, 0.165, 0.1);
      playAirWhoosh(0.012, 'highpass', 2700, 4200, 1.5, 0.095, 0.075);
      playSteelRing(1980, 0.175, 0.068, 0, 'triangle');
    } else if (weapon === 'spear') {
      // Fast rushing wind-lance "fwoosh!" thrust + razor spearhead zip
      playAirWhoosh(0, 'bandpass', 1420, 3650, 3.8, 0.185, 0.095);
      playAirWhoosh(0.018, 'highpass', 2600, 4300, 1.8, 0.11, 0.075);
      playSteelRing(1620, 0.09, 0.036, 0.01);
    } else if (weapon === 'axe') {
      // Deep heavy air-rending "VWHOOOM!" cleave swing + sub-bass heave
      playAirWhoosh(0, 'bandpass', 510, 125, 1.45, 0.27, 0.23);
      playAirWhoosh(0.025, 'lowpass', 340, 88, 0.95, 0.21, 0.22);
      playSubHeave(118, 46, 0.22, 0.14);
      playSteelRing(520, 0.19, 0.058, 0.015, 'triangle');
    } else if (weapon === 'mace') {
      // Heavy whistling momentum swing + dense iron bell mass
      playAirWhoosh(0, 'lowpass', 410, 82, 1.1, 0.27, 0.24);
      playAirWhoosh(0.02, 'bandpass', 540, 175, 2.2, 0.18, 0.21);
      playSubHeave(96, 42, 0.24, 0.16);
      playSteelRing(340, 0.22, 0.06, 0.01, 'triangle');
    } else {
      // Broadsword: weighty knightly steel "whoosh!" + clear blade edge ring
      const f = comboStep === 3 ? 980 : 1280;
      playAirWhoosh(0, 'bandpass', f, 310, 1.95, 0.19, 0.145);
      playAirWhoosh(0.015, 'lowpass', 620, 220, 0.9, 0.11, 0.12);
      playSteelRing(1060, 0.14, 0.052, 0, 'triangle');
    }

    if (isCrit) {
      playSteelRing(2140, 0.18, 0.056, 0.01);
    }

    if (buffedElement === 'blade') {
      playAirWhoosh(0.01, 'bandpass', 2400, 950, 2.4, 0.075, 0.09);
    } else if (buffedElement === 'fire') {
      playAirWhoosh(0.01, 'bandpass', 760, 1450, 1.3, 0.085, 0.11);
    }
  }

  // Visceral, crunchy, multi-layered weapon hit impact sounds (sub-bass + crunch + metallic ring)
  public playWeaponHit(weapon: WeaponType, isCrit = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const critMult = isCrit ? 1.28 : 1.0;

    const makeTransient = (
      offset: number,
      type: BiquadFilterType,
      freq: number,
      freqEnd: number,
      q: number,
      vol: number,
      tDur: number
    ) => {
      const t0 = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(freq * jitter, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(45, freqEnd * jitter), t0 + tDur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.32, vol * critMult), t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + tDur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.getOutput(ctx));
      src.start(t0, Math.random() * 0.4, tDur + 0.02);
    };

    const makeTone = (
      offset: number,
      type: OscillatorType,
      fStart: number,
      fEnd: number,
      vol: number,
      dur: number
    ) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), t0 + dur);
      g.gain.setValueAtTime(Math.min(0.34, vol * critMult), t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t0);
      osc.stop(t0 + dur + 0.015);
    };

    if (weapon === 'daggers') {
      // Sharp double piercing razor sting!
      makeTone(0, 'sine', 240, 82, 0.14, 0.075);
      makeTransient(0, 'highpass', 2800, 1600, 1.4, 0.18, 0.052);
      makeTone(0, 'triangle', 2950, 1420, 0.075, 0.068);
      makeTransient(0.03, 'highpass', 3300, 1900, 1.6, 0.16, 0.055);
      makeTone(0.03, 'sine', 3320, 1780, 0.06, 0.065);
    } else if (weapon === 'katana') {
      // Razor-clean slicing cut + cold singing steel ring!
      makeTone(0, 'sine', 195, 58, 0.17, 0.11);
      makeTransient(0, 'highpass', 2550, 1100, 1.3, 0.21, 0.085);
      makeTransient(0.008, 'bandpass', 1750, 820, 2.2, 0.14, 0.075);
      makeTone(0, 'sine', 2420, 1280, 0.078, 0.17);
      makeTone(0.006, 'sine', 3680, 2150, 0.045, 0.14);
    } else if (weapon === 'broadsword') {
      // Solid knightly resonant metallic cleave!
      makeTone(0, 'sine', 175, 48, 0.21, 0.14);
      makeTransient(0, 'bandpass', 1520, 540, 1.5, 0.22, 0.1);
      makeTransient(0.01, 'lowpass', 780, 240, 0.9, 0.16, 0.11);
      makeTone(0, 'triangle', 1240, 740, 0.082, 0.16);
      makeTone(0.005, 'sine', 1860, 1180, 0.048, 0.13);
    } else if (weapon === 'spear') {
      // Punchy armor-piercing lance thrust impact!
      makeTone(0, 'sine', 215, 62, 0.2, 0.11);
      makeTransient(0, 'bandpass', 1480, 760, 4.0, 0.25, 0.075);
      makeTransient(0.01, 'highpass', 2950, 1650, 1.4, 0.16, 0.06);
      makeTone(0, 'triangle', 1780, 920, 0.075, 0.1);
    } else if (weapon === 'axe') {
      // Brutal meaty cleave crunch + deep 60-90Hz sub-bass thud!
      makeTone(0, 'sine', 88, 34, 0.3, 0.24);
      makeTone(0, 'sawtooth', 158, 42, 0.135, 0.21);
      makeTransient(0, 'bandpass', 640, 210, 1.15, 0.27, 0.15);
      makeTransient(0.016, 'lowpass', 460, 140, 0.85, 0.24, 0.19);
      makeTransient(0, 'highpass', 2100, 950, 1.2, 0.12, 0.065);
      makeTone(0.01, 'triangle', 680, 290, 0.075, 0.14);
    } else {
      // Heavy Mace: bone-crushing iron CRUNCH/BONK + deep 60-90Hz sub-bass slam!
      makeTone(0, 'sine', 78, 28, 0.32, 0.28);
      makeTone(0, 'triangle', 345, 162, 0.175, 0.25); // Heavy iron BONK resonance
      makeTone(0.004, 'sine', 525, 290, 0.095, 0.21); // Metallic flange bell overtone
      makeTransient(0, 'lowpass', 580, 135, 0.75, 0.29, 0.2);
      makeTransient(0.012, 'bandpass', 1850, 620, 1.8, 0.17, 0.085); // Bone/stone shatter crack
    }

    if (isCrit) {
      // Crisp electric crit finish glint
      makeTone(0.006, 'sine', 2640, 1980, 0.07, 0.16);
      makeTone(0.014, 'triangle', 3520, 2480, 0.045, 0.13);
    }
  }

  public playHitImpact(heavy = false): void {
    this.playWeaponHit(heavy ? 'mace' : 'broadsword', heavy);
  }

  // Electrifying resonant metallic "SHING-GONG!" perfect parry shock chime
  public playParryClang(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Layer 1: Razor high-steel spark SHING transient
    const spark = ctx.createBufferSource();
    spark.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3200, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.22, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    spark.connect(hp);
    hp.connect(sg);
    sg.connect(this.getOutput(ctx));
    spark.start(now, Math.random() * 0.3, 0.11);

    // Layer 2: Deep parry shockwave punch
    const punch = ctx.createOscillator();
    const pg = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(135, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    pg.gain.setValueAtTime(0.24, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    punch.connect(pg);
    pg.connect(this.getOutput(ctx));
    punch.start(now);
    punch.stop(now + 0.2);

    // Layer 3: Electrifying resonant metallic GONG-CHIME chord
    const partials: Array<[number, number, number, OscillatorType]> = [
      [587.33, 0.13, 0.44, 'triangle'],
      [880.0, 0.11, 0.39, 'sine'],
      [1318.5, 0.105, 0.35, 'triangle'],
      [1975.5, 0.085, 0.3, 'sine'],
      [2793.8, 0.06, 0.24, 'sine'],
      [3951.1, 0.04, 0.18, 'sine'],
    ];
    partials.forEach(([f, vol, dur, type]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  public playDragonHitImpactLayer(opts: DragonHitLayerOptions): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const source: DragonHitSource = opts.source ?? 'melee';
    const critScale = opts.isCrit ? 1.25 : 1.0;

    // Layer 1: Tactile dragon scale crunch & obsidian armor snap on every hit
    const scaleSrc = ctx.createBufferSource();
    scaleSrc.buffer = noiseBuf;
    const scaleBp = ctx.createBiquadFilter();
    scaleBp.type = 'bandpass';
    scaleBp.Q.value = 2.1;
    scaleBp.frequency.setValueAtTime((opts.phase2 ? 1950 : 1680) * jitter, now);
    scaleBp.frequency.exponentialRampToValueAtTime(520, now + 0.075);
    const scaleGain = ctx.createGain();
    scaleGain.gain.setValueAtTime(Math.min(0.18, 0.115 * critScale), now);
    scaleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    scaleSrc.connect(scaleBp);
    scaleBp.connect(scaleGain);
    scaleGain.connect(this.getOutput(ctx));
    scaleSrc.start(now, Math.random() * 0.4, 0.09);

    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = noiseBuf;
    const crackHp = ctx.createBiquadFilter();
    crackHp.type = 'highpass';
    crackHp.frequency.setValueAtTime(2900 * jitter, now);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(Math.min(0.14, 0.085 * critScale), now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    crackSrc.connect(crackHp);
    crackHp.connect(crackGain);
    crackGain.connect(this.getOutput(ctx));
    crackSrc.start(now, Math.random() * 0.35, 0.055);

    // Non-melee projectiles get their own focused body punch
    if (source === 'slash_wave' || source === 'reflect') {
      const punch = ctx.createOscillator();
      const punchGain = ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(172 * jitter, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      punchGain.gain.setValueAtTime(0.16, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      punch.connect(punchGain);
      punchGain.connect(this.getOutput(ctx));
      punch.start(now);
      punch.stop(now + 0.14);
    }

    if (source === 'slash_wave') {
      const cleaveSrc = ctx.createBufferSource();
      cleaveSrc.buffer = noiseBuf;
      const cleaveBp = ctx.createBiquadFilter();
      cleaveBp.type = 'bandpass';
      cleaveBp.Q.value = 2.4;
      cleaveBp.frequency.setValueAtTime(2200 * jitter, now);
      cleaveBp.frequency.exponentialRampToValueAtTime(660, now + 0.11);
      const cleaveGain = ctx.createGain();
      cleaveGain.gain.setValueAtTime(0.13, now);
      cleaveGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
      cleaveSrc.connect(cleaveBp);
      cleaveBp.connect(cleaveGain);
      cleaveGain.connect(this.getOutput(ctx));
      cleaveSrc.start(now, 0.12, 0.125);
    } else if (source === 'reflect') {
      [1960, 2780].forEach((f, idx) => {
        const shard = ctx.createOscillator();
        const sGain = ctx.createGain();
        shard.type = 'triangle';
        shard.frequency.setValueAtTime(f * jitter, now);
        shard.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.13);
        sGain.gain.setValueAtTime(0.075 / (idx + 1), now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        shard.connect(sGain);
        sGain.connect(this.getOutput(ctx));
        shard.start(now);
        shard.stop(now + 0.15);
      });
    }

    // Layer 2: Explosive critical strike sub-shock & steel harmonic flash
    if (opts.isCrit) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(104 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.17);
      subGain.gain.setValueAtTime(0.19, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      sub.connect(subGain);
      subGain.connect(this.getOutput(ctx));
      sub.start(now);
      sub.stop(now + 0.19);

      [1580, 2370].forEach((f, idx) => {
        const ring = ctx.createOscillator();
        const rGain = ctx.createGain();
        ring.type = idx === 0 ? 'triangle' : 'sine';
        ring.frequency.setValueAtTime(f * jitter, now);
        ring.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.15);
        rGain.gain.setValueAtTime(idx === 0 ? 0.065 : 0.04, now);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        ring.connect(rGain);
        rGain.connect(this.getOutput(ctx));
        ring.start(now);
        ring.stop(now + 0.17);
      });
    }

    // Layer 3: Combo-3 finisher kinetic weight
    if (source === 'melee' && opts.comboStep === 3) {
      const fin = ctx.createOscillator();
      const finGain = ctx.createGain();
      fin.type = 'triangle';
      fin.frequency.setValueAtTime(142 * jitter, now);
      fin.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      finGain.gain.setValueAtTime(0.14, now);
      finGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      fin.connect(finGain);
      finGain.connect(this.getOutput(ctx));
      fin.start(now);
      fin.stop(now + 0.18);
    }

    // Layer 4: Awakened Solar-Flame sear on dragon flesh
    if (opts.awakened) {
      const searSrc = ctx.createBufferSource();
      searSrc.buffer = noiseBuf;
      const searBp = ctx.createBiquadFilter();
      searBp.type = 'bandpass';
      searBp.Q.value = 1.2;
      searBp.frequency.setValueAtTime(920 * jitter, now);
      searBp.frequency.exponentialRampToValueAtTime(2450, now + 0.13);
      const searGain = ctx.createGain();
      searGain.gain.setValueAtTime(0.105, now);
      searGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      searSrc.connect(searBp);
      searBp.connect(searGain);
      searGain.connect(this.getOutput(ctx));
      searSrc.start(now, 0.25, 0.15);
    }

    // Layer 5: Stunned guard-break resonance
    if (opts.stunned) {
      const stunOsc = ctx.createOscillator();
      const stunGain = ctx.createGain();
      stunOsc.type = 'triangle';
      stunOsc.frequency.setValueAtTime(760 * jitter, now);
      stunOsc.frequency.exponentialRampToValueAtTime(280, now + 0.16);
      stunGain.gain.setValueAtTime(0.085, now);
      stunGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      stunOsc.connect(stunGain);
      stunGain.connect(this.getOutput(ctx));
      stunOsc.start(now);
      stunOsc.stop(now + 0.18);
    }
  }

  public playParryRaise(parryNova = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.055);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.08);

    if (parryNova) {
      [880, 1320].forEach((f, idx) => {
        const aura = ctx.createOscillator();
        const aGain = ctx.createGain();
        aura.type = 'sine';
        aura.frequency.setValueAtTime(f, now);
        aGain.gain.setValueAtTime(0.045 / (idx + 1), now);
        aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        aura.connect(aGain);
        aGain.connect(this.getOutput(ctx));
        aura.start(now);
        aura.stop(now + 0.15);
      });
    }
  }

  public playParryNovaExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(135, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    bGain.gain.setValueAtTime(0.24, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    boom.connect(bGain);
    bGain.connect(this.getOutput(ctx));
    boom.start(now);
    boom.stop(now + 0.35);

    [987.77, 1479.98, 1975.53].forEach((f, idx) => {
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = idx === 0 ? 'triangle' : 'sine';
      chime.frequency.setValueAtTime(f, now);
      chime.frequency.exponentialRampToValueAtTime(f * 1.08, now + 0.24);
      cGain.gain.setValueAtTime(0.075 / (idx + 1), now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      chime.connect(cGain);
      cGain.connect(this.getOutput(ctx));
      chime.start(now);
      chime.stop(now + 0.3);
    });

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(1950, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.25);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, 0.08, 0.28);
  }

  public playDiveSlam(meteor = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(meteor ? 120 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(meteor ? 24 : 34, now + (meteor ? 0.38 : 0.26));
    gain.gain.setValueAtTime(meteor ? 0.27 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (meteor ? 0.4 : 0.27));
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + (meteor ? 0.42 : 0.28));

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(meteor ? 1650 : 750, now);
    if (meteor) lp.frequency.exponentialRampToValueAtTime(200, now + 0.38);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(meteor ? 0.24 : 0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (meteor ? 0.4 : 0.2));
    src.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, 0, meteor ? 0.42 : 0.22);

    if (meteor) {
      const emberSrc = ctx.createBufferSource();
      emberSrc.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2350, now);
      const eGain = ctx.createGain();
      eGain.gain.setValueAtTime(0.12, now);
      eGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      emberSrc.connect(hp);
      hp.connect(eGain);
      eGain.connect(this.getOutput(ctx));
      emberSrc.start(now, 0.2, 0.32);
    }
  }

  public playHealChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.085, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  public playDropSpawn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [784, 1174].forEach((f, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  public playWeaponPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((f, idx) => {
      const start = now + idx * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.075, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + 0.13);
    });
  }

  public playSuperSkillPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 987.77, 1318.51].forEach((f, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.095, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playSuperSkillActivate(skill: string): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    if (skill === 'lightning_dash') {
      // Rising electric capacitor surge + crackling static snap
      [587.33, 880, 1174.66, 1760].forEach((f, idx) => {
        const t0 = now + idx * 0.036;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 1.06, t0 + 0.16);
        g.gain.setValueAtTime(0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(g);
        g.connect(this.getOutput(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });

      const zap = ctx.createOscillator();
      const zBp = ctx.createBiquadFilter();
      const zGain = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(320, now);
      zap.frequency.exponentialRampToValueAtTime(1620, now + 0.22);
      zBp.type = 'bandpass';
      zBp.Q.value = 2.0;
      zBp.frequency.setValueAtTime(1100, now);
      zGain.gain.setValueAtTime(0.11, now);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      zap.connect(zBp);
      zBp.connect(zGain);
      zGain.connect(this.getOutput(ctx));
      zap.start(now);
      zap.stop(now + 0.25);

      const crackle = ctx.createBufferSource();
      crackle.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2700, now);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.13, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      crackle.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.getOutput(ctx));
      crackle.start(now, 0.1, 0.24);
    } else if (skill === 'meteor_slam') {
      // Magma shockwave detonation + fiery ignition chord
      [392, 587.33, 783.99, 1046.5].forEach((f, idx) => {
        const t0 = now + idx * 0.04;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.085, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(g);
        g.connect(this.getOutput(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });

      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.34);
      sGain.gain.setValueAtTime(0.24, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      sub.connect(sGain);
      sGain.connect(this.getOutput(ctx));
      sub.start(now);
      sub.stop(now + 0.38);

      const blast = ctx.createBufferSource();
      blast.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(1480, now + 0.12);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.36);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.21, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      blast.connect(bp);
      bp.connect(bGain);
      bGain.connect(this.getOutput(ctx));
      blast.start(now, 0.05, 0.4);
    } else if (skill === 'parry_nova') {
      // Golden radiant aegis barrier activation
      [523.25, 659.25, 783.99, 1174.66].forEach((f, idx) => {
        const t0 = now + idx * 0.042;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 3 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.09, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
        osc.connect(g);
        g.connect(this.getOutput(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.34);
      });

      const hum = ctx.createOscillator();
      const hGain = ctx.createGain();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(220, now);
      hum.frequency.exponentialRampToValueAtTime(330, now + 0.28);
      hGain.gain.setValueAtTime(0.11, now);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      hum.connect(hGain);
      hGain.connect(this.getOutput(ctx));
      hum.start(now);
      hum.stop(now + 0.34);
    } else {
      // blade_flurry: Triple steel-sing burst + supersonic wind vortex
      [1380, 1740, 2240].forEach((f, idx) => {
        const t0 = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 0.82, t0 + 0.16);
        g.gain.setValueAtTime(0.07, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(g);
        g.connect(this.getOutput(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.19);
      });

      const swirl = ctx.createBufferSource();
      swirl.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(1850, now);
      bp.frequency.exponentialRampToValueAtTime(720, now + 0.24);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.16, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      swirl.connect(bp);
      bp.connect(sGain);
      sGain.connect(this.getOutput(ctx));
      swirl.start(now, 0.15, 0.28);
    }
  }

  public playSlashWaveLaunch(kind: 'blade' | 'fire', burstCount = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const volScale = burstCount > 1 ? 0.72 : 1.0;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = kind === 'blade' ? 2.6 : 1.3;
    bp.frequency.setValueAtTime(kind === 'blade' ? 2100 : 880, now);
    bp.frequency.exponentialRampToValueAtTime(kind === 'blade' ? 620 : 340, now + 0.13);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11 * volScale, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, Math.random() * 0.3, 0.15);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = kind === 'blade' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(kind === 'blade' ? 1480 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'blade' ? 840 : 280, now + 0.11);
    oGain.gain.setValueAtTime(0.048 * volScale, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(oGain);
    oGain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playLightningDashImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const arc = ctx.createOscillator();
    const arcBp = ctx.createBiquadFilter();
    const arcGain = ctx.createGain();
    arc.type = 'sawtooth';
    arc.frequency.setValueAtTime(1760, now);
    arc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    arcBp.type = 'bandpass';
    arcBp.Q.value = 1.6;
    arcBp.frequency.setValueAtTime(1400, now);
    arcGain.gain.setValueAtTime(0.14, now);
    arcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    arc.connect(arcBp);
    arcBp.connect(arcGain);
    arcGain.connect(this.getOutput(ctx));
    arc.start(now);
    arc.stop(now + 0.2);

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(124, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    sGain.gain.setValueAtTime(0.21, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(sGain);
    sGain.connect(this.getOutput(ctx));
    sub.start(now);
    sub.stop(now + 0.27);

    const snap = ctx.createBufferSource();
    snap.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    snap.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    snap.start(now, 0.05, 0.2);
  }

  public playThunderStrike(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.34);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.21, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));
    src.start(now, 0, 0.36);

    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(115, now);
    boom.frequency.exponentialRampToValueAtTime(30, now + 0.28);
    bGain.gain.setValueAtTime(0.18, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    boom.connect(bGain);
    bGain.connect(this.getOutput(ctx));
    boom.start(now);
    boom.stop(now + 0.31);
  }

  // Fierce, guttural beast snarl with saturated vocal cord modulation
  public playDragonSnarl(enraged = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = enraged ? 0.44 : 0.3;

    const cord = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const formant = ctx.createBiquadFilter();
    const mainGain = ctx.createGain();

    cord.type = 'sawtooth';
    cord.frequency.setValueAtTime(enraged ? 118 : 92, now);
    cord.frequency.exponentialRampToValueAtTime(enraged ? 58 : 50, now + dur);

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(enraged ? 59 : 46, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(enraged ? 38 : 28, now);
    lfoGain.gain.setValueAtTime(26, now);
    lfo.connect(lfoGain);
    lfoGain.connect(cord.frequency);

    shaper.curve = this.getDistortionCurve();
    formant.type = 'bandpass';
    formant.Q.value = 1.6;
    formant.frequency.setValueAtTime(enraged ? 480 : 360, now);
    formant.frequency.linearRampToValueAtTime(enraged ? 280 : 210, now + dur);

    mainGain.gain.setValueAtTime(0.001, now);
    mainGain.gain.linearRampToValueAtTime(enraged ? 0.19 : 0.13, now + 0.045);
    mainGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    cord.connect(shaper);
    sub.connect(shaper);
    shaper.connect(formant);
    formant.connect(mainGain);
    mainGain.connect(this.getOutput(ctx));

    cord.start(now);
    sub.start(now);
    lfo.start(now);
    cord.stop(now + dur + 0.02);
    sub.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  // Piercing dragon screech when taking burst/critical hits
  public playDragonScreech(enraged = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = enraged ? 0.36 : 0.26;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(enraged ? 520 : 410, now);
    osc.frequency.exponentialRampToValueAtTime(enraged ? 210 : 175, now + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(42, now);
    lfoGain.gain.setValueAtTime(35, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    shaper.curve = this.getDistortionCurve();
    bp.type = 'bandpass';
    bp.Q.value = 2.0;
    bp.frequency.setValueAtTime(enraged ? 1150 : 920, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(enraged ? 0.14 : 0.1, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(shaper);
    shaper.connect(bp);
    bp.connect(gain);
    gain.connect(this.getOutput(ctx));

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  // Death fake-out collapse groan before erupting into Phase 2
  public playDeathFakeoutCollapse(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.7);
  }

  // Pressurized real-flame combustion + roaring whoosh & crackle (louder & heavier in Phase 2)
  public playRealisticFireBreath(enraged = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = enraged ? 0.92 : 0.52;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Layer 1: Low-end combustion roar
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuf;
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.setValueAtTime(enraged ? 340 : 240, now);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, now);
    rumbleGain.gain.linearRampToValueAtTime(enraged ? 0.28 : 0.16, now + 0.08);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    rumbleSrc.connect(rumbleLp);
    rumbleLp.connect(rumbleGain);
    rumbleGain.connect(this.getOutput(ctx));
    rumbleSrc.start(now, 0.1, dur + 0.05);

    // Layer 2: Pressurized inferno mid-whoosh
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = noiseBuf;
    const flameFilter = ctx.createBiquadFilter();
    flameFilter.type = 'bandpass';
    flameFilter.Q.value = 0.85;
    flameFilter.frequency.setValueAtTime(enraged ? 480 : 380, now);
    flameFilter.frequency.exponentialRampToValueAtTime(enraged ? 1320 : 880, now + dur * 0.25);
    flameFilter.frequency.exponentialRampToValueAtTime(260, now + dur);

    const flameGain = ctx.createGain();
    flameGain.gain.setValueAtTime(0.001, now);
    flameGain.gain.linearRampToValueAtTime(enraged ? 0.26 : 0.17, now + 0.07);
    flameGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    flameSrc.connect(flameFilter);
    flameFilter.connect(flameGain);
    flameGain.connect(this.getOutput(ctx));
    flameSrc.start(now, Math.random() * 0.25, dur + 0.05);

    // Layer 3: Intense ember crackle & hiss
    const sizzleSrc = ctx.createBufferSource();
    sizzleSrc.buffer = noiseBuf;
    const sizzleFilter = ctx.createBiquadFilter();
    sizzleFilter.type = 'highpass';
    sizzleFilter.frequency.setValueAtTime(enraged ? 2100 : 2500, now);
    const sizzleGain = ctx.createGain();
    sizzleGain.gain.setValueAtTime(0.001, now);
    sizzleGain.gain.linearRampToValueAtTime(enraged ? 0.14 : 0.075, now + 0.06);
    sizzleGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.94);
    sizzleSrc.connect(sizzleFilter);
    sizzleFilter.connect(sizzleGain);
    sizzleGain.connect(this.getOutput(ctx));
    sizzleSrc.start(now, 0.35, dur + 0.04);

    // Layer 4: Throat growl under the flame blast
    this.playDragonSnarl(enraged);
  }

  public playWyvernTelegraph(kind: 'crystal' | 'tail' | 'swoop' | 'blink', enraged = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'swoop' || kind === 'tail') {
      this.playDragonSnarl(enraged);
    } else if (kind === 'crystal' && enraged) {
      this.playDragonScreech(true);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'crystal') {
      osc.type = enraged ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(enraged ? 340 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(enraged ? 1360 : 1220, now + 0.22);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (kind === 'tail') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else if (kind === 'blink') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    }

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playWingGust(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.24);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    noise.start(now, 0.1, 0.28);
  }

  // Dramatic Infernal Phase 2 Awakening Roar (multi-layered beast roar + volcanic detonation)
  public playPhaseTwoRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 1.05;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const sub = ctx.createOscillator();
    const roar = ctx.createOscillator();
    const screech = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.linearRampToValueAtTime(145, now + 0.2);
    sub.frequency.exponentialRampToValueAtTime(42, now + dur);

    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(210, now);
    roar.frequency.linearRampToValueAtTime(340, now + 0.18);
    roar.frequency.exponentialRampToValueAtTime(84, now + dur);

    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(480, now + 0.04);
    screech.frequency.exponentialRampToValueAtTime(190, now + dur * 0.85);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(30, now);
    lfo.connect(lfoGain);
    lfoGain.connect(roar.frequency);

    shaper.curve = this.getDistortionCurve();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(shaper);
    roar.connect(shaper);
    screech.connect(shaper);
    shaper.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutput(ctx));

    // Volcanic inferno air detonation
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(640, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.getOutput(ctx));

    sub.start(now);
    roar.start(now);
    screech.start(now + 0.04);
    lfo.start(now);
    nSrc.start(now, 0, dur);
    sub.stop(now + dur + 0.02);
    roar.stop(now + dur + 0.02);
    screech.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  // Heavy earth-shaking body crash when the dragon collapses onto the arena ground
  public playGroundCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.36);
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sGain);
    sGain.connect(this.getOutput(ctx));
    sub.start(now);
    sub.stop(now + 0.4);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, 0, 0.34);
  }

  // Massive fiery shockwave detonation as the Infernal Phase 2 Dragon awakens
  public playInfernalExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.95;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(140, now);
    boom.frequency.exponentialRampToValueAtTime(26, now + 0.55);
    boomGain.gain.setValueAtTime(0.32, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    boom.connect(boomGain);
    boomGain.connect(this.getOutput(ctx));
    boom.start(now);
    boom.stop(now + 0.6);

    const blastSrc = ctx.createBufferSource();
    blastSrc.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + dur);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.3, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    blastSrc.connect(bp);
    bp.connect(bGain);
    bGain.connect(this.getOutput(ctx));
    blastSrc.start(now, 0.05, dur + 0.05);

    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.16, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    crackleSrc.connect(hp);
    hp.connect(cGain);
    cGain.connect(this.getOutput(ctx));
    crackleSrc.start(now, 0.2, 0.7);
  }

  public playEmptyClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playWarriorAwakening(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Rising solar chord + blazing flame surge
    [293.66, 440, 587.33, 880].forEach((f, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, start + 0.55);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.68);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + 0.7);
    });

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(1750, now + 0.45);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.14);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, 0.1, 0.9);
  }

  public playDragonFuriousRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 1.25;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const sub = ctx.createOscillator();
    const roar = ctx.createOscillator();
    const screech = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(84, now);
    sub.frequency.linearRampToValueAtTime(160, now + 0.22);
    sub.frequency.exponentialRampToValueAtTime(36, now + dur);

    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(240, now);
    roar.frequency.linearRampToValueAtTime(420, now + 0.2);
    roar.frequency.exponentialRampToValueAtTime(92, now + dur);

    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(640, now + 0.05);
    screech.frequency.exponentialRampToValueAtTime(240, now + dur * 0.9);

    shaper.curve = this.getDistortionCurve();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2100, now);
    lp.frequency.exponentialRampToValueAtTime(520, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(shaper);
    roar.connect(shaper);
    screech.connect(shaper);
    shaper.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutput(ctx));

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(820, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.25, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.getOutput(ctx));

    sub.start(now);
    roar.start(now);
    screech.start(now + 0.05);
    nSrc.start(now, 0, dur);
    sub.stop(now + dur + 0.02);
    roar.stop(now + dur + 0.02);
    screech.stop(now + dur + 0.02);
  }

  public playFlamePillarErupt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(260, now);
    bp.frequency.exponentialRampToValueAtTime(1100, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.getOutput(ctx));
    src.start(now, 0.15, 0.46);
  }

  public playOrbDetonate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // 3-second rising volcanic & heroic harmonic charge for "THE LAST DANCE" standoff
  public playLastDanceCharge(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 2.95;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Rising sub-bass rumble & heroic brassy fifth
    [55, 82.41, 110].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.48, now + dur);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.exponentialRampToValueAtTime(980, now + dur);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.07, now + 0.6);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.2 : 0.11, now + dur - 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });

    // Swirling wind/firestorm tension bed
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.18, now + 0.8);
    nGain.gain.linearRampToValueAtTime(0.24, now + dur - 0.12);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    src.start(now, 0, dur + 0.05);
    src.stop(now + dur + 0.05);
  }

  // Deep, heavy, gravelly masculine warrior voice booming: "The Last Dance!"
  // Crafted with low glottal pulse + sub-chest resonance + vocal-fry rasp + parallel F1/F2/F3 formants + arena reverb
  public playLastDanceVoice(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const totalDur = 1.85;

    // Master bus + cathedral reverb taps
    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.92;
    const wetBus = ctx.createGain();
    wetBus.gain.value = 0.42;

    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 1280;

    dryBus.connect(this.getOutput(ctx));
    wetBus.connect(reverbLp);
    reverbLp.connect(this.getOutput(ctx));

    [0.038, 0.071, 0.118].forEach((delaySec, idx) => {
      const del = ctx.createDelay(0.25);
      del.delayTime.value = delaySec;
      const tapGain = ctx.createGain();
      tapGain.gain.value = 0.42 / (idx + 1);
      dryBus.connect(del);
      del.connect(tapGain);
      tapGain.connect(wetBus);
    });

    // Glottal source (deep ~78-94Hz baritone-bass) + sub-octave chest weight + vocal fry rasp
    const voiceCore = ctx.createOscillator();
    voiceCore.type = 'sawtooth';
    const voiceWarm = ctx.createOscillator();
    voiceWarm.type = 'sawtooth';
    const subChest = ctx.createOscillator();
    subChest.type = 'triangle';

    // Gravelly vocal-cord LFO (subtle 29Hz rasp on pitch + saturation)
    const gravelLfo = ctx.createOscillator();
    gravelLfo.type = 'sine';
    gravelLfo.frequency.setValueAtTime(29, now);
    const gravelDepth = ctx.createGain();
    gravelDepth.gain.setValueAtTime(4.2, now);
    gravelLfo.connect(gravelDepth);
    gravelDepth.connect(voiceCore.frequency);

    // Pitch contour for: "The ... Laaaast ... Daaaance!"
    voiceCore.frequency.setValueAtTime(78, now);
    voiceCore.frequency.linearRampToValueAtTime(84, now + 0.14);
    voiceCore.frequency.setValueAtTime(88, now + 0.22);
    voiceCore.frequency.linearRampToValueAtTime(76, now + 0.56);
    voiceCore.frequency.setValueAtTime(94, now + 0.72);
    voiceCore.frequency.exponentialRampToValueAtTime(68, now + 1.38);

    voiceWarm.frequency.setValueAtTime(78 * 0.994, now);
    voiceWarm.frequency.linearRampToValueAtTime(84 * 0.994, now + 0.14);
    voiceWarm.frequency.setValueAtTime(88 * 0.994, now + 0.22);
    voiceWarm.frequency.linearRampToValueAtTime(76 * 0.994, now + 0.56);
    voiceWarm.frequency.setValueAtTime(94 * 0.994, now + 0.72);
    voiceWarm.frequency.exponentialRampToValueAtTime(68 * 0.994, now + 1.38);

    subChest.frequency.setValueAtTime(39, now);
    subChest.frequency.setValueAtTime(44, now + 0.22);
    subChest.frequency.setValueAtTime(47, now + 0.72);
    subChest.frequency.exponentialRampToValueAtTime(34, now + 1.38);

    // Subtle waveshaper grit on vocal tract for authentic rugged warrior texture
    const raspShaper = ctx.createWaveShaper();
    raspShaper.curve = this.getDistortionCurve();
    const raspPreGain = ctx.createGain();
    raspPreGain.gain.value = 0.28;

    const tractMix = ctx.createGain();
    // Syllabic glottal envelope: "The" (0-0.18), "Last" (0.22-0.56), "Dance" (0.72-1.36)
    tractMix.gain.setValueAtTime(0.001, now);
    tractMix.gain.linearRampToValueAtTime(0.45, now + 0.04);
    tractMix.gain.linearRampToValueAtTime(0.32, now + 0.16);
    tractMix.gain.linearRampToValueAtTime(0.02, now + 0.20);
    tractMix.gain.linearRampToValueAtTime(0.72, now + 0.27);
    tractMix.gain.linearRampToValueAtTime(0.62, now + 0.50);
    tractMix.gain.linearRampToValueAtTime(0.01, now + 0.58);
    tractMix.gain.linearRampToValueAtTime(0.88, now + 0.75);
    tractMix.gain.linearRampToValueAtTime(0.75, now + 1.12);
    tractMix.gain.exponentialRampToValueAtTime(0.001, now + 1.38);

    // Natural chest breathiness layer
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = noiseBuf;
    const breathBp = ctx.createBiquadFilter();
    breathBp.type = 'bandpass';
    breathBp.Q.value = 1.2;
    breathBp.frequency.value = 1150;
    const breathGain = ctx.createGain();
    breathGain.gain.value = 0.085;
    breathSrc.connect(breathBp);
    breathBp.connect(breathGain);
    breathGain.connect(tractMix);

    voiceCore.connect(raspPreGain);
    voiceWarm.connect(raspPreGain);
    raspPreGain.connect(raspShaper);
    raspShaper.connect(tractMix);

    // Parallel chest sub directly to dry/wet for deep heroic weight
    const subDirectGain = ctx.createGain();
    subDirectGain.gain.setValueAtTime(0.001, now);
    subDirectGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    subDirectGain.gain.linearRampToValueAtTime(0.04, now + 0.2);
    subDirectGain.gain.linearRampToValueAtTime(0.24, now + 0.28);
    subDirectGain.gain.linearRampToValueAtTime(0.04, now + 0.58);
    subDirectGain.gain.linearRampToValueAtTime(0.32, now + 0.76);
    subDirectGain.gain.exponentialRampToValueAtTime(0.001, now + 1.38);
    subChest.connect(subDirectGain);
    subDirectGain.connect(dryBus);

    // 3 Parallel Vocal Formant Filters (F1, F2, F3) shaped across phonemes
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 4.2;
    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 1.45;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 6.2;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.92;

    const f3 = ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.Q.value = 7.5;
    const f3Gain = ctx.createGain();
    f3Gain.gain.value = 0.42;

    // Formant trajectories: "ðə" -> "l æ" -> "d æ n"
    f1.frequency.setValueAtTime(460, now);
    f1.frequency.setValueAtTime(340, now + 0.21);
    f1.frequency.linearRampToValueAtTime(670, now + 0.31);
    f1.frequency.setValueAtTime(670, now + 0.50);
    f1.frequency.setValueAtTime(300, now + 0.70);
    f1.frequency.linearRampToValueAtTime(660, now + 0.80);
    f1.frequency.linearRampToValueAtTime(320, now + 1.18);

    f2.frequency.setValueAtTime(1120, now);
    f2.frequency.setValueAtTime(980, now + 0.21);
    f2.frequency.linearRampToValueAtTime(1540, now + 0.31);
    f2.frequency.setValueAtTime(1480, now + 0.50);
    f2.frequency.setValueAtTime(1280, now + 0.70);
    f2.frequency.linearRampToValueAtTime(1520, now + 0.80);
    f2.frequency.linearRampToValueAtTime(1080, now + 1.18);

    f3.frequency.setValueAtTime(2280, now);
    f3.frequency.setValueAtTime(2420, now + 0.30);
    f3.frequency.setValueAtTime(2380, now + 0.80);

    tractMix.connect(f1);
    tractMix.connect(f2);
    tractMix.connect(f3);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f3.connect(f3Gain);
    f1Gain.connect(dryBus);
    f2Gain.connect(dryBus);
    f3Gain.connect(dryBus);

    // Consonant shaping bursts: "Th" (0.00), "-st" (0.53-0.62), "D-" thump (0.71), "-nce" sibilant (1.20-1.46)
    const addConsonant = (offset: number, type: BiquadFilterType, freq: number, q: number, vol: number, dur: number) => {
      const t0 = now + offset;
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = noiseBuf;
      const cFlt = ctx.createBiquadFilter();
      cFlt.type = type;
      cFlt.Q.value = q;
      cFlt.frequency.setValueAtTime(freq, t0);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, t0);
      cGain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
      cGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      cSrc.connect(cFlt);
      cFlt.connect(cGain);
      cGain.connect(dryBus);
      cSrc.start(t0, 0.1, dur + 0.02);
    };

    addConsonant(0.0, 'bandpass', 1750, 1.5, 0.09, 0.06); // "Th-"
    addConsonant(0.51, 'highpass', 3800, 1.0, 0.11, 0.09); // "-s-"
    addConsonant(0.60, 'bandpass', 2400, 1.8, 0.13, 0.045); // "-t"
    addConsonant(0.71, 'lowpass', 420, 0.9, 0.22, 0.055); // heavy "D-"
    addConsonant(1.18, 'highpass', 4300, 1.1, 0.14, 0.26); // "-nce!"

    // Deep heroic sub-boom impact punctuating "Dance!"
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(118, now + 0.71);
    boom.frequency.exponentialRampToValueAtTime(30, now + 1.25);
    boomGain.gain.setValueAtTime(0.24, now + 0.71);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 1.28);
    boom.connect(boomGain);
    boomGain.connect(this.getOutput(ctx));

    voiceCore.start(now);
    voiceWarm.start(now);
    subChest.start(now);
    gravelLfo.start(now);
    breathSrc.start(now, 0, totalDur);
    boom.start(now + 0.71);

    voiceCore.stop(now + 1.42);
    voiceWarm.stop(now + 1.42);
    subChest.stop(now + 1.42);
    gravelLfo.stop(now + 1.42);
    breathSrc.stop(now + 1.42);
    boom.stop(now + 1.3);
  }

  public playWingClapBoom(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.34);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.38);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    const nG = ctx.createGain();
    nG.gain.setValueAtTime(0.22, now);
    nG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(lp);
    lp.connect(nG);
    nG.connect(this.getOutput(ctx));
    src.start(now, 0, 0.3);
  }

  public playVortexSpin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.25);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.getOutput(ctx));
    src.start(now, 0.1, 0.7);
  }

  public playJump(jumpIndex = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startF = jumpIndex === 3 ? 440 : jumpIndex === 2 ? 320 : 210;
    const endF = jumpIndex === 3 ? 820 : jumpIndex === 2 ? 620 : 460;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.085);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playDash(lightning = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.09);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.getOutput(ctx));
    noise.start(now, 0.2, 0.11);

    if (lightning) {
      const zap = ctx.createOscillator();
      const zGain = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(980, now);
      zap.frequency.exponentialRampToValueAtTime(280, now + 0.11);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(1250, now);
      zGain.gain.setValueAtTime(0.085, now);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      zap.connect(bp);
      bp.connect(zGain);
      zGain.connect(this.getOutput(ctx));
      zap.start(now);
      zap.stop(now + 0.13);
    }
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [
      { f: 523.25, t: 0, d: 0.12 },
      { f: 659.25, t: 0.12, d: 0.12 },
      { f: 783.99, t: 0.24, d: 0.12 },
      { f: 1046.5, t: 0.37, d: 0.42 },
    ];
    fanfare.forEach(({ f, t, d }) => {
      const start = now + t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + d);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + d + 0.02);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { f: 392.0, t: 0, d: 0.16 },
      { f: 349.23, t: 0.16, d: 0.16 },
      { f: 311.13, t: 0.32, d: 0.16 },
      { f: 261.63, t: 0.48, d: 0.42 },
    ];
    notes.forEach(({ f, t, d }) => {
      const start = now + t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + d);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(start);
      osc.stop(start + d + 0.02);
    });
  }

  // Sinister multi-syllable echoing Dragon laugh ("HAA-HA-HA-HAA")
  public playDragonLaugh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bursts = [
      { t: 0.0, f: 112, dur: 0.22 },
      { t: 0.24, f: 96, dur: 0.2 },
      { t: 0.47, f: 84, dur: 0.22 },
      { t: 0.72, f: 74, dur: 0.36 },
    ];
    bursts.forEach(({ t, f, dur }) => {
      const t0 = now + t;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const shaper = ctx.createWaveShaper();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.18, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t0 + dur);

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(f * 0.55, t0);
      sub.frequency.exponentialRampToValueAtTime(f * 0.38, t0 + dur);

      shaper.curve = this.getDistortionCurve();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(460, t0);
      bp.frequency.linearRampToValueAtTime(250, t0 + dur);

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.17, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc.connect(shaper);
      sub.connect(shaper);
      shaper.connect(bp);
      bp.connect(g);
      g.connect(this.getOutput(ctx));

      osc.start(t0);
      sub.start(t0);
      osc.stop(t0 + dur + 0.02);
      sub.stop(t0 + dur + 0.02);
    });
  }

  // Low gritty Warrior chuckle before rising
  public playWarriorChuckle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.16, 0.32].forEach((offset, idx) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const base = 115 - idx * 8;
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 0.78, t0 + 0.11);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.09, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.13);
    });
  }

  // Faint metallic sword scrape on stone during exhausted walk
  public playBladeScrape(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4.0;
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.linearRampToValueAtTime(1120, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.getOutput(ctx));
    src.start(now, 0.15, 0.2);
  }

  // Heavy fatal steel severing slash for Warrior Victory cutscene
  public playDecapitateSlash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playComboSlash(3, true, 'katana');
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.38);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.42);
  }

  // Visceral jaw snap + devour crunch for Dragon Defeat cutscene
  public playDragonDevour(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playDragonSnarl(true);
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now + 0.05);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.getOutput(ctx));
    src.start(now + 0.04, 0.1, 0.38);
  }

  // Deliberate weapon wind-up heft cue (heavy pull-back for Axe/Mace, crisp draw for Katana/Spear)
  public playWeaponWindup(weapon: WeaponType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const isHeavy = weapon === 'axe' || weapon === 'mace';
    const isLight = weapon === 'daggers' || weapon === 'katana';

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = isHeavy ? 1.5 : 2.6;
    bp.frequency.setValueAtTime(isHeavy ? 240 : isLight ? 1850 : 920, now);
    bp.frequency.exponentialRampToValueAtTime(isHeavy ? 440 : isLight ? 2900 : 1480, now + (isHeavy ? 0.16 : 0.065));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isHeavy ? 0.085 : 0.04, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.17 : 0.075));

    src.connect(bp);
    bp.connect(g);
    g.connect(this.getOutput(ctx));
    src.start(now, Math.random() * 0.4, isHeavy ? 0.18 : 0.085);

    if (isHeavy) {
      const heft = ctx.createOscillator();
      const hg = ctx.createGain();
      heft.type = 'triangle';
      heft.frequency.setValueAtTime(weapon === 'mace' ? 92 : 112, now);
      heft.frequency.exponentialRampToValueAtTime(58, now + 0.15);
      hg.gain.setValueAtTime(0.055, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      heft.connect(hg);
      hg.connect(this.getOutput(ctx));
      heft.start(now);
      heft.stop(now + 0.17);
    }
  }

  // Enemy frontal shield/blade guard clang (sparking metallic deflection)
  public playEnemyGuardClang(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [890, 1410, 2190, 3120];
    partials.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(f * (0.97 + Math.random() * 0.06), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.22);
      g.gain.setValueAtTime(0.055 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  // Guard-Break / Poise Shatter visceral snap
  public playPoiseBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.28);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.32);

    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1680, now);
    ring.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    rg.gain.setValueAtTime(0.09, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    ring.connect(rg);
    rg.connect(this.getOutput(ctx));
    ring.start(now);
    ring.stop(now + 0.26);
  }

  // Spine-chilling Undertaker-style Dark Cathedral Funeral Gong Toll!
  public playUndertakerGong(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Inharmonic bronze cathedral bell partials rooted on D2 (73.4 Hz)
    const partials: Array<[number, number, number, OscillatorType]> = [
      [73.42, 0.28, 3.1, 'sine'],
      [110.0, 0.16, 2.7, 'triangle'],
      [146.83, 0.18, 2.4, 'sine'],
      [174.61, 0.12, 2.1, 'sine'],
      [219.5, 0.11, 1.9, 'triangle'],
      [293.66, 0.09, 1.6, 'sine'],
      [371.2, 0.06, 1.3, 'sine'],
      [518.0, 0.035, 0.85, 'sine'],
    ];

    for (const [freq, vol, dur, type] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.988, now + dur);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }

    // Metallic striker clapper transient
    const noiseBuf = this.getNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.getOutput(ctx));
    src.start(now, 0, 0.24);
  }

  // Visceral Undertaker Chokeslam / Tombstone / Last Ride floor-cracking slam
  public playHeavySlam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.42);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(sg);
    sg.connect(this.getOutput(ctx));
    sub.start(now);
    sub.stop(now + 0.47);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.36);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.getOutput(ctx));
    src.start(now, 0, 0.4);
  }

  // Ominous void-chain rattle & bind lock (Shadow Tether Pull / Hell's Gate Void Bind)
  public playChainBind(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180 + i * 240, t);
      osc.frequency.exponentialRampToValueAtTime(560, t + 0.09);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  // Undertaker Sit-Up Resurrection eerie surge + lightning snap
  public playSitUpResurrect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playUndertakerGong();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.45);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.68);
  }

  // Rare Crimson Blood Flask / Ancient Relic discovery chime (Dorian minor shimmer)
  public playRarePickupChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 523.25, 659.25, 739.99, 880]; // A4 C5 E5 F#5 A5 (A Dorian)
    notes.forEach((f, idx) => {
      const t = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  // Gothic Loot Chest creak + latch pop + treasure sparkle arpeggio
  public playChestOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Iron latch clack
    const clack = ctx.createOscillator();
    const cGain = ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(220, now);
    clack.frequency.exponentialRampToValueAtTime(85, now + 0.08);
    cGain.gain.setValueAtTime(0.16, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clack.connect(cGain);
    cGain.connect(this.getOutput(ctx));
    clack.start(now);
    clack.stop(now + 0.1);

    // Bright treasure chime
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + 0.07 + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  // Crisp metallic loot drop clink when an enemy squad clears
  public playLootDrop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [698.46, 987.77, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  // Solid metallic equip/swap sound
  public playEquipSwap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // Solid iron shield CLANG! on block (forged plate resonance + heavy impact thud)
  public playShieldBlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Heavy iron plate thud
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(175, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.17);
    tg.gain.setValueAtTime(0.25, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    thud.connect(tg);
    tg.connect(this.getOutput(ctx));
    thud.start(now);
    thud.stop(now + 0.2);

    // Metallic strike transient
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(1450, now);
    bp.frequency.exponentialRampToValueAtTime(580, now + 0.085);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.getOutput(ctx));
    src.start(now, Math.random() * 0.3, 0.11);

    // Inharmonic iron CLANG partials
    const partials: Array<[number, number, number, OscillatorType]> = [
      [440, 0.11, 0.22, 'square'],
      [712, 0.09, 0.2, 'triangle'],
      [1140, 0.065, 0.18, 'sine'],
      [1680, 0.04, 0.14, 'sine'],
    ];
    for (const [freq, vol, dur, type] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(freq * 1.15, now);
      flt.Q.value = 1.6;
      osc.type = type;
      osc.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + dur + 0.015);
    }
  }
}

const rawSound = new RealisticBattleAudioEngine();

export const sound: RealisticBattleAudioEngine = new Proxy(rawSound, {
  get(target, prop, receiver) {
    const val = Reflect.get(target, prop, receiver);
    if (typeof val !== 'function') return val;
    return (...args: unknown[]) => {
      try {
        return (val as (...a: unknown[]) => unknown).apply(target, args);
      } catch {
        return undefined;
      }
    };
  },
});
