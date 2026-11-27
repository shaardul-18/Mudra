import Dexie, { type Table } from 'dexie';
import type { ContextPackId, LandmarkFrame, LanguageCode, TranscriptMessage } from '@/types';

export interface ConversationRecord {
  id: string;
  mode: 'single' | 'split' | 'call';
  contextPack: ContextPackId;
  inputLang: LanguageCode;
  ttsLang: LanguageCode;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface CustomSignRecord {
  id: string;
  label: string;
  gloss: string;
  packId: 'isl' | 'asl' | 'bsl' | 'auslan';
  templates: LandmarkFrame[][];
  createdAt: number;
  syncedAt?: number;
}

export interface WordCorrectionRecord {
  id: string;
  language: LanguageCode;
  heardWord: string;
  correctedWord: string;
  count: number;
  updatedAt: number;
}

export interface TranslationReportRecord {
  id: string;
  messageId: string;
  original: string;
  output: string;
  language: LanguageCode;
  confidence: number;
  correctedValue: string;
  consentToShare: boolean;
  createdAt: number;
  syncedAt?: number;
}

export interface AnalyticsEventRecord {
  id: string;
  type: 'conversation_start' | 'message_sent' | 'sign_recognized' | 'correction' | 'report' | 'voice_command';
  language?: LanguageCode;
  gloss?: string;
  confidence?: number;
  wasCorrected?: boolean;
  isOffline: boolean;
  createdAt: number;
  syncedAt?: number;
}

class MudraDatabase extends Dexie {
  conversations!: Table<ConversationRecord, string>;
  messages!: Table<TranscriptMessage, string>;
  customSigns!: Table<CustomSignRecord, string>;
  wordCorrections!: Table<WordCorrectionRecord, string>;
  reports!: Table<TranslationReportRecord, string>;
  analyticsEvents!: Table<AnalyticsEventRecord, string>;

  constructor() {
    super('mudra_db');
    this.version(1).stores({
      conversations: 'id, mode, contextPack, createdAt, updatedAt, syncedAt',
      messages: 'id, conversationId, speaker, createdAt',
      customSigns: 'id, gloss, packId, createdAt, syncedAt',
      wordCorrections: 'id, language, heardWord, updatedAt',
      reports: 'id, messageId, language, createdAt, syncedAt',
      analyticsEvents: 'id, type, language, gloss, isOffline, createdAt, syncedAt',
    });
  }
}

export const db = typeof window !== 'undefined' ? new MudraDatabase() : null;

export async function getWordCorrectionMap(language: LanguageCode): Promise<Record<string, string>> {
  if (!db) return {};
  try {
    const rows = await db.wordCorrections.where('language').equals(language).toArray();
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.heardWord.toLowerCase()] = row.correctedWord;
    }
    return map;
  } catch {
    return {};
  }
}

export async function saveWordCorrection(
  language: LanguageCode,
  heardWord: string,
  correctedWord: string
): Promise<void> {
  if (!db) return;
  const cleanHeard = heardWord.trim().toLowerCase().replace(/[.,!?।]/g, '');
  const cleanCorrected = correctedWord.trim();
  if (!cleanHeard || !cleanCorrected || cleanHeard === cleanCorrected.toLowerCase()) return;

  const id = `${language}:${cleanHeard}`;
  const existing = await db.wordCorrections.get(id);
  await db.wordCorrections.put({
    id,
    language,
    heardWord: cleanHeard,
    correctedWord: cleanCorrected,
    count: (existing?.count ?? 0) + 1,
    updatedAt: Date.now(),
  });
}
