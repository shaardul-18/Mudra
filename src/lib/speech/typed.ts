import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

/**
 * Offline fallback provider driven by the on-screen text input and quick phrases.
 */
export class TypedProvider implements SpeechProvider {
  readonly id = 'typed' as const;
  readonly label = 'Typed (Offline)';
  confidence = 1.0;

  onPartial: ((event: SpeechResultEvent) => void) | null = null;
  onFinal: ((event: SpeechResultEvent) => void) | null = null;
  onError: ((event: SpeechErrorEvent) => void) | null = null;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async start(): Promise<void> {
    // UI focuses the text input / quick phrases sheet directly
  }

  stop(): void {
    // No-op
  }

  submitText(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.confidence = 1.0;
    this.onFinal?.({
      text: trimmed,
      confidence: 1.0,
      isFinal: true,
      provider: 'typed',
    });
  }
}
