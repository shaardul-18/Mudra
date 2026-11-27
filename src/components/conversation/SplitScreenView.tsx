'use client';

import React, { useState } from 'react';
import { Camera, FlipVertical2, Mic, MicOff, Volume2, X } from 'lucide-react';
import { SignAvatar } from '@/components/avatar/SignAvatar';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import type { TranscriptMessage } from '@/types';

export function SplitScreenView({
  open,
  onClose,
  onStartMic,
  onOpenCamera,
  latestMessage,
}: {
  open: boolean;
  onClose: () => void;
  onStartMic: () => void;
  onOpenCamera: () => void;
  latestMessage?: TranscriptMessage;
}) {
  const [flipTop180, setFlipTop180] = useState(true);
  const uiLang = useMudraStore((s) => s.uiLang);
  const conversationState = useMudraStore((s) => s.conversationState);
  const activeGlossSequence = useMudraStore((s) => s.activeGlossSequence);

  const dict = getDictionary(uiLang);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-100 dark:bg-slate-950 flex flex-col h-dvh">
      {/* Top Half: Deaf Signer Side (180° flippable for face-to-face) */}
      <section
        className={`flex-1 flex flex-col justify-between p-3 border-b-2 border-indigo-600 bg-white dark:bg-slate-900 overflow-y-auto transition-transform ${
          flipTop180 ? 'rotate-180' : ''
        }`}
        aria-label="Deaf signer half"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Deaf Signer (ISL)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFlipTop180((f) => !f)}
              className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
            >
              <FlipVertical2 className="w-4 h-4" />
              {dict.flipTop}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit split screen"
              className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SignAvatar
          compact
          glossTokens={activeGlossSequence}
          captionText={latestMessage?.normalizedText}
        />

        <button
          type="button"
          onClick={onOpenCamera}
          className="w-full min-h-[52px] rounded-2xl bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2"
        >
          <Camera className="w-5 h-5" />
          {dict.signButton}
        </button>
      </section>

      {/* Bottom Half: Hearing Person Side */}
      <section
        className="flex-1 flex flex-col justify-between p-3 bg-slate-50 dark:bg-slate-950 overflow-y-auto"
        aria-label="Hearing speaker half"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            Hearing Speaker
          </span>
          {!flipTop180 && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold"
            >
              Exit Split
            </button>
          )}
        </div>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-center space-y-1 my-2">
          <p className="text-xs uppercase tracking-wider text-slate-400">
            {latestMessage?.speaker === 'deaf' ? 'From Deaf Signer' : 'Latest Message'}
          </p>
          <p className="text-xl font-bold text-slate-900 dark:text-white">
            {latestMessage?.normalizedText ?? 'Ready to listen'}
          </p>
        </div>

        <button
          type="button"
          onClick={onStartMic}
          className={`w-full min-h-[56px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 ${
            conversationState === 'listening'
              ? 'bg-rose-600 text-white'
              : 'bg-indigo-700 text-white'
          }`}
        >
          {conversationState === 'listening' ? (
            <>
              <MicOff className="w-5 h-5" />
              {dict.listeningButton}
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              <Volume2 className="w-4 h-4 opacity-80" />
              {dict.speakButton}
            </>
          )}
        </button>
      </section>
    </div>
  );
}
