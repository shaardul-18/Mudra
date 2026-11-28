'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, MessageSquare, PhoneCall, Volume2, AlertTriangle } from 'lucide-react';
import { EMERGENCY_PHRASES } from '@/lib/packs/emergencyPhrases';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/types';
import { useMudraStore } from '@/store/useMudraStore';
import { SignAvatar } from '@/components/avatar/SignAvatar';
import { speakText } from '@/lib/tts/speaker';
import { triggerHaptic } from '@/lib/utils/haptics';

export default function EmergencyPage() {
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const setLanguages = useMudraStore((s) => s.setLanguages);
  const hapticsEnabled = useMudraStore((s) => s.accessibility.hapticsEnabled);

  const [selectedLang, setSelectedLang] = useState<LanguageCode>(ttsLang);
  const [activeGloss, setActiveGloss] = useState<string[]>(['I', 'NEED', 'DOCTOR']);
  const [activeCaption, setActiveCaption] = useState<string>(
    EMERGENCY_PHRASES[0]!.textByLang[ttsLang] ?? EMERGENCY_PHRASES[0]!.textByLang['en-IN']
  );
  const [mapsLink, setMapsLink] = useState<string>('');
  const [locStatus, setLocStatus] = useState<string>('Location optional (tap to attach GPS)');

  useEffect(() => {
    setSelectedLang(ttsLang);
  }, [ttsLang]);

  const requestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocStatus('Geolocation unavailable on this device');
      return;
    }
    setLocStatus('Getting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        setMapsLink(`https://maps.google.com/?q=${lat},${lng}`);
        setLocStatus(`Attached: ${lat}, ${lng}`);
      },
      () => {
        setLocStatus('Location permission denied — SMS will send without map link');
      },
      { timeout: 6000 }
    );
  };

  const smsBody = encodeURIComponent(
    `EMERGENCY (Mudra): ${activeCaption}${mapsLink ? ` Location: ${mapsLink}` : ''}`
  );

  return (
    <div className="min-h-dvh bg-rose-50/60 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-8">
      <header className="sticky top-0 z-20 bg-rose-700 text-white px-3 py-2.5 pt-[calc(0.6rem+env(safe-area-inset-top))] shadow">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <Link
            href="/"
            className="min-h-[48px] px-3 rounded-xl bg-rose-800/80 flex items-center gap-1.5 text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <h1 className="text-sm sm:text-base font-extrabold tracking-wide uppercase truncate">
            Emergency Aid
          </h1>
          <select
            aria-label="Emergency language"
            value={selectedLang}
            onChange={(e) => {
              const lang = e.target.value as LanguageCode;
              setSelectedLang(lang);
              setLanguages({ ttsLang: lang });
            }}
            className="min-h-[48px] px-3 rounded-xl bg-rose-800 text-white text-xs font-bold border border-rose-500 appearance-none"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.shortLabel} · {l.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-3 pt-3 space-y-3">
        {/* Call 112 & Prefilled SMS */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href="tel:112"
            className="min-h-[60px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow"
          >
            <PhoneCall className="w-5 h-5" />
            Call 112
          </a>
          <a
            href={`sms:?body=${smsBody}`}
            className="min-h-[60px] rounded-2xl bg-slate-900 dark:bg-indigo-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow"
          >
            <MessageSquare className="w-5 h-5" />
            Prefilled SMS
          </a>
        </div>

        {/* Honest Web SMS notice + GPS Location attach */}
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/50 dark:border-amber-700 p-3 text-xs space-y-2">
          <p className="flex items-start gap-2 text-amber-950 dark:text-amber-100">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Honest web limitation:</strong> A web app/PWA cannot send an SMS silently in the background. Tapping <strong>Prefilled SMS</strong> opens your phone&apos;s SMS app with the message and location ready for you to press Send.
            </span>
          </p>
          <button
            type="button"
            onClick={requestLocation}
            className="min-h-[48px] w-full px-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 font-semibold flex items-center justify-center gap-2"
          >
            <MapPin className="w-4 h-4 text-rose-600" />
            <span>{locStatus}</span>
          </button>
        </div>

        {/* Avatar signing the active emergency phrase */}
        <SignAvatar compact glossTokens={activeGloss} captionText={activeCaption} />

        {/* 6 Large Offline Emergency Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EMERGENCY_PHRASES.map((item) => {
            const text = item.textByLang[selectedLang] ?? item.textByLang['en-IN'];
            const enFallback = item.textByLang['en-IN'];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveGloss(item.gloss);
                  setActiveCaption(text);
                  triggerHaptic('alert', hapticsEnabled);
                  speakText(text, selectedLang);
                }}
                className="min-h-[64px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-rose-200 dark:border-rose-800 hover:border-rose-500 text-left flex items-center justify-between gap-2 shadow-sm"
              >
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {text}
                  </p>
                  {selectedLang !== 'en-IN' && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {enFallback}
                    </p>
                  )}
                </div>
                <Volume2 className="w-5 h-5 text-rose-600 shrink-0" />
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
