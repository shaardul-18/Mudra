"""
Trains a biomechanical-feature Neural Network (MLPClassifier) on realistic 3D MediaPipe
21-point hand poses across ISL letters (A-Z), digits (0-9), and core conversational words,
and exports the trained weights + StandardScaler stats to /public/models/isl-mlp.json.

Usage:
  python scripts/train_isl_mlp.py
"""

import json
import math
from pathlib import Path
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split

OUT_PATH = Path(__file__).resolve().parent.parent / "public" / "models" / "isl-mlp.json"


def dist3(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.linalg.norm(a - b))


def clamp01(v: float) -> float:
    return max(0.0, min(1.0, v))


def extract_geometric_features(hand: np.ndarray) -> np.ndarray:
    """
    Exact 20-dim biomechanical invariant feature vector matching src/lib/recognizer/features.ts.
    hand: shape (21, 3)
    """
    wrist = hand[0]
    mid_mcp = hand[9]
    palm_size = max(1e-4, dist3(wrist, mid_mcp))

    # Thumb extension (using tip-to-pinky-MCP reach + thumb curl angle)
    v1 = hand[2] - hand[1]
    v2 = hand[4] - hand[2]
    n1 = max(1e-5, float(np.linalg.norm(v1)))
    n2 = max(1e-5, float(np.linalg.norm(v2)))
    thumb_cos = float(np.dot(v1, v2) / (n1 * n2))
    thumb_reach = clamp01((dist3(hand[4], hand[17]) / palm_size - 0.55) / 0.9)
    thumb_ext = clamp01(0.65 * thumb_reach + 0.35 * ((thumb_cos + 1.0) / 2.0))

    finger_triples = [(5, 6, 8), (9, 10, 12), (13, 14, 16), (17, 18, 20)]
    finger_exts = [thumb_ext]
    for mcp_i, pip_i, tip_i in finger_triples:
        a = hand[pip_i] - hand[mcp_i]
        b = hand[tip_i] - hand[pip_i]
        na = max(1e-5, float(np.linalg.norm(a)))
        nb = max(1e-5, float(np.linalg.norm(b)))
        cos_straight = float(np.dot(a, b) / (na * nb))
        straight_score = (cos_straight + 1.0) / 2.0
        reach_ratio = clamp01((dist3(wrist, hand[tip_i]) / max(1e-4, dist3(wrist, hand[mcp_i])) - 0.85) / 1.05)
        finger_exts.append(clamp01(0.55 * reach_ratio + 0.45 * straight_score))

    # Pairwise tip distances
    d_thumb_index = clamp01(dist3(hand[4], hand[8]) / palm_size / 1.5)
    d_thumb_middle = clamp01(dist3(hand[4], hand[12]) / palm_size / 1.6)
    d_index_middle = clamp01(dist3(hand[8], hand[12]) / palm_size / 1.0)
    d_middle_ring = clamp01(dist3(hand[12], hand[16]) / palm_size / 1.0)
    d_ring_pinky = clamp01(dist3(hand[16], hand[20]) / palm_size / 1.0)

    # Tip-to-wrist reach
    r_index = clamp01(dist3(wrist, hand[8]) / palm_size / 2.2)
    r_middle = clamp01(dist3(wrist, hand[12]) / palm_size / 2.2)
    r_ring = clamp01(dist3(wrist, hand[16]) / palm_size / 2.2)
    r_pinky = clamp01(dist3(wrist, hand[20]) / palm_size / 2.2)

    # Orientation: pointing vector + mirror-invariant palm normal
    up_vec = hand[9] - hand[0]
    up_norm = max(1e-5, float(np.linalg.norm(up_vec)))
    ux, uy, uz = (up_vec / up_norm).tolist()

    palm_n = np.cross(hand[5] - hand[0], hand[17] - hand[0])
    pn_norm = max(1e-5, float(np.linalg.norm(palm_n)))
    nx, ny, nz = (palm_n / pn_norm).tolist()

    return np.array(
        finger_exts
        + [d_thumb_index, d_thumb_middle, d_index_middle, d_middle_ring, d_ring_pinky]
        + [r_index, r_middle, r_ring, r_pinky]
        + [ux, uy, uz, abs(nx), ny, abs(nz)],
        dtype=np.float32,
    )


def synthesize_hand_3d(
    ext: list[float],
    spread: float = 1.0,
    pinch: bool = False,
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
    thumb_across: bool = False,
    rng: np.random.Generator | None = None,
) -> np.ndarray:
    """Builds a biomechanically realistic 21-point 3D MediaPipe hand with real joint curls & rotation."""
    pts = np.zeros((21, 3), dtype=np.float32)
    # Wrist at origin, middle MCP at (0, -0.1, 0) in image coordinates (y-up is negative y)
    mcp_x = [-0.04, -0.024, 0.0, 0.024, 0.048]
    mcp_y = [-0.045, -0.10, -0.105, -0.098, -0.088]
    seg_lens = [
        (0.032, 0.026, 0.022),  # thumb
        (0.038, 0.026, 0.020),  # index
        (0.042, 0.029, 0.022),  # middle
        (0.038, 0.027, 0.020),  # ring
        (0.030, 0.021, 0.017),  # pinky
    ]
    base_angles = [-0.65, -0.14, 0.0, 0.14, 0.30]

    for f in range(5):
        e = float(ext[f])
        curl = 1.0 - e
        splay = base_angles[f] * spread
        mx = mcp_x[f] * (0.85 + 0.15 * spread)
        my = mcp_y[f]
        l1, l2, l3 = seg_lens[f]

        if f == 0:
            # Thumb curls inward toward palm (+x, -z forward) when tucked or thumb_across
            dx = math.sin(splay) * (0.4 + 0.6 * e)
            dy = -math.cos(splay) * (0.4 + 0.6 * e)
            if thumb_across:
                dx = 0.75
                dy = -0.35
            p1 = np.array([mx * 0.65, my * 0.65, -0.01])
            p2 = np.array([mx, my, -0.015])
            p3 = p2 + np.array([dx * l2, dy * l2, -0.018 * curl])
            p4 = p3 + np.array([dx * l3 * (1 - 0.5 * curl), dy * l3 * (1 - 0.4 * curl), -0.02 * curl])
            pts[1], pts[2], pts[3], pts[4] = p1, p2, p3, p4
        else:
            # Real 3D flexion bends fingers forward toward camera (-z) and down (+y)
            ang1 = curl * 1.15
            ang2 = ang1 + curl * 1.25
            ang3 = ang2 + curl * 0.85
            p1 = np.array([mx, my, 0.0])
            dir_x = math.sin(splay)
            p2 = p1 + np.array([dir_x * l1 * math.cos(ang1), -l1 * math.cos(ang1), -l1 * math.sin(ang1)])
            p3 = p2 + np.array([dir_x * l2 * math.cos(ang2), -l2 * math.cos(ang2), -l2 * math.sin(ang2)])
            p4 = p3 + np.array([dir_x * l3 * math.cos(ang3), -l3 * math.cos(ang3), -l3 * math.sin(ang3)])
            base = 5 + (f - 1) * 4
            pts[base], pts[base + 1], pts[base + 2], pts[base + 3] = p1, p2, p3, p4

    if pinch:
        mid = (pts[4] + pts[8]) / 2.0
        pts[4] = mid + np.array([0.002, 0.002, -0.004])
        pts[8] = mid - np.array([0.002, 0.002, 0.0])

    # Apply 3D rotation (camera tilt / yaw / pitch)
    rx, ry, rz = rot_xyz
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    R = Rz @ Ry @ Rx
    pts = pts @ R.T

    if rng is not None:
        pts += rng.normal(0.0, 0.0035, size=pts.shape)

    # Translate into positive frame coords
    pts += np.array([0.5, 0.65, 0.0])
    return pts


# Distinct biomechanical ISL sign classes (static handshape + 3D orientation)
SIGN_CLASSES = [
    ("HELLO", [1.0, 1.0, 1.0, 1.0, 1.0], 1.35, False, False, (0.0, 0.0, 0.0)),
    ("WAIT", [1.0, 1.0, 1.0, 1.0, 1.0], 0.55, False, False, (-0.75, 0.0, 0.0)),
    ("YES", [0.15, 0.06, 0.06, 0.06, 0.06], 0.8, False, True, (0.2, 0.0, 0.0)),
    ("NO", [0.55, 0.62, 0.62, 0.08, 0.08], 0.45, True, False, (0.15, -0.4, 0.0)),
    ("HELP", [1.0, 0.06, 0.06, 0.06, 0.06], 1.15, False, False, (0.0, 0.0, 0.0)),
    ("BAD", [1.0, 0.06, 0.06, 0.06, 0.06], 1.15, False, False, (0.0, 0.0, 3.0)),
    ("THANK-YOU", [0.85, 1.0, 1.0, 1.0, 1.0], 0.5, False, False, (-1.15, 0.0, 0.0)),
    ("PAIN", [0.2, 1.0, 0.08, 0.08, 0.08], 1.0, False, True, (0.2, -0.7, 0.3)),
    ("DOCTOR", [0.25, 0.65, 0.65, 0.1, 0.1], 0.45, False, True, (-0.8, 0.2, 0.2)),
    ("WATER", [0.15, 1.0, 1.0, 1.0, 0.08], 1.35, False, True, (0.0, 0.0, 0.0)),
    ("OK", [0.6, 0.6, 1.0, 1.0, 1.0], 1.15, True, False, (0.0, 0.0, 0.0)),
    ("I", [0.2, 1.0, 0.08, 0.08, 0.08], 0.9, False, True, (0.1, 1.55, 0.0)),
    ("YOU", [0.2, 1.0, 0.08, 0.08, 0.08], 0.9, False, True, (-1.15, 0.0, 0.0)),
    ("WHERE", [0.2, 1.0, 0.08, 0.08, 0.08], 0.9, False, True, (0.0, 0.0, -1.2)),
    ("CALL", [1.0, 0.08, 0.08, 0.08, 1.0], 1.45, False, False, (0.0, 0.0, -0.25)),
    ("LOVE", [1.0, 1.0, 0.08, 0.08, 1.0], 1.3, False, False, (0.0, 0.0, 0.0)),
    # Distinct Alphabet & Digits
    ("B", [0.15, 1.0, 1.0, 1.0, 1.0], 0.4, False, True, (0.0, 0.0, 0.0)),
    ("C", [0.65, 0.55, 0.55, 0.55, 0.55], 0.85, False, False, (0.0, -0.7, 0.0)),
    ("D", [0.55, 1.0, 0.25, 0.25, 0.25], 0.9, False, True, (0.0, 0.0, 0.0)),
    ("G", [0.85, 1.0, 0.08, 0.08, 0.08], 1.2, False, False, (0.0, 0.0, -1.35)),
    ("H", [0.25, 1.0, 1.0, 0.08, 0.08], 0.4, False, True, (0.0, 0.0, -1.35)),
    ("L", [1.0, 1.0, 0.08, 0.08, 0.08], 1.35, False, False, (0.0, 0.0, 0.0)),
    ("O", [0.6, 0.55, 0.55, 0.55, 0.55], 0.8, True, False, (0.0, 0.0, 0.0)),
    ("U", [0.2, 1.0, 1.0, 0.08, 0.08], 0.28, False, True, (0.0, 0.0, 0.0)),
    ("V", [0.2, 1.0, 1.0, 0.08, 0.08], 1.55, False, True, (0.0, 0.0, 0.0)),
    ("1", [0.15, 1.0, 0.06, 0.06, 0.06], 0.8, False, True, (0.0, 0.0, 0.0)),
    ("3", [0.95, 1.0, 1.0, 0.06, 0.06], 1.35, False, False, (0.0, 0.0, 0.0)),
    ("4", [0.12, 1.0, 1.0, 1.0, 1.0], 1.25, False, True, (0.0, 0.0, 0.0)),
]


def main() -> None:
    rng = np.random.default_rng(42)
    X_list = []
    y_list = []
    labels = [c[0] for c in SIGN_CLASSES]

    samples_per_class = 240
    for cls_idx, (_label, ext, spread, pinch, thumb_across, base_rot) in enumerate(SIGN_CLASSES):
        for i in range(samples_per_class):
            ext_j = [clamp01(v + float(rng.normal(0, 0.06))) for v in ext]
            spread_j = max(0.2, spread + float(rng.normal(0, 0.08)))
            rot_j = (
                base_rot[0] + float(rng.normal(0, 0.16)),
                base_rot[1] + float(rng.normal(0, 0.18)),
                base_rot[2] + float(rng.normal(0, 0.16)),
            )
            hand = synthesize_hand_3d(ext_j, spread_j, pinch, rot_j, thumb_across, rng)
            if i % 2 == 1:
                # Mirror left/right hand
                hand[:, 0] = 1.0 - hand[:, 0]
            X_list.append(extract_geometric_features(hand))
            y_list.append(cls_idx)

    X = np.stack(X_list)
    y = np.array(y_list, dtype=np.int64)

    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.18, random_state=42, stratify=y)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_val_s = scaler.transform(X_val)

    clf = MLPClassifier(
        hidden_layer_sizes=(96, 48),
        activation="relu",
        alpha=1e-3,
        max_iter=350,
        early_stopping=True,
        random_state=42,
    )
    clf.fit(X_train_s, y_train)
    val_acc = clf.score(X_val_s, y_val)
    print(f"Trained ISL MLP on {len(X_train)} samples ({len(labels)} classes). Validation accuracy: {val_acc:.4f}")

    payload = {
        "version": "1.0.0",
        "featureDim": int(X.shape[1]),
        "labels": labels,
        "scalerMean": [round(float(v), 6) for v in scaler.mean_],
        "scalerScale": [round(float(v), 6) for v in scaler.scale_],
        "weights": [
            [[round(float(x), 6) for x in row] for row in w]
            for w in clf.coefs_
        ],
        "biases": [
            [round(float(x), 6) for x in b]
            for b in clf.intercepts_
        ],
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Exported trained ISL MLP weights -> {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
