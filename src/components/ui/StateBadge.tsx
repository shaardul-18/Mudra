'use client';

import React from 'react';
import { CheckCircle2, Hand, Loader2, Mic, Volume2 } from 'lucide-react';
import type { ConversationState } from '@/types';
import { getDictionary } from '@/lib/i18n';
import { useMudraStore } from '@/store/useMudraStore';

export function StateBadge({ state }: { state: ConversationState }) {
  const uiLang = useMudraStore((s) => s.uiLang);
  const dict = getDictionary(uiLang);

  const config: Record<
    ConversationState,
    { label: string; classes: string; icon: React.ReactNode }
  > = {
    idle: {
      label: dict.states.idle,
      classes:
        'bg-white text-slate-700 border-slate-200 dark:bg-[#171B21] dark:text-slate-200 dark:border-slate-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />,
    },
    listening: {
      label: dict.states.listening,
      classes:
        'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
      icon: <Mic className="w-3.5 h-3.5" />,
    },
    thinking: {
      label: dict.states.thinking,
      classes:
        'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
    },
    signing: {
      label: dict.states.signing,
      classes:
        'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
      icon: <Hand className="w-3.5 h-3.5" />,
    },
    speaking: {
      label: dict.states.speaking,
      classes:
        'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
      icon: <Volume2 className="w-3.5 h-3.5" />,
    },
  };

  const item = config[state];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${item.classes}`}
    >
      {item.icon}
      <span>{item.label}</span>
    </span>
  );
}
