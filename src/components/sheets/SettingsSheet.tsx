'use client';

import React, { useEffect, useState } from 'react';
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
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import { isSupabaseConfigured } from '@/lib/db/supabase';
import { isPeerServerConfigured } from '@/lib/transport/peerAudio';

interface ServiceKeyStatus {
  groq: boolean;
  wispr: boolean;
  llm: boolean;
  supabase: boolean;
  peerjs: boolean;
}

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

  const [services, setServices] = useState<ServiceKeyStatus>({
    groq: false,
    wispr: false,
    llm: false,
    supabase: isSupabaseConfigured(),
    peerjs: isPeerServerConfigured(),
  });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { services?: Partial<ServiceKeyStatus> } | null) => {
        if (cancelled || !data?.services) return;
        setServices((prev) => ({ ...prev, ...data.services }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-[#12141A] border-t border-[#262B38] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[88dvh] overflow-y-auto space-y-4 shadow-2xl text-slate-100"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{dict.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-[#1B1F29]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modes & Tools */}
        <div className="grid grid-cols-2 gap-2">
          {onOpenSplit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSplit();
              }}
              className="min-h-[48px] px-3 rounded-2xl bg-[#181B23] border border-[#262B38] text-xs font-semibold flex items-center justify-center gap-2 hover:border-sky-400/50"
            >
              <Columns2 className="w-4 h-4 text-sky-400" />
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
              className="min-h-[48px] px-3 rounded-2xl bg-[#181B23] border border-[#262B38] text-xs font-semibold flex items-center justify-center gap-2 hover:border-sky-400/50"
            >
              <PhoneCall className="w-4 h-4 text-sky-400" />
              {dict.callMode}
            </button>
          )}
          <Link
            href="/history"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl bg-[#181B23] border border-[#262B38] text-xs font-semibold flex items-center justify-center gap-2 hover:border-sky-400/50"
          >
            <History className="w-4 h-4 text-slate-300" />
            {dict.history}
          </Link>
          <Link
            href="/custom-signs"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl bg-[#181B23] border border-[#262B38] text-xs font-semibold flex items-center justify-center gap-2 hover:border-emerald-400/50"
          >
            <Hand className="w-4 h-4 text-emerald-400" />
            Custom Signs
          </Link>
        </div>

        {/* Language & Text Size */}
        <div className="space-y-3 pt-1">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-400 mb-1">
              {dict.inputLanguage}
            </span>
            <select
              value={inputLang}
              onChange={(e) => setLanguages({ inputLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-[#262B38] bg-[#181B23] text-base text-white appearance-none"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-400 mb-1">
              {dict.ttsLanguage}
            </span>
            <select
              value={ttsLang}
              onChange={(e) => setLanguages({ ttsLang: e.target.value as LanguageCode })}
              className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-[#262B38] bg-[#181B23] text-base text-white appearance-none"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold text-slate-400 mb-1">
                {dict.uiLanguage}
              </span>
              <select
                value={uiLang}
                onChange={(e) => setLanguages({ uiLang: e.target.value as LanguageCode })}
                className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-[#262B38] bg-[#181B23] text-base text-white appearance-none"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-slate-400 mb-1">
                Text size
              </span>
              <select
                value={accessibility.textScale}
                onChange={(e) =>
                  updateAccessibility({
                    textScale: e.target.value as 'normal' | 'large' | 'xlarge',
                  })
                }
                className="w-full min-h-[48px] px-3 pr-8 rounded-2xl border border-[#262B38] bg-[#181B23] text-base text-white appearance-none"
              >
                <option value="normal">Normal</option>
                <option value="large">Large</option>
                <option value="xlarge">Extra Large</option>
              </select>
            </label>
          </div>
        </div>

        {/* Toggles (Always dark high-contrast — no unnecessary Theme/High-contrast toggle) */}
        <div className="space-y-2 pt-1">
          <label className="min-h-[48px] px-3 rounded-2xl border border-[#262B38] bg-[#181B23] flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm font-medium text-slate-100 flex items-center gap-2">
              <Radio className="w-4 h-4 text-sky-400" />
              Hands-free voice detection
            </span>
            <input
              type="checkbox"
              checked={handsFree}
              onChange={(e) => setHandsFree(e.target.checked)}
              className="w-5 h-5 accent-sky-400"
            />
          </label>

          {[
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
              className="min-h-[48px] px-3 rounded-2xl border border-[#262B38] bg-[#181B23] flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className="text-sm font-medium text-slate-100">{item.label}</span>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="w-5 h-5 accent-sky-400"
              />
            </label>
          ))}
        </div>

        {/* Optional Keyed Services Status & Local Fallbacks */}
        <div className="rounded-2xl border border-[#262B38] bg-[#181B23] p-3 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Optional Keys &amp; Local Fallbacks
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {[
              { name: 'Groq Whisper (STT)', ok: services.groq || services.wispr, fallback: 'Local mic' },
              { name: 'Gemini LLM', ok: services.llm, fallback: 'Offline rules' },
              { name: 'Supabase', ok: services.supabase, fallback: 'Local Dexie' },
              { name: 'PeerJS', ok: services.peerjs, fallback: 'Local sync' },
            ].map((svc) => (
              <div
                key={svc.name}
                className="px-2.5 py-1.5 rounded-xl bg-[#12141A] border border-[#262B38] flex flex-col"
              >
                <span className="font-semibold text-slate-200">{svc.name}</span>
                <span className={svc.ok ? 'text-emerald-400' : 'text-amber-300'}>
                  {svc.ok ? 'Configured' : `Key not set · ${svc.fallback}`}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOnboarding();
              }}
              className="min-h-[48px] px-3 rounded-2xl bg-[#181B23] border border-[#262B38] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <HelpCircle className="w-4 h-4 text-sky-400" />
              App Guide
            </button>
          )}
          <Link
            href="/dashboard"
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-2xl bg-sky-400/15 border border-sky-400/30 text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </Link>
        </div>
      </div>
    </div>
  );
}
