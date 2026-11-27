import type { LandmarkFrame, SignKeyframeAsset } from '@/types';

/**
 * Generates an anatomically structured 21-point hand in normalized [0..1] canvas coordinates
 * from finger extension levels [thumb, index, middle, ring, pinky] in [0..1] and wrist anchor.
 */
export function buildProceduralHand(
  extensions: [number, number, number, number, number],
  wrist: [number, number] = [0.64, 0.56],
  options?: { spread?: number; tilt?: number; pinchIndexThumb?: boolean }
): number[][] {
  const [wx, wy] = wrist;
  const spread = options?.spread ?? 1.0;
  const tilt = options?.tilt ?? 0;

  // Base knuckle offsets relative to wrist (index, middle, ring, pinky)
  const mcpOffsets: Array<[number, number]> = [
    [-0.045 * spread, -0.07], // thumb CMC/MCP
    [-0.025 * spread, -0.105], // index MCP
    [0.0, -0.11],              // middle MCP
    [0.025 * spread, -0.102],  // ring MCP
    [0.048 * spread, -0.09],   // pinky MCP
  ];

  const points: number[][] = [[wx, wy, 0]]; // 0: wrist

  const fingerAngles = [-0.65, -0.18, 0.0, 0.18, 0.36];
  const fingerLengths = [0.068, 0.095, 0.105, 0.095, 0.078];

  for (let f = 0; f < 5; f++) {
    const ext = extensions[f] ?? 0.5;
    const [mx, my] = mcpOffsets[f]!;
    const angle = (fingerAngles[f] ?? 0) * spread + tilt;
    const len = (fingerLengths[f] ?? 0.08) * (0.35 + 0.65 * ext);

    // Curl bends joints inward/downward when ext is low
    const curlFactor = 1 - ext;
    const dx = Math.sin(angle);
    const dy = -Math.cos(angle);

    // 4 joints per finger: CMC/MCP, PIP, DIP, TIP
    const p1: [number, number, number] = [wx + mx * 0.6, wy + my * 0.6, 0];
    const p2: [number, number, number] = [
      wx + mx + dx * len * 0.42,
      wy + my + dy * len * 0.42 + curlFactor * 0.025,
      -curlFactor * 0.02,
    ];
    const p3: [number, number, number] = [
      wx + mx + dx * len * 0.74,
      wy + my + dy * len * 0.74 + curlFactor * 0.058,
      -curlFactor * 0.04,
    ];
    const p4: [number, number, number] = [
      wx + mx + dx * len,
      wy + my + dy * len + curlFactor * 0.088,
      -curlFactor * 0.05,
    ];

    points.push(p1, p2, p3, p4);
  }

  if (options?.pinchIndexThumb && points[4] && points[8]) {
    const midX = (points[4][0]! + points[8][0]!) / 2;
    const midY = (points[4][1]! + points[8][1]!) / 2;
    points[4] = [midX, midY, -0.02];
    points[8] = [midX, midY, -0.02];
  }

  return points;
}

/**
 * Default neutral upper-body pose keypoints:
 * [0: nose, 1: leftEye, 2: rightEye, 3: leftShoulder, 4: rightShoulder,
 *  5: leftElbow, 6: rightElbow, 7: leftWrist, 8: rightWrist, 9: leftHip, 10: rightHip]
 */
export function buildNeutralPose(
  rightWrist: [number, number] = [0.64, 0.56],
  leftWrist: [number, number] = [0.34, 0.72]
): number[][] {
  return [
    [0.5, 0.2, 0],     // 0 nose
    [0.47, 0.18, 0],   // 1 left eye
    [0.53, 0.18, 0],   // 2 right eye
    [0.37, 0.36, 0],   // 3 left shoulder
    [0.63, 0.36, 0],   // 4 right shoulder
    [0.32, 0.55, 0],   // 5 left elbow
    [0.69, 0.52, 0],   // 6 right elbow
    [leftWrist[0], leftWrist[1], 0],   // 7 left wrist
    [rightWrist[0], rightWrist[1], 0], // 8 right wrist
    [0.41, 0.75, 0],   // 9 left hip
    [0.59, 0.75, 0],   // 10 right hip
  ];
}

// Finger extension patterns [thumb, index, middle, ring, pinky] for procedural A-Z and 0-9
const FINGERSPELL_SPECS: Record<
  string,
  { ext: [number, number, number, number, number]; tilt?: number; pinch?: boolean; spread?: number; twoHand?: boolean }
> = {
  A: { ext: [1, 0.05, 0.05, 0.05, 0.05], spread: 0.9 },
  B: { ext: [0.15, 1, 1, 1, 1], spread: 0.6 },
  C: { ext: [0.65, 0.55, 0.55, 0.55, 0.55], tilt: 0.35 },
  D: { ext: [0.5, 1, 0.15, 0.15, 0.15], pinch: false },
  E: { ext: [0.2, 0.25, 0.25, 0.25, 0.25] },
  F: { ext: [0.65, 0.6, 1, 1, 1], pinch: true },
  G: { ext: [0.8, 0.95, 0.1, 0.1, 0.1], tilt: -1.1 },
  H: { ext: [0.4, 0.95, 0.95, 0.1, 0.1], tilt: -1.1 },
  I: { ext: [0.2, 0.1, 0.1, 0.1, 1] },
  J: { ext: [0.2, 0.1, 0.1, 0.1, 1], tilt: 0.4 },
  K: { ext: [0.7, 1, 0.95, 0.1, 0.1], spread: 1.3 },
  L: { ext: [1, 1, 0.05, 0.05, 0.05], spread: 1.3 },
  M: { ext: [0.2, 0.35, 0.35, 0.35, 0.05], tilt: 0.2 },
  N: { ext: [0.2, 0.35, 0.35, 0.05, 0.05], tilt: 0.2 },
  O: { ext: [0.6, 0.55, 0.55, 0.55, 0.55], pinch: true },
  P: { ext: [0.7, 0.95, 0.85, 0.1, 0.1], tilt: 0.9 },
  Q: { ext: [0.75, 0.9, 0.1, 0.1, 0.1], tilt: 1.2 },
  R: { ext: [0.2, 0.95, 0.92, 0.08, 0.08], spread: 0.25 },
  S: { ext: [0.1, 0.05, 0.05, 0.05, 0.05] },
  T: { ext: [0.55, 0.2, 0.05, 0.05, 0.05] },
  U: { ext: [0.2, 1, 1, 0.05, 0.05], spread: 0.45 },
  V: { ext: [0.2, 1, 1, 0.05, 0.05], spread: 1.5 },
  W: { ext: [0.2, 1, 1, 1, 0.05], spread: 1.35 },
  X: { ext: [0.2, 0.48, 0.05, 0.05, 0.05] },
  Y: { ext: [1, 0.08, 0.08, 0.08, 1], spread: 1.4 },
  Z: { ext: [0.25, 1, 0.08, 0.08, 0.08], tilt: -0.35 },
  '0': { ext: [0.6, 0.55, 0.55, 0.55, 0.55], pinch: true },
  '1': { ext: [0.15, 1, 0.05, 0.05, 0.05] },
  '2': { ext: [0.15, 1, 1, 0.05, 0.05], spread: 1.3 },
  '3': { ext: [0.95, 1, 1, 0.05, 0.05], spread: 1.3 },
  '4': { ext: [0.1, 1, 1, 1, 1], spread: 1.2 },
  '5': { ext: [1, 1, 1, 1, 1], spread: 1.3 },
  '6': { ext: [0.6, 1, 1, 1, 0.55], pinch: false },
  '7': { ext: [0.6, 1, 1, 0.55, 1] },
  '8': { ext: [0.6, 1, 0.55, 1, 1] },
  '9': { ext: [0.6, 0.55, 1, 1, 1], pinch: true },
};

export function createProceduralFingerspellAsset(char: string): SignKeyframeAsset {
  const key = char.toUpperCase();
  const spec = FINGERSPELL_SPECS[key] ?? { ext: [0.7, 0.7, 0.7, 0.7, 0.7] as [number, number, number, number, number] };

  const restWrist: [number, number] = [0.64, 0.62];
  const activeWrist: [number, number] = [0.62, 0.46];

  const restHand = buildProceduralHand([0.5, 0.4, 0.4, 0.4, 0.4], restWrist);
  const holdHand = buildProceduralHand(spec.ext, activeWrist, {
    tilt: spec.tilt,
    pinchIndexThumb: spec.pinch,
    spread: spec.spread,
  });

  const frames: LandmarkFrame[] = [
    { t: 0, hands: [restHand], pose: buildNeutralPose(restWrist) },
    { t: 180, hands: [holdHand], pose: buildNeutralPose(activeWrist) },
    { t: 520, hands: [holdHand], pose: buildNeutralPose(activeWrist) },
    { t: 680, hands: [restHand], pose: buildNeutralPose(restWrist) },
  ];

  return {
    gloss: key,
    fps: 24,
    demoData: true,
    frames,
  };
}

export function interpolatePointList(a: number[][] | undefined, b: number[][] | undefined, t: number): number[][] {
  if (!a && !b) return [];
  if (!a) return b ?? [];
  if (!b) return a;
  const len = Math.min(a.length, b.length);
  const out: number[][] = [];
  for (let i = 0; i < len; i++) {
    const pa = a[i]!;
    const pb = b[i]!;
    out.push([
      (pa[0] ?? 0) + ((pb[0] ?? 0) - (pa[0] ?? 0)) * t,
      (pa[1] ?? 0) + ((pb[1] ?? 0) - (pa[1] ?? 0)) * t,
      (pa[2] ?? 0) + ((pb[2] ?? 0) - (pa[2] ?? 0)) * t,
    ]);
  }
  return out;
}

export function sampleAssetAtTime(asset: SignKeyframeAsset, elapsedMs: number): LandmarkFrame {
  const frames = asset.frames;
  if (frames.length === 0) {
    return { t: 0, hands: [], pose: buildNeutralPose() };
  }
  if (elapsedMs <= frames[0]!.t) return frames[0]!;
  const last = frames[frames.length - 1]!;
  if (elapsedMs >= last.t) return last;

  for (let i = 0; i < frames.length - 1; i++) {
    const f0 = frames[i]!;
    const f1 = frames[i + 1]!;
    if (elapsedMs >= f0.t && elapsedMs <= f1.t) {
      const span = Math.max(1, f1.t - f0.t);
      const alpha = (elapsedMs - f0.t) / span;
      const handsCount = Math.max(f0.hands.length, f1.hands.length);
      const hands: number[][][] = [];
      for (let h = 0; h < handsCount; h++) {
        const h0 = f0.hands[h] ?? f1.hands[h];
        const h1 = f1.hands[h] ?? f0.hands[h];
        if (h0 && h1) {
          hands.push(interpolatePointList(h0, h1, alpha));
        }
      }
      return {
        t: elapsedMs,
        hands,
        pose: interpolatePointList(f0.pose, f1.pose, alpha),
        face: f0.face && f1.face ? interpolatePointList(f0.face, f1.face, alpha) : f0.face,
      };
    }
  }
  return last;
}
