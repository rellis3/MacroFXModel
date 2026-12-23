// js/core/releaseMode.js: CORE BRAIN, layer 3. RELEASE MODE for Helix Live (owner, 2026-12-23): one big release followed from ten minutes before to an hour after.
//   groupsOf / pickGroup   the high-impact prints that share a minute, and which group matters now (coming within minutes, just out, else the next one)
//   leadOf                 the print the screen is about; the others at the same minute are listed with it
//   reaction               each market's move 1, 5, 15 and 60 minutes after, from the last price BEFORE the print, beside its usual move from the same clock time
//   buildView              all of it with the release book's history (js/core/releaseBook.js), the last prints and the number once the live reader has it
// The moves describe how the number was priced, measured from before it: nobody could have joined them, and joining 15 minutes in did not pay when tested
// (post-release-momentum-pooled NULL, post-release-drift-pooled UNDERPOWERED). The view carries that line always. Pure: no fetch, no clock.
import { bookFor, bookLines, HOME } from './releaseBook.js';

export const VERSION = 'release-mode-1', BEFORE = 10 * 60_000, AFTER = 60 * 60_000, HORIZONS = [1, 5, 15, 60], MIN = 60_000;
export const CAVEAT = 'These moves are measured from just before the number, so nobody could have joined them. In our tests, joining 15 minutes in did not pay.';
const CCY = { US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF' };
export const ccyOf = c => CCY[String(c ?? '').toUpperCase()] ?? (/^[A-Z]{3}$/.test(c ?? '') ? c : null);
const fin = v => typeof v === 'number' && Number.isFinite(v), median = a => { const s = a.filter(fin).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const TALK = /speak|speech|testif|press conf|minutes|statement|report$|summary|hearing|holiday|summit|meetings?$/i;
const FIRST = [/non-?farm employment|federal funds|rate decision|official bank rate|cash rate|main refinancing|overnight rate|policy rate/i, /^cpi|core cpi|^cpi m\/m/i, /core pce/i, /gdp/i, /employment change|unemployment rate/i, /retail sales/i, /ism|pmi/i];
const BIG = ['USD', 'EUR', 'GBP', 'JPY'];

/** High-impact prints by minute, soonest first: [{ ms, events: [{ country, ccy, event, estimate, prev }] }]. Speeches and texts have no number and are left out. */
export function groupsOf(events) {
  const by = new Map();
  for (const e of Array.isArray(events) ? events : []) { const ms = +e?.ms, ccy = ccyOf(e?.country ?? e?.ccy); if (!fin(ms) || !ccy || !/high/i.test(e.impact ?? '') || !e.event || TALK.test(e.event)) continue; const g = by.get(ms) ?? { ms, events: [] }; if (!g.events.some(x => x.event === e.event && x.ccy === ccy)) g.events.push({ country: e.country, ccy, event: String(e.event), estimate: e.estimate ?? null, prev: e.prev ?? e.previous ?? null }); by.set(ms, g); }
  return [...by.values()].sort((a, b) => a.ms - b.ms);
}
/** The group on now: about to print, else printed in the last hour, else the next one. `at` asks for one minute by name (a dot on the timeline). */
export function pickGroup(groups, now, at = null) {
  if (at) { const g = groups.find(x => Math.abs(x.ms - at) < 2 * MIN); return g ? { ...g, active: false } : null; }
  const soon = groups.find(g => g.ms > now && g.ms - now <= BEFORE), done = groups.filter(g => g.ms <= now && now - g.ms <= AFTER).at(-1), next = groups.find(g => g.ms > now);
  const g = soon ?? done ?? next; return g ? { ...g, active: !!(soon ?? done) } : null;
}
export function leadOf(group, book = null) {
  const score = e => { const i = FIRST.findIndex(r => r.test(e.event)), x = book ? bookFor(book, e)?.pick?.size?.x30 ?? 0 : 0; return (i < 0 ? 0 : 20 - i * 2) + (BIG.includes(e.ccy) ? 3 - BIG.indexOf(e.ccy) * 0.5 : 0) + Math.min(6, x); };
  return [...group.events].sort((a, b) => score(b) - score(a))[0];
}
export const marketsFor = ccy => [...new Set([...(HOME[ccy] ?? ['EURUSD']), 'GOLD', 'NQ', 'USDJPY'])].slice(0, 6);

/** The close in force at `ms` (bars { time (s, open), close }, `len` seconds long): the last bar that had finished. Null across a gap of over ten minutes. */
function closeAt(bars, ms, len) { let v = null; const s = ms / 1000; for (const b of bars) { if (b.time + len > s) break; v = b; } return v && s - (v.time + len) <= 600 ? v.close : null; }
/** m1: minute bars round the release; hist: weeks of 5-minute bars before it. Moves in percent; usual = the median size of the same move from the same clock minute on earlier days. */
export function reaction(m1, hist, ms, now) {
  const p0 = closeAt(m1 ?? [], ms, 60); if (!(p0 > 0)) return null;
  const last = [...(m1 ?? [])].filter(b => b.time * 1000 <= now).at(-1), out = { p0, last: last?.close ?? null, now: last ? +(((last.close - p0) / p0) * 100).toFixed(3) : null, m: {} };
  const at = new Map((hist ?? []).map(b => [b.time + 300, b.close])), day = 86400, base = Math.round(ms / 1000 / 300) * 300;
  for (const h of HORIZONS) {
    const end = ms + h * MIN, p = end <= now ? closeAt(m1, end, 60) : null; let usual = null;
    if (h >= 5) { const a = []; for (let d = 1; d <= 35; d++) { const x = at.get(base - d * day), y = at.get(base - d * day + h * 60); if (x > 0 && y > 0) a.push(Math.abs((y - x) / x) * 100); } if (a.length >= 10) usual = median(a); }
    out.m[h] = { pct: fin(p) ? +(((p - p0) / p0) * 100).toFixed(3) : null, usual: usual == null ? null : +usual.toFixed(3), x: fin(p) && usual > 0 ? +(Math.abs(((p - p0) / p0) * 100) / usual).toFixed(1) : null };
  }
  return out;
}

/** log: the live reader's records; history(e) -> releaseHistory rows; rx: { NQ: reaction(...) }; odds: one line of text or null. */
export function buildView({ group, book, log = [], history = () => null, rx = {}, odds = null, now }) {
  if (!group) return { ok: true, version: VERSION, active: false, none: true };
  const lead = leadOf(group, book), of = e => (log ?? []).find(r => Math.abs(+r.ms - group.ms) < 2 * MIN && r.event === e.event && (r.country === e.country || r.ccy === e.ccy)) ?? null;
  const row = e => { const r = of(e), s = r?.surprise; return { ...e, estimate: e.estimate ?? r?.estimate ?? null, prev: e.prev ?? r?.prev ?? null, actual: r?.actual ?? null, diff: s?.ok ? s.diffText : null, dir: s?.ok ? s.direction : null, z: s?.ok ? s.z ?? null : null, held: r && !s?.ok && r.actual != null ? s?.why ?? null : null, lagSec: r?.actual != null ? r.lagSec ?? null : null }; };
  const hit = book ? bookFor(book, lead) : null, h = history(lead), b = hit ? bookLines(hit) : { size: null, cases: [], lines: [] };
  return { ok: true, version: VERSION, now, ms: group.ms, active: !!group.active, phase: now < group.ms ? 'pre' : 'post', lead: row(lead), others: group.events.filter(e => e !== lead).map(row),
    history: (h?.rows ?? []).filter(r => r.ms < group.ms - 864e5).slice(0, 6).map(r => ({ date: r.date, actual: r.actual, forecast: r.forecast, beat: r.beat, z: r.z })), size: b.size, cases: b.cases.map(c => ({ side: c.case === 'hot' ? 'above' : 'below', n: c.n, up: c.up, down: c.down, text: c.text })), market: b.market ?? null, lines: b.lines, odds,
    reactions: Object.entries(rx).filter(([, r]) => r).map(([key, r]) => ({ key, ...r })), horizons: HORIZONS, caveat: CAVEAT };
}
