import type { ContextPack, ContextPackId, LanguageCode } from '@/types';

function makeLangMap(en: string, hi: string): Record<LanguageCode, string> {
  return {
    'en-IN': en,
    'hi-IN': hi,
    'mr-IN': hi,
    'ta-IN': en,
    'te-IN': en,
    'bn-IN': en,
    'gu-IN': en,
    'kn-IN': en,
    'ml-IN': en,
    'pa-IN': hi,
    'or-IN': en,
  };
}

export const CONTEXT_PACKS: Record<ContextPackId, ContextPack> = {
  healthcare: {
    id: 'healthcare',
    titleKey: 'Healthcare & Clinic',
    priorityVocab: ['PAIN', 'DOCTOR', 'HOSPITAL', 'MEDICINE', 'FEVER', 'WATER', 'WHERE', 'NEED'],
    phrases: [
      {
        id: 'hc-1',
        textByLang: makeLangMap('Where is your pain?', 'आपका दर्द कहाँ है?'),
        gloss: ['YOUR', 'PAIN', 'WHERE'],
      },
      {
        id: 'hc-2',
        textByLang: makeLangMap('Do you have fever?', 'क्या आपको बुखार है?'),
        gloss: ['YOU', 'FEVER?'],
      },
      {
        id: 'hc-3',
        textByLang: makeLangMap('Please wait for the doctor', 'कृपया डॉक्टर के लिए रुकिए'),
        gloss: ['PLEASE', 'WAIT', 'DOCTOR'],
      },
      {
        id: 'hc-4',
        textByLang: makeLangMap('Take this medicine tomorrow morning', 'कल सुबह यह दवाई लें'),
        gloss: ['TOMORROW', 'MORNING', 'MEDICINE', 'TAKE'],
      },
    ],
    suggestedReplies: [
      {
        id: 'hc-r1',
        textByLang: makeLangMap('I have pain here', 'मुझे यहाँ दर्द है'),
        gloss: ['I', 'PAIN'],
      },
      {
        id: 'hc-r2',
        textByLang: makeLangMap('I need a doctor', 'मुझे डॉक्टर चाहिए'),
        gloss: ['I', 'NEED', 'DOCTOR'],
      },
      {
        id: 'hc-r3',
        textByLang: makeLangMap('Please speak slowly', 'कृपया धीरे बोलिए'),
        gloss: ['PLEASE', 'SLOW'],
      },
    ],
  },
  banking: {
    id: 'banking',
    titleKey: 'Banking & Counter',
    priorityVocab: ['BANK', 'MONEY', 'ACCOUNT', 'CARD', 'SIGNATURE', 'ID', 'FORM', 'HELP'],
    phrases: [
      {
        id: 'bk-1',
        textByLang: makeLangMap('Please show your ID card', 'कृपया अपना पहचान पत्र दिखाएँ'),
        gloss: ['PLEASE', 'YOUR', 'ID', 'CARD'],
      },
      {
        id: 'bk-2',
        textByLang: makeLangMap('Please sign on this form', 'कृपया इस फ़ॉर्म पर हस्ताक्षर करें'),
        gloss: ['PLEASE', 'FORM', 'SIGNATURE'],
      },
      {
        id: 'bk-3',
        textByLang: makeLangMap('What is your account number?', 'आपका खाता नंबर क्या है?'),
        gloss: ['YOUR', 'ACCOUNT', 'WHAT'],
      },
    ],
    suggestedReplies: [
      {
        id: 'bk-r1',
        textByLang: makeLangMap('I want to withdraw money', 'मुझे पैसे निकालने हैं'),
        gloss: ['I', 'WANT', 'MONEY'],
      },
      {
        id: 'bk-r2',
        textByLang: makeLangMap('Please help me fill this form', 'कृपया फ़ॉर्म भरने में मदद करें'),
        gloss: ['PLEASE', 'HELP', 'FORM'],
      },
    ],
  },
  travel: {
    id: 'travel',
    titleKey: 'Travel & Transit',
    priorityVocab: ['TRAIN', 'TICKET', 'WHERE', 'TIME', 'TODAY', 'TOMORROW', 'GO', 'COME'],
    phrases: [
      {
        id: 'tr-1',
        textByLang: makeLangMap('Where are you going?', 'आप कहाँ जा रहे हैं?'),
        gloss: ['YOU', 'GO', 'WHERE'],
      },
      {
        id: 'tr-2',
        textByLang: makeLangMap('Please show your ticket', 'कृपया अपना टिकट दिखाएँ'),
        gloss: ['PLEASE', 'YOUR', 'TICKET'],
      },
      {
        id: 'tr-3',
        textByLang: makeLangMap('The train will come today', 'ट्रेन आज आएगी'),
        gloss: ['TODAY', 'TRAIN', 'COME'],
      },
    ],
    suggestedReplies: [
      {
        id: 'tr-r1',
        textByLang: makeLangMap('I need one ticket', 'मुझे एक टिकट चाहिए'),
        gloss: ['I', 'NEED', 'TICKET'],
      },
      {
        id: 'tr-r2',
        textByLang: makeLangMap('Where is the train?', 'ट्रेन कहाँ है?'),
        gloss: ['TRAIN', 'WHERE'],
      },
    ],
  },
  government: {
    id: 'government',
    titleKey: 'Government Office',
    priorityVocab: ['GOVERNMENT', 'OFFICE', 'FORM', 'ID', 'NAME', 'WAIT', 'SIGNATURE', 'HELP'],
    phrases: [
      {
        id: 'gv-1',
        textByLang: makeLangMap('What is your name?', 'आपका नाम क्या है?'),
        gloss: ['YOUR', 'NAME', 'WHAT'],
      },
      {
        id: 'gv-2',
        textByLang: makeLangMap('Please wait at counter 2', 'कृपया काउंटर 2 पर रुकिए'),
        gloss: ['PLEASE', 'WAIT', 'OFFICE'],
      },
      {
        id: 'gv-3',
        textByLang: makeLangMap('Come tomorrow morning with ID', 'कल सुबह पहचान पत्र के साथ आएँ'),
        gloss: ['TOMORROW', 'MORNING', 'ID', 'COME'],
      },
    ],
    suggestedReplies: [
      {
        id: 'gv-r1',
        textByLang: makeLangMap('I am deaf, please write', 'मैं बधिर हूँ, कृपया लिखें'),
        gloss: ['I', 'DEAF', 'PLEASE', 'WRITE'],
      },
      {
        id: 'gv-r2',
        textByLang: makeLangMap('I do not understand', 'मुझे समझ नहीं आया'),
        gloss: ['I', 'UNDERSTAND', 'NOT'],
      },
    ],
  },
};

export const CONTEXT_PACK_LIST = Object.values(CONTEXT_PACKS);
