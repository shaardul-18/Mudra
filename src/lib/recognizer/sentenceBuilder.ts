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
  'GOOD': 'good',
  'BAD': 'bad',
  'LOVE': 'thank you',
  'CALL': 'call',
  'NAME': 'name',
};

const SINGLE_GLOSS_TRANSLATIONS: Record<string, Partial<Record<LanguageCode, string>>> = {
  HELLO: {
    'en-IN': 'Hello',
    'hi-IN': 'नमस्ते',
    'mr-IN': 'नमस्कार',
    'ta-IN': 'வணக்கம்',
    'te-IN': 'నమస్కారం',
    'bn-IN': 'নমস্কার',
    'gu-IN': 'નમસ્તે',
    'kn-IN': 'ನಮಸ್ಕಾರ',
    'ml-IN': 'നമസ്കാരം',
    'pa-IN': 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
    'or-IN': 'ନମସ୍କାର',
  },
  HELP: {
    'en-IN': 'Please help me',
    'hi-IN': 'कृपया मेरी मदद करें',
    'mr-IN': 'कृपया मला मदत करा',
    'ta-IN': 'தயவுசெய்து எனக்கு உதவுங்கள்',
    'te-IN': 'దయచేసి నాకు సహాయం చేయండి',
    'bn-IN': 'অনুগ্রহ করে আমাকে সাহায্য করুন',
    'gu-IN': 'કૃપા કરીને મારી મદદ કરો',
    'kn-IN': 'ದಯವಿಟ್ಟು ನನಗೆ ಸಹಾಯ ಮಾಡಿ',
    'ml-IN': 'ദയവായി എന്നെ സഹായിക്കൂ',
    'pa-IN': 'ਕਿਰਪਾ ਕਰਕੇ ਮੇਰੀ ਮਦਦ ਕਰੋ',
    'or-IN': 'ଦୟାକରି ମୋତେ ସାହାଯ୍ୟ କରନ୍ତୁ',
  },
  WATER: {
    'en-IN': 'I need water',
    'hi-IN': 'मुझे पानी चाहिए',
    'mr-IN': 'मला पाणी हवे आहे',
    'ta-IN': 'எனக்கு தண்ணீர் வேண்டும்',
    'te-IN': 'నాకు నీరు కావాలి',
    'bn-IN': 'আমার জল দরকার',
    'gu-IN': 'મારે પાણી જોઈએ છે',
    'kn-IN': 'ನನಗೆ ನೀರು ಬೇಕು',
    'ml-IN': 'എനിക്ക് വെള്ളം വേണം',
    'pa-IN': 'ਮੈਨੂੰ ਪਾਣੀ ਚਾਹੀਦਾ ਹੈ',
    'or-IN': 'ମୋତେ ପାଣି ଦରକାର',
  },
  DOCTOR: {
    'en-IN': 'I need a doctor',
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
  },
  YES: {
    'en-IN': 'Yes',
    'hi-IN': 'हाँ',
    'mr-IN': 'होय',
    'ta-IN': 'ஆம்',
    'te-IN': 'అవును',
    'bn-IN': 'হ্যাঁ',
    'gu-IN': 'હા',
    'kn-IN': 'ಹೌದು',
    'ml-IN': 'അതെ',
    'pa-IN': 'ਹਾਂ',
    'or-IN': 'ହଁ',
  },
  NO: {
    'en-IN': 'No',
    'hi-IN': 'नहीं',
    'mr-IN': 'नाही',
    'ta-IN': 'இல்லை',
    'te-IN': 'కాదు',
    'bn-IN': 'না',
    'gu-IN': 'ના',
    'kn-IN': 'ಇಲ್ಲ',
    'ml-IN': 'ഇല്ല',
    'pa-IN': 'ਨਹੀਂ',
    'or-IN': 'ନା',
  },
  'THANK-YOU': {
    'en-IN': 'Thank you',
    'hi-IN': 'धन्यवाद',
    'mr-IN': 'धन्यवाद',
    'ta-IN': 'நன்றி',
    'te-IN': 'ధన్యవాదాలు',
    'bn-IN': 'ধন্যবাদ',
    'gu-IN': 'આભાર',
    'kn-IN': 'ಧನ್ಯವಾದಗಳು',
    'ml-IN': 'നന്ദി',
    'pa-IN': 'ਧੰਨਵਾਦ',
    'or-IN': 'ଧନ୍ୟବାଦ',
  },
};

const PHRASE_TRANSLATIONS: Array<{ match: string; byLang: Partial<Record<LanguageCode, string>> }> = [
  {
    match: 'I NEED DOCTOR',
    byLang: SINGLE_GLOSS_TRANSLATIONS.DOCTOR!,
  },
  {
    match: 'I NEED WATER',
    byLang: SINGLE_GLOSS_TRANSLATIONS.WATER!,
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
 * and builds a natural spoken sentence in the target TTS language.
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

  if (merged.length === 1) {
    const singleMap = SINGLE_GLOSS_TRANSLATIONS[merged[0]!];
    if (singleMap && singleMap[targetLang]) {
      return singleMap[targetLang]!;
    }
  }

  const words = merged.map((tok) => GLOSS_TO_WORD[tok] ?? tok.toLowerCase());
  const sentence = words.join(' ').trim();
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
