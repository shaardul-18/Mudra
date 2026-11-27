import type { LanguageCode } from '@/types';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): BrowserSpeechRecognitionAlternative;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  item(index: number): BrowserSpeechRecognitionResult;
  [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message?: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export class WebSpeechProvider implements SpeechProvider {
  readonly id = 'webspeech' as const;
  readonly label = 'Web Speech';
  confidence = 0.85;

  onPartial: ((event: SpeechResultEvent) => void) | null = null;
  onFinal: ((event: SpeechResultEvent) => void) | null = null;
  onError: ((event: SpeechErrorEvent) => void) | null = null;

  private recognition: BrowserSpeechRecognition | null = null;
  private emittedFinal = false;
  private lastTranscript = '';

  async isAvailable(): Promise<boolean> {
    return getSpeechRecognitionCtor() !== null;
  }

  async start(lang: LanguageCode): Promise<void> {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.onError?.({ code: 'unavailable', message: 'Browser SpeechRecognition not supported' });
      throw new Error('Web Speech unavailable');
    }

    this.stop();
    this.emittedFinal = false;
    this.lastTranscript = '';

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      let conf = 0.85;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result || !result[0]) continue;
        const alt = result[0];
        if (typeof alt.confidence === 'number' && alt.confidence > 0) {
          conf = alt.confidence;
        }
        if (result.isFinal) {
          finalText += alt.transcript;
        } else {
          interim += alt.transcript;
        }
      }

      this.confidence = conf;

      if (interim.trim()) {
        this.lastTranscript = interim.trim();
        this.onPartial?.({
          text: this.lastTranscript,
          confidence: conf,
          isFinal: false,
          provider: 'webspeech',
        });
      }

      if (finalText.trim()) {
        this.emittedFinal = true;
        this.lastTranscript = finalText.trim();
        this.onFinal?.({
          text: this.lastTranscript,
          confidence: conf,
          isFinal: true,
          provider: 'webspeech',
        });
      }
    };

    rec.onerror = (event) => {
      const codeMap: Record<string, SpeechErrorEvent['code']> = {
        'not-allowed': 'permission-denied',
        'service-not-allowed': 'permission-denied',
        'network': 'network',
        'no-speech': 'no-speech',
        'aborted': 'aborted',
      };
      this.onError?.({
        code: codeMap[event.error] ?? 'unknown',
        message: event.message || event.error || 'Speech recognition error',
      });
    };

    rec.onend = () => {
      if (!this.emittedFinal && this.lastTranscript.trim()) {
        this.emittedFinal = true;
        this.onFinal?.({
          text: this.lastTranscript.trim(),
          confidence: Math.min(this.confidence, 0.72),
          isFinal: true,
          provider: 'webspeech',
        });
      }
      this.recognition = null;
    };

    this.recognition = rec;
    rec.start();
  }

  stop(): void {
    try {
      this.recognition?.stop();
    } catch {
      // Ignore already-stopped recognition errors
    }
  }
}
