/**
 * Lightweight browser Voice Activity Detection (VAD) using Web Audio AnalyserNode.
 * Used when Hands-Free mode is toggled on to auto-start and auto-end utterances.
 */
export class VoiceActivityMonitor {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private speaking = false;
  private silenceStart = 0;
  private speechStart = 0;

  private readonly threshold: number;
  private readonly hangoverMs: number;
  private readonly minSpeechMs: number;

  constructor(opts?: { threshold?: number; hangoverMs?: number; minSpeechMs?: number }) {
    this.threshold = opts?.threshold ?? 0.032;
    this.hangoverMs = opts?.hangoverMs ?? 1200;
    this.minSpeechMs = opts?.minSpeechMs ?? 250;
  }

  async start(callbacks: {
    onSpeechStart: () => void;
    onSpeechEnd: () => void;
    onLevel?: (rms: number) => void;
    onError?: (err: unknown) => void;
  }): Promise<void> {
    this.stop();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 512;
      source.connect(this.analyser);

      const buffer = new Float32Array(this.analyser.fftSize);

      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getFloatTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
          const v = buffer[i] ?? 0;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buffer.length);
        callbacks.onLevel?.(rms);

        const now = performance.now();
        if (rms >= this.threshold) {
          this.silenceStart = 0;
          if (!this.speaking) {
            if (this.speechStart === 0) this.speechStart = now;
            if (now - this.speechStart >= this.minSpeechMs) {
              this.speaking = true;
              callbacks.onSpeechStart();
            }
          }
        } else {
          this.speechStart = 0;
          if (this.speaking) {
            if (this.silenceStart === 0) this.silenceStart = now;
            if (now - this.silenceStart >= this.hangoverMs) {
              this.speaking = false;
              this.silenceStart = 0;
              callbacks.onSpeechEnd();
            }
          }
        }

        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    } catch (err) {
      this.stop();
      callbacks.onError?.(err);
    }
  }

  stop(): void {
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
    this.analyser = null;
    this.speaking = false;
    this.silenceStart = 0;
    this.speechStart = 0;
  }
}
