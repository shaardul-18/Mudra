import type { LanguageCode, ProviderId } from '@/types';
import { WisprFlowProvider } from './wispr';
import { WebSpeechProvider } from './webspeech';
import { LocalWhisperProvider } from './whisperLocal';
import { TypedProvider } from './typed';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

export const LOW_SPEECH_CONFIDENCE_THRESHOLD = 0.6;

export type PreferredVoiceEngine = 'auto' | 'whisper' | 'browser';

export class SpeechManager {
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

  async resolveBestProvider(): Promise<SpeechProvider> {
    if (await this.wispr.isAvailable()) {
      this.activeProvider = this.wispr;
      return this.wispr;
    }
    if (this.preferredEngine === 'whisper' && (await this.localWhisper.isAvailable())) {
      this.activeProvider = this.localWhisper;
      return this.localWhisper;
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

  /**
   * Starts speech capture deterministically on a single selected provider (no async racing or mid-click flicker).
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
    const candidates: SpeechProvider[] =
      this.preferredEngine === 'whisper'
        ? [this.wispr, this.localWhisper, this.webspeech, this.typed]
        : [this.wispr, this.webspeech, this.localWhisper, this.typed];

    for (const candidate of candidates) {
      const ok = await candidate.isAvailable();
      if (!ok) continue;

      candidate.onPartial = handlers.onPartial;
      candidate.onFinal = handlers.onFinal;
      candidate.onError = handlers.onError;

      try {
        this.activeProvider = candidate;
        handlers.onProviderSelected(candidate.id, candidate.label);
        if (candidate === this.localWhisper) {
          this.localWhisper.onLevel = handlers.onLevel ?? null;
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
