'use client';

import React, { useEffect, useRef } from 'react';
import { HelpCircle, Play, Volume2 } from 'lucide-react';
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
    textScale === 'xlarge' ? 'text-lg' : textScale === 'large' ? 'text-base' : 'text-sm';

  if (messages.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-sm text-slate-500 dark:text-slate-400">
        Tap <strong>{dict.speakButton}</strong> or type below to start. Try saying{' '}
        <span className="font-semibold text-indigo-700 dark:text-indigo-300">
          &ldquo;Where is your pain?&rdquo;
        </span>{' '}
        or <span className="font-semibold text-indigo-700 dark:text-indigo-300">&ldquo;आपका दर्द कहाँ है?&rdquo;</span>.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1" aria-live="polite">
      {messages.map((msg) => {
        const isHearing = msg.speaker === 'hearing';
        return (
          <div
            key={msg.id}
            className={`rounded-2xl p-3 border ${
              isHearing
                ? 'bg-indigo-50/70 border-indigo-200 dark:bg-indigo-950/40 dark:border-indigo-800'
                : 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {isHearing ? 'Hearing' : 'Deaf (ISL)'} · {msg.provider}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {Math.round(msg.confidence * 100)}%
              </span>
            </div>

            <p className={`${textSizeClass} font-medium text-slate-900 dark:text-white leading-snug`}>
              {msg.normalizedText}
            </p>

            {msg.glossTokens.length > 0 && (
              <p className="mt-1 text-xs font-mono text-indigo-800 dark:text-indigo-300">
                GLOSS: {msg.glossTokens.join(' ')}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onReplaySign(msg)}
                className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-100"
              >
                <Play className="w-3.5 h-3.5" />
                Sign
              </button>
              <button
                type="button"
                onClick={() => onSpeakMessage(msg)}
                className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-100"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Speak
              </button>
              <button
                type="button"
                onClick={() => onDidntUnderstand(msg)}
                className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {dict.didntUnderstand}
              </button>
              {onReportMessage && (
                <button
                  type="button"
                  onClick={() => onReportMessage(msg)}
                  className="min-h-[48px] px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-rose-600"
                >
                  Report
                </button>
              )}
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
