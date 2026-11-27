import type { Guess, LandmarkFrame } from '@/types';
import { TrainedMlpRecognizer } from './mlp';
import type { MediaPipeGestureMatch } from '@/lib/vision/mediapipe';

export interface FingerDebugState {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
  pinch: boolean;
  twoHands: boolean;
  moving: boolean;
}

function dist2(a: number[], b: number[]): number {
  return Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
}

export function analyzeHandState(hand: number[][]): {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
  pinch: boolean;
  spreadIndexMiddle: number;
  pointingDir: 'up' | 'down' | 'side';
  palmFacingCamera: boolean;
  curvedAll: boolean;
} {
  const wrist = hand[0]!;
  const palmSize = Math.max(1e-4, dist2(wrist, hand[9]!));
  const palmWidth = Math.max(1e-4, dist2(hand[5]!, hand[17]!));

  // Calibrated to real webcam MediaPipe proportions
  const thumb = dist2(hand[4]!, hand[17]!) > palmWidth * 1.32 && dist2(hand[4]!, hand[5]!) > palmWidth * 0.52;
  const isFingerExt = (mcp: number, pip: number, tip: number) =>
    dist2(wrist, hand[tip]!) > dist2(wrist, hand[pip]!) * 1.08 &&
    dist2(wrist, hand[tip]!) > dist2(wrist, hand[mcp]!) * 1.35;

  const index = isFingerExt(5, 6, 8);
  const middle = isFingerExt(9, 10, 12);
  const ring = isFingerExt(13, 14, 16);
  const pinky = isFingerExt(17, 18, 20);

  const pinch = dist2(hand[4]!, hand[8]!) / palmSize < 0.44;
  const spreadIndexMiddle = dist2(hand[8]!, hand[12]!) / palmSize;

  // Pointing direction from wrist -> middle MCP (or index tip if extended)
  const refTip = index ? hand[8]! : hand[9]!;
  const dx = (refTip[0] ?? 0) - (wrist[0] ?? 0);
  const dy = (refTip[1] ?? 0) - (wrist[1] ?? 0);
  let pointingDir: 'up' | 'down' | 'side' = 'up';
  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    pointingDir = 'side';
  } else if (dy > 0.05) {
    pointingDir = 'down';
  }

  // Approximate curved C-hand (fingers partially bent, not fist and not straight)
  const avgRatio =
    ([6, 10, 14, 18].reduce((acc, pip, i) => {
      const tip = [8, 12, 16, 20][i]!;
      return acc + dist2(wrist, hand[tip]!) / Math.max(1e-4, dist2(wrist, hand[pip]!));
    }, 0) / 4);
  const curvedAll = !index && !middle && !ring && !pinky && avgRatio > 0.92 && avgRatio < 1.18 && dist2(hand[4]!, hand[8]!) / palmSize > 0.45;

  const palmFacingCamera = Math.abs((hand[5]![0] ?? 0) - (hand[17]![0] ?? 0)) > palmSize * 0.45;

  return {
    thumb,
    index,
    middle,
    ring,
    pinky,
    pinch,
    spreadIndexMiddle,
    pointingDir,
    palmFacingCamera,
    curvedAll,
  };
}

function analyzeWindowMotion(window: LandmarkFrame[]): {
  horizontalSpan: number;
  verticalSpan: number;
  moving: boolean;
} {
  const withHands = window.filter((f) => f.hands.length > 0);
  if (withHands.length < 3) return { horizontalSpan: 0, verticalSpan: 0, moving: false };

  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  let palmSum = 0;
  for (const f of withHands) {
    const h = f.hands[0]!;
    const w = h[0]!;
    const m = h[9]!;
    palmSum += Math.max(1e-4, dist2(w, m));
    if (w[0]! < minX) minX = w[0]!;
    if (w[0]! > maxX) maxX = w[0]!;
    if (w[1]! < minY) minY = w[1]!;
    if (w[1]! > maxY) maxY = w[1]!;
  }
  const avgPalm = palmSum / withHands.length;
  const horizontalSpan = (maxX - minX) / avgPalm;
  const verticalSpan = (maxY - minY) / avgPalm;
  return {
    horizontalSpan,
    verticalSpan,
    moving: horizontalSpan > 0.25 || verticalSpan > 0.25,
  };
}

/**
 * Webcam-calibrated Hybrid Sign Recognizer combining:
 * 1. Exact finger-bitmask + orientation + 2-hand + motion action rules
 * 2. Google MediaPipe GestureRecognizer pre-trained scores
 * 3. Trained 20-dim biomechanical MLP weights (/models/isl-mlp.json)
 */
export class HybridSignRecognizer {
  readonly mlp = new TrainedMlpRecognizer();

  async init(): Promise<boolean> {
    return this.mlp.load();
  }

  inspectFrame(window: LandmarkFrame[]): FingerDebugState | null {
    const latest = [...window].reverse().find((f) => f.hands.length > 0);
    if (!latest) return null;
    const st = analyzeHandState(latest.hands[0]!);
    const motion = analyzeWindowMotion(window);
    return {
      thumb: st.thumb,
      index: st.index,
      middle: st.middle,
      ring: st.ring,
      pinky: st.pinky,
      pinch: st.pinch,
      twoHands: latest.hands.length >= 2,
      moving: motion.moving,
    };
  }

  predict(
    window: LandmarkFrame[],
    mediapipeGesture?: MediaPipeGestureMatch | null
  ): Guess[] {
    const latest = [...window].reverse().find((f) => f.hands.length > 0);
    if (!latest) return [];

    const candidates = new Map<string, number>();
    const addScore = (gloss: string, score: number) => {
      const prev = candidates.get(gloss) ?? 0;
      if (score > prev) candidates.set(gloss, score);
    };

    const st1 = analyzeHandState(latest.hands[0]!);
    const motion = analyzeWindowMotion(window);
    const twoHands = latest.hands.length >= 2;

    // --- 1. Two-hand conversational ISL signs ---
    if (twoHands) {
      const st2 = analyzeHandState(latest.hands[1]!);
      const bothOpen =
        st1.index && st1.middle && st1.ring && st1.pinky &&
        st2.index && st2.middle && st2.ring && st2.pinky;
      const bothIndex =
        st1.index && !st1.middle && !st1.ring && !st1.pinky &&
        st2.index && !st2.middle && !st2.ring && !st2.pinky;
      const oneFistOneOpen =
        ((!st1.index && !st1.middle && !st1.ring) && (st2.index && st2.middle && st2.ring)) ||
        ((!st2.index && !st2.middle && !st2.ring) && (st1.index && st1.middle && st1.ring));

      if (bothIndex) {
        addScore('PAIN', 0.92);
        addScore('DOCTOR', 0.72);
      } else if (oneFistOneOpen) {
        addScore('HELP', 0.93);
        addScore('MEDICINE', 0.75);
      } else if (bothOpen) {
        addScore('WHAT', 0.9);
        addScore('WAIT', 0.79);
      }
    }

    // --- 2. Single-hand finger-bitmask + motion + orientation rules ---
    const { thumb, index, middle, ring, pinky, pinch, spreadIndexMiddle, pointingDir, curvedAll } = st1;
    const gName = mediapipeGesture?.categoryName ?? 'None';
    const gScore = mediapipeGesture?.score ?? 0;

    if (pinch && middle && ring && pinky) {
      addScore('OK', 0.91);
      addScore('F', 0.8);
    } else if (pinch && !middle && !ring && !pinky) {
      addScore('NO', 0.89);
      addScore('O', 0.82);
    } else if (index && middle && ring && pinky && thumb) {
      if (motion.horizontalSpan > 0.25 || gName === 'Open_Palm') {
        addScore('HELLO', Math.max(0.9, gScore));
        addScore('WAIT', 0.74);
      } else {
        addScore('WAIT', 0.88);
        addScore('HELLO', 0.78);
        addScore('5', 0.7);
      }
    } else if (!thumb && index && middle && ring && pinky) {
      addScore('B', 0.88);
      addScore('4', 0.82);
      addScore('THANK-YOU', 0.68);
    } else if (thumb && !index && !middle && !ring && !pinky) {
      if (pointingDir === 'down' || gName === 'Thumb_Down') {
        addScore('BAD', 0.91);
      } else {
        addScore('HELP', 0.91);
        addScore('GOOD', 0.82);
      }
    } else if (!thumb && !index && !middle && !ring && !pinky) {
      if (curvedAll) {
        addScore('C', 0.86);
      } else {
        addScore('YES', Math.max(0.88, gScore));
        addScore('SORRY', 0.66);
      }
    } else if (!thumb && index && !middle && !ring && !pinky) {
      if (motion.horizontalSpan > 0.22) {
        addScore('WHERE', 0.9);
        addScore('1', 0.7);
      } else if (pointingDir === 'side') {
        addScore('PAIN', 0.87);
        addScore('G', 0.76);
      } else {
        addScore('1', 0.87);
        addScore('I', 0.75);
        addScore('YOU', 0.68);
      }
    } else if (thumb && index && !middle && !ring && !pinky) {
      addScore('L', 0.9);
      addScore('YOU', 0.68);
    } else if (!thumb && index && middle && !ring && !pinky) {
      if (pointingDir === 'side') {
        addScore('H', 0.88);
        addScore('NAME', 0.74);
      } else if (spreadIndexMiddle > 0.34 || gName === 'Victory') {
        addScore('V', 0.9);
        addScore('2', 0.82);
      } else {
        addScore('DOCTOR', 0.87);
        addScore('U', 0.78);
      }
    } else if (thumb && index && middle && !ring && !pinky) {
      addScore('3', 0.89);
    } else if (!thumb && index && middle && ring && !pinky) {
      addScore('WATER', 0.9);
      addScore('W', 0.83);
    } else if (thumb && !index && !middle && !ring && pinky) {
      addScore('CALL', 0.91);
      addScore('Y', 0.81);
    } else if (thumb && index && !middle && !ring && pinky) {
      addScore('LOVE', 0.91);
      addScore('THANK-YOU', 0.8);
    } else if (!thumb && !index && !middle && !ring && pinky) {
      addScore('I', 0.88);
    }

    // --- 3. Blend in Trained MLP as soft corroborator ---
    const mlpGuesses = this.mlp.predict(window, mediapipeGesture);
    for (const g of mlpGuesses) {
      const existing = candidates.get(g.gloss) ?? 0;
      candidates.set(g.gloss, Math.max(existing, g.confidence * 0.85));
    }

    return Array.from(candidates.entries())
      .map(([gloss, conf]) => ({
        gloss,
        confidence: Number(Math.min(0.97, Math.max(0.1, conf)).toFixed(3)),
        source: 'onnx' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }
}
