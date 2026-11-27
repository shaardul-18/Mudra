import { describe, expect, it } from 'vitest';
import { parseVoiceCommand } from '@/lib/speech/commands';

describe('Multilingual voice command grammar', () => {
  it('recognizes English and Hindi/Hinglish repeat & slower commands', () => {
    expect(parseVoiceCommand('repeat')).toEqual({ type: 'repeat' });
    expect(parseVoiceCommand('dobara')).toEqual({ type: 'repeat' });
    expect(parseVoiceCommand('slower')).toEqual({ type: 'slower' });
    expect(parseVoiceCommand('धीरे')).toEqual({ type: 'slower' });
  });

  it('recognizes fuzzy misspellings of commands', () => {
    expect(parseVoiceCommand('repeta')).toEqual({ type: 'repeat' });
    expect(parseVoiceCommand('emergncy')).toEqual({ type: 'emergency' });
  });

  it('recognizes language switching commands', () => {
    expect(parseVoiceCommand('switch to Hindi')).toEqual({
      type: 'switch_language',
      language: 'hi-IN',
    });
    expect(parseVoiceCommand('speak Tamil')).toEqual({
      type: 'switch_language',
      language: 'ta-IN',
    });
  });

  it('recognizes new conversation and didnt understand', () => {
    expect(parseVoiceCommand('new conversation')).toEqual({ type: 'new_conversation' });
    expect(parseVoiceCommand("didn't understand")).toEqual({ type: 'didnt_understand' });
  });

  it('does not hijack normal long conversational sentences', () => {
    expect(
      parseVoiceCommand('Please tell the doctor that I had fever yesterday morning and need water')
    ).toBeNull();
  });
});
