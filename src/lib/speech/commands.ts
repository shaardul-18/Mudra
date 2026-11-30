import type { LanguageCode, VoiceCommandIntent } from '@/types';

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }
  return dp[m]![n]!;
}

function fuzzyIncludesPhrase(normalizedInput: string, candidate: string, maxDist = 1): boolean {
  if (normalizedInput === candidate || normalizedInput.includes(candidate)) return true;
  const inputWords = normalizedInput.split(/\s+/).filter(Boolean);
  const candWords = candidate.split(/\s+/).filter(Boolean);

  if (candWords.length === 1) {
    return inputWords.some((w) => {
      const allowed = w.length >= 6 ? Math.min(2, maxDist + 1) : maxDist;
      return levenshtein(w, candidate) <= allowed;
    });
  }

  // Sliding n-gram comparison for short multi-word commands
  if (inputWords.length >= candWords.length) {
    for (let i = 0; i <= inputWords.length - candWords.length; i++) {
      const slice = inputWords.slice(i, i + candWords.length).join(' ');
      if (levenshtein(slice, candidate) <= Math.max(1, maxDist)) return true;
    }
  }
  return false;
}

const LANGUAGE_SWITCH_PHRASES: Array<{ patterns: string[]; language: LanguageCode }> = [
  { patterns: ['hindi', 'हिन्दी', 'हिंदी'], language: 'hi-IN' },
  { patterns: ['english', 'अंग्रेजी', 'इंग्लिश'], language: 'en-IN' },
  { patterns: ['marathi', 'मराठी'], language: 'mr-IN' },
  { patterns: ['tamil', 'தமிழ்', 'तमिल'], language: 'ta-IN' },
  { patterns: ['telugu', 'తెలుగు', 'तेलुगु'], language: 'te-IN' },
  { patterns: ['bengali', 'bangla', 'বাংলা', 'बंगाली'], language: 'bn-IN' },
  { patterns: ['gujarati', 'ગુજરાતી', 'गुजराती'], language: 'gu-IN' },
  { patterns: ['kannada', 'ಕನ್ನಡ', 'कन्नड़'], language: 'kn-IN' },
  { patterns: ['malayalam', 'മലയാളം', 'मलयालम'], language: 'ml-IN' },
  { patterns: ['punjabi', 'ਪੰਜਾਬੀ', 'पंजाबी'], language: 'pa-IN' },
  { patterns: ['odia', 'oriya', 'ଓଡ଼ିଆ', 'ओडिया'], language: 'or-IN' },
];

/**
 * Small multilingual intent grammar with fuzzy matching for hands-free voice commands.
 * Only matches short command-like utterances (<= 7 words) so normal conversation isn't hijacked.
 */
export function parseVoiceCommand(rawText: string): VoiceCommandIntent | null {
  const normalized = rawText
    .trim()
    .toLowerCase()
    .replace(/[?!.,।]/g, ' ')
    .replace(/\s+/g, ' ');

  if (!normalized) return null;
  const wordCount = normalized.split(' ').length;
  if (wordCount > 7) return null;

  // Language switching ("switch to Hindi", "hindi mein", "हिन्दी में बोलो", "मराठीत बोला", "தமிழ்")
  const hasSwitchCue =
    /\b(switch|change|use|speak|bolo|mein|me|badlo|language)\b/i.test(normalized) ||
    /(बदलो|बोलो|में|भाषा|मराठी|मराठीत|தமிழில்|తెలుగులో|বাংলায়|ગુજરાતીમાં|ಕನ್ನಡದಲ್ಲಿ|മലയാളത്തിൽ|ਪੰਜਾਬੀ|ଓଡ଼ିଆରେ)/u.test(normalized);

  if (hasSwitchCue) {
    for (const entry of LANGUAGE_SWITCH_PHRASES) {
      if (entry.patterns.some((p) => fuzzyIncludesPhrase(normalized, p, 1))) {
        return { type: 'switch_language', language: entry.language };
      }
    }
  }

  const commandTable: Array<{ phrases: string[]; intent: VoiceCommandIntent; maxDist?: number }> = [
    {
      phrases: ['repeat', 'say again', 'dobara', 'phir se', 'fir se', 'दोबारा', 'फिर से', 'पुन्हा', 'மீண்டும்', 'మళ్ళీ'],
      intent: { type: 'repeat' },
    },
    {
      phrases: ['slower', 'slow down', 'slowly', 'dheere', 'dhire', 'धीरे', 'आराम से', 'हळू', 'மெதுவாக'],
      intent: { type: 'slower' },
    },
    {
      phrases: ['faster', 'speed up', 'tez', 'तेज़', 'जल्दी', 'लवकर', 'வேகமாக'],
      intent: { type: 'faster' },
    },
    {
      phrases: ['emergency', 'help me', 'call 112', 'bachao', 'आपातकाल', 'मदद', 'इमरजेंसी'],
      intent: { type: 'emergency' },
      maxDist: 1,
    },
    {
      phrases: ['new conversation', 'start over', 'clear chat', 'naya', 'नई बातचीत', 'नया'],
      intent: { type: 'new_conversation' },
    },
    {
      phrases: [
        "didn't understand",
        'didnt understand',
        'not understand',
        'samajh nahi',
        'samjha nahi',
        'समझ नहीं',
      ],
      intent: { type: 'didnt_understand' },
    },
  ];

  for (const row of commandTable) {
    if (row.phrases.some((p) => fuzzyIncludesPhrase(normalized, p, row.maxDist ?? 1))) {
      return row.intent;
    }
  }

  return null;
}
