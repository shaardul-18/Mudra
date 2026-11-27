import type { LanguageCode } from '@/types';

const GLOSS_TO_WORD: Record<string, string> = {
  'I': 'I',
  'YOU': 'you',
  'MY': 'my',
  'YOUR': 'your',
  'NEED': 'need',
  'WANT': 'want',
  'HELP': 'help',
  'DOCTOR': 'a doctor',
  'HOSPITAL': 'the hospital',
  'MEDICINE': 'medicine',
  'PAIN': 'pain',
  'FEVER': 'fever',
  'WATER': 'water',
  'FOOD': 'food',
  'HELLO': 'hello',
  'THANK-YOU': 'thank you',
  'PLEASE': 'please',
  'SORRY': 'sorry',
  'YES': 'yes',
  'NO': 'no',
  'WAIT': 'please wait',
  'WHERE': 'where',
  'WHAT': 'what',
  'OK': 'okay',
  'NAME': 'name',
};

const PHRASE_TRANSLATIONS: Array<{ match: string; byLang: Partial<Record<LanguageCode, string>> }> = [
  {
    match: 'I NEED DOCTOR',
    byLang: {
      'hi-IN': 'मुझे डॉक्टर की ज़रूरत है',
      'mr-IN': 'मला डॉक्टरांची गरज आहे',
      'ta-IN': 'எனக்கு மருத்துவர் தேவை',
      'te-IN': 'నాకు డాక్టర్ కావాలి',
      'bn-IN': 'আমার ডাক্তার দরকার',
      'gu-IN': 'મારે ડૉક્ટરની જરૂર છે',
      'kn-IN': 'ನನಗೆ ವೈದ್ಯರು ಬೇಕು',
      'ml-IN': 'എനിക്ക് ഡോക്ടറെ വേണം',
      'pa-IN': 'ਮੈਨੂੰ ਡਾਕਟਰ ਦੀ ਲੋੜ ਹੈ',
      'or-IN': 'ମୋତେ ଡାକ୍ତର ଦରକାର',
      'en-IN': 'I need a doctor',
    },
  },
  {
    match: 'I NEED WATER',
    byLang: {
      'hi-IN': 'मुझे पानी चाहिए',
      'en-IN': 'I need water',
    },
  },
  {
    match: 'I PAIN',
    byLang: {
      'hi-IN': 'मुझे दर्द हो रहा है',
      'en-IN': 'I have pain',
    },
  },
];

/**
 * Merges consecutive single-letter fingerspelling tokens (e.g. ["R","A","M"] -> ["RAM"])
 * and builds a clean spoken sentence in the target TTS language when available.
 */
export function buildSentenceFromGlosses(tokens: string[], targetLang: LanguageCode): string {
  if (tokens.length === 0) return '';

  const merged: string[] = [];
  let fsBuffer = '';

  for (const tok of tokens) {
    const clean = tok.trim().toUpperCase();
    if (!clean) continue;
    if (/^[A-Z0-9]$/.test(clean)) {
      fsBuffer += clean;
    } else {
      if (fsBuffer) {
        merged.push(fsBuffer);
        fsBuffer = '';
      }
      merged.push(clean);
    }
  }
  if (fsBuffer) merged.push(fsBuffer);

  const joinedGloss = merged.join(' ');
  const exact = PHRASE_TRANSLATIONS.find((p) => p.match === joinedGloss);
  if (exact && exact.byLang[targetLang]) {
    return exact.byLang[targetLang]!;
  }

  const words = merged.map((tok) => GLOSS_TO_WORD[tok] ?? tok.toLowerCase());
  const sentence = words.join(' ').trim();
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
