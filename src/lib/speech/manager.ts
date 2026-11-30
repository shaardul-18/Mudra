import type { LanguageCode, ProviderId } from '@/types';
import { GroqWhisperProvider } from './groq';
import { WisprFlowProvider } from './wispr';
import { WebSpeechProvider } from './webspeech';
import { LocalWhisperProvider } from './whisperLocal';
import { TypedProvider } from './typed';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

export const LOW_SPEECH_CONFIDENCE_THRESHOLD = 0.6;

export type PreferredVoiceEngine = 'auto' | 'whisper' | 'browser';

export class SpeechManager {
  readonly groq = new GroqWhisperProvider();
  readonly wispr = new WisprFlowProvider();
  readonly webspeech = new WebSpeechProvider();
  readonly localWhisper = new LocalWhisperProvider();
  readonly typed = new TypedProvider();

  private activeProvider: SpeechProvider = this.typed;
  private preferredEngine: PreferredVoiceEngine = 'auto';

  get activeProviderId(): ProviderId {
    return this.activeProvider.id;
  }

  get activeProviderLabel(): string {
    return this.activeProvider.label;
  }

  get voiceEngineMode(): PreferredVoiceEngine {
    return this.preferredEngine;
  }

  setVoiceEngineMode(mode: PreferredVoiceEngine): void {
    this.preferredEngine = mode;
  }

  private getCandidates(): SpeechProvider[] {
    if (this.preferredEngine === 'whisper') {
      return [this.groq, this.localWhisper, this.webspeech, this.wispr, this.typed];
    }
    if (this.preferredEngine === 'browser') {
      return [this.webspeech, this.groq, this.localWhisper, this.typed];
    }
    // Default 'auto': fastest configured cloud (Groq Whisper) -> Browser Web Speech -> On-device Whisper Base -> optional Wispr -> Typed
    return [this.groq, this.webspeech, this.localWhisper, this.wispr, this.typed];
  }

  async resolveBestProvider(): Promise<SpeechProvider> {
    for (const candidate of this.getCandidates()) {
      if (await candidate.isAvailable()) {
        this.activeProvider = candidate;
        return candidate;
      }
    }
    this.activeProvider = this.typed;
    return this.typed;
  }

  /**
   * Pre-checks cloud endpoint flags and prewarms on-device Whisper in the background
   * right at app load so tapping Speak opens instantly without waiting after Stop.
   */
  async prewarm(opts?: {
    preloadWhisper?: boolean;
    onStatus?: (msg: string) => void;
  }): Promise<SpeechProvider> {
    const [, , provider] = await Promise.all([
      this.groq.isAvailable(),
      this.wispr.isAvailable(),
      this.resolveBestProvider(),
    ]);

    if (opts?.preloadWhisper && typeof window !== 'undefined') {
      void this.localWhisper.prewarm(opts.onStatus);
    }
    return provider;
  }

  /**
   * Starts speech capture deterministically with automatic failover if Web Speech hits network/unavailable.
   */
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
    const candidates = this.getCandidates();

    for (const candidate of candidates) {
      const ok = await candidate.isAvailable();
      if (!ok) continue;

      candidate.onPartial = handlers.onPartial;
      candidate.onFinal = handlers.onFinal;
      candidate.onError = (err) => {
        // If browser WebSpeech hits network/locale unavailability, promote Whisper Base for next tap cleanly
        if (
          candidate === this.webspeech &&
          (err.code === 'network' || err.code === 'unavailable')
        ) {
          this.activeProvider = this.localWhisper;
          handlers.onProviderSelected(this.localWhisper.id, this.localWhisper.label);
          void this.localWhisper.prewarm();
          handlers.onError({
            code: err.code,
            message:
              err.code === 'unavailable'
                ? 'Language not supported in Browser Speech — switched to Whisper Base. Tap Speak again.'
                : 'Browser speech unreachable — switched mic to Whisper Base. Tap Speak again.',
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
        } else if (candidate === this.groq) {
          this.groq.onLevel = handlers.onLevel ?? null;
        }
        await candidate.start(lang);
        return candidate.id;
      } catch {
        continue;
      }
    }

    this.activeProvider = this.typed;
    handlers.onProviderSelected('typed', this.typed.label);
    return 'typed';
  }

  stop(): void {
    this.activeProvider.stop();
  }

  submitTyped(text: string, onFinal: (ev: SpeechResultEvent) => void): void {
    this.typed.onFinal = onFinal;
    this.typed.submitText(text);
  }
}

export const speechManager = new SpeechManager();
