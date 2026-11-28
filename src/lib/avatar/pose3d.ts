import type { SignKeyframeAsset } from '@/types';

export interface HandPose3D {
  active: boolean;
  /** Body-relative position: x (-left/+right), y (0=waist, 0.55=chest, 0.92=chin, 1.08=forehead), z (+forward toward viewer) */
  pos: [number, number, number];
  /** Wrist Euler rotation in radians [pitch, yaw, roll] */
  rot: [number, number, number];
  /** Finger extension [thumb, index, middle, ring, pinky] in [0..1] (1 = straight, 0 = curled fist) */
  fingers: [number, number, number, number, number];
  spread?: number;
  pinch?: boolean;
}

export interface BodyPose3DKeyframe {
  t: number; // ms
  right: HandPose3D;
  left: HandPose3D;
  headRot?: [number, number, number]; // [nod, turn, tilt]
  browRaise?: number; // -1 furrowed .. 0 neutral .. +1 raised (questions)
}

export interface Sign3DAnimation {
  gloss: string;
  keyframes: BodyPose3DKeyframe[];
  isDemoData: boolean;
}

export const REST_RIGHT: HandPose3D = {
  active: false,
  pos: [0.21, 0.27, 0.16],
  rot: [0.22, -0.08, -0.18],
  fingers: [0.55, 0.4, 0.4, 0.4, 0.4],
};

export const REST_LEFT: HandPose3D = {
  active: false,
  pos: [-0.21, 0.27, 0.16],
  rot: [0.22, 0.08, 0.18],
  fingers: [0.55, 0.4, 0.4, 0.4, 0.4],
};

function rHand(
  pos: [number, number, number],
  rot: [number, number, number],
  fingers: [number, number, number, number, number],
  opts?: { spread?: number; pinch?: boolean }
): HandPose3D {
  return { active: true, pos, rot, fingers, spread: opts?.spread, pinch: opts?.pinch };
}

function lHand(
  pos: [number, number, number],
  rot: [number, number, number],
  fingers: [number, number, number, number, number],
  opts?: { spread?: number; pinch?: boolean }
): HandPose3D {
  return { active: true, pos, rot, fingers, spread: opts?.spread, pinch: opts?.pinch };
}

/**
 * Expressive 3D ISL sign library with real spatial anchors (chin, forehead, chest, wrist pulse),
 * palm orientations, finger extensions, and non-manual facial/head markers.
 */
const SIGN_3D_LIBRARY: Record<string, BodyPose3DKeyframe[]> = {
  HELLO: [
    { t: 0, right: rHand([0.24, 0.88, 0.18], [0, 0.2, -0.35], [1, 1, 1, 1, 1], { spread: 1.2 }), left: REST_LEFT },
    { t: 280, right: rHand([0.34, 0.94, 0.2], [0, -0.15, -0.55], [1, 1, 1, 1, 1], { spread: 1.2 }), left: REST_LEFT },
    { t: 540, right: rHand([0.24, 0.88, 0.18], [0, 0.2, -0.35], [1, 1, 1, 1, 1], { spread: 1.2 }), left: REST_LEFT },
    { t: 800, right: rHand([0.34, 0.94, 0.2], [0, -0.15, -0.55], [1, 1, 1, 1, 1], { spread: 1.2 }), left: REST_LEFT },
  ],
  GOODBYE: [
    { t: 0, right: rHand([0.28, 0.72, 0.24], [0.1, 0, -0.2], [1, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 300, right: rHand([0.28, 0.72, 0.24], [0.6, 0, -0.2], [0.4, 0.2, 0.2, 0.2, 0.2]), left: REST_LEFT },
    { t: 600, right: rHand([0.28, 0.72, 0.24], [0.1, 0, -0.2], [1, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  'THANK-YOU': [
    { t: 0, right: rHand([0.04, 0.86, 0.2], [-0.4, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT, headRot: [0.08, 0, 0] },
    { t: 450, right: rHand([0.1, 0.68, 0.42], [-0.95, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT, headRot: [0.14, 0, 0] },
    { t: 780, right: rHand([0.12, 0.64, 0.44], [-1.0, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT, headRot: [0.05, 0, 0] },
  ],
  THANK: [
    { t: 0, right: rHand([0.04, 0.86, 0.2], [-0.4, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 500, right: rHand([0.1, 0.68, 0.42], [-0.95, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  PLEASE: [
    { t: 0, right: rHand([0.03, 0.56, 0.19], [0.2, 1.5, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 280, right: rHand([0.09, 0.52, 0.2], [0.2, 1.5, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 560, right: rHand([-0.03, 0.56, 0.2], [0.2, 1.5, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 820, right: rHand([0.03, 0.56, 0.19], [0.2, 1.5, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  SORRY: [
    { t: 0, right: rHand([0.04, 0.56, 0.19], [0, 1.5, 0], [0.1, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.12, 0, 0.1] },
    { t: 350, right: rHand([0.09, 0.5, 0.2], [0, 1.5, 0], [0.1, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.14, 0, 0.12] },
    { t: 700, right: rHand([0.02, 0.56, 0.19], [0, 1.5, 0], [0.1, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.1, 0, 0.08] },
  ],
  YES: [
    { t: 0, right: rHand([0.2, 0.65, 0.28], [0, 0, 0], [0.15, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [-0.08, 0, 0] },
    { t: 250, right: rHand([0.2, 0.56, 0.3], [0.55, 0, 0], [0.15, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.18, 0, 0] },
    { t: 500, right: rHand([0.2, 0.65, 0.28], [0, 0, 0], [0.15, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [-0.06, 0, 0] },
    { t: 740, right: rHand([0.2, 0.56, 0.3], [0.55, 0, 0], [0.15, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.16, 0, 0] },
  ],
  NO: [
    { t: 0, right: rHand([0.2, 0.66, 0.3], [0.2, -0.3, 0], [0.7, 0.9, 0.9, 0.1, 0.1]), left: REST_LEFT, headRot: [0, -0.22, 0] },
    { t: 260, right: rHand([0.2, 0.66, 0.3], [0.2, -0.3, 0], [0.5, 0.55, 0.55, 0.1, 0.1], { pinch: true }), left: REST_LEFT, headRot: [0, 0.22, 0] },
    { t: 520, right: rHand([0.2, 0.66, 0.3], [0.2, -0.3, 0], [0.5, 0.55, 0.55, 0.1, 0.1], { pinch: true }), left: REST_LEFT, headRot: [0, -0.18, 0] },
  ],
  NOT: [
    { t: 0, right: rHand([0.08, 0.62, 0.3], [0.1, 0.3, 0], [1, 1, 1, 1, 1]), left: REST_LEFT, headRot: [0, -0.2, 0] },
    { t: 450, right: rHand([0.34, 0.62, 0.32], [0.1, -0.4, -0.4], [1, 1, 1, 1, 1]), left: REST_LEFT, headRot: [0, 0.22, 0] },
  ],
  I: [
    { t: 0, right: rHand([0.14, 0.58, 0.28], [0.4, 1.9, 0], [0.1, 1, 0.05, 0.05, 0.05]), left: REST_LEFT },
    { t: 450, right: rHand([0.02, 0.58, 0.19], [0.4, 2.2, 0], [0.1, 1, 0.05, 0.05, 0.05]), left: REST_LEFT },
  ],
  MY: [
    { t: 0, right: rHand([0.14, 0.58, 0.28], [0.2, 1.8, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 450, right: rHand([0.02, 0.56, 0.19], [0.2, 2.1, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  YOU: [
    { t: 0, right: rHand([0.14, 0.6, 0.24], [1.1, 0, 0], [0.1, 1, 0.05, 0.05, 0.05]), left: REST_LEFT },
    { t: 450, right: rHand([0.12, 0.62, 0.45], [1.25, 0, 0], [0.1, 1, 0.05, 0.05, 0.05]), left: REST_LEFT },
  ],
  YOUR: [
    { t: 0, right: rHand([0.14, 0.6, 0.26], [0.1, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
    { t: 450, right: rHand([0.12, 0.62, 0.44], [0.15, 0, 0], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  PAIN: [
    { t: 0, right: rHand([0.12, 0.6, 0.3], [0.4, -1.2, 0], [0.15, 1, 0.05, 0.05, 0.05]), left: lHand([-0.12, 0.6, 0.3], [0.4, 1.2, 0], [0.15, 1, 0.05, 0.05, 0.05]), browRaise: -0.7 },
    { t: 260, right: rHand([0.05, 0.6, 0.3], [0.4, -1.2, 0.2], [0.15, 1, 0.05, 0.05, 0.05]), left: lHand([-0.05, 0.6, 0.3], [0.4, 1.2, -0.2], [0.15, 1, 0.05, 0.05, 0.05]), browRaise: -0.8 },
    { t: 520, right: rHand([0.13, 0.6, 0.3], [0.4, -1.2, 0], [0.15, 1, 0.05, 0.05, 0.05]), left: lHand([-0.13, 0.6, 0.3], [0.4, 1.2, 0], [0.15, 1, 0.05, 0.05, 0.05]), browRaise: -0.8 },
    { t: 780, right: rHand([0.05, 0.6, 0.3], [0.4, -1.2, 0.2], [0.15, 1, 0.05, 0.05, 0.05]), left: lHand([-0.05, 0.6, 0.3], [0.4, 1.2, -0.2], [0.15, 1, 0.05, 0.05, 0.05]), browRaise: -0.7 },
  ],
  WHERE: [
    { t: 0, right: rHand([0.18, 0.72, 0.32], [0.1, 0, 0.2], [0.15, 1, 0.05, 0.05, 0.05]), left: REST_LEFT, browRaise: 0.8, headRot: [0.06, 0, 0.06] },
    { t: 260, right: rHand([0.32, 0.72, 0.32], [0.1, 0, -0.35], [0.15, 1, 0.05, 0.05, 0.05]), left: REST_LEFT, browRaise: 0.9, headRot: [0.06, 0, -0.06] },
    { t: 520, right: rHand([0.14, 0.72, 0.32], [0.1, 0, 0.28], [0.15, 1, 0.05, 0.05, 0.05]), left: REST_LEFT, browRaise: 0.9, headRot: [0.06, 0, 0.06] },
    { t: 780, right: rHand([0.28, 0.72, 0.32], [0.1, 0, -0.25], [0.15, 1, 0.05, 0.05, 0.05]), left: REST_LEFT, browRaise: 0.8 },
  ],
  WHAT: [
    { t: 0, right: rHand([0.18, 0.56, 0.34], [-1.1, 0, 0.2], [1, 1, 1, 1, 1], { spread: 1.3 }), left: lHand([-0.18, 0.56, 0.34], [-1.1, 0, -0.2], [1, 1, 1, 1, 1], { spread: 1.3 }), browRaise: 0.85 },
    { t: 350, right: rHand([0.28, 0.56, 0.34], [-1.1, 0, -0.25], [1, 1, 1, 1, 1], { spread: 1.3 }), left: lHand([-0.28, 0.56, 0.34], [-1.1, 0, 0.25], [1, 1, 1, 1, 1], { spread: 1.3 }), browRaise: 0.9 },
    { t: 680, right: rHand([0.2, 0.56, 0.34], [-1.1, 0, 0.15], [1, 1, 1, 1, 1], { spread: 1.3 }), left: lHand([-0.2, 0.56, 0.34], [-1.1, 0, -0.15], [1, 1, 1, 1, 1], { spread: 1.3 }), browRaise: 0.85 },
  ],
  DOCTOR: [
    // Tap right fingers onto left wrist pulse
    { t: 0, right: rHand([0.02, 0.55, 0.32], [0.8, -0.4, 0], [0.2, 0.8, 0.8, 0.1, 0.1]), left: lHand([-0.08, 0.48, 0.3], [-1.2, 0.3, 0], [0.8, 1, 1, 1, 1]) },
    { t: 280, right: rHand([-0.06, 0.5, 0.3], [0.8, -0.4, 0], [0.2, 0.8, 0.8, 0.1, 0.1]), left: lHand([-0.08, 0.48, 0.3], [-1.2, 0.3, 0], [0.8, 1, 1, 1, 1]) },
    { t: 540, right: rHand([-0.01, 0.56, 0.32], [0.8, -0.4, 0], [0.2, 0.8, 0.8, 0.1, 0.1]), left: lHand([-0.08, 0.48, 0.3], [-1.2, 0.3, 0], [0.8, 1, 1, 1, 1]) },
    { t: 780, right: rHand([-0.06, 0.5, 0.3], [0.8, -0.4, 0], [0.2, 0.8, 0.8, 0.1, 0.1]), left: lHand([-0.08, 0.48, 0.3], [-1.2, 0.3, 0], [0.8, 1, 1, 1, 1]) },
  ],
  WATER: [
    // W-handshape brought to chin/lips
    { t: 0, right: rHand([0.14, 0.72, 0.28], [0, -0.2, 0], [0.15, 1, 1, 1, 0.1], { spread: 1.3 }), left: REST_LEFT },
    { t: 380, right: rHand([0.05, 0.82, 0.22], [0, -0.2, 0], [0.15, 1, 1, 1, 0.1], { spread: 1.3 }), left: REST_LEFT },
    { t: 700, right: rHand([0.05, 0.82, 0.22], [0, -0.2, 0], [0.15, 1, 1, 1, 0.1], { spread: 1.3 }), left: REST_LEFT },
  ],
  FOOD: [
    // Pinched fingers brought cleanly to mouth/chin level (never covering eyes)
    { t: 0, right: rHand([0.14, 0.68, 0.26], [0, -0.2, 0], [0.6, 0.6, 0.6, 0.6, 0.6], { pinch: true }), left: REST_LEFT },
    { t: 380, right: rHand([0.04, 0.80, 0.22], [-0.2, -0.2, 0], [0.6, 0.6, 0.6, 0.6, 0.6], { pinch: true }), left: REST_LEFT },
    { t: 700, right: rHand([0.04, 0.80, 0.22], [-0.2, -0.2, 0], [0.6, 0.6, 0.6, 0.6, 0.6], { pinch: true }), left: REST_LEFT },
  ],
  FEVER: [
    // Back of hand placed on forehead
    { t: 0, right: rHand([0.16, 0.82, 0.26], [0, 1.5, 0.3], [0.9, 1, 1, 1, 1]), left: REST_LEFT, browRaise: -0.4 },
    { t: 450, right: rHand([0.02, 1.04, 0.21], [0.1, 2.5, 0.2], [0.9, 1, 1, 1, 1]), left: REST_LEFT, browRaise: -0.5 },
    { t: 760, right: rHand([0.02, 1.04, 0.21], [0.1, 2.5, 0.2], [0.9, 1, 1, 1, 1]), left: REST_LEFT },
  ],
  HELP: [
    // Thumbs-up fist resting on open flat left palm, lifting upward together
    { t: 0, right: rHand([0.02, 0.54, 0.32], [0, -0.3, 0], [1, 0.05, 0.05, 0.05, 0.05]), left: lHand([-0.04, 0.45, 0.32], [-1.3, 0.2, 0], [0.9, 1, 1, 1, 1]) },
    { t: 500, right: rHand([0.02, 0.72, 0.32], [0, -0.3, 0], [1, 0.05, 0.05, 0.05, 0.05]), left: lHand([-0.04, 0.63, 0.32], [-1.3, 0.2, 0], [0.9, 1, 1, 1, 1]) },
  ],
  NEED: [
    { t: 0, right: rHand([0.16, 0.66, 0.32], [0.2, 0, 0], [0.2, 0.65, 0.1, 0.1, 0.1]), left: REST_LEFT },
    { t: 450, right: rHand([0.16, 0.48, 0.34], [0.9, 0, 0], [0.2, 0.65, 0.1, 0.1, 0.1]), left: REST_LEFT },
  ],
  COME: [
    { t: 0, right: rHand([0.2, 0.65, 0.42], [0.4, 0, 0], [0.15, 1, 0.1, 0.1, 0.1]), left: REST_LEFT },
    { t: 480, right: rHand([0.14, 0.62, 0.22], [-0.4, 0, 0], [0.15, 0.65, 0.1, 0.1, 0.1]), left: REST_LEFT },
  ],
  GO: [
    { t: 0, right: rHand([0.16, 0.58, 0.24], [0.6, 0, 0], [0.15, 1, 0.1, 0.1, 0.1]), left: lHand([-0.16, 0.58, 0.24], [0.6, 0, 0], [0.15, 1, 0.1, 0.1, 0.1]) },
    { t: 500, right: rHand([0.22, 0.62, 0.45], [1.2, 0, 0], [0.15, 1, 0.1, 0.1, 0.1]), left: lHand([-0.22, 0.62, 0.45], [1.2, 0, 0], [0.15, 1, 0.1, 0.1, 0.1]) },
  ],
  WAIT: [
    { t: 0, right: rHand([0.18, 0.55, 0.34], [-0.2, 0, 0], [1, 1, 1, 1, 1], { spread: 1.2 }), left: lHand([-0.18, 0.55, 0.34], [-0.2, 0, 0], [1, 1, 1, 1, 1], { spread: 1.2 }) },
    { t: 550, right: rHand([0.18, 0.57, 0.38], [-0.15, 0, 0], [1, 1, 1, 1, 1], { spread: 1.2 }), left: lHand([-0.18, 0.57, 0.38], [-0.15, 0, 0], [1, 1, 1, 1, 1], { spread: 1.2 }) },
  ],
  TOMORROW: [
    { t: 0, right: rHand([0.1, 0.92, 0.2], [0.2, -0.4, 0], [1, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT },
    { t: 500, right: rHand([0.16, 0.9, 0.4], [0.9, -0.2, 0], [1, 0.05, 0.05, 0.05, 0.05]), left: REST_LEFT },
  ],
  TODAY: [
    { t: 0, right: rHand([0.18, 0.58, 0.3], [-0.8, 0, 0], [1, 0.1, 0.1, 0.1, 1]), left: lHand([-0.18, 0.58, 0.3], [-0.8, 0, 0], [1, 0.1, 0.1, 0.1, 1]) },
    { t: 450, right: rHand([0.18, 0.46, 0.32], [-0.9, 0, 0], [1, 0.1, 0.1, 0.1, 1]), left: lHand([-0.18, 0.46, 0.32], [-0.9, 0, 0], [1, 0.1, 0.1, 0.1, 1]) },
  ],
  UNDERSTAND: [
    { t: 0, right: rHand([0.12, 1.0, 0.22], [0, 0, 0], [0.15, 0.1, 0.05, 0.05, 0.05]), left: REST_LEFT },
    { t: 420, right: rHand([0.12, 1.04, 0.24], [0, 0, 0], [0.15, 1, 0.05, 0.05, 0.05]), left: REST_LEFT, headRot: [0.08, 0, 0] },
  ],
  EMERGENCY: [
    { t: 0, right: rHand([0.2, 0.78, 0.32], [0, 0, 0.25], [0.2, 1, 1, 1, 1], { spread: 1.3 }), left: REST_LEFT, browRaise: 0.9 },
    { t: 250, right: rHand([0.3, 0.78, 0.32], [0, 0, -0.35], [0.2, 1, 1, 1, 1], { spread: 1.3 }), left: REST_LEFT, browRaise: 0.9 },
    { t: 500, right: rHand([0.16, 0.78, 0.32], [0, 0, 0.25], [0.2, 1, 1, 1, 1], { spread: 1.3 }), left: REST_LEFT, browRaise: 0.9 },
  ],
};

const FINGERSPELL_3D: Record<string, { ext: [number, number, number, number, number]; rot?: [number, number, number]; pinch?: boolean; spread?: number }> = {
  A: { ext: [1, 0.05, 0.05, 0.05, 0.05] },
  B: { ext: [0.15, 1, 1, 1, 1], spread: 0.65 },
  C: { ext: [0.6, 0.55, 0.55, 0.55, 0.55], rot: [0.2, -0.5, 0.2] },
  D: { ext: [0.5, 1, 0.15, 0.15, 0.15] },
  E: { ext: [0.2, 0.25, 0.25, 0.25, 0.25] },
  F: { ext: [0.65, 0.6, 1, 1, 1], pinch: true },
  G: { ext: [0.8, 0.95, 0.1, 0.1, 0.1], rot: [0, 0, 1.3] },
  H: { ext: [0.4, 0.95, 0.95, 0.1, 0.1], rot: [0, 0, 1.3] },
  I: { ext: [0.2, 0.1, 0.1, 0.1, 1] },
  J: { ext: [0.2, 0.1, 0.1, 0.1, 1], rot: [0.2, 0, -0.4] },
  K: { ext: [0.7, 1, 0.95, 0.1, 0.1], spread: 1.3 },
  L: { ext: [1, 1, 0.05, 0.05, 0.05], spread: 1.3 },
  M: { ext: [0.2, 0.35, 0.35, 0.35, 0.05], rot: [0.5, 0, 0] },
  N: { ext: [0.2, 0.35, 0.35, 0.05, 0.05], rot: [0.5, 0, 0] },
  O: { ext: [0.6, 0.55, 0.55, 0.55, 0.55], pinch: true },
  P: { ext: [0.7, 0.95, 0.85, 0.1, 0.1], rot: [1.4, 0, 0] },
  Q: { ext: [0.75, 0.9, 0.1, 0.1, 0.1], rot: [1.6, 0, 0] },
  R: { ext: [0.2, 0.95, 0.92, 0.08, 0.08], spread: 0.25 },
  S: { ext: [0.1, 0.05, 0.05, 0.05, 0.05] },
  T: { ext: [0.55, 0.2, 0.05, 0.05, 0.05] },
  U: { ext: [0.2, 1, 1, 0.05, 0.05], spread: 0.45 },
  V: { ext: [0.2, 1, 1, 0.05, 0.05], spread: 1.45 },
  W: { ext: [0.2, 1, 1, 1, 0.05], spread: 1.35 },
  X: { ext: [0.2, 0.48, 0.05, 0.05, 0.05] },
  Y: { ext: [1, 0.08, 0.08, 0.08, 1], spread: 1.4 },
  Z: { ext: [0.25, 1, 0.08, 0.08, 0.08], rot: [0.2, 0, 0.35] },
  '0': { ext: [0.6, 0.55, 0.55, 0.55, 0.55], pinch: true },
  '1': { ext: [0.15, 1, 0.05, 0.05, 0.05] },
  '2': { ext: [0.15, 1, 1, 0.05, 0.05], spread: 1.3 },
  '3': { ext: [0.95, 1, 1, 0.05, 0.05], spread: 1.3 },
  '4': { ext: [0.1, 1, 1, 1, 1], spread: 1.2 },
  '5': { ext: [1, 1, 1, 1, 1], spread: 1.3 },
  '6': { ext: [0.6, 1, 1, 1, 0.55] },
  '7': { ext: [0.6, 1, 1, 0.55, 1] },
  '8': { ext: [0.6, 1, 0.55, 1, 1] },
  '9': { ext: [0.6, 0.55, 1, 1, 1], pinch: true },
};

/**
 * Converts either a rich 3D sign definition, a 2D JSON keyframe asset, or a procedural
 * fingerspelling letter into a smooth 3D pose animation.
 */
export function buildSign3DAnimation(
  signKey: string,
  loadedAsset?: SignKeyframeAsset,
  hasQuestionMark?: boolean
): Sign3DAnimation {
  const key = signKey.replace(/\?$/, '').toUpperCase();
  const lib = SIGN_3D_LIBRARY[key];
  if (lib) {
    return {
      gloss: key,
      keyframes: lib.map((kf) => ({
        ...kf,
        browRaise: hasQuestionMark ? Math.max(kf.browRaise ?? 0, 0.75) : kf.browRaise,
      })),
      isDemoData: true,
    };
  }

  // Fingerspelling A-Z / 0-9
  const fs = FINGERSPELL_3D[key];
  if (fs) {
    const rot: [number, number, number] = fs.rot ?? [0.1, 0, 0];
    return {
      gloss: key,
      isDemoData: true,
      keyframes: [
        {
          t: 0,
          right: rHand([0.22, 0.66, 0.34], rot, fs.ext, { spread: fs.spread, pinch: fs.pinch }),
          left: REST_LEFT,
        },
        {
          t: 500,
          right: rHand([0.22, 0.68, 0.35], rot, fs.ext, { spread: fs.spread, pinch: fs.pinch }),
          left: REST_LEFT,
        },
      ],
    };
  }

  // Convert any loaded 2D JSON keyframe asset (/public/signs/isl/*.json) into 3D body-relative coordinates
  if (loadedAsset && loadedAsset.frames.length > 0) {
    const keyframes: BodyPose3DKeyframe[] = loadedAsset.frames.map((frame) => {
      const h0 = frame.hands[0];
      const h1 = frame.hands[1];
      const rw = h0?.[0] ?? [0.62, 0.5, 0];
      const lw = h1?.[0] ?? [0.34, 0.72, 0];

      // Map normalized image coords [0..1] into body-relative 3D signing space (keep clear of eyes)
      const mapPos = (pt: number[]): [number, number, number] => [
        ((pt[0] ?? 0.5) - 0.5) * 0.85,
        Math.min(0.84, 1.15 - (pt[1] ?? 0.5) * 1.15),
        0.28 - (pt[2] ?? 0) * 0.5,
      ];

      // Estimate finger extensions from tip-to-wrist distances
      const estFingers = (hand?: number[][]): [number, number, number, number, number] => {
        if (!hand || hand.length < 21) return [0.7, 0.8, 0.8, 0.8, 0.8];
        const w = hand[0]!;
        const tips = [4, 8, 12, 16, 20];
        const vals = tips.map((ti) => {
          const tip = hand[ti]!;
          const dist = Math.hypot((tip[0] ?? 0) - (w[0] ?? 0), (tip[1] ?? 0) - (w[1] ?? 0));
          return Math.min(1, Math.max(0.08, (dist - 0.04) / 0.14));
        });
        return [vals[0]!, vals[1]!, vals[2]!, vals[3]!, vals[4]!];
      };

      return {
        t: frame.t,
        right: rHand(mapPos(rw), [0.15, 0, 0], estFingers(h0)),
        left: h1 ? lHand(mapPos(lw), [0.15, 0, 0], estFingers(h1)) : REST_LEFT,
        browRaise: hasQuestionMark ? 0.75 : 0,
      };
    });

    return { gloss: key, keyframes, isDemoData: loadedAsset.demoData };
  }

  return {
    gloss: key,
    isDemoData: true,
    keyframes: [{ t: 0, right: REST_RIGHT, left: REST_LEFT }],
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerpHand(a: HandPose3D, b: HandPose3D, t: number): HandPose3D {
  return {
    active: a.active || b.active,
    pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)],
    rot: [lerp(a.rot[0], b.rot[0], t), lerp(a.rot[1], b.rot[1], t), lerp(a.rot[2], b.rot[2], t)],
    fingers: [
      lerp(a.fingers[0], b.fingers[0], t),
      lerp(a.fingers[1], b.fingers[1], t),
      lerp(a.fingers[2], b.fingers[2], t),
      lerp(a.fingers[3], b.fingers[3], t),
      lerp(a.fingers[4], b.fingers[4], t),
    ],
    spread: lerp(a.spread ?? 1, b.spread ?? 1, t),
    pinch: t > 0.5 ? b.pinch : a.pinch,
  };
}

export function sample3DAnimationAtTime(
  anim: Sign3DAnimation,
  elapsedMs: number
): BodyPose3DKeyframe {
  const kfs = anim.keyframes;
  if (kfs.length === 0) {
    return { t: 0, right: REST_RIGHT, left: REST_LEFT };
  }
  if (elapsedMs <= kfs[0]!.t) return kfs[0]!;
  const last = kfs[kfs.length - 1]!;
  if (elapsedMs >= last.t) return last;

  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i]!;
    const k1 = kfs[i + 1]!;
    if (elapsedMs >= k0.t && elapsedMs <= k1.t) {
      const span = Math.max(1, k1.t - k0.t);
      const u = smoothstep((elapsedMs - k0.t) / span);
      const h0 = k0.headRot ?? [0, 0, 0];
      const h1 = k1.headRot ?? [0, 0, 0];
      return {
        t: elapsedMs,
        right: lerpHand(k0.right, k1.right, u),
        left: lerpHand(k0.left, k1.left, u),
        headRot: [lerp(h0[0], h1[0], u), lerp(h0[1], h1[1], u), lerp(h0[2], h1[2], u)],
        browRaise: lerp(k0.browRaise ?? 0, k1.browRaise ?? 0, u),
      };
    }
  }
  return last;
}
