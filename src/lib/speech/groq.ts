import type { LanguageCode } from '@/types';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

/**
 * Optional Groq Whisper Large-v3-Turbo speech provider.
 * Uses MediaRecorder + live RMS level meter and posts audio to /api/speech/groq
 * only when GROQ_API_KEY is configured on the server.
 */
export class GroqWhisperProvider implements SpeechProvider {
  readonly id = 'wispr' as const;
  readonly label = 'Groq Whisper';
  confidence = 0.94;

  onPartial: ((event: SpeechResultEvent) => void) | null = null;
  onFinal: ((event: SpeechResultEvent) => void) | null = null;
  onError: ((event: SpeechErrorEvent) => void) | null = null;
  onLevel: ((rms: number) => void) | null = null;

  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private chunks: BlobPart[] = [];
  private activeLang: LanguageCode = 'en-IN';
  private peakLevel = 0;
  private serverConfigured: boolean | null = null;

  async isAvailable(): Promise<boolean> {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      return false;
    }
    if (this.serverConfigured !== null) return this.serverConfigured;

    try {
      const res = await fetch('/api/speech/groq', { method: 'GET' });
      if (!res.ok) {
        this.serverConfigured = false;
        return false;
      }
      const data = (await res.json()) as { configured?: boolean };
      this.serverConfigured = Boolean(data.configured);
      return this.serverConfigured;
    } catch {
      this.serverConfigured = false;
      return false;
    }
  }

  async start(lang: LanguageCode): Promise<void> {
    this.activeLang = lang;
    this.cleanup();
    this.peakLevel = 0;

    const ok = await this.isAvailable();
    if (!ok) {
      this.onError?.({ code: 'unavailable', message: 'Groq STT key not configured' });
      throw new Error('Groq STT unavailable');
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      this.onError?.({
        code:
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'permission-denied'
            : 'unavailable',
        message: 'Microphone permission denied or unavailable',
      });
      throw err;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const tick = () => {
        if (!this.audioCtx) return;
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = buf[i] ?? 0;
          sum += v * v;
        }
        const level = Math.min(1, Math.sqrt(sum / buf.length) * 6);
        if (level > this.peakLevel) this.peakLevel = level;
        this.onLevel?.(level);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    } catch {
      // Non-fatal
    }

    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };

    this.recorder.onstop = async () => {
      const mime = this.recorder?.mimeType || 'audio/webm';
      const blob = new Blob(this.chunks, { type: mime });
      const hadSignal = this.peakLevel > 0.015;
      this.cleanup();

      if (blob.size < 300 || !hadSignal) {
        this.onError?.({ code: 'no-speech', message: 'No speech detected — speak closer to mic' });
        return;
      }

      this.onPartial?.({
        text: 'Transcribing via Groq Whisper...',
        confidence: 0.94,
        isFinal: false,
        provider: 'wispr',
      });

      try {
        const form = new FormData();
        form.append('audio', blob, 'utterance.webm');
        form.append('language', this.activeLang);

        const res = await fetch('/api/speech/groq', { method: 'POST', body: form });
        if (!res.ok) {
          this.onError?.({ code: 'network', message: 'Groq STT request failed — using local fallback' });
          return;
        }
        const payload = (await res.json()) as { text?: string; confidence?: number };
        const text = (payload.text ?? '').trim();
        if (text) {
          this.onFinal?.({
            text,
            confidence: payload.confidence ?? 0.94,
            isFinal: true,
            provider: 'wispr',
          });
        } else {
          this.onError?.({ code: 'no-speech', message: 'Could not hear clear words' });
        }
      } catch {
        this.onError?.({ code: 'network', message: 'Groq STT connection error' });
      }
    };

    this.recorder.start(250);
  }

  stop(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    } else {
      this.cleanup();
    }
  }

  private cleanup(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    this.recorder = null;
  }
}
