import enIN from './locales/en-IN.json';
import hiIN from './locales/hi-IN.json';
import mrIN from './locales/mr-IN.json';
import taIN from './locales/ta-IN.json';
import teIN from './locales/te-IN.json';
import bnIN from './locales/bn-IN.json';
import guIN from './locales/gu-IN.json';
import knIN from './locales/kn-IN.json';
import mlIN from './locales/ml-IN.json';
import paIN from './locales/pa-IN.json';
import orIN from './locales/or-IN.json';
import type { LanguageCode } from '@/types';

export type Dictionary = typeof enIN;

const DICTIONARIES: Record<LanguageCode, Dictionary> = {
  'en-IN': enIN,
  'hi-IN': hiIN,
  'mr-IN': mrIN,
  'ta-IN': taIN,
  'te-IN': teIN,
  'bn-IN': bnIN,
  'gu-IN': guIN,
  'kn-IN': knIN,
  'ml-IN': mlIN,
  'pa-IN': paIN,
  'or-IN': orIN,
};

export interface LocalizedUiStrings {
  greetingWord: string;
  chooseLanguageTitle: string;
  chooseLanguageSubtitle: string;
  yourNameLabel: string;
  yourNamePlaceholder: string;
  continueButton: string;
  speakShort: string;
  stopShort: string;
  signShort: string;
  typeShort: string;
  tapToStart: string;
  gotIt: string;
  editProfile: string;
}

export const UI_STRINGS: Record<LanguageCode, LocalizedUiStrings> = {
  'en-IN': {
    greetingWord: 'Hello',
    chooseLanguageTitle: 'Choose your language',
    chooseLanguageSubtitle: 'The entire Mudra layout and voice bridge will adapt to your language.',
    yourNameLabel: 'Your name',
    yourNamePlaceholder: 'Enter your name',
    continueButton: 'Continue to Mudra',
    speakShort: 'Speak',
    stopShort: 'Stop',
    signShort: 'Sign',
    typeShort: 'Type a message...',
    tapToStart: 'Tap Speak or Sign below to start',
    gotIt: 'Got it',
    editProfile: 'Language / Name',
  },
  'hi-IN': {
    greetingWord: 'नमस्ते',
    chooseLanguageTitle: 'अपनी भाषा चुनें',
    chooseLanguageSubtitle: 'पूरा मुद्रा लेआउट और आवाज़ आपकी चुनी भाषा में दिखाई देगा।',
    yourNameLabel: 'आपका नाम',
    yourNamePlaceholder: 'अपना नाम लिखें',
    continueButton: 'आगे बढ़ें',
    speakShort: 'बोलें',
    stopShort: 'रुकें',
    signShort: 'साइन',
    typeShort: 'संदेश लिखें...',
    tapToStart: 'शुरू करने के लिए नीचे बोलें या साइन चुनें',
    gotIt: 'ठीक है',
    editProfile: 'भाषा / नाम',
  },
  'mr-IN': {
    greetingWord: 'नमस्कार',
    chooseLanguageTitle: 'तुमची भाषा निवडा',
    chooseLanguageSubtitle: 'संपूर्ण मुद्रा लेआउट आणि आवाज तुमच्या भाषेत दिसेल.',
    yourNameLabel: 'तुमचे नाव',
    yourNamePlaceholder: 'तुमचे नाव लिहा',
    continueButton: 'पुढे जा',
    speakShort: 'बोला',
    stopShort: 'थांबा',
    signShort: 'साइन',
    typeShort: 'संदेश लिहा...',
    tapToStart: 'सुरू करण्यासाठी खाली बोला किंवा साइन दाबा',
    gotIt: 'समजले',
    editProfile: 'भाषा / नाव',
  },
  'ta-IN': {
    greetingWord: 'வணக்கம்',
    chooseLanguageTitle: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
    chooseLanguageSubtitle: 'முழு முத்ரா வடிவமைப்பும் குரலும் உங்கள் மொழியில் இருக்கும்.',
    yourNameLabel: 'உங்கள் பெயர்',
    yourNamePlaceholder: 'பெயரை உள்ளிடவும்',
    continueButton: 'தொடரவும்',
    speakShort: 'பேசு',
    stopShort: 'நிறுத்து',
    signShort: 'சைகை',
    typeShort: 'செய்தி எழுதவும்...',
    tapToStart: 'தொடங்க கீழே பேசு அல்லது சைகை அழுத்தவும்',
    gotIt: 'புரிந்தது',
    editProfile: 'மொழி / பெயர்',
  },
  'te-IN': {
    greetingWord: 'నమస్కారం',
    chooseLanguageTitle: 'మీ భాషను ఎంచుకోండి',
    chooseLanguageSubtitle: 'మొత్తం ముద్ర లేఅవుట్ మరియు వాయిస్ మీ భాషలో కనిపిస్తుంది.',
    yourNameLabel: 'మీ పేరు',
    yourNamePlaceholder: 'మీ పేరు నమోదు చేయండి',
    continueButton: 'కొనసాగండి',
    speakShort: 'మాట్లాడు',
    stopShort: 'ఆపు',
    signShort: 'సైన్',
    typeShort: 'సందేశం రాయండి...',
    tapToStart: 'ప్రారంభించడానికి మాట్లాడు లేదా సైన్ నొక్కండి',
    gotIt: 'అర్థమైంది',
    editProfile: 'భాష / పేరు',
  },
  'bn-IN': {
    greetingWord: 'নমস্কার',
    chooseLanguageTitle: 'আপনার ভাষা বেছে নিন',
    chooseLanguageSubtitle: 'সম্পূর্ণ মুদ্রা লেআউট ও ভয়েস আপনার ভাষায় দেখাবে।',
    yourNameLabel: 'আপনার নাম',
    yourNamePlaceholder: 'আপনার নাম লিখুন',
    continueButton: 'এগিয়ে যান',
    speakShort: 'বলুন',
    stopShort: 'থামুন',
    signShort: 'সাইন',
    typeShort: 'বার্তা লিখুন...',
    tapToStart: 'শুরু করতে নিচে বলুন বা সাইন চাপুন',
    gotIt: 'বুঝেছি',
    editProfile: 'ভাষা / নাম',
  },
  'gu-IN': {
    greetingWord: 'નમસ્તે',
    chooseLanguageTitle: 'તમારી ભાષા પસંદ કરો',
    chooseLanguageSubtitle: 'આખું મુદ્રા લેઆઉટ અને વૉઇસ તમારી ભાષામાં દેખાશે.',
    yourNameLabel: 'તમારું નામ',
    yourNamePlaceholder: 'તમારું નામ લખો',
    continueButton: 'આગળ વધો',
    speakShort: 'બોલો',
    stopShort: 'થોભો',
    signShort: 'સાઇન',
    typeShort: 'સંદેશ લખો...',
    tapToStart: 'શરૂ કરવા નીચે બોલો અથવા સાઇન દબાવો',
    gotIt: 'સમજાયું',
    editProfile: 'ભાષા / નામ',
  },
  'kn-IN': {
    greetingWord: 'ನಮಸ್ಕಾರ',
    chooseLanguageTitle: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    chooseLanguageSubtitle: 'ಸಂಪೂರ್ಣ ಮುದ್ರಾ ವಿನ್ಯಾಸ ಮತ್ತು ಧ್ವನಿ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.',
    yourNameLabel: 'ನಿಮ್ಮ ಹೆಸರು',
    yourNamePlaceholder: 'ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ',
    continueButton: 'ಮುಂದುವರಿಸಿ',
    speakShort: 'ಮಾತನಾಡಿ',
    stopShort: 'ನಿಲ್ಲಿಸಿ',
    signShort: 'ಸೈನ್',
    typeShort: 'ಸಂದೇಶ ಬರೆಯಿರಿ...',
    tapToStart: 'ಪ್ರಾರಂಭಿಸಲು ಕೆಳಗೆ ಮಾತನಾಡಿ ಅಥವಾ ಸೈನ್ ಒತ್ತಿ',
    gotIt: 'ಸರಿ',
    editProfile: 'ಭಾಷೆ / ಹೆಸರು',
  },
  'ml-IN': {
    greetingWord: 'നമസ്കാരം',
    chooseLanguageTitle: 'നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക',
    chooseLanguageSubtitle: 'മുദ്രയുടെ മുഴുവൻ ലേഔട്ടും ശബ്ദവും നിങ്ങളുടെ ഭാഷയിലായിരിക്കും.',
    yourNameLabel: 'നിങ്ങളുടെ പേര്',
    yourNamePlaceholder: 'പേര് നൽകുക',
    continueButton: 'തുടരുക',
    speakShort: 'സംസാരിക്കൂ',
    stopShort: 'നിർത്തൂ',
    signShort: 'സൈൻ',
    typeShort: 'സന്ദേശം ടൈപ്പ് ചെയ്യൂ...',
    tapToStart: 'തുടങ്ങാൻ താഴെ സംസാരിക്കൂ അല്ലെങ്കിൽ സൈൻ അമർത്തൂ',
    gotIt: 'മനസ്സിലായി',
    editProfile: 'ഭാഷ / പേര്',
  },
  'pa-IN': {
    greetingWord: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
    chooseLanguageTitle: 'ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ',
    chooseLanguageSubtitle: 'ਪੂਰਾ ਮੁਦਰਾ ਲੇਆਉਟ ਅਤੇ ਆਵਾਜ਼ ਤੁਹਾਡੀ ਭਾਸ਼ਾ ਵਿੱਚ ਦਿਖਾਈ ਦੇਵੇਗਾ।',
    yourNameLabel: 'ਤੁਹਾਡਾ ਨਾਮ',
    yourNamePlaceholder: 'ਆਪਣਾ ਨਾਮ ਲਿਖੋ',
    continueButton: 'ਅੱਗੇ ਵਧੋ',
    speakShort: 'ਬੋਲੋ',
    stopShort: 'ਰੁਕੋ',
    signShort: 'ਸਾਈਨ',
    typeShort: 'ਸੁਨੇਹਾ ਲਿਖੋ...',
    tapToStart: 'ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਹੇਠਾਂ ਬੋਲੋ ਜਾਂ ਸਾਈਨ ਦਬਾਓ',
    gotIt: 'ਠੀਕ ਹੈ',
    editProfile: 'ਭਾਸ਼ਾ / ਨਾਮ',
  },
  'or-IN': {
    greetingWord: 'ନମସ୍କାର',
    chooseLanguageTitle: 'ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ',
    chooseLanguageSubtitle: 'ସମ୍ପୂର୍ଣ୍ଣ ମୁଦ୍ରା ଲେଆଉଟ୍ ଏବଂ ଭଏସ୍ ଆପଣଙ୍କ ଭାଷାରେ ଦେଖାଯିବ।',
    yourNameLabel: 'ଆପଣଙ୍କ ନାମ',
    yourNamePlaceholder: 'ଆପଣଙ୍କ ନାମ ଲେଖନ୍ତୁ',
    continueButton: 'ଆଗକୁ ବଢ଼ନ୍ତୁ',
    speakShort: 'କୁହନ୍ତୁ',
    stopShort: 'ଅଟକନ୍ତୁ',
    signShort: 'ସାଇନ୍',
    typeShort: 'ବାର୍ତ୍ତା ଲେଖନ୍ତୁ...',
    tapToStart: 'ଆରମ୍ଭ କରିବାକୁ ତଳେ କୁହନ୍ତୁ କିମ୍ବା ସାଇନ୍ ଦବାନ୍ତୁ',
    gotIt: 'ବୁଝିଗଲି',
    editProfile: 'ଭାଷା / ନାମ',
  },
};

export function getDictionary(lang: LanguageCode): Dictionary {
  return DICTIONARIES[lang] ?? enIN;
}

export function getUiStrings(lang: LanguageCode): LocalizedUiStrings {
  return UI_STRINGS[lang] ?? UI_STRINGS['en-IN'];
}

/**
 * Formats localized greeting: e.g. "Hello Aamir" (en-IN), "नमस्ते Aamir" (hi-IN), "வணக்கம் Aamir" (ta-IN).
 */
export function formatGreeting(lang: LanguageCode, userName?: string): string {
  const hello = getUiStrings(lang).greetingWord;
  const clean = (userName ?? '').trim();
  return clean ? `${hello} ${clean}` : hello;
}
