import type { Guess, LandmarkFrame } from '@/types';
import type { Recognizer } from './types';
import { normalizeHandLandmarks } from './features';

interface OrtTensor {
  data: Float32Array;
}

interface OrtSession {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
}

function softmax(logits: Float32Array): number[] {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    if (logits[i]! > max) max = logits[i]!;
  }
  const exps: number[] = [];
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const v = Math.exp(logits[i]! - max);
    exps.push(v);
    sum += v;
  }
  return exps.map((v) => v / Math.max(1e-8, sum));
}

/**
 * Optional ONNX Runtime Web recognizer.
 * Lazy-loads onnxruntime-web and `/models/<pack>.onnx` + `/models/<pack>.labels.json` only if present.
 */
export class OnnxRecognizer implements Recognizer {
  readonly id = 'onnx' as const;
  private session: OrtSession | null = null;
  private labels: string[] = [];
  private loadAttempted = false;
  private ortModule: typeof import('onnxruntime-web') | null = null;

  async tryLoad(packId: string): Promise<boolean> {
    if (this.session) return true;
    if (this.loadAttempted || typeof window === 'undefined') return false;
    this.loadAttempted = true;

    try {
      const [modelCheck, labelsRes] = await Promise.all([
        fetch(`/models/${packId}.onnx`, { method: 'HEAD' }),
        fetch(`/models/${packId}.labels.json`),
      ]);
      if (!modelCheck.ok || !labelsRes.ok) return false;

      this.labels = (await labelsRes.json()) as string[];
      const ort = await import('onnxruntime-web');
      if (ort.env?.wasm) {
        ort.env.wasm.wasmPaths = '/onnx/';
      }
      this.ortModule = ort;
      this.session = (await ort.InferenceSession.create(`/models/${packId}.onnx`, {
        executionProviders: ['wasm'],
      })) as unknown as OrtSession;
      return true;
    } catch {
      this.session = null;
      return false;
    }
  }

  get isReady(): boolean {
    return this.session !== null && this.labels.length > 0;
  }

  async predict(window: LandmarkFrame[]): Promise<Guess[]> {
    if (!this.session || !this.ortModule || this.labels.length === 0) return [];
    const latestWithHand = [...window].reverse().find((f) => f.hands.length > 0);
    if (!latestWithHand) return [];

    const vec = new Float32Array(normalizeHandLandmarks(latestWithHand.hands[0]!));
    const tensor = new this.ortModule.Tensor('float32', vec, [1, 63]) as unknown as OrtTensor;
    const inputName = this.session.inputNames[0] ?? 'landmarks';
    const outputName = this.session.outputNames[0] ?? 'logits';

    const out = await this.session.run({ [inputName]: tensor });
    const logits = out[outputName]?.data;
    if (!logits) return [];

    const probs = softmax(logits);
    return probs
      .map((p, idx) => ({
        gloss: this.labels[idx] ?? `CLASS_${idx}`,
        confidence: Number(p.toFixed(3)),
        source: 'onnx' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }
}
