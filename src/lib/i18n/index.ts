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
  noticeShort: string;
  recordingPrompt: string;
  hearingLabel: string;
  deafLabel: string;
  clearLabel: string;
  speakAndSend: string;
  waitingForHand: string;
  showHandFrame: string;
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
    noticeShort: 'Aid only — not a certified legal/medical interpreter. Video stays on-device.',
    recordingPrompt: 'Recording — speak now, then tap Stop',
    hearingLabel: 'Hearing',
    deafLabel: 'Deaf (ISL)',
    clearLabel: 'Clear',
    speakAndSend: 'Speak & Send',
    waitingForHand: 'Waiting for hand in frame...',
    showHandFrame: 'Show your hand clearly in frame',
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
    noticeShort: 'केवल सहायता उपकरण — वीडियो आपके डिवाइस पर ही रहता है।',
    recordingPrompt: 'सुन रहे हैं — बोलें, फिर रुकें दबाएँ',
    hearingLabel: 'सुनने वाले',
    deafLabel: 'बधिर (ISL)',
    clearLabel: 'साफ़ करें',
    speakAndSend: 'बोलें और भेजें',
    waitingForHand: 'फ़्रेम में हाथ की प्रतीक्षा...',
    showHandFrame: 'अपना हाथ फ़्रेम में साफ़ दिखाएँ',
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
    noticeShort: 'फक्त संवादासाठी मदत — व्हिडिओ तुमच्या डिव्हाइसवरच राहतो.',
    recordingPrompt: 'ऐकत आहे — बोला, नंतर थांबा दाबा',
    hearingLabel: 'ऐकणारे',
    deafLabel: 'कर्णबधिर (ISL)',
    clearLabel: 'साफ करा',
    speakAndSend: 'बोला आणि पाठवा',
    waitingForHand: 'फ्रेममध्ये हाताची प्रतीक्षा...',
    showHandFrame: 'तुमचा हात फ्रेममध्ये स्पष्ट दाखवा',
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
    noticeShort: 'உதவி கருவி மட்டுமே — வீடியோ உங்கள் சாதனத்திலேயே இருக்கும்.',
    recordingPrompt: 'கேட்கிறது — பேசிய பின் நிறுத்து அழுத்தவும்',
    hearingLabel: 'கேட்போர்',
    deafLabel: 'செவித்திறன் (ISL)',
    clearLabel: 'அழி',
    speakAndSend: 'பேசி அனுப்பு',
    waitingForHand: 'கைக்காக காத்திருக்கிறது...',
    showHandFrame: 'கையை தெளிவாகக் காட்டவும்',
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
    noticeShort: 'సహాయ సాధనం మాత్రమే — వీడియో మీ పరికరంలోనే ఉంటుంది.',
    recordingPrompt: 'వింటోంది — మాట్లాడిన తర్వాత ఆపు నొక్కండి',
    hearingLabel: 'వినిపించేవారు',
    deafLabel: 'చెవిటి (ISL)',
    clearLabel: 'క్లియర్',
    speakAndSend: 'మాట్లాడి పంపు',
    waitingForHand: 'చేయి కోసం వేచి ఉంది...',
    showHandFrame: 'ఫ్రేమ్‌లో చేయి స్పష్టంగా చూపించండి',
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
    noticeShort: 'শুধুমাত্র সহায়তার জন্য — ভিডিও আপনার ডিভাইসেই থাকে।',
    recordingPrompt: 'শুনছে — বলার পর থামুন চাপুন',
    hearingLabel: 'শ্রবণক্ষম',
    deafLabel: 'বধির (ISL)',
    clearLabel: 'মুছুন',
    speakAndSend: 'বলুন ও পাঠান',
    waitingForHand: 'ফ্রেমে হাতের অপেক্ষায়...',
    showHandFrame: 'ফ্রেমে হাত স্পষ্টভাবে দেখান',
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
    noticeShort: 'ફક્ત સહાય માટે — વિડિયો તમારા ઉપકરણ પર જ રહે છે.',
    recordingPrompt: 'સાંભળે છે — બોલ્યા પછી થોભો દબાવો',
    hearingLabel: 'સાંભળનાર',
    deafLabel: 'બધિર (ISL)',
    clearLabel: 'સાફ કરો',
    speakAndSend: 'બોલો અને મોકલો',
    waitingForHand: 'ફ્રેમમાં હાથની રાહ...',
    showHandFrame: 'ફ્રેમમાં હાથ સ્પષ્ટ બતાવો',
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
    noticeShort: 'ಸಹಾಯಕ್ಕಾಗಿ ಮಾತ್ರ — ವೀಡಿಯೊ ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ಉಳಿಯುತ್ತದೆ.',
    recordingPrompt: 'ಕೇಳುತ್ತಿದೆ — ಮಾತನಾಡಿದ ನಂತರ ನಿಲ್ಲಿಸಿ ಒತ್ತಿ',
    hearingLabel: 'ಕೇಳುವವರು',
    deafLabel: 'ಶ್ರವಣದೋಷ (ISL)',
    clearLabel: 'ತೆರವುಗೊಳಿಸಿ',
    speakAndSend: 'ಮಾತನಾಡಿ ಕಳುಹಿಸಿ',
    waitingForHand: 'ಕೈಗಾಗಿ ಕಾಯುತ್ತಿದೆ...',
    showHandFrame: 'ಫ್ರೇಮ್‌ನಲ್ಲಿ ಕೈ ಸ್ಪಷ್ಟವಾಗಿ ತೋರಿಸಿ',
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
    noticeShort: 'സഹായത്തിനായി മാത്രം — വീഡിയോ നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെ നിൽക്കും.',
    recordingPrompt: 'കേൾക്കുന്നു — സംസാരിച്ച ശേഷം നിർത്തൂ അമർത്തുക',
    hearingLabel: 'കേൾക്കുന്നവർ',
    deafLabel: 'ബധിരർ (ISL)',
    clearLabel: 'മായ്ക്കുക',
    speakAndSend: 'സംസാരിച്ച് അയയ്ക്കുക',
    waitingForHand: 'കൈയ്ക്കായി കാത്തിരിക്കുന്നു...',
    showHandFrame: 'കൈ ഫ്രെയിമിൽ വ്യക്തമായി കാണിക്കുക',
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
    noticeShort: 'ਸਿਰਫ਼ ਮਦਦ ਲਈ — ਵੀਡੀਓ ਤੁਹਾਡੇ ਡਿਵਾਈਸ ਤੇ ਹੀ ਰਹਿੰਦਾ ਹੈ।',
    recordingPrompt: 'ਸੁਣ ਰਿਹਾ ਹੈ — ਬੋਲਣ ਤੋਂ ਬਾਅਦ ਰੁਕੋ ਦਬਾਓ',
    hearingLabel: 'ਸੁਣਨ ਵਾਲੇ',
    deafLabel: 'ਬੋਲ਼ੇ (ISL)',
    clearLabel: 'ਸਾਫ਼ ਕਰੋ',
    speakAndSend: 'ਬੋਲੋ ਅਤੇ ਭੇਜੋ',
    waitingForHand: 'ਫਰੇਮ ਵਿੱਚ ਹੱਥ ਦੀ ਉਡੀਕ...',
    showHandFrame: 'ਫਰੇਮ ਵਿੱਚ ਹੱਥ ਸਾਫ਼ ਦਿਖਾਓ',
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
    noticeShort: 'କେବଳ ସହାୟତା ପାଇଁ — ଭିଡିଓ ଆପଣଙ୍କ ଡିଭାଇସରେ ରହେ।',
    recordingPrompt: 'ଶୁଣୁଛି — କହିବା ପରେ ଅଟକନ୍ତୁ ଦବାନ୍ତୁ',
    hearingLabel: 'ଶ୍ରବଣକାରୀ',
    deafLabel: 'ବଧିର (ISL)',
    clearLabel: 'ସଫା କରନ୍ତୁ',
    speakAndSend: 'କହି ପଠାନ୍ତୁ',
    waitingForHand: 'ଫ୍ରେମରେ ହାତକୁ ଅପେକ୍ଷା...',
    showHandFrame: 'ଫ୍ରେମରେ ହାତ ସ୍ପଷ୍ଟ ଦେଖାନ୍ତୁ',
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
