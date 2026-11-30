'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CameraOff,
  Check,
  Delete,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type { Guess, LandmarkFrame } from '@/types';
import { KNNRecognizer } from '@/lib/recognizer/knn';
import {
  HybridSignRecognizer,
  type FingerDebugState,
  type SignRecognitionMode,
} from '@/lib/recognizer/hybrid';
import { MockRecognizer } from '@/lib/recognizer/mock';
import { RecognizerSmoother } from '@/lib/recognizer/smoother';
import { buildSentenceFromGlosses } from '@/lib/recognizer/sentenceBuilder';
import { LazyMediaPipePipeline } from '@/lib/vision/mediapipe';
import { estimateFrameBrightness, FpsMonitor, isHandNearEdge } from '@/lib/vision/quality';
import { db } from '@/lib/db/dexie';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import { triggerHaptic } from '@/lib/utils/haptics';

const DEMO_SIGN_WORDS = ['HELLO', 'THANK-YOU', 'SORRY', 'GOODBYE', 'HELP', 'DOCTOR', 'PAIN', 'WATER', 'YES', 'NO'];
const QUICK_WORD_CHIPS = ['HELLO', 'I', 'NEED', 'HELP', 'THANK-YOU', 'SORRY', 'GOODBYE', 'PAIN', 'DOCTOR', 'WATER', 'FOOD', 'YES', 'NO'];

const WORD_POSE_HINTS = [
  ['Open Palm Upright / Wave', 'HELLO'],
  ['Open-Close Flap x2 / 3+ Wave', 'GOODBYE'],
  ['Chin -> Down / Forward Bow', 'THANK-YOU'],
  ['Fist at Chest / Rub Chest', 'SORRY'],
  ['Fist Up High (Still)', 'YES'],
  ['Point at Chest / Pinky', 'I'],
  ['Cupped C-Hand', 'NEED'],
  ['Pinch Tips Together', 'FOOD'],
  ['Thumb Up', 'HELP / GOOD'],
  ['Thumb Down', 'BAD'],
  ['Pinch (Thumb+Index)', 'NO'],
  ['OK Pinch (3 up)', 'OK'],
  ['Thumb + Pinky', 'CALL'],
  ['2 Fingers (Together)', 'DOCTOR'],
  ['2 Fingers (V) / Low Wave', 'PLEASE'],
  ['3 Fingers Splayed', 'WATER'],
  ['Index Wave Side-to-Side', 'WHERE'],
  ['2 Index Hands', 'PAIN'],
  ['2 Open Palms', 'WHAT'],
];

const HAND_BONES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

export function SignCameraPanel({
  open,
  onClose,
  onSentenceReady,
  onLandmarkFrame,
}: {
  open: boolean;
  onClose: () => void;
  onSentenceReady: (
    glossTokens: string[],
    sentence: string,
    confidence: number,
    source: 'knn' | 'onnx' | 'mock'
  ) => void;
  onLandmarkFrame?: (frame: LandmarkFrame) => void;
}) {
  const uiLang = useMudraStore((s) => s.uiLang);
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const demoMode = useMudraStore((s) => s.demoMode);
  const setDemoMode = useMudraStore((s) => s.setDemoMode);
  const hapticsEnabled = useMudraStore((s) => s.accessibility.hapticsEnabled);
  const dict = getDictionary(uiLang);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const lumaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pipelineRef = useRef<LazyMediaPipePipeline | null>(null);
  const hybridRef = useRef<HybridSignRecognizer | null>(null);
  const customKnnRef = useRef<KNNRecognizer | null>(null);
  const hasCustomSignsRef = useRef(false);
  const mockRef = useRef<MockRecognizer>(new MockRecognizer());
  const smootherRef = useRef<RecognizerSmoother>(
    new RecognizerSmoother({ holdMs: 480, cooldownMs: 1200, requireChangeToRepeat: true })
  );
  const switchedCpuRef = useRef(false);
  const fpsMonitorRef = useRef<FpsMonitor>(new FpsMonitor());
  const windowRef = useRef<LandmarkFrame[]>([]);

  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [modelWarning, setModelWarning] = useState<string | null>(null);
  const [delegateInfo, setDelegateInfo] = useState<string>('Loading AI...');
  const [fps, setFps] = useState<number>(0);
  const [handDetected, setHandDetected] = useState(false);
  const [fingerDebug, setFingerDebug] = useState<FingerDebugState | null>(null);
  const [lowLight, setLowLight] = useState(false);
  const [handMissing, setHandMissing] = useState(false);
  const [top3, setTop3] = useState<Guess[]>([]);
  const [repeatHint, setRepeatHint] = useState(false);
  const [sentenceTokens, setSentenceTokens] = useState<string[]>([]);
  const [activeSource, setActiveSource] = useState<'knn' | 'onnx' | 'mock'>('onnx');
  const [signMode, setSignMode] = useState<SignRecognitionMode>('words');
  const [autoAccept, setAutoAccept] = useState(true);
  const [fastSingleHand, setFastSingleHand] = useState(false);
  const [trackingPaused, setTrackingPaused] = useState(false);
  const [lastAddedToast, setLastAddedToast] = useState<string | null>(null);
  const [videoAspect, setVideoAspect] = useState<string>('4 / 3');
  const [showGuide, setShowGuide] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  const builtSentence = useMemo(
    () => buildSentenceFromGlosses(sentenceTokens, ttsLang),
    [sentenceTokens, ttsLang]
  );

  const commitWord = useCallback(
    (gloss: string, fromAuto = false) => {
      setSentenceTokens((prev) => {
        if (fromAuto && prev[prev.length - 1] === gloss) {
          return prev;
        }
        return [...prev, gloss];
      });
      setRepeatHint(false);
      setLastAddedToast(gloss);
      triggerHaptic('confirm', hapticsEnabled);
    },
    [hapticsEnabled]
  );

  useEffect(() => {
    if (!lastAddedToast) return;
    const t = window.setTimeout(() => setLastAddedToast(null), 1100);
    return () => window.clearTimeout(t);
  }, [lastAddedToast]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pipelineRef.current?.dispose();
    pipelineRef.current = null;
  }, []);

  // Load trained ISL MLP model + custom signs from Dexie
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function setupRecognizers() {
      const hybrid = new HybridSignRecognizer();
      await hybrid.init();
      if (cancelled) return;
      hybridRef.current = hybrid;

      const customKnn = new KNNRecognizer({ seedDefaults: false });
      if (db) {
        try {
          const custom = await db.customSigns.toArray();
          if (custom.length > 0) {
            hasCustomSignsRef.current = true;
            for (const item of custom) {
              for (const seq of item.templates) {
                customKnn.addTemplate(item.gloss, seq);
              }
            }
          }
        } catch {
          // Ignore Dexie errors
        }
      }
      if (cancelled) return;
      customKnnRef.current = customKnn;
    }

    void setupRecognizers();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const startCamera = useCallback(async () => {
    setPermissionError(null);
    setModelWarning(null);
    setTrackingPaused(false);
    smootherRef.current.reset();
    windowRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setPermissionError(
        'Camera access denied or unavailable. Allow camera permissions in your browser bar, or enable Demo mode below.'
      );
      return;
    }

    const pipeline = new LazyMediaPipePipeline();
    pipelineRef.current = pipeline;
    const res = await pipeline.init();
    if (!res.ok) {
      setModelWarning(res.error || 'Could not initialize MediaPipe hand model.');
      setDelegateInfo('Unavailable');
      return;
    }
    await pipeline.setMaxHands(fastSingleHand ? 1 : 2);
    setDelegateInfo(`Trained ISL (${res.delegate})`);
  }, [fastSingleHand]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  useEffect(() => {
    if (!open || !pipelineRef.current) return;
    void pipelineRef.current.setMaxHands(fastSingleHand ? 1 : 2);
  }, [open, fastSingleHand]);

  // Camera-synchronized RAF loop (deduplicates identical video frames & adapts pace)
  useEffect(() => {
    if (!open || trackingPaused) return;
    let rafId = 0;
    let lastInferMs = 0;
    let lastDetectCostMs = 0;
    let lastUiSyncMs = 0;
    let lastVideoTime = -1;
    let missCount = 0;
    let frameCounter = 0;

    if (!lumaCanvasRef.current && typeof document !== 'undefined') {
      lumaCanvasRef.current = document.createElement('canvas');
    }

    const drawOverlay = (frame: LandmarkFrame) => {
      const canvas = overlayRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const hand of frame.hands) {
        if (hand.length < 21) continue;
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2.5;
        for (const [a, b] of HAND_BONES) {
          const pa = hand[a]!;
          const pb = hand[b]!;
          ctx.beginPath();
          ctx.moveTo((1 - (pa[0] ?? 0)) * canvas.width, (pa[1] ?? 0) * canvas.height);
          ctx.lineTo((1 - (pb[0] ?? 0)) * canvas.width, (pb[1] ?? 0) * canvas.height);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        for (const p of hand) {
          ctx.beginPath();
          ctx.arc((1 - (p[0] ?? 0)) * canvas.width, (p[1] ?? 0) * canvas.height, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      if (demoMode) {
        if (now - lastInferMs >= 320) {
          lastInferMs = now;
          const guesses = mockRef.current.predict(windowRef.current);
          setActiveSource('mock');
          const { smoothedTop3 } = smootherRef.current.update(guesses, now);
          setTop3(smoothedTop3);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      const video = videoRef.current;
      const pipeline = pipelineRef.current;
      const minGapMs = Math.max(28, Math.min(70, lastDetectCostMs * 0.35));

      if (
        video &&
        pipeline &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime &&
        now - lastInferMs >= minGapMs
      ) {
        lastVideoTime = video.currentTime;
        lastInferMs = now;
        const stats = fpsMonitorRef.current.recordFrame(now);

        // Auto-enable 1-hand fast mode + switch stalled WebGL GPU to CPU SIMD if FPS drops < 12
        if (stats.downscaled) {
          if (!fastSingleHand) void pipeline.setMaxHands(1);
          if (pipeline.activeDelegate === 'GPU' && stats.fps < 9 && frameCounter >= 18 && !switchedCpuRef.current) {
            switchedCpuRef.current = true;
            void pipeline.switchDelegate('CPU').then((res) => {
              if (res.ok) setDelegateInfo(`Trained ISL (${res.delegate})`);
            });
          }
        }

        frameCounter += 1;
        if (frameCounter % 45 === 0 && lumaCanvasRef.current) {
          const luma = estimateFrameBrightness(video, lumaCanvasRef.current);
          setLowLight(luma < 42);
        }

        const t0 = performance.now();
        const bundle = pipeline.detectFrame(video, now);
        lastDetectCostMs = performance.now() - t0;

        if (bundle) {
          drawOverlay(bundle.frame);
          onLandmarkFrame?.(bundle.frame);

          const hasHands = bundle.frame.hands.length > 0;

          if (hasHands) {
            missCount = 0;
            windowRef.current.push(bundle.frame);
            if (windowRef.current.length > 10) windowRef.current.shift();

            let guesses: Guess[] = [];
            if (hybridRef.current) {
              guesses = hybridRef.current.predict(windowRef.current, bundle.gesture, signMode);
            }

            if (hasCustomSignsRef.current && customKnnRef.current) {
              const customGuesses = customKnnRef.current.predict(windowRef.current);
              const bestCustom = customGuesses[0];
              if (bestCustom && bestCustom.confidence >= 0.78 && bestCustom.confidence > (guesses[0]?.confidence ?? 0)) {
                guesses = [bestCustom, ...guesses].slice(0, 3);
                setActiveSource('knn');
              }
            }

            const { smoothedTop3, committed, holdProgress: hp } = smootherRef.current.update(guesses, now);

            if (autoAccept && committed?.action === 'auto_accept') {
              commitWord(committed.gloss, true);
            }

            if (now - lastUiSyncMs >= 95 || committed?.action === 'auto_accept') {
              lastUiSyncMs = now;
              setFps(stats.fps);
              setHandDetected(true);
              setHandMissing(isHandNearEdge(bundle.frame.hands));
              if (hybridRef.current) {
                setFingerDebug(hybridRef.current.inspectFrame(windowRef.current));
              }
              setTop3(smoothedTop3);
              setHoldProgress(hp);
              if (committed?.action === 'repeat') setRepeatHint(true);
            }
          } else {
            missCount += 1;
            // Tolerate brief 1-5 frame tracking blinks so hold progress & repeat lock stay intact
            if (missCount === 6) {
              smootherRef.current.reset();
              windowRef.current = [];
            }
            if (now - lastUiSyncMs >= 120) {
              lastUiSyncMs = now;
              setFps(stats.fps);
              setHandDetected(false);
              setHandMissing(true);
              if (missCount >= 6) {
                setFingerDebug(null);
                setTop3([]);
                setHoldProgress(0);
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, trackingPaused, demoMode, signMode, autoAccept, fastSingleHand, commitWord, onLandmarkFrame]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dict.signButton}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center"
    >
      <div className="w-full max-w-xl rounded-t-3xl bg-[#12141A] border-t border-[#262B38] p-3.5 pb-[calc(0.85rem+env(safe-area-inset-bottom))] max-h-[94dvh] overflow-y-auto space-y-2.5 text-slate-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-white">
              {dict.signButton}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#1B1F29] border border-[#262B38] text-slate-300">
              {demoMode ? 'Demo recognizer' : delegateInfo}
              {fps > 0 && !demoMode ? ` · ${fps} fps` : ''}
            </span>
            {handDetected && !demoMode && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                Hand tracked
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign camera"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-[#1B1F29]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode & Stability Controls */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-[#090A0D] border border-[#262B38] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setDemoMode(false);
                setSignMode('words');
                smootherRef.current.reset();
              }}
              className={`min-h-[34px] px-2.5 rounded-lg transition-colors ${
                !demoMode && signMode === 'words'
                  ? 'bg-emerald-400 text-[#042F2E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ISL Words
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoMode(false);
                setSignMode('spell');
                smootherRef.current.reset();
              }}
              className={`min-h-[34px] px-2.5 rounded-lg transition-colors ${
                !demoMode && signMode === 'spell'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              A–Z Spell
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoMode(!demoMode);
                smootherRef.current.reset();
              }}
              className={`min-h-[34px] px-2.5 rounded-lg transition-colors ${
                demoMode
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Demo
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAutoAccept((a) => !a)}
              className={`min-h-[34px] px-2 rounded-xl border text-[11px] font-semibold ${
                autoAccept
                  ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-[#181B23] border-[#262B38] text-slate-400'
              }`}
            >
              Auto {autoAccept ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setFastSingleHand((f) => !f)}
              title="Use 1 hand tracking for higher FPS on slower laptops"
              className={`min-h-[34px] px-2 rounded-xl border text-[11px] font-semibold ${
                fastSingleHand
                  ? 'bg-sky-400/15 border-sky-400/40 text-sky-300'
                  : 'bg-[#181B23] border-[#262B38] text-slate-300'
              }`}
            >
              {fastSingleHand ? '1H Fast' : '2H'}
            </button>
            <button
              type="button"
              onClick={() => setTrackingPaused((p) => !p)}
              aria-label={trackingPaused ? 'Resume tracking' : 'Pause tracking'}
              className="min-h-[34px] px-2 rounded-xl bg-[#181B23] border border-[#262B38] text-[11px] font-semibold text-slate-200 flex items-center gap-1"
            >
              {trackingPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => setShowGuide((g) => !g)}
              className="min-h-[34px] px-2 rounded-xl bg-[#181B23] border border-[#262B38] text-[11px] font-semibold text-sky-300"
            >
              {showGuide ? 'Hide' : '? Signs'}
            </button>
          </div>
        </div>

        {showGuide && (
          <div className="rounded-2xl border border-[#262B38] bg-[#181B23] p-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
            {WORD_POSE_HINTS.map(([pose, label]) => (
              <div key={pose} className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#12141A]">
                <span className="text-slate-400 truncate">{pose}</span>
                <span className="font-bold text-emerald-300 shrink-0">{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Video + Exact Aspect-Matched 21-point Hand Skeleton Overlay */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 h-[240px] w-full flex items-center justify-center">
          {permissionError ? (
            <div className="p-4 text-center space-y-2.5 text-white">
              <CameraOff className="w-8 h-8 mx-auto text-rose-400" />
              <p className="text-xs leading-relaxed">{permissionError}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="min-h-[48px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry camera
                </button>
                <button
                  type="button"
                  onClick={() => setDemoMode(true)}
                  className="min-h-[48px] px-3 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Enable Demo mode
                </button>
              </div>
            </div>
          ) : (
            <div className="relative h-full max-w-full" style={{ aspectRatio: videoAspect }}>
              <video
                ref={videoRef}
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  const vw = e.currentTarget.videoWidth || 4;
                  const vh = e.currentTarget.videoHeight || 3;
                  setVideoAspect(`${vw} / ${vh}`);
                }}
                className="w-full h-full object-fill -scale-x-100"
              />
              <canvas
                ref={overlayRef}
                width={320}
                height={240}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
            </div>
          )}

          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-950/75 text-slate-200">
            On-device video only
          </span>

          {lastAddedToast && (
            <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400 text-[#042F2E] shadow">
              + {lastAddedToast}
            </span>
          )}

          <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1.5 justify-center">
            {lowLight && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-slate-950 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" /> Low light — move near light
              </span>
            )}
            {handMissing && !demoMode && !permissionError && !trackingPaused && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900/85 text-amber-300">
                Show your hand clearly in frame
              </span>
            )}
            {trackingPaused && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900/90 text-sky-300">
                Tracking paused — tap Play to resume
              </span>
            )}
          </div>
        </div>

        {modelWarning && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{modelWarning}</span>
          </div>
        )}

        {demoMode && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-amber-200">
              <span className="flex items-center gap-1">
                <Sparkles className="w-4 h-4" /> Demo mode active
              </span>
              <button
                type="button"
                onClick={() => {
                  mockRef.current.advanceScene();
                  setTop3(mockRef.current.predict([]));
                }}
                className="min-h-[44px] px-3 rounded-xl bg-amber-400 text-slate-950 font-bold"
              >
                Next demo sign
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_SIGN_WORDS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => commitWord(w)}
                  className="min-h-[44px] px-3 rounded-xl bg-[#181B23] border border-amber-500/40 text-amber-200 text-xs font-bold hover:border-amber-300"
                >
                  +{w}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Live Finger-State Tracker + Top-3 Confidence Chips */}
        <div className="space-y-1.5">
          {fingerDebug && !demoMode && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold">
              {(
                [
                  ['T', fingerDebug.thumb],
                  ['I', fingerDebug.index],
                  ['M', fingerDebug.middle],
                  ['R', fingerDebug.ring],
                  ['P', fingerDebug.pinky],
                ] as const
              ).map(([letter, active]) => (
                <span
                  key={letter}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    active
                      ? 'bg-emerald-400 text-[#042F2E]'
                      : 'bg-[#1B1F29] text-slate-400 border border-[#262B38]'
                  }`}
                >
                  {letter}
                </span>
              ))}
              {fingerDebug.pinch && (
                <span className="px-2 py-1 rounded-lg bg-sky-400/20 text-sky-300 border border-sky-400/30">Pinch</span>
              )}
              {fingerDebug.twoHands && (
                <span className="px-2 py-1 rounded-lg bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">2-Hand</span>
              )}
              {fingerDebug.moving && (
                <span className="px-2 py-1 rounded-lg bg-amber-400/20 text-amber-300 border border-amber-400/30">Motion</span>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Hold ~0.5s (≥85% auto-adds, or tap chip)</span>
            {repeatHint && (
              <span className="font-bold text-rose-400">
                {dict.pleaseRepeat}
              </span>
            )}
          </div>
          {autoAccept && top3[0] && top3[0].confidence >= 0.85 && holdProgress > 0 && (
            <div className="w-full h-1.5 rounded-full bg-[#1B1F29] overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-75"
                style={{ width: `${Math.round(holdProgress * 100)}%` }}
              />
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {top3.length === 0 ? (
              <div className="col-span-3 text-center text-xs text-slate-400 py-2">
                {handDetected ? 'Hold hand steady...' : 'Waiting for hand in frame...'}
              </div>
            ) : (
              top3.map((g, idx) => (
                <button
                  key={`${g.gloss}-${idx}`}
                  type="button"
                  onClick={() => commitWord(g.gloss)}
                  className={`min-h-[52px] px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-colors ${
                    g.confidence >= 0.85
                      ? 'bg-emerald-400 text-[#042F2E] border-emerald-300'
                      : g.confidence >= 0.5
                        ? 'bg-[#181B23] border-sky-400/50 text-sky-200'
                        : 'bg-[#181B23] border-[#262B38] text-slate-400'
                  }`}
                >
                  <span>{g.gloss}</span>
                  <span className="text-[10px] opacity-85">{Math.round(g.confidence * 100)}%</span>
                </button>
              ))
            )}
          </div>
          {/* Quick 1-tap ISL Word Strip for effortless sentence building */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_WORD_CHIPS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => commitWord(w)}
                className="min-h-[34px] px-2.5 rounded-full bg-[#181B23] border border-[#262B38] hover:border-emerald-400/60 text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0"
              >
                +{w}
              </button>
            ))}
          </div>
        </div>

        {/* Sentence Builder + Speak TTS */}
        <div className="rounded-2xl border border-[#262B38] bg-[#181B23] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 min-h-[32px] items-center">
              {sentenceTokens.length === 0 ? (
                <span className="text-xs text-slate-400">Signed words appear here (tap any pill to remove)...</span>
              ) : (
                sentenceTokens.map((t, i) => (
                  <button
                    key={`${t}-${i}`}
                    type="button"
                    onClick={() => setSentenceTokens((prev) => prev.filter((_, idx) => idx !== i))}
                    title="Tap to remove word"
                    className="px-2.5 py-0.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1"
                  >
                    <span>{t}</span>
                    <span className="text-[10px] opacity-70">×</span>
                  </button>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => setSentenceTokens((prev) => prev.slice(0, -1))}
              disabled={sentenceTokens.length === 0}
              aria-label="Remove last word"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-300 disabled:opacity-35"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {builtSentence && (
            <p className="text-sm font-semibold text-white">
              &ldquo;{builtSentence}&rdquo; ({ttsLang})
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSentenceTokens([])}
              disabled={sentenceTokens.length === 0}
              className="min-h-[48px] rounded-xl border border-[#262B38] bg-[#12141A] text-xs font-bold text-slate-200 disabled:opacity-35"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={sentenceTokens.length === 0}
              onClick={() => {
                onSentenceReady(sentenceTokens, builtSentence, 0.9, activeSource);
                setSentenceTokens([]);
                onClose();
              }}
              className="min-h-[48px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#042F2E] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-35"
            >
              <Volume2 className="w-4 h-4" />
              <Check className="w-4 h-4" />
              Speak &amp; Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
