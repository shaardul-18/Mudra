import type { Guess, LandmarkFrame } from '@/types';

export interface Recognizer {
  readonly id: 'knn' | 'onnx' | 'mock';
  predict(window: LandmarkFrame[]): Promise<Guess[]> | Guess[];
}
