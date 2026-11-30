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

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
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
  confidence = 0.88;

  onPartial: ((event: SpeechResultEvent) => void) | null = null;
  onFinal: ((event: SpeechResultEvent) => void) | null = null;
  onError: ((event: SpeechErrorEvent) => void) | null = null;

  private recognition: BrowserSpeechRecognition | null = null;
  private emittedFinal = false;
  private finalSegments: string[] = [];
  private latestInterim = '';
  private stopping = false;

  async isAvailable(): Promise<boolean> {
    return getSpeechRecognitionCtor() !== null;
  }

  async start(lang: LanguageCode): Promise<void> {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.onError?.({ code: 'unavailable', message: 'Browser SpeechRecognition not supported' });
      throw new Error('Web Speech unavailable');
    }

    this.abort();
    this.emittedFinal = false;
    this.finalSegments = [];
    this.latestInterim = '';
    this.stopping = false;

    const rec = new Ctor();
    rec.lang = lang;
    // Continuous keeps laptop mic open across natural pauses until Stop or VAD end
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const finals: string[] = [];
      let interim = '';
      let conf = 0.88;

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result || !result[0]) continue;
        const alt = result[0];
        if (typeof alt.confidence === 'number' && alt.confidence > 0) {
          conf = alt.confidence;
        }
        if (result.isFinal) {
          finals.push(alt.transcript.trim());
        } else {
          interim += alt.transcript;
        }
      }

      this.finalSegments = finals.filter(Boolean);
      this.latestInterim = interim.trim();
      this.confidence = conf;

      const combined = [...this.finalSegments, this.latestInterim].filter(Boolean).join(' ').trim();
      if (combined) {
        this.onPartial?.({
          text: combined,
          confidence: conf,
          isFinal: false,
          provider: 'webspeech',
        });
      }
    };

    rec.onerror = (event) => {
      const codeMap: Record<string, SpeechErrorEvent['code']> = {
        'not-allowed': 'permission-denied',
        'service-not-allowed': 'unavailable',
        'language-not-supported': 'unavailable',
        'audio-capture': 'unavailable',
        'network': 'network',
        'no-speech': 'no-speech',
        'aborted': 'aborted',
      };
      const code = codeMap[event.error] ?? 'unknown';
      // In continuous mode, ignore transient no-speech if user hasn't stopped yet
      if (code === 'no-speech' && !this.stopping) {
        return;
      }
      this.onError?.({
        code,
        message: event.message || event.error || 'Speech recognition error',
      });
    };

    rec.onend = () => {
      this.recognition = null;
      if (this.emittedFinal) return;
      const combined = [...this.finalSegments, this.latestInterim].filter(Boolean).join(' ').trim();
      if (combined) {
        this.emittedFinal = true;
        this.onFinal?.({
          text: combined,
          confidence: this.finalSegments.length > 0 ? this.confidence : Math.min(this.confidence, 0.78),
          isFinal: true,
          provider: 'webspeech',
        });
      } else if (this.stopping) {
        this.onError?.({ code: 'no-speech', message: 'No speech detected' });
      }
    };

    this.recognition = rec;
    rec.start();
  }

  stop(): void {
    this.stopping = true;
    try {
      this.recognition?.stop();
    } catch {
      // Ignore already-stopped errors
    }
  }

  abort(): void {
    this.stopping = true;
    try {
      this.recognition?.abort();
    } catch {
      // Ignore
    }
    this.recognition = null;
  }
}
