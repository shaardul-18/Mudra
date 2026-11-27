import { db } from './dexie';
import { getSupabaseClient } from './supabase';

/**
 * Best-effort background sync from local Dexie tables to Supabase when keys & network are present.
 */
export async function syncLocalDataToSupabase(): Promise<{ syncedCount: number; mode: 'supabase' | 'local' }> {
  const client = getSupabaseClient();
  if (!db || !client || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { syncedCount: 0, mode: 'local' };
  }

  let syncedCount = 0;

  try {
    const unsyncedReports = await db.reports.filter((r) => !r.syncedAt && r.consentToShare).toArray();
    for (const rep of unsyncedReports) {
      const { error } = await client.from('reports').insert({
        original: rep.original,
        output: rep.output,
        language: rep.language,
        confidence: rep.confidence,
        corrected_value: rep.correctedValue,
        consent_to_share: rep.consentToShare,
      });
      if (!error) {
        await db.reports.update(rep.id, { syncedAt: Date.now() });
        syncedCount += 1;
      }
    }

    const unsyncedEvents = await db.analyticsEvents.filter((e) => !e.syncedAt).toArray();
    if (unsyncedEvents.length > 0) {
      const { error } = await client.from('analytics_events').insert(
        unsyncedEvents.map((e) => ({
          event_type: e.type,
          language: e.language ?? null,
          gloss: e.gloss ?? null,
          confidence: e.confidence ?? null,
          was_corrected: Boolean(e.wasCorrected),
          is_offline: e.isOffline,
        }))
      );
      if (!error) {
        const now = Date.now();
        await Promise.all(unsyncedEvents.map((e) => db!.analyticsEvents.update(e.id, { syncedAt: now })));
        syncedCount += unsyncedEvents.length;
      }
    }
  } catch {
    // Keep local queue intact for next online attempt
  }

  return { syncedCount, mode: 'supabase' };
}
