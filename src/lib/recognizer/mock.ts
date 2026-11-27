import type { Guess, LandmarkFrame } from '@/types';
import type { Recognizer } from './types';

const DEMO_SCENES: Guess[][] = [
  [
    { gloss: 'I', confidence: 0.92, source: 'mock' },
    { gloss: 'MY', confidence: 0.71, source: 'mock' },
    { gloss: 'YOU', confidence: 0.52, source: 'mock' },
  ],
  [
    { gloss: 'NEED', confidence: 0.89, source: 'mock' },
    { gloss: 'WANT', confidence: 0.78, source: 'mock' },
    { gloss: 'HELP', confidence: 0.61, source: 'mock' },
  ],
  [
    { gloss: 'DOCTOR', confidence: 0.91, source: 'mock' },
    { gloss: 'HOSPITAL', confidence: 0.74, source: 'mock' },
    { gloss: 'MEDICINE', confidence: 0.58, source: 'mock' },
  ],
  [
    { gloss: 'PAIN', confidence: 0.79, source: 'mock' },
    { gloss: 'FEVER', confidence: 0.73, source: 'mock' },
    { gloss: 'WATER', confidence: 0.55, source: 'mock' },
  ],
];

/**
 * Only used when the user explicitly turns ON the visible "Demo mode" toggle.
 */
export class MockRecognizer implements Recognizer {
  readonly id = 'mock' as const;
  private step = 0;

  predict(window: LandmarkFrame[]): Guess[] {
    void window;
    const result = DEMO_SCENES[this.step % DEMO_SCENES.length]!;
    return result;
  }

  advanceScene(): void {
    this.step = (this.step + 1) % DEMO_SCENES.length;
  }
}
