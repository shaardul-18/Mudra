import type { LanguageCode } from '@/types';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

/**
 * First-class Wispr Flow speech provider adapter.
 * Configured via NEXT_PUBLIC_WISPR_ENABLED=true and server-side WISPR_FLOW_API_KEY / WISPR_FLOW_API_URL.
 * If credentials/endpoint are absent, isAvailable() returns false and the SpeechManager automatically falls through.
 */
export class WisprFlowProvider implements SpeechProvider {
  readonly id = 'wispr' as const;
  readonly label = 'Wispr Flow';
  confidence = 0;

  onPartial: ((event: SpeechResultEvent) => void) | null = null;
  onFinal: ((event: SpeechResultEvent) => void) | null = null;
  onError: ((event: SpeechErrorEvent) => void) | null = null;

  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private activeLang: LanguageCode = 'en-IN';
  private serverAvailable: boolean | null = null;

  async isAvailable(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (process.env.NEXT_PUBLIC_WISPR_ENABLED !== 'true') {
      return false;
    }
    if (this.serverAvailable !== null) return this.serverAvailable;

    try {
      const res = await fetch('/api/speech/wispr', { method: 'GET' });
      if (!res.ok) {
        this.serverAvailable = false;
        return false;
      }
      const data = (await res.json()) as { configured?: boolean };
      this.serverAvailable = Boolean(data.configured);
      return this.serverAvailable;
    } catch {
      this.serverAvailable = false;
      return false;
    }
  }

  async start(lang: LanguageCode): Promise<void> {
    this.activeLang = lang;
    const available = await this.isAvailable();
    if (!available) {
      this.onError?.({
        code: 'unavailable',
        message: 'Wispr Flow is not configured; falling back.',
      });
      throw new Error('Wispr Flow unavailable');
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.mediaRecorder = new MediaRecorder(this.stream);

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.chunks.push(e.data);
      };

      this.mediaRecorder.onstop = async () => {
        const blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
        this.cleanupStream();
        if (blob.size === 0) return;

        try {
          const form = new FormData();
          form.append('audio', blob, 'utterance.webm');
          form.append('language', this.activeLang);

          const res = await fetch('/api/speech/wispr', { method: 'POST', body: form });
          if (!res.ok) {
            this.onError?.({ code: 'network', message: 'Wispr Flow request failed' });
            return;
          }
          const data = (await res.json()) as { text?: string; confidence?: number };
          if (data.text) {
            this.confidence = data.confidence ?? 0.9;
            this.onFinal?.({
              text: data.text,
              confidence: this.confidence,
              isFinal: true,
              provider: 'wispr',
            });
          } else {
            this.onError?.({ code: 'no-speech', message: 'No speech detected' });
          }
        } catch {
          this.onError?.({ code: 'network', message: 'Wispr Flow connection error' });
        }
      };

      this.mediaRecorder.start();
    } catch (err) {
      this.cleanupStream();
      const name = err instanceof Error ? err.name : '';
      this.onError?.({
        code: name === 'NotAllowedError' ? 'permission-denied' : 'unknown',
        message: 'Microphone permission denied or unavailable',
      });
      throw err;
    }
  }

  stop(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else {
      this.cleanupStream();
    }
  }

  private cleanupStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
