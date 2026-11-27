'use client';

import React, { useState } from 'react';
import { Camera, Hand, Mic, ArrowRight, X } from 'lucide-react';
import { useMudraStore } from '@/store/useMudraStore';

const SLIDES = [
  {
    icon: <Mic className="w-10 h-10 text-indigo-600" />,
    title: '1. Speak or Type in 11 Languages',
    desc: 'Tap the giant Mic button (or switch on Hands-Free). Hindi, English, Hinglish, and regional languages convert to ISL glosses.',
  },
  {
    icon: <Hand className="w-10 h-10 text-emerald-600" />,
    title: '2. 2D Avatar Signs with Captions',
    desc: 'Mudra signs every phrase using on-device keyframes and procedural A–Z / 0–9 fingerspelling at your chosen speed.',
  },
  {
    icon: <Camera className="w-10 h-10 text-sky-600" />,
    title: '3. Sign Camera Speaks Aloud',
    desc: 'Point the front camera to sign. Guesses ≥85% auto-add; 50–84% let you tap to confirm; below 50% asks to repeat.',
  },
];

export function OnboardingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const reducedMotion = useMudraStore((s) => s.accessibility.reducedMotion);

  if (!open) return null;

  const slide = SLIDES[step]!;
  const isLast = step === SLIDES.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How Mudra works"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 text-center"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className={`mx-auto w-20 h-20 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center ${
            reducedMotion ? '' : 'animate-pulse'
          }`}
        >
          {slide.icon}
        </div>

        <div className="space-y-1.5 px-2">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{slide.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{slide.desc}</p>
        </div>

        <div className="flex items-center justify-center gap-2">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                i === step ? 'w-6 bg-indigo-700' : 'w-2 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isLast) {
              onClose();
            } else {
              setStep((s) => s + 1);
            }
          }}
          className="w-full min-h-[52px] rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-sm flex items-center justify-center gap-2"
        >
          {isLast ? 'Start Communicating' : 'Next'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
