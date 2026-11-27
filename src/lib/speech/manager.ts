import type { LanguageCode, ProviderId } from '@/types';
import { WisprFlowProvider } from './wispr';
import { WebSpeechProvider } from './webspeech';
import { TypedProvider } from './typed';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

export const LOW_SPEECH_CONFIDENCE_THRESHOLD = 0.6;

export class SpeechManager {
  readonly wispr = new WisprFlowProvider();
  readonly webspeech = new WebSpeechProvider();
  readonly typed = new TypedProvider();

  private activeProvider: SpeechProvider = this.typed;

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
    this.activeProvider = this.typed;
    return this.typed;
  }

  async startListening(
    lang: LanguageCode,
    handlers: {
      onProviderSelected: (id: ProviderId, label: string) => void;
      onPartial: (ev: SpeechResultEvent) => void;
      onFinal: (ev: SpeechResultEvent) => void;
      onError: (ev: SpeechErrorEvent) => void;
    }
  ): Promise<ProviderId> {
    const candidates: SpeechProvider[] = [this.wispr, this.webspeech, this.typed];

    for (const candidate of candidates) {
      const ok = await candidate.isAvailable();
      if (!ok) continue;

      candidate.onPartial = handlers.onPartial;
      candidate.onFinal = handlers.onFinal;
      candidate.onError = (err) => {
        // If Wispr fails at runtime (e.g. network), caller gets notified and can retry/fallback
        handlers.onError(err);
      };

      try {
        this.activeProvider = candidate;
        handlers.onProviderSelected(candidate.id, candidate.label);
        await candidate.start(lang);
        return candidate.id;
      } catch {
        // Try next provider in fall-through chain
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
