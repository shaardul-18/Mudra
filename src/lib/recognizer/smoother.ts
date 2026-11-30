import type { Guess } from '@/types';

export const AUTO_ACCEPT_CONFIDENCE = 0.85;
export const REPEAT_THRESHOLD_CONFIDENCE = 0.5;
export const DEFAULT_HOLD_MS = 400;
export const DEFAULT_COOLDOWN_MS = 900;

export type ConfidenceGateAction =
  | { action: 'auto_accept'; gloss: string; confidence: number }
  | { action: 'ask_tap'; candidates: Guess[] }
  | { action: 'repeat'; bestConfidence: number };

/**
 * Safety gate:
 * - >= 0.85: auto-accept top guess
 * - 0.50..0.84: ask deaf user to tap one of the top-3 chips
 * - < 0.50: ask to repeat ("Please repeat"), never emit silently
 */
export function evaluateConfidenceGate(guesses: Guess[]): ConfidenceGateAction {
  if (guesses.length === 0) {
    return { action: 'repeat', bestConfidence: 0 };
  }
  const top = guesses[0]!;
  if (top.confidence >= AUTO_ACCEPT_CONFIDENCE) {
    return { action: 'auto_accept', gloss: top.gloss, confidence: top.confidence };
  }
  if (top.confidence >= REPEAT_THRESHOLD_CONFIDENCE) {
    return { action: 'ask_tap', candidates: guesses.slice(0, 3) };
  }
  return { action: 'repeat', bestConfidence: top.confidence };
}

/**
 * Temporal smoother enforcing a stable hold before emitting a sign,
 * with cooldown and optional release-to-repeat lock so holding one sign
 * never spams duplicate words ("HELLO, HELLO, HELLO").
 */
export class RecognizerSmoother {
  private readonly holdMs: number;
  private readonly cooldownMs: number;
  private readonly requireChangeToRepeat: boolean;
  private currentCandidate: string | null = null;
  private holdStartMs = 0;
  private lastEmitMs = -Infinity;
  private lastEmittedGloss: string | null = null;
  private differentTopStreak = 0;
  private recentGuesses: Guess[][] = [];

  constructor(opts?: {
    holdMs?: number;
    cooldownMs?: number;
    requireChangeToRepeat?: boolean;
  }) {
    this.holdMs = opts?.holdMs ?? DEFAULT_HOLD_MS;
    this.cooldownMs = opts?.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.requireChangeToRepeat = opts?.requireChangeToRepeat ?? false;
  }

  reset(): void {
    this.currentCandidate = null;
    this.holdStartMs = 0;
    this.recentGuesses = [];
    this.lastEmittedGloss = null;
    this.differentTopStreak = 0;
  }

  /**
   * Feeds a frame's top-3 predictions at timestamp `nowMs`.
   * Returns smoothed top-3 guesses, live holdProgress (0..1), and optional committed action.
   */
  update(
    guesses: Guess[],
    nowMs: number
  ): { smoothedTop3: Guess[]; committed: ConfidenceGateAction | null; holdProgress: number } {
    if (guesses.length === 0) {
      this.currentCandidate = null;
      this.holdStartMs = 0;
      this.lastEmittedGloss = null;
      return { smoothedTop3: [], committed: null, holdProgress: 0 };
    }

    // Fast 2-frame smoothing window keeps sign switching responsive even on 8-20fps cameras
    this.recentGuesses.push(guesses.slice(0, 3));
    if (this.recentGuesses.length > 2) {
      this.recentGuesses.shift();
    }

    const scores = new Map<string, { sum: number; count: number; source: Guess['source'] }>();
    for (const frameGuesses of this.recentGuesses) {
      for (const g of frameGuesses) {
        const entry = scores.get(g.gloss);
        if (entry) {
          entry.sum += g.confidence;
          entry.count += 1;
        } else {
          scores.set(g.gloss, { sum: g.confidence, count: 1, source: g.source });
        }
      }
    }

    const smoothedTop3: Guess[] = Array.from(scores.entries())
      .map(([gloss, v]) => ({
        gloss,
        confidence: Number((v.sum / this.recentGuesses.length).toFixed(3)),
        source: v.source,
      }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);

    const top = smoothedTop3[0];
    if (!top) {
      return { smoothedTop3: [], committed: null, holdProgress: 0 };
    }

    // Unlock same-word repeat lock only after 2 consecutive frames of a different sign (ignores 1-frame flickers)
    if (this.lastEmittedGloss && top.gloss !== this.lastEmittedGloss) {
      this.differentTopStreak += 1;
      if (this.differentTopStreak >= 2) {
        this.lastEmittedGloss = null;
        this.differentTopStreak = 0;
      }
    } else {
      this.differentTopStreak = 0;
    }

    if (nowMs - this.lastEmitMs < this.cooldownMs) {
      return { smoothedTop3, committed: null, holdProgress: 0 };
    }

    if (this.requireChangeToRepeat && this.lastEmittedGloss === top.gloss) {
      return { smoothedTop3, committed: null, holdProgress: 0 };
    }

    if (this.currentCandidate !== top.gloss) {
      this.currentCandidate = top.gloss;
      this.holdStartMs = nowMs;
      return { smoothedTop3, committed: null, holdProgress: 0.1 };
    }

    const elapsed = Math.max(0, nowMs - this.holdStartMs);
    const holdProgress = Math.min(1, elapsed / Math.max(1, this.holdMs));

    if (elapsed >= this.holdMs) {
      const gate = evaluateConfidenceGate(smoothedTop3);
      if (gate.action === 'auto_accept') {
        this.lastEmitMs = nowMs;
        this.lastEmittedGloss = gate.gloss;
        this.currentCandidate = null;
        this.holdStartMs = 0;
      }
      return { smoothedTop3, committed: gate, holdProgress: 1 };
    }

    return { smoothedTop3, committed: null, holdProgress };
  }
}
