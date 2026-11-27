'use client';

import React, { useEffect, useRef } from 'react';
import { Flag, HelpCircle, Play, Volume2 } from 'lucide-react';
import type { TranscriptMessage } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';

export function TranscriptList({
  messages,
  onReplaySign,
  onSpeakMessage,
  onDidntUnderstand,
  onReportMessage,
}: {
  messages: TranscriptMessage[];
  onReplaySign: (msg: TranscriptMessage) => void;
  onSpeakMessage: (msg: TranscriptMessage) => void;
  onDidntUnderstand: (msg: TranscriptMessage) => void;
  onReportMessage?: (msg: TranscriptMessage) => void;
}) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const uiLang = useMudraStore((s) => s.uiLang);
  const textScale = useMudraStore((s) => s.accessibility.textScale);
  const dict = getDictionary(uiLang);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const textSizeClass =
    textScale === 'xlarge' ? 'text-lg' : textScale === 'large' ? 'text-base' : 'text-[15px]';

  if (messages.length === 0) {
    return (
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-4 py-5 text-center text-sm text-slate-500 dark:text-slate-400">
        Tap <span className="font-semibold text-indigo-700 dark:text-indigo-300">Speak</span> or{' '}
        <span className="font-semibold text-emerald-700 dark:text-emerald-300">Sign</span> below to start a conversation.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 max-h-[260px] overflow-y-auto px-0.5" aria-live="polite">
      {messages.map((msg) => {
        const isHearing = msg.speaker === 'hearing';
        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isHearing ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-3xl px-4 py-3 shadow-sm border ${
                isHearing
                  ? 'bg-indigo-700 text-white border-indigo-700 rounded-br-md'
                  : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800 rounded-bl-md'
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-1">
                <span
                  className={`text-[11px] font-semibold tracking-wide ${
                    isHearing ? 'text-indigo-100' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isHearing ? 'Hearing' : 'Deaf (ISL)'}
                </span>
                <span
                  className={`text-[11px] ${
                    isHearing ? 'text-indigo-200' : 'text-slate-400'
                  }`}
                >
                  {Math.round(msg.confidence * 100)}%
                </span>
              </div>

              <p className={`${textSizeClass} font-medium leading-snug`}>
                {msg.normalizedText}
              </p>

              {msg.glossTokens.length > 0 && (
                <p
                  className={`mt-1 text-[11px] font-mono ${
                    isHearing ? 'text-indigo-200' : 'text-indigo-600 dark:text-indigo-300'
                  }`}
                >
                  {msg.glossTokens.join(' ')}
                </p>
              )}

              <div className="mt-2 flex items-center gap-1 pt-1 border-t border-white/15 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onReplaySign(msg)}
                  aria-label="Replay sign"
                  className={`min-h-[48px] min-w-[48px] px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 ${
                    isHearing
                      ? 'hover:bg-indigo-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Sign</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSpeakMessage(msg)}
                  aria-label="Speak aloud"
                  className={`min-h-[48px] min-w-[48px] px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 ${
                    isHearing
                      ? 'hover:bg-indigo-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDidntUnderstand(msg)}
                  aria-label={dict.didntUnderstand}
                  className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center ${
                    isHearing
                      ? 'hover:bg-indigo-600 text-amber-200'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                {onReportMessage && (
                  <button
                    type="button"
                    onClick={() => onReportMessage(msg)}
                    aria-label="Report wrong translation"
                    className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center ${
                      isHearing
                        ? 'hover:bg-indigo-600 text-indigo-200'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
