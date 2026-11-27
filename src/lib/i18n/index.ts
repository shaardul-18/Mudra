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

export function getDictionary(lang: LanguageCode): Dictionary {
  return DICTIONARIES[lang] ?? enIN;
}
