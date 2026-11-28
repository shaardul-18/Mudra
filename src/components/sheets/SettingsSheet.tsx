'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Columns2,
  Hand,
  HelpCircle,
  History,
  PhoneCall,
  Radio,
  X,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode, type ThemeMode } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';

export function SettingsSheet({
  open,
  onClose,
  onOpenOnboarding,
  onOpenSplit,
  onOpenCall,
}: {
  open: boolean;
  onClose: () => void;
  onOpenOnboarding?: () => void;
  onOpenSplit?: () => void;
  onOpenCall?: () => void;
}) {
  const inputLang = useMudraStore((s) => s.inputLang);
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const uiLang = useMudraStore((s) => s.uiLang);
  const handsFree = useMudraStore((s) => s.handsFree);
  const demoMode = useMudraStore((s) => s.demoMode);
  const accessibility = useMudraStore((s) => s.accessibility);
  const setLanguages = useMudraStore((s) => s.setLanguages);
  const setHandsFree = useMudraStore((s) => s.setHandsFree);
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
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[88dvh] overflow-y-auto space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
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

        {/* Modes & Tools (tucked cleanly out of the main screen) */}
        <div className="grid grid-cols-2 gap-2">
          {onOpenSplit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSplit();
              }}
              className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Columns2 className="w-4 h-4 text-indigo-600" />
              {dict.splitScreen}
            </button>
          )}
          {onOpenCall && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCall();
              }}
              className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <PhoneCall className="w-4 h-4 text-indigo-600" />
              {dict.callMode}
            </button>
          )}
          <Link
            href="/history"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <History className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            {dict.history}
          </Link>
          <Link
            href="/custom-signs"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Hand className="w-4 h-4 text-emerald-600" />
            Custom Signs
          </Link>
        </div>

        {/* Language selectors (Default English, shiftable to all 10 major Indian languages) */}
        <div className="space-y-3 pt-1">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {dict.inputLanguage}
            </span>
            <select
              value={inputLang}
              onChange={(e) => setLanguages({ inputLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white appearance-none"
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
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white appearance-none"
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
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white appearance-none"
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
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white appearance-none"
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
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white appearance-none"
            >
              <option value="normal">Normal</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </label>
        </div>

        {/* Toggles */}
        <div className="space-y-2 pt-1">
          <label className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Radio className="w-4 h-4 text-indigo-600" />
              Hands-free voice detection (auto start/stop)
            </span>
            <input
              type="checkbox"
              checked={handsFree}
              onChange={(e) => setHandsFree(e.target.checked)}
              className="w-5 h-5 accent-indigo-700"
            />
          </label>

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
              label: 'Low-bandwidth mode',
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
              className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer"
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
              className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <HelpCircle className="w-4 h-4 text-indigo-600" />
              App Guide
            </button>
          )}
          <Link
            href="/dashboard"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </Link>
        </div>
      </div>
    </div>
  );
}
