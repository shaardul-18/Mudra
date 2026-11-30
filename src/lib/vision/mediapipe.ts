import type { LandmarkFrame } from '@/types';

export interface MediaPipeGestureMatch {
  categoryName: string;
  score: number;
}

interface MediaPipeResultBundle {
  frame: LandmarkFrame;
  gesture: MediaPipeGestureMatch | null;
  delegate: 'GPU' | 'CPU';
}

type GestureRecognizerLike = {
  recognizeForVideo(video: HTMLVideoElement, timestampMs: number): {
    landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    gestures?: Array<Array<{ categoryName: string; score: number }>>;
  };
  setOptions?(options: Record<string, unknown>): Promise<void> | void;
  close(): void;
};

type HandLandmarkerLike = {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): {
    landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  };
  setOptions?(options: Record<string, unknown>): Promise<void> | void;
  close(): void;
};

// Module-level cache + monotonic timestamp tracker so reopening Sign Camera reuses WASM & models in 0ms
let cachedBundle: {
  gestureRecognizer: GestureRecognizerLike | null;
  handLandmarker: HandLandmarkerLike | null;
  delegate: 'GPU' | 'CPU';
} | null = null;
let initInFlight: Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> | null = null;
let lastModuleTimestampMs = 0;
let activeMaxHands = 2;

/**
 * Warms MediaPipe WASM + gesture model in the background so opening Sign Camera is instant.
 */
export async function warmMediaPipePipeline(): Promise<void> {
  if (typeof window === 'undefined' || cachedBundle) return;
  const pipeline = new LazyMediaPipePipeline();
  await pipeline.init();
}

async function buildBundleWithDelegate(
  delegate: 'GPU' | 'CPU',
  numHands: number
): Promise<{
  gestureRecognizer: GestureRecognizerLike | null;
  handLandmarker: HandLandmarkerLike | null;
  delegate: 'GPU' | 'CPU';
}> {
  const vision = await import('@mediapipe/tasks-vision');
  const wasmBase = process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_PATH || '/mediapipe/wasm';
  const filesetResolver = await vision.FilesetResolver.forVisionTasks(wasmBase);

  try {
    const gesture = (await vision.GestureRecognizer.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: '/mediapipe/models/gesture_recognizer.task',
        delegate,
      },
      runningMode: 'VIDEO',
      numHands,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    })) as unknown as GestureRecognizerLike;
    return { gestureRecognizer: gesture, handLandmarker: null, delegate };
  } catch {
    const hand = (await vision.HandLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: '/mediapipe/models/hand_landmarker.task',
        delegate,
      },
      runningMode: 'VIDEO',
      numHands,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    })) as unknown as HandLandmarkerLike;
    return { gestureRecognizer: null, handLandmarker: hand, delegate };
  }
}

/**
 * Lazy-loaded MediaPipe Tasks Vision pipeline using local matching WASM (/mediapipe/wasm)
 * and local models (/mediapipe/models/gesture_recognizer.task + hand_landmarker.task).
 * Caches initialized WASM/model across camera opens for fast FPS & zero reload lag.
 */
export class LazyMediaPipePipeline {
  private gestureRecognizer: GestureRecognizerLike | null = null;
  private handLandmarker: HandLandmarkerLike | null = null;

  public activeDelegate: 'GPU' | 'CPU' = 'GPU';
  private initialized = false;

  async init(preferredDelegate?: 'GPU' | 'CPU'): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> {
    if (
      cachedBundle &&
      (cachedBundle.gestureRecognizer || cachedBundle.handLandmarker) &&
      (!preferredDelegate || cachedBundle.delegate === preferredDelegate)
    ) {
      this.gestureRecognizer = cachedBundle.gestureRecognizer;
      this.handLandmarker = cachedBundle.handLandmarker;
      this.activeDelegate = cachedBundle.delegate;
      this.initialized = true;
      return { ok: true, delegate: this.activeDelegate };
    }

    if (initInFlight) {
      const res = await initInFlight;
      if (cachedBundle) {
        this.gestureRecognizer = cachedBundle.gestureRecognizer;
        this.handLandmarker = cachedBundle.handLandmarker;
        this.activeDelegate = cachedBundle.delegate;
        this.initialized = res.ok;
      }
      return res;
    }

    initInFlight = (async () => {
      try {
        if (preferredDelegate === 'CPU') {
          cachedBundle?.gestureRecognizer?.close();
          cachedBundle?.handLandmarker?.close();
          const cpuSet = await buildBundleWithDelegate('CPU', activeMaxHands);
          cachedBundle = cpuSet;
        } else {
          try {
            const gpuSet = await buildBundleWithDelegate('GPU', activeMaxHands);
            cachedBundle?.gestureRecognizer?.close();
            cachedBundle?.handLandmarker?.close();
            cachedBundle = gpuSet;
          } catch {
            const cpuSet = await buildBundleWithDelegate('CPU', activeMaxHands);
            cachedBundle?.gestureRecognizer?.close();
            cachedBundle?.handLandmarker?.close();
            cachedBundle = cpuSet;
          }
        }

        this.gestureRecognizer = cachedBundle.gestureRecognizer;
        this.handLandmarker = cachedBundle.handLandmarker;
        this.activeDelegate = cachedBundle.delegate;
        this.initialized = Boolean(this.gestureRecognizer || this.handLandmarker);
        return { ok: this.initialized, delegate: this.activeDelegate };
      } catch (err) {
        return {
          ok: false,
          delegate: 'CPU' as const,
          error: err instanceof Error ? err.message : 'MediaPipe initialization failed',
        };
      } finally {
        initInFlight = null;
      }
    })();

    return initInFlight;
  }

  /**
   * Switches execution delegate (useful when WebGL GPU readback stalls at <10 fps on laptops).
   */
  async switchDelegate(delegate: 'GPU' | 'CPU'): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU' }> {
    if (this.activeDelegate === delegate && cachedBundle?.delegate === delegate) {
      return { ok: true, delegate };
    }
    const res = await this.init(delegate);
    return { ok: res.ok, delegate: res.delegate };
  }

  /**
   * Dynamically switches max tracked hands (1 for max FPS on slower CPUs, 2 for two-hand signs).
   */
  async setMaxHands(numHands: 1 | 2): Promise<void> {
    if (activeMaxHands === numHands) return;
    activeMaxHands = numHands;
    try {
      if (this.gestureRecognizer?.setOptions) {
        await this.gestureRecognizer.setOptions({ numHands });
      } else if (this.handLandmarker?.setOptions) {
        await this.handLandmarker.setOptions({ numHands });
      }
    } catch {
      // Ignore dynamic option errors cleanly
    }
  }

  detectFrame(
    video: HTMLVideoElement,
    rawTimestampMs: number
  ): MediaPipeResultBundle | null {
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    // MediaPipe strictly requires monotonically increasing integer millisecond timestamps across calls
    const intTs = Math.max(lastModuleTimestampMs + 1, Math.round(rawTimestampMs));
    lastModuleTimestampMs = intTs;

    try {
      if (this.gestureRecognizer) {
        const res = this.gestureRecognizer.recognizeForVideo(video, intTs);
        const hands = (res.landmarks ?? []).map((hand) =>
          hand.map((p) => [p.x, p.y, p.z])
        );
        const topGesture = res.gestures?.[0]?.[0] ?? null;
        return {
          frame: { t: intTs, hands },
          gesture: topGesture ? { categoryName: topGesture.categoryName, score: topGesture.score } : null,
          delegate: this.activeDelegate,
        };
      }

      if (this.handLandmarker) {
        const res = this.handLandmarker.detectForVideo(video, intTs);
        const hands = (res.landmarks ?? []).map((hand) =>
          hand.map((p) => [p.x, p.y, p.z])
        );
        return {
          frame: { t: intTs, hands },
          gesture: null,
          delegate: this.activeDelegate,
        };
      }
    } catch {
      return null;
    }

    return null;
  }

  dispose(): void {
    // Keep singleton MediaPipe instance & monotonic timestamp intact across modal closes
  }
}
