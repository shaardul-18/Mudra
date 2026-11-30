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
    'ta-IN': 'எனக்கு உதவி தேவை',
    'te-IN': 'నాకు సహాయం కావాలి',
    'bn-IN': 'আমার সাহায্য দরকার',
    'gu-IN': 'મને મદદની જરૂર છે',
    'kn-IN': 'ನನಗೆ ಸಹಾಯ ಬೇಕು',
    'ml-IN': 'എനിക്ക് സഹായം വേണം',
    'pa-IN': 'ਮੈਨੂੰ ਮਦਦ ਦੀ ਲੋੜ ਹੈ',
    'or-IN': 'ମୋତେ ସାହାଯ୍ୟ ଦରକାର',
  },
  PAIN: {
    'en-IN': 'I have pain',
    'hi-IN': 'मुझे दर्द हो रहा है',
    'mr-IN': 'मला वेदना होत आहेत',
    'ta-IN': 'எனக்கு வலி உள்ளது',
    'te-IN': 'నాకు నొప్పిగా ఉంది',
    'bn-IN': 'আমার ব্যথা হচ্ছে',
    'gu-IN': 'મને દુખાવો થઈ રહ્યો છે',
    'kn-IN': 'ನನಗೆ ನೋವು ಆಗುತ್ತಿದೆ',
    'ml-IN': 'എനിക്ക് വേദനയുണ്ട്',
    'pa-IN': 'ਮੈਨੂੰ ਦਰਦ ਹੋ ਰਿਹਾ ਹੈ',
    'or-IN': 'ମୋତେ ଯନ୍ତ୍ରଣା ହେଉଛି',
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
    'ta-IN': 'மன்னிக்கவும்',
    'te-IN': 'క్షమించండి',
    'bn-IN': 'আমি দুঃখিত',
    'gu-IN': 'મને માફ કરશો',
    'kn-IN': 'ಕ್ಷಮಿಸಿ',
    'ml-IN': 'ക്ഷമിക്കണം',
    'pa-IN': 'ਮੈਨੂੰ ਮਾਫ਼ ਕਰਨਾ',
    'or-IN': 'ମୋତେ କ୍ଷମା କରିବେ',
  },
  PLEASE: {
    'en-IN': 'Please',
    'hi-IN': 'कृपया',
    'mr-IN': 'कृपया',
    'ta-IN': 'தயவுசெய்து',
    'te-IN': 'దయచేసి',
    'bn-IN': 'অনুগ্রহ করে',
    'gu-IN': 'કૃપા કરીને',
    'kn-IN': 'ದಯವಿಟ್ಟು',
    'ml-IN': 'ദയവായി',
    'pa-IN': 'ਕਿਰਪਾ ਕਰਕੇ',
    'or-IN': 'ଦୟାକରି',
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
  { match: 'I NEED DOCTOR', byLang: SINGLE_GLOSS_TRANSLATIONS.DOCTOR! },
  { match: 'I NEED WATER', byLang: SINGLE_GLOSS_TRANSLATIONS.WATER! },
  { match: 'I NEED FOOD', byLang: SINGLE_GLOSS_TRANSLATIONS.FOOD! },
  { match: 'I NEED HELP', byLang: SINGLE_GLOSS_TRANSLATIONS.NEED! },
  { match: 'I PAIN', byLang: SINGLE_GLOSS_TRANSLATIONS.PAIN! },
  {
    match: 'HELLO I NEED HELP',
    byLang: {
      'en-IN': 'Hello, I need help',
      'hi-IN': 'नमस्ते, मुझे मदद की ज़रूरत है',
      'mr-IN': 'नमस्कार, मला मदतीची गरज आहे',
      'ta-IN': 'வணக்கம், எனக்கு உதவி தேவை',
      'te-IN': 'నమస్కారం, నాకు సహాయం కావాలి',
      'bn-IN': 'নমস্কার, আমার সাহায্য দরকার',
      'gu-IN': 'નમસ્તે, મને મદદની જરૂર છે',
      'kn-IN': 'ನಮಸ್ಕಾರ, ನನಗೆ ಸಹಾಯ ಬೇಕು',
      'ml-IN': 'നമസ്കാരം, എനിക്ക് സഹായം വേണം',
      'pa-IN': 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਨੂੰ ਮਦਦ ਦੀ ਲੋੜ ਹੈ',
      'or-IN': 'ନମସ୍କାର, ମୋତେ ସାହାଯ୍ୟ ଦରକାର',
    },
  },
  {
    match: 'I NEED MEDICINE',
    byLang: {
      'en-IN': 'I need medicine',
      'hi-IN': 'मुझे दवाई चाहिए',
      'mr-IN': 'मला औषध हवे आहे',
      'ta-IN': 'எனக்கு மருந்து வேண்டும்',
      'te-IN': 'నాకు మందు కావాలి',
      'bn-IN': 'আমার ওষুধ দরকার',
      'gu-IN': 'મારે દવા જોઈએ છે',
      'kn-IN': 'ನನಗೆ ಔಷಧಿ ಬೇಕು',
      'ml-IN': 'എനിക്ക് മരുന്ന് വേണം',
      'pa-IN': 'ਮੈਨੂੰ ਦਵਾਈ ਚਾਹੀਦੀ ਹੈ',
      'or-IN': 'ମୋତେ ଔଷଧ ଦରକାର',
    },
  },
  {
    match: 'I PAIN HELP',
    byLang: {
      'en-IN': 'I am in pain, please help me',
      'hi-IN': 'मुझे दर्द हो रहा है, कृपया मेरी मदद करें',
      'mr-IN': 'मला वेदना होत आहेत, कृपया मदत करा',
      'ta-IN': 'எனக்கு வலி உள்ளது, தயவுசெய்து உதவுங்கள்',
      'te-IN': 'నాకు నొప్పిగా ఉంది, దయచేసి సహాయం చేయండి',
      'bn-IN': 'আমার ব্যথা হচ্ছে, অনুগ্রহ করে সাহায্য করুন',
      'gu-IN': 'મને દુખાવો છે, કૃપા કરીને મદદ કરો',
      'kn-IN': 'ನನಗೆ ನೋವು ಆಗುತ್ತಿದೆ, ದಯವಿಟ್ಟು ಸಹಾಯ ಮಾಡಿ',
      'ml-IN': 'എനിക്ക് വേദനയുണ്ട്, ദയവായി സഹായിക്കൂ',
      'pa-IN': 'ਮੈਨੂੰ ਦਰਦ ਹੋ ਰਿਹਾ ਹੈ, ਕਿਰਪਾ ਕਰਕੇ ਮਦਦ ਕਰੋ',
      'or-IN': 'ମୋତେ ଯନ୍ତ୍ରଣା ହେଉଛି, ଦୟାକରି ସାହାଯ୍ୟ କରନ୍ତୁ',
    },
  },
  {
    match: 'PAIN HELP',
    byLang: {
      'en-IN': 'I am in pain, please help',
      'hi-IN': 'मुझे दर्द है, कृपया मदद करें',
      'mr-IN': 'मला वेदना होत आहेत, कृपया मदत करा',
      'ta-IN': 'வலி உள்ளது, உதவுங்கள்',
      'te-IN': 'నొప్పి ఉంది, సహాయం చేయండి',
      'bn-IN': 'ব্যথা হচ্ছে, সাহায্য করুন',
      'gu-IN': 'દુખાવો છે, મદદ કરો',
      'kn-IN': 'ನೋವು ಆಗುತ್ತಿದೆ, ಸಹಾಯ ಮಾಡಿ',
      'ml-IN': 'വേദനയുണ്ട്, സഹായിക്കൂ',
      'pa-IN': 'ਦਰਦ ਹੈ, ਮਦਦ ਕਰੋ',
      'or-IN': 'ଯନ୍ତ୍ରଣା ହେଉଛି, ସାହାଯ୍ୟ କରନ୍ତୁ',
    },
  },
  {
    match: 'WHERE DOCTOR',
    byLang: {
      'en-IN': 'Where is the doctor?',
      'hi-IN': 'डॉक्टर कहाँ हैं?',
      'mr-IN': 'डॉक्टर कुठे आहेत?',
      'ta-IN': 'மருத்துவர் எங்கே?',
      'te-IN': 'డాక్టర్ ఎక్కడ ఉన్నారు?',
      'bn-IN': 'ডাক্তার কোথায়?',
      'gu-IN': 'ડૉક્ટર ક્યાં છે?',
      'kn-IN': 'ವೈದ್ಯರು ಎಲ್ಲಿ ಇದ್ದಾರೆ?',
      'ml-IN': 'ഡോക്ടർ എവിടെയാണ്?',
      'pa-IN': 'ਡਾਕਟਰ ਕਿੱਥੇ ਹਨ?',
      'or-IN': 'ଡାକ୍ତର କେଉଁଠି ଅଛନ୍ତି?',
    },
  },
  {
    match: 'DOCTOR WHERE',
    byLang: {
      'en-IN': 'Where is the doctor?',
      'hi-IN': 'डॉक्टर कहाँ हैं?',
      'mr-IN': 'डॉक्टर कुठे आहेत?',
      'ta-IN': 'மருத்துவர் எங்கே?',
      'te-IN': 'డాక్టర్ ఎక్కడ ఉన్నారు?',
      'bn-IN': 'ডাক্তার কোথায়?',
      'gu-IN': 'ડૉક્ટર ક્યાં છે?',
      'kn-IN': 'ವೈದ್ಯರು ಎಲ್ಲಿ ಇದ್ದಾರೆ?',
      'ml-IN': 'ഡോക്ടർ എവിടെയാണ്?',
      'pa-IN': 'ਡਾਕਟਰ ਕਿੱਥੇ ਹਨ?',
      'or-IN': 'ଡାକ୍ତର କେଉଁଠି ଅଛନ୍ତି?',
    },
  },
  {
    match: 'WHERE WATER',
    byLang: {
      'en-IN': 'Where can I get water?',
      'hi-IN': 'पानी कहाँ मिलेगा?',
      'mr-IN': 'पाणी कुठे मिळेल?',
      'ta-IN': 'தண்ணீர் எங்கே கிடைக்கும்?',
      'te-IN': 'నీరు ఎక్కడ దొరుకుతుంది?',
      'bn-IN': 'জল কোথায় পাবো?',
      'gu-IN': 'પાણી ક્યાં મળશે?',
      'kn-IN': 'ನೀರು ಎಲ್ಲಿ ಸಿಗುತ್ತದೆ?',
      'ml-IN': 'വെള്ളം എവിടെ ലഭിക്കും?',
      'pa-IN': 'ਪਾਣੀ ਕਿੱਥੇ ਮਿਲੇਗਾ?',
      'or-IN': 'ପାଣି କେଉଁଠି ମିଳିବ?',
    },
  },
  {
    match: 'WATER WHERE',
    byLang: {
      'en-IN': 'Where can I get water?',
      'hi-IN': 'पानी कहाँ मिलेगा?',
      'mr-IN': 'पाणी कुठे मिळेल?',
      'ta-IN': 'தண்ணீர் எங்கே கிடைக்கும்?',
      'te-IN': 'నీరు ఎక్కడ దొరుకుతుంది?',
      'bn-IN': 'জল কোথায় পাবো?',
      'gu-IN': 'પાણી ક્યાં મળશે?',
      'kn-IN': 'ನೀರು ಎಲ್ಲಿ ಸಿಗುತ್ತದೆ?',
      'ml-IN': 'വെള്ളം എവിടെ ലഭിക്കും?',
      'pa-IN': 'ਪਾਣੀ ਕਿੱਥੇ ਮਿਲੇਗਾ?',
      'or-IN': 'ପାଣି କେଉଁଠି ମିଳିବ?',
    },
  },
  {
    match: 'WHERE HOSPITAL',
    byLang: {
      'en-IN': 'Where is the hospital?',
      'hi-IN': 'अस्पताल कहाँ है?',
      'mr-IN': 'रुग्णालय कुठे आहे?',
      'ta-IN': 'மருத்துவமனை எங்கே?',
      'te-IN': 'ఆసుపత్రి ఎక్కడ ఉంది?',
      'bn-IN': 'হাসপাতাল কোথায়?',
      'gu-IN': 'હોસ્પિટલ ક્યાં છે?',
      'kn-IN': 'ಆಸ್ಪತ್ರೆ ಎಲ್ಲಿ ಇದೆ?',
      'ml-IN': 'ആശുപത്രി എവിടെയാണ്?',
      'pa-IN': 'ਹਸਪਤਾਲ ਕਿੱਥੇ ਹੈ?',
      'or-IN': 'ଡାକ୍ତରଖାନା କେଉଁଠି ଅଛି?',
    },
  },
  {
    match: 'THANK-YOU HELP',
    byLang: {
      'en-IN': 'Thank you for your help',
      'hi-IN': 'आपकी मदद के लिए धन्यवाद',
      'mr-IN': 'तुमच्या मदतीबद्दल धन्यवाद',
      'ta-IN': 'உங்கள் உதவிக்கு நன்றி',
      'te-IN': 'మీ సహాయానికి ధన్యవాదాలు',
      'bn-IN': 'আপনার সাহায্যের জন্য ধন্যবাদ',
      'gu-IN': 'તમારી મદદ માટે આભાર',
      'kn-IN': 'ನಿಮ್ಮ ಸಹಾಯಕ್ಕೆ ಧನ್ಯವಾದಗಳು',
      'ml-IN': 'നിങ്ങളുടെ സഹായത്തിന് നന്ദി',
      'pa-IN': 'ਤੁਹਾਡੀ ਮਦਦ ਲਈ ਧੰਨਵਾਦ',
      'or-IN': 'ଆପଣଙ୍କ ସାହାଯ୍ୟ ପାଇଁ ଧନ୍ୟବାଦ',
    },
  },
  {
    match: 'HELP THANK-YOU',
    byLang: {
      'en-IN': 'Thank you for your help',
      'hi-IN': 'आपकी मदद के लिए धन्यवाद',
      'mr-IN': 'तुमच्या मदतीबद्दल धन्यवाद',
      'ta-IN': 'உங்கள் உதவிக்கு நன்றி',
      'te-IN': 'మీ సహాయానికి ధన్యవాదాలు',
      'bn-IN': 'আপনার সাহায্যের জন্য ধন্যবাদ',
      'gu-IN': 'તમારી મદદ માટે આભાર',
      'kn-IN': 'ನಿಮ್ಮ ಸಹಾಯಕ್ಕೆ ಧನ್ಯವಾದಗಳು',
      'ml-IN': 'നിങ്ങളുടെ സഹായത്തിന് നന്ദി',
      'pa-IN': 'ਤੁਹਾਡੀ ਮਦਦ ਲਈ ਧੰਨਵਾਦ',
      'or-IN': 'ଆପଣଙ୍କ ସାହାଯ୍ୟ ପାଇଁ ଧନ୍ୟବାଦ',
    },
  },
  {
    match: 'THANK-YOU GOODBYE',
    byLang: {
      'en-IN': 'Thank you, goodbye',
      'hi-IN': 'धन्यवाद, अलविदा',
      'mr-IN': 'धन्यवाद, निरोप घेतो',
      'ta-IN': 'நன்றி, போய் வருகிறேன்',
      'te-IN': 'ధన్యవాదాలు, వీడ్కోలు',
      'bn-IN': 'ধন্যবাদ, বিদায়',
      'gu-IN': 'આભાર, આવજો',
      'kn-IN': 'ಧನ್ಯವಾದಗಳು, ವಿದಾಯ',
      'ml-IN': 'നന്ദി, വിട',
      'pa-IN': 'ਧੰਨਵਾਦ, ਅਲਵਿਦਾ',
      'or-IN': 'ଧନ୍ୟବାଦ, ବିଦାୟ',
    },
  },
  {
    match: 'CALL DOCTOR',
    byLang: {
      'en-IN': 'Please call a doctor',
      'hi-IN': 'कृपया डॉक्टर को बुलाएं',
      'mr-IN': 'कृपया डॉक्टरांना बोलवा',
      'ta-IN': 'தயவுசெய்து மருத்துவரை அழைக்கவும்',
      'te-IN': 'దయచేసి డాక్టర్ని పిలవండి',
      'bn-IN': 'অনুগ্রহ করে ডাক্তারকে ডাকুন',
      'gu-IN': 'કૃપા કરીને ડૉક્ટરને બોલાવો',
      'kn-IN': 'ದಯವಿಟ್ಟು ವೈದ್ಯರನ್ನು ಕರೆಯಿರಿ',
      'ml-IN': 'ദയവായി ഡോക്ടറെ വിളിക്കൂ',
      'pa-IN': 'ਕਿਰਪਾ ਕਰਕੇ ਡਾਕਟਰ ਨੂੰ ਬੁਲਾਓ',
      'or-IN': 'ଦୟାକରି ଡାକ୍ତରଙ୍କୁ ଡାକନ୍ତୁ',
    },
  },
  {
    match: 'CALL HELP',
    byLang: {
      'en-IN': 'Please call for help',
      'hi-IN': 'कृपया मदद के लिए कॉल करें',
      'mr-IN': 'कृपया मदतीसाठी कॉल करा',
      'ta-IN': 'தயவுசெய்து உதவிக்கு அழைக்கவும்',
      'te-IN': 'దయచేసి సహాయం కోసం కాల్ చేయండి',
      'bn-IN': 'অনুগ্রহ করে সাহায্যের জন্য কল করুন',
      'gu-IN': 'કૃપા કરીને મદદ માટે કૉલ કરો',
      'kn-IN': 'ದಯವಿಟ್ಟು ಸಹಾಯಕ್ಕಾಗಿ ಕರೆ ಮಾಡಿ',
      'ml-IN': 'ദയവായി സഹായത്തിനായി വിളിക്കൂ',
      'pa-IN': 'ਕਿਰਪਾ ਕਰਕੇ ਮਦਦ ਲਈ ਕਾਲ ਕਰੋ',
      'or-IN': 'ଦୟାକରି ସାହାଯ୍ୟ ପାଇଁ କଲ୍ କରନ୍ତୁ',
    },
  },
];

/**
 * Merges consecutive single-letter fingerspelling tokens (e.g. ["R","A","M"] -> ["RAM"])
 * and builds a natural spoken sentence in all 11 target TTS languages.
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

  // Per-word localized fallback for non-English languages when an arbitrary multi-word combination is signed
  if (targetLang !== 'en-IN') {
    const localizedWords = merged.map(
      (tok) => SINGLE_GLOSS_TRANSLATIONS[tok]?.[targetLang] ?? GLOSS_TO_WORD[tok] ?? tok.toLowerCase()
    );
    return localizedWords.join(' ').trim();
  }

  const words = merged.map((tok) => GLOSS_TO_WORD[tok] ?? tok.toLowerCase());
  const sentence = words.join(' ').trim();
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
