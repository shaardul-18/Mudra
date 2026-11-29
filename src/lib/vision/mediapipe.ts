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
  close(): void;
};

type HandLandmarkerLike = {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): {
    landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  };
  close(): void;
};

// Module-level cache so closing & reopening Sign Camera reuses WASM + models instantly (0ms reload)
let cachedBundle: {
  gestureRecognizer: GestureRecognizerLike | null;
  handLandmarker: HandLandmarkerLike | null;
  delegate: 'GPU' | 'CPU';
} | null = null;
let initInFlight: Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> | null = null;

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
  private lastTimestampMs = 0;

  async init(): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> {
    if (cachedBundle && (cachedBundle.gestureRecognizer || cachedBundle.handLandmarker)) {
      this.gestureRecognizer = cachedBundle.gestureRecognizer;
      this.handLandmarker = cachedBundle.handLandmarker;
      this.activeDelegate = cachedBundle.delegate;
      this.initialized = true;
      return { ok: true, delegate: this.activeDelegate };
    }

    if (this.initialized && (this.gestureRecognizer || this.handLandmarker)) {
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
        const vision = await import('@mediapipe/tasks-vision');
        const wasmBase = process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_PATH || '/mediapipe/wasm';
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(wasmBase);

        const createWithDelegate = async (delegate: 'GPU' | 'CPU') => {
          try {
            const gesture = (await vision.GestureRecognizer.createFromOptions(filesetResolver, {
              baseOptions: {
                modelAssetPath: '/mediapipe/models/gesture_recognizer.task',
                delegate,
              },
              runningMode: 'VIDEO',
              numHands: 2,
              minHandDetectionConfidence: 0.45,
              minHandPresenceConfidence: 0.45,
              minTrackingConfidence: 0.45,
            })) as unknown as GestureRecognizerLike;
            return { gesture, hand: null };
          } catch {
            const hand = (await vision.HandLandmarker.createFromOptions(filesetResolver, {
              baseOptions: {
                modelAssetPath: '/mediapipe/models/hand_landmarker.task',
                delegate,
              },
              runningMode: 'VIDEO',
              numHands: 2,
              minHandDetectionConfidence: 0.45,
              minHandPresenceConfidence: 0.45,
              minTrackingConfidence: 0.45,
            })) as unknown as HandLandmarkerLike;
            return { gesture: null, hand };
          }
        };

        try {
          const gpuSet = await createWithDelegate('GPU');
          this.gestureRecognizer = gpuSet.gesture;
          this.handLandmarker = gpuSet.hand;
          this.activeDelegate = 'GPU';
        } catch {
          const cpuSet = await createWithDelegate('CPU');
          this.gestureRecognizer = cpuSet.gesture;
          this.handLandmarker = cpuSet.hand;
          this.activeDelegate = 'CPU';
        }

        this.initialized = Boolean(this.gestureRecognizer || this.handLandmarker);
        if (this.initialized) {
          cachedBundle = {
            gestureRecognizer: this.gestureRecognizer,
            handLandmarker: this.handLandmarker,
            delegate: this.activeDelegate,
          };
        }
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

  detectFrame(
    video: HTMLVideoElement,
    rawTimestampMs: number
  ): MediaPipeResultBundle | null {
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    // MediaPipe strictly requires monotonically increasing integer millisecond timestamps
    const intTs = Math.max(this.lastTimestampMs + 1, Math.round(rawTimestampMs));
    this.lastTimestampMs = intTs;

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
    // Keep singleton MediaPipe instance warm in memory so reopening Sign Camera is instant
    this.lastTimestampMs = 0;
  }
}
