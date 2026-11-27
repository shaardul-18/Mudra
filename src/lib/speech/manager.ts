import type { LanguageCode, ProviderId } from '@/types';
import { WisprFlowProvider } from './wispr';
import { WebSpeechProvider } from './webspeech';
import { LocalWhisperProvider } from './whisperLocal';
import { TypedProvider } from './typed';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

export const LOW_SPEECH_CONFIDENCE_THRESHOLD = 0.6;

export class SpeechManager {
  readonly wispr = new WisprFlowProvider();
  readonly webspeech = new WebSpeechProvider();
  readonly localWhisper = new LocalWhisperProvider();
  readonly typed = new TypedProvider();

  private activeProvider: SpeechProvider = this.typed;
  private micLevelCleanup: (() => void) | null = null;

  get activeProviderId(): ProviderId {
    return this.activeProvider.id;
  }

  get activeProviderLabel(): string {
    return this.activeProvider.label;
  }

  async resolveBestProvider(): Promise<SpeechProvider> {
    if (await this.wispr.isAvailable()) {
      this.activeProvider = this.wispr;
      return this.wispr;
    }
    if (await this.webspeech.isAvailable()) {
      this.activeProvider = this.webspeech;
      return this.webspeech;
    }
    if (await this.localWhisper.isAvailable()) {
      this.activeProvider = this.localWhisper;
      return this.localWhisper;
    }
    this.activeProvider = this.typed;
    return this.typed;
  }

  private async startLevelProbe(onLevel?: (rms: number) => void): Promise<void> {
    this.stopLevelProbe();
    if (!onLevel || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let raf = 0;
      let active = true;
      const tick = () => {
        if (!active) return;
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = buf[i] ?? 0;
          sum += v * v;
        }
        onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 5));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      this.micLevelCleanup = () => {
        active = false;
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => undefined);
        onLevel(0);
      };
    } catch {
      // Ignore if mic probe conflicts or is denied; provider itself reports permission error
    }
  }

  private stopLevelProbe(): void {
    this.micLevelCleanup?.();
    this.micLevelCleanup = null;
  }

  async startListening(
    lang: LanguageCode,
    handlers: {
      onProviderSelected: (id: ProviderId, label: string) => void;
      onPartial: (ev: SpeechResultEvent) => void;
      onFinal: (ev: SpeechResultEvent) => void;
      onError: (ev: SpeechErrorEvent) => void;
      onLevel?: (rms: number) => void;
    }
  ): Promise<ProviderId> {
    const candidates: SpeechProvider[] = [this.wispr, this.webspeech, this.localWhisper, this.typed];

    const activateCandidate = async (candidate: SpeechProvider): Promise<boolean> => {
      const ok = await candidate.isAvailable();
      if (!ok) return false;

      candidate.onPartial = handlers.onPartial;
      candidate.onFinal = (ev) => {
        this.stopLevelProbe();
        handlers.onFinal(ev);
      };
      candidate.onError = (err) => {
        this.stopLevelProbe();
        // Auto-fall-through from WebSpeech network/unavailable errors (e.g. Brave, Edge, Firefox) to LocalWhisper!
        if (
          candidate === this.webspeech &&
          (err.code === 'network' || err.code === 'unavailable')
        ) {
          void this.localWhisper.isAvailable().then((whisperOk) => {
            if (whisperOk) {
              this.localWhisper.onLevel = handlers.onLevel ?? null;
              this.localWhisper.onPartial = handlers.onPartial;
              this.localWhisper.onFinal = handlers.onFinal;
              this.localWhisper.onError = handlers.onError;
              this.activeProvider = this.localWhisper;
              handlers.onProviderSelected('webspeech', this.localWhisper.label);
              void this.localWhisper.start(lang).catch(() => handlers.onError(err));
            } else {
              handlers.onError(err);
            }
          });
          return;
        }
        handlers.onError(err);
      };

      try {
        this.activeProvider = candidate;
        handlers.onProviderSelected(candidate.id, candidate.label);
        if (candidate === this.localWhisper) {
          this.localWhisper.onLevel = handlers.onLevel ?? null;
        } else if (candidate === this.webspeech) {
          void this.startLevelProbe(handlers.onLevel);
        }
        await candidate.start(lang);
        return true;
      } catch {
        this.stopLevelProbe();
        return false;
      }
    };

    for (const candidate of candidates) {
      if (await activateCandidate(candidate)) {
        return candidate.id;
      }
    }

    this.activeProvider = this.typed;
    handlers.onProviderSelected('typed', this.typed.label);
    return 'typed';
  }

  stop(): void {
    this.stopLevelProbe();
    this.activeProvider.stop();
  }

  submitTyped(text: string, onFinal: (ev: SpeechResultEvent) => void): void {
    this.typed.onFinal = onFinal;
    this.typed.submitText(text);
  }
}

export const speechManager = new SpeechManager();
