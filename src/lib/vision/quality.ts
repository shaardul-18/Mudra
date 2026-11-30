export interface QualityAssessment {
  fps: number;
  lowLight: boolean;
  handOutOfFrame: boolean;
  downscaled: boolean;
}

/**
 * Computes average luma from a small sampled video frame to detect low-light conditions.
 */
export function estimateFrameBrightness(
  video: HTMLVideoElement,
  sampleCanvas: HTMLCanvasElement
): number {
  const w = 64;
  const h = 48;
  if (sampleCanvas.width !== w) sampleCanvas.width = w;
  if (sampleCanvas.height !== h) sampleCanvas.height = h;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 128;

  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let totalLuma = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    totalLuma += 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return totalLuma / (w * h);
}

export function isHandNearEdge(hands: number[][][]): boolean {
  if (hands.length === 0) return true;
  const primary = hands[0];
  if (!primary || primary.length < 10) return true;
  // Check middle knuckle (palm center) rather than wrist so raised hands near bottom edge track cleanly
  const palmCenter = primary[9] ?? primary[0] ?? [0.5, 0.5];
  const x = palmCenter[0] ?? 0.5;
  const y = palmCenter[1] ?? 0.5;
  return x < 0.06 || x > 0.94 || y < 0.06 || y > 0.94;
}

export class FpsMonitor {
  private timestamps: number[] = [];
  private _downscaled = false;

  recordFrame(nowMs: number): { fps: number; downscaled: boolean } {
    this.timestamps.push(nowMs);
    while (this.timestamps.length > 0 && nowMs - this.timestamps[0]! > 1500) {
      this.timestamps.shift();
    }
    const spanSec =
      this.timestamps.length >= 2
        ? Math.max(0.1, (this.timestamps[this.timestamps.length - 1]! - this.timestamps[0]!) / 1000)
        : 1;
    const fps = this.timestamps.length >= 2 ? Math.round((this.timestamps.length - 1) / spanSec) : 20;

    if (this.timestamps.length >= 12 && fps < 12) {
      this._downscaled = true;
    } else if (this.timestamps.length >= 18 && fps >= 18) {
      this._downscaled = false;
    }
    return { fps, downscaled: this._downscaled };
  }
}
