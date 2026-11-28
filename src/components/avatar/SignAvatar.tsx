'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
      <div className="w-full h-[250px] bg-[#111827] flex items-center justify-center text-xs text-slate-400">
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
    <div className="w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
      {/* Unobstructed 3D Signer Viewport */}
      <div className="relative bg-[#111827]">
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

        <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-900/80 text-slate-300 border border-slate-700/60">
            3D ISL
          </span>
          {currentStep && (
            <span className="px-3 py-0.5 rounded-full text-xs font-bold tracking-wide bg-indigo-600 text-white shadow">
              {currentStep.isFingerspell ? `Spell: ${currentStep.signKey}` : currentStep.signKey}
            </span>
          )}
        </div>
      </div>

      {/* Gloss chips & Caption placed cleanly BELOW the 3D stage (never overlapping torso) */}
      {showCaptions && (glossTokens.length > 0 || captionText) && (
        <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2 bg-slate-50/70 dark:bg-[#0F172A]">
          {captionText && (
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 text-center leading-snug">
              {captionText}
            </p>
          )}
          {glossTokens.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {glossTokens.map((tok, idx) => {
                const isActive = currentStep?.tokenIndex === idx && isPlaying;
                return (
                  <span
                    key={`${tok}-${idx}`}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tok}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Minimalist Controls */}
      <div className="flex items-center justify-between gap-1 px-2 py-1 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-[#111827]">
        <div className="flex items-center gap-0.5 shrink-0">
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
            className="min-h-[44px] min-w-[44px] px-2 rounded-xl flex items-center justify-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">{dict.repeat}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={steps.length === 0}
            aria-label={isPlaying ? dict.pause : dict.play}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((c) => !c)}
            aria-label={dict.captions}
            aria-pressed={showCaptions}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center ${
              showCaptions ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Captions className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label={dict.speed}>
          {[0.75, 1.0, 1.25].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setAvatarSpeed(spd)}
              className={`min-h-[40px] px-2 rounded-xl text-[11px] font-semibold ${
                Math.abs(avatarSpeed - spd) < 0.05
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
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
