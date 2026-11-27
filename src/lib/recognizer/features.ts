import type { LandmarkFrame } from '@/types';

function dist3(a: number[], b: number[]): number {
  return Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0), (a[2] ?? 0) - (b[2] ?? 0));
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Exact 20-dim biomechanical invariant feature vector matching scripts/train_isl_mlp.py.
 * Invariant to hand position, scale, camera aspect ratio, and left/right mirror.
 */
export function extractGeometricFeatures(hand: number[][]): number[] {
  if (!hand || hand.length < 21) return new Array(20).fill(0);

  const wrist = hand[0]!;
  const midMcp = hand[9]!;
  const palmSize = Math.max(1e-4, dist3(wrist, midMcp));

  const sub = (a: number[], b: number[]): [number, number, number] => [
    (a[0] ?? 0) - (b[0] ?? 0),
    (a[1] ?? 0) - (b[1] ?? 0),
    (a[2] ?? 0) - (b[2] ?? 0),
  ];
  const dot = (u: [number, number, number], v: [number, number, number]) =>
    u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const norm = (u: [number, number, number]) =>
    Math.max(1e-5, Math.hypot(u[0], u[1], u[2]));

  // Thumb
  const v1 = sub(hand[2]!, hand[1]!);
  const v2 = sub(hand[4]!, hand[2]!);
  const thumbCos = dot(v1, v2) / (norm(v1) * norm(v2));
  const thumbReach = clamp01((dist3(hand[4]!, hand[17]!) / palmSize - 0.55) / 0.9);
  const thumbExt = clamp01(0.65 * thumbReach + 0.35 * ((thumbCos + 1) / 2));

  const fingerTriples: Array<[number, number, number]> = [
    [5, 6, 8],
    [9, 10, 12],
    [13, 14, 16],
    [17, 18, 20],
  ];
  const fingerExts = [thumbExt];
  for (const [mcpI, pipI, tipI] of fingerTriples) {
    const a = sub(hand[pipI]!, hand[mcpI]!);
    const b = sub(hand[tipI]!, hand[pipI]!);
    const cosStraight = dot(a, b) / (norm(a) * norm(b));
    const straightScore = (cosStraight + 1) / 2;
    const reachRatio = clamp01(
      (dist3(wrist, hand[tipI]!) / Math.max(1e-4, dist3(wrist, hand[mcpI]!)) - 0.85) / 1.05
    );
    fingerExts.push(clamp01(0.55 * reachRatio + 0.45 * straightScore));
  }

  // Pairwise tip distances
  const dThumbIndex = clamp01(dist3(hand[4]!, hand[8]!) / palmSize / 1.5);
  const dThumbMiddle = clamp01(dist3(hand[4]!, hand[12]!) / palmSize / 1.6);
  const dIndexMiddle = clamp01(dist3(hand[8]!, hand[12]!) / palmSize / 1.0);
  const dMiddleRing = clamp01(dist3(hand[12]!, hand[16]!) / palmSize / 1.0);
  const dRingPinky = clamp01(dist3(hand[16]!, hand[20]!) / palmSize / 1.0);

  // Tip-to-wrist reach
  const rIndex = clamp01(dist3(wrist, hand[8]!) / palmSize / 2.2);
  const rMiddle = clamp01(dist3(wrist, hand[12]!) / palmSize / 2.2);
  const rRing = clamp01(dist3(wrist, hand[16]!) / palmSize / 2.2);
  const rPinky = clamp01(dist3(wrist, hand[20]!) / palmSize / 2.2);

  // Orientation: pointing vector + mirror-invariant palm normal
  const upVec = sub(hand[9]!, hand[0]!);
  const upN = norm(upVec);
  const ux = upVec[0] / upN;
  const uy = upVec[1] / upN;
  const uz = upVec[2] / upN;

  const pA = sub(hand[5]!, hand[0]!);
  const pB = sub(hand[17]!, hand[0]!);
  const cx = pA[1] * pB[2] - pA[2] * pB[1];
  const cy = pA[2] * pB[0] - pA[0] * pB[2];
  const cz = pA[0] * pB[1] - pA[1] * pB[0];
  const pn = Math.max(1e-5, Math.hypot(cx, cy, cz));

  return [
    ...fingerExts,
    dThumbIndex,
    dThumbMiddle,
    dIndexMiddle,
    dMiddleRing,
    dRingPinky,
    rIndex,
    rMiddle,
    rRing,
    rPinky,
    ux,
    uy,
    uz,
    Math.abs(cx / pn),
    cy / pn,
    Math.abs(cz / pn),
  ];
}

/**
 * Normalizes a 21-point hand landmark array to wrist-relative, scale-invariant coordinates.
 * Optionally mirrors X coordinates for left/right-hand invariance.
 */
export function normalizeHandLandmarks(
  hand: number[][],
  options?: { mirrorX?: boolean }
): number[] {
  if (!hand || hand.length < 21) {
    return new Array(63).fill(0);
  }

  const wrist = hand[0] ?? [0, 0, 0];
  const wx = wrist[0] ?? 0;
  const wy = wrist[1] ?? 0;
  const wz = wrist[2] ?? 0;

  const midMcp = hand[9] ?? [wx, wy - 0.1, wz];
  let scale = Math.hypot((midMcp[0] ?? 0) - wx, (midMcp[1] ?? 0) - wy);

  if (scale < 1e-4) {
    let maxDist = 0;
    for (let i = 1; i < 21; i++) {
      const p = hand[i]!;
      const d = Math.hypot((p[0] ?? 0) - wx, (p[1] ?? 0) - wy);
      if (d > maxDist) maxDist = d;
    }
    scale = maxDist > 1e-4 ? maxDist : 1.0;
  }

  const xSign = options?.mirrorX ? -1 : 1;
  const out: number[] = [];
  for (let i = 0; i < 21; i++) {
    const p = hand[i] ?? [wx, wy, wz];
    out.push(
      (((p[0] ?? wx) - wx) / scale) * xSign,
      ((p[1] ?? wy) - wy) / scale,
      ((p[2] ?? wz) - wz) / scale
    );
  }
  return out;
}

export function extractWindowFeatureSequence(
  window: LandmarkFrame[],
  options?: { mirrorX?: boolean; maxSteps?: number }
): number[][] {
  const withHands = window.filter((f) => f.hands && f.hands.length > 0);
  if (withHands.length === 0) return [];

  const maxSteps = options?.maxSteps ?? 12;
  const sampled: LandmarkFrame[] = [];
  if (withHands.length <= maxSteps) {
    sampled.push(...withHands);
  } else {
    for (let i = 0; i < maxSteps; i++) {
      const idx = Math.floor((i * (withHands.length - 1)) / (maxSteps - 1));
      sampled.push(withHands[idx]!);
    }
  }

  return sampled.map((frame) =>
    normalizeHandLandmarks(frame.hands[0]!, { mirrorX: options?.mirrorX })
  );
}

export function euclideanVecDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    sum += d * d;
  }
  return Math.sqrt(sum / Math.max(1, len));
}

export function dtwDistance(seqA: number[][], seqB: number[][]): number {
  const m = seqA.length;
  const n = seqB.length;
  if (m === 0 || n === 0) return Number.POSITIVE_INFINITY;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(Number.POSITIVE_INFINITY)
  );
  dp[0]![0] = 0;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = euclideanVecDistance(seqA[i - 1]!, seqB[j - 1]!);
      const bestPrev = Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!);
      dp[i]![j] = cost + bestPrev;
    }
  }

  return dp[m]![n]! / (m + n);
}
