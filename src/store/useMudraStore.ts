import { create } from 'zustand';
import type {
  AccessibilityPrefs,
  ContextPackId,
  ConversationState,
  LanguageCode,
  ProviderId,
  TranscriptMessage,
} from '@/types';
import { db } from '@/lib/db/dexie';

interface PendingLowConfidenceEdit {
  rawText: string;
  confidence: number;
  provider: ProviderId;
  language: LanguageCode;
}

interface MudraState {
  conversationId: string;
  conversationState: ConversationState;
  messages: TranscriptMessage[];
  inputLang: LanguageCode;
  ttsLang: LanguageCode;
  uiLang: LanguageCode;
  contextPack: ContextPackId;
  handsFree: boolean;
  activeProvider: ProviderId;
  activeProviderLabel: string;
  demoMode: boolean;
  avatarSpeed: number;
  activeGlossSequence: string[];
  playbackNonce: number;
  statusBanner: string | null;
  flashColor: 'indigo' | 'amber' | 'rose' | null;
  voiceMissingWarning: boolean;
  noticeAccepted: boolean;
  onboardingCompleted: boolean;
  userName: string;
  setupCompleted: boolean;
  pendingEdit: PendingLowConfidenceEdit | null;
  accessibility: AccessibilityPrefs;

  setConversationState: (state: ConversationState) => void;
  setLanguages: (opts: Partial<{ inputLang: LanguageCode; ttsLang: LanguageCode; uiLang: LanguageCode }>) => void;
  setUserProfile: (opts: { userName?: string; language?: LanguageCode; setupCompleted?: boolean }) => void;
  setContextPack: (pack: ContextPackId) => void;
  setHandsFree: (enabled: boolean) => void;
  setActiveProvider: (id: ProviderId, label: string) => void;
  setDemoMode: (enabled: boolean) => void;
  setAvatarSpeed: (speed: number) => void;
  playGlossSequence: (tokens: string[]) => void;
  addMessage: (msg: Omit<TranscriptMessage, 'id' | 'conversationId' | 'createdAt'>) => TranscriptMessage;
  updateMessageCorrection: (id: string, correctedText: string, newGloss: string[]) => void;
  startNewConversation: () => void;
  setStatusBanner: (msg: string | null, flash?: 'indigo' | 'amber' | 'rose' | null) => void;
  setVoiceMissingWarning: (missing: boolean) => void;
  acceptNotice: () => void;
  completeOnboarding: () => void;
  setPendingEdit: (pending: PendingLowConfidenceEdit | null) => void;
  updateAccessibility: (patch: Partial<AccessibilityPrefs>) => void;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useMudraStore = create<MudraState>((set, get) => ({
  conversationId: makeId(),
  conversationState: 'idle',
  messages: [],
  inputLang: 'en-IN',
  ttsLang: 'en-IN',
  uiLang: 'en-IN',
  contextPack: 'healthcare',
  handsFree: false,
  activeProvider: 'webspeech',
  activeProviderLabel: 'Web Speech',
  demoMode: false,
  avatarSpeed: 0.75,
  activeGlossSequence: [],
  playbackNonce: 0,
  statusBanner: null,
  flashColor: null,
  voiceMissingWarning: false,
  noticeAccepted: false,
  onboardingCompleted: true,
  userName: '',
  setupCompleted: false,
  pendingEdit: null,
  accessibility: {
    theme: 'dark',
    highContrast: false,
    textScale: 'normal',
    reducedMotion: false,
    hapticsEnabled: true,
    screenFlashEnabled: true,
    lowBandwidth: false,
  },

  setConversationState: (conversationState) => set({ conversationState }),

  setLanguages: (opts) => set((state) => ({ ...state, ...opts })),

  setUserProfile: ({ userName, language, setupCompleted }) =>
    set((state) => {
      const nextName = userName !== undefined ? userName : state.userName;
      const nextLang = language ?? state.uiLang;
      const nextDone = setupCompleted !== undefined ? setupCompleted : state.setupCompleted;
      if (typeof window !== 'undefined') {
        localStorage.setItem('mudra_user_name', nextName);
        localStorage.setItem('mudra_ui_lang', nextLang);
        if (nextDone) localStorage.setItem('mudra_setup_done', '1');
      }
      return {
        ...state,
        userName: nextName,
        ...(language ? { uiLang: language, inputLang: language, ttsLang: language } : {}),
        setupCompleted: nextDone,
      };
    }),

  setContextPack: (contextPack) => set({ contextPack }),

  setHandsFree: (handsFree) => set({ handsFree }),

  setActiveProvider: (activeProvider, activeProviderLabel) =>
    set({ activeProvider, activeProviderLabel }),

  setDemoMode: (demoMode) => set({ demoMode }),

  setAvatarSpeed: (speed) =>
    set({ avatarSpeed: Math.max(0.5, Math.min(1.5, Number(speed.toFixed(2)))) }),

  playGlossSequence: (tokens) =>
    set((state) => ({
      activeGlossSequence: tokens,
      playbackNonce: state.playbackNonce + 1,
      conversationState: tokens.length > 0 ? 'signing' : state.conversationState,
    })),

  addMessage: (partial) => {
    const state = get();
    const full: TranscriptMessage = {
      ...partial,
      id: makeId(),
      conversationId: state.conversationId,
      createdAt: Date.now(),
    };

    set({ messages: [...state.messages, full] });

    if (db) {
      db.conversations
        .put({
          id: state.conversationId,
          mode: 'single',
          contextPack: state.contextPack,
          inputLang: state.inputLang,
          ttsLang: state.ttsLang,
          createdAt: state.messages[0]?.createdAt ?? full.createdAt,
          updatedAt: full.createdAt,
        })
        .catch(() => undefined);
      db.messages.put(full).catch(() => undefined);
      db.analyticsEvents
        .put({
          id: makeId(),
          type: 'message_sent',
          language: full.language,
          confidence: full.confidence,
          wasCorrected: full.wasCorrected,
          isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
          createdAt: full.createdAt,
        })
        .catch(() => undefined);
    }

    return full;
  },

  updateMessageCorrection: (id, correctedText, newGloss) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id
          ? {
              ...m,
              correctedText,
              normalizedText: correctedText,
              glossTokens: newGloss,
              wasCorrected: true,
              needsConfirmation: false,
            }
          : m
      ),
    }));
  },

  startNewConversation: () =>
    set({
      conversationId: makeId(),
      messages: [],
      activeGlossSequence: [],
      conversationState: 'idle',
      pendingEdit: null,
    }),

  setStatusBanner: (statusBanner, flashColor = null) =>
    set({ statusBanner, flashColor }),

  setVoiceMissingWarning: (voiceMissingWarning) => set({ voiceMissingWarning }),

  acceptNotice: () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mudra_notice_accepted', '1');
    }
    set({ noticeAccepted: true });
  },

  completeOnboarding: () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mudra_onboarded', '1');
    }
    set({ onboardingCompleted: true });
  },

  setPendingEdit: (pendingEdit) => set({ pendingEdit }),

  updateAccessibility: (patch) =>
    set((state) => ({
      accessibility: { ...state.accessibility, ...patch },
    })),
}));
