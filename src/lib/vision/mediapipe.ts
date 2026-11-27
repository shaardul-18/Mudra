import type { LandmarkFrame } from '@/types';

interface MediaPipeResultBundle {
  frame: LandmarkFrame;
  delegate: 'GPU' | 'CPU';
}

/**
 * Lazy-loaded MediaPipe Tasks Vision wrapper (Hand + Pose + optional Face landmarkers).
 * Attempts GPU delegate first and falls back automatically to CPU delegate.
 */
export class LazyMediaPipePipeline {
  private handLandmarker: {
    detectForVideo(video: HTMLVideoElement, timestampMs: number): {
      landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    };
    close(): void;
  } | null = null;

  private poseLandmarker: {
    detectForVideo(video: HTMLVideoElement, timestampMs: number): {
      landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    };
    close(): void;
  } | null = null;

  private faceLandmarker: {
    detectForVideo(video: HTMLVideoElement, timestampMs: number): {
      faceLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    };
    close(): void;
  } | null = null;

  public activeDelegate: 'GPU' | 'CPU' = 'GPU';
  private initialized = false;

  async init(): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> {
    if (this.initialized && this.handLandmarker) {
      return { ok: true, delegate: this.activeDelegate };
    }

    try {
      const vision = await import('@mediapipe/tasks-vision');
      const wasmBase =
        process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_PATH ||
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm';
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(wasmBase);

      const createWithDelegate = async (delegate: 'GPU' | 'CPU') => {
        const hand = await vision.HandLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate,
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });

        let pose = null;
        try {
          pose = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate,
            },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        } catch {
          pose = null;
        }

        let face = null;
        try {
          face = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
              delegate,
            },
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        } catch {
          face = null;
        }

        return { hand, pose, face };
      };

      try {
        const gpuSet = await createWithDelegate('GPU');
        this.handLandmarker = gpuSet.hand;
        this.poseLandmarker = gpuSet.pose;
        this.faceLandmarker = gpuSet.face;
        this.activeDelegate = 'GPU';
      } catch {
        const cpuSet = await createWithDelegate('CPU');
        this.handLandmarker = cpuSet.hand;
        this.poseLandmarker = cpuSet.pose;
        this.faceLandmarker = cpuSet.face;
        this.activeDelegate = 'CPU';
      }

      this.initialized = true;
      return { ok: true, delegate: this.activeDelegate };
    } catch (err) {
      return {
        ok: false,
        delegate: 'CPU',
        error: err instanceof Error ? err.message : 'MediaPipe models unavailable offline',
      };
    }
  }

  detectFrame(
    video: HTMLVideoElement,
    timestampMs: number,
    options?: { downscaled?: boolean }
  ): MediaPipeResultBundle | null {
    if (!this.handLandmarker || video.readyState < 2) return null;

    const handRes = this.handLandmarker.detectForVideo(video, timestampMs);
    const hands = (handRes.landmarks ?? []).map((hand) =>
      hand.map((p) => [p.x, p.y, p.z])
    );

    let pose: number[][] | undefined;
    let face: number[][] | undefined;

    if (!options?.downscaled) {
      if (this.poseLandmarker) {
        const poseRes = this.poseLandmarker.detectForVideo(video, timestampMs);
        const firstPose = poseRes.landmarks?.[0];
        if (firstPose) {
          const upperIdx = [0, 2, 5, 11, 12, 13, 14, 15, 16, 23, 24];
          pose = upperIdx
            .map((idx) => firstPose[idx])
            .filter((p): p is { x: number; y: number; z: number } => Boolean(p))
            .map((p) => [p.x, p.y, p.z]);
        }
      }

      if (this.faceLandmarker) {
        const faceRes = this.faceLandmarker.detectForVideo(video, timestampMs);
        const firstFace = faceRes.faceLandmarks?.[0];
        if (firstFace) {
          const anchors = [10, 33, 61, 152, 263, 291];
          face = anchors
            .map((idx) => firstFace[idx])
            .filter((p): p is { x: number; y: number; z: number } => Boolean(p))
            .map((p) => [p.x, p.y, p.z]);
        }
      }
    }

    return {
      frame: {
        t: timestampMs,
        hands,
        pose,
        face,
      },
      delegate: this.activeDelegate,
    };
  }

  dispose(): void {
    this.handLandmarker?.close();
    this.poseLandmarker?.close();
    this.faceLandmarker?.close();
    this.handLandmarker = null;
    this.poseLandmarker = null;
    this.faceLandmarker = null;
    this.initialized = false;
  }
}
