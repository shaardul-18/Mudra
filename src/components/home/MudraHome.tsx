'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Columns2,
  Hand,
  History,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  VolumeX,
  Radio,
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
import { ReportSheet } from '@/components/sheets/ReportSheet';
import { SplitScreenView } from '@/components/conversation/SplitScreenView';
import { CallModeSheet } from '@/components/call/CallModeSheet';
import { ConversationCoach } from '@/components/coach/ConversationCoach';
import { OnboardingSheet } from '@/components/onboarding/OnboardingSheet';
import { CONTEXT_PACK_LIST, CONTEXT_PACKS } from '@/lib/packs/contextPacks';
import type { ContextPackId, LanguageCode, ProviderId, TranscriptMessage } from '@/types';

const SignCameraPanel = dynamic(
  () => import('@/components/camera/SignCameraPanel').then((m) => m.SignCameraPanel),
  { ssr: false }
);
import { LOW_SPEECH_CONFIDENCE_THRESHOLD, speechManager } from '@/lib/speech/manager';
import { parseVoiceCommand } from '@/lib/speech/commands';
import { VoiceActivityMonitor } from '@/lib/speech/vad';
import { normalizeTranscript } from '@/lib/nlp/normalize';
import { toGlossWithOptionalRefinement } from '@/lib/gloss';
import { getWordCorrectionMap } from '@/lib/db/dexie';
import { hasVoiceForLanguage, speakText } from '@/lib/tts/speaker';
import { triggerHaptic } from '@/lib/utils/haptics';
import { acquireWakeLock, releaseWakeLock } from '@/lib/utils/wakelock';

export function MudraHome() {
  const router = useRouter();
  const {
    conversationState,
    messages,
    inputLang,
    ttsLang,
    uiLang,
    contextPack,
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
    setContextPack,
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
  const activePack = CONTEXT_PACKS[contextPack];

  const [typedText, setTypedText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [reportingMessage, setReportingMessage] = useState<TranscriptMessage | null>(null);
  const [isOffline, setIsOffline] = useState(false);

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

  const vadRef = useRef<VoiceActivityMonitor | null>(null);
  const isListeningRef = useRef(false);

  // Sync notice from localStorage on client mount
  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('mudra_notice_accepted') === '1') {
      acceptNotice();
    }
  }, [acceptNotice]);

  // Apply theme & high-contrast classes to <html>
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark =
      accessibility.theme === 'dark' || (accessibility.theme === 'system' && prefersDark);
    root.classList.toggle('dark', useDark);
    root.classList.toggle('high-contrast', accessibility.highContrast);
  }, [accessibility.theme, accessibility.highContrast]);

  // Resolve initial speech provider & check TTS voice availability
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

  // Wake Lock during active conversation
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

      // Check small multilingual voice-command grammar first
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
          notifyBothSides(`Switched to ${cmd.language}`, `Switched language`, 'indigo');
          return;
        }
        if (cmd.type === 'emergency') {
          notifyBothSides('Opening emergency screen', 'Emergency', 'rose');
          router.push('/emergency');
          return;
        }
      }

      // Low confidence (< 0.6) gate -> let hearing user tap-correct words before signing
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
      setConversationState('idle');
      setInterimText('');
      return;
    }

    isListeningRef.current = true;
    setConversationState('listening');
    setInterimText('');
    triggerHaptic('tap', accessibility.hapticsEnabled);

    const selected = await speechManager.startListening(inputLang, {
      onProviderSelected: (id, label) => setActiveProvider(id, label),
      onPartial: (ev) => {
        setInterimText(ev.text);
      },
      onFinal: (ev) => {
        isListeningRef.current = false;
        setInterimText('');
        void processHearingUtterance(ev.text, ev.confidence, ev.provider);
      },
      onError: (err) => {
        isListeningRef.current = false;
        setInterimText('');
        setConversationState('idle');
        if (err.code === 'permission-denied') {
          notifyBothSides('Mic permission denied — use typed input below', 'Please allow microphone', 'rose');
        } else if (err.code === 'no-speech') {
          notifyBothSides(dict.pleaseRepeat, dict.pleaseRepeat, 'amber');
        } else if (err.code !== 'aborted') {
          notifyBothSides('Voice unavailable — using typed mode', 'Please type or repeat', 'amber');
        }
      },
    });

    if (selected === 'typed') {
      isListeningRef.current = false;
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

  // Hands-free VAD mode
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
    setActiveProvider('typed', 'Typed (Offline)');
    speechManager.submitTyped(clean, (ev) => {
      void processHearingUtterance(ev.text, ev.confidence, 'typed');
    });
  };

  const latestMessage = messages[messages.length - 1];

  return (
    <div
      className={`min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors ${
        flashColor === 'amber' && accessibility.screenFlashEnabled
          ? 'ring-4 ring-inset ring-amber-400'
          : flashColor === 'rose' && accessibility.screenFlashEnabled
            ? 'ring-4 ring-inset ring-rose-500'
            : ''
      }`}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MudraLogo className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-tight truncate">Mudra</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {dict.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <StateBadge state={conversationState} />
            {isOffline && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-slate-800 text-amber-300">
                <WifiOff className="w-3 h-3" />
                Offline
              </span>
            )}
            {demoMode && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">
                {dict.demoMode}
              </span>
            )}
            <Link
              href="/emergency"
              aria-label={dict.emergency}
              className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            >
              <ShieldAlert className="w-5 h-5" />
            </Link>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={dict.settings}
              className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Stage */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3 py-3 space-y-3 pb-4">
        {/* One-time safety notice */}
        {!noticeAccepted && (
          <div
            role="region"
            aria-label={dict.noticeTitle}
            className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="text-xs text-indigo-950 dark:text-indigo-100">
              <p className="font-bold">{dict.noticeTitle}</p>
              <p className="mt-0.5 opacity-90">{dict.noticeBody}</p>
            </div>
            <button
              type="button"
              onClick={acceptNotice}
              className="min-h-[48px] px-4 rounded-xl bg-indigo-700 text-white text-xs font-bold shrink-0"
            >
              {dict.acceptNotice}
            </button>
          </div>
        )}

        {/* Active speech provider, context pack, split-screen & hands-free controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium">
              Mic: <strong>{activeProviderLabel}</strong> ({inputLang})
            </span>
            <select
              aria-label={dict.contextPack}
              value={contextPack}
              onChange={(e) => setContextPack(e.target.value as ContextPackId)}
              className="min-h-[48px] px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              {CONTEXT_PACK_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titleKey}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSplitOpen(true)}
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <Columns2 className="w-4 h-4 text-indigo-600" />
              {dict.splitScreen}
            </button>
            <button
              type="button"
              onClick={() => setCallOpen(true)}
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <PhoneCall className="w-4 h-4 text-indigo-600" />
              {dict.callMode}
            </button>
            <Link
              href="/history"
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <History className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              {dict.history}
            </Link>
            <Link
              href="/custom-signs"
              className="min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <Hand className="w-4 h-4 text-emerald-600" />
              Custom
            </Link>
            <button
              type="button"
              onClick={() => setHandsFree(!handsFree)}
              aria-pressed={handsFree}
              className={`min-h-[48px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                handsFree
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {handsFree ? dict.handsFree : dict.pushToTalk}
            </button>
          </div>
        </div>

        {/* Missing TTS voice warning */}
        {voiceMissingWarning && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/50 dark:border-amber-700 px-3 py-2 text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2"
          >
            <VolumeX className="w-4 h-4 shrink-0" />
            <span>{dict.voiceMissing}</span>
          </div>
        )}

        {/* Spoken + visual confirmation banner */}
        {statusBanner && (
          <div
            role="alert"
            className="rounded-xl bg-slate-900 text-white dark:bg-indigo-600 px-3 py-2 text-sm font-semibold text-center shadow"
          >
            {statusBanner}
          </div>
        )}

        {/* Interim live speech preview */}
        {interimText && (
          <div className="rounded-xl border border-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 text-sm italic text-indigo-900 dark:text-indigo-200">
            &ldquo;{interimText}&rdquo;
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

        {/* 2D Skeleton Avatar */}
        <SignAvatar
          glossTokens={activeGlossSequence}
          captionText={latestMessage?.normalizedText}
        />

        {/* Context Pack Quick Phrases */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          {activePack.phrases.map((phraseObj) => {
            const label = phraseObj.textByLang[inputLang] ?? phraseObj.textByLang['en-IN'];
            return (
              <button
                key={phraseObj.id}
                type="button"
                onClick={() => handleTypedSubmit(label)}
                className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold whitespace-nowrap hover:border-indigo-500"
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Conversation Coach (every 3rd exchange) */}
        <ConversationCoach
          messages={messages}
          onPlaySign={(gloss) => playGlossSequence([gloss])}
        />

        {/* Live Transcript */}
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

      {/* Bottom Thumb-Zone Bar (>=48px tap targets, safe-area inset) */}
      <footer className="sticky bottom-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto space-y-2">
          {/* Typed Fallback Input */}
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
              placeholder={dict.typePlaceholder}
              className="flex-1 min-h-[48px] px-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
            <button
              type="submit"
              aria-label={dict.send}
              className="min-h-[48px] min-w-[48px] px-4 rounded-2xl bg-slate-800 dark:bg-slate-700 text-white font-semibold flex items-center justify-center"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>

          {/* Two equal giant primary buttons: Hearing Mic + Deaf Sign Camera */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void startVoiceCapture()}
              className={`min-h-[60px] px-3 rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98] ${
                conversationState === 'listening'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-300 dark:ring-rose-900'
                  : 'bg-indigo-700 hover:bg-indigo-800 text-white'
              }`}
            >
              {conversationState === 'listening' ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" />
                  <span className="truncate">{dict.listeningButton}</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 shrink-0" />
                  <span className="truncate">{dict.speakButton}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="min-h-[60px] px-3 rounded-2xl font-bold text-sm sm:text-base bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98]"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span className="truncate">{dict.signButton}</span>
            </button>
          </div>
        </div>
      </footer>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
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
        onQuickPhrase={(text, speaker) => {
          if (speaker === 'hearing') {
            handleTypedSubmit(text);
          } else {
            addMessage({
              speaker: 'deaf',
              rawText: text,
              normalizedText: text,
              glossTokens: [],
              language: ttsLang,
              confidence: 1,
              provider: 'phrase',
              needsConfirmation: false,
              wasCorrected: false,
            });
            setConversationState('speaking');
            speakText(text, ttsLang, { onEnd: () => setConversationState('idle') });
          }
        }}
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
