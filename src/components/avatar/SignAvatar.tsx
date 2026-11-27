'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Captions } from 'lucide-react';
import { expandTokenForAvatar } from '@/lib/gloss/rules';
import { loadSignAsset } from '@/lib/avatar/loader';
import { buildNeutralPose, sampleAssetAtTime } from '@/lib/avatar/fingerspeller';
import type { LandmarkFrame, SignKeyframeAsset } from '@/types';
import { getDictionary } from '@/lib/i18n';
import { useMudraStore } from '@/store/useMudraStore';

interface TimelineStep {
  tokenIndex: number;
  displayWord: string;
  signKey: string;
  isFingerspell: boolean;
  asset: SignKeyframeAsset;
  durationMs: number;
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // index
  [0, 9], [9, 10], [10, 11], [11, 12],  // middle
  [0, 13], [13, 14], [14, 15], [15, 16],// ring
  [0, 17], [17, 18], [18, 19], [19, 20],// pinky
  [5, 9], [9, 13], [13, 17],            // palm bridge
];

const POSE_CONNECTIONS: Array<[number, number]> = [
  [3, 4],   // shoulders
  [3, 5], [5, 7], // left arm
  [4, 6], [6, 8], // right arm
  [3, 9], [4, 10], [9, 10], // torso
];

function drawSkeletonFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: LandmarkFrame,
  highContrast: boolean
) {
  ctx.clearRect(0, 0, w, h);

  // Subtle backdrop grid/frame
  ctx.fillStyle = highContrast ? '#000000' : '#0F172A';
  ctx.fillRect(0, 0, w, h);

  const pose = frame.pose && frame.pose.length >= 11 ? frame.pose : buildNeutralPose();

  // Draw head circle centered on nose landmark [0]
  const nose = pose[0] ?? [0.5, 0.2, 0];
  ctx.strokeStyle = highContrast ? '#FFFFFF' : '#94A3B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(nose[0]! * w, nose[1]! * h, Math.min(w, h) * 0.085, 0, Math.PI * 2);
  ctx.stroke();

  // Draw neck
  const ls = pose[3]!;
  const rs = pose[4]!;
  const neckX = ((ls[0]! + rs[0]!) / 2) * w;
  const neckY = ((ls[1]! + rs[1]!) / 2) * h;
  ctx.beginPath();
  ctx.moveTo(nose[0]! * w, nose[1]! * h + Math.min(w, h) * 0.085);
  ctx.lineTo(neckX, neckY);
  ctx.stroke();

  // Upper body lines
  ctx.strokeStyle = highContrast ? '#E2E8F0' : '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [a, b] of POSE_CONNECTIONS) {
    const pa = pose[a];
    const pb = pose[b];
    if (!pa || !pb) continue;
    ctx.beginPath();
    ctx.moveTo(pa[0]! * w, pa[1]! * h);
    ctx.lineTo(pb[0]! * w, pb[1]! * h);
    ctx.stroke();
  }

  // Draw hands (21 landmarks each)
  frame.hands.forEach((hand, handIdx) => {
    if (hand.length < 21) return;
    ctx.strokeStyle = handIdx === 0 ? (highContrast ? '#FACC15' : '#818CF8') : '#38BDF8';
    ctx.lineWidth = 3;

    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = hand[a];
      const pb = hand[b];
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa[0]! * w, pa[1]! * h);
      ctx.lineTo(pb[0]! * w, pb[1]! * h);
      ctx.stroke();
    }

    ctx.fillStyle = handIdx === 0 ? '#FFFFFF' : '#BAE6FD';
    for (let i = 0; i < hand.length; i++) {
      const p = hand[i]!;
      const radius = i === 0 ? 4.5 : i % 4 === 0 ? 3.8 : 2.5;
      ctx.beginPath();
      ctx.arc(p[0]! * w, p[1]! * h, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function SignAvatar({
  glossTokens,
  captionText,
  compact = false,
}: {
  glossTokens: string[];
  captionText?: string;
  compact?: boolean;
}) {
  const uiLang = useMudraStore((s) => s.uiLang);
  const avatarSpeed = useMudraStore((s) => s.avatarSpeed);
  const setAvatarSpeed = useMudraStore((s) => s.setAvatarSpeed);
  const playbackNonce = useMudraStore((s) => s.playbackNonce);
  const setConversationState = useMudraStore((s) => s.setConversationState);
  const highContrast = useMudraStore((s) => s.accessibility.highContrast);
  const reducedMotion = useMudraStore((s) => s.accessibility.reducedMotion);
  const dict = getDictionary(uiLang);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [steps, setSteps] = useState<TimelineStep[]>([]);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [localReplay, setLocalReplay] = useState(0);

  const hasDemoData = useMemo(
    () => steps.some((s) => s.asset.demoData),
    [steps]
  );

  // Lazy-load keyframe JSON assets whenever glossTokens changes
  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      if (glossTokens.length === 0) {
        setSteps([]);
        setIsPlaying(false);
        return;
      }

      const expanded: Array<{ tokenIndex: number; displayWord: string; signKey: string; isFingerspell: boolean }> = [];
      glossTokens.forEach((tok, idx) => {
        const parts = expandTokenForAvatar(tok);
        for (const p of parts) {
          expanded.push({
            tokenIndex: idx,
            displayWord: tok,
            signKey: p.signKey,
            isFingerspell: p.isFingerspell,
          });
        }
      });

      const loaded = await Promise.all(
        expanded.map(async (item) => {
          const asset = await loadSignAsset(item.signKey);
          const lastT = asset.frames[asset.frames.length - 1]?.t ?? 700;
          return {
            ...item,
            asset,
            durationMs: Math.max(550, lastT + 140),
          };
        })
      );

      if (cancelled) return;
      setSteps(loaded);
      setActiveStepIdx(0);
      setIsPlaying(loaded.length > 0);
    }

    prepare();
    return () => {
      cancelled = true;
    };
  }, [glossTokens, playbackNonce]);

  // Playback animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (steps.length === 0) {
      drawSkeletonFrame(ctx, canvas.width, canvas.height, { t: 0, hands: [], pose: buildNeutralPose() }, highContrast);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let stepIdx = activeStepIdx < steps.length ? activeStepIdx : 0;
    let elapsedInStep = 0;

    if (!isPlaying) {
      const current = steps[stepIdx] ?? steps[0]!;
      const frame = sampleAssetAtTime(current.asset, reducedMotion ? 240 : 180);
      drawSkeletonFrame(ctx, canvas.width, canvas.height, frame, highContrast);
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs) * avatarSpeed;
      lastTs = now;
      elapsedInStep += dt;

      const current = steps[stepIdx];
      if (!current) {
        setIsPlaying(false);
        setConversationState('idle');
        return;
      }

      if (elapsedInStep >= current.durationMs) {
        elapsedInStep = 0;
        stepIdx += 1;
        if (stepIdx >= steps.length) {
          setActiveStepIdx(steps.length - 1);
          setIsPlaying(false);
          setConversationState('idle');
          return;
        }
        setActiveStepIdx(stepIdx);
      }

      const stepNow = steps[stepIdx]!;
      const sampleTime = reducedMotion ? Math.min(260, stepNow.durationMs / 2) : elapsedInStep;
      const frame = sampleAssetAtTime(stepNow.asset, sampleTime);
      drawSkeletonFrame(ctx, canvas.width, canvas.height, frame, highContrast);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [steps, isPlaying, avatarSpeed, localReplay, highContrast, reducedMotion, activeStepIdx, setConversationState]);

  const currentStep = steps[activeStepIdx];

  return (
    <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="relative bg-slate-950 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={360}
          height={compact ? 200 : 250}
          aria-label="2D ISL Sign Language Avatar"
          className="w-full h-auto max-h-[260px] object-contain"
        />

        {/* Top overlay badges */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
          {hasDemoData && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/90 text-slate-950">
              {dict.demoDataNote}
            </span>
          )}
          {currentStep && (
            <span className="ml-auto px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide bg-indigo-600 text-white shadow">
              {currentStep.isFingerspell ? `FS: ${currentStep.signKey}` : currentStep.signKey}
            </span>
          )}
        </div>

        {/* Gloss pill strip with active word highlighted */}
        {showCaptions && glossTokens.length > 0 && (
          <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/80 backdrop-blur-sm rounded-xl px-2.5 py-1.5">
            {glossTokens.map((tok, idx) => {
              const isActive = currentStep?.tokenIndex === idx && isPlaying;
              return (
                <span
                  key={`${tok}-${idx}`}
                  className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-indigo-500 text-white ring-2 ring-indigo-300'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {tok}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Caption sentence + accessible controls (>=48px touch targets) */}
      {showCaptions && captionText && (
        <div className="px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 text-center">
          {captionText}
        </div>
      )}

      <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveStepIdx(0);
              setIsPlaying(steps.length > 0);
              setLocalReplay((n) => n + 1);
              if (steps.length > 0) setConversationState('signing');
            }}
            disabled={steps.length === 0}
            aria-label={dict.repeat}
            className="min-h-[48px] min-w-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">{dict.repeat}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={steps.length === 0}
            aria-label={isPlaying ? dict.pause : dict.play}
            className="min-h-[48px] min-w-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span className="hidden sm:inline">{isPlaying ? dict.pause : dict.play}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((c) => !c)}
            aria-label={dict.captions}
            aria-pressed={showCaptions}
            className={`min-h-[48px] min-w-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-medium ${
              showCaptions
                ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60'
                : 'text-slate-500'
            }`}
          >
            <Captions className="w-4 h-4" />
          </button>
        </div>

        {/* Speed 0.5x - 1.5x (default 0.75x) */}
        <div className="flex items-center gap-1" role="group" aria-label={dict.speed}>
          {[0.5, 0.75, 1.0, 1.25, 1.5].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setAvatarSpeed(spd)}
              className={`min-h-[48px] px-2 rounded-lg text-xs font-semibold ${
                Math.abs(avatarSpeed - spd) < 0.05
                  ? 'bg-indigo-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
