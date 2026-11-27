'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CameraOff,
  Check,
  Delete,
  RefreshCw,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type { Guess, LandmarkFrame } from '@/types';
import { KNNRecognizer } from '@/lib/recognizer/knn';
import { OnnxRecognizer } from '@/lib/recognizer/onnx';
import { MockRecognizer } from '@/lib/recognizer/mock';
import { RecognizerSmoother } from '@/lib/recognizer/smoother';
import { buildSentenceFromGlosses } from '@/lib/recognizer/sentenceBuilder';
import { LazyMediaPipePipeline } from '@/lib/vision/mediapipe';
import { estimateFrameBrightness, FpsMonitor, isHandNearEdge } from '@/lib/vision/quality';
import { db } from '@/lib/db/dexie';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import { triggerHaptic } from '@/lib/utils/haptics';

const DEMO_SIGN_WORDS = ['I', 'NEED', 'DOCTOR', 'PAIN', 'FEVER', 'WATER', 'HELP', 'THANK-YOU'];

export function SignCameraPanel({
  open,
  onClose,
  onSentenceReady,
  onLandmarkFrame,
}: {
  open: boolean;
  onClose: () => void;
  onSentenceReady: (glossTokens: string[], sentence: string, confidence: number, source: 'knn' | 'onnx' | 'mock') => void;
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
  const knnRef = useRef<KNNRecognizer | null>(null);
  const onnxRef = useRef<OnnxRecognizer | null>(null);
  const mockRef = useRef<MockRecognizer>(new MockRecognizer());
  const smootherRef = useRef<RecognizerSmoother>(new RecognizerSmoother());
  const fpsMonitorRef = useRef<FpsMonitor>(new FpsMonitor());
  const windowRef = useRef<LandmarkFrame[]>([]);

  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [modelWarning, setModelWarning] = useState<string | null>(null);
  const [delegateInfo, setDelegateInfo] = useState<string>('Initializing...');
  const [fps, setFps] = useState<number>(0);
  const [lowLight, setLowLight] = useState(false);
  const [handMissing, setHandMissing] = useState(false);
  const [top3, setTop3] = useState<Guess[]>([]);
  const [repeatHint, setRepeatHint] = useState(false);
  const [sentenceTokens, setSentenceTokens] = useState<string[]>([]);
  const [activeSource, setActiveSource] = useState<'knn' | 'onnx' | 'mock'>('knn');

  const builtSentence = useMemo(
    () => buildSentenceFromGlosses(sentenceTokens, ttsLang),
    [sentenceTokens, ttsLang]
  );

  const commitWord = useCallback(
    (gloss: string) => {
      setSentenceTokens((prev) => [...prev, gloss]);
      setRepeatHint(false);
      triggerHaptic('confirm', hapticsEnabled);
    },
    [hapticsEnabled]
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pipelineRef.current?.dispose();
    pipelineRef.current = null;
  }, []);

  // Load KNN + custom signs from Dexie + optional ONNX model
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function setupRecognizers() {
      const knn = new KNNRecognizer();
      if (db) {
        try {
          const custom = await db.customSigns.toArray();
          for (const item of custom) {
            for (const seq of item.templates) {
              knn.addTemplate(item.gloss, seq);
            }
          }
        } catch {
          // Ignore Dexie read errors
        }
      }
      if (cancelled) return;
      knnRef.current = knn;

      const onnx = new OnnxRecognizer();
      const loadedOnnx = await onnx.tryLoad('isl');
      if (cancelled) return;
      onnxRef.current = onnx;
      if (loadedOnnx) {
        setActiveSource('onnx');
      }
    }

    void setupRecognizers();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Initialize camera + lazy MediaPipe Tasks
  const startCamera = useCallback(async () => {
    setPermissionError(null);
    setModelWarning(null);
    smootherRef.current.reset();
    windowRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 24, max: 24 },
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
        'Camera access denied or unavailable. Enable camera permissions in browser settings, or turn on Demo mode below.'
      );
      return;
    }

    const pipeline = new LazyMediaPipePipeline();
    pipelineRef.current = pipeline;
    const res = await pipeline.init();
    if (!res.ok) {
      setModelWarning(
        'Offline without cached MediaPipe models — use Demo mode chips or custom sign simulator below.'
      );
      setDelegateInfo('Fallback');
      return;
    }
    setDelegateInfo(`MediaPipe (${res.delegate})`);
  }, []);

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

  // Processing loop capped ~20fps
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    let lastInferMs = 0;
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
        ctx.fillStyle = '#34D399';
        for (const p of hand) {
          ctx.beginPath();
          ctx.arc((1 - (p[0] ?? 0)) * canvas.width, (p[1] ?? 0) * canvas.height, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = async (now: number) => {
      if (demoMode) {
        // Demo mode produces deterministic live predictions so presenter can show confidence gates anytime
        if (now - lastInferMs >= 320) {
          lastInferMs = now;
          const guesses = mockRef.current.predict(windowRef.current);
          setActiveSource('mock');
          const { smoothedTop3 } = smootherRef.current.update(guesses, now);
          setTop3(smoothedTop3);
        }
        rafId = requestAnimationFrame((t) => void tick(t));
        return;
      }

      const video = videoRef.current;
      const pipeline = pipelineRef.current;
      if (video && pipeline && now - lastInferMs >= 45) {
        lastInferMs = now;
        const stats = fpsMonitorRef.current.recordFrame(now);
        setFps(stats.fps);

        frameCounter += 1;
        if (frameCounter % 15 === 0 && lumaCanvasRef.current && video.readyState >= 2) {
          const luma = estimateFrameBrightness(video, lumaCanvasRef.current);
          setLowLight(luma < 45);
        }

        const bundle = pipeline.detectFrame(video, now, { downscaled: stats.downscaled });
        if (bundle) {
          drawOverlay(bundle.frame);
          onLandmarkFrame?.(bundle.frame);

          const nearEdgeOrMissing = isHandNearEdge(bundle.frame.hands);
          setHandMissing(nearEdgeOrMissing);

          if (bundle.frame.hands.length > 0) {
            windowRef.current.push(bundle.frame);
            if (windowRef.current.length > 14) windowRef.current.shift();

            let guesses: Guess[] = [];
            if (onnxRef.current?.isReady) {
              guesses = await onnxRef.current.predict(windowRef.current);
              setActiveSource('onnx');
            } else if (knnRef.current) {
              guesses = knnRef.current.predict(windowRef.current);
              setActiveSource('knn');
            }

            const { smoothedTop3, committed } = smootherRef.current.update(guesses, now);
            setTop3(smoothedTop3);

            if (committed?.action === 'auto_accept') {
              commitWord(committed.gloss);
            } else if (committed?.action === 'repeat') {
              setRepeatHint(true);
            }
          }
        }
      }

      rafId = requestAnimationFrame((t) => void tick(t));
    };

    rafId = requestAnimationFrame((t) => void tick(t));
    return () => cancelAnimationFrame(rafId);
  }, [open, demoMode, commitWord, onLandmarkFrame]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dict.signButton}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end justify-center"
    >
      <div className="w-full max-w-xl rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-h-[94dvh] overflow-y-auto space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {dict.signButton}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {demoMode ? 'Demo recognizer' : `${activeSource.toUpperCase()} · ${delegateInfo}`}
              {fps > 0 && !demoMode ? ` · ${fps} fps` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign camera"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video + Landmark Overlay */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-[240px] w-full flex items-center justify-center">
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
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100"
              />
              <canvas
                ref={overlayRef}
                width={320}
                height={240}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
            </>
          )}

          {/* Privacy note */}
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-950/75 text-slate-200">
            On-device video only
          </span>

          {/* Low light / Hand out of frame hints */}
          <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1.5 justify-center">
            {lowLight && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-slate-950 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" /> Low light — move near light
              </span>
            )}
            {handMissing && !demoMode && !permissionError && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900/85 text-amber-300">
                Center your hand in frame
              </span>
            )}
          </div>
        </div>

        {modelWarning && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{modelWarning}</span>
          </div>
        )}

        {/* Demo Mode Controls (explicitly visible) */}
        {demoMode && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-200">
              <span className="flex items-center gap-1">
                <Sparkles className="w-4 h-4" /> Demo mode active (tap a sign or advance)
              </span>
              <button
                type="button"
                onClick={() => {
                  mockRef.current.advanceScene();
                  setTop3(mockRef.current.predict([]));
                }}
                className="min-h-[48px] px-2.5 rounded-lg bg-amber-400 text-slate-950 font-bold"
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
                  className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-xs font-bold"
                >
                  +{w}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Top-3 Confidence Chips (Safety Gate: >=85% auto-accepts, 50-84% tap, <50% Repeat) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Top-3 guesses (≥85% auto-adds, 50–84% tap to confirm)</span>
            {repeatHint && (
              <span className="font-bold text-rose-600 dark:text-rose-400">
                {dict.pleaseRepeat}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {top3.length === 0 ? (
              <div className="col-span-3 text-center text-xs text-slate-500 py-2">
                Hold a sign steady for ~400 ms...
              </div>
            ) : (
              top3.map((g, idx) => (
                <button
                  key={`${g.gloss}-${idx}`}
                  type="button"
                  onClick={() => commitWord(g.gloss)}
                  className={`min-h-[48px] px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center ${
                    g.confidence >= 0.85
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : g.confidence >= 0.5
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-100'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  <span>{g.gloss}</span>
                  <span className="text-[10px] opacity-85">{Math.round(g.confidence * 100)}%</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Sentence Builder + Speak TTS */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 min-h-[32px] items-center">
              {sentenceTokens.length === 0 ? (
                <span className="text-xs text-slate-500">Signed words appear here...</span>
              ) : (
                sentenceTokens.map((t, i) => (
                  <span
                    key={`${t}-${i}`}
                    className="px-2 py-0.5 rounded-lg bg-indigo-700 text-white text-xs font-bold"
                  >
                    {t}
                  </span>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => setSentenceTokens((prev) => prev.slice(0, -1))}
              disabled={sentenceTokens.length === 0}
              aria-label="Remove last word"
              className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {builtSentence && (
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              &ldquo;{builtSentence}&rdquo; ({ttsLang})
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSentenceTokens([])}
              disabled={sentenceTokens.length === 0}
              className="min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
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
              className="min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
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
