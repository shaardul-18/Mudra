'use client';

import React from 'react';
import { Check, Globe, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/types';

export function LanguagePickerSheet({
  open,
  selected,
  onSelect,
  onClose,
}: {
  open: boolean;
  selected: LanguageCode;
  onSelect: (lang: LanguageCode) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose language"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white dark:bg-[#111827] border-t border-slate-200 dark:border-slate-800 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[80dvh] overflow-y-auto space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Language
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close language picker"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === selected;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  onSelect(lang.code);
                  onClose();
                }}
                className={`min-h-[52px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-500 text-indigo-900 dark:text-indigo-100'
                    : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <span className="text-sm font-bold">{lang.nativeName}</span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    {lang.name}
                  </span>
                </div>
                {active && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
