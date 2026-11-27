import { pivotToEnglishOffline } from '@/lib/nlp/hinglish';

const ARTICLES_AND_COPULAS = new Set([
  'a', 'an', 'the',
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did',
  'will', 'shall', 'would', 'should', 'can', 'could', 'may', 'might',
]);

const FILLERS = new Set([
  'um', 'uh', 'er', 'ah', 'hmm', 'like', 'actually', 'basically', 'literally', 'well',
]);

const TIME_WORDS = new Set([
  'TOMORROW', 'YESTERDAY', 'TODAY', 'NOW', 'MORNING', 'AFTERNOON',
  'EVENING', 'NIGHT', 'LATER', 'SOON', 'BEFORE', 'AFTER', 'ALWAYS', 'DAILY',
]);

const QUESTION_WORDS = new Set([
  'WHERE', 'WHAT', 'WHO', 'WHEN', 'WHY', 'HOW', 'WHICH', 'WHOSE', 'WHOM',
]);

const NEGATION_WORDS = new Set([
  'NOT', 'NO', 'NEVER', 'NONE', 'NOTHING', 'DONT', 'CANNOT', 'CANT', 'WONT',
]);

/**
 * Core known ISL demo gloss vocabulary (matches /public/signs/isl/*.json + procedural signs).
 * Words outside this set can be flagged for fingerspelling in avatar playback.
 */
export const KNOWN_ISL_GLOSSES = new Set([
  'I', 'YOU', 'WE', 'THEY', 'HE', 'SHE', 'MY', 'YOUR',
  'HELLO', 'GOODBYE', 'THANK-YOU', 'THANK', 'PLEASE', 'SORRY', 'YES', 'NO', 'NOT',
  'GOOD', 'BAD', 'FINE', 'OK', 'HELP', 'WAIT', 'STOP', 'REPEAT', 'SLOW',
  'COME', 'GO', 'GIVE', 'TAKE', 'EAT', 'DRINK', 'SLEEP', 'SIT', 'STAND', 'WALK',
  'SEE', 'HEAR', 'SPEAK', 'SIGN', 'UNDERSTAND', 'KNOW', 'WANT', 'NEED', 'HAVE', 'CALL',
  'PAIN', 'DOCTOR', 'HOSPITAL', 'MEDICINE', 'FEVER', 'WATER', 'FOOD', 'EMERGENCY', 'POLICE', 'FAMILY',
  'NAME', 'AGE', 'ADDRESS', 'PHONE', 'TIME', 'DAY', 'MORNING', 'EVENING', 'NIGHT',
  'TODAY', 'TOMORROW', 'YESTERDAY', 'NOW', 'LATER',
  'WHERE', 'WHAT', 'WHO', 'WHEN', 'WHY', 'HOW', 'WHICH',
  'BANK', 'MONEY', 'ACCOUNT', 'CARD', 'SIGN-NAME', 'PASSBOOK', 'CASH', 'DEPOSIT', 'WITHDRAW',
  'TRAIN', 'BUS', 'TICKET', 'STATION', 'AIRPORT', 'LEFT', 'RIGHT', 'STRAIGHT',
  'GOVERNMENT', 'ID', 'FORM', 'OFFICE', 'CERTIFICATE', 'SIGNATURE',
  'DEAF', 'HEARING', 'WRITE', 'READ',
  'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
]);

const SYNONYM_TO_GLOSS: Record<string, string> = {
  'THANKS': 'THANK-YOU',
  'HI': 'HELLO',
  'HEY': 'HELLO',
  'BYE': 'GOODBYE',
  'HURT': 'PAIN',
  'ACHE': 'PAIN',
  'HURTING': 'PAIN',
  'GOING': 'GO',
  'COMING': 'COME',
  'PAINFUL': 'PAIN',
  'PHYSICIAN': 'DOCTOR',
  'CLINIC': 'HOSPITAL',
  'TABLET': 'MEDICINE',
  'PILL': 'MEDICINE',
  'SLOWLY': 'SLOW',
  'UNDERSTANDING': 'UNDERSTAND',
  'UNDERSTOOD': 'UNDERSTAND',
  'DON\'T': 'NOT',
  'DONT': 'NOT',
  'CAN\'T': 'NOT',
  'CANT': 'NOT',
  'WON\'T': 'NOT',
  'WONT': 'NOT',
  'ME': 'I',
};

export interface GlossResult {
  glossTokens: string[];
  glossString: string;
  fingerspellTokens: string[];
}

/**
 * Deterministic ISL rules engine:
 * - Pivots Hindi/Hinglish/common regional phrases to English first
 * - Removes articles, copulas, auxiliaries, and fillers
 * - Normalizes contractions and verb stems
 * - Places time words first
 * - Places negation after the main verb/content word
 * - Places WH-question words last; appends '?' on yes/no questions
 */
export function textToGloss(input: string): GlossResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { glossTokens: [], glossString: '', fingerspellTokens: [] };
  }

  const englishPivot = pivotToEnglishOffline(trimmed);
  const isQuestion = /\?$/.test(englishPivot) || /\?/.test(trimmed);

  // Strip punctuation, normalize whitespace, handle contractions like don't -> not
  const cleaned = englishPivot
    .replace(/['’]s\b/gi, '')
    .replace(/\b(do|does|did|can|will|is|are|was|were)\s+not\b/gi, 'not')
    .replace(/\b(don't|doesn't|didn't|can't|cannot|won't|isn't|aren't)\b/gi, 'not')
    .replace(/[?!.,;:()[\]"]/g, ' ')
    .trim();

  const rawWords = cleaned.split(/\s+/).filter(Boolean);

  const filtered: string[] = [];
  for (let i = 0; i < rawWords.length; i++) {
    const word = rawWords[i]!.toLowerCase();
    if (FILLERS.has(word)) continue;
    if (ARTICLES_AND_COPULAS.has(word)) continue;

    // In questions like "Do you have pain?", drop possession verb "have" when followed by a noun like pain/fever/water
    if (word === 'have' && isQuestion && i < rawWords.length - 1) {
      continue;
    }

    const upper = word.toUpperCase();
    const normalized = SYNONYM_TO_GLOSS[upper] ?? upper;
    filtered.push(normalized);
  }

  const timeTokens: string[] = [];
  const questionTokens: string[] = [];
  const negationTokens: string[] = [];
  const bodyTokens: string[] = [];

  for (const tok of filtered) {
    if (TIME_WORDS.has(tok)) {
      timeTokens.push(tok);
    } else if (QUESTION_WORDS.has(tok)) {
      questionTokens.push(tok);
    } else if (NEGATION_WORDS.has(tok)) {
      negationTokens.push('NOT');
    } else {
      bodyTokens.push(tok);
    }
  }

  // Reorder: TIME + BODY (SOV-ish, with negation after verb/body) + QUESTION
  const combined = [...timeTokens, ...bodyTokens, ...negationTokens, ...questionTokens];

  // For yes/no questions (question mark present, no WH-word), mark final token with '?'
  if (isQuestion && questionTokens.length === 0 && combined.length > 0) {
    const lastIdx = combined.length - 1;
    combined[lastIdx] = `${combined[lastIdx]}?`;
  }

  const fingerspellTokens = combined
    .map((t) => t.replace(/\?$/, ''))
    .filter((t) => !KNOWN_ISL_GLOSSES.has(t));

  return {
    glossTokens: combined,
    glossString: combined.join(' '),
    fingerspellTokens,
  };
}

/**
 * Expands a single gloss token into either a sign lookup key or individual A-Z / 0-9 fingerspelling steps.
 */
export function expandTokenForAvatar(token: string): Array<{ label: string; signKey: string; isFingerspell: boolean }> {
  const clean = token.replace(/\?$/, '').toUpperCase();
  if (!clean) return [];

  if (KNOWN_ISL_GLOSSES.has(clean)) {
    return [{ label: token, signKey: clean, isFingerspell: false }];
  }

  const chars = clean.replace(/[^A-Z0-9]/g, '').split('');
  if (chars.length === 0) return [];
  return chars.map((ch) => ({
    label: `${clean} (${ch})`,
    signKey: ch,
    isFingerspell: true,
  }));
}
