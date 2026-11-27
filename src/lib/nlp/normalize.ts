import { detectScriptsAndHinglish, pivotToEnglishOffline } from './hinglish';
import type { LanguageCode } from '@/types';

export interface NormalizeResult {
  normalizedText: string;
  englishPivot: string;
  isMixedHinglish: boolean;
  usedLlm: boolean;
}

/**
 * Applies user-saved tap-corrections, offline Hinglish/script pivot,
 * and optional /api/normalize LLM cleanup (with timeout + rule fallback).
 */
export async function normalizeTranscript(
  rawText: string,
  language: LanguageCode,
  savedCorrections?: Record<string, string>,
  options?: { allowOnlineLlm?: boolean; timeoutMs?: number }
): Promise<NormalizeResult> {
  let text = rawText.trim();

  if (savedCorrections) {
    const words = text.split(/\s+/);
    text = words
      .map((w) => {
        const clean = w.toLowerCase().replace(/[.,!?।]/g, '');
        return savedCorrections[clean] ?? w;
      })
      .join(' ');
  }

  const detection = detectScriptsAndHinglish(text);
  const offlinePivot = pivotToEnglishOffline(text);

  if (
    options?.allowOnlineLlm &&
    typeof window !== 'undefined' &&
    navigator.onLine &&
    (detection.isMixedHinglish || language !== 'en-IN')
  ) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 2200);
      const res = await fetch('/api/normalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as {
          normalizedText?: string;
          englishPivot?: string;
          usedLlm?: boolean;
        };
        if (data.usedLlm && data.englishPivot) {
          return {
            normalizedText: data.normalizedText ?? text,
            englishPivot: data.englishPivot,
            isMixedHinglish: detection.isMixedHinglish,
            usedLlm: true,
          };
        }
      }
    } catch {
      // Fall back cleanly to offline rules
    }
  }

  return {
    normalizedText: text,
    englishPivot: offlinePivot || text,
    isMixedHinglish: detection.isMixedHinglish,
    usedLlm: false,
  };
}
