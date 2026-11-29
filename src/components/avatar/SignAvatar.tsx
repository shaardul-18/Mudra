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
      <div className="w-full h-[234px] bg-[#0F1117] flex items-center justify-center text-xs text-slate-400">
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
  paused = false,
}: {
  glossTokens: string[];
  captionText?: string;
  compact?: boolean;
  paused?: boolean;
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
    <div className="w-full rounded-3xl border border-[#232836] bg-[#12141A] shadow-lg overflow-hidden">
      {/* Large, Unobstructed 3D Signer Stage */}
      <div className="relative bg-[#0F1117]">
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
          paused={paused}
        />

        {/* Active Sign Pill (only shown when actively signing) */}
        {currentStep && (
          <div className="absolute top-3 right-3 pointer-events-none">
            <span className="px-3 py-1 rounded-full text-xs font-bold tracking-wide bg-sky-400 text-slate-950 shadow-md">
              {currentStep.isFingerspell ? `${currentStep.signKey}` : currentStep.signKey}
            </span>
          </div>
        )}
      </div>

      {/* Sleek Integrated Control Bar (never overlaps the avatar's hands) */}
      <div className="px-2.5 py-1.5 bg-[#12141A] border-t border-[#1D202A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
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
            className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-35"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={steps.length === 0}
            aria-label={isPlaying ? dict.pause : dict.play}
            className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-35"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowCaptions((c) => !c)}
            aria-label={dict.captions}
            aria-pressed={showCaptions}
            className={`min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center ${
              showCaptions ? 'text-sky-400' : 'text-slate-500'
            }`}
          >
            <Captions className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="flex items-center gap-0.5 rounded-full bg-[#090A0D] border border-[#262B38] p-0.5"
          role="group"
          aria-label={dict.speed}
        >
          {[0.75, 1.0, 1.25].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setAvatarSpeed(spd)}
              className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold transition-colors ${
                Math.abs(avatarSpeed - spd) < 0.05
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Gloss chips & Caption strip below the 3D viewport */}
      {showCaptions && (glossTokens.length > 0 || captionText) && (
        <div className="px-3.5 py-2.5 border-t border-[#222632] space-y-1.5 bg-[#12141A]">
          {captionText && (
            <p className="text-sm font-semibold text-white text-center leading-snug">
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
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide transition-colors ${
                      isActive
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1B1F29] text-slate-300 border border-[#2B3140]'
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
    </div>
  );
}
