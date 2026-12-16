// Ancient Dark Folklore Soundtrack Engine (100% Web Audio API)
// Modal dark fantasy instrumentation: Bowed Cello / Hurdy-Gurdy Drone, Breathy Duduk / Ney Flute,
// Modal Oud / Lute Plucks, Ritual Frame Drums (Bendir / Daf), and Distant Temple / Funeral Gongs.
// Scales: D Phrygian Dominant (Hijaz) for Dragon & NightBorne battles; D Dorian Minor for Zone 2 exploration.

export type BossMusicMode =
  | 'intro'
  | 'combat'
  | 'phase2'
  | 'last_dance'
  | 'zone2_explore'
  | 'nightborne'
  | 'nightborne_phase2'
  | 'ending';

const NOTE_FREQ: Record<string, number> = {
  D1: 36.71,
  Eb1: 38.89,
  E1: 41.2,
  F1: 43.65,
  Fs1: 46.25,
  G1: 49.0,
  Ab1: 51.91,
  A1: 55.0,
  Bb1: 58.27,
  B1: 61.74,
  C2: 65.41,
  Cs2: 69.3,
  D2: 73.42,
  Eb2: 77.78,
  E2: 82.41,
  F2: 87.31,
  Fs2: 92.5,
  G2: 98.0,
  Ab2: 103.83,
  A2: 110.0,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Ab5: 830.61,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  D6: 1174.66,
};

function freq(note: string): number {
  return NOTE_FREQ[note] ?? 146.83;
}

interface FolkloreBar {
  drone: string;
  fifth: string;
  chord: [string, string, string];
  bell?: string;
}

// 16-bar D Phrygian Dominant / Hijaz (D Eb F# G A Bb C) progression for Dragon & Boss rituals
const HIJAZ_BARS: FolkloreBar[] = [
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'Fs3', 'A3'], bell: 'D4' },
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'A3', 'D4'] },
  { drone: 'Eb2', fifth: 'Bb2', chord: ['Eb3', 'G3', 'Bb3'] },
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'Fs3', 'A3'] },
  { drone: 'G1', fifth: 'D2', chord: ['G2', 'Bb2', 'D3'], bell: 'G4' },
  { drone: 'Eb2', fifth: 'Bb2', chord: ['Eb3', 'G3', 'Bb3'] },
  { drone: 'C2', fifth: 'G2', chord: ['C3', 'Eb3', 'G3'] },
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'Fs3', 'A3'] },
  // Bars 8-9: Ritual Drop & Ominous Swell
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'A3', 'Eb4'], bell: 'D3' },
  { drone: 'Eb2', fifth: 'A2', chord: ['Eb3', 'Fs3', 'A3'] },
  // Bars 10-15: Ancient War Chant Surge
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'Fs3', 'A3'], bell: 'A4' },
  { drone: 'G1', fifth: 'D2', chord: ['G2', 'Bb2', 'D3'] },
  { drone: 'Eb2', fifth: 'Bb2', chord: ['Eb3', 'G3', 'Bb3'] },
  { drone: 'C2', fifth: 'G2', chord: ['C3', 'G3', 'Bb3'] },
  { drone: 'Bb1', fifth: 'F2', chord: ['Bb2', 'D3', 'G3'], bell: 'Eb4' },
  { drone: 'A1', fifth: 'E2', chord: ['A2', 'Eb3', 'Fs3'] },
];

// 8-bar D Dorian Minor (D E F G A B C) progression for eerie Zone 2 subterranean exploration
const DORIAN_EXPLORE_BARS: FolkloreBar[] = [
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'F3', 'A3'], bell: 'D4' },
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'E3', 'A3'] },
  { drone: 'C2', fifth: 'G2', chord: ['C3', 'E3', 'G3'] },
  { drone: 'G1', fifth: 'D2', chord: ['G2', 'B2', 'D3'] },
  { drone: 'D2', fifth: 'A2', chord: ['D3', 'F3', 'A3'], bell: 'A4' },
  { drone: 'F2', fifth: 'C3', chord: ['F3', 'A3', 'C4'] },
  { drone: 'E2', fifth: 'B2', chord: ['E3', 'G3', 'B3'] },
  { drone: 'A1', fifth: 'E2', chord: ['A2', 'C3', 'E3'] },
];

// 8-bar Gothic Funereal Phrygian progression for NightBorne Final Boss
const NIGHTBORNE_BARS: FolkloreBar[] = [
  { drone: 'D1', fifth: 'A1', chord: ['D2', 'Eb3', 'A3'], bell: 'D3' },
  { drone: 'Eb1', fifth: 'Bb1', chord: ['Eb2', 'G3', 'Bb3'] },
  { drone: 'D1', fifth: 'A1', chord: ['D2', 'Fs3', 'A3'] },
  { drone: 'C2', fifth: 'G2', chord: ['C3', 'Eb3', 'G3'], bell: 'A3' },
  { drone: 'Bb1', fifth: 'F2', chord: ['Bb2', 'D3', 'F3'] },
  { drone: 'Eb1', fifth: 'Bb1', chord: ['Eb2', 'G3', 'Bb3'], bell: 'Eb3' },
  { drone: 'G1', fifth: 'D2', chord: ['G2', 'Bb2', 'D3'] },
  { drone: 'A1', fifth: 'Eb2', chord: ['A2', 'Cs3', 'Eb3'] },
];

// Breathy Duduk / Ney Flute haunting modal melodies (32-step 2-bar phrases)
const DUDUK_HIJAZ_A: (string | null)[] = [
  'A4', null, null, null, 'Bb4', null, 'A4', null,
  'G4', null, 'Fs4', null, 'Eb4', null, null, null,
  'D4', null, null, 'Eb4', 'Fs4', null, 'G4', null,
  'Fs4', null, 'Eb4', null, 'D4', null, null, null,
];

const DUDUK_HIJAZ_B: (string | null)[] = [
  'D5', null, null, null, 'Eb5', null, 'D5', null,
  'C5', null, 'Bb4', null, 'A4', null, null, null,
  'Bb4', null, 'A4', null, 'G4', null, 'Fs4', null,
  'Eb4', null, 'Fs4', null, 'D4', null, null, null,
];

const DUDUK_SURGE: (string | null)[] = [
  'D5', null, 'Eb5', null, 'Fs5', null, 'G5', null,
  'Fs5', null, 'Eb5', null, 'D5', null, 'A4', null,
  'Bb4', null, 'C5', null, 'D5', null, 'Eb5', null,
  'D5', null, 'Bb4', null, 'A4', null, null, null,
];

const DUDUK_DORIAN_EXPLORE: (string | null)[] = [
  'A4', null, null, null, null, null, 'B4', null,
  'A4', null, null, null, 'F4', null, 'E4', null,
  'D4', null, null, null, null, null, 'F4', null,
  'G4', null, 'E4', null, 'D4', null, null, null,
];

const DUDUK_NIGHTBORNE: (string | null)[] = [
  'D5', null, null, null, 'Eb5', null, null, null,
  'D5', null, 'A4', null, 'Bb4', null, 'A4', null,
  'Fs4', null, null, null, 'G4', null, 'Fs4', null,
  'Eb4', null, null, null, 'D4', null, null, null,
];

// Oud / Lute plucked ostinatos (16 steps)
const OUD_HIJAZ_PATTERN: (string | null)[] = [
  'D3', null, 'A3', null, 'Fs3', 'G3', 'A3', null,
  'Bb3', null, 'A3', null, 'G3', 'Fs3', 'Eb3', null,
];

const OUD_DORIAN_PATTERN: (string | null)[] = [
  'D3', null, null, 'A3', null, null, 'F3', null,
  'E3', null, null, 'G3', null, null, 'D3', null,
];

const OUD_INTRO_PATTERN: (string | null)[] = [
  'D3', null, null, null, 'A3', null, 'Eb4', null,
  'D4', null, null, null, 'A3', null, 'Fs3', null,
];

const OUD_NIGHTBORNE_PATTERN: (string | null)[] = [
  'D3', null, 'Eb3', null, 'A3', null, 'D4', null,
  'Eb4', null, 'A3', null, 'G3', 'Fs3', 'Eb3', null,
];

class BossMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private cavernBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Sustained Bowed Cello / Hurdy-Gurdy Drone voices
  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private droneLfo: OscillatorNode | null = null;

  // Scheduler state
  private running = false;
  private paused = false;
  private muted = false;
  private volume = 0.75;
  private ducked = false;
  private mode: BossMusicMode = 'combat';
  private timerId: number | null = null;
  private nextStepTime = 0;
  private stepInBar = 0;
  private barIndex = 0;
  private buildupBarsLeft = 0;

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const master = ctx.createGain();
        master.gain.value = this.muted || this.paused ? 0 : Math.max(0.0001, this.volume);
        master.connect(ctx.destination);
        this.masterGain = master;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 12;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.008;
        comp.release.value = 0.22;
        comp.connect(master);

        const musicGain = ctx.createGain();
        musicGain.gain.value = this.ducked ? 0.14 : 0.36;
        musicGain.connect(comp);
        this.musicGain = musicGain;

        const dry = ctx.createGain();
        dry.gain.value = 0.92;
        dry.connect(musicGain);
        this.dryBus = dry;

        // Cavernous ancient stone hall stereo feedback delay / reverb network
        const cavernInput = ctx.createGain();
        cavernInput.gain.value = 0.42;
        this.cavernBus = cavernInput;

        const delayL = ctx.createDelay(0.8);
        delayL.delayTime.value = 0.175;
        const delayR = ctx.createDelay(0.8);
        delayR.delayTime.value = 0.262;
        const fbL = ctx.createGain();
        fbL.gain.value = 0.46;
        const fbR = ctx.createGain();
        fbR.gain.value = 0.44;
        const dampL = ctx.createBiquadFilter();
        dampL.type = 'lowpass';
        dampL.frequency.value = 1850;
        const dampR = ctx.createBiquadFilter();
        dampR.type = 'lowpass';
        dampR.frequency.value = 1600;

        cavernInput.connect(delayL);
        cavernInput.connect(delayR);
        delayL.connect(dampL);
        delayR.connect(dampR);
        dampL.connect(fbL);
        dampR.connect(fbR);
        fbL.connect(delayR);
        fbR.connect(delayL);
        dampL.connect(musicGain);
        dampR.connect(musicGain);

        this.initCelloDrone(ctx);
      }

      if (this.ctx && this.ctx.state === 'suspended' && !this.muted && !this.paused) {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private initCelloDrone(ctx: AudioContext): void {
    if (this.droneOscs.length > 0 || !this.dryBus || !this.cavernBus) return;

    // Warm resonant wooden string-body filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    // Subtle bow pressure modulation (hurdy-gurdy / bowed cello breathe)
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.28;
    lfoDepth.gain.value = 48;
    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
    lfo.start();
    this.droneLfo = lfo;

    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.cavernBus);

    // Root cello, fifth hurdy-gurdy drone, subtle detuned octave bowed string, deep sub foundation
    const specs: Array<{ type: OscillatorType; detune: number; mult: number }> = [
      { type: 'sawtooth', detune: -7, mult: 1 },
      { type: 'sawtooth', detune: 8, mult: 1 },
      { type: 'triangle', detune: -3, mult: 1.5 },
      { type: 'triangle', detune: 0, mult: 0.5 },
    ];

    const oscs: OscillatorNode[] = [];
    for (const s of specs) {
      const osc = ctx.createOscillator();
      osc.type = s.type;
      osc.frequency.value = freq('D2') * s.mult;
      osc.detune.value = s.detune;
      osc.connect(filter);
      osc.start();
      oscs.push(osc);
    }

    this.droneFilter = filter;
    this.droneGain = gain;
    this.droneOscs = oscs;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public unlock(): void {
    this.ensureGraph();
  }

  public start(mode: BossMusicMode = 'combat'): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;

    this.mode = mode;
    this.paused = false;
    this.barIndex = 0;
    this.stepInBar = 0;
    this.buildupBarsLeft = mode === 'combat' ? 1 : 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    this.updateMixGains(0.2);

    if (!this.running) {
      this.running = true;
      this.timerId = window.setInterval(() => {
        this.schedulerTick();
      }, 25);
    }
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    try {
      if (this.ctx && this.droneGain) {
        const now = this.ctx.currentTime;
        this.droneGain.gain.cancelScheduledValues(now);
        this.droneGain.gain.setTargetAtTime(0.0001, now, 0.16);
      }
      this.updateMixGains(0.2);
    } catch {
      // Ignore Web Audio cleanup errors
    }
  }

  public setIntensity(nextMode: BossMusicMode): void {
    if (this.mode === nextMode) return;
    const prevMode = this.mode;
    this.mode = nextMode;

    try {
      if (nextMode === 'combat' && prevMode === 'intro') {
        this.buildupBarsLeft = 0;
        this.barIndex = 0;
        this.stepInBar = 0;
        if (this.ctx && this.ctx.state === 'running') {
          this.playFuneralGong(this.ctx.currentTime + 0.02, 0.45, 73.42);
        }
      } else if (nextMode === 'nightborne' || nextMode === 'nightborne_phase2') {
        this.barIndex = 0;
        this.stepInBar = 0;
        if (this.ctx && this.running && this.ctx.state === 'running') {
          this.playFuneralGong(this.ctx.currentTime + 0.02, 0.72, 65.41);
        }
      } else if (nextMode === 'zone2_explore') {
        this.barIndex = 0;
        this.stepInBar = 0;
        if (this.ctx && this.droneFilter && this.droneGain) {
          const now = this.ctx.currentTime;
          this.droneFilter.frequency.setTargetAtTime(310, now, 0.35);
          this.droneGain.gain.setTargetAtTime(0.11, now, 0.3);
        }
      } else if (nextMode === 'phase2' || nextMode === 'last_dance') {
        if (this.ctx && this.running && this.ctx.state === 'running') {
          this.playFuneralGong(this.ctx.currentTime + 0.02, 0.55, 73.42);
        }
      } else if (nextMode === 'ending') {
        if (this.ctx && this.droneFilter && this.droneGain) {
          const now = this.ctx.currentTime;
          this.droneFilter.frequency.setTargetAtTime(240, now, 0.35);
          this.droneGain.gain.setTargetAtTime(0.08, now, 0.3);
        }
      }
      this.updateMixGains(0.2);
    } catch {
      // Ignore Web Audio mode transition errors
    }
  }

  public triggerFuneralGong(velocity = 0.75): void {
    const ctx = this.ensureGraph();
    if (!ctx || this.muted || this.paused || this.volume <= 0.005) return;
    try {
      this.playFuneralGong(ctx.currentTime + 0.01, velocity, 65.41);
    } catch {
      // Ignore
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.updateMixGains(0.05);
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (!muted && this.ctx && this.running && !this.paused) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        this.nextStepTime = this.ctx.currentTime + 0.04;
      }
      this.updateMixGains(0.06);
    } catch {
      // Ignore
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    try {
      this.updateMixGains(0.08);
      if (!this.ctx) return;
      if (paused && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!paused && !this.muted && this.running && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
        this.nextStepTime = this.ctx.currentTime + 0.04;
      }
    } catch {
      // Ignore
    }
  }

  public setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    this.updateMixGains(0.22);
  }

  private updateMixGains(tc: number): void {
    if (!this.ctx || !this.masterGain || !this.musicGain) return;
    try {
      const now = this.ctx.currentTime;
      const masterTarget =
        this.muted || this.paused || !this.running || this.volume <= 0.005
          ? 0.0001
          : Math.max(0.0001, this.volume);
      const baseVol =
        this.mode === 'intro' || this.mode === 'zone2_explore'
          ? 0.28
          : this.mode === 'nightborne_phase2' || this.mode === 'last_dance'
            ? 0.4
            : 0.35;
      const duckTarget = this.ducked ? 0.13 : baseVol;

      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(masterTarget, now, tc);

      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(duckTarget, now, tc);
    } catch {
      // Ignore
    }
  }

  private getStepDurationSec(): number {
    let bpm = 116;
    if (this.mode === 'intro') bpm = 86;
    else if (this.mode === 'zone2_explore') bpm = 82;
    else if (this.mode === 'combat') bpm = 118;
    else if (this.mode === 'phase2') bpm = 132;
    else if (this.mode === 'last_dance') bpm = 142;
    else if (this.mode === 'nightborne') bpm = 104;
    else if (this.mode === 'nightborne_phase2') bpm = 122;
    else if (this.mode === 'ending') bpm = 76;
    return 60 / bpm / 4; // 16th note step
  }

  private schedulerTick(): void {
    if (!this.running || this.paused || this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    try {
      const scheduleAhead = 0.14;
      const stepDur = this.getStepDurationSec();

      if (!Number.isFinite(this.nextStepTime) || this.nextStepTime < ctx.currentTime - 0.25) {
        this.nextStepTime = ctx.currentTime + 0.03;
      }

      let steps = 0;
      while (this.nextStepTime < ctx.currentTime + scheduleAhead && steps < 8) {
        this.scheduleStep(this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.advanceStep();
        steps++;
      }
    } catch {
      // Never crash scheduler
    }
  }

  private advanceStep(): void {
    this.stepInBar += 1;
    if (this.stepInBar >= 16) {
      this.stepInBar = 0;
      if (this.buildupBarsLeft > 0) {
        this.buildupBarsLeft -= 1;
      } else {
        const loopLen =
          this.mode === 'intro'
            ? 4
            : this.mode === 'zone2_explore'
              ? DORIAN_EXPLORE_BARS.length
              : this.mode === 'nightborne' || this.mode === 'nightborne_phase2'
                ? NIGHTBORNE_BARS.length
                : HIJAZ_BARS.length;
        this.barIndex = (this.barIndex + 1) % loopLen;
      }
    }
  }

  private scheduleStep(time: number, stepDur: number): void {
    if (this.mode === 'ending') {
      if (this.stepInBar === 0) {
        this.updateDrone(time, 'D2', 240, 0.075);
        if (this.barIndex % 4 === 0) {
          this.playTempleBell(time, freq('D4'), 0.16, 2.8);
        }
      }
      return;
    }

    if (this.mode === 'intro') {
      this.scheduleIntroStep(time, stepDur);
      return;
    }

    if (this.mode === 'zone2_explore') {
      this.scheduleZone2ExploreStep(time, stepDur);
      return;
    }

    if (this.mode === 'nightborne' || this.mode === 'nightborne_phase2') {
      this.scheduleNightBorneStep(time, stepDur);
      return;
    }

    if (this.buildupBarsLeft > 0) {
      this.scheduleRitualIgnitionStep(time, stepDur);
      return;
    }

    this.scheduleDragonFolkloreStep(time, stepDur);
  }

  // Opening cutscene: sparse bowed drone, ritual heartbeat drum, Oud Hijaz motif, lonely Duduk
  private scheduleIntroStep(time: number, stepDur: number): void {
    const step = this.stepInBar;
    const bar = this.barIndex % 4;

    if (step === 0) {
      const roots = ['D2', 'D2', 'Eb2', 'A1'];
      const cutoffs = [260, 320, 410, 520];
      this.updateDrone(time, roots[bar], cutoffs[bar], 0.13);
      if (bar === 0 || bar === 2) {
        this.playTempleBell(time, freq(bar === 0 ? 'D4' : 'A4'), 0.14, 2.4);
      }
    }

    // Slow ritual frame-drum heartbeat
    if (step === 0 || step === 6 || step === 12) {
      this.playFrameDrum(time, step === 0 ? 0.56 : 0.34, step === 0 ? 74 : 92, false);
    }

    const oudNote = OUD_INTRO_PATTERN[step];
    if (oudNote) {
      this.playOudPluck(time, freq(oudNote), stepDur * 3.2, 0.2);
    }

    if (bar >= 2) {
      const dudukNote = DUDUK_HIJAZ_A[(bar - 2) * 16 + step];
      if (dudukNote) {
        this.playDudukNote(time, freq(dudukNote), stepDur * 3.8, 0.17);
      }
    }
  }

  // Desolate, haunting Zone 2 subterranean exploration in D Dorian Minor
  private scheduleZone2ExploreStep(time: number, stepDur: number): void {
    const bar = this.barIndex % DORIAN_EXPLORE_BARS.length;
    const step = this.stepInBar;
    const spec = DORIAN_EXPLORE_BARS[bar];

    if (step === 0) {
      this.updateDrone(time, spec.drone, 310 + (bar % 3) * 45, 0.125);
      if (spec.bell) {
        this.playTempleBell(time, freq(spec.bell), 0.15, 3.2);
      }
    }

    // Sparse meditative bendir frame drum + subtle rim taps
    if (step === 0 || step === 10) {
      this.playFrameDrum(time, step === 0 ? 0.42 : 0.24, step === 0 ? 78 : 102, false);
    }
    if (step === 6 || step === 14) {
      this.playFrameDrum(time, 0.15, 190, true);
    }

    // Modal Oud arpeggio weaving through the catacombs
    const oudNote = OUD_DORIAN_PATTERN[step];
    if (oudNote) {
      this.playOudPluck(time, freq(oudNote), stepDur * 3.4, 0.21);
    } else if (step === 4 || step === 12) {
      const chordTone = spec.chord[step === 4 ? 1 : 2];
      this.playOudPluck(time, freq(chordTone), stepDur * 2.8, 0.12);
    }

    // Lonely breathy Duduk / Ney flute echoing every alternate 2-bar phrase
    if (bar % 4 < 2) {
      const phraseIdx = (bar % 2) * 16 + step;
      const fluteNote = DUDUK_DORIAN_EXPLORE[phraseIdx];
      if (fluteNote) {
        this.playDudukNote(time, freq(fluteNote), stepDur * 4.5, 0.19);
      }
    }
  }

  // 1-bar ritual ignition build before Dragon combat starts
  private scheduleRitualIgnitionStep(time: number, stepDur: number): void {
    const step = this.stepInBar;
    if (step === 0) {
      this.updateDrone(time, 'D2', 920, 0.18);
      this.playFuneralGong(time, 0.55, 73.42);
    }
    if (step % 2 === 0) {
      this.playFrameDrum(time, 0.45 + step * 0.025, 76 + step * 3, false);
    }
    if (step >= 8) {
      this.playFrameDrum(time, 0.35 + (step - 8) * 0.04, 170, true);
    }
    if (step % 4 === 0) {
      this.playOudPluck(time, freq(step < 8 ? 'D3' : 'A3'), stepDur * 2.2, 0.26);
    }
  }

  // Stage 1 Dragon Battle — Intense Ancient Dark Folklore (Hijaz / Phrygian Dominant)
  private scheduleDragonFolkloreStep(time: number, stepDur: number): void {
    const bar = this.barIndex % HIJAZ_BARS.length;
    const step = this.stepInBar;
    const spec = HIJAZ_BARS[bar];
    const isDropBar = bar === 8 || bar === 9;
    const isSurge = bar >= 10;
    const highIntensity = this.mode === 'phase2' || this.mode === 'last_dance';

    if (step === 0) {
      if (bar === 0 || bar === 10) {
        this.playFuneralGong(time, isSurge ? 0.52 : 0.38, freq(spec.drone));
      }
      if (spec.bell) {
        this.playTempleBell(time, freq(spec.bell), highIntensity ? 0.2 : 0.15, 2.4);
      }
      const cutoff = isDropBar ? (bar === 9 ? 1150 : 280) : isSurge ? 920 : highIntensity ? 760 : 540;
      const lvl = isDropBar ? 0.14 : isSurge ? 0.2 : 0.17;
      this.updateDrone(time, spec.drone, cutoff, lvl);
    }

    // Dramatic folklore drop & ritual build (Bars 8-9)
    if (isDropBar) {
      if (step === 0 || step === 6 || step === 10) {
        this.playFrameDrum(time, 0.65, 68, false);
      }
      if (bar === 9 && step >= 8) {
        this.playFrameDrum(time, 0.32 + (step - 7) * 0.05, 110 + step * 5, step % 2 === 1);
      }
      if (step === 0 || step === 8) {
        this.playBowedChord(time, spec.chord, stepDur * 7.5, 0.22);
      }
      return;
    }

    // 1. Ritual Frame Drums (Bendir / Daf / War Drum — Middle-Eastern / ancient tribal cadence)
    const bassHit =
      step === 0 ||
      step === 3 ||
      step === 6 ||
      step === 10 ||
      (highIntensity && (step === 8 || step === 14));
    if (bassHit) {
      const accent = step === 0 || step === 10 ? 0.85 : 0.56;
      this.playFrameDrum(time, accent, step === 0 ? 68 : 82, false);
    }

    const slapHit =
      step === 4 ||
      step === 12 ||
      step === 14 ||
      ((highIntensity || isSurge) && (step === 2 || step === 7 || step === 15));
    if (slapHit) {
      const vel = step === 4 || step === 12 ? 0.44 : 0.24;
      this.playFrameDrum(time, vel, step === 4 || step === 12 ? 195 : 240, true);
    }

    // 2. Modal Oud / Lute rapid folk ostinato
    const oudNote = OUD_HIJAZ_PATTERN[step];
    if (oudNote) {
      const accent = step % 4 === 0 ? 0.28 : 0.19;
      this.playOudPluck(time, freq(oudNote), stepDur * 1.9, accent);
    } else if ((highIntensity || isSurge) && step % 2 === 1) {
      const chordTone = spec.chord[step % 3];
      this.playOudPluck(time, freq(chordTone), stepDur * 1.15, 0.12);
    }

    // 3. Bowed Folk Strings / Hurdy-Gurdy swells on strong accents
    if (step === 0 || (isSurge && step === 8)) {
      this.playBowedChord(time, spec.chord, stepDur * 6.5, isSurge ? 0.22 : 0.16);
    }

    // 4. Haunting Breathy Duduk / Ney Flute melody
    const phraseStep = (bar % 2) * 16 + step;
    let dudukNote: string | null = null;
    if (bar < 4) dudukNote = DUDUK_HIJAZ_A[phraseStep];
    else if (bar < 8) dudukNote = DUDUK_HIJAZ_B[phraseStep];
    else dudukNote = DUDUK_SURGE[phraseStep];

    if (dudukNote) {
      const baseF = freq(dudukNote);
      const targetF = this.mode === 'last_dance' ? baseF * 1.0 : baseF;
      this.playDudukNote(time, targetF, stepDur * 2.9, isSurge ? 0.24 : 0.2);
    }
  }

  // NightBorne Final Boss — Gothic Funeral Bell + Ancient Phrygian Doom Folklore
  private scheduleNightBorneStep(time: number, stepDur: number): void {
    const bar = this.barIndex % NIGHTBORNE_BARS.length;
    const step = this.stepInBar;
    const spec = NIGHTBORNE_BARS[bar];
    const p2 = this.mode === 'nightborne_phase2';

    if (step === 0) {
      this.updateDrone(time, spec.drone, p2 ? 840 : 520, p2 ? 0.22 : 0.18);
      if (bar % 4 === 0) {
        // Ominous Undertaker-style deep funeral gong every 4 bars
        this.playFuneralGong(time, p2 ? 0.72 : 0.56, 65.41);
      } else if (spec.bell) {
        this.playTempleBell(time, freq(spec.bell), 0.22, 3.0);
      }
      this.playBowedChord(time, spec.chord, stepDur * 8.5, p2 ? 0.25 : 0.19);
    }

    // Heavy funereal war drums
    const doomDrum =
      step === 0 ||
      step === 6 ||
      step === 8 ||
      (p2 && (step === 3 || step === 10 || step === 14));
    if (doomDrum) {
      this.playFrameDrum(time, step === 0 ? 0.92 : 0.62, step === 0 ? 58 : 74, false);
    }
    if (step === 4 || step === 12 || (p2 && (step === 11 || step === 15))) {
      this.playFrameDrum(time, 0.42, 180, true);
    }

    // Plucked dark Oud tritone/Phrygian riff
    const oudNote = OUD_NIGHTBORNE_PATTERN[step];
    if (oudNote) {
      this.playOudPluck(time, freq(oudNote), stepDur * 2.1, p2 ? 0.27 : 0.22);
    }

    // Mourning Duduk crying over the void
    const phraseStep = (bar % 2) * 16 + step;
    const dudukNote = DUDUK_NIGHTBORNE[phraseStep];
    if (dudukNote) {
      this.playDudukNote(time, freq(dudukNote), stepDur * 3.4, p2 ? 0.25 : 0.21);
    }
  }

  // --- ANCIENT FOLKLORE SYNTHESIS VOICES ---

  private updateDrone(time: number, rootNote: string, cutoffHz: number, level: number): void {
    if (!this.droneFilter || !this.droneGain || this.droneOscs.length < 4) return;
    const base = freq(rootNote);
    const mults = [1, 1, 1.5, 0.5];
    for (let i = 0; i < 4; i++) {
      this.droneOscs[i].frequency.setTargetAtTime(base * mults[i], time, 0.08);
    }
    this.droneFilter.frequency.setTargetAtTime(cutoffHz, time, 0.45);
    this.droneGain.gain.setTargetAtTime(level, time, 0.22);
  }

  // Breathy ancient Duduk / Ney flute with expressive vibrato & cavernous reverb
  private playDudukNote(time: number, hz: number, dur: number, velocity: number): void {
    if (!this.ctx || !this.dryBus || !this.cavernBus) return;
    const ctx = this.ctx;

    // Warm reed/flute body (triangle + soft sawtooth formant)
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(hz * 0.985, time);
    body.frequency.exponentialRampToValueAtTime(hz, time + 0.055);

    const reed = ctx.createOscillator();
    reed.type = 'sawtooth';
    reed.frequency.setValueAtTime(hz * 0.985, time);
    reed.frequency.exponentialRampToValueAtTime(hz, time + 0.055);

    // Expressive folk vibrato (~5.2 Hz) blooming slightly after note attack
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.type = 'sine';
    vib.frequency.value = 5.2;
    vibGain.gain.setValueAtTime(0.5, time);
    vibGain.gain.linearRampToValueAtTime(hz * 0.014, time + Math.min(0.28, dur * 0.45));
    vib.connect(vibGain);
    vibGain.connect(body.frequency);
    vibGain.connect(reed.frequency);

    // Warm wooden reed bandpass/lowpass formant
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(Math.min(2200, hz * 2.1), time);
    formant.Q.value = 1.7;

    const reedMix = ctx.createGain();
    reedMix.gain.value = 0.28;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(velocity, time + 0.065);
    env.gain.setValueAtTime(velocity * 0.85, time + Math.max(0.08, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    // Subtle breath air layer
    const breath = ctx.createBufferSource();
    breath.buffer = this.getNoiseBuffer(ctx);
    const breathBp = ctx.createBiquadFilter();
    breathBp.type = 'bandpass';
    breathBp.frequency.setValueAtTime(Math.min(3400, hz * 3.1), time);
    breathBp.Q.value = 2.6;
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.001, time);
    breathGain.gain.linearRampToValueAtTime(velocity * 0.16, time + 0.04);
    breathGain.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.85);

    body.connect(formant);
    reed.connect(reedMix);
    reedMix.connect(formant);
    formant.connect(env);
    env.connect(this.dryBus);
    env.connect(this.cavernBus);

    breath.connect(breathBp);
    breathBp.connect(breathGain);
    breathGain.connect(this.cavernBus);

    body.start(time);
    body.stop(time + dur + 0.04);
    reed.start(time);
    reed.stop(time + dur + 0.04);
    vib.start(time);
    vib.stop(time + dur + 0.04);
    breath.start(time);
    breath.stop(time + dur + 0.04);
  }

  // Modal Oud / Lute wood-body plucked string
  private playOudPluck(time: number, hz: number, dur: number, velocity: number): void {
    if (!this.ctx || !this.dryBus || !this.cavernBus) return;
    const ctx = this.ctx;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(hz, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(hz, time);
    osc2.detune.value = 5;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3800, hz * 5.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, hz * 1.4), time + Math.min(0.28, dur));
    filter.Q.value = 1.5;

    const sawMix = ctx.createGain();
    sawMix.gain.value = 0.42;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(velocity, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(sawMix);
    sawMix.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.cavernBus);

    osc1.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.start(time);
    osc2.stop(time + dur + 0.03);
  }

  // Bowed dark folk string chord swell (viola / cello ensemble)
  private playBowedChord(
    time: number,
    notes: [string, string, string],
    dur: number,
    velocity: number,
  ): void {
    if (!this.ctx || !this.dryBus || !this.cavernBus) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(1450, time + dur * 0.35);
    filter.frequency.exponentialRampToValueAtTime(520, time + dur);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(velocity, time + Math.min(0.18, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.cavernBus);

    for (let i = 0; i < notes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq(notes[i]), time);
      osc.detune.value = (i - 1) * 8;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    }
  }

  // Ritual Frame Drum (Bendir / Daf — deep skin Dum or crisp palm/rim Tek)
  private playFrameDrum(time: number, velocity: number, pitchHz: number, isRimTek: boolean): void {
    if (!this.ctx || !this.dryBus || !this.cavernBus) return;
    const ctx = this.ctx;

    if (!isRimTek) {
      // Deep skin "Dum" resonance
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(pitchHz * 1.55, time);
      body.frequency.exponentialRampToValueAtTime(Math.max(42, pitchHz * 0.72), time + 0.14);

      bGain.gain.setValueAtTime(0.001, time);
      bGain.gain.linearRampToValueAtTime(0.62 * velocity, time + 0.007);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

      body.connect(bGain);
      bGain.connect(this.dryBus);
      bGain.connect(this.cavernBus);
      body.start(time);
      body.stop(time + 0.3);

      // Soft warm palm transient
      const skin = ctx.createBufferSource();
      skin.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(520, time);
      lp.Q.value = 1.2;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.24 * velocity, time);
      sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      skin.connect(lp);
      lp.connect(sGain);
      sGain.connect(this.dryBus);
      skin.start(time);
      skin.stop(time + 0.07);
    } else {
      // Crisp frame-drum rim "Tek" / Daf jingle
      const rim = ctx.createBufferSource();
      rim.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, time);
      bp.Q.value = 1.8;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.32 * velocity, time);
      rGain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

      rim.connect(bp);
      bp.connect(rGain);
      rGain.connect(this.dryBus);
      rGain.connect(this.cavernBus);
      rim.start(time);
      rim.stop(time + 0.095);

      const tap = ctx.createOscillator();
      const tGain = ctx.createGain();
      tap.type = 'triangle';
      tap.frequency.setValueAtTime(pitchHz * 1.4, time);
      tap.frequency.exponentialRampToValueAtTime(pitchHz * 0.85, time + 0.045);
      tGain.gain.setValueAtTime(0.22 * velocity, time);
      tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      tap.connect(tGain);
      tGain.connect(this.dryBus);
      tap.start(time);
      tap.stop(time + 0.07);
    }
  }

  // Distant eerie ancient temple / cathedral bell
  private playTempleBell(time: number, baseHz: number, velocity: number, dur: number): void {
    if (!this.ctx || !this.cavernBus || !this.dryBus) return;
    const ctx = this.ctx;
    const ratios = [1.0, 2.01, 2.756, 3.89];
    const gains = [0.55, 0.28, 0.16, 0.09];

    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * ratios[i], time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(velocity * gains[i], time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, time + dur / (1 + i * 0.45));
      osc.connect(g);
      g.connect(this.cavernBus);
      if (i === 0) g.connect(this.dryBus);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  // Deep ominous Undertaker-style Funeral Gong / Cathedral Toll
  private playFuneralGong(time: number, velocity: number, baseHz: number): void {
    if (!this.ctx || !this.dryBus || !this.cavernBus) return;
    const ctx = this.ctx;
    const partials = [
      { mult: 1.0, amp: 0.65, dec: 3.4 },
      { mult: 1.49, amp: 0.42, dec: 2.8 },
      { mult: 2.02, amp: 0.34, dec: 2.3 },
      { mult: 2.76, amp: 0.24, dec: 1.9 },
      { mult: 3.91, amp: 0.16, dec: 1.4 },
      { mult: 5.42, amp: 0.1, dec: 0.9 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.mult <= 1.5 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseHz * p.mult, time);
      osc.frequency.exponentialRampToValueAtTime(baseHz * p.mult * 0.985, time + p.dec);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(velocity * p.amp * 0.55, time + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0006, time + p.dec);
      osc.connect(g);
      g.connect(this.dryBus);
      g.connect(this.cavernBus);
      osc.start(time);
      osc.stop(time + p.dec + 0.05);
    }
  }
}

export const bossMusic = new BossMusicEngine();
