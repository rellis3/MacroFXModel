// js/terminal/eventMovesCore.js: event implied moves against history, for each high-impact release in the next ~7 days (Calendar tab).
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in js/terminal/eventMoves.test.mjs. Served by /api/event-moves (server.js), drawn by
// js/terminal/eventMovesView.js (a column on the calendar grid's upcoming high-impact rows and a small panel listing the week's events).
//
// REALISED (what past releases of the same event did). The release study's record (analysis/output/release_layer1/summary.json, merged with the laptop's
// live rebuild: /api/release-layer1 rows): about 150 releases since 2024-04 in ten families (NFP, CPI, PCE, retail sales, FOMC, refunding, ECB, BoE, BoJ, UK
// budget), each with the move of ~20 markets at +1..+240 minutes as % of the price at the release minute. Per market: |move| at +60 min (the hour) and at
// +240 min (the session), median and 80th percentile, with n. Families are js/releasePlaybook.js familyOf; a speech is never a release family, and a release
// outside the ten (Canadian jobs, Australian GDP, Swiss CPI) has no history held and says so.
//
// IMPLIED (what options price), where we hold them: ATM implied vol from the laptop's IBKR skew pull (/api/options-skew, js/optionsSkew.js): CME FX futures
// options (6E 6B 6J 6A 6C 6S, quoted as the pair), NQ, ES, gold, WTI. The shortest tenor whose expiry is after the release is used. The vol is turned into
// a 1-sigma move over the release day:
//     total variance to expiry  V = sigma^2 * days / 365        (days = calendar days from the pull to expiry, the vol's own basis)
//     release-day share         1/k of V, k = weekdays from the pull to expiry (uniform: every trading day carries the same variance)
//     implied 1-day move        sqrt(V / k)                     (% of spot; stated with the share)
// An event premium is derived only where a longer tenor of the same underlying is held: the longer tenor's per-day variance is the quiet baseline, and the
// release day carries what is left of the short tenor's variance after the other k-1 days at that baseline:  V_event = V - (k-1) * V_long / k_long.
// The longer tenor also holds the event, so the premium is a floor. FX holds the 1-week only, so FX is sigma*sqrt(t) with the uniform share.
// THE RATIO is like for like: the median absolute move of a normal with that 1-day sigma (0.674 sigma) over the realised median session move, "options
// price 0.8x the typical move". The implied number covers the whole release day; the realised session is the four hours after the release (the study keeps
// +240 min at most), so the rest of the day's ordinary noise sits in the numerator only: a ratio a little above 1 is a fairly priced day, and it is said.
// NO EXPIRY ISOLATES THE DAY (panel review, 1 Jan 2027): the 1-month option read for the 8 January jobs report also covers US inflation on the 13th and the Fed on the 27th, and the whole
// month's premium was given to the jobs report (0.52%, 2.3 times). When the option spans another big release of the same economies on another day, no event premium is claimed: the plain
// equal share is printed and the other releases are named. The list of releases is the calendar's own, past the seven days on show.

import { familyOf, MARKET_LABEL } from '../releasePlaybook.js';

export const HORIZON_DAYS = 7, MIN_N = 4, MED_NORMAL = 0.6745, P80_NORMAL = 1.2816;
/** The markets a release family moves (the history's own keys), the first is the headline market. */
export const FAMILY_MARKETS = {
  NFP: ['eurusd', 'usdjpy', 'nq'], CPI: ['eurusd', 'usdjpy', 'nq'], PCE: ['eurusd', 'usdjpy', 'nq'], RETAIL: ['eurusd', 'usdjpy', 'nq'], FOMC: ['eurusd', 'usdjpy', 'nq'],
  REFUNDING: ['zn', 'usdjpy', 'nq'], ECB: ['eurusd', 'dax'], BOE: ['gbpusd', 'ftse'], BOJ: ['usdjpy', 'nikkei'], UKFISCAL: ['gbpusd', 'gilt'],
};
/** A release's currency -> its FX market (for a release with no family history, implied only). */
export const CCY_MARKET = { USD: 'eurusd', EUR: 'eurusd', GBP: 'gbpusd', JPY: 'usdjpy', AUD: 'audusd', CAD: 'usdcad', CHF: 'usdchf', NZD: 'nzdusd' };
/** History key -> /api/options-skew row id. */
export const SKEW_ID = { eurusd: 'EUR', gbpusd: 'GBP', usdjpy: 'JPY', audusd: 'AUD', usdcad: 'CAD', usdchf: 'CHF', nq: 'NQ', es: 'ES', gold: 'GOLD' };
export const LABEL = { ...MARKET_LABEL, audusd: 'AUD/USD', usdcad: 'USD/CAD', usdchf: 'USD/CHF', nzdusd: 'NZD/USD' };
/** Whose releases move a market: an option on it holds their premium too. */
const MARKET_CC = { eurusd: ['US', 'EU'], gbpusd: ['US', 'GB'], usdjpy: ['US', 'JP'], audusd: ['US', 'AU'], usdcad: ['US', 'CA'], usdchf: ['US', 'CH'], nzdusd: ['US', 'NZ'] };
/** The other big releases, on other days, inside an option's life. all = every high-impact release held (upcomingEvents over the longest expiry). */
export function othersInside(all, e, market, expiry) {
  const cc = MARKET_CC[market] ?? ['US'], day = ms => new Date(ms).toISOString().slice(0, 10), seen = new Set();
  return (all ?? []).filter(x => x.ms !== e.ms && cc.includes(x.country) && !x.speech && !x.events.every(n => MINUTES.test(n)) && day(x.ms) !== day(e.ms) && spans(expiry, x.ms))
    .filter(x => !seen.has(day(x.ms) + x.country) && seen.add(day(x.ms) + x.country)).sort((a, b) => !!b.family - !!a.family || a.ms - b.ms).map(x => ({ ms: x.ms, country: x.country, event: x.events.find(n => /payroll|non-?farm/i.test(n)) ?? x.events[0] }));
}
const MINUTES = /\bminutes\b|\baccounts\b/i;
const SPEECH = /speaks|speech|testif|press conference|hearing|remarks/i;

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
/** The q-quantile of a list (linear between order statistics). */
export function quantile(xs, q) {
  const s = xs.filter(fin).sort((a, b) => a - b); if (!s.length) return null;
  const h = (s.length - 1) * q, lo = Math.floor(h); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo);
}
/** Weekdays after day d0 up to and including d1 (ISO dates). */
export function weekdaysBetween(d0, d1) {
  let k = 0; const t1 = Date.parse(`${d1}T00:00:00Z`);
  for (let t = Date.parse(`${d0}T00:00:00Z`) + 864e5; t <= t1; t += 864e5) { const w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) k++; }
  return k;
}
const ymd = s => (/^\d{8}$/.test(String(s)) ? `${String(s).slice(0, 4)}-${String(s).slice(4, 6)}-${String(s).slice(6, 8)}` : null);

/**
 * The week's high-impact releases, one per country and minute (NFP, earnings and the jobless rate at 13:30 are one event).
 * rows: /api/eco-grid rows and/or /api/calendar-ahead rows ({ country, event, impact, ms | time, ccy? }). -> [{ key, ms, at, country, ccy, events, family, speech }]
 */
export function upcomingEvents(rows, now, { days = HORIZON_DAYS } = {}) {
  const by = new Map();
  for (const r of rows ?? []) {
    const ms = Number(r?.ms ?? Date.parse(String(r?.time ?? '').replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(r?.time ?? '')) ? '' : 'Z')));
    if (!fin(ms) || ms <= now || ms > now + days * 864e5) continue;
    if (!/high/i.test(String(r?.impact ?? '')) || (r?.status && r.status !== 'upcoming')) continue;
    const key = `${r.country}|${Math.round(ms / 60e3)}`;
    const e = by.get(key) ?? { key, ms, at: new Date(ms).toISOString(), country: r.country, ccy: r.ccy ?? null, events: [], family: null, speech: true, rowKeys: [] };
    const name = String(r.event ?? '');
    if (!e.events.includes(name)) e.events.push(name);
    if (r.key) e.rowKeys.push(r.key);
    const sp = SPEECH.test(name); if (!sp) e.speech = false;
    if (!e.family && !sp) e.family = familyOf(name, r.country);
    e.ccy ??= r.ccy ?? null;
    by.set(key, e);
  }
  return [...by.values()].sort((a, b) => a.ms - b.ms);
}

/** The realised distribution of |move| for one market after past releases of a family, before `now`. */
export function realised(history, family, market, now) {
  const past = (history ?? []).filter(x => x?.family === family && Date.parse(x.t) < now && x.M?.[market]);
  const h = past.map(x => x.M[market].m60).filter(fin).map(Math.abs), s = past.map(x => x.M[market].m240).filter(fin).map(Math.abs);
  if (s.length < MIN_N && h.length < MIN_N) return null;
  const st = xs => (xs.length >= MIN_N ? { n: xs.length, med: r3(quantile(xs, 0.5)), p80: r3(quantile(xs, 0.8)) } : null);
  return { family, market, unit: /^(sofr|eur|spr)$/.test(market) ? 'bp' : '%', hour: st(h), session: st(s), from: past[0]?.t?.slice(0, 10) ?? null, to: past.at(-1)?.t?.slice(0, 10) ?? null };
}

/** Does an option expiring on YYYYMMDD cover a release at ms? After the release day, or the same day with the release before 14:00 UTC (CME FX and equity
 *  weeklies expire 14:00-21:00 UTC; a release before 14:00 is inside every one of them). */
export function spans(expiry, ms) {
  const d = ymd(expiry); if (!d) return false;
  const day = new Date(ms).toISOString().slice(0, 10);
  return d > day || (d === day && new Date(ms).getUTCHours() < 14);
}

/** The implied 1-day move for one market at a release, from the skew pull. null when no options read is held. */
export function implied(skew, market, ms, othersOf = null) {
  const row = (skew?.rows ?? []).find(r => r.id === SKEW_ID[market]);
  if (!row?.tenors) return null;
  const pullDay = String(skew.asOf ?? '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(pullDay)) return null;
  const ts = Object.entries(row.tenors).map(([t, v]) => ({ tenor: t, ...v })).filter(v => fin(v.atm) && v.atm > 0 && fin(v.days) && v.days > 0 && spans(v.expiry, ms)).sort((a, b) => a.days - b.days);
  const t = ts[0]; if (!t) return null;
  const k = weekdaysBetween(pullDay, ymd(t.expiry)); if (!(k >= 1)) return null;
  const V = (t.atm / 100) ** 2 * t.days / 365, day = Math.sqrt(V / k) * 100;
  let premium = null;
  const L = ts.find(x => x.days > t.days * 2), others = othersOf?.(t.expiry) ?? [];
  if (L && k > 1 && !others.length) {
    const kL = weekdaysBetween(pullDay, ymd(L.expiry)), vL = (L.atm / 100) ** 2 * L.days / 365 / kL, ve = V - (k - 1) * vL;
    // the release day is priced above a quiet day, or there is no premium to show (2026-12-30: a holiday week left the event day at a third of a quiet one)
    if (kL > k && ve > vL) premium = { baseline: L.tenor, baselineAtm: L.atm, eventDayMove: r3(Math.sqrt(ve) * 100), quietDayMove: r3(Math.sqrt(vL) * 100), ratio: r2(Math.sqrt(ve / vL)) };
    else if (kL > k) premium = { baseline: L.tenor, baselineAtm: L.atm, eventDayMove: null, quietDayMove: r3(Math.sqrt(vL) * 100), ratio: null, note: `the ${t.tenor} vol leaves the release day no larger than a quiet day at the ${L.tenor} vol: no event premium shows, so the day's equal share is printed` };
  }
  const move = premium?.eventDayMove ?? r3(day);
  return { market, id: row.id, pair: row.pair ?? row.label, tenor: t.tenor, expiry: ymd(t.expiry), days: t.days, atm: t.atm, k, share: `1/${k}`, uniformMove: r3(day), move,
    method: premium?.eventDayMove != null ? `event day from the ${t.tenor} less ${k - 1} quiet days at the ${premium.baseline} vol` : `${t.tenor} ATM ${t.atm} vol, σ·√t with the release day 1/${k} of the variance to expiry`,
    premium, others, sharedWith: others.length, asOf: skew.asOf ?? null, ageH: skew.ageH ?? null, data: row.data ?? null };
}

/** "options price 0.8× the typical move" (median to median, like for like). */
export function ratioOf(imp, real) {
  const med = real?.session?.med; if (!imp || !fin(imp.move) || !fin(med) || med <= 0) return null;
  const r = (imp.move * MED_NORMAL) / med;
  return { x: r2(r), text: `options price ${r.toFixed(1)}× the typical move` };
}

/**
 * The board. inputs: { events (eco-grid rows + calendar-ahead rows), history (release-layer1 rows), skew (/api/options-skew), now, days }.
 * -> { ok, builtAt, events: [{ key, at, country, ccy, events, family, rowKeys, note, markets: [{ market, label, realised, implied, ratio, text }], cell }], sources, method }
 */
export function buildEventMoves({ events = [], history = [], skew = null, now = Date.now(), days = HORIZON_DAYS, historyAsOf = null } = {}) {
  const all = upcomingEvents(events, now, { days: 100 }), evs = upcomingEvents(events, now, { days }).map(e => {
    const fam = e.family, mk = fam ? FAMILY_MARKETS[fam] ?? [] : (CCY_MARKET[e.ccy] ? [CCY_MARKET[e.ccy]] : []);
    const markets = mk.map(market => {
      const real = fam ? realised(history, fam, market, now) : null, imp = implied(skew, market, e.ms, x => othersInside(all, e, market, x)), ratio = ratioOf(imp, real);
      return { market, label: LABEL[market] ?? market, realised: real, implied: imp, ratio, text: marketText({ label: LABEL[market] ?? market, real, imp, ratio }) };
    }).filter(m => m.realised || m.implied);
    const note = e.speech ? 'a speech: no release history is kept for speeches' : !fam && e.events.every(x => MINUTES.test(x)) ? 'minutes of a past meeting: this panel holds decision days only, so none is set against them. Where the usual move after minutes has been measured, it is on the release in the calendar below' : !fam ? 'no full-day history held (outside the release study\'s families: US, euro-area, UK and Japan releases and decisions, and the UK, Canada, Australia and New Zealand jobs reports)' : null;
    const head = markets[0] ?? null;
    return { key: e.key, at: e.at, ms: e.ms, country: e.country, ccy: e.ccy, events: e.events, family: fam, rowKeys: e.rowKeys, note, markets, cell: cellText(head, note) };
  });
  return { ok: true, builtAt: new Date(now).toISOString(), horizonDays: days, events: evs,
    sources: { history: { label: 'the release study (analysis/output/release_layer1, merged with the laptop rebuild)', asOf: historyAsOf, n: (history ?? []).length },
      options: skew?.ok ? { label: "the laptop's IBKR options pull (/api/options-skew)", asOf: skew.asOf ?? null, ageH: skew.ageH ?? null } : { label: 'no options pull held', asOf: null } },
    method: 'Realised: |move| at +60 min (hour) and +240 min (session) after past releases of the same family, % of the price at the release minute, median and 80th percentile with n. Implied: the shortest IBKR ATM tenor expiring after the release, σ·√(days/365) with the release day 1/k of the variance (k weekdays to expiry); an event premium only where a longer tenor gives a quiet baseline (a floor, since it holds the event too) and the option spans no other big release of those economies; otherwise the day\'s equal share is printed, which is too small for a big release. Ratio: the median |move| of a normal with that 1-day σ (0.674σ) over the realised median session move; the options cover the whole release day and the realised session is the 4 hours after the release, so a ratio a little above 1 is what a fairly priced day looks like. History with its count, not a forecast.' };
}

const pc = v => (fin(v) ? `${v.toFixed(2)}%` : '–');
/** One market in words: "EUR/USD: implied ±0.37% (1w ATM 6.5, day 1/5) · past session median 0.31%, p80 0.52% (n 28) · options price 0.8× the typical move". */
export function marketText({ label, real, imp, ratio }) {
  const i = imp ? `implied ±${pc(imp.move)} (${imp.tenor} ATM ${imp.atm}${imp.premium?.eventDayMove != null ? `, event day vs ${imp.premium.baseline}` : `, day ${imp.share}`})` : 'no options read';
  const r = real?.session ? `past session median ${pc(real.session.med)}, p80 ${pc(real.session.p80)} (n ${real.session.n})` : real?.hour ? `no session history held; past hour median ${pc(real.hour.med)} (n ${real.hour.n})` : 'no release history held';
  return `${label}: ${i} · ${r}${ratio ? ` · ${ratio.text}` : ''}`;
}
/** The grid column's short text for an event's headline market. */
export function cellText(m, note) {
  if (!m) return note ? 'no full-day history and no options read' : '';
  // 2026-12-29: the implied figure is one standard deviation and the past figure a median; side by side with no word a reader divided them and got 1.2, not 0.8
  const i = m.implied ? `options expect about ${pc(m.implied.move * MED_NORMAL)} that day` : 'no options read', r = m.realised?.session ? `past median ${pc(m.realised.session.med)} · p80 ${pc(m.realised.session.p80)} (n ${m.realised.session.n})` : m.realised?.hour ? `past hour only: median ${pc(m.realised.hour.med)} (n ${m.realised.hour.n})` : '';
  return `${m.label} ${i}${r ? ` · ${r}` : ''}${m.ratio ? ` · ${m.ratio.x.toFixed(1)}×` : ''}`;
}
