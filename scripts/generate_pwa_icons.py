"""Generates valid PNG PWA icons (192x192, 512x512) with Mudra deep-indigo branding."""

import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "icons"


def write_png(path: Path, size: int) -> None:
    # Draw an indigo rounded background with a crisp white centered hand-wave emblem
    rows = []
    cx, cy = size / 2.0, size / 2.0
    r_outer = size * 0.34
    r_inner = size * 0.14

    for y in range(size):
        row = bytearray([0])  # filter type 0
        for x in range(size):
            dx = x - cx
            dy = y - cy
            dist = (dx * dx + dy * dy) ** 0.5

            # Deep indigo #3730A3 background
            r, g, b, a = 55, 48, 163, 255

            # White ring + palm dot + wave arc
            if abs(dist - r_outer) < size * 0.04 or dist < r_inner:
                r, g, b = 255, 255, 255
            elif abs(dist - size * 0.24) < size * 0.025 and dx > 0 and abs(dy) < size * 0.16:
                r, g, b = 165, 180, 252

            row.extend([r, g, b, a])
        rows.append(bytes(row))

    raw = b"".join(rows)
    compressed = zlib.compress(raw, level=9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    path.write_bytes(png)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_png(OUT_DIR / "icon-192.png", 192)
    write_png(OUT_DIR / "icon-512.png", 512)
    print("Generated icon-192.png and icon-512.png")


if __name__ == "__main__":
    main()
