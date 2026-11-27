"""
Offline trainer for Mudra sign language packs.
Reads extracted landmark JSONs (like /public/signs/isl/*.json), normalizes wrist-relative
and scale-invariant 21-point hand vectors, trains a lightweight MLP classifier in PyTorch,
and exports an ONNX model to /public/models/<pack>.onnx for browser inference via onnxruntime-web.

Usage:
  pip install torch onnx numpy
  python scripts/train_pack.py --pack isl --data public/signs/isl --out public/models/isl.onnx
"""

import argparse
import json
from pathlib import Path

import numpy as np


def normalize_hand(landmarks: list[list[float]]) -> np.ndarray:
    pts = np.array(landmarks, dtype=np.float32)
    if pts.shape[0] < 21:
        return np.zeros(63, dtype=np.float32)
    pts = pts[:21, :3]
    wrist = pts[0:1, :]
    rel = pts - wrist
    scale = float(np.linalg.norm(rel[9, :2]))
    if scale < 1e-4:
        scale = float(np.max(np.linalg.norm(rel[:, :2], axis=1)))
    if scale < 1e-4:
        scale = 1.0
    rel = rel / scale
    return rel.flatten()


def load_dataset(data_dir: Path) -> tuple[np.ndarray, np.ndarray, list[str]]:
    features = []
    labels = []
    vocab = []

    for json_file in sorted(data_dir.glob("*.json")):
        payload = json.loads(json_file.read_text(encoding="utf-8"))
        gloss = payload["gloss"]
        if gloss not in vocab:
            vocab.append(gloss)
        cls_idx = vocab.index(gloss)

        for frame in payload.get("frames", []):
            hands = frame.get("hands", [])
            if not hands:
                continue
            vec = normalize_hand(hands[0])
            features.append(vec)
            labels.append(cls_idx)
            # Mirror augmentation (flip X) for left/right hand invariance
            mirrored = vec.copy()
            mirrored[0::3] *= -1.0
            features.append(mirrored)
            labels.append(cls_idx)

    return np.stack(features), np.array(labels, dtype=np.int64), vocab


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Mudra ONNX landmark classifier")
    parser.add_argument("--pack", default="isl", help="Pack ID (isl, asl, bsl, auslan)")
    parser.add_argument("--data", type=Path, default=Path("public/signs/isl"))
    parser.add_argument("--out", type=Path, default=Path("public/models/isl.onnx"))
    parser.add_argument("--epochs", type=int, default=80)
    args = parser.parse_args()

    try:
        import torch
        import torch.nn as nn
    except ImportError as exc:
        raise SystemExit("Install PyTorch & ONNX first: pip install torch onnx numpy") from exc

    X, y, vocab = load_dataset(args.data)
    num_classes = len(vocab)
    print(f"Loaded {len(X)} samples across {num_classes} glosses for pack '{args.pack}'.")

    model = nn.Sequential(
        nn.Linear(63, 128),
        nn.ReLU(),
        nn.Dropout(0.15),
        nn.Linear(128, 64),
        nn.ReLU(),
        nn.Linear(64, num_classes),
    )

    opt = torch.optim.Adam(model.parameters(), lr=3e-3)
    loss_fn = nn.CrossEntropyLoss()
    X_t = torch.from_numpy(X)
    y_t = torch.from_numpy(y)

    model.train()
    for epoch in range(args.epochs):
        opt.zero_grad()
        logits = model(X_t)
        loss = loss_fn(logits, y_t)
        loss.backward()
        opt.step()
        if (epoch + 1) % 20 == 0:
            acc = (logits.argmax(dim=1) == y_t).float().mean().item()
            print(f"Epoch {epoch + 1}/{args.epochs} loss={loss.item():.4f} acc={acc:.3f}")

    model.eval()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    dummy = torch.randn(1, 63)
    torch.onnx.export(
        model,
        dummy,
        str(args.out),
        input_names=["landmarks"],
        output_names=["logits"],
        dynamic_axes={"landmarks": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=14,
    )
    labels_path = args.out.with_suffix(".labels.json")
    labels_path.write_text(json.dumps(vocab, indent=2), encoding="utf-8")
    print(f"Exported ONNX model -> {args.out} and labels -> {labels_path}")


if __name__ == "__main__":
    main()
