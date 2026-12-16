import {
  CORE_CUTSCENE_VOICE_CUES,
  type CutsceneSfxHook,
  type DialogueCue,
} from './cutscene';
import { sound } from './sound';

function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const binStr = window.atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface VoicePlaybackCallbacks {
  onStarted?: (cueId: string, durationSec?: number) => void;
  onEnded?: (cueId: string) => void;
  onError?: (message: string) => void;
}

interface FetchResult {
  buffer: ArrayBuffer | null;
  error?: string;
}

export class CutsceneVoiceController {
  private muted = false;
  private voiceEnabled = true;
  private audioCtx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private rawCache = new Map<string, ArrayBuffer>();
  private inFlightFetches = new Map<string, Promise<FetchResult>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private activeBlobUrl: string | null = null;
  private activeCueNonce = 0;
  private preloaded = false;
  private voiceApiDisabled = false;
  private lastVoiceError: string | null = null;
  private reportedErrorOnce = false;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return null;
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /** Must be called synchronously inside a user gesture (click/tap/keydown) to unlock Web Audio. */
  public unlock(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore unlock failures on restricted browsers
    }
  }

  private getCanonicalCueId(cue: DialogueCue): string {
    // Strip trailing Date.now() timestamp (10+ digits) from banter IDs while keeping _1/_2/_3
    return cue.id.replace(/_\d{10,}$/, '').replace(/[^a-zA-Z0-9_-]/g, '');
  }

  private getCacheKey(cue: DialogueCue): string {
    return `${cue.speaker}:${this.getCanonicalCueId(cue)}:${cue.text}`;
  }

  private getStaticVoiceUrl(cue: DialogueCue): string {
    return `/voices/${this.getCanonicalCueId(cue)}.wav`;
  }

  public getLastVoiceError(): string | null {
    return this.lastVoiceError;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopSpeech();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.stopSpeech();
    }
  }

  public isEnabled(): boolean {
    return this.voiceEnabled;
  }

  public stopSpeech(): void {
    this.activeCueNonce += 1;
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.onended = null;
        this.activeHtmlAudio.onerror = null;
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.src = '';
      } catch {
        // Ignore cleanup errors
      }
      this.activeHtmlAudio = null;
    }
    if (this.activeBlobUrl) {
      try {
        URL.revokeObjectURL(this.activeBlobUrl);
      } catch {
        // Ignore URL cleanup errors
      }
      this.activeBlobUrl = null;
    }
  }

  public preloadCutsceneVoices(): void {
    if (this.preloaded || typeof window === 'undefined') return;
    this.preloaded = true;

    // Warm all 7 core cutscene WAVs so intro, recovery, victory & defeat have zero startup gap
    void Promise.allSettled(
      CORE_CUTSCENE_VOICE_CUES.map(async (cue) => {
        const raw = await this.tryLoadStaticWav(cue);
        if (raw && this.audioCtx && this.audioCtx.state === 'running') {
          const key = this.getCacheKey(cue);
          if (!this.bufferCache.has(key)) {
            try {
              const decoded = await this.audioCtx.decodeAudioData(raw.slice(0));
              this.bufferCache.set(key, decoded);
            } catch {
              // Will decode lazily on playback
            }
          }
        }
      }),
    );
  }

  private async tryLoadStaticWav(cue: DialogueCue): Promise<ArrayBuffer | null> {
    const key = this.getCacheKey(cue);
    const cached = this.rawCache.get(key);
    if (cached) return cached;

    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? globalThis.setTimeout(() => ctrl.abort(), 3500) : null;
      let resp: Response;
      try {
        resp = await fetch(this.getStaticVoiceUrl(cue), ctrl ? { signal: ctrl.signal } : undefined);
      } finally {
        if (timer !== null) globalThis.clearTimeout(timer);
      }
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || '';
      // Reject SPA HTML index fallback if the static .wav file does not exist
      if (contentType.includes('text/html')) return null;

      const buf = await resp.arrayBuffer();
      if (buf.byteLength < 44) return null;

      // Verify RIFF WAV header
      const header = new Uint8Array(buf, 0, 4);
      if (
        header[0] !== 0x52 || // R
        header[1] !== 0x49 || // I
        header[2] !== 0x46 || // F
        header[3] !== 0x46 // F
      ) {
        return null;
      }

      this.rawCache.set(key, buf);
      return buf;
    } catch {
      return null;
    }
  }

  public triggerSfx(hook: CutsceneSfxHook): void {
    try {
      switch (hook) {
        case 'blade_scrape':
          sound.playBladeScrape();
          break;
        case 'dragon_laugh':
          sound.playDragonLaugh();
          break;
        case 'dragon_blink':
          sound.playWyvernTelegraph('blink', true);
          break;
        case 'ambush_hit':
          sound.playHitImpact(true);
          break;
        case 'warrior_chuckle':
          sound.playWarriorChuckle();
          break;
        case 'warrior_stance':
          sound.playComboSlash(1, false, 'broadsword');
          break;
        case 'decapitate':
          sound.playDecapitateSlash();
          break;
        case 'dragon_devour':
          sound.playDragonDevour();
          break;
      }
    } catch {
      // Non-fatal SFX guard
    }
  }

  public speakDialogue(cue: DialogueCue | null, callbacks?: VoicePlaybackCallbacks): void {
    if (!cue) return;

    if (this.muted || !this.voiceEnabled) {
      callbacks?.onStarted?.(cue.id, cue.durationSec);
      globalThis.setTimeout(() => {
        callbacks?.onEnded?.(cue.id);
      }, Math.round(cue.durationSec * 1000));
      return;
    }

    if (cue.isBanter) {
      sound.playDragonSnarl(false);
    }

    this.stopSpeech();
    const myNonce = ++this.activeCueNonce;

    void this.playGeminiVoice(cue, myNonce, callbacks);
  }

  private async fetchAndDecodeCue(
    cue: DialogueCue,
  ): Promise<{ buffer: AudioBuffer | null; raw: ArrayBuffer | null; error?: string }> {
    const key = this.getCacheKey(cue);
    const cachedBuf = this.bufferCache.get(key);
    if (cachedBuf) {
      return { buffer: cachedBuf, raw: this.rawCache.get(key) ?? null };
    }

    const result = await this.fetchOrGetRawWav(cue);
    if (!result.buffer) {
      return { buffer: null, raw: null, error: result.error };
    }

    const ctx = this.ensureAudioContext();
    if (!ctx) {
      return { buffer: null, raw: result.buffer, error: 'Web Audio API unavailable.' };
    }

    try {
      const decoded = await ctx.decodeAudioData(result.buffer.slice(0));
      this.bufferCache.set(key, decoded);
      return { buffer: decoded, raw: result.buffer };
    } catch {
      return { buffer: null, raw: result.buffer, error: 'Failed to decode voice WAV.' };
    }
  }

  private async fetchOrGetRawWav(cue: DialogueCue): Promise<FetchResult> {
    const key = this.getCacheKey(cue);
    const cachedRaw = this.rawCache.get(key);
    if (cachedRaw) return { buffer: cachedRaw };

    const existing = this.inFlightFetches.get(key);
    if (existing) return existing;

    const promise = (async (): Promise<FetchResult> => {
      try {
        // 1. Always check static baked /voices/*.wav first (zero latency & zero API quota usage)
        const staticBuf = await this.tryLoadStaticWav(cue);
        if (staticBuf) {
          return { buffer: staticBuf };
        }

        if (this.voiceApiDisabled) {
          return { buffer: null, error: this.lastVoiceError || 'Voice API unavailable on this host.' };
        }

        // 2. Otherwise synthesize dynamically via /api/voice backend (allow full TTS latency)
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = ctrl ? globalThis.setTimeout(() => ctrl.abort(), 10000) : null;
        let resp: Response;
        try {
          resp = await fetch('/api/voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cueId: this.getCanonicalCueId(cue),
              speaker: cue.speaker,
              text: cue.text,
              delivery: cue.delivery,
              isBanter: Boolean(cue.isBanter),
            }),
            signal: ctrl?.signal,
          });
        } finally {
          if (timeoutId !== null) globalThis.clearTimeout(timeoutId);
        }
        if (!resp.ok) {
          let errMsg = `Voice server returned HTTP ${resp.status}`;
          try {
            const errJson = (await resp.json()) as { error?: string };
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // Non-JSON response (e.g. static host 404 HTML page)
          }

          if (resp.status === 404 || resp.status === 503) {
            this.voiceApiDisabled = true;
            this.lastVoiceError = errMsg;
          } else if (resp.status === 429) {
            this.lastVoiceError =
              'Gemini TTS rate/daily quota reached (429). Wait ~1 minute or check Settings > Secrets.';
          } else {
            this.lastVoiceError = errMsg;
          }
          return { buffer: null, error: this.lastVoiceError };
        }

        const json = (await resp.json()) as { audioBase64?: string };
        if (!json.audioBase64) {
          return { buffer: null, error: 'Empty audio payload.' };
        }
        const buf = decodeBase64ToArrayBuffer(json.audioBase64);
        this.rawCache.set(key, buf);
        this.lastVoiceError = null;
        return { buffer: buf };
      } catch {
        return { buffer: null, error: 'Network error reaching voice service.' };
      } finally {
        this.inFlightFetches.delete(key);
      }
    })();

    this.inFlightFetches.set(key, promise);
    return promise;
  }

  private async playGeminiVoice(
    cue: DialogueCue,
    nonce: number,
    callbacks?: VoicePlaybackCallbacks,
  ): Promise<void> {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      // Never await ctx.resume() indefinitely — some browsers hold the promise pending until next gesture
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => globalThis.setTimeout(resolve, 90)),
      ]);
      if (this.muted || nonce !== this.activeCueNonce) return;
    }

    const { buffer, raw, error } = await this.fetchAndDecodeCue(cue);
    if (this.muted || nonce !== this.activeCueNonce) return;

    if (ctx && buffer) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (ctx.state === 'running') {
        this.playProcessedAudioBuffer(ctx, buffer, cue, nonce, callbacks);
        return;
      }
    }

    // Fallback: HTMLAudioElement playback if AudioContext remained suspended or failed to decode
    if (raw) {
      const startedHtml = await this.playRawViaHtmlAudio(raw, cue, nonce, callbacks);
      if (startedHtml || nonce !== this.activeCueNonce) return;
    }

    if (error && !this.reportedErrorOnce) {
      this.reportedErrorOnce = true;
      callbacks?.onError?.(error);
    }

    if (nonce === this.activeCueNonce) {
      callbacks?.onStarted?.(cue.id, cue.durationSec);
      globalThis.setTimeout(() => {
        if (nonce === this.activeCueNonce) {
          callbacks?.onEnded?.(cue.id);
        }
      }, Math.round(cue.durationSec * 1000));
    }
  }

  private async playRawViaHtmlAudio(
    raw: ArrayBuffer,
    cue: DialogueCue,
    nonce: number,
    callbacks?: VoicePlaybackCallbacks,
  ): Promise<boolean> {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
    try {
      const blob = new Blob([raw], { type: 'audio/wav' });
      const blobUrl = URL.createObjectURL(blob);
      const el = new Audio(blobUrl);
      el.volume = cue.speaker === 'warrior' ? 0.96 : cue.isBanter ? 0.78 : 0.95;

      let finished = false;
      const cleanup = () => {
        if (this.activeHtmlAudio === el) {
          this.activeHtmlAudio = null;
        }
        if (this.activeBlobUrl === blobUrl) {
          URL.revokeObjectURL(blobUrl);
          this.activeBlobUrl = null;
        }
      };

      el.onended = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (nonce === this.activeCueNonce) {
          callbacks?.onEnded?.(cue.id);
        }
      };
      el.onerror = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (nonce === this.activeCueNonce) {
          callbacks?.onEnded?.(cue.id);
        }
      };

      this.activeHtmlAudio = el;
      this.activeBlobUrl = blobUrl;

      await el.play();
      if (this.muted || nonce !== this.activeCueNonce) {
        cleanup();
        return true;
      }

      const dur =
        Number.isFinite(el.duration) && el.duration > 0.2 ? el.duration : cue.durationSec;
      callbacks?.onStarted?.(cue.id, dur);
      return true;
    } catch {
      return false;
    }
  }

  private playProcessedAudioBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    cue: DialogueCue,
    nonce: number,
    callbacks?: VoicePlaybackCallbacks,
  ): void {
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const masterGain = ctx.createGain();
      if (cue.speaker === 'warrior') {
        masterGain.gain.value = cue.delivery === 'tremble' ? 0.78 : 0.96;

        const lowGrit = ctx.createBiquadFilter();
        lowGrit.type = 'lowshelf';
        lowGrit.frequency.value = 140;
        lowGrit.gain.value = 2.2;

        const breathClarity = ctx.createBiquadFilter();
        breathClarity.type = 'highshelf';
        breathClarity.frequency.value = 3400;
        breathClarity.gain.value = 1.6;

        source.connect(lowGrit);
        lowGrit.connect(breathClarity);
        breathClarity.connect(masterGain);
        masterGain.connect(ctx.destination);
      } else {
        masterGain.gain.value = cue.isBanter ? 0.78 : 0.95;

        const bassBoost = ctx.createBiquadFilter();
        bassBoost.type = 'lowshelf';
        bassBoost.frequency.value = 125;
        bassBoost.gain.value = 5.5;

        const clarityPeak = ctx.createBiquadFilter();
        clarityPeak.type = 'peaking';
        clarityPeak.frequency.value = 2200;
        clarityPeak.Q.value = 1.1;
        clarityPeak.gain.value = 2.0;

        const cavernDelay = ctx.createDelay(0.25);
        cavernDelay.delayTime.value = 0.068;
        const cavernFilter = ctx.createBiquadFilter();
        cavernFilter.type = 'lowpass';
        cavernFilter.frequency.value = 880;
        const cavernGain = ctx.createGain();
        cavernGain.gain.value = 0.24;

        source.connect(bassBoost);
        bassBoost.connect(clarityPeak);
        clarityPeak.connect(masterGain);

        clarityPeak.connect(cavernDelay);
        cavernDelay.connect(cavernFilter);
        cavernFilter.connect(cavernGain);
        cavernGain.connect(masterGain);

        masterGain.connect(ctx.destination);
      }

      source.onended = () => {
        if (this.activeSource === source) {
          this.activeSource = null;
        }
        if (nonce === this.activeCueNonce) {
          callbacks?.onEnded?.(cue.id);
        }
      };

      this.activeSource = source;
      source.start(0);
      callbacks?.onStarted?.(cue.id, buffer.duration);
    } catch {
      callbacks?.onStarted?.(cue.id, cue.durationSec);
      globalThis.setTimeout(() => {
        if (nonce === this.activeCueNonce) callbacks?.onEnded?.(cue.id);
      }, Math.round(cue.durationSec * 1000));
    }
  }
}

export const cutsceneVoice = new CutsceneVoiceController();
