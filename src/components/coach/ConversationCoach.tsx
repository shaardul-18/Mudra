'use client';

import React, { useMemo, useState } from 'react';
import { Lightbulb, Play, X } from 'lucide-react';
import type { TranscriptMessage } from '@/types';

const SIGN_HINTS: Record<string, string> = {
  PAIN: 'Tap index fingers toward each other near the area of discomfort.',
  DOCTOR: 'Tap two fingers of your right hand onto your left wrist pulse.',
  WATER: 'Form a W with three fingers and bring to your chin.',
  HELP: 'Rest a thumbs-up fist on your flat palm and lift upward.',
  THANK: 'Touch fingers to chin and move hand forward politely.',
  'THANK-YOU': 'Touch fingers to chin and move hand forward politely.',
  HELLO: 'Open palm wave outward near forehead/shoulder.',
  FEVER: 'Place back of open hand gently against forehead.',
  WAIT: 'Hold both open palms forward at chest level.',
  WHERE: 'Hold index finger upright and wave side to side.',
};

export function ConversationCoach({
  messages,
  onPlaySign,
}: {
  messages: TranscriptMessage[];
  onPlaySign: (token: string) => void;
}) {
  const [dismissedAtCount, setDismissedAtCount] = useState<number>(0);

  const count = messages.length;
  const shouldShow = count > 0 && count % 3 === 0 && dismissedAtCount !== count;

  const tip = useMemo(() => {
    if (!shouldShow) return null;
    const recent = [...messages].reverse().slice(0, 3);
    for (const m of recent) {
      for (const tok of m.glossTokens) {
        const clean = tok.replace(/\?$/, '');
        if (SIGN_HINTS[clean]) {
          return { gloss: clean, hint: SIGN_HINTS[clean]! };
        }
      }
    }
    return {
      gloss: 'THANK-YOU',
      hint: SIGN_HINTS['THANK-YOU']!,
    };
  }, [messages, shouldShow]);

  if (!tip) return null;

  return (
    <div
      role="note"
      aria-label="Conversation sign micro-tip"
      className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/90 dark:bg-indigo-950/60 px-3 py-2.5 flex items-center justify-between gap-2"
    >
      <div className="flex items-start gap-2 min-w-0">
        <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-800 dark:text-slate-100">
          <p className="font-bold">
            Quick sign tip: <span className="text-indigo-700 dark:text-indigo-300">{tip.gloss}</span>
          </p>
          <p className="opacity-85">{tip.hint}</p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onPlaySign(tip.gloss)}
          className="min-h-[48px] px-3 rounded-xl bg-indigo-700 text-white text-xs font-bold flex items-center gap-1"
        >
          <Play className="w-3.5 h-3.5" />
          Watch
        </button>
        <button
          type="button"
          onClick={() => setDismissedAtCount(count)}
          aria-label="Dismiss tip"
          className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
