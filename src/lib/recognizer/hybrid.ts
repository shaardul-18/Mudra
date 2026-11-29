import type { Guess, LandmarkFrame } from '@/types';
import { TrainedMlpRecognizer } from './mlp';
import type { MediaPipeGestureMatch } from '@/lib/vision/mediapipe';

export type SignRecognitionMode = 'words' | 'spell';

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

function dist3(a: number[], b: number[]): number {
  return Math.hypot(
    (a[0] ?? 0) - (b[0] ?? 0),
    (a[1] ?? 0) - (b[1] ?? 0),
    (a[2] ?? 0) - (b[2] ?? 0)
  );
}

function sub3(a: number[], b: number[]): [number, number, number] {
  return [(a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0), (a[2] ?? 0) - (b[2] ?? 0)];
}

function cosAngle3(u: [number, number, number], v: [number, number, number]): number {
  const nu = Math.hypot(u[0], u[1], u[2]);
  const nv = Math.hypot(v[0], v[1], v[2]);
  if (nu < 1e-5 || nv < 1e-5) return 0;
  return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (nu * nv);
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
  ambiguousFingers: number;
} {
  const wrist = hand[0]!;
  const palmSize = Math.max(1e-4, dist3(wrist, hand[9]!));

  // 3D angle-based thumb extension (immune to palm yaw foreshortening)
  const thumbStraight = cosAngle3(sub3(hand[3]!, hand[2]!), sub3(hand[4]!, hand[3]!));
  const thumbOutReach = dist3(hand[4]!, hand[17]!) / palmSize;
  const thumbIndexGap = dist3(hand[4]!, hand[5]!) / palmSize;
  const thumb = thumbOutReach > 0.96 && thumbIndexGap > 0.52 && thumbStraight > 0.45;

  let ambiguousFingers = 0;
  const evalFinger = (mcp: number, pip: number, dip: number, tip: number): boolean => {
    const bone1 = sub3(hand[pip]!, hand[mcp]!);
    const bone2 = sub3(hand[tip]!, hand[dip]!);
    const straightCos = cosAngle3(bone1, bone2);
    const reachPip = dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[pip]!));
    const reachMcp = dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[mcp]!));

    const clearlyExt = reachPip > 1.07 && reachMcp > 1.32 && straightCos > 0.45;
    const clearlyCurled = reachPip < 1.02 || straightCos < 0.15;
    if (!clearlyExt && !clearlyCurled) {
      ambiguousFingers++;
    }
    return clearlyExt;
  };

  const index = evalFinger(5, 6, 7, 8);
  const middle = evalFinger(9, 10, 11, 12);
  const ring = evalFinger(13, 14, 15, 16);
  const pinky = evalFinger(17, 18, 19, 20);

  const pinch = dist3(hand[4]!, hand[8]!) / palmSize < 0.37;
  const spreadIndexMiddle = dist3(hand[8]!, hand[12]!) / palmSize;

  const refTip = index ? hand[8]! : hand[9]!;
  const dx = (refTip[0] ?? 0) - (wrist[0] ?? 0);
  const dy = (refTip[1] ?? 0) - (wrist[1] ?? 0);
  let pointingDir: 'up' | 'down' | 'side' = 'up';
  if (Math.abs(dx) > Math.abs(dy) * 1.2) {
    pointingDir = 'side';
  } else if (dy > 0.05) {
    pointingDir = 'down';
  }

  const avgRatio =
    [6, 10, 14, 18].reduce((acc, pip, i) => {
      const tip = [8, 12, 16, 20][i]!;
      return acc + dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[pip]!));
    }, 0) / 4;
  const curvedAll =
    !index &&
    !middle &&
    !ring &&
    !pinky &&
    avgRatio > 0.9 &&
    avgRatio < 1.15 &&
    dist3(hand[4]!, hand[8]!) / palmSize > 0.45;

  const palmFacingCamera = Math.abs((hand[5]![0] ?? 0) - (hand[17]![0] ?? 0)) > palmSize * 0.42;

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
    ambiguousFingers,
  };
}

function analyzeWindowMotion(window: LandmarkFrame[]): {
  horizontalSpan: number;
  verticalSpan: number;
  recentVelocity: number;
  moving: boolean;
} {
  const withHands = window.filter((f) => f.hands.length > 0);
  if (withHands.length < 2) {
    return { horizontalSpan: 0, verticalSpan: 0, recentVelocity: 0, moving: false };
  }

  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  let palmSum = 0;
  for (const f of withHands) {
    const h = f.hands[0]!;
    const w = h[0]!;
    const m = h[9]!;
    palmSum += Math.max(1e-4, dist3(w, m));
    if (w[0]! < minX) minX = w[0]!;
    if (w[0]! > maxX) maxX = w[0]!;
    if (w[1]! < minY) minY = w[1]!;
    if (w[1]! > maxY) maxY = w[1]!;
  }
  const avgPalm = palmSum / withHands.length;
  const horizontalSpan = (maxX - minX) / avgPalm;
  const verticalSpan = (maxY - minY) / avgPalm;

  const prev = withHands[withHands.length - 2]!.hands[0]![0]!;
  const curr = withHands[withHands.length - 1]!.hands[0]![0]!;
  const recentVelocity = dist3(prev, curr) / avgPalm;

  return {
    horizontalSpan,
    verticalSpan,
    recentVelocity,
    moving: horizontalSpan > 0.25 || verticalSpan > 0.25,
  };
}

/**
 * Webcam-calibrated 3D Hybrid Sign Recognizer:
 * 1. Exact 3D joint-angle finger states + orientation + 2-hand + motion action rules
 * 2. Real-webcam Google MediaPipe GestureRecognizer anchor scores
 * 3. Motion transition suppression & clean separation between 'words' (ISL) and 'spell' (A-Z / 1-5)
 *    (zero synthetic MLP softmax hallucinations injected on real webcam frames)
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
    mediapipeGesture?: MediaPipeGestureMatch | null,
    mode: SignRecognitionMode = 'words'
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

    const gName = mediapipeGesture?.categoryName ?? 'None';
    const gScore = mediapipeGesture?.score ?? 0;

    // Suppress transition spikes when hand is moving rapidly between poses (except intentional waves)
    const isTransitioning = motion.recentVelocity > 0.18;

    if (mode === 'spell') {
      const { thumb, index, middle, ring, pinky, pinch, spreadIndexMiddle, pointingDir, curvedAll } = st1;
      if (pinch && middle && ring && pinky) {
        addScore('F', 0.9);
      } else if (pinch && !middle && !ring && !pinky) {
        addScore('O', 0.88);
      } else if (index && middle && ring && pinky && thumb) {
        addScore('5', 0.89);
      } else if (!thumb && index && middle && ring && pinky) {
        addScore('B', 0.9);
        addScore('4', 0.82);
      } else if (!thumb && !index && !middle && !ring && !pinky) {
        if (curvedAll) addScore('C', 0.88);
        else addScore('A', 0.86);
      } else if (!thumb && index && !middle && !ring && !pinky) {
        if (pointingDir === 'side') addScore('G', 0.88);
        else addScore('1', 0.88);
      } else if (thumb && index && !middle && !ring && !pinky) {
        addScore('L', 0.91);
      } else if (!thumb && index && middle && !ring && !pinky) {
        if (pointingDir === 'side') addScore('H', 0.89);
        else if (spreadIndexMiddle > 0.34 || gName === 'Victory') {
          addScore('V', 0.9);
          addScore('2', 0.81);
        } else {
          addScore('U', 0.89);
        }
      } else if (thumb && index && middle && !ring && !pinky) {
        addScore('3', 0.9);
      } else if (!thumb && index && middle && ring && !pinky) {
        addScore('W', 0.9);
      } else if (thumb && !index && !middle && !ring && pinky) {
        addScore('Y', 0.9);
      } else if (!thumb && !index && !middle && !ring && pinky) {
        addScore('I', 0.89);
      }
    } else {
      // --- ISL Conversational Words Mode ---
      // 1. Two-hand high-signal conversational signs
      if (twoHands) {
        const st2 = analyzeHandState(latest.hands[1]!);
        const bothOpen =
          st1.index && st1.middle && st1.ring && st1.pinky &&
          st2.index && st2.middle && st2.ring && st2.pinky;
        const bothIndex =
          st1.index && !st1.middle && !st1.ring && !st1.pinky &&
          st2.index && !st2.middle && !st2.ring && !st2.pinky;
        const oneFistOneOpen =
          (!st1.index && !st1.middle && !st1.ring && st2.index && st2.middle && st2.ring) ||
          (!st2.index && !st2.middle && !st2.ring && st1.index && st1.middle && st1.ring);

        if (bothIndex) {
          addScore('PAIN', 0.92);
          addScore('DOCTOR', 0.7);
        } else if (oneFistOneOpen) {
          addScore('HELP', 0.92);
          addScore('MEDICINE', 0.72);
        } else if (bothOpen) {
          addScore('WHAT', 0.9);
          addScore('WAIT', 0.76);
        }
      }

      // 2. Real-webcam MediaPipe GestureRecognizer direct anchors
      if (gName === 'Open_Palm' && gScore >= 0.6) {
        addScore('HELLO', Math.min(0.95, Math.max(0.87, gScore)));
        addScore('STOP', 0.72);
      } else if (gName === 'Closed_Fist' && gScore >= 0.6) {
        addScore('YES', Math.min(0.94, Math.max(0.87, gScore)));
      } else if (gName === 'Thumb_Up' && gScore >= 0.6) {
        addScore('HELP', Math.min(0.94, Math.max(0.88, gScore)));
        addScore('GOOD', 0.81);
      } else if (gName === 'Thumb_Down' && gScore >= 0.6) {
        addScore('BAD', Math.min(0.94, Math.max(0.88, gScore)));
      } else if (gName === 'ILoveYou' && gScore >= 0.6) {
        addScore('THANK-YOU', Math.min(0.93, Math.max(0.87, gScore)));
        addScore('LOVE', 0.82);
      }

      // 3. Clean 3D angle-based single-hand word signatures
      const { thumb, index, middle, ring, pinky, pinch, spreadIndexMiddle, pointingDir } = st1;
      if (pinch && middle && ring && pinky) {
        addScore('OK', 0.91);
      } else if (pinch && !middle && !ring && !pinky) {
        addScore('NO', 0.89);
      } else if (index && middle && ring && pinky && thumb) {
        if (motion.horizontalSpan > 0.24 || gName === 'Open_Palm') {
          addScore('HELLO', 0.91);
          addScore('WAIT', 0.72);
        } else {
          addScore('STOP', 0.88);
          addScore('HELLO', 0.79);
        }
      } else if (!thumb && index && middle && ring && pinky) {
        addScore('THANK-YOU', 0.87);
        addScore('WAIT', 0.78);
      } else if (thumb && !index && !middle && !ring && !pinky) {
        if (pointingDir === 'down') {
          addScore('BAD', 0.9);
        } else {
          addScore('HELP', 0.9);
          addScore('GOOD', 0.81);
        }
      } else if (!thumb && !index && !middle && !ring && !pinky) {
        addScore('YES', 0.88);
        addScore('SORRY', 0.68);
      } else if (!thumb && index && !middle && !ring && !pinky) {
        if (motion.horizontalSpan > 0.22) {
          addScore('WHERE', 0.9);
        } else if (pointingDir === 'side') {
          addScore('PAIN', 0.87);
        } else {
          addScore('YOU', 0.86);
          addScore('I', 0.74);
        }
      } else if (!thumb && index && middle && !ring && !pinky) {
        if (spreadIndexMiddle < 0.36) {
          addScore('DOCTOR', 0.87);
          addScore('NAME', 0.72);
        } else {
          addScore('PLEASE', 0.82);
        }
      } else if (!thumb && index && middle && ring && !pinky) {
        addScore('WATER', 0.9);
      } else if (thumb && !index && !middle && !ring && pinky) {
        addScore('CALL', 0.91);
      } else if (thumb && index && !middle && !ring && pinky) {
        addScore('LOVE', 0.91);
        addScore('THANK-YOU', 0.8);
      } else if (!thumb && !index && !middle && !ring && pinky) {
        addScore('I', 0.87);
      }
    }

    // Apply ambiguity & transition confidence dampening so half-formed or fast-moving transitions never emit random words
    const penalty =
      (st1.ambiguousFingers >= 2 ? 0.68 : 1) *
      (isTransitioning ? 0.75 : 1);

    return Array.from(candidates.entries())
      .map(([gloss, conf]) => ({
        gloss,
        confidence: Number(
          Math.min(0.96, Math.max(0.15, conf * (gloss === 'HELLO' || gloss === 'WHERE' ? 1 : penalty))).toFixed(3)
        ),
        source: 'onnx' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }
}
