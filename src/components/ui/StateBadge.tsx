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
      classes: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    listening: {
      label: dict.states.listening,
      classes: 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700',
      icon: <Mic className="w-3.5 h-3.5 animate-pulse" />,
    },
    thinking: {
      label: dict.states.thinking,
      classes: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700',
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
    },
    signing: {
      label: dict.states.signing,
      classes: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700',
      icon: <Hand className="w-3.5 h-3.5" />,
    },
    speaking: {
      label: dict.states.speaking,
      classes: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-700',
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
