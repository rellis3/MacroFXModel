// js/releaseCadence.js: when a regular release is EXPECTED next, from its own past release dates. PURE: no fetch, no clock.
//
// WHY (2026-12-23): the published lists the desk reads for free stop short (ForexFactory: this week; Nasdaq: about three weeks), and some countries' releases
// are missing from them. The Calendar still has to say "UK CPI is due around 20 January". That date is an estimate, so every row made here is marked
// certainty 'expected' with its margin, and it gives way to any published row for the same release (js/core/eventCalendar.js expectedRows).
//
// HOW: monthly and quarterly releases only. Five plain rules are tried on the release's own last prints (the nth working day of the month, the nth such
// weekday, the same counted from the end of the month, that weekday nearest a day, the same day of the month); each is scored by leaving one print out; the best is used, and the margin is the miss
// that four in five of those prints stayed inside, plus a day. Bank holidays and government shutdowns are not modelled. Checked on calendar_events.csv (US and UK,
// top and middle releases, mid 2021 on): see the test file's note. Tested in js/releaseCadence.test.mjs.
const DAY = 864e5, fin = Number.isFinite;
export const ZONE = { US: 'America/New_York', CA: 'America/Toronto', EU: 'Europe/Berlin', GB: 'Europe/London', CH: 'Europe/Zurich', JP: 'Asia/Tokyo', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland' };
export const MIN_PRINTS = 4, MAX_MARGIN_DAYS = 6;
const FMT = Object.fromEntries(Object.entries(ZONE).map(([c, tz]) => [c, new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })]));
/** { y, m (1-12), d, hh, mm } on the release's own wall clock. */
export function wall(ms, country) { const p = Object.fromEntries((FMT[country] ?? FMT.GB).formatToParts(ms).map(x => [x.type, +x.value])); return { y: p.year, m: p.month, d: p.day, hh: p.hour, mm: p.minute }; }
/** That wall clock back to epoch ms. */
export function fromWall({ y, m, d, hh, mm }, country) { const guess = Date.UTC(y, m - 1, d, hh, mm), w = wall(guess, country); return guess - (Date.UTC(w.y, w.m - 1, w.d, w.hh, w.mm) - guess); }
const wd = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay(), len = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const workdays = (y, m) => Array.from({ length: len(y, m) }, (_, i) => i + 1).filter(d => wd(y, m, d) % 6 !== 0);
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const mode = a => { const c = new Map(); for (const x of a) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((x, y) => y[1] - x[1])[0][0]; };
const roll = (y, m, d) => { const D = Math.min(Math.max(1, d), len(y, m)), w = wd(y, m, D); return w === 6 ? (D > 1 ? D - 1 : D + 2) : w === 0 ? (D < len(y, m) ? D + 1 : D - 2) : D; };

/** Each rule: learn(prints as wall dates) -> (year, month) -> day of the month. */
export const RULES = {
  workday: ps => { const n = median(ps.map(p => workdays(p.y, p.m).findIndex(d => d >= p.d) + 1 || 1)); return (y, m) => { const w = workdays(y, m); return w[Math.min(w.length, Math.max(1, n)) - 1]; }; },
  weekday: ps => { const w = mode(ps.map(p => wd(p.y, p.m, p.d))), k = median(ps.map(p => Math.ceil(p.d / 7))); return (y, m) => { const a = workdays(y, m).filter(d => wd(y, m, d) === w); return a[Math.min(a.length, k) - 1] ?? workdays(y, m)[0]; }; },
  fromEnd: ps => { const n = median(ps.map(p => workdays(p.y, p.m).filter(d => d >= p.d).length)); return (y, m) => { const w = workdays(y, m); return w[Math.max(0, w.length - Math.max(1, n))]; }; },
  nearDay: ps => { const w = mode(ps.map(p => wd(p.y, p.m, p.d))), d0 = median(ps.map(p => p.d)); return (y, m) => (x => (x.length ? x : workdays(y, m)))(workdays(y, m).filter(d => wd(y, m, d) === w)).reduce((a, d) => (Math.abs(d - d0) < Math.abs(a - d0) ? d : a)); },   // "the Wednesday nearest the 18th": UK inflation
  sameDay: ps => { const d0 = median(ps.map(p => p.d)); return (y, m) => roll(y, m, d0); },
};

/**
 * The next expected release from its past instants. prints: ms, any order. Returns { ms, marginDays, cadence 'monthly'|'quarterly', rule, n, last } or null when
 * the release is not a regular monthly or quarterly one, holds too few prints, or one print in five misses by MAX_MARGIN_DAYS or more.
 * k = 1 is the next one, 2 the one after.
 */
export function nextExpected(prints, country, { k = 1 } = {}) {
  const raw = [...new Set((prints ?? []).filter(fin))].sort((a, b) => a - b).slice(-20), gaps = a => a.slice(1).map((x, i) => (x - a[i]) / DAY);
  if (raw.length < MIN_PRINTS || median(gaps(raw)) < 10) return null;   // weekly claims are not a date to estimate
  // one print a month: a release that also comes out as part of another (UK monthly GDP with the quarterly accounts) keeps its own, the first
  const ms = raw.filter((x, i) => { const a = wall(x, country), b = i ? wall(raw[i - 1], country) : null; return !b || a.y !== b.y || a.m !== b.m; }).slice(-8); if (ms.length < MIN_PRINTS) return null;
  const g = median(gaps(ms)), step = g >= 24 && g <= 38 ? 1 : g >= 80 && g <= 100 ? 3 : 0; if (!step) return null;
  const P = ms.map(x => wall(x, country));
  let best = null;
  for (const [rule, learn] of Object.entries(RULES)) {
    const err = P.map((p, i) => { const f = learn(P.filter((_, j) => j !== i)); return Math.abs(f(p.y, p.m) - p.d); }), mean = err.reduce((a, x) => a + x, 0) / err.length;
    const typ = [...err].sort((x, y) => x - y)[Math.ceil(err.length * 0.8) - 1];
    if (!best || typ < best.typ || (typ === best.typ && mean < best.mean - 1e-9)) best = { rule, mean, typ, f: learn(P) };
  }
  if (best.typ > MAX_MARGIN_DAYS - 1) return null;   // judged on the usual miss: one shutdown month does not stop payrolls being the first Friday
  const L = P.at(-1), idx = L.y * 12 + (L.m - 1) + step * k, y = Math.floor(idx / 12), m = (idx % 12) + 1;
  const hh = mode(P.slice(-6).map(p => p.hh * 60 + p.mm));
  return { ms: fromWall({ y, m, d: best.f(y, m), hh: Math.floor(hh / 60), mm: hh % 60 }, country), marginDays: Math.max(1, Math.min(MAX_MARGIN_DAYS, best.typ + 1)), cadence: step === 1 ? 'monthly' : 'quarterly', rule: best.rule, n: ms.length, last: ms.at(-1) };
}
