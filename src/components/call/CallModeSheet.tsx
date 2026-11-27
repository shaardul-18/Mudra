'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, PhoneCall, X } from 'lucide-react';
import { generateRoomCode } from '@/lib/transport/roomTransport';

export function CallModeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [generatedCode] = useState(() => generateRoomCode());
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const link =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${generatedCode}`
      : `/join/${generatedCode}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start or join call"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-indigo-600" />
            Call Mode (No login required for guest)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close call sheet"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 p-3 space-y-2">
          <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
            New Room Code: <span className="font-mono text-base font-extrabold">{generatedCode}</span>
          </p>
          <p className="text-[11px] text-indigo-800 dark:text-indigo-300 break-all">{link}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(link).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="min-h-[48px] rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              {copied ? 'Copied link!' : 'Copy join link'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push(`/join/${generatedCode}`);
              }}
              className="min-h-[48px] rounded-xl bg-indigo-700 text-white text-xs font-bold"
            >
              Enter Room
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = joinCode.trim().toUpperCase();
            if (!clean) return;
            onClose();
            router.push(`/join/${clean}`);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Or enter 6-char room code"
            maxLength={12}
            className="flex-1 min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base uppercase font-mono"
          />
          <button
            type="submit"
            className="min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold"
          >
            Join
          </button>
        </form>
      </div>
    </div>
  );
}
