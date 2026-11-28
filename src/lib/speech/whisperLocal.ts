import type { LanguageCode } from '@/types';
import type { SpeechErrorEvent, SpeechProvider, SpeechResultEvent } from './types';

type AsrPipeline = (
  audio: Float32Array,
  options?: { language?: string; task?: 'transcribe' | 'translate' }
) => Promise<{ text?: string }>;

let cachedPipeline: AsrPipeline | null = null;
let pipelinePromise: Promise<AsrPipeline> | null = null;

const LANG_TO_WHISPER: Record<LanguageCode, string> = {
  'en-IN': 'english',
  'hi-IN': 'hindi',
  'mr-IN': 'marathi',
  'ta-IN': 'tamil',
  'te-IN': 'telugu',
  'bn-IN': 'bengali',
  'gu-IN': 'gujarati',
  'kn-IN': 'kannada',
  'ml-IN': 'malayalam',
  'pa-IN': 'punjabi',
  'or-IN': 'hindi',
};

async function getWhisperPipeline(onStatus?: (msg: string) => void): Promise<AsrPipeline> {
  if (cachedPipeline) return cachedPipeline;
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      onStatus?.('Loading on-device Whisper speech model (first time only)...');
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      const wasmEnv = (
        env as unknown as {
          backends?: { onnx?: { wasm?: { wasmPaths?: string } } };
        }
      ).backends?.onnx?.wasm;
      if (wasmEnv) {
        wasmEnv.wasmPaths = '/onnx/';
      }
      const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
        dtype: 'q8',
        progress_callback: (info: { status?: string; progress?: number }) => {
          if (info?.status === 'progress' && typeof info.progress === 'number') {
            onStatus?.(`Loading Whisper speech model (${Math.round(info.progress)}%)...`);
          }
        },
      });
      cachedPipeline = asr as unknown as AsrPipeline;
      return cachedPipeline;
    })();
  }
  return pipelinePromise;
}

async function decodeTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuf = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const targetRate = 16000;
    const length = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, length, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Universal browser MediaRecorder + on-device Whisper WASM transcriber.
 * Uses a single clean getUserMedia stream (zero driver conflict) and live RMS level meter.
 */
export class LocalWhisperProvider implements SpeechProvider {
  readonly id = 'webspeech' as const;
  readonly label = 'Mic Recorder (Whisper)';
  confidence = 0.88;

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

  async isAvailable(): Promise<boolean> {
    return (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  async start(lang: LanguageCode): Promise<void> {
    this.activeLang = lang;
    this.cleanup();
    this.peakLevel = 0;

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
        message: 'Microphone permission denied or no mic found',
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
      // Non-fatal if AudioContext meter fails
    }

    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };

    this.recorder.onstop = async () => {
      const mime = this.recorder?.mimeType || 'audio/webm';
      const blob = new Blob(this.chunks, { type: mime });
      const hadSignal = this.peakLevel > 0.02;
      this.cleanup();

      if (blob.size < 300) {
        this.onError?.({ code: 'no-speech', message: 'Recording too short — hold/speak longer' });
        return;
      }

      if (!hadSignal) {
        this.onError?.({
          code: 'no-speech',
          message: 'Microphone input was silent — check your laptop mic input device',
        });
        return;
      }

      this.onPartial?.({
        text: 'Transcribing your voice...',
        confidence: 0.9,
        isFinal: false,
        provider: 'webspeech',
      });

      try {
        const samples = await decodeTo16kMono(blob);
        const asr = await getWhisperPipeline((msg) => {
          this.onPartial?.({
            text: msg,
            confidence: 0.9,
            isFinal: false,
            provider: 'webspeech',
          });
        });
        const result = await asr(samples, {
          language: LANG_TO_WHISPER[this.activeLang] ?? 'english',
          task: 'transcribe',
        });
        const text = (result.text ?? '')
          .replace(/\[BLANK_AUDIO\]/gi, '')
          .trim();
        if (text) {
          this.onFinal?.({
            text,
            confidence: 0.88,
            isFinal: true,
            provider: 'webspeech',
          });
        } else {
          this.onError?.({ code: 'no-speech', message: 'Could not recognize words clearly' });
        }
      } catch {
        pipelinePromise = null;
        this.onError?.({
          code: 'network',
          message: 'Could not load Whisper speech model — type below or check internet for first download',
        });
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
    this.onLevel?.(0);
  }
}
