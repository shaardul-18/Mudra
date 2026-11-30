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
import { formatGreeting, getDictionary, getUiStrings } from '@/lib/i18n';
import { MudraLogo } from '@/components/ui/MudraLogo';
import { SplashLoader } from '@/components/ui/SplashLoader';
import { StateBadge } from '@/components/ui/StateBadge';
import { WelcomeSetupScreen } from '@/components/onboarding/WelcomeSetupScreen';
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
    activeProvider,
    activeProviderLabel,
    demoMode,
    avatarSpeed,
    activeGlossSequence,
    statusBanner,
    flashColor,
    voiceMissingWarning,
    noticeAccepted,
    userName,
    setupCompleted,
    pendingEdit,
    accessibility,
    setConversationState,
    setLanguages,
    setUserProfile,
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
  const ui = useMemo(() => getUiStrings(uiLang), [uiLang]);
  const activeLangMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === uiLang) ?? SUPPORTED_LANGUAGES[1]!,
    [uiLang]
  );

  const [typedText, setTypedText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [voiceMode, setVoiceMode] = useState<'auto' | 'whisper'>('auto');
  const [micWarmNote, setMicWarmNote] = useState<string | null>(null);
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
  const micBarRef = useRef<HTMLDivElement | null>(null);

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
    if (typeof window === 'undefined') return;
    if (localStorage.getItem('mudra_notice_accepted') === '1') {
      acceptNotice();
    }
    const savedDone = localStorage.getItem('mudra_setup_done') === '1';
    const savedName = localStorage.getItem('mudra_user_name') ?? '';
    const savedLang = localStorage.getItem('mudra_ui_lang') as LanguageCode | null;
    if (savedDone) {
      setUserProfile({
        userName: savedName,
        language: savedLang ?? 'en-IN',
        setupCompleted: true,
      });
    }
  }, [acceptNotice, setUserProfile]);

  // Always enforce dark mode
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    // Resolve best instant speech provider immediately (0ms delay),
    // and only pre-fetch heavy Whisper WASM after initial 3D avatar paint if Web Speech isn't available
    void speechManager.prewarm({ preloadWhisper: false }).then((p) => {
      setActiveProvider(p.id, p.label);
    });

    const idleTimer = setTimeout(() => {
      if (!accessibility.lowBandwidth && (voiceMode === 'whisper' || inputLang !== 'en-IN')) {
        void speechManager.prewarm({
          preloadWhisper: true,
          onStatus: (msg) => setMicWarmNote(msg === 'Voice ready' ? null : msg),
        });
      }
      if (!accessibility.lowBandwidth && setupCompleted) {
        void import('@/lib/vision/mediapipe').then((m) => m.warmMediaPipePipeline());
      }
    }, 2500);

    const checkVoices = () => setVoiceMissingWarning(!hasVoiceForLanguage(ttsLang));
    checkVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', checkVoices);
      return () => {
        clearTimeout(idleTimer);
        window.speechSynthesis.removeEventListener('voiceschanged', checkVoices);
      };
    }
    return () => clearTimeout(idleTimer);
  }, [accessibility.lowBandwidth, inputLang, setupCompleted, voiceMode, ttsLang, setActiveProvider, setVoiceMissingWarning]);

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
    async (
      rawText: string,
      confidence: number,
      provider: ProviderId,
      langOverride?: LanguageCode,
      englishTranslation?: string
    ) => {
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
      const hasUntranslatedNonLatin = /[^\u0000-\u007F]/.test(norm.englishPivot || '');
      const pivotForGloss =
        englishTranslation && (hasUntranslatedNonLatin || !norm.englishPivot)
          ? englishTranslation
          : norm.englishPivot || norm.normalizedText;
      const gloss = await toGlossWithOptionalRefinement(pivotForGloss);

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

  const updateLevelBarDom = (rms: number) => {
    if (micBarRef.current) {
      micBarRef.current.style.width = `${Math.max(8, Math.min(100, Math.round(rms * 100)))}%`;
    }
  };

  const startVoiceCapture = useCallback(async () => {
    if (isListeningRef.current) {
      isListeningRef.current = false;
      speechManager.stop();
      setConversationState('thinking');
      return;
    }

    isListeningRef.current = true;
    setConversationState('listening');
    setInterimText('');
    triggerHaptic('tap', accessibility.hapticsEnabled);

    try {
      const selected = await speechManager.startListening(inputLang, {
        onProviderSelected: (id, label) => setActiveProvider(id, label),
        onLevel: updateLevelBarDom,
        onPartial: (ev) => {
          setInterimText(ev.text);
        },
        onFinal: (ev) => {
          isListeningRef.current = false;
          setInterimText('');
          void processHearingUtterance(ev.text, ev.confidence, ev.provider, undefined, ev.englishTranslation);
        },
        onError: (err) => {
          isListeningRef.current = false;
          setInterimText('');
          setConversationState('idle');
          if (err.code === 'permission-denied') {
            notifyBothSides(
              'Mic blocked — allow microphone access in your browser bar',
              'Please allow microphone',
              'rose'
            );
          } else if (err.code === 'no-speech') {
            notifyBothSides('No speech captured — speak clearly or type below', dict.pleaseRepeat, 'amber');
          } else if (err.code !== 'aborted') {
            notifyBothSides(err.message || 'Voice unavailable — try typing or switching mic', dict.pleaseRepeat, 'amber');
          }
        },
      });

      if (selected === 'typed') {
        isListeningRef.current = false;
        setConversationState('idle');
      }
    } catch {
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
          isListeningRef.current = false;
          speechManager.stop();
        }
      },
      onLevel: (rms) => updateLevelBarDom(Math.min(1, rms * 5)),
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

  if (!setupCompleted) {
    return (
      <>
        <SplashLoader />
        <WelcomeSetupScreen />
      </>
    );
  }

  return (
    <div
      className={`h-dvh w-full max-w-[100vw] overflow-hidden flex flex-col bg-[#090A0D] text-slate-50 ${
        flashColor === 'amber' && accessibility.screenFlashEnabled
          ? 'ring-4 ring-inset ring-amber-400'
          : flashColor === 'rose' && accessibility.screenFlashEnabled
            ? 'ring-4 ring-inset ring-rose-500'
            : ''
      }`}
    >
      <SplashLoader />

      {/* Sleek Obsidian Top Bar */}
      <header className="shrink-0 z-20 bg-[#090A0D]/95 backdrop-blur border-b border-[#1D202A] px-3 py-2 pt-[calc(0.45rem+env(safe-area-inset-top))]">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <MudraLogo className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight leading-tight whitespace-nowrap text-white">
                Mudra
              </h1>
              <button
                type="button"
                onClick={() => setUserProfile({ setupCompleted: false })}
                title={ui.editProfile}
                className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 leading-none truncate max-w-[140px] sm:max-w-[240px] block text-left"
              >
                {formatGreeting(uiLang, userName)}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold bg-[#1B1F29] text-amber-300 border border-amber-500/30">
                <WifiOff className="w-3 h-3" />
              </span>
            )}
            {demoMode && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">
                Demo
              </span>
            )}

            <button
              type="button"
              onClick={() => setLangPickerOpen(true)}
              aria-label="Choose language"
              className="min-h-[42px] px-3 rounded-full bg-[#12141A] border border-[#262B38] text-xs font-bold text-slate-100 flex items-center gap-1.5 whitespace-nowrap hover:border-sky-400/60"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{activeLangMeta.shortLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <Link
              href="/emergency"
              aria-label={dict.emergency}
              className="min-h-[42px] min-w-[42px] px-2.5 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center gap-1.5 text-rose-300 text-xs font-bold hover:bg-rose-500/25"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{dict.emergency}</span>
            </Link>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={dict.settings}
              className="min-h-[42px] min-w-[42px] rounded-full bg-[#12141A] border border-[#262B38] flex items-center justify-center text-slate-200 hover:border-slate-500"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-2xl mx-auto px-3 py-2.5 space-y-2.5">
        {/* Compact Status, Hands-free VAD & Mic Selector Row */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5">
            <StateBadge state={conversationState} />
            <button
              type="button"
              onClick={() => setHandsFree(!handsFree)}
              aria-pressed={handsFree}
              title="Toggle hands-free voice activity detection"
              className={`min-h-[34px] px-2.5 rounded-full border text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors ${
                handsFree
                  ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#12141A] border-[#262B38] text-slate-400 hover:text-slate-200'
              }`}
            >
              {handsFree ? `${dict.handsFree}: ON` : dict.handsFree}
            </button>
          </div>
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
            title={
              activeProvider === 'wispr'
                ? `${activeProviderLabel} active`
                : 'Cloud STT key not set — using local Browser Speech / Whisper Base (tap to switch)'
            }
            className="min-h-[34px] px-2.5 rounded-full bg-[#12141A] border border-[#262B38] text-[10px] sm:text-[11px] font-semibold text-slate-300 whitespace-nowrap hover:border-sky-400/60"
          >
            {micWarmNote && voiceMode === 'whisper'
              ? micWarmNote
              : voiceMode === 'whisper'
                ? 'Mic: Whisper Local'
                : activeProvider === 'wispr'
                  ? `Mic: ${activeProviderLabel}`
                  : `Mic: ${activeProviderLabel} · Key not set`}
          </button>
        </div>

        {/* Compact 1-line Safety Notice Pill (doesn't steal vertical screen height from the 3D signer) */}
        {!noticeAccepted && (
          <div
            role="region"
            aria-label={dict.noticeTitle}
            className="rounded-2xl border border-[#262B38] bg-[#12141A] px-3 py-2 flex items-center justify-between gap-2.5"
          >
            <p className="text-[11px] text-slate-300 leading-snug">
              {ui.noticeShort}
            </p>
            <button
              type="button"
              onClick={acceptNotice}
              className="min-h-[34px] px-3 rounded-full bg-white text-[#090A0D] text-[11px] font-bold shrink-0"
            >
              {ui.gotIt}
            </button>
          </div>
        )}

        {voiceMissingWarning && (
          <div
            role="status"
            className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center gap-2"
          >
            <VolumeX className="w-4 h-4 shrink-0" />
            <span>{dict.voiceMissing}</span>
          </div>
        )}

        {statusBanner && (
          <div
            role="alert"
            className="rounded-2xl bg-sky-400 text-slate-950 px-3.5 py-2 text-sm font-bold text-center shadow"
          >
            {statusBanner}
          </div>
        )}

        {/* Steady, Zero-Flicker Recording Indicator */}
        {(conversationState === 'listening' || Boolean(interimText)) && (
          <div className="rounded-2xl border border-rose-500/60 bg-rose-500/10 px-3.5 py-2 space-y-1.5">
            {conversationState === 'listening' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                    {ui.recordingPrompt} ({activeLangMeta.shortLabel})
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-rose-950 overflow-hidden">
                  <div
                    ref={micBarRef}
                    className="h-full bg-rose-400 transition-all duration-75"
                    style={{ width: '16%' }}
                  />
                </div>
                <p className="text-[11px] text-rose-200/80">
                  Voice commands: &ldquo;repeat&rdquo;, &ldquo;slower&rdquo;, &ldquo;emergency&rdquo;, &ldquo;switch to Hindi&rdquo;
                </p>
              </div>
            )}
            {interimText && (
              <p className="text-sm font-medium text-white break-words">{interimText}</p>
            )}
          </div>
        )}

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

        {/* Large 3D Articulated ISL Signer (pauses WebGL loop while Sign Camera is open so MediaPipe hits 20+ fps) */}
        <SignAvatar
          glossTokens={activeGlossSequence}
          captionText={latestMessage?.normalizedText}
          paused={cameraOpen}
        />

        <ConversationCoach
          messages={messages}
          onPlaySign={(gloss) => playGlossSequence([gloss])}
        />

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

      {/* Pinned Obsidian Bottom Dock */}
      <footer className="shrink-0 z-20 bg-[#090A0D]/95 backdrop-blur border-t border-[#1D202A] px-3 pt-2 pb-[calc(0.55rem+env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleTypedSubmit(typedText);
            }}
            className="flex items-center gap-1.5 rounded-2xl bg-[#12141A] border border-[#262B38] p-1 pl-3.5 focus-within:border-sky-400/70"
          >
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={ui.typeShort}
              className="flex-1 min-w-0 min-h-[40px] bg-transparent text-base text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label={dict.send}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1E2330] hover:bg-[#272E3F] text-sky-400 flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void startVoiceCapture()}
              className={`min-h-[52px] px-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-colors ${
                conversationState === 'listening'
                  ? 'bg-rose-500 hover:bg-rose-600 text-white'
                  : 'bg-white hover:bg-slate-100 text-[#090A0D]'
              }`}
            >
              {conversationState === 'listening' ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" />
                  <span className="truncate">{ui.stopShort}</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 shrink-0 text-sky-600" />
                  <span className="truncate">{ui.speakShort}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="min-h-[52px] px-3 rounded-2xl font-bold text-base bg-emerald-400 hover:bg-emerald-300 text-[#042F2E] flex items-center justify-center gap-2 transition-colors"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span className="truncate">{ui.signShort}</span>
            </button>
          </div>
        </div>
      </footer>

      <LanguagePickerSheet
        open={langPickerOpen}
        selected={uiLang}
        onSelect={(lang) => {
          setLanguages({ uiLang: lang, inputLang: lang, ttsLang: lang });
          if (typeof window !== 'undefined') {
            localStorage.setItem('mudra_ui_lang', lang);
          }
        }}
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
