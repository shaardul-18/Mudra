'use client';

import React from 'react';
import Link from 'next/link';
import { BarChart3, HelpCircle, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode, type ThemeMode } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';

export function SettingsSheet({
  open,
  onClose,
  onOpenOnboarding,
}: {
  open: boolean;
  onClose: () => void;
  onOpenOnboarding?: () => void;
}) {
  const inputLang = useMudraStore((s) => s.inputLang);
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const uiLang = useMudraStore((s) => s.uiLang);
  const demoMode = useMudraStore((s) => s.demoMode);
  const accessibility = useMudraStore((s) => s.accessibility);
  const setLanguages = useMudraStore((s) => s.setLanguages);
  const setDemoMode = useMudraStore((s) => s.setDemoMode);
  const updateAccessibility = useMudraStore((s) => s.updateAccessibility);
  const dict = getDictionary(uiLang);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto absolute left-1/2 -translate-x-1/2 top-2.5" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{dict.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language selectors (independent Input, TTS, UI) */}
        <div className="space-y-3">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {dict.inputLanguage}
            </span>
            <select
              value={inputLang}
              onChange={(e) => setLanguages({ inputLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {dict.ttsLanguage}
            </span>
            <select
              value={ttsLang}
              onChange={(e) => setLanguages({ ttsLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {dict.uiLanguage}
            </span>
            <select
              value={uiLang}
              onChange={(e) => setLanguages({ uiLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Theme & Text Scale */}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Theme
            </span>
            <select
              value={accessibility.theme}
              onChange={(e) => updateAccessibility({ theme: e.target.value as ThemeMode })}
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Text size
            </span>
            <select
              value={accessibility.textScale}
              onChange={(e) =>
                updateAccessibility({
                  textScale: e.target.value as 'normal' | 'large' | 'xlarge',
                })
              }
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
            >
              <option value="normal">Normal</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </label>
        </div>

        {/* Toggles */}
        <div className="space-y-2 pt-1">
          {[
            {
              label: 'High contrast',
              checked: accessibility.highContrast,
              onChange: (v: boolean) => updateAccessibility({ highContrast: v }),
            },
            {
              label: 'Reduced motion',
              checked: accessibility.reducedMotion,
              onChange: (v: boolean) => updateAccessibility({ reducedMotion: v }),
            },
            {
              label: 'Vibration & screen flash alerts',
              checked: accessibility.hapticsEnabled,
              onChange: (v: boolean) =>
                updateAccessibility({ hapticsEnabled: v, screenFlashEnabled: v }),
            },
            {
              label: 'Low-bandwidth mode (landmarks only, audio/video off)',
              checked: accessibility.lowBandwidth,
              onChange: (v: boolean) => updateAccessibility({ lowBandwidth: v }),
            },
            {
              label: 'Demo mode (synthetic sign guesses)',
              checked: demoMode,
              onChange: (v: boolean) => setDemoMode(v),
            },
          ].map((item) => (
            <label
              key={item.label}
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {item.label}
              </span>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="w-5 h-5 accent-indigo-700"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOnboarding();
              }}
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <HelpCircle className="w-4 h-4 text-indigo-600" />
              App Guide
            </button>
          )}
          <Link
            href="/dashboard"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </Link>
        </div>
      </div>
    </div>
  );
}
