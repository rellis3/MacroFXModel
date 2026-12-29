/**
 * The daily quiet / active record behind "Quiet or active, the last 30 days" (2026-12-29).
 * WHY: the history was read only from the plan a browser page posts between 06:00 and 11:00 UTC, so a day nobody opened that page left no record: one day of thirty.
 * The hourly snapshot tick on the server now writes the state itself (`row.hmm`), so a day is recorded whether or not anyone is looking.
 * Nothing is filled in for the days already missed: they stay "not recorded".
 *   compactHmm(regimes, keys, now)   { GOLD: 'q', EURUSD: 'a', ... } from the live daily fits, or null when there is nothing fresh to record
 *   hmmHistory(days)                 what /api/hmm-daily-history serves: one character a day per market
 * keys = { NAME: 'XAU/USD', ... } (the same names the plan used). Pure: tested in js/hmmHistory.test.mjs.
 */
const FRESH_MS = 36 * 3600e3;
const ch = r => (r === 'RANGE' ? 'q' : r === 'TREND' ? 'a' : null);
export function compactHmm(regimes, keys, now = Date.now()) {
  // the model reads daily bars: a Saturday or Sunday has no new one, so nothing is recorded
  const wd = new Date(now).getUTCDay(); if (wd === 0 || wd === 6) return null;
  const out = {};
  for (const [name, key] of Object.entries(keys ?? {})) {
    const h = regimes?.[key], c = ch(h?.regime), at = Date.parse(h?.computedAt ?? '');
    if (c && !(Number.isFinite(at) && now - at > FRESH_MS)) out[name] = c;
  }
  return Object.keys(out).length ? out : null;
}
export function hmmHistory(days = []) {
  const read = (d, name) => d.hmm?.[name] ?? ch(d.plan?.pairs?.[name]?.regime) ?? '.', names = new Set();
  for (const d of days) { for (const n of Object.keys(d.hmm ?? {})) names.add(n); for (const n of Object.keys(d.plan?.pairs ?? {})) names.add(n); }
  const pairs = {}; for (const n of names) pairs[n] = days.map(d => read(d, n)).join('');
  return { days: days.map(d => d.day), pairs, recordedSince: days.find(d => d.hmm)?.day ?? null };
}
