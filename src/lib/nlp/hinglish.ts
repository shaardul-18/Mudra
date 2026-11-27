import type { LanguageCode } from '@/types';

export interface ScriptDetectionResult {
  detectedLanguage: LanguageCode | 'mixed-hinglish';
  isMixedHinglish: boolean;
  scriptsPresent: string[];
}

const SCRIPT_RANGES: Array<{ name: string; lang: LanguageCode; regex: RegExp }> = [
  { name: 'devanagari', lang: 'hi-IN', regex: /[\u0900-\u097F]/ },
  { name: 'bengali', lang: 'bn-IN', regex: /[\u0980-\u09FF]/ },
  { name: 'gurmukhi', lang: 'pa-IN', regex: /[\u0A00-\u0A7F]/ },
  { name: 'gujarati', lang: 'gu-IN', regex: /[\u0A80-\u0AFF]/ },
  { name: 'odia', lang: 'or-IN', regex: /[\u0B00-\u0B7F]/ },
  { name: 'tamil', lang: 'ta-IN', regex: /[\u0B80-\u0BFF]/ },
  { name: 'telugu', lang: 'te-IN', regex: /[\u0C00-\u0C7F]/ },
  { name: 'kannada', lang: 'kn-IN', regex: /[\u0C80-\u0CFF]/ },
  { name: 'malayalam', lang: 'ml-IN', regex: /[\u0D00-\u0D7F]/ },
];

const HINGLISH_WORDS = new Set([
  'aap', 'aapka', 'aapko', 'aaj', 'abhi', 'acha', 'accha', 'andar', 'arey',
  'baad', 'bahut', 'bataiye', 'batao', 'beemar', 'bhai', 'bukhar', 'chahiye',
  'chalo', 'dard', 'dawai', 'dekho', 'dheere', 'do', 'ek', 'ghar', 'haan',
  'hai', 'hain', 'hamara', 'hum', 'idhar', 'jaana', 'jao', 'jaldi', 'kab',
  'kahan', 'kal', 'kam', 'karo', 'kaisa', 'kaise', 'khana', 'khata', 'kitna',
  'ko', 'koi', 'kya', 'kyon', 'kyu', 'madad', 'main', 'mera', 'mere', 'mujhe',
  'naam', 'nahi', 'nahin', 'namaste', 'paani', 'paisa', 'paise', 'par', 'pehle',
  'phir', 'ruko', 'samajh', 'se', 'shukriya', 'subah', 'takleef', 'theek',
  'thik', 'tum', 'udhar', 'wahin', 'yahan', 'zaroor', 'zyada',
]);

/**
 * Phrase-level and word-level offline pivot dictionary (Hindi / Hinglish / regional common phrases -> English pivot).
 * Keeps zero-API-key clinic, banking, travel, and daily demos reliable.
 */
export const OFFLINE_PHRASE_MAP: Array<[RegExp, string]> = [
  [/आपका\s+दर्द\s+कहाँ\s+है/gu, 'where is your pain'],
  [/दर्द\s+कहाँ\s+है/gu, 'where is your pain'],
  [/आपको\s+कहाँ\s+दर्द\s+है/gu, 'where is your pain'],
  [/कहाँ\s+दर्द\s+है/gu, 'where is your pain'],
  [/aapka\s+dard\s+kahan\s+hai/gi, 'where is your pain'],
  [/dard\s+kahan\s+hai/gi, 'where is your pain'],
  [/kahan\s+dard\s+hai/gi, 'where is your pain'],
  [/kya\s+aapko\s+dard\s+hai/gi, 'do you have pain'],
  [/क्या\s+आपको\s+दर्द\s+है/gu, 'do you have pain'],
  [/mujhe\s+doctor\s+chahiye/gi, 'i need doctor'],
  [/मुझे\s+डॉक्टर\s+चाहिए/gu, 'i need doctor'],
  [/main\s+kal\s+aaunga|main\s+kal\s+aunga|main\s+kal\s+aaungi/gi, 'i will come tomorrow'],
  [/मैं\s+कल\s+आऊँगा|मैं\s+कल\s+आऊंगा|मैं\s+कल\s+आऊँगी/gu, 'i will come tomorrow'],
  [/aap\s+kahan\s+ja\s+rahe\s+hain/gi, 'where are you going'],
  [/आप\s+कहाँ\s+जा\s+रहे\s+हैं/gu, 'where are you going'],
  [/aapka\s+naam\s+kya\s+hai/gi, 'what is your name'],
  [/आपका\s+नाम\s+क्या\s+है/gu, 'what is your name'],
  [/paani\s+chahiye/gi, 'i need water'],
  [/पानी\s+चाहिए/gu, 'i need water'],
  [/samajh\s+nahi\s+aaya/gi, 'i do not understand'],
  [/समझ\s+नहीं\s+आया/gu, 'i do not understand'],
  [/dheere\s+boliye/gi, 'please speak slowly'],
  [/धीरे\s+बोलिए/gu, 'please speak slowly'],
];

export const OFFLINE_WORD_PIVOT: Record<string, string> = {
  // Devanagari core clinic/everyday vocabulary
  'नमस्ते': 'hello',
  'धन्यवाद': 'thank you',
  'शुक्रिया': 'thank you',
  'हाँ': 'yes',
  'नहीं': 'not',
  'कृपया': 'please',
  'मदद': 'help',
  'डॉक्टर': 'doctor',
  'अस्पताल': 'hospital',
  'दर्द': 'pain',
  'दवाई': 'medicine',
  'दवा': 'medicine',
  'बुखार': 'fever',
  'पानी': 'water',
  'खाना': 'food',
  'पैसा': 'money',
  'पैसे': 'money',
  'बैंक': 'bank',
  'नाम': 'name',
  'कल': 'tomorrow',
  'आज': 'today',
  'अभी': 'now',
  'सुबह': 'morning',
  'शाम': 'evening',
  'रात': 'night',
  'कहाँ': 'where',
  'क्या': 'what',
  'कब': 'when',
  'क्यों': 'why',
  'कौन': 'who',
  'कैसे': 'how',
  'मैं': 'i',
  'मुझे': 'i',
  'मेरा': 'my',
  'आप': 'you',
  'आपका': 'your',
  'तुम': 'you',
  'आना': 'come',
  'आऊँगा': 'come',
  'जाना': 'go',
  'रुकिए': 'wait',
  'समझ': 'understand',
  'ठीक': 'good',
  'है': '',
  'हैं': '',
  'हो': '',
  // Romanized Hinglish
  'namaste': 'hello',
  'shukriya': 'thank you',
  'dhanyawad': 'thank you',
  'haan': 'yes',
  'nahi': 'not',
  'nahin': 'not',
  'madad': 'help',
  'dard': 'pain',
  'dawai': 'medicine',
  'bukhar': 'fever',
  'paani': 'water',
  'khana': 'food',
  'paisa': 'money',
  'paise': 'money',
  'naam': 'name',
  'kal': 'tomorrow',
  'aaj': 'today',
  'abhi': 'now',
  'subah': 'morning',
  'kahan': 'where',
  'kya': 'what',
  'kab': 'when',
  'kyon': 'why',
  'kaun': 'who',
  'kaise': 'how',
  'main': 'i',
  'mujhe': 'i',
  'mera': 'my',
  'aap': 'you',
  'aapka': 'your',
  'aapko': 'you',
  'tum': 'you',
  'jaana': 'go',
  'aana': 'come',
  'ruko': 'wait',
  'samajh': 'understand',
  'theek': 'good',
  'thik': 'good',
  'chahiye': 'need',
  'hai': '',
  'hain': '',
  'ho': '',
  // Marathi common
  'वेदना': 'pain',
  'कुठे': 'where',
  'तुमचे': 'your',
  'पाणी': 'water',
  // Tamil common
  'வலி': 'pain',
  'எங்கே': 'where',
  'தண்ணீர்': 'water',
  'மருத்துவர்': 'doctor',
  // Telugu common
  'నొప్పి': 'pain',
  'ఎక్కడ': 'where',
  'నీరు': 'water',
  // Bengali common
  'ব্যথা': 'pain',
  'কোথায়': 'where',
  'জল': 'water',
};

export function detectScriptsAndHinglish(text: string): ScriptDetectionResult {
  const scriptsPresent: string[] = [];
  let primaryNonLatin: LanguageCode | null = null;

  for (const entry of SCRIPT_RANGES) {
    if (entry.regex.test(text)) {
      scriptsPresent.push(entry.name);
      if (!primaryNonLatin) {
        primaryNonLatin = entry.lang;
      }
    }
  }

  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasLatin) {
    scriptsPresent.push('latin');
  }

  const latinWords = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const hinglishHits = latinWords.filter((w) => HINGLISH_WORDS.has(w)).length;
  const isMixedHinglish =
    (primaryNonLatin === 'hi-IN' && hasLatin) ||
    (hasLatin && hinglishHits >= 1);

  if (isMixedHinglish) {
    return {
      detectedLanguage: 'mixed-hinglish',
      isMixedHinglish: true,
      scriptsPresent,
    };
  }

  if (primaryNonLatin) {
    return {
      detectedLanguage: primaryNonLatin,
      isMixedHinglish: false,
      scriptsPresent,
    };
  }

  return {
    detectedLanguage: 'en-IN',
    isMixedHinglish: false,
    scriptsPresent,
  };
}

/**
 * Converts Hindi / Hinglish / supported phrase strings to a clean English pivot for ISL glossing.
 */
export function pivotToEnglishOffline(text: string): string {
  let working = text.trim();
  const hadQuestionMark = /\?|？/.test(working) || /(कहाँ|क्या|कब|क्यों|कौन|कैसे|kahan|kya|kab|kyon|kaun|kaise)\b/i.test(working);

  for (const [pattern, replacement] of OFFLINE_PHRASE_MAP) {
    working = working.replace(pattern, replacement);
  }

  const tokens = working
    .replace(/[?!.,;।]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const mapped = tokens
    .map((tok) => {
      const lower = tok.toLowerCase();
      if (lower in OFFLINE_WORD_PIVOT) {
        return OFFLINE_WORD_PIVOT[lower];
      }
      if (tok in OFFLINE_WORD_PIVOT) {
        return OFFLINE_WORD_PIVOT[tok];
      }
      return tok;
    })
    .filter((tok): tok is string => Boolean(tok && tok.trim().length > 0));

  const joined = mapped.join(' ').trim();
  return hadQuestionMark && joined ? `${joined}?` : joined;
}
