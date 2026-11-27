'use client';

import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { getDictionary } from '@/lib/i18n';
import { useMudraStore } from '@/store/useMudraStore';
import { saveWordCorrection } from '@/lib/db/dexie';

export function LowConfidenceEditor({
  onConfirm,
  onDismiss,
}: {
  onConfirm: (editedText: string) => void;
  onDismiss: () => void;
}) {
  const pending = useMudraStore((s) => s.pendingEdit);
  const uiLang = useMudraStore((s) => s.uiLang);
  const dict = getDictionary(uiLang);

  const [words, setWords] = useState<string[]>(() =>
    (pending?.rawText ?? '').split(/\s+/).filter(Boolean)
  );
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draftWord, setDraftWord] = useState('');

  if (!pending) return null;

  const originalWords = pending.rawText.split(/\s+/).filter(Boolean);

  const commitWordEdit = async (idx: number) => {
    const cleaned = draftWord.trim();
    if (!cleaned) {
      setEditingIdx(null);
      return;
    }
    const oldWord = originalWords[idx];
    if (oldWord && oldWord.toLowerCase() !== cleaned.toLowerCase()) {
      await saveWordCorrection(pending.language, oldWord, cleaned);
    }
    setWords((prev) => prev.map((w, i) => (i === idx ? cleaned : w)));
    setEditingIdx(null);
  };

  return (
    <div
      role="dialog"
      aria-label={dict.didYouMean}
      className="rounded-2xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/60 p-3 space-y-2.5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-amber-950 dark:text-amber-100">
            {dict.didYouMean}
          </p>
          <p className="text-xs text-amber-800 dark:text-amber-300">
            Confidence {Math.round(pending.confidence * 100)}% — tap any word to correct
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-amber-900 dark:text-amber-200 hover:bg-amber-200/50"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {words.map((word, idx) =>
          editingIdx === idx ? (
            <div key={idx} className="flex items-center gap-1">
              <input
                type="text"
                value={draftWord}
                onChange={(e) => setDraftWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void commitWordEdit(idx);
                }}
                autoFocus
                className="min-h-[48px] px-2.5 rounded-xl border border-indigo-500 bg-white dark:bg-slate-900 text-base text-slate-900 dark:text-white w-32"
              />
              <button
                type="button"
                onClick={() => void commitWordEdit(idx)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-indigo-700 text-white flex items-center justify-center"
                aria-label="Save word"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setEditingIdx(idx);
                setDraftWord(word);
              }}
              className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:border-indigo-500"
            >
              {word}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        onClick={() => onConfirm(words.join(' '))}
        className="w-full min-h-[48px] rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm flex items-center justify-center gap-2"
      >
        <Check className="w-4 h-4" />
        {dict.confirmEdit}
      </button>
    </div>
  );
}
