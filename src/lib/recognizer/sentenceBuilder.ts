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
  'GOODBYE': 'goodbye',
  'THANK-YOU': 'thank you',
  'PLEASE': 'please',
  'SORRY': 'sorry',
  'YES': 'yes',
  'NO': 'no',
  'STOP': 'stop',
  'WAIT': 'please wait',
  'WHERE': 'where',
  'WHAT': 'what',
  'OK': 'okay',
  'GOOD': 'good',
  'BAD': 'bad',
  'LOVE': 'love you',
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
    'pa-IN': 'ਕਿਰਪਾ ਕਰਕੇ ਮੇਰੀ ਮદਦ ਕਰੋ',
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
  FOOD: {
    'en-IN': 'I need food',
    'hi-IN': 'मुझे खाना चाहिए',
    'mr-IN': 'मला जेवण हवे आहे',
    'ta-IN': 'எனக்கு உணவு வேண்டும்',
    'te-IN': 'నాకు ఆహారం కావాలి',
    'bn-IN': 'আমার খাবার দরকার',
    'gu-IN': 'મારે ખોરાક જોઈએ છે',
    'kn-IN': 'ನನಗೆ ಆಹಾರ ಬೇಕು',
    'ml-IN': 'എനിക്ക് ഭക്ഷണം വേണം',
    'pa-IN': 'ਮੈਨੂੰ ਖਾਣਾ ਚਾਹੀਦਾ ਹੈ',
    'or-IN': 'ମୋତେ ଖାଦ୍ୟ ଦରକାର',
  },
  NEED: {
    'en-IN': 'I need help',
    'hi-IN': 'मुझे मदद की ज़रूरत है',
    'mr-IN': 'मला मदतीची गरज आहे',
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
  SORRY: {
    'en-IN': 'I am sorry',
    'hi-IN': 'मुझे माफ़ करें',
    'mr-IN': 'मला माफ करा',
  },
  PLEASE: {
    'en-IN': 'Please',
    'hi-IN': 'कृपया',
    'mr-IN': 'कृपया',
  },
  GOODBYE: {
    'en-IN': 'Goodbye',
    'hi-IN': 'अलविदा',
    'mr-IN': 'निरोप घेतो',
    'ta-IN': 'போய் வருகிறேன்',
    'te-IN': 'వీడ్కోలు',
    'bn-IN': 'বিদায়',
    'gu-IN': 'આવજો',
    'kn-IN': 'ವಿದಾಯ',
    'ml-IN': 'വിട',
    'pa-IN': 'ਅਲਵਿਦਾ',
    'or-IN': 'ବିଦାୟ',
  },
};

const PHRASE_TRANSLATIONS: Array<{ match: string; byLang: Partial<Record<LanguageCode, string>> }> = [
  {
    match: 'THANK-YOU GOODBYE',
    byLang: {
      'en-IN': 'Thank you, goodbye',
      'hi-IN': 'धन्यवाद, अलविदा',
    },
  },
  {
    match: 'I NEED DOCTOR',
    byLang: SINGLE_GLOSS_TRANSLATIONS.DOCTOR!,
  },
  {
    match: 'I NEED WATER',
    byLang: SINGLE_GLOSS_TRANSLATIONS.WATER!,
  },
  {
    match: 'I NEED FOOD',
    byLang: SINGLE_GLOSS_TRANSLATIONS.FOOD!,
  },
  {
    match: 'I NEED HELP',
    byLang: {
      'en-IN': 'I need help',
      'hi-IN': 'मुझे मदद की ज़रूरत है',
      'mr-IN': 'मला मदतीची गरज आहे',
      'ta-IN': 'எனக்கு உதவி தேவை',
    },
  },
  {
    match: 'HELLO I NEED HELP',
    byLang: {
      'en-IN': 'Hello, I need help',
      'hi-IN': 'नमस्ते, मुझे मदद की ज़रूरत है',
    },
  },
  {
    match: 'I NEED MEDICINE',
    byLang: {
      'en-IN': 'I need medicine',
      'hi-IN': 'मुझे दवाई चाहिए',
    },
  },
  {
    match: 'I PAIN',
    byLang: {
      'hi-IN': 'मुझे दर्द हो रहा है',
      'en-IN': 'I have pain',
    },
  },
  {
    match: 'I PAIN HELP',
    byLang: {
      'en-IN': 'I am in pain, please help me',
      'hi-IN': 'मुझे दर्द हो रहा है, कृपया मेरी मदद करें',
    },
  },
  {
    match: 'PAIN HELP',
    byLang: {
      'en-IN': 'I am in pain, please help',
      'hi-IN': 'मुझे दर्द है, कृपया मदद करें',
    },
  },
  {
    match: 'WHERE DOCTOR',
    byLang: {
      'en-IN': 'Where is the doctor?',
      'hi-IN': 'डॉक्टर कहाँ हैं?',
    },
  },
  {
    match: 'DOCTOR WHERE',
    byLang: {
      'en-IN': 'Where is the doctor?',
      'hi-IN': 'डॉक्टर कहाँ हैं?',
    },
  },
  {
    match: 'WHERE WATER',
    byLang: {
      'en-IN': 'Where can I get water?',
      'hi-IN': 'पानी कहाँ मिलेगा?',
    },
  },
  {
    match: 'WATER WHERE',
    byLang: {
      'en-IN': 'Where can I get water?',
      'hi-IN': 'पानी कहाँ मिलेगा?',
    },
  },
  {
    match: 'WHERE HOSPITAL',
    byLang: {
      'en-IN': 'Where is the hospital?',
      'hi-IN': 'अस्पताल कहाँ है?',
    },
  },
  {
    match: 'THANK-YOU HELP',
    byLang: {
      'en-IN': 'Thank you for your help',
      'hi-IN': 'आपकी मदद के लिए धन्यवाद',
    },
  },
  {
    match: 'HELP THANK-YOU',
    byLang: {
      'en-IN': 'Thank you for your help',
      'hi-IN': 'आपकी मदद के लिए धन्यवाद',
    },
  },
  {
    match: 'CALL DOCTOR',
    byLang: {
      'en-IN': 'Please call a doctor',
      'hi-IN': 'कृपया डॉक्टर को बुलाएं',
    },
  },
  {
    match: 'CALL HELP',
    byLang: {
      'en-IN': 'Please call for help',
      'hi-IN': 'कृपया मदद के लिए कॉल करें',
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

  // Handle ISL WH-question order smoothly (e.g., ["HOSPITAL", "WHERE"] -> "Where is the hospital?")
  if (merged.length === 2 && (merged[1] === 'WHERE' || merged[0] === 'WHERE')) {
    const subjectTok = merged[0] === 'WHERE' ? merged[1]! : merged[0]!;
    const subjectWord = GLOSS_TO_WORD[subjectTok] ?? subjectTok.toLowerCase();
    return `Where is ${subjectWord}?`;
  }

  const words = merged.map((tok) => GLOSS_TO_WORD[tok] ?? tok.toLowerCase());
  const sentence = words.join(' ').trim();
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
