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
  'aap', 'aapka', 'aapko', 'aaj', 'abhi', 'acha', 'accha', 'alvida', 'andar', 'arey',
  'baad', 'bahut', 'bataiye', 'batao', 'beemar', 'bhai', 'bukhar', 'chahiye',
  'chalo', 'dard', 'dawai', 'dekho', 'dhanyawad', 'dheere', 'do', 'ek', 'ghar', 'haan',
  'hai', 'hain', 'hamara', 'hum', 'idhar', 'jaana', 'jao', 'jaldi', 'kab',
  'kahan', 'kal', 'kam', 'karo', 'kaisa', 'kaise', 'khana', 'khata', 'kitna',
  'ko', 'koi', 'krupaya', 'kya', 'kyon', 'kyu', 'maaf', 'madad', 'madat', 'main', 'mera', 'mere', 'mujhe',
  'naam', 'nahi', 'nahin', 'namaste', 'namaskar', 'paani', 'pani', 'paisa', 'paise', 'par', 'pehle',
  'phir', 'ruko', 'samajh', 'se', 'shukriya', 'subah', 'takleef', 'theek',
  'thik', 'tum', 'udhar', 'wahin', 'yahan', 'zaroor', 'zyada',
]);

/**
 * Phrase-level and word-level offline pivot dictionary covering all 11 Indian languages + Hinglish.
 */
export const OFFLINE_PHRASE_MAP: Array<[RegExp, string]> = [
  // Hindi & Hinglish phrases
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
  [/मुझे\s+डॉक्टर\s+(की\s+ज़रूरत\s+है|चाहिए)/gu, 'i need doctor'],
  [/मुझे\s+मदद\s+(चाहिए|करो|करें)/gu, 'please help me'],
  [/कृपया\s+मेरी\s+मदद\s+करें/gu, 'please help me'],
  [/mujhe\s+madad\s+chahiye/gi, 'i need help'],
  [/main\s+kal\s+aaunga|main\s+kal\s+aunga|main\s+kal\s+aaungi/gi, 'i will come tomorrow'],
  [/मैं\s+कल\s+आऊँगा|मैं\s+कल\s+आऊंगा|मैं\s+कल\s+आऊँगी/gu, 'i will come tomorrow'],
  [/aap\s+kahan\s+ja\s+rahe\s+hain/gi, 'where are you going'],
  [/आप\s+कहाँ\s+जा\s+रहे\s+हैं/gu, 'where are you going'],
  [/aapka\s+naam\s+kya\s+hai/gi, 'what is your name'],
  [/आपका\s+नाम\s+क्या\s+है/gu, 'what is your name'],
  [/paani\s+chahiye/gi, 'i need water'],
  [/मुझे\s+पानी\s+चाहिए|पानी\s+चाहिए/gu, 'i need water'],
  [/samajh\s+nahi\s+aaya/gi, 'i do not understand'],
  [/समझ\s+नहीं\s+आया/gu, 'i do not understand'],
  [/dheere\s+boliye/gi, 'please speak slowly'],
  [/धीरे\s+बोलिए/gu, 'please speak slowly'],
  // Marathi phrases
  [/मला\s+मदत\s+हवी\s+आहे|कृपया\s+मला\s+मदत\s+करा/gu, 'please help me'],
  [/मला\s+डॉक्टर\s+हवे\s+आहेत|मला\s+डॉक्टरांची\s+गरज\s+आहे/gu, 'i need doctor'],
  [/मला\s+पाणी\s+हवे\s+आहे/gu, 'i need water'],
  [/मला\s+माफ\s+करा/gu, 'i am sorry'],
  [/तुमचे\s+नाव\s+काय\s+आहे/gu, 'what is your name'],
  // Tamil phrases
  [/எனக்கு\s+உதவி\s+வேண்டும்|தயவுசெய்து\s+எனக்கு\s+உதவுங்கள்/gu, 'please help me'],
  [/எனக்கு\s+மருத்துவர்\s+தேவை/gu, 'i need doctor'],
  [/எனக்கு\s+தண்ணீர்\s+வேண்டும்/gu, 'i need water'],
  [/மன்னிக்கவும்/gu, 'sorry'],
  [/நன்றி/gu, 'thank you'],
  // Telugu phrases
  [/నాకు\s+సహాయం\s+కావాలి|దయచేసి\s+నాకు\s+సహాయం\s+చేయండి/gu, 'please help me'],
  [/నాకు\s+డాక్టర్\s+కావాలి/gu, 'i need doctor'],
  [/నాకు\s+నీరు\s+కావాలి/gu, 'i need water'],
  [/క్షమించండి/gu, 'sorry'],
  [/ధన్యవాదాలు/gu, 'thank you'],
  // Bengali phrases
  [/আমাকে\s+সাহায্য\s+করুন/gu, 'please help me'],
  [/আমার\s+ডাক্তার\s+দরকার/gu, 'i need doctor'],
  [/আমার\s+জল\s+দরকার/gu, 'i need water'],
  [/দুঃখিত/gu, 'sorry'],
  // Gujarati phrases
  [/મને\s+મદદ\s+જોઈએ\s+છે|કૃપા\s+કરીને\s+મારી\s+મદદ\s+કરો/gu, 'please help me'],
  [/મારે\s+ડૉક્ટરની\s+જરૂર\s+છે/gu, 'i need doctor'],
  [/મારે\s+પાણી\s+જોઈએ\s+છે/gu, 'i need water'],
  [/માફ\s+કરશો/gu, 'sorry'],
  // Kannada phrases
  [/ನನಗೆ\s+ಸಹಾಯ\s+ಬೇಕು|ದಯವಿಟ್ಟು\s+ನನಗೆ\s+ಸಹಾಯ\s+ಮಾಡಿ/gu, 'please help me'],
  [/ನನಗೆ\s+ವೈದ್ಯರು\s+ಬೇಕು/gu, 'i need doctor'],
  [/ನನಗೆ\s+ನೀರು\s+ಬೇಕು/gu, 'i need water'],
  [/ಕ್ಷಮಿಸಿ/gu, 'sorry'],
  // Malayalam phrases
  [/എനിക്ക്\s+സഹായം\s+വേണം|ദയവായി\s+എന്നെ\s+സഹായിക്കൂ/gu, 'please help me'],
  [/എനിക്ക്\s+ഡോക്ടറെ\s+വേണം/gu, 'i need doctor'],
  [/എനിക്ക്\s+വെള്ളം\s+വേണം/gu, 'i need water'],
  [/ക്ഷമിക്കണം/gu, 'sorry'],
  // Punjabi phrases
  [/ਮੈਨੂੰ\s+ਮਦਦ\s+ਚਾਹੀਦੀ\s+ਹੈ|ਕਿਰਪਾ\s+ਕਰਕੇ\s+ਮੇਰੀ\s+ਮਦਦ\s+ਕਰੋ/gu, 'please help me'],
  [/ਮੈਨੂੰ\s+ਡਾਕਟਰ\s+ਦੀ\s+ਲੋੜ\s+ਹੈ/gu, 'i need doctor'],
  [/ਮੈਨੂੰ\s+ਪਾਣੀ\s+ਚਾਹੀਦਾ\s+ਹੈ/gu, 'i need water'],
  [/ਮਾਫ਼\s+ਕਰਨਾ/gu, 'sorry'],
  // Odia phrases
  [/ମୋତେ\s+ସାହାଯ୍ୟ\s+ଦରକାର|ଦୟାକରି\s+ମୋତେ\s+ସାହାଯ୍ୟ\s+କରନ୍ତୁ/gu, 'please help me'],
  [/ମୋତେ\s+ଡାକ୍ତର\s+ଦରକାର/gu, 'i need doctor'],
  [/ମୋତେ\s+ପାଣି\s+ଦରକାର/gu, 'i need water'],
  [/କ୍ଷମା\s+କରିବେ/gu, 'sorry'],
];

export const OFFLINE_WORD_PIVOT: Record<string, string> = {
  // Hindi (Devanagari)
  'नमस्ते': 'hello', 'नमस्कार': 'hello', 'अलविदा': 'goodbye', 'धन्यवाद': 'thank-you', 'शुक्रिया': 'thank-you',
  'माफ़': 'sorry', 'माफ': 'sorry', 'क्षमा': 'sorry', 'हाँ': 'yes', 'नहीं': 'not', 'मत': 'not',
  'कृपया': 'please', 'मदद': 'help', 'सहायता': 'help', 'डॉक्टर': 'doctor', 'अस्पताल': 'hospital',
  'दर्द': 'pain', 'पीड़ा': 'pain', 'दवाई': 'medicine', 'दवा': 'medicine', 'बुखार': 'fever',
  'पानी': 'water', 'जल': 'water', 'खाना': 'food', 'भोजन': 'food', 'भूख': 'food',
  'पैसा': 'money', 'पैसे': 'money', 'बैंक': 'bank', 'खाता': 'account', 'कार्ड': 'card', 'फॉर्म': 'form',
  'नाम': 'name', 'फोन': 'phone', 'फ़ोन': 'phone', 'नंबर': 'phone', 'घर': 'home', 'पता': 'address',
  'कल': 'tomorrow', 'आज': 'today', 'अभी': 'now', 'सुबह': 'morning', 'शाम': 'evening', 'रात': 'night',
  'कहाँ': 'where', 'कहां': 'where', 'क्या': 'what', 'कब': 'when', 'क्यों': 'why', 'कौन': 'who', 'कैसे': 'how',
  'मैं': 'i', 'मुझे': 'i', 'मेरा': 'my', 'मेरी': 'my', 'हम': 'we', 'आप': 'you', 'आपका': 'your', 'तुम': 'you', 'तुम्हारा': 'your',
  'आना': 'come', 'आओ': 'come', 'आइए': 'come', 'आऊँगा': 'come', 'जाना': 'go', 'जाओ': 'go', 'जाइए': 'go',
  'रुकिए': 'wait', 'रुको': 'wait', 'बंद': 'stop', 'दोहराओ': 'repeat', 'दोहराएं': 'repeat',
  'समझ': 'understand', 'बोलो': 'speak', 'बोलिए': 'speak', 'सुनो': 'hear', 'देखो': 'see', 'लिखो': 'write', 'पढ़ो': 'read',
  'चाहिए': 'need', 'ज़रूरत': 'need', 'जरूरत': 'need', 'चाहता': 'want', 'अच्छा': 'good', 'ठीक': 'ok', 'बुरा': 'bad',
  'ट्रेन': 'train', 'बस': 'bus', 'टिकट': 'ticket', 'स्टेशन': 'station', 'पुलिस': 'police', 'आपातकाल': 'emergency', 'परिवार': 'family',
  'बाएँ': 'left', 'दाएँ': 'right', 'सीधे': 'straight', 'धीरे': 'slow', 'जल्दी': 'fast',
  'है': '', 'हैं': '', 'हूँ': '', 'हो': '', 'था': '', 'थी': '', 'को': '', 'की': '', 'का': '', 'के': '', 'में': '', 'से': '', 'करो': '', 'करें': '', 'दो': 'give',

  // Romanized Hinglish & Regional Romanized
  'namaste': 'hello', 'namaskar': 'hello', 'alvida': 'goodbye', 'bye': 'goodbye',
  'shukriya': 'thank-you', 'dhanyawad': 'thank-you', 'dhanyavaad': 'thank-you', 'nandri': 'thank-you',
  'maaf': 'sorry', 'haan': 'yes', 'nahi': 'not', 'nahin': 'not', 'krupaya': 'please', 'kripya': 'please',
  'madad': 'help', 'madat': 'help', 'sahayam': 'help', 'sahayata': 'help',
  'dard': 'pain', 'dukhava': 'pain', 'noppi': 'pain', 'vali': 'pain',
  'dawai': 'medicine', 'bukhar': 'fever', 'paani': 'water', 'pani': 'water', 'thanni': 'water', 'neellu': 'water', 'jol': 'water',
  'khana': 'food', 'paisa': 'money', 'paise': 'money', 'naam': 'name',
  'kal': 'tomorrow', 'aaj': 'today', 'abhi': 'now', 'subah': 'morning', 'kahan': 'where', 'kya': 'what',
  'kab': 'when', 'kyon': 'why', 'kaun': 'who', 'kaise': 'how', 'kuthe': 'where', 'enga': 'where', 'ekkada': 'where',
  'main': 'i', 'mujhe': 'i', 'mala': 'i', 'naku': 'i', 'enakku': 'i', 'mera': 'my', 'aap': 'you', 'aapka': 'your', 'aapko': 'you', 'tum': 'you',
  'jaana': 'go', 'aana': 'come', 'ruko': 'wait', 'nillu': 'wait', 'samajh': 'understand', 'theek': 'ok', 'thik': 'ok',
  'chahiye': 'need', 'havi': 'need', 'vena': 'need', 'kaavali': 'need', 'dorkar': 'need',
  'hai': '', 'hain': '', 'ho': '', 'aahe': '', 'hunn': '',

  // Marathi (मराठी)
  'नमस्कारा': 'hello', 'आभार': 'thank-you', 'निरोप': 'goodbye', 'होय': 'yes', 'नाही': 'not',
  'मदत': 'help', 'वेदना': 'pain', 'दुखणे': 'pain', 'औषध': 'medicine', 'ताप': 'fever',
  'पाणी': 'water', 'जेवण': 'food', 'अन्न': 'food', 'नाव': 'name', 'कुठे': 'where', 'काय': 'what',
  'केव्हा': 'when', 'कोण': 'who', 'कसे': 'how', 'मी': 'i', 'मला': 'i', 'माझे': 'my',
  'तुम्ही': 'you', 'तुमचे': 'your', 'हवे': 'need', 'गरज': 'need', 'पाहिजे': 'need', 'थांबा': 'wait', 'चांगले': 'good', 'वाईट': 'bad',
  'उद्या': 'tomorrow', 'आता': 'now', 'आहे': '', 'आहेत': '', 'करा': '', 'हवेत': 'need',

  // Tamil (தமிழ்)
  'வணக்கம்': 'hello', 'நன்றி': 'thank-you', 'பிரியாவிடை': 'goodbye', 'மன்னிக்கவும்': 'sorry',
  'ஆம்': 'yes', 'இல்லை': 'not', 'தயவுசெய்து': 'please', 'உதவி': 'help', 'மருத்துவர்': 'doctor', 'மருத்துவமனை': 'hospital',
  'மருந்து': 'medicine', 'காய்ச்சல்': 'fever', 'வலி': 'pain', 'தண்ணீர்': 'water', 'உணவு': 'food', 'சாப்பாடு': 'food',
  'பணம்': 'money', 'வங்கி': 'bank', 'பெயர்': 'name', 'எங்கே': 'where', 'என்ன': 'what', 'எப்போது': 'when', 'ஏன்': 'why', 'யார்': 'who', 'எப்படி': 'how',
  'நான்': 'i', 'எனக்கு': 'i', 'என்': 'my', 'நீங்கள்': 'you', 'உங்கள்': 'your', 'வேண்டும்': 'need', 'தேவை': 'need',
  'நிறுத்து': 'stop', 'காத்திருங்கள்': 'wait', 'நல்ல': 'good', 'கெட்ட': 'bad', 'நாளை': 'tomorrow', 'இன்று': 'today', 'இப்போது': 'now',
  'உள்ளது': '', 'இருக்கிறது': '', 'ஆகும்': '',

  // Telugu (తెలుగు)
  'నమస్కారం': 'hello', 'ధన్యవాదాలు': 'thank-you', 'వీడ్కోలు': 'goodbye', 'క్షమించండి': 'sorry',
  'అవును': 'yes', 'కాదు': 'not', 'లేదు': 'not', 'దయచేసి': 'please', 'సహాయం': 'help', 'డాక్టర్': 'doctor', 'వైద్యుడు': 'doctor',
  'ఆసుపత్రి': 'hospital', 'మందు': 'medicine', 'జ్వరం': 'fever', 'నొప్పి': 'pain', 'నీరు': 'water', 'మంచినీళ్ళు': 'water', 'ఆహారం': 'food', 'భోజనం': 'food',
  'డబ్బు': 'money', 'పేరు': 'name', 'ఎక్కడ': 'where', 'ఏమిటి': 'what', 'ఎప్పుడు': 'when', 'ఎందుకు': 'why', 'ఎవరు': 'who', 'ఎలా': 'how',
  'నేను': 'i', 'నాకు': 'i', 'నా': 'my', 'మీరు': 'you', 'మీ': 'your', 'కావాలి': 'need', 'అవసరం': 'need',
  'ఆపు': 'stop', 'ఆగండి': 'wait', 'మంచిది': 'good', 'చెడ్డది': 'bad', 'రేపు': 'tomorrow', 'ఈరోజు': 'today', 'ఇప్పుడు': 'now',
  'ఉంది': '', 'ఉన్నారు': '', 'అండి': '',

  // Bengali (বাংলা)
  'নমস্কার': 'hello', 'হ্যালো': 'hello', 'ধন্যবাদ': 'thank-you', 'বিদায়': 'goodbye', 'দুঃখিত': 'sorry',
  'হ্যাঁ': 'yes', 'না': 'not', 'নয়': 'not', 'অনুগ্রহ': 'please', 'সাহায্য': 'help', 'ডাক্তার': 'doctor', 'হাসপাতাল': 'hospital',
  'ওষুধ': 'medicine', 'জ্বর': 'fever', 'ব্যথা': 'pain', 'জল': 'water', 'পানি': 'water', 'খাবার': 'food',
  'টাকা': 'money', 'নাম': 'name', 'কোথায়': 'where', 'কি': 'what', 'কী': 'what', 'কখন': 'when', 'কেন': 'why', 'কে': 'who', 'কেমন': 'how',
  'আমি': 'i', 'আমার': 'my', 'আমাকে': 'i', 'আপনি': 'you', 'আপনার': 'your', 'তুমি': 'you', 'দরকার': 'need', 'চাই': 'want',
  'থামুন': 'stop', 'অপেক্ষা': 'wait', 'ভালো': 'good', 'খারাপ': 'bad', 'আগামীকাল': 'tomorrow', 'আজ': 'today', 'এখন': 'now',
  'আছে': '', 'হয়': '', 'করে': '', 'করুন': '',

  // Gujarati (ગુજરાતી)
  'નમસ્તે': 'hello', 'આભાર': 'thank-you', 'આવજો': 'goodbye', 'માફ': 'sorry',
  'હા': 'yes', 'ના': 'not', 'નથી': 'not', 'કૃપા': 'please', 'મદદ': 'help', 'ડૉક્ટર': 'doctor', 'હોસ્પિટલ': 'hospital',
  'દવા': 'medicine', 'તાવ': 'fever', 'દુખાવો': 'pain', 'પાણી': 'water', 'ખોરાક': 'food', 'જમવાનું': 'food',
  'પૈસા': 'money', 'નામ': 'name', 'ક્યાં': 'where', 'શું': 'what', 'ક્યારે': 'when', 'કેમ': 'why', 'કોણ': 'who', 'કેવી': 'how',
  'હું': 'i', 'મને': 'i', 'મારું': 'my', 'મારે': 'i', 'તમે': 'you', 'તમારું': 'your', 'જોઈએ': 'need', 'જરૂર': 'need',
  'રોકો': 'stop', 'રાહ': 'wait', 'સારું': 'good', 'ખરાબ': 'bad', 'આવતીકાલે': 'tomorrow', 'આજે': 'today', 'અત્યારે': 'now',
  'છે': '', 'છું': '', 'કરો': '',

  // Kannada (ಕನ್ನಡ)
  'ನಮಸ್ಕಾರ': 'hello', 'ಧನ್ಯವಾದಗಳು': 'thank-you', 'ವಿದಾಯ': 'goodbye', 'ಕ್ಷಮಿಸಿ': 'sorry',
  'ಹೌದು': 'yes', 'ಇಲ್ಲ': 'not', 'ಬೇಡ': 'not', 'ದಯವಿಟ್ಟು': 'please', 'ಸಹಾಯ': 'help', 'ವೈದ್ಯರು': 'doctor', 'ಆಸ್ಪತ್ರೆ': 'hospital',
  'ಔಷಧಿ': 'medicine', 'ಜ್ವರ': 'fever', 'ನೋವು': 'pain', 'ನೀರು': 'water', 'ಆಹಾರ': 'food', 'ಊಟ': 'food',
  'ಹಣ': 'money', 'ಹೆಸರು': 'name', 'ಎಲ್ಲಿ': 'where', 'ಏನು': 'what', 'ಯಾವಾಗ': 'when', 'ಏಕೆ': 'why', 'ಯಾರು': 'who', 'ಹೇಗೆ': 'how',
  'ನಾನು': 'i', 'ನನಗೆ': 'i', 'ನನ್ನ': 'my', 'ನೀವು': 'you', 'ನಿಮ್ಮ': 'your', 'ಬೇಕು': 'need',
  'ನಿಲ್ಲಿಸಿ': 'stop', 'ಕಾಯಿರಿ': 'wait', 'ಒಳ್ಳೆಯದು': 'good', 'ಕೆಟ್ಟದು': 'bad', 'ನಾಳೆ': 'tomorrow', 'ಇಂದು': 'today', 'ಈಗ': 'now',
  'ಇದೆ': '', 'ಆಗಿದೆ': '', 'ಮಾಡಿ': '',

  // Malayalam (മലയാളം)
  'നമസ്കാരം': 'hello', 'നന്ദി': 'thank-you', 'വിട': 'goodbye', 'ക്ഷമിക്കണം': 'sorry',
  'അതെ': 'yes', 'ഇല്ല': 'not', 'വേണ്ട': 'not', 'ദയവായി': 'please', 'സഹായം': 'help', 'ഡോക്ടർ': 'doctor', 'ഡോക്ടറെ': 'doctor', 'ആശുപത്രി': 'hospital',
  'മരുന്ന്': 'medicine', 'പനി': 'fever', 'വേദന': 'pain', 'വെള്ളം': 'water', 'ഭക്ഷണം': 'food',
  'പണം': 'money', 'പേര്': 'name', 'എവിടെ': 'where', 'എന്ത്': 'what', 'എപ്പോൾ': 'when', 'എന്തുകൊണ്ട്': 'why', 'ആര്': 'who', 'എങ്ങനെ': 'how',
  'ഞാൻ': 'i', 'എനിക്ക്': 'i', 'എന്റെ': 'my', 'നിങ്ങൾ': 'you', 'നിങ്ങളുടെ': 'your', 'വേണം': 'need', 'ആവശ്യം': 'need',
  'നിർത്തൂ': 'stop', 'കാത്തിരിക്കൂ': 'wait', 'നല്ലത്': 'good', 'മോശം': 'bad', 'നാളെ': 'tomorrow', 'ഇന്ന്': 'today', 'ഇപ്പോൾ': 'now',
  'ആണ്': '', 'ഉണ്ട്': '',

  // Punjabi (ਪੰਜਾਬੀ)
  'ਸਤ': 'hello', 'ਸ੍ਰੀ': '', 'ਅਕਾਲ': '', 'ਧੰਨਵਾਦ': 'thank-you', 'ਅਲਵਿਦਾ': 'goodbye', 'ਮਾਫ਼': 'sorry',
  'ਹਾਂ': 'yes', 'ਨਹੀਂ': 'not', 'ਕਿਰਪਾ': 'please', 'ਮਦਦ': 'help', 'ਡਾਕਟਰ': 'doctor', 'ਹਸਪਤਾਲ': 'hospital',
  'ਦਵਾਈ': 'medicine', 'ਬੁਖਾਰ': 'fever', 'ਦਰਦ': 'pain', 'ਪਾਣੀ': 'water', 'ਖਾਣਾ': 'food',
  'ਪੈਸੇ': 'money', 'ਨਾਮ': 'name', 'ਕਿੱਥੇ': 'where', 'ਕੀ': 'what', 'ਕਦੋਂ': 'when', 'ਕਿਉਂ': 'why', 'ਕੌਣ': 'who', 'ਕਿਵੇਂ': 'how',
  'ਮੈਂ': 'i', 'ਮੈਨੂੰ': 'i', 'ਮੇਰਾ': 'my', 'ਤੁਸੀਂ': 'you', 'ਤੁਹਾਡਾ': 'your', 'ਚਾਹੀਦਾ': 'need', 'ਚਾਹੀਦੀ': 'need', 'ਲੋੜ': 'need',
  'ਰੁਕੋ': 'stop', 'ਉਡੀਕ': 'wait', 'ਚੰਗਾ': 'good', 'ਮਾੜਾ': 'bad', 'ਕੱਲ੍ਹ': 'tomorrow', 'ਅੱਜ': 'today', 'ਹੁਣ': 'now',
  'ਹੈ': '', 'ਹਨ': '', 'ਕਰੋ': '', 'ਕਰਕੇ': '', 'ਦੀ': '', 'ਦਾ': '',

  // Odia (ଓଡ଼ିଆ)
  'ନମସ୍କାର': 'hello', 'ଧନ୍ୟବାଦ': 'thank-you', 'ବିଦାୟ': 'goodbye', 'କ୍ଷମା': 'sorry',
  'ହଁ': 'yes', 'ନା': 'not', 'ନାହିଁ': 'not', 'ଦୟାକରି': 'please', 'ସାହାଯ୍ୟ': 'help', 'ଡାକ୍ତର': 'doctor', 'ଡାକ୍ତରଖାନା': 'hospital',
  'ଔଷଧ': 'medicine', 'ଜ୍ୱର': 'fever', 'ଯନ୍ତ୍ରଣା': 'pain', 'ପାଣି': 'water', 'ଖାଦ୍ୟ': 'food',
  'ଟଙ୍କା': 'money', 'ନାମ': 'name', 'କେଉଁଠି': 'where', 'କଣ': 'what', 'କେବେ': 'when', 'କାହିଁକି': 'why', 'କିଏ': 'who', 'କିପରି': 'how',
  'ମୁଁ': 'i', 'ମୋତେ': 'i', 'ମୋର': 'my', 'ଆପଣ': 'you', 'ଆପଣଙ୍କ': 'your', 'ଦରକାର': 'need', 'ଆବଶ୍ୟକ': 'need',
  'ଅଟକନ୍ତୁ': 'stop', 'ଅପେକ୍ଷା': 'wait', 'ଭଲ': 'good', 'ଖରାਪ': 'bad', 'ଆସନ୍ତାକାਲੀ': 'tomorrow', 'ଆଜି': 'today', 'ଏବେ': 'now',
  'ଅଛି': '', 'କରନ୍ତୁ': '',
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

const MULTI_SCRIPT_QUESTION_CUES =
  /\?|？|(\b(kahan|kya|kab|kyon|kaun|kaise|kuthe|enga|ekkada)\b)|(कहाँ|कहां|क्या|कब|क्यों|कौन|कैसे|कुठे|काय|कोण|केव्हा|कसे|எங்கே|என்ன|யார்|எப்போது|ఎక్కడ|ఏమిటి|ఎవరు|কোথায়|কি|কী|কে|ક્યાં|શું|કોણ|કેમ|ಎಲ್ಲಿ|ಏನು|ಯಾರು|ಹೇಗೆ|എവിടെ|എന്ത്|ആര്|എങ്ങനെ|ਕਿੱਥੇ|ਕੀ|ਕੌਣ|ਕਿਉਂ|କେଉଁଠି|କଣ|କିଏ)/iu;

/**
 * Converts Hindi / Hinglish / all 11 Indian-language phrases cleanly into an English pivot for ISL glossing.
 */
export function pivotToEnglishOffline(text: string): string {
  let working = text.trim();
  const hadQuestionMark = MULTI_SCRIPT_QUESTION_CUES.test(working);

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
