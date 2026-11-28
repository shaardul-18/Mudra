'use client';

import React, { useEffect, useState } from 'react';
import { MudraLogo } from './MudraLogo';

export function SplashLoader() {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => {
      t1 = setTimeout(() => setPhase('fading'), 1100);
      t2 = setTimeout(() => setPhase('done'), 1450);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      aria-label="Loading Mudra"
      className={`fixed inset-0 z-[100] bg-[#090A0D] flex flex-col items-center justify-center px-6 transition-opacity duration-300 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <span className="absolute w-28 h-28 rounded-full border border-sky-400/20 animate-ping" />
        <span className="absolute w-24 h-24 rounded-full border border-emerald-400/25" />
        <div className="relative p-3 rounded-3xl bg-[#12141A] border border-[#262B38] shadow-2xl">
          <MudraLogo className="w-14 h-14" />
        </div>
      </div>

      <h1 className="mt-6 text-2xl font-bold tracking-tight text-white">Mudra</h1>
      <p className="mt-1 text-xs font-medium tracking-wide text-slate-400">
        Giving hands a voice
      </p>

      <div className="mt-7 w-40 h-1 rounded-full bg-[#1B1F29] overflow-hidden">
        <div className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 rounded-full animate-[mudraLoad_0.95s_ease-out_forwards]" />
      </div>
    </div>
  );
}
