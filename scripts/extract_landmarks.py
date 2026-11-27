"""
Extract 2D/3D hand, upper-body pose, and optional face landmark keyframes from an ISL dictionary video
into Mudra's avatar JSON schema:
  /public/signs/isl/<GLOSS>.json -> { "gloss": "...", "fps": 24, "demoData": false, "frames": [...] }

Usage:
  pip install mediapipe opencv-python
  python scripts/extract_landmarks.py --video path/to/PAIN.mp4 --gloss PAIN --out public/signs/isl/PAIN.json

Note: Check dataset licences (e.g., AI4Bharat INCLUDE, WLASL, ISLRTC) before redistributing extracted assets.
"""

import argparse
import json
from pathlib import Path

try:
    import cv2
    import mediapipe as mp
except ImportError as exc:
    raise SystemExit(
        "Missing dependencies. Install with: pip install mediapipe opencv-python"
    ) from exc


POSE_UPPER_INDICES = [0, 2, 5, 11, 12, 13, 14, 15, 16, 23, 24]


def extract_video_landmarks(video_path: Path, gloss: str, target_fps: int = 24, include_face: bool = False) -> dict:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    src_fps = cap.get(cv2.CAP_PROP_FPS) or float(target_fps)
    step = max(1, round(src_fps / target_fps))

    mp_holistic = mp.solutions.holistic
    frames = []

    with mp_holistic.Holistic(
        static_image_mode=False,
        model_complexity=1,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    ) as holistic:
        frame_idx = 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if frame_idx % step != 0:
                frame_idx += 1
                continue

            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            res = holistic.process(rgb)

            hands = []
            for hand_lms in (res.right_hand_landmarks, res.left_hand_landmarks):
                if hand_lms:
                    hands.append([[round(p.x, 4), round(p.y, 4), round(p.z, 4)] for p in hand_lms.landmark])

            pose = []
            if res.pose_landmarks:
                lms = res.pose_landmarks.landmark
                for idx in POSE_UPPER_INDICES:
                    p = lms[idx]
                    pose.append([round(p.x, 4), round(p.y, 4), round(p.z, 4)])

            entry = {
                "t": int(len(frames) * (1000 / target_fps)),
                "hands": hands,
                "pose": pose,
            }
            if include_face and res.face_landmarks:
                # Sample compact brow/mouth expression anchors
                face_indices = [10, 33, 61, 152, 263, 291]
                entry["face"] = [
                    [
                        round(res.face_landmarks.landmark[i].x, 4),
                        round(res.face_landmarks.landmark[i].y, 4),
                        round(res.face_landmarks.landmark[i].z, 4),
                    ]
                    for i in face_indices
                ]

            frames.append(entry)
            frame_idx += 1

    cap.release()
    return {
        "gloss": gloss.upper(),
        "fps": target_fps,
        "demoData": False,
        "frames": frames,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract ISL landmark keyframes from video")
    parser.add_argument("--video", required=True, type=Path, help="Input video file")
    parser.add_argument("--gloss", required=True, type=str, help="Uppercase ISL gloss label")
    parser.add_argument("--out", required=True, type=Path, help="Output JSON file path")
    parser.add_argument("--fps", type=int, default=24, help="Target FPS")
    parser.add_argument("--face", action="store_true", help="Include facial expression anchors")
    args = parser.parse_args()

    payload = extract_video_landmarks(args.video, args.gloss, args.fps, args.face)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(payload['frames'])} frames for {payload['gloss']} -> {args.out}")


if __name__ == "__main__":
    main()
