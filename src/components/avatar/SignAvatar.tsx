'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Captions, Pause, Play, RotateCcw } from 'lucide-react';
import { expandTokenForAvatar } from '@/lib/gloss/rules';
import { loadSignAsset } from '@/lib/avatar/loader';
import { buildSign3DAnimation, type Sign3DAnimation } from '@/lib/avatar/pose3d';
import { getDictionary } from '@/lib/i18n';
import { useMudraStore } from '@/store/useMudraStore';

const SignAvatar3D = dynamic(
  () => import('./SignAvatar3D').then((m) => m.SignAvatar3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[300px] bg-slate-900 flex items-center justify-center text-xs text-slate-400">
        Loading 3D signer...
      </div>
    ),
  }
);

interface Timeline3DStep {
  tokenIndex: number;
  displayWord: string;
  signKey: string;
  isFingerspell: boolean;
  anim: Sign3DAnimation;
  durationMs: number;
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
  const reducedMotion = useMudraStore((s) => s.accessibility.reducedMotion);
  const dict = getDictionary(uiLang);

  const [steps, setSteps] = useState<Timeline3DStep[]>([]);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [localReplay, setLocalReplay] = useState(0);

  const hasDemoData = useMemo(() => steps.some((s) => s.anim.isDemoData), [steps]);

  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      if (glossTokens.length === 0) {
        setSteps([]);
        setIsPlaying(false);
        return;
      }

      const expanded: Array<{
        tokenIndex: number;
        displayWord: string;
        signKey: string;
        isFingerspell: boolean;
        isQuestion: boolean;
      }> = [];

      glossTokens.forEach((tok, idx) => {
        const isQuestion = /\?$/.test(tok) || ['WHERE', 'WHAT', 'WHO', 'WHEN', 'WHY', 'HOW'].includes(tok);
        const parts = expandTokenForAvatar(tok);
        for (const p of parts) {
          expanded.push({
            tokenIndex: idx,
            displayWord: tok,
            signKey: p.signKey,
            isFingerspell: p.isFingerspell,
            isQuestion,
          });
        }
      });

      const loaded = await Promise.all(
        expanded.map(async (item) => {
          const asset = item.isFingerspell ? undefined : await loadSignAsset(item.signKey);
          const anim = buildSign3DAnimation(item.signKey, asset, item.isQuestion);
          const lastT = anim.keyframes[anim.keyframes.length - 1]?.t ?? 650;
          return {
            tokenIndex: item.tokenIndex,
            displayWord: item.displayWord,
            signKey: item.signKey,
            isFingerspell: item.isFingerspell,
            anim,
            durationMs: Math.max(580, lastT + 220),
          };
        })
      );

      if (cancelled) return;
      setSteps(loaded);
      setActiveStepIdx(0);
      setIsPlaying(loaded.length > 0);
    }

    void prepare();
    return () => {
      cancelled = true;
    };
  }, [glossTokens, playbackNonce]);

  const handleComplete = useCallback(() => {
    setIsPlaying(false);
    setConversationState('idle');
  }, [setConversationState]);

  const currentStep = steps[activeStepIdx];

  return (
    <div className="w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="relative bg-slate-900">
        <SignAvatar3D
          steps={steps}
          activeStepIdx={activeStepIdx}
          isPlaying={isPlaying}
          avatarSpeed={avatarSpeed}
          reducedMotion={reducedMotion}
          replayNonce={localReplay + playbackNonce}
          onStepChange={setActiveStepIdx}
          onPlaybackComplete={handleComplete}
          compact={compact}
        />

        {/* Minimalist overlay tags */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          {hasDemoData && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-950/75 text-amber-300 backdrop-blur-sm">
              3D ISL
            </span>
          )}
          {currentStep && (
            <span className="ml-auto px-3 py-1 rounded-full text-xs font-bold tracking-wide bg-indigo-600 text-white shadow">
              {currentStep.isFingerspell ? `Spell: ${currentStep.signKey}` : currentStep.signKey}
            </span>
          )}
        </div>

        {/* Highlighted gloss pills */}
        {showCaptions && glossTokens.length > 0 && (
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/75 backdrop-blur-md rounded-2xl px-3 py-2 pointer-events-none">
            {glossTokens.map((tok, idx) => {
              const isActive = currentStep?.tokenIndex === idx && isPlaying;
              return (
                <span
                  key={`${tok}-${idx}`}
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive ? 'bg-indigo-500 text-white' : 'bg-slate-800/90 text-slate-200'
                  }`}
                >
                  {tok}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Caption text */}
      {showCaptions && captionText && (
        <div className="px-4 py-2.5 text-base font-medium text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 text-center">
          {captionText}
        </div>
      )}

      {/* Clean minimalist playback controls */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50/80 dark:bg-slate-900">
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
            className="min-h-[48px] min-w-[48px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{dict.repeat}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={steps.length === 0}
            aria-label={isPlaying ? dict.pause : dict.play}
            className="min-h-[48px] min-w-[48px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((c) => !c)}
            aria-label={dict.captions}
            aria-pressed={showCaptions}
            className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center ${
              showCaptions ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-400'
            }`}
          >
            <Captions className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label={dict.speed}>
          {[0.75, 1.0, 1.25].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setAvatarSpeed(spd)}
              className={`min-h-[48px] px-2.5 rounded-xl text-xs font-semibold ${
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
