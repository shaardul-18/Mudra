import type { LandmarkFrame } from '@/types';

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

  // Middle finger MCP (index 9) gives a stable palm-size reference scale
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

/**
 * Dynamic Time Warping (DTW) distance between two normalized landmark sequences.
 */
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
      const bestPrev = Math.min(
        dp[i - 1]![j]!,
        dp[i]![j - 1]!,
        dp[i - 1]![j - 1]!
      );
      dp[i]![j] = cost + bestPrev;
    }
  }

  return dp[m]![n]! / (m + n);
}
