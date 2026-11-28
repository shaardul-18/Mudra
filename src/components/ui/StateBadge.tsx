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
      classes: 'bg-[#12141A] text-slate-200 border-[#262B38]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
    },
    listening: {
      label: dict.states.listening,
      classes: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
      icon: <Mic className="w-3.5 h-3.5 text-rose-400" />,
    },
    thinking: {
      label: dict.states.thinking,
      classes: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />,
    },
    signing: {
      label: dict.states.signing,
      classes: 'bg-sky-400/15 text-sky-200 border-sky-400/40',
      icon: <Hand className="w-3.5 h-3.5 text-sky-400" />,
    },
    speaking: {
      label: dict.states.speaking,
      classes: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
      icon: <Volume2 className="w-3.5 h-3.5 text-emerald-400" />,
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
