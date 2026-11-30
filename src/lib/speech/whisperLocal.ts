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

const WHISPER_HALLUCINATIONS = new Set([
  'thank you',
  'thank you.',
  'thanks for watching',
  'thanks for watching.',
  'you',
  '.',
  '...',
  'bye',
  'bye.',
  'subtitles by',
]);

/**
 * Cleanly preconditions 16kHz PCM audio for Whisper:
 * 1. Removes DC offset from laptop soundcards.
 * 2. Trims leading/trailing silence (with 160ms pad).
 * 3. Peak/RMS normalizes quiet speech up to 12x (capped at 0.85) so whisper-base transcribes clearly.
 */
export function preprocessAudioForAsr(raw: Float32Array, sampleRate = 16000): Float32Array {
  if (raw.length === 0) return raw;

  // 1. DC offset removal
  let mean = 0;
  for (let i = 0; i < raw.length; i++) mean += raw[i]!;
  mean /= raw.length;

  const centered = new Float32Array(raw.length);
  let peak = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i]! - mean;
    centered[i] = v;
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
  }

  if (peak < 1e-4) return centered;

  // 2. Trim leading & trailing silence relative to speech peak
  const threshold = Math.max(0.005, peak * 0.08);
  let start = 0;
  while (start < centered.length && Math.abs(centered[start]!) < threshold) {
    start++;
  }
  let end = centered.length - 1;
  while (end > start && Math.abs(centered[end]!) < threshold) {
    end--;
  }

  const pad = Math.round(sampleRate * 0.16);
  const trimStart = Math.max(0, start - pad);
  const trimEnd = Math.min(centered.length, end + pad + 1);
  const trimmed =
    trimEnd > trimStart + Math.round(sampleRate * 0.2)
      ? centered.subarray(trimStart, trimEnd)
      : centered;

  // 3. Peak-normalize quiet laptop mics (cap gain at 12x so room hiss isn't over-amplified)
  let trimmedPeak = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const a = Math.abs(trimmed[i]!);
    if (a > trimmedPeak) trimmedPeak = a;
  }
  const gain = trimmedPeak > 1e-4 ? Math.min(12, 0.85 / trimmedPeak) : 1;

  const normalized = new Float32Array(trimmed.length);
  for (let i = 0; i < trimmed.length; i++) {
    normalized[i] = Math.max(-1, Math.min(1, trimmed[i]! * gain));
  }
  return normalized;
}

async function getWhisperPipeline(onStatus?: (msg: string) => void): Promise<AsrPipeline> {
  if (cachedPipeline) {
    onStatus?.('Voice ready');
    return cachedPipeline;
  }
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      onStatus?.('Warming voice model...');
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

      // Multilingual Whisper Base (fp32 encoder + q8 decoder) gives strong Indian-language accuracy offline
      const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
        dtype: {
          encoder_model: 'fp32',
          decoder_model_merged: 'q8',
        },
        progress_callback: (info: { status?: string; progress?: number }) => {
          if (info?.status === 'progress' && typeof info.progress === 'number') {
            onStatus?.(`Preparing mic (${Math.round(info.progress)}%)...`);
          }
        },
      });
      cachedPipeline = asr as unknown as AsrPipeline;
      onStatus?.('Voice ready');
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
    return preprocessAudioForAsr(rendered.getChannelData(0), targetRate);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Universal browser MediaRecorder + on-device Whisper Base WASM transcriber.
 * Preconditions PCM audio (DC-offset removal, silence trim, gain normalization)
 * so laptop & phone microphones transcribe reliably without external STT APIs.
 */
export class LocalWhisperProvider implements SpeechProvider {
  readonly id = 'webspeech' as const;
  readonly label = 'Whisper Local';
  confidence = 0.89;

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

  get isModelReady(): boolean {
    return cachedPipeline !== null;
  }

  async prewarm(onStatus?: (msg: string) => void): Promise<boolean> {
    if (!(await this.isAvailable())) return false;
    try {
      await getWhisperPipeline(onStatus);
      return true;
    } catch {
      pipelinePromise = null;
      return false;
    }
  }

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
    // Ensure model warm-up runs concurrently while the user is speaking, never after Stop
    void getWhisperPipeline();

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
      const hadSignal = this.peakLevel > 0.003;
      this.cleanup();

      if (blob.size < 100) {
        this.onError?.({ code: 'no-speech', message: 'Recording too short — speak for ~0.5s' });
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
        text: 'Transcribing with Whisper Base...',
        confidence: 0.89,
        isFinal: false,
        provider: 'webspeech',
      });

      try {
        const samples = await decodeTo16kMono(blob);
        const asr = await getWhisperPipeline((msg) => {
          this.onPartial?.({
            text: msg,
            confidence: 0.89,
            isFinal: false,
            provider: 'webspeech',
          });
        });
        const whisperLang = LANG_TO_WHISPER[this.activeLang] ?? 'english';
        const result = await asr(samples, {
          language: whisperLang,
          task: 'transcribe',
        });
        let text = (result.text ?? '')
          .replace(/\[.*?\]|\(.*?\)/g, '')
          .trim();

        // For non-English languages, also obtain neural English pivot via Whisper's translate head
        // so ANY spoken regional sentence signs cleanly even outside fixed phrase dictionaries.
        let englishTranslation: string | undefined;
        if (this.activeLang !== 'en-IN') {
          try {
            const tr = await asr(samples, {
              language: whisperLang,
              task: 'translate',
            });
            const trClean = (tr.text ?? '').replace(/\[.*?\]|\(.*?\)/g, '').trim();
            if (trClean && !WHISPER_HALLUCINATIONS.has(trClean.toLowerCase())) {
              englishTranslation = trClean;
            }
          } catch {
            // Non-fatal: offline pivot dictionary still handles transcribed text
          }
        }

        if ((!text || WHISPER_HALLUCINATIONS.has(text.toLowerCase())) && englishTranslation) {
          text = englishTranslation;
        }

        const lowered = text.toLowerCase();
        if (text && !WHISPER_HALLUCINATIONS.has(lowered)) {
          this.onFinal?.({
            text,
            englishTranslation,
            confidence: 0.89,
            isFinal: true,
            provider: 'webspeech',
          });
        } else {
          this.onError?.({ code: 'no-speech', message: 'Could not recognize words clearly — try speaking closer' });
        }
      } catch {
        pipelinePromise = null;
        this.onError?.({
          code: 'network',
          message: 'Could not load Whisper Base model — use Browser Speech or type below',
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
    this.recorder = null;
  }
}
