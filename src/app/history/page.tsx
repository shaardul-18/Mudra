'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, FileText, RefreshCw, Search, Trash2 } from 'lucide-react';
import { db, type ConversationRecord } from '@/lib/db/dexie';
import { isSupabaseConfigured } from '@/lib/db/supabase';
import { syncLocalDataToSupabase } from '@/lib/db/sync';
import { buildTranscriptPdfBlob, downloadBlob, formatConversationAsText } from '@/lib/utils/export';
import type { TranscriptMessage } from '@/types';

interface ConversationWithMessages {
  conv: ConversationRecord;
  messages: TranscriptMessage[];
}

export default function HistoryPage() {
  const [items, setItems] = useState<ConversationWithMessages[]>([]);
  const [query, setQuery] = useState('');
  const [syncNote, setSyncNote] = useState<string>(() =>
    isSupabaseConfigured()
      ? 'Supabase ready · Sync available'
      : 'Supabase key not set · Running in local IndexedDB mode'
  );

  const loadHistory = useCallback(async () => {
    if (!db) return;
    const convs = await db.conversations.orderBy('updatedAt').reverse().toArray();
    const joined = await Promise.all(
      convs.map(async (conv) => {
        const msgs = await db!.messages.where('conversationId').equals(conv.id).sortBy('createdAt');
        return { conv, messages: msgs };
      })
    );
    setItems(joined);
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      ({ conv, messages }) =>
        conv.contextPack.toLowerCase().includes(q) ||
        messages.some(
          (m) =>
            m.normalizedText.toLowerCase().includes(q) ||
            m.glossTokens.join(' ').toLowerCase().includes(q)
        )
    );
  }, [items, query]);

  const handleDelete = async (convId: string) => {
    if (!db) return;
    await db.messages.where('conversationId').equals(convId).delete();
    await db.conversations.delete(convId);
    await loadHistory();
  };

  const handleSync = async () => {
    const res = await syncLocalDataToSupabase();
    setSyncNote(
      res.mode === 'supabase'
        ? `Synced ${res.syncedCount} items to Supabase`
        : 'Supabase key not set or offline — kept safely in IndexedDB'
    );
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-8">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <Link
            href="/"
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center gap-1.5 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <h1 className="text-base font-bold">Conversation History</h1>
          <button
            type="button"
            onClick={() => void handleSync()}
            className="min-h-[48px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 text-xs font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3 pt-3 space-y-3">
        <p className="text-xs text-slate-500">{syncNote}</p>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transcripts, glosses, or context..."
            className="w-full min-h-[48px] pl-9 pr-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500">
            No saved conversations yet. Start talking or signing on the home screen.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(({ conv, messages }) => (
              <div
                key={conv.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      {conv.contextPack} · {conv.inputLang} → {conv.ttsLang}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(conv.updatedAt).toLocaleString()} · {messages.length} turns
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(conv.id)}
                    aria-label="Delete conversation"
                    className="min-h-[48px] min-w-[48px] rounded-xl text-rose-600 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1 text-xs text-slate-700 dark:text-slate-200 max-h-32 overflow-y-auto">
                  {messages.map((m) => (
                    <p key={m.id}>
                      <strong>{m.speaker === 'hearing' ? 'Hearing' : 'Deaf'}:</strong>{' '}
                      {m.normalizedText}{' '}
                      {m.glossTokens.length > 0 && (
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">
                          [{m.glossTokens.join(' ')}]
                        </span>
                      )}
                    </p>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const txt = formatConversationAsText(conv.id, messages);
                      downloadBlob(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `mudra-${conv.id.slice(0, 6)}.txt`);
                    }}
                    className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    Export TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pdf = buildTranscriptPdfBlob(conv.id, messages);
                      downloadBlob(pdf, `mudra-${conv.id.slice(0, 6)}.pdf`);
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Export PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
