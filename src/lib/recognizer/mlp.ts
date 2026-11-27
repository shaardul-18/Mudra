import type { Guess, LandmarkFrame } from '@/types';
import { extractGeometricFeatures } from './features';

interface MlpModelPayload {
  version: string;
  featureDim: number;
  labels: string[];
  scalerMean: number[];
  scalerScale: number[];
  weights: number[][][];
  biases: number[][];
}

const MEDIAPIPE_GESTURE_TO_ISL: Record<string, string> = {
  Open_Palm: 'HELLO',
  Closed_Fist: 'YES',
  Thumb_Up: 'HELP',
  Thumb_Down: 'BAD',
  Victory: 'V',
  Pointing_Up: '1',
  ILoveYou: 'LOVE',
};

function softmax(logits: number[]): number[] {
  let max = -Infinity;
  for (const v of logits) if (v > max) max = v;
  const exps = logits.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((v) => v / sum);
}

/**
 * Trained 2-hidden-layer Neural MLP classifier over 20-dim biomechanical invariant features
 * loaded from /public/models/isl-mlp.json, fused with Google MediaPipe pre-trained GestureRecognizer.
 */
export class TrainedMlpRecognizer {
  readonly id = 'onnx' as const;
  private model: MlpModelPayload | null = null;
  private loading = false;

  async load(): Promise<boolean> {
    if (this.model) return true;
    if (this.loading || typeof window === 'undefined') return false;
    this.loading = true;
    try {
      const res = await fetch('/models/isl-mlp.json');
      if (!res.ok) return false;
      const json = (await res.json()) as MlpModelPayload;
      if (json && Array.isArray(json.labels) && Array.isArray(json.weights)) {
        this.model = json;
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      this.loading = false;
    }
  }

  get isReady(): boolean {
    return this.model !== null;
  }

  predict(
    window: LandmarkFrame[],
    mediapipeGesture?: { categoryName: string; score: number } | null
  ): Guess[] {
    const latestWithHand = [...window].reverse().find((f) => f.hands.length > 0);
    if (!latestWithHand) return [];

    const scoreMap = new Map<string, number>();

    // 1. Run trained biomechanical MLP on latest hand landmarks
    if (this.model) {
      const raw = extractGeometricFeatures(latestWithHand.hands[0]!);
      let act = raw.map((val, i) => {
        const mean = this.model!.scalerMean[i] ?? 0;
        const scale = this.model!.scalerScale[i] || 1;
        return (val - mean) / scale;
      });

      const numLayers = this.model.weights.length;
      for (let l = 0; l < numLayers; l++) {
        const W = this.model.weights[l]!;
        const b = this.model.biases[l]!;
        const outDim = b.length;
        const next: number[] = new Array(outDim).fill(0);
        for (let j = 0; j < outDim; j++) {
          let acc = b[j] ?? 0;
          for (let i = 0; i < act.length; i++) {
            acc += (act[i] ?? 0) * (W[i]?.[j] ?? 0);
          }
          // ReLU on hidden layers, linear logits on output layer
          next[j] = l < numLayers - 1 ? Math.max(0, acc) : acc;
        }
        act = next;
      }

      const probs = softmax(act);
      probs.forEach((p, idx) => {
        const lbl = this.model!.labels[idx];
        if (lbl) scoreMap.set(lbl, p);
      });
    }

    // 2. Fuse MediaPipe's pre-trained GestureRecognizer output (trained on real human hands!)
    if (mediapipeGesture && mediapipeGesture.categoryName !== 'None') {
      const mapped = MEDIAPIPE_GESTURE_TO_ISL[mediapipeGesture.categoryName];
      if (mapped && mediapipeGesture.score >= 0.45) {
        const existing = scoreMap.get(mapped) ?? 0;
        // Weighted boost so Google's real-webcam gesture model anchors static poses reliably
        const fused = Math.min(0.97, Math.max(existing, mediapipeGesture.score * 0.92 + existing * 0.2));
        scoreMap.set(mapped, fused);
      }
    }

    return Array.from(scoreMap.entries())
      .map(([gloss, conf]) => ({
        gloss,
        confidence: Number(Math.min(0.99, Math.max(0.01, conf)).toFixed(3)),
        source: 'onnx' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }
}
