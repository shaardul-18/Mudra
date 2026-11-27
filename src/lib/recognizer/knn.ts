import type { Guess, LandmarkFrame } from '@/types';
import type { Recognizer } from './types';
import { dtwDistance, extractWindowFeatureSequence } from './features';
import { buildProceduralHand, createProceduralFingerspellAsset } from '@/lib/avatar/fingerspeller';

interface SeedTemplate {
  gloss: string;
  seq: number[][];
}

const DEMO_WORD_SHAPES: Array<{ gloss: string; ext: [number, number, number, number, number]; tilt?: number; pinch?: boolean }> = [
  { gloss: 'HELLO', ext: [1, 1, 1, 1, 1], tilt: 0.2 },
  { gloss: 'THANK-YOU', ext: [0.85, 1, 1, 1, 1], tilt: 0.35 },
  { gloss: 'PLEASE', ext: [0.95, 1, 1, 1, 1], tilt: 0 },
  { gloss: 'YES', ext: [0.15, 0.08, 0.08, 0.08, 0.08], tilt: 0.1 },
  { gloss: 'NO', ext: [0.6, 0.9, 0.9, 0.1, 0.1], pinch: true, tilt: -0.4 },
  { gloss: 'HELP', ext: [1, 0.1, 0.1, 0.1, 0.1] },
  { gloss: 'PAIN', ext: [0.2, 1, 0.1, 0.1, 0.1], tilt: -0.45 },
  { gloss: 'DOCTOR', ext: [0.3, 0.72, 0.72, 0.72, 0.72], tilt: -0.3 },
  { gloss: 'HOSPITAL', ext: [0.2, 1, 1, 0.1, 0.1] },
  { gloss: 'MEDICINE', ext: [0.2, 0.2, 1, 0.1, 0.1] },
  { gloss: 'FEVER', ext: [0.8, 1, 1, 1, 1], tilt: -0.3 },
  { gloss: 'WATER', ext: [0.2, 1, 1, 1, 0.1] },
  { gloss: 'NEED', ext: [0.2, 0.6, 0.1, 0.1, 0.1], tilt: 0.2 },
  { gloss: 'I', ext: [0.1, 1, 0.1, 0.1, 0.1], tilt: -0.5 },
  { gloss: 'YOU', ext: [0.1, 1, 0.1, 0.1, 0.1], tilt: 0 },
  { gloss: 'WHERE', ext: [0.2, 1, 0.1, 0.1, 0.1], tilt: 0.25 },
  { gloss: 'OK', ext: [0.6, 0.6, 1, 1, 1], pinch: true },
  { gloss: 'WAIT', ext: [1, 1, 1, 1, 1], tilt: 0.45 },
];

export class KNNRecognizer implements Recognizer {
  readonly id = 'knn' as const;
  private templates: SeedTemplate[] = [];
  private readonly k: number;

  constructor(options?: { k?: number; seedDefaults?: boolean }) {
    this.k = options?.k ?? 3;
    if (options?.seedDefaults !== false) {
      this.seedDefaultTemplates();
    }
  }

  private seedDefaultTemplates(): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
    for (const ch of chars) {
      const asset = createProceduralFingerspellAsset(ch);
      // Use peak hold frame(s)
      const holdFrames = asset.frames.slice(1, 3);
      this.addTemplate(ch, holdFrames);
    }

    for (const word of DEMO_WORD_SHAPES) {
      const h1 = buildProceduralHand(word.ext, [0.6, 0.48], {
        tilt: word.tilt,
        pinchIndexThumb: word.pinch,
      });
      const h2 = buildProceduralHand(word.ext, [0.63, 0.46], {
        tilt: (word.tilt ?? 0) + 0.08,
        pinchIndexThumb: word.pinch,
      });
      this.addTemplate(word.gloss, [
        { t: 0, hands: [h1] },
        { t: 200, hands: [h2] },
      ]);
    }
  }

  addTemplate(gloss: string, frames: LandmarkFrame[]): void {
    const seq = extractWindowFeatureSequence(frames);
    if (seq.length === 0) return;
    this.templates.push({ gloss: gloss.toUpperCase(), seq });
  }

  clearCustomTemplates(keepGlosses?: Set<string>): void {
    if (!keepGlosses) return;
    this.templates = this.templates.filter((t) => keepGlosses.has(t.gloss));
  }

  predict(window: LandmarkFrame[]): Guess[] {
    const seqNormal = extractWindowFeatureSequence(window, { mirrorX: false });
    const seqMirrored = extractWindowFeatureSequence(window, { mirrorX: true });
    if (seqNormal.length === 0 || this.templates.length === 0) return [];

    // Mirror-aware DTW distance for every template
    const scored = this.templates.map((tpl) => {
      const d1 = dtwDistance(seqNormal, tpl.seq);
      const d2 = dtwDistance(seqMirrored, tpl.seq);
      return { gloss: tpl.gloss, dist: Math.min(d1, d2) };
    });

    scored.sort((a, b) => a.dist - b.dist);
    const nearest = scored.slice(0, Math.max(this.k, 8));

    // Aggregate per gloss using inverse distance weighting
    const byGloss = new Map<string, number>();
    for (const item of nearest) {
      const sim = Math.exp(-item.dist * 2.2);
      const prev = byGloss.get(item.gloss) ?? 0;
      byGloss.set(item.gloss, Math.max(prev, sim));
    }

    const sorted = Array.from(byGloss.entries())
      .map(([gloss, confidence]) => ({
        gloss,
        confidence: Math.min(0.99, Math.max(0.05, Number(confidence.toFixed(3)))),
        source: 'knn' as const,
      }))
      .sort((a, b) => b.confidence - a.confidence);

    return sorted.slice(0, 3);
  }
}
