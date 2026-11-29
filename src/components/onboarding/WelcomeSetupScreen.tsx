'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Globe, User } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/types';
import { formatGreeting, getUiStrings } from '@/lib/i18n';
import { useMudraStore } from '@/store/useMudraStore';
import { MudraLogo } from '@/components/ui/MudraLogo';

export function WelcomeSetupScreen() {
  const uiLang = useMudraStore((s) => s.uiLang);
  const userName = useMudraStore((s) => s.userName);
  const setLanguages = useMudraStore((s) => s.setLanguages);
  const setUserProfile = useMudraStore((s) => s.setUserProfile);

  const [draftName, setDraftName] = useState(userName);
  const ui = getUiStrings(uiLang);
  const liveGreeting = formatGreeting(uiLang, draftName);

  const handleSelectLang = (code: LanguageCode) => {
    setLanguages({ uiLang: code, inputLang: code, ttsLang: code });
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setUserProfile({
      userName: draftName.trim(),
      language: uiLang,
      setupCompleted: true,
    });
  };

  return (
    <div className="min-h-dvh w-full bg-[#090A0D] text-slate-50 flex flex-col justify-between px-4 py-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <form
        onSubmit={handleContinue}
        className="w-full max-w-lg mx-auto my-auto space-y-5 rounded-3xl border border-[#232836] bg-[#12141A] p-4 sm:p-6 shadow-2xl"
      >
        {/* Header & Live Personalized Greeting */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MudraLogo className="w-9 h-9 shrink-0" />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">Mudra</h1>
              <p className="text-xs font-semibold text-emerald-400">{liveGreeting}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#181B23] border border-[#262B38] text-[11px] font-bold text-sky-300 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5" />
            11 Languages
          </span>
        </div>

        {/* Step 1: Select Layout & Voice Language */}
        <div className="space-y-2">
          <div>
            <h2 className="text-base font-bold text-white">{ui.chooseLanguageTitle}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{ui.chooseLanguageSubtitle}</p>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[255px] overflow-y-auto pr-0.5"
            role="radiogroup"
            aria-label={ui.chooseLanguageTitle}
          >
            {SUPPORTED_LANGUAGES.map((lang) => {
              const selected = lang.code === uiLang;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectLang(lang.code)}
                  className={`min-h-[48px] px-3 py-2 rounded-2xl border text-left transition-colors flex items-center justify-between gap-1.5 ${
                    selected
                      ? 'bg-sky-400/15 border-sky-400 text-white'
                      : 'bg-[#181B23] border-[#262B38] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-bold truncate">{lang.nativeName}</span>
                    <span className="block text-[11px] text-slate-400 truncate">{lang.name}</span>
                  </div>
                  {selected && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Enter Name */}
        <label className="block space-y-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-emerald-400" />
            {ui.yourNameLabel}
          </span>
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder={ui.yourNamePlaceholder}
            className="w-full min-h-[48px] px-3.5 rounded-2xl border border-[#262B38] bg-[#181B23] text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </label>

        {/* Live Greeting Preview + Continue */}
        <div className="space-y-2.5 pt-1">
          <div className="rounded-2xl bg-[#090A0D] border border-[#262B38] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Greeting</span>
            <span className="text-sm font-extrabold text-emerald-300 truncate">
              {liveGreeting}
            </span>
          </div>

          <button
            type="submit"
            className="w-full min-h-[52px] px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-[#042F2E] font-extrabold text-base flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <span>{ui.continueButton}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
