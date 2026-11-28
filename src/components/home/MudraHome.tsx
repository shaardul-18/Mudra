'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  ChevronDown,
  Globe,
  Mic,
  MicOff,
  Send,
  Settings,
  ShieldAlert,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useMudraStore } from '@/store/useMudraStore';
import { getDictionary } from '@/lib/i18n';
import { MudraLogo } from '@/components/ui/MudraLogo';
import { StateBadge } from '@/components/ui/StateBadge';
import { SignAvatar } from '@/components/avatar/SignAvatar';
import { TranscriptList } from '@/components/conversation/TranscriptList';
import { LowConfidenceEditor } from '@/components/conversation/LowConfidenceEditor';
import { SettingsSheet } from '@/components/sheets/SettingsSheet';
import { LanguagePickerSheet } from '@/components/sheets/LanguagePickerSheet';
import { ReportSheet } from '@/components/sheets/ReportSheet';
import { SplitScreenView } from '@/components/conversation/SplitScreenView';
import { CallModeSheet } from '@/components/call/CallModeSheet';
import { ConversationCoach } from '@/components/coach/ConversationCoach';
import { OnboardingSheet } from '@/components/onboarding/OnboardingSheet';
import { LOW_SPEECH_CONFIDENCE_THRESHOLD, speechManager } from '@/lib/speech/manager';
import { parseVoiceCommand } from '@/lib/speech/commands';
import { VoiceActivityMonitor } from '@/lib/speech/vad';
import { normalizeTranscript } from '@/lib/nlp/normalize';
import { toGlossWithOptionalRefinement } from '@/lib/gloss';
import { getWordCorrectionMap } from '@/lib/db/dexie';
import { hasVoiceForLanguage, speakText } from '@/lib/tts/speaker';
import { triggerHaptic } from '@/lib/utils/haptics';
import { acquireWakeLock, releaseWakeLock } from '@/lib/utils/wakelock';
import { SUPPORTED_LANGUAGES, type LanguageCode, type ProviderId, type TranscriptMessage } from '@/types';

const SignCameraPanel = dynamic(
  () => import('@/components/camera/SignCameraPanel').then((m) => m.SignCameraPanel),
  { ssr: false }
);

export function MudraHome() {
  const router = useRouter();
  const {
    conversationState,
    messages,
    inputLang,
    ttsLang,
    uiLang,
    handsFree,
    activeProviderLabel,
    demoMode,
    avatarSpeed,
    activeGlossSequence,
    statusBanner,
    flashColor,
    voiceMissingWarning,
    noticeAccepted,
    pendingEdit,
    accessibility,
    setConversationState,
    setLanguages,
    setHandsFree,
    setActiveProvider,
    setAvatarSpeed,
    playGlossSequence,
    addMessage,
    startNewConversation,
    setStatusBanner,
    setVoiceMissingWarning,
    acceptNotice,
    setPendingEdit,
  } = useMudraStore();

  const dict = useMemo(() => getDictionary(uiLang), [uiLang]);
  const activeLangMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === inputLang) ?? SUPPORTED_LANGUAGES[1]!,
    [inputLang]
  );

  const [typedText, setTypedText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [voiceMode, setVoiceMode] = useState<'auto' | 'whisper'>('auto');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [reportingMessage, setReportingMessage] = useState<TranscriptMessage | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const vadRef = useRef<VoiceActivityMonitor | null>(null);
  const isListeningRef = useRef(false);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('mudra_notice_accepted') === '1') {
      acceptNotice();
    }
  }, [acceptNotice]);

  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark =
      accessibility.theme === 'dark' || (accessibility.theme === 'system' && prefersDark);
    root.classList.toggle('dark', useDark);
    root.classList.toggle('high-contrast', accessibility.highContrast);
  }, [accessibility.theme, accessibility.highContrast]);

  useEffect(() => {
    speechManager.resolveBestProvider().then((p) => {
      setActiveProvider(p.id, p.label);
    });
    const checkVoices = () => setVoiceMissingWarning(!hasVoiceForLanguage(ttsLang));
    checkVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', checkVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', checkVoices);
    }
  }, [ttsLang, setActiveProvider, setVoiceMissingWarning]);

  useEffect(() => {
    if (messages.length > 0 || conversationState !== 'idle') {
      void acquireWakeLock();
    } else {
      void releaseWakeLock();
    }
    return () => {
      void releaseWakeLock();
    };
  }, [messages.length, conversationState]);

  const notifyBothSides = useCallback(
    (visualText: string, spokenText: string, flash: 'indigo' | 'amber' | 'rose' = 'indigo') => {
      setStatusBanner(visualText, flash);
      triggerHaptic(flash === 'rose' ? 'alert' : 'confirm', accessibility.hapticsEnabled);
      const res = speakText(spokenText, ttsLang);
      setVoiceMissingWarning(res.voiceMissing);
      setTimeout(() => {
        setStatusBanner(null, null);
      }, 3200);
    },
    [accessibility.hapticsEnabled, setStatusBanner, setVoiceMissingWarning, ttsLang]
  );

  const processHearingUtterance = useCallback(
    async (rawText: string, confidence: number, provider: ProviderId, langOverride?: LanguageCode) => {
      const activeLang = langOverride ?? inputLang;
      const trimmed = rawText.trim();
      if (!trimmed) {
        setConversationState('idle');
        return;
      }

      const cmd = parseVoiceCommand(trimmed);
      if (cmd) {
        if (cmd.type === 'repeat') {
          if (activeGlossSequence.length > 0) {
            playGlossSequence([...activeGlossSequence]);
            notifyBothSides('Repeating sign', 'Repeating', 'indigo');
          }
          return;
        }
        if (cmd.type === 'slower') {
          setAvatarSpeed(Math.max(0.5, avatarSpeed - 0.25));
          notifyBothSides('Speed slower', 'Slower', 'indigo');
          return;
        }
        if (cmd.type === 'faster') {
          setAvatarSpeed(Math.min(1.5, avatarSpeed + 0.25));
          notifyBothSides('Speed faster', 'Faster', 'indigo');
          return;
        }
        if (cmd.type === 'new_conversation') {
          startNewConversation();
          notifyBothSides('New conversation', 'New conversation', 'indigo');
          return;
        }
        if (cmd.type === 'didnt_understand') {
          notifyBothSides(dict.pleaseRepeat, dict.pleaseRepeat, 'amber');
          return;
        }
        if (cmd.type === 'switch_language') {
          setLanguages({ inputLang: cmd.language, ttsLang: cmd.language });
          notifyBothSides(`Switched to ${cmd.language}`, 'Switched language', 'indigo');
          return;
        }
        if (cmd.type === 'emergency') {
          notifyBothSides('Opening emergency screen', 'Emergency', 'rose');
          router.push('/emergency');
          return;
        }
      }

      if (confidence < LOW_SPEECH_CONFIDENCE_THRESHOLD) {
        setPendingEdit({
          rawText: trimmed,
          confidence,
          provider,
          language: activeLang,
        });
        setConversationState('idle');
        notifyBothSides(dict.didYouMean, dict.didYouMean, 'amber');
        return;
      }

      setConversationState('thinking');
      const savedCorrections = await getWordCorrectionMap(activeLang);
      const norm = await normalizeTranscript(trimmed, activeLang, savedCorrections);
      const gloss = await toGlossWithOptionalRefinement(norm.englishPivot || norm.normalizedText);

      addMessage({
        speaker: 'hearing',
        rawText: trimmed,
        normalizedText: norm.normalizedText,
        glossTokens: gloss.glossTokens,
        language: activeLang,
        confidence,
        provider,
        needsConfirmation: false,
        wasCorrected: false,
      });

      triggerHaptic('confirm', accessibility.hapticsEnabled);
      if (gloss.glossTokens.length > 0) {
        playGlossSequence(gloss.glossTokens);
      } else {
        setConversationState('idle');
      }
    },
    [
      accessibility.hapticsEnabled,
      activeGlossSequence,
      addMessage,
      avatarSpeed,
      dict.didYouMean,
      dict.pleaseRepeat,
      inputLang,
      notifyBothSides,
      playGlossSequence,
      router,
      setAvatarSpeed,
      setConversationState,
      setLanguages,
      setPendingEdit,
      startNewConversation,
    ]
  );

  const startVoiceCapture = useCallback(async () => {
    if (isListeningRef.current) {
      speechManager.stop();
      isListeningRef.current = false;
      setMicLevel(0);
      setConversationState('thinking');
      return;
    }

    isListeningRef.current = true;
    setConversationState('listening');
    setInterimText('');
    triggerHaptic('tap', accessibility.hapticsEnabled);

    const selected = await speechManager.startListening(inputLang, {
      onProviderSelected: (id, label) => setActiveProvider(id, label),
      onLevel: (rms) => setMicLevel(rms),
      onPartial: (ev) => {
        setInterimText(ev.text);
      },
      onFinal: (ev) => {
        isListeningRef.current = false;
        setMicLevel(0);
        setInterimText('');
        void processHearingUtterance(ev.text, ev.confidence, ev.provider);
      },
      onError: (err) => {
        isListeningRef.current = false;
        setMicLevel(0);
        setInterimText('');
        setConversationState('idle');
        if (err.code === 'permission-denied') {
          notifyBothSides(
            'Mic blocked — allow microphone access in your browser bar',
            'Please allow microphone',
            'rose'
          );
        } else if (err.code === 'no-speech') {
          if (speechManager.voiceEngineMode === 'auto') {
            setActiveProvider('webspeech', speechManager.localWhisper.label);
            setVoiceMode('whisper');
            speechManager.setVoiceEngineMode('whisper');
          }
          notifyBothSides(
            err.message || 'Switched to Mic Recorder (Whisper). Tap Speak again.',
            dict.pleaseRepeat,
            'amber'
          );
        } else if (err.code !== 'aborted') {
          notifyBothSides(err.message || 'Please type or try speaking again', dict.pleaseRepeat, 'amber');
        }
      },
    });

    if (selected === 'typed') {
      isListeningRef.current = false;
      setMicLevel(0);
      setConversationState('idle');
    }
  }, [
    accessibility.hapticsEnabled,
    dict.pleaseRepeat,
    inputLang,
    notifyBothSides,
    processHearingUtterance,
    setActiveProvider,
    setConversationState,
  ]);

  useEffect(() => {
    if (!handsFree) {
      vadRef.current?.stop();
      vadRef.current = null;
      return;
    }

    const vad = new VoiceActivityMonitor();
    vadRef.current = vad;
    void vad.start({
      onSpeechStart: () => {
        if (!isListeningRef.current) {
          void startVoiceCapture();
        }
      },
      onSpeechEnd: () => {
        if (isListeningRef.current) {
          speechManager.stop();
          isListeningRef.current = false;
        }
      },
      onLevel: (rms) => setMicLevel(Math.min(1, rms * 5)),
      onError: () => {
        setHandsFree(false);
        notifyBothSides('Hands-free mic unavailable', 'Microphone unavailable', 'amber');
      },
    });

    return () => {
      vad.stop();
    };
  }, [handsFree, notifyBothSides, setHandsFree, startVoiceCapture]);

  const handleTypedSubmit = (textToSubmit: string) => {
    const clean = textToSubmit.trim();
    if (!clean) return;
    setTypedText('');
    setActiveProvider('typed', 'Typed');
    speechManager.submitTyped(clean, (ev) => {
      void processHearingUtterance(ev.text, ev.confidence, 'typed');
    });
  };

  const latestMessage = messages[messages.length - 1];

  return (
    <div
      className={`min-h-dvh w-full max-w-[100vw] overflow-x-hidden flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors ${
        flashColor === 'amber' && accessibility.screenFlashEnabled
          ? 'ring-4 ring-inset ring-amber-400'
          : flashColor === 'rose' && accessibility.screenFlashEnabled
            ? 'ring-4 ring-inset ring-rose-500'
            : ''
      }`}
    >
      {/* Responsive Minimalist Header — Mudra logo & full name never clipped even at 320px */}
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <MudraLogo className="w-8 h-8 shrink-0" />
            <div className="shrink-0">
              <h1 className="text-base font-bold leading-tight whitespace-nowrap text-slate-900 dark:text-white">
                Mudra
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 leading-none">
                {dict.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-slate-800 text-amber-300">
                <WifiOff className="w-3 h-3" />
              </span>
            )}
            {demoMode && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">
                Demo
              </span>
            )}

            {/* Custom Language Sheet Trigger (replaces ugly native <select> arrow box) */}
            <button
              type="button"
              onClick={() => setLangPickerOpen(true)}
              aria-label="Choose language"
              className="min-h-[48px] px-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 whitespace-nowrap hover:border-indigo-400"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{activeLangMeta.shortLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
            </button>

            <Link
              href="/emergency"
              aria-label={dict.emergency}
              className="min-h-[48px] min-w-[48px] px-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 flex items-center justify-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{dict.emergency}</span>
            </Link>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={dict.settings}
              className="min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-3 py-3 space-y-3 pb-4">
        {/* Clean Single-Line Status & Voice Engine Pill */}
        <div className="flex items-center justify-between gap-2">
          <StateBadge state={conversationState} />
          <button
            type="button"
            onClick={() => {
              const next = voiceMode === 'auto' ? 'whisper' : 'auto';
              setVoiceMode(next);
              speechManager.setVoiceEngineMode(next);
              void speechManager.resolveBestProvider().then((p) => {
                setActiveProvider(p.id, p.label);
              });
            }}
            className="min-h-[40px] px-3 rounded-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap hover:border-indigo-400"
          >
            {voiceMode === 'whisper' ? 'Mic: Whisper' : `Mic: ${activeProviderLabel}`}
          </button>
        </div>

        {/* One-time notice */}
        {!noticeAccepted && (
          <div
            role="region"
            aria-label={dict.noticeTitle}
            className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/80 dark:bg-indigo-950/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <p className="text-xs text-indigo-950 dark:text-indigo-200 leading-relaxed">
              {dict.noticeBody}
            </p>
            <button
              type="button"
              onClick={acceptNotice}
              className="min-h-[48px] px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold shrink-0"
            >
              {dict.acceptNotice}
            </button>
          </div>
        )}

        {/* Missing TTS voice warning */}
        {voiceMissingWarning && (
          <div
            role="status"
            className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-3 py-2 text-xs text-amber-950 dark:text-amber-200 flex items-center gap-2"
          >
            <VolumeX className="w-4 h-4 shrink-0" />
            <span>{dict.voiceMissing}</span>
          </div>
        )}

        {/* Spoken + visual confirmation banner */}
        {statusBanner && (
          <div
            role="alert"
            className="rounded-2xl bg-slate-900 text-white dark:bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-center shadow"
          >
            {statusBanner}
          </div>
        )}

        {/* Live Microphone Waveform & Interim Speech / Whisper Progress */}
        {(conversationState === 'listening' || Boolean(interimText)) && (
          <div className="rounded-2xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3.5 py-2.5 space-y-1.5">
            {conversationState === 'listening' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-indigo-800 dark:text-indigo-200">
                  Listening ({activeLangMeta.shortLabel}) — tap Stop when done
                </span>
                <div className="flex items-end gap-1 h-4 shrink-0" aria-hidden="true">
                  {[0.3, 0.6, 1, 0.7, 0.4].map((scale, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-75"
                      style={{ height: `${Math.max(20, Math.min(100, micLevel * 100 * scale))}%` }}
                    />
                  ))}
                </div>
              </div>
            )}
            {interimText && (
              <p className="text-sm font-medium text-indigo-950 dark:text-white break-words">
                {interimText}
              </p>
            )}
          </div>
        )}

        {/* Low confidence editable transcript */}
        {pendingEdit && (
          <LowConfidenceEditor
            onConfirm={(corrected) => {
              const p = pendingEdit;
              setPendingEdit(null);
              void processHearingUtterance(corrected, 1.0, p.provider, p.language);
            }}
            onDismiss={() => setPendingEdit(null)}
          />
        )}

        {/* 3D Articulated ISL Signer */}
        <SignAvatar
          glossTokens={activeGlossSequence}
          captionText={latestMessage?.normalizedText}
        />

        {/* Conversation Coach (every 3rd exchange) */}
        <ConversationCoach
          messages={messages}
          onPlaySign={(gloss) => playGlossSequence([gloss])}
        />

        {/* Clean Live Transcript */}
        <TranscriptList
          messages={messages}
          onReplaySign={(msg) => playGlossSequence(msg.glossTokens)}
          onSpeakMessage={(msg) => {
            setConversationState('speaking');
            const res = speakText(msg.normalizedText, ttsLang, {
              onEnd: () => setConversationState('idle'),
            });
            setVoiceMissingWarning(res.voiceMissing);
          }}
          onDidntUnderstand={() => {
            notifyBothSides(dict.pleaseRepeat, dict.pleaseRepeat, 'amber');
          }}
          onReportMessage={(msg) => setReportingMessage(msg)}
        />
      </main>

      {/* Bottom Thumb Zone — concise labels that never truncate even at 320px */}
      <footer className="sticky bottom-0 z-20 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800/80 px-3 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleTypedSubmit(typedText);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 min-w-0 min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              aria-label={dict.send}
              className="min-h-[48px] min-w-[48px] rounded-2xl bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void startVoiceCapture()}
              className={`min-h-[56px] px-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98] ${
                conversationState === 'listening'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-300 dark:ring-rose-900'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {conversationState === 'listening' ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 shrink-0" />
                  <span>Speak</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="min-h-[56px] px-3 rounded-2xl font-bold text-base bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98]"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span>Sign</span>
            </button>
          </div>
        </div>
      </footer>

      <LanguagePickerSheet
        open={langPickerOpen}
        selected={inputLang}
        onSelect={(lang) => setLanguages({ inputLang: lang, ttsLang: lang })}
        onClose={() => setLangPickerOpen(false)}
      />
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onOpenSplit={() => setSplitOpen(true)}
        onOpenCall={() => setCallOpen(true)}
      />
      <OnboardingSheet open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
      <CallModeSheet open={callOpen} onClose={() => setCallOpen(false)} />
      <ReportSheet
        message={reportingMessage}
        onClose={() => setReportingMessage(null)}
        onSubmitted={() =>
          notifyBothSides('Correction saved locally', 'Correction saved', 'indigo')
        }
      />
      <SplitScreenView
        open={splitOpen}
        onClose={() => setSplitOpen(false)}
        onStartMic={() => void startVoiceCapture()}
        onOpenCamera={() => setCameraOpen(true)}
        latestMessage={latestMessage}
      />
      <SignCameraPanel
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onSentenceReady={(glossTokens, sentence, confidence, source) => {
          addMessage({
            speaker: 'deaf',
            rawText: glossTokens.join(' '),
            normalizedText: sentence,
            glossTokens,
            language: ttsLang,
            confidence,
            provider: source,
            needsConfirmation: false,
            wasCorrected: false,
          });
          setConversationState('speaking');
          const res = speakText(sentence, ttsLang, {
            onEnd: () => setConversationState('idle'),
          });
          setVoiceMissingWarning(res.voiceMissing);
        }}
      />
    </div>
  );
}
