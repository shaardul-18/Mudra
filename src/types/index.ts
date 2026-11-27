export type LanguageCode =
  | 'hi-IN'
  | 'en-IN'
  | 'mr-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'bn-IN'
  | 'gu-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'pa-IN'
  | 'or-IN';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', shortLabel: 'HI' },
  { code: 'en-IN', name: 'English (India)', nativeName: 'English', shortLabel: 'EN' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', shortLabel: 'MR' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', shortLabel: 'TA' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', shortLabel: 'TE' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', shortLabel: 'BN' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', shortLabel: 'GU' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', shortLabel: 'KN' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം', shortLabel: 'ML' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', shortLabel: 'PA' },
  { code: 'or-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', shortLabel: 'OR' },
];

export type ConversationState = 'idle' | 'listening' | 'thinking' | 'signing' | 'speaking';

export type ProviderId =
  | 'wispr'
  | 'webspeech'
  | 'typed'
  | 'knn'
  | 'onnx'
  | 'mock'
  | 'phrase';

export interface TranscriptMessage {
  id: string;
  conversationId: string;
  speaker: 'hearing' | 'deaf';
  rawText: string;
  normalizedText: string;
  glossTokens: string[];
  language: LanguageCode;
  confidence: number;
  provider: ProviderId;
  needsConfirmation: boolean;
  wasCorrected: boolean;
  correctedText?: string;
  createdAt: number;
}

export interface LandmarkFrame {
  t: number;
  hands: number[][][]; // up to 2 hands x 21 x [x, y, z]
  pose?: number[][];   // upper body keypoints [x, y, z]
  face?: number[][];   // optional facial landmarks
}

export interface SignKeyframeAsset {
  gloss: string;
  fps: number;
  demoData: boolean;
  frames: LandmarkFrame[];
}

export interface Guess {
  gloss: string;
  confidence: number;
  source: 'knn' | 'onnx' | 'mock';
}

export interface SignPackManifest {
  id: 'isl' | 'asl' | 'bsl' | 'auslan';
  name: string;
  version: string;
  twoHanded: boolean;
  experimental?: boolean;
  vocabSize: number;
  vocab: string[];
  licence: string;
  source: string;
}

export type ContextPackId = 'healthcare' | 'banking' | 'travel' | 'government';

export interface ContextPhrase {
  id: string;
  textByLang: Record<LanguageCode, string>;
  gloss: string[];
}

export interface ContextPack {
  id: ContextPackId;
  titleKey: string;
  phrases: ContextPhrase[];
  suggestedReplies: ContextPhrase[];
  priorityVocab: string[];
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AccessibilityPrefs {
  theme: ThemeMode;
  highContrast: boolean;
  textScale: 'normal' | 'large' | 'xlarge';
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  screenFlashEnabled: boolean;
  lowBandwidth: boolean;
}

export type VoiceCommandIntent =
  | { type: 'repeat' }
  | { type: 'slower' }
  | { type: 'faster' }
  | { type: 'emergency' }
  | { type: 'new_conversation' }
  | { type: 'didnt_understand' }
  | { type: 'switch_language'; language: LanguageCode };
