import { describe, expect, it } from 'vitest';
import { evaluateConfidenceGate } from '@/lib/recognizer/smoother';
import { buildSentenceFromGlosses } from '@/lib/recognizer/sentenceBuilder';

describe('Confidence safety gates and sentence builder', () => {
  it('auto-accepts guesses at or above 85%', () => {
    const res = evaluateConfidenceGate([
      { gloss: 'DOCTOR', confidence: 0.85, source: 'knn' },
      { gloss: 'HOSPITAL', confidence: 0.62, source: 'knn' },
    ]);
    expect(res).toEqual({ action: 'auto_accept', gloss: 'DOCTOR', confidence: 0.85 });
  });

  it('requires user chip tap between 50% and 84%', () => {
    const res = evaluateConfidenceGate([
      { gloss: 'PAIN', confidence: 0.78, source: 'knn' },
      { gloss: 'FEVER', confidence: 0.64, source: 'knn' },
      { gloss: 'WATER', confidence: 0.51, source: 'knn' },
    ]);
    expect(res.action).toBe('ask_tap');
    if (res.action === 'ask_tap') {
      expect(res.candidates).toHaveLength(3);
    }
  });

  it('triggers repeat prompt below 50%', () => {
    const res = evaluateConfidenceGate([
      { gloss: 'WATER', confidence: 0.42, source: 'knn' },
    ]);
    expect(res).toEqual({ action: 'repeat', bestConfidence: 0.42 });
  });

  it('merges fingerspelled letters and builds target-language clinic sentence', () => {
    expect(buildSentenceFromGlosses(['R', 'A', 'M', 'NEED', 'DOCTOR'], 'en-IN')).toBe(
      'Ram need a doctor'
    );
    expect(buildSentenceFromGlosses(['I', 'NEED', 'DOCTOR'], 'hi-IN')).toBe(
      'मुझे डॉक्टर की ज़रूरत है'
    );
    expect(buildSentenceFromGlosses(['HELLO', 'I', 'NEED', 'HELP'], 'en-IN')).toBe(
      'Hello, I need help'
    );
    expect(buildSentenceFromGlosses(['HOSPITAL', 'WHERE'], 'en-IN')).toBe(
      'Where is the hospital?'
    );
    expect(buildSentenceFromGlosses(['HELLO', 'I', 'NEED', 'HELP'], 'mr-IN')).toBe(
      'नमस्कार, मला मदतीची गरज आहे'
    );
    expect(buildSentenceFromGlosses(['GOODBYE'], 'ta-IN')).toBe('போய் வருகிறேன்');
    expect(buildSentenceFromGlosses(['SORRY'], 'gu-IN')).toBe('મને માફ કરશો');
  });
});
