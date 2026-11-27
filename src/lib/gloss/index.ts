import { textToGloss, expandTokenForAvatar, KNOWN_ISL_GLOSSES, type GlossResult } from './rules';

export { textToGloss, expandTokenForAvatar, KNOWN_ISL_GLOSSES, type GlossResult };

const glossCache = new Map<string, GlossResult>();

/**
 * Glosses input text using deterministic local rules first, optionally refining via /api/gloss
 * when online and LLM refinement is enabled, with strict timeout and instant rule fallback.
 */
export async function toGlossWithOptionalRefinement(
  input: string,
  options?: { allowOnlineLlm?: boolean; timeoutMs?: number }
): Promise<GlossResult> {
  const key = input.trim();
  if (!key) return { glossTokens: [], glossString: '', fingerspellTokens: [] };

  const cached = glossCache.get(key);
  if (cached) return cached;

  const localResult = textToGloss(key);

  if (!options?.allowOnlineLlm || typeof window === 'undefined' || !navigator.onLine) {
    glossCache.set(key, localResult);
    return localResult;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 2000);
    const res = await fetch('/api/gloss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: key, fallbackGloss: localResult.glossTokens }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return localResult;
    const data = (await res.json()) as { glossTokens?: string[]; usedLlm?: boolean };
    if (data.usedLlm && Array.isArray(data.glossTokens) && data.glossTokens.length > 0) {
      const refined: GlossResult = {
        glossTokens: data.glossTokens,
        glossString: data.glossTokens.join(' '),
        fingerspellTokens: data.glossTokens
          .map((t) => t.replace(/\?$/, ''))
          .filter((t) => !KNOWN_ISL_GLOSSES.has(t)),
      };
      glossCache.set(key, refined);
      return refined;
    }
  } catch {
    // Timeout or network error -> fall back cleanly to deterministic local rules
  }

  glossCache.set(key, localResult);
  return localResult;
}
