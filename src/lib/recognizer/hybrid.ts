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

function dist2(a: number[], b: number[]): number {
  return Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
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
  pinchMiddle: boolean;
  spreadIndexMiddle: number;
  pointingDir: 'up' | 'down' | 'side';
  pointingAtSelf: boolean;
  wristY: number;
  palmSize: number;
  curvedAll: boolean;
  thumbTuckedAcross: boolean;
  fingersTouchingThumb: boolean;
  ambiguousFingers: number;
} {
  const wrist = hand[0]!;
  const palmSize = Math.max(1e-4, dist3(wrist, hand[9]!));

  // 3D angle + gap thumb extension (handles slight palm yaw)
  const thumbStraight = cosAngle3(sub3(hand[3]!, hand[2]!), sub3(hand[4]!, hand[3]!));
  const thumbOutReach = dist3(hand[4]!, hand[17]!) / palmSize;
  const thumbIndexGap = dist3(hand[4]!, hand[5]!) / palmSize;
  const thumb = thumbOutReach > 0.86 && thumbIndexGap > 0.48 && thumbStraight > 0.34;

  let ambiguousFingers = 0;
  const evalFinger = (mcp: number, pip: number, dip: number, tip: number, softCos = 0.3): boolean => {
    const boneMcpPip = sub3(hand[pip]!, hand[mcp]!);
    const bonePipDip = sub3(hand[dip]!, hand[pip]!);
    const boneDipTip = sub3(hand[tip]!, hand[dip]!);
    const straightCos = cosAngle3(boneMcpPip, boneDipTip);
    const joint1Cos = cosAngle3(boneMcpPip, bonePipDip);
    const joint2Cos = cosAngle3(bonePipDip, boneDipTip);
    const reachPip = dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[pip]!));
    const reachMcp = dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[mcp]!));

    const clearlyExt =
      (joint1Cos > 0.52 && joint2Cos > 0.52 && straightCos > softCos && reachPip > 1.03) ||
      (reachPip > 1.05 && reachMcp > 1.24 && straightCos > softCos);
    const clearlyCurled = reachPip < 1.02 || straightCos < 0.25;
    if (!clearlyExt && !clearlyCurled) {
      ambiguousFingers++;
    }
    return clearlyExt;
  };

  const index = evalFinger(5, 6, 7, 8, 0.52);
  const middle = evalFinger(9, 10, 11, 12, 0.52);
  const ring = evalFinger(13, 14, 15, 16, 0.48);
  const pinky = evalFinger(17, 18, 19, 20, 0.45);

  const pinch = dist3(hand[4]!, hand[8]!) / palmSize < 0.38;
  const pinchMiddle = dist3(hand[4]!, hand[12]!) / palmSize < 0.38;
  const spreadIndexMiddle = dist3(hand[8]!, hand[12]!) / palmSize;

  const refTip = index ? hand[8]! : hand[9]!;
  const dx = (refTip[0] ?? 0) - (wrist[0] ?? 0);
  const dy = (refTip[1] ?? 0) - (wrist[1] ?? 0);
  let pointingDir: 'up' | 'down' | 'side' = 'up';
  if (Math.abs(dx) > Math.abs(dy) * 1.2) {
    pointingDir = 'side';
  } else if (dy > 0.035) {
    pointingDir = 'down';
  }

  // Detect index pointing toward self/chest ("I" / "ME"):
  // Supports pointing inward (+Z back toward torso or foreshortened along Z axis),
  // pointing downward, or pointing sideways across center chest.
  const idx3 = dist3(hand[5]!, hand[8]!);
  const idx2 = dist2(hand[5]!, hand[8]!);
  const dzChest = (hand[8]![2] ?? 0) - (hand[5]![2] ?? 0); // +Z = toward signer's chest
  const tipX = hand[8]![0] ?? 0.5;
  const pointingAtSelf =
    index &&
    !middle &&
    !ring &&
    !pinky &&
    (dzChest > palmSize * 0.05 ||
      (idx3 > palmSize * 0.4 && idx2 < idx3 * 0.72) ||
      pointingDir === 'down' ||
      (pointingDir === 'side' && tipX > 0.2 && tipX < 0.8) ||
      (wrist[1] ?? 0.5) > 0.56);

  const avgRatio =
    [6, 10, 14, 18].reduce((acc, pip, i) => {
      const tip = [8, 12, 16, 20][i]!;
      return acc + dist3(wrist, hand[tip]!) / Math.max(1e-4, dist3(wrist, hand[pip]!));
    }, 0) / 4;
  const thumbIndexDist = dist3(hand[4]!, hand[8]!) / palmSize;
  const curvedAll =
    !index &&
    !middle &&
    !ring &&
    !pinky &&
    avgRatio > 0.88 &&
    avgRatio < 1.16 &&
    thumbIndexDist > 0.45 &&
    thumbIndexDist < 1.4;

  const thumbTuckedAcross = dist3(hand[4]!, hand[10]!) / palmSize < 0.44;
  const fingersTouchingThumb =
    !index &&
    !middle &&
    !ring &&
    !pinky &&
    dist3(hand[8]!, hand[4]!) / palmSize < 0.44 &&
    dist3(hand[12]!, hand[4]!) / palmSize < 0.5 &&
    !thumbTuckedAcross;

  return {
    thumb,
    index,
    middle,
    ring,
    pinky,
    pinch,
    pinchMiddle,
    spreadIndexMiddle,
    pointingDir,
    pointingAtSelf,
    wristY: wrist[1] ?? 0.5,
    palmSize,
    curvedAll,
    thumbTuckedAcross,
    fingersTouchingThumb,
    ambiguousFingers,
  };
}

function analyzeWindowMotion(window: LandmarkFrame[]): {
  horizontalSpan: number;
  verticalSpan: number;
  oscillationsX: number;
  dyDown: number;
  minWristY: number;
  recentVelocity: number;
  moving: boolean;
} {
  // Use only recent ~6 frames so moving the hand into frame never mimics a live wave
  const withHands = window.filter((f) => f.hands.length > 0).slice(-6);
  if (withHands.length < 2) {
    const wy = withHands[0]?.hands[0]?.[0]?.[1] ?? 0.5;
    return {
      horizontalSpan: 0,
      verticalSpan: 0,
      oscillationsX: 0,
      dyDown: 0,
      minWristY: wy,
      recentVelocity: 0,
      moving: false,
    };
  }

  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  let palmSum = 0;
  let oscillationsX = 0;
  let lastDir = 0;

  for (let i = 0; i < withHands.length; i++) {
    const h = withHands[i]!.hands[0]!;
    const w = h[0]!;
    const m = h[9]!;
    const p = Math.max(1e-4, dist3(w, m));
    palmSum += p;
    if (w[0]! < minX) minX = w[0]!;
    if (w[0]! > maxX) maxX = w[0]!;
    if (w[1]! < minY) minY = w[1]!;
    if (w[1]! > maxY) maxY = w[1]!;

    if (i > 0) {
      const prevW = withHands[i - 1]!.hands[0]![0]!;
      const dx = (w[0]! - prevW[0]!) / p;
      if (Math.abs(dx) > 0.04) {
        const dir = dx > 0 ? 1 : -1;
        if (lastDir !== 0 && dir !== lastDir) {
          oscillationsX++;
        }
        lastDir = dir;
      }
    }
  }

  const avgPalm = palmSum / withHands.length;
  const horizontalSpan = (maxX - minX) / avgPalm;
  const verticalSpan = (maxY - minY) / avgPalm;

  const firstW = withHands[0]!.hands[0]![0]!;
  const lastW = withHands[withHands.length - 1]!.hands[0]![0]!;
  const dyDown = ((lastW[1] ?? 0) - (firstW[1] ?? 0)) / avgPalm;

  const prev = withHands[withHands.length - 2]!.hands[0]![0]!;
  const recentVelocity = dist3(prev, lastW) / avgPalm;

  return {
    horizontalSpan,
    verticalSpan,
    oscillationsX,
    dyDown,
    minWristY: minY,
    recentVelocity,
    moving: horizontalSpan > 0.24 || verticalSpan > 0.24,
  };
}

/**
 * Responsive 3D Hybrid Sign Recognizer:
 * - True 3D bone angles + chest-depth awareness ("I" vs "WHERE" vs "YOU")
 * - Reliable "THANK-YOU" (forward/chin salute or flat hand together) separated cleanly from "HELLO" & "WATER"
 * - Complete conversational ISL word vocabulary including "NEED" (C-hand), "FOOD" (pinch), "DOCTOR", "WATER", "HELP", "PAIN", "PLEASE", "SORRY"
 * - Distinct 'words' and 'spell' modes with transition dampening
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
    const isTransitioning = motion.recentVelocity > 0.24;

    if (mode === 'spell') {
      const {
        thumb,
        index,
        middle,
        ring,
        pinky,
        pinch,
        pinchMiddle,
        spreadIndexMiddle,
        pointingDir,
        curvedAll,
        thumbTuckedAcross,
        fingersTouchingThumb,
      } = st1;

      if (pinch && middle && ring && pinky) {
        addScore('F', 0.91);
      } else if (pinch && !middle && !ring && !pinky && !fingersTouchingThumb) {
        addScore('O', 0.9);
      } else if (index && middle && ring && pinky && (thumb || spreadIndexMiddle >= 0.34)) {
        addScore('5', 0.89);
        addScore('B', 0.83);
      } else if (!thumb && index && middle && ring && pinky) {
        addScore('B', 0.91);
        addScore('4', 0.8);
      } else if (!thumb && !index && !middle && !ring && !pinky) {
        if (curvedAll) {
          addScore('C', 0.9);
        } else if (fingersTouchingThumb) {
          addScore('E', 0.89);
        } else if (thumbTuckedAcross) {
          addScore('S', 0.89);
        } else {
          addScore('A', 0.88);
        }
      } else if (thumb && !index && !middle && !ring && !pinky) {
        addScore('A', 0.89);
      } else if (!thumb && index && !middle && !ring && !pinky) {
        if (pointingDir === 'side') {
          addScore('G', 0.89);
        } else if (pinchMiddle) {
          addScore('D', 0.9);
        } else {
          addScore('D', 0.89);
          addScore('1', 0.78);
        }
      } else if (thumb && index && !middle && !ring && !pinky) {
        if (pointingDir === 'side') addScore('G', 0.89);
        else if (pointingDir === 'down') addScore('Q', 0.88);
        else addScore('L', 0.91);
      } else if (!thumb && index && middle && !ring && !pinky) {
        if (pointingDir === 'side') {
          addScore('H', 0.9);
        } else if (pointingDir === 'down') {
          addScore('P', 0.88);
        } else if (spreadIndexMiddle >= 0.28 || gName === 'Victory') {
          addScore('V', 0.91);
          addScore('2', 0.79);
        } else if (spreadIndexMiddle < 0.16) {
          addScore('R', 0.89);
          addScore('U', 0.81);
        } else {
          addScore('U', 0.9);
        }
      } else if (thumb && index && middle && !ring && !pinky) {
        if (pointingDir === 'down') {
          addScore('P', 0.88);
        } else if (spreadIndexMiddle >= 0.24) {
          addScore('K', 0.9);
          addScore('3', 0.81);
        } else {
          addScore('K', 0.88);
          addScore('3', 0.84);
        }
      } else if (!thumb && index && middle && ring && !pinky) {
        addScore('W', 0.91);
      } else if (thumb && !index && !middle && !ring && pinky) {
        addScore('Y', 0.91);
      } else if (!thumb && !index && !middle && !ring && pinky) {
        addScore('I', 0.91);
      }
    } else {
      // --- ISL Conversational Words Mode ---
      // 1. Two-hand conversational ISL signs
      if (twoHands) {
        const st2 = analyzeHandState(latest.hands[1]!);
        const bothOpen =
          st1.index && st1.middle && st1.ring && st1.pinky &&
          st2.index && st2.middle && st2.ring && st2.pinky;
        const bothIndex =
          st1.index && !st1.middle && !st1.ring && !st1.pinky &&
          st2.index && !st2.middle && !st2.ring && !st2.pinky;
        const bothFist =
          !st1.index && !st1.middle && !st1.ring && !st1.pinky &&
          !st2.index && !st2.middle && !st2.ring && !st2.pinky;
        const oneFistOneOpen =
          (!st1.index && !st1.middle && !st1.ring && st2.index && st2.middle && st2.ring) ||
          (!st2.index && !st2.middle && !st2.ring && st1.index && st1.middle && st1.ring);

        if (bothIndex) {
          addScore('PAIN', 0.93);
          addScore('DOCTOR', 0.72);
        } else if (oneFistOneOpen) {
          addScore('HELP', 0.93);
          addScore('MEDICINE', 0.74);
        } else if (bothOpen) {
          addScore('WHAT', 0.91);
          addScore('WAIT', 0.78);
        } else if (bothFist) {
          addScore('SORRY', 0.9);
          addScore('YES', 0.75);
        }
      }

      // 2. Open palm / flat hand: separate THANK-YOU vs HELLO vs PLEASE vs STOP
      const allFourUp = st1.index && st1.middle && st1.ring && st1.pinky;
      const flatSaluteBase =
        st1.index &&
        st1.middle &&
        st1.ring &&
        (st1.pinky ||
          (gName === 'Open_Palm' && gScore >= 0.6 && st1.spreadIndexMiddle < 0.42) ||
          st1.spreadIndexMiddle < 0.36);
      const hand = latest.hands[0]!;
      const palmHorizontalDistY = Math.abs((hand[9]?.[1] ?? 0) - st1.wristY) / st1.palmSize;
      const tipDz = (hand[12]?.[2] ?? 0) - (hand[0]?.[2] ?? 0);
      const flatTiltedForward =
        palmHorizontalDistY < 0.8 || tipDz < -0.03 || tipDz > 0.04;

      const isThankYouGesture =
        flatSaluteBase &&
        (flatTiltedForward ||
          (motion.minWristY < 0.68 && motion.dyDown > 0.045) ||
          (!st1.thumb && st1.spreadIndexMiddle < 0.37) ||
          (st1.spreadIndexMiddle < 0.28 && st1.wristY < 0.72));

      const isHelloWave =
        allFourUp &&
        !isThankYouGesture &&
        st1.spreadIndexMiddle >= 0.26 &&
        (motion.oscillationsX >= 1 || motion.horizontalSpan > 0.36);

      if (isThankYouGesture) {
        addScore('THANK-YOU', 0.92);
        addScore('PLEASE', 0.76);
      } else if (isHelloWave) {
        addScore('HELLO', 0.92);
        addScore('WAIT', 0.74);
      } else if (allFourUp) {
        if (motion.moving && st1.wristY > 0.55) {
          addScore('PLEASE', 0.89);
          addScore('THANK-YOU', 0.77);
        } else if (!st1.thumb) {
          addScore('THANK-YOU', 0.83);
          addScore('STOP', 0.78);
          addScore('HELLO', 0.72);
        } else {
          // Keep stationary splayed palm safely < 0.85 so HELLO never auto-spams
          addScore('HELLO', 0.81);
          addScore('THANK-YOU', 0.79);
          addScore('STOP', 0.76);
        }
      }

      // 3. Single-hand words (explicitly covers C-hand NEED, Pinch FOOD, Chest I, etc.)
      if (gName === 'Closed_Fist' && gScore >= 0.6 && !st1.curvedAll && !st1.fingersTouchingThumb) {
        if (motion.moving && st1.wristY > 0.48) {
          addScore('SORRY', 0.89);
          addScore('YES', 0.75);
        } else {
          addScore('YES', Math.min(0.92, Math.max(0.88, gScore)));
        }
      } else if (gName === 'Thumb_Up' && gScore >= 0.6) {
        addScore('HELP', Math.min(0.92, Math.max(0.89, gScore)));
        addScore('GOOD', 0.82);
      } else if (gName === 'Thumb_Down' && gScore >= 0.6) {
        addScore('BAD', Math.min(0.92, Math.max(0.89, gScore)));
      } else if (gName === 'ILoveYou' && gScore >= 0.6) {
        addScore('LOVE', Math.min(0.92, Math.max(0.89, gScore)));
        addScore('THANK-YOU', 0.82);
      }

      const {
        thumb,
        index,
        middle,
        ring,
        pinky,
        pinch,
        spreadIndexMiddle,
        pointingDir,
        pointingAtSelf,
        curvedAll,
        fingersTouchingThumb,
      } = st1;

      if (pinch && middle && ring && pinky) {
        addScore('OK', 0.91);
      } else if (pinch && !middle && !ring && !pinky && !fingersTouchingThumb) {
        addScore('NO', 0.91);
      } else if (fingersTouchingThumb) {
        addScore('FOOD', 0.9);
        addScore('MEDICINE', 0.75);
      } else if (curvedAll) {
        addScore('NEED', 0.9);
        addScore('WANT', 0.79);
      } else if (thumb && !index && !middle && !ring && !pinky) {
        if (pointingDir === 'down') {
          addScore('BAD', 0.91);
        } else {
          addScore('HELP', 0.91);
          addScore('GOOD', 0.82);
        }
      } else if (!thumb && !index && !middle && !ring && !pinky) {
        if (motion.moving && st1.wristY > 0.48) {
          addScore('SORRY', 0.89);
          addScore('YES', 0.74);
        } else {
          addScore('YES', 0.9);
          addScore('SORRY', 0.72);
        }
      } else if (!thumb && index && !middle && !ring && !pinky) {
        if (motion.oscillationsX >= 1 || (motion.horizontalSpan > 0.34 && !pointingAtSelf)) {
          addScore('WHERE', 0.91);
        } else if (pointingAtSelf) {
          addScore('I', 0.91);
          addScore('YOU', 0.74);
        } else {
          addScore('YOU', 0.88);
          addScore('I', 0.79);
        }
      } else if (thumb && index && !middle && !ring && !pinky) {
        if (pointingAtSelf) {
          addScore('I', 0.89);
          addScore('YOU', 0.75);
        } else {
          addScore('YOU', 0.86);
          addScore('I', 0.79);
        }
      } else if (index && middle && !ring && !pinky) {
        if (spreadIndexMiddle < 0.33) {
          addScore('DOCTOR', 0.9);
          addScore('HOSPITAL', 0.77);
          addScore('NAME', 0.74);
        } else {
          addScore('PLEASE', 0.88);
          addScore('DOCTOR', 0.78);
          addScore('WAIT', 0.73);
        }
      } else if (index && middle && ring && !pinky && !isThankYouGesture) {
        addScore('WATER', 0.91);
        addScore('MEDICINE', 0.74);
      } else if (thumb && !index && !middle && !ring && pinky) {
        addScore('CALL', 0.91);
      } else if (thumb && index && !middle && !ring && pinky) {
        addScore('LOVE', 0.91);
        addScore('THANK-YOU', 0.82);
      } else if (!thumb && !index && !middle && !ring && pinky) {
        addScore('I', 0.91);
      }
    }

    const penalty =
      (st1.ambiguousFingers >= 2 ? 0.78 : 1) *
      (isTransitioning ? 0.75 : 1);

    const immuneFromTransition = new Set(['HELLO', 'WHERE', 'THANK-YOU', 'PLEASE', 'SORRY']);

    return Array.from(candidates.entries())
      .map(([gloss, conf]) => ({
        gloss,
        confidence: Number(
          Math.min(
            0.95,
            Math.max(0.15, conf * (immuneFromTransition.has(gloss) ? 1 : penalty))
          ).toFixed(3)
        ),
        source: 'onnx' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }
}
