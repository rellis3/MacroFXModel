// js/lastGoodCloses.js: the last good close of each implied-vol index, for the forecast ladders (server.js _ivAdjCboeLatest). Pure: the caller fetches and stores.
//
// WHY (2026-12-29): after a slow restart the VIX download timed out, the incomplete answer was kept as fresh for six hours, and /api/vol-forecast/persist-ladder/json served
// the index markets WITHOUT their implied-vol term: a different forecast from the one the desk run had published that morning. A failed download may never change a forecast.

export const FRESH_MS = 6 * 3600_000, RETRY_MS = 5 * 60_000, MAX_AGE_DAYS = 7;
const good = x => !!x && /^\d{4}-\d{2}-\d{2}$/.test(x.date ?? '') && Number.isFinite(x.value) && x.value > 0;

/** Lay new closes over the held ones. A missing or older answer never replaces a held close. got / held: { VIX: { date, value }, ... } */
export function mergeCloses(held, got) {
  const out = { ...(held ?? {}) };
  for (const [k, v] of Object.entries(got ?? {})) if (good(v) && !(good(out[k]) && out[k].date > v.date)) out[k] = v;
  return out;
}
/** A stored copy read back after a restart: only well-formed closes, none older than a week (a long outage must not feed an old vol into today's forecast). */
export function usableStored(raw, now = Date.now()) {
  let p = raw; if (typeof raw === 'string') { try { p = JSON.parse(raw); } catch { return {}; } }
  return Object.fromEntries(Object.entries(p ?? {}).filter(([, v]) => good(v) && now - Date.parse(v.date) <= MAX_AGE_DAYS * 864e5));
}
/** When to ask again: six hours after a full answer, five minutes after one with a gap. */
export const nextAskAt = (now, complete) => now + (complete ? FRESH_MS : RETRY_MS);
