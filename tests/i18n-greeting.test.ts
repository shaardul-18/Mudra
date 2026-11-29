import { describe, expect, it } from 'vitest';
import { SUPPORTED_LANGUAGES } from '@/types';
import { formatGreeting, getUiStrings } from '@/lib/i18n';

describe('11-language greeting & UI localization', () => {
  it('formats Hello + name in English and native greetings across all 11 Indian languages', () => {
    expect(formatGreeting('en-IN', 'Aamir')).toBe('Hello Aamir');
    expect(formatGreeting('hi-IN', 'Aamir')).toBe('नमस्ते Aamir');
    expect(formatGreeting('ta-IN', 'Aamir')).toBe('வணக்கம் Aamir');
    expect(formatGreeting('mr-IN', 'Aamir')).toBe('नमस्कार Aamir');
    expect(formatGreeting('pa-IN', 'Aamir')).toBe('ਸਤ ਸ੍ਰੀ ਅਕਾਲ Aamir');

    for (const lang of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(lang.code);
      expect(ui.greetingWord.length).toBeGreaterThan(0);
      expect(ui.speakShort.length).toBeGreaterThan(0);
      expect(ui.signShort.length).toBeGreaterThan(0);
      expect(ui.continueButton.length).toBeGreaterThan(0);
    }
  });
});
