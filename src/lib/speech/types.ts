import type { LanguageCode, ProviderId } from '@/types';

export interface SpeechResultEvent {
  text: string;
  englishTranslation?: string;
  confidence: number;
  isFinal: boolean;
  provider: ProviderId;
}

export interface SpeechErrorEvent {
  code: 'unavailable' | 'permission-denied' | 'network' | 'no-speech' | 'aborted' | 'unknown';
  message: string;
}

export interface SpeechProvider {
  readonly id: 'wispr' | 'webspeech' | 'typed';
  readonly label: string;
  confidence: number;
  isAvailable(): Promise<boolean>;
  start(lang: LanguageCode): Promise<void>;
  stop(): void;
  onPartial: ((event: SpeechResultEvent) => void) | null;
  onFinal: ((event: SpeechResultEvent) => void) | null;
  onError: ((event: SpeechErrorEvent) => void) | null;
}
