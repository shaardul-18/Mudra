import { describe, expect, it } from 'vitest';
import { KNNRecognizer } from '@/lib/recognizer/knn';
import { RecognizerSmoother } from '@/lib/recognizer/smoother';
import { buildProceduralHand } from '@/lib/avatar/fingerspeller';

describe('KNN recognizer & temporal smoother', () => {
  it('recognizes seeded ISL letters and words with wrist/scale/mirror invariance', () => {
    const knn = new KNNRecognizer();
    // Letter 'B' extension pattern shifted and scaled
    const handB = buildProceduralHand([0.15, 1, 1, 1, 1], [0.22, 0.33], { spread: 0.6 });
    const mirroredB = handB.map(([x, y, z]) => [1 - x!, y!, z!]);

    const guesses = knn.predict([{ t: 0, hands: [mirroredB] }]);
    expect(guesses.length).toBeGreaterThan(0);
    expect(guesses[0]?.gloss).toBe('B');
    expect(guesses[0]?.confidence).toBeGreaterThan(0.8);
  });

  it('supports adding live custom sign templates', () => {
    const knn = new KNNRecognizer({ seedDefaults: false });
    const customHand = buildProceduralHand([0.9, 0.2, 0.9, 0.2, 0.9], [0.5, 0.5]);
    knn.addTemplate('CUSTOM_CLINIC', [{ t: 0, hands: [customHand] }]);

    const guesses = knn.predict([{ t: 10, hands: [customHand] }]);
    expect(guesses[0]?.gloss).toBe('CUSTOM_CLINIC');
  });

  it('enforces ~400 ms hold and cooldown before emitting', () => {
    const smoother = new RecognizerSmoother({ holdMs: 400, cooldownMs: 900 });
    const guess = [{ gloss: 'HELP', confidence: 0.92, source: 'knn' as const }];

    expect(smoother.update(guess, 100).committed).toBeNull();
    expect(smoother.update(guess, 350).committed).toBeNull();

    const emitted = smoother.update(guess, 520).committed;
    expect(emitted).toEqual({ action: 'auto_accept', gloss: 'HELP', confidence: 0.92 });

    // Within 900ms cooldown window -> should not emit again immediately
    expect(smoother.update(guess, 800).committed).toBeNull();
    expect(smoother.update(guess, 1200).committed).toBeNull();
  });

  it('prevents same-word repeat spam when requireChangeToRepeat is enabled', () => {
    const smoother = new RecognizerSmoother({
      holdMs: 300,
      cooldownMs: 500,
      requireChangeToRepeat: true,
    });
    const hello = [{ gloss: 'HELLO', confidence: 0.93, source: 'onnx' as const }];
    const yes = [{ gloss: 'YES', confidence: 0.91, source: 'onnx' as const }];

    expect(smoother.update(hello, 100).committed).toBeNull();
    expect(smoother.update(hello, 450).committed?.action).toBe('auto_accept');

    // Holding HELLO past cooldown should NOT spam HELLO again until pose changes
    expect(smoother.update(hello, 1500).committed).toBeNull();
    expect(smoother.update(hello, 2000).committed).toBeNull();

    // Switching to YES flushes the 3-frame buffer and commits YES cleanly after 300ms hold
    expect(smoother.update(yes, 2100).committed).toBeNull();
    expect(smoother.update(yes, 2250).committed).toBeNull();
    expect(smoother.update(yes, 2600).committed).toEqual({
      action: 'auto_accept',
      gloss: 'YES',
      confidence: 0.91,
    });
  });
});
