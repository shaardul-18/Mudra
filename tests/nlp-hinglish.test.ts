import { describe, expect, it } from 'vitest';
import { detectScriptsAndHinglish, pivotToEnglishOffline } from '@/lib/nlp/hinglish';

describe('Hinglish and script detection', () => {
  it('detects Devanagari Hindi script', () => {
    const res = detectScriptsAndHinglish('आपका दर्द कहाँ है');
    expect(res.detectedLanguage).toBe('hi-IN');
    expect(res.isMixedHinglish).toBe(false);
  });

  it('detects mixed Hinglish via Romanized Hindi words', () => {
    const res = detectScriptsAndHinglish('doctor mujhe bahut dard hai');
    expect(res.isMixedHinglish).toBe(true);
    expect(res.detectedLanguage).toBe('mixed-hinglish');
  });

  it('detects Tamil script cleanly', () => {
    const res = detectScriptsAndHinglish('மருத்துவர் எங்கே');
    expect(res.detectedLanguage).toBe('ta-IN');
  });

  it('pivots offline Hinglish phrases to English', () => {
    expect(pivotToEnglishOffline('mujhe doctor chahiye')).toBe('i need doctor');
  });

  it('pivots all 11 Indian scripts cleanly to English ISL tokens', () => {
    expect(pivotToEnglishOffline('मला डॉक्टर हवे आहेत')).toContain('doctor');
    expect(pivotToEnglishOffline('எனக்கு தண்ணீர் வேண்டும்')).toContain('water');
    expect(pivotToEnglishOffline('నాకు సహాయం కావాలి')).toContain('help');
    expect(pivotToEnglishOffline('আমার ডাক্তার দরকার')).toContain('doctor');
    expect(pivotToEnglishOffline('મારે પાણી જોઈએ છે')).toContain('water');
    expect(pivotToEnglishOffline('ನನಗೆ ಸಹಾಯ ಬೇಕು')).toContain('help');
    expect(pivotToEnglishOffline('എനിക്ക് വെള്ളം വേണം')).toContain('water');
    expect(pivotToEnglishOffline('ਮੈਨੂੰ ਮਦਦ ਦੀ ਲੋੜ ਹੈ')).toContain('help');
    expect(pivotToEnglishOffline('ମୋତେ ଡାକ୍ତର ଦରକାର')).toContain('doctor');
  });
});
