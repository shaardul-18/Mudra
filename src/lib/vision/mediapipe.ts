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

/**
 * Lazy-loaded MediaPipe Tasks Vision pipeline using local matching WASM (/mediapipe/wasm)
 * and local models (/mediapipe/models/gesture_recognizer.task + hand_landmarker.task).
 * Runs GestureRecognizer (landmarks + pre-trained gestures in one pass) with GPU->CPU fallback.
 */
export class LazyMediaPipePipeline {
  private gestureRecognizer: {
    recognizeForVideo(video: HTMLVideoElement, timestampMs: number): {
      landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
      gestures?: Array<Array<{ categoryName: string; score: number }>>;
    };
    close(): void;
  } | null = null;

  private handLandmarker: {
    detectForVideo(video: HTMLVideoElement, timestampMs: number): {
      landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    };
    close(): void;
  } | null = null;

  public activeDelegate: 'GPU' | 'CPU' = 'GPU';
  private initialized = false;
  private lastTimestampMs = 0;

  async init(): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> {
    if (this.initialized && (this.gestureRecognizer || this.handLandmarker)) {
      return { ok: true, delegate: this.activeDelegate };
    }

    try {
      const vision = await import('@mediapipe/tasks-vision');
      // Always load local WASM matching installed @mediapipe/tasks-vision version
      const wasmBase = process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_PATH || '/mediapipe/wasm';
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(wasmBase);

      const createWithDelegate = async (delegate: 'GPU' | 'CPU') => {
        try {
          const gesture = await vision.GestureRecognizer.createFromOptions(filesetResolver, {
            baseOptions: {
              modelAssetPath: '/mediapipe/models/gesture_recognizer.task',
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.4,
            minHandPresenceConfidence: 0.4,
            minTrackingConfidence: 0.4,
          });
          return { gesture, hand: null };
        } catch {
          const hand = await vision.HandLandmarker.createFromOptions(filesetResolver, {
            baseOptions: {
              modelAssetPath: '/mediapipe/models/hand_landmarker.task',
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.4,
            minHandPresenceConfidence: 0.4,
            minTrackingConfidence: 0.4,
          });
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
      return { ok: this.initialized, delegate: this.activeDelegate };
    } catch (err) {
      return {
        ok: false,
        delegate: 'CPU',
        error: err instanceof Error ? err.message : 'MediaPipe initialization failed',
      };
    }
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
    this.gestureRecognizer?.close();
    this.handLandmarker?.close();
    this.gestureRecognizer = null;
    this.handLandmarker = null;
    this.initialized = false;
    this.lastTimestampMs = 0;
  }
}
