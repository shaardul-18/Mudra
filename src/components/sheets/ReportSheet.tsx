'use client';

import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import type { TranscriptMessage } from '@/types';
import { db, saveWordCorrection } from '@/lib/db/dexie';
import { textToGloss } from '@/lib/gloss/rules';
import { useMudraStore } from '@/store/useMudraStore';

export function ReportSheet({
  message,
  onClose,
  onSubmitted,
}: {
  message: TranscriptMessage | null;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const updateMessageCorrection = useMudraStore((s) => s.updateMessageCorrection);
  const [corrected, setCorrected] = useState(message?.normalizedText ?? '');
  const [consentToShare, setConsentToShare] = useState(false);

  if (!message) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = corrected.trim();
    if (!clean) return;

    const newGloss = textToGloss(clean).glossTokens;
    updateMessageCorrection(message.id, clean, newGloss);

    if (db) {
      await db.reports.put({
        id: `rep-${Date.now()}`,
        messageId: message.id,
        original: message.rawText,
        output: message.glossTokens.join(' ') || message.normalizedText,
        language: message.language,
        confidence: message.confidence,
        correctedValue: clean,
        consentToShare,
        createdAt: Date.now(),
      });

      await db.analyticsEvents.put({
        id: `evt-${Date.now()}`,
        type: 'report',
        language: message.language,
        confidence: message.confidence,
        wasCorrected: true,
        isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
        createdAt: Date.now(),
      });

      // Feed local single-word overrides when length matches
      const origWords = message.rawText.trim().split(/\s+/);
      const corrWords = clean.split(/\s+/);
      if (origWords.length === corrWords.length) {
        for (let i = 0; i < origWords.length; i++) {
          if (origWords[i]!.toLowerCase() !== corrWords[i]!.toLowerCase()) {
            await saveWordCorrection(message.language, origWords[i]!, corrWords[i]!);
          }
        }
      }
    }

    onSubmitted();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Report wrong translation"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-600" />
            Report wrong translation
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report sheet"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-2.5 text-xs space-y-1">
          <p>
            <strong>Original:</strong> {message.rawText}
          </p>
          <p>
            <strong>Output:</strong> {message.glossTokens.join(' ') || message.normalizedText}
          </p>
          <p>
            <strong>Language:</strong> {message.language} ·{' '}
            <strong>Confidence:</strong> {Math.round(message.confidence * 100)}%
          </p>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold mb-1">Correct translation / text</span>
          <input
            type="text"
            value={corrected}
            onChange={(e) => setCorrected(e.target.value)}
            required
            className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base"
          />
        </label>

        <label className="min-h-[48px] flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={consentToShare}
            onChange={(e) => setConsentToShare(e.target.checked)}
            className="w-5 h-5 accent-indigo-700"
          />
          <span>
            Allow syncing anonymized text correction (never audio or video) to improve future accuracy
          </span>
        </label>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-sm"
        >
          Save correction locally
        </button>
      </form>
    </div>
  );
}
