import { describe, expect, it } from 'vitest';
import { expandTokenForAvatar, textToGloss } from '@/lib/gloss/rules';

describe('ISL Text-to-Gloss rules engine', () => {
  it('handles WH-questions with question word at the end', () => {
    const res = textToGloss('Where are you going?');
    expect(res.glossString).toBe('YOU GO WHERE');
  });

  it('handles yes/no pain question by removing copula/auxiliary and keeping ?', () => {
    const res = textToGloss('Do you have pain?');
    expect(res.glossString).toBe('YOU PAIN?');
  });

  it('places time words first', () => {
    const res = textToGloss('I will come tomorrow');
    expect(res.glossString).toBe('TOMORROW I COME');
  });

  it('places negation after the verb and drops fillers/articles', () => {
    const res = textToGloss('Um, I do not understand the form');
    expect(res.glossString).toBe('I UNDERSTAND FORM NOT');
  });

  it('pivots Hindi and Hinglish clinic questions cleanly', () => {
    const hindi = textToGloss('आपका दर्द कहाँ है?');
    expect(hindi.glossTokens).toContain('PAIN');
    expect(hindi.glossTokens[hindi.glossTokens.length - 1]).toBe('WHERE');

    const hinglish = textToGloss('aapka dard kahan hai?');
    expect(hinglish.glossTokens).toContain('PAIN');
    expect(hinglish.glossTokens[hinglish.glossTokens.length - 1]).toBe('WHERE');
  });

  it('marks unknown words for procedural fingerspelling', () => {
    const res = textToGloss('Where is Ramesh?');
    expect(res.fingerspellTokens).toContain('RAMESH');
    const expanded = expandTokenForAvatar('RAMESH');
    expect(expanded).toHaveLength(6);
    expect(expanded.every((step) => step.isFingerspell)).toBe(true);
  });
});
