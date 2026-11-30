'use client';

import React, { useEffect, useRef } from 'react';
import { Flag, HelpCircle, Play, Volume2 } from 'lucide-react';
import type { TranscriptMessage } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { formatGreeting, getDictionary, getUiStrings } from '@/lib/i18n';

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
  const userName = useMudraStore((s) => s.userName);
  const textScale = useMudraStore((s) => s.accessibility.textScale);
  const dict = getDictionary(uiLang);
  const ui = getUiStrings(uiLang);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const textSizeClass =
    textScale === 'xlarge' ? 'text-lg' : textScale === 'large' ? 'text-base' : 'text-[15px]';

  if (messages.length === 0) {
    return (
      <div className="text-center py-1.5 space-y-0.5">
        <p className="text-xs font-bold text-emerald-400">
          {formatGreeting(uiLang, userName)}
        </p>
        <p className="text-xs text-slate-400">{ui.tapToStart}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2" aria-live="polite">
      {messages.map((msg) => {
        const isHearing = msg.speaker === 'hearing';
        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isHearing ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-3xl px-4 py-2.5 border ${
                isHearing
                  ? 'bg-[#1A2233] text-white border-[#2E3C59] rounded-br-md'
                  : 'bg-[#12141A] text-slate-100 border-[#262B38] rounded-bl-md'
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-0.5">
                <span
                  className={`text-[11px] font-semibold tracking-wide ${
                    isHearing ? 'text-sky-300' : 'text-emerald-400'
                  }`}
                >
                  {isHearing ? ui.hearingLabel : ui.deafLabel}
                </span>
                <span className="text-[11px] text-slate-400">
                  {Math.round(msg.confidence * 100)}%
                </span>
              </div>

              <p className={`${textSizeClass} font-medium leading-snug text-white`}>
                {msg.normalizedText}
              </p>

              {msg.glossTokens.length > 0 && (
                <p className="mt-1 text-[11px] font-mono text-sky-300/90">
                  {msg.glossTokens.join(' ')}
                </p>
              )}

              <div className="mt-1.5 flex items-center gap-1 pt-1 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onReplaySign(msg)}
                  aria-label="Replay sign"
                  className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 text-slate-200 hover:bg-white/10"
                >
                  <Play className="w-3.5 h-3.5 text-sky-400" />
                  <span>{ui.signShort}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSpeakMessage(msg)}
                  aria-label="Speak aloud"
                  className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 text-slate-200 hover:bg-white/10"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDidntUnderstand(msg)}
                  aria-label={dict.didntUnderstand}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-amber-400 hover:bg-white/10"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                {onReportMessage && (
                  <button
                    type="button"
                    onClick={() => onReportMessage(msg)}
                    aria-label="Report wrong translation"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-white/10"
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
