'use client';

import React, { useState } from 'react';
import { Camera, FlipVertical2, Mic, MicOff, Volume2, X } from 'lucide-react';
import { SignAvatar } from '@/components/avatar/SignAvatar';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import { CONTEXT_PACKS } from '@/lib/packs/contextPacks';
import type { TranscriptMessage } from '@/types';

export function SplitScreenView({
  open,
  onClose,
  onStartMic,
  onOpenCamera,
  onQuickPhrase,
  latestMessage,
}: {
  open: boolean;
  onClose: () => void;
  onStartMic: () => void;
  onOpenCamera: () => void;
  onQuickPhrase: (text: string, speaker: 'hearing' | 'deaf') => void;
  latestMessage?: TranscriptMessage;
}) {
  const [flipTop180, setFlipTop180] = useState(true);
  const uiLang = useMudraStore((s) => s.uiLang);
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const contextPack = useMudraStore((s) => s.contextPack);
  const conversationState = useMudraStore((s) => s.conversationState);
  const activeGlossSequence = useMudraStore((s) => s.activeGlossSequence);

  const dict = getDictionary(uiLang);
  const pack = CONTEXT_PACKS[contextPack];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-100 dark:bg-slate-950 flex flex-col h-dvh">
      {/* Top Half: Deaf Signer Side (180° flippable for across-the-desk face-to-face) */}
      <section
        className={`flex-1 flex flex-col justify-between p-2.5 border-b-2 border-indigo-600 bg-white dark:bg-slate-900 overflow-y-auto transition-transform ${
          flipTop180 ? 'rotate-180' : ''
        }`}
        aria-label="Deaf signer half"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Deaf Signer (ISL)
          </span>
          <div className="flex items-center gap-1">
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

        <div className="flex items-center gap-2 pt-1.5">
          <button
            type="button"
            onClick={onOpenCamera}
            className="min-h-[48px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-4 h-4" />
            {dict.signButton}
          </button>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {pack.suggestedReplies.map((r) => {
              const txt = r.textByLang[ttsLang] ?? r.textByLang['en-IN'];
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onQuickPhrase(txt, 'deaf')}
                  className="min-h-[48px] px-3 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-xs font-semibold whitespace-nowrap"
                >
                  {txt}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Half: Hearing Person Side */}
      <section
        className="flex-1 flex flex-col justify-between p-2.5 bg-slate-50 dark:bg-slate-950 overflow-y-auto"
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

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-center space-y-1 my-1">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">
            Latest message ({latestMessage?.speaker === 'deaf' ? 'From Deaf Signer' : 'From Hearing'})
          </p>
          <p className="text-lg font-bold text-slate-900 dark:text-white">
            {latestMessage?.normalizedText ?? 'Ready for conversation'}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {pack.phrases.map((p) => {
              const txt = p.textByLang['en-IN'];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onQuickPhrase(txt, 'hearing')}
                  className="min-h-[48px] px-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-xs font-semibold whitespace-nowrap"
                >
                  {txt}
                </button>
              );
            })}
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
        </div>
      </section>
    </div>
  );
}
