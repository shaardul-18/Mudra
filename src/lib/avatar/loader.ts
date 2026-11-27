import type { SignKeyframeAsset } from '@/types';
import { createProceduralFingerspellAsset } from './fingerspeller';

const assetCache = new Map<string, SignKeyframeAsset>();

/**
 * Lazy-loads ISL sign keyframe JSON assets from /public/signs/isl/<GLOSS>.json on demand.
 * Falls back cleanly to procedural A-Z / 0-9 fingerspelling if a gloss file is absent.
 */
export async function loadSignAsset(signKey: string): Promise<SignKeyframeAsset> {
  const normalized = signKey.replace(/\?$/, '').toUpperCase();
  const cached = assetCache.get(normalized);
  if (cached) return cached;

  if (typeof window !== 'undefined' && normalized.length > 1) {
    try {
      const res = await fetch(`/signs/isl/${encodeURIComponent(normalized)}.json`);
      if (res.ok) {
        const json = (await res.json()) as SignKeyframeAsset;
        if (json && Array.isArray(json.frames) && json.frames.length > 0) {
          assetCache.set(normalized, json);
          return json;
        }
      }
    } catch {
      // Offline or missing keyframe -> fall back to procedural asset
    }
  }

  const procedural = createProceduralFingerspellAsset(normalized.slice(0, 1) || 'A');
  assetCache.set(normalized, procedural);
  return procedural;
}
