// js/jarvis/helixLetterData.js: the Helix Letter's professional pages (owner 2026-12-11: "anything else which will add professional level analysis ... do it then").
// Every block reads a core dataset (CLAUDE.md: one true analysis) and DESCRIBES; nothing here says which way anything goes.
//   levelsBlock     THE LEVELS MAP (MacNeil Curry's page): six headline markets against the levels that matter today: the open, the day so far, yesterday's
//                   high/low/close (core session-refs), the forecast's typical reach from the open (core vol-forecast; the calibrated range lines, the only TESTED
//                   part), and where the options sit (core oi: gamma flip, call and put walls; in our tests these did NOT act as turning points, so the page
//                   labels them as positioning, never as support or resistance), plus the biggest FX expiry near the price.
//   positioningBlock  THE POSITIONING PAGE (Crown's positioning section): speculators' net futures positions as a percentile of three years (core cot).
//   optionsBlock    CHEAP OR DEAR: each market's at-the-money implied volatility (core oi) against what it has actually moved: realised volatility from its last
//                   20 daily ranges (Parkinson; the Range Book's New York-close days). A ratio, not a forecast.
//   chartsBlock     THE CHART OF THE DAY: a short list of macro series (core macro-series points) the Editor picks from; a pure-code default when it does not.
//   gradeWatch      the last issue's "what would change the picture" levels checked against this issue's prices (pure code).
// Pure; tested in js/jarvis/helixLetterData.test.mjs.

import { dayLinesOf } from '../core/rangeLine.js';   // the day's reach on the line the forecast was made with (switch OFF since it was built, 2026-12-23)

const fin = Number.isFinite;
const r = (v, d = 2) => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

/** The six markets of the Levels Map: our key, its options-store key, and the price decimals. */
export const LEVEL_MARKETS = [
  { key: 'NQ', oi: 'NAS100_USD', name: 'Nasdaq 100', dp: 0 }, { key: 'SPX500', oi: 'SPX500_USD', name: 'S&P 500', dp: 0 },
  { key: 'GOLD', oi: 'XAU/USD', name: 'Gold', dp: 1 }, { key: 'EURUSD', oi: 'EUR/USD', name: 'Euro-dollar', dp: 5 },
  { key: 'GBPUSD', oi: 'GBP/USD', name: 'Sterling-dollar', dp: 5 }, { key: 'USDJPY', oi: 'USD/JPY', name: 'Dollar-yen', dp: 3 },
];
const dataOf = j => j?.data ?? j ?? null;

/** The price where the site's one gamma read switches sign (core oi, js/gammaState.js: every expiry), not the front expiry's own flip. */
const switchOf = o => (o?.gamma ? o.gamma.switchPrice : o?.gammaFlip);
/**
 * THE LEVELS MAP. rows = the broadcast's board rows ({ key, oc, oh, ol } in % of the session open), vf / oi / sr = the core envelopes (vol-forecast, oi,
 * session-refs), expiries = the edition's expiry block. Each market: { key, name, dp, open, price, hi, lo, reachUp, reachDn, reachUp75, reachDn75, pdh, pdl, pdc,
 * flip, callWall, putWall, expiry {k, n}, oiAsOf, levels: [{ id, label, price, kind }] } where kind = 'tested' | 'ref' | 'options'.
 */
/* 2026-12-30: ql = the QLIKE board ({ session, levels }): the terminal's forecast lines, so the Letter's map draws the same ones where it is for the market's own day and covers it. */
const qlLines = (ql, key, day) => { const q = ql?.session && (!day || ql.session === day) ? ql.levels?.[String(key).toUpperCase()] : null; return fin(q?.oh_p50) && fin(q?.ol_p50) ? { oh50: q.oh_p50, oh75: q.oh_p75, ol50: q.ol_p50, ol75: q.ol_p75, hl50: q.hl_p50 } : null; };
export function levelsBlock(rows, vf, oi, sr, expiries = null, ql = null) {
  const V = dataOf(vf)?.instruments ?? {}, O = dataOf(oi)?.markets ?? {}, S = dataOf(sr)?.instruments ?? {}, R = Object.fromEntries((rows ?? []).filter(x => x?.key).map(x => [x.key, x]));
  const out = [];
  for (const m of LEVEL_MARKETS) {
    const s = S[m.key], v = V[m.key], o = O[m.oi], row = R[m.key], q = qlLines(ql, m.key, s?.date), D = q ?? (v ? dayLinesOf(v) : null);
    const open = fin(s?.dayOpen) ? s.dayOpen : null; if (!open) continue;
    const at = pct => (fin(pct) ? r(open * (1 + pct / 100), m.dp + 1) : null);
    const price = row && fin(row.oc) ? at(row.oc) : null;
    const L = {
      key: m.key, name: m.name, dp: m.dp, date: s.date ?? null, open: r(open, m.dp + 1), price,
      hi: row && fin(row.oh) ? at(Math.max(row.oh, row.oc ?? 0, 0)) : null, lo: row && fin(row.ol) ? at(-Math.max(row.ol, -(row.oc ?? 0), 0)) : null,
      reachUp: fin(D?.oh50) ? at(D.oh50) : null, reachDn: fin(D?.ol50) ? at(-D.ol50) : null,
      reachUp75: fin(D?.oh75) ? at(D.oh75) : null, reachDn75: fin(D?.ol75) ? at(-D.ol75) : null, usualRange: fin(q?.hl50) ? r(q.hl50, 2) : fin(v?.hl_p50) ? r(v.hl_p50, 2) : null,   // the forecast median day range (core vol-forecast hl_p50), the one range figure (2026-12-22)
      pdh: fin(s.prior?.pdh) ? s.prior.pdh : null, pdl: fin(s.prior?.pdl) ? s.prior.pdl : null, pdc: fin(s.prior?.pdc) ? s.prior.pdc : null,
      flip: o && !o.dataWarning && fin(switchOf(o)) ? r(switchOf(o), m.dp + 1) : null, callWall: o && !o.dataWarning && fin(o.callWall) ? r(o.callWall, m.dp + 1) : null,
      putWall: o && !o.dataWarning && fin(o.putWall) ? r(o.putWall, m.dp + 1) : null, oiAsOf: o?.oiAsOf ?? null, expiry: null,
    };
    const ex = (expiries?.list ?? []).filter(x => x.pair === m.key).sort((a, b) => b.n - a.n)[0]; if (ex) L.expiry = { k: ex.k, n: ex.n, cap: !!ex.cap };
    L.levels = [
      ['reachUp', 'Typical high', 'tested'], ['reachDn', 'Typical low', 'tested'], ['reachUp75', 'Big-day high (1 in 4)', 'tested'], ['reachDn75', 'Big-day low (1 in 4)', 'tested'],
      ['pdh', "Yesterday's high", 'ref'], ['pdl', "Yesterday's low", 'ref'], ['pdc', "Yesterday's close", 'ref'], ['open', "Today's open", 'ref'],
      ['flip', 'Gamma flip', 'options'], ['callWall', 'Call wall', 'options'], ['putWall', 'Put wall', 'options'],
    ].filter(([k]) => fin(L[k])).map(([id, label, kind]) => ({ id, label, price: L[id], kind }));
    if (L.expiry) L.levels.push({ id: 'expiry', label: 'Biggest expiry', price: L.expiry.k, kind: 'options' });
    // where the price sits: inside or outside the typical day, and against the gamma flip (the side dealers' hedging tends to amplify, a description)
    if (fin(price)) {
      L.where = fin(L.reachUp) && price > L.reachUp ? 'above its typical high' : fin(L.reachDn) && price < L.reachDn ? 'below its typical low' : 'inside its typical day';
      L.flipSide = fin(L.flip) ? (price >= L.flip ? 'above' : 'below') : null;
    }
    out.push(L);
  }
  return out.length ? { date: out[0].date, markets: out, oiAsOf: out.find(x => x.oiAsOf)?.oiAsOf ?? null } : null;
}

/** The COT keys in reading order with plain names (currencies are long-the-currency against the dollar; USD is the dollar index future). */
const COT_NAMES = { USD: 'US dollar', EUR: 'Euro', GBP: 'Sterling', JPY: 'Yen', CHF: 'Swiss franc', CAD: 'Canadian dollar', AUD: 'Australian dollar', NZD: 'New Zealand dollar', MXN: 'Mexican peso',
  GOLD: 'Gold', NQ: 'Nasdaq 100', ES: 'S&P 500', YM: 'Dow', RTY: 'Russell 2000' };

/** THE POSITIONING PAGE from core cot: [{ key, name, pct (0-100 of 156 weeks), net (share of open interest, %), week (pp change), side, extreme }], most extreme first. */
export function positioningBlock(cot) {
  const d = dataOf(cot); if (!d?.markets) return null;
  const rows = Object.values(d.markets).filter(m => m && fin(m.pct) && COT_NAMES[m.key]).map(m => ({
    key: m.key, name: COT_NAMES[m.key], pct: Math.round(m.pct), net: r(m.netPctOI, 1), week: r(m.week?.pp, 1), trader: m.trader ?? null,
    side: m.netPctOI > 0 ? 'long' : m.netPctOI < 0 ? 'short' : 'flat', extreme: m.pct >= 90 ? 'crowded long' : m.pct <= 10 ? 'crowded short' : null,
  })).sort((a, b) => Math.abs(b.pct - 50) - Math.abs(a.pct - 50));
  return rows.length ? { reportDate: d.reportDate ?? null, release: d.release ?? null, weeks: d.percentile?.reports ?? 156, rows } : null;
}

/** Our market key for an options-store key (the Range Book's keys). */
const OI_TO_KEY = { 'EUR/USD': 'EURUSD', 'GBP/USD': 'GBPUSD', 'USD/JPY': 'USDJPY', 'AUD/USD': 'AUDUSD', 'USD/CAD': 'USDCAD', 'USD/CHF': 'USDCHF', 'XAU/USD': 'GOLD',
  NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000', BCO_USD: 'BRENT', WTICO_USD: 'WTI', 'XAG/USD': 'SILVER', 'XCU/USD': 'COPPER',
  NATGAS_USD: 'NATGAS', CORN_USD: 'CORN', SOYBN_USD: 'SOYBEAN', WHEAT_USD: 'WHEAT', 'XPD/USD': 'PALLADIUM', 'XPT/USD': 'PLATINUM' };

/** Realised volatility (annual %) from daily high-low ranges in % (Parkinson): sqrt(mean(ln(1 + range)^2) / (4 ln 2)) x sqrt(252). At least 10 days. */
export function parkinson(ranges) {
  const xs = (ranges ?? []).filter(v => fin(v) && v > 0); if (xs.length < 10) return null;
  const m = xs.reduce((a, v) => a + Math.log(1 + v / 100) ** 2, 0) / xs.length;
  return Math.sqrt(m / (4 * Math.log(2))) * Math.sqrt(252) * 100;
}

/**
 * CHEAP OR DEAR from core oi and the Range Book: [{ key, name, iv, rv, ratio, rr, term, dte, label }]; ratio = implied / realised. label: 'dear' (ratio >= 1.25),
 * 'cheap' (<= 0.8), else 'fair'. label = names, ranges = the edition's rangesBlock.
 */
/** ivrv = the desk's own reading (helixConsistency ivrvFacts): the row takes it where it exists, so the table and the story say one number. own: true = no desk reading, the nearest-expiry sum. */
export function optionsBlock(oi, ranges, label = k => k, ivrv = null) {
  const O = dataOf(oi)?.markets ?? {}, R = Object.fromEntries((ranges?.rows ?? []).map(x => [x.key, x]));
  const rows = [];
  for (const [ok, o] of Object.entries(O)) {
    const key = OI_TO_KEY[ok], desk = ivrv?.rows?.[key] ?? null; if (!key || !o || (!desk && (o.dataWarning || !fin(o.atmIV) || o.atmIV <= 0))) continue;
    const iv = desk?.iv ?? o.atmIV, rv = desk?.rv ?? parkinson(R[key]?.spark); if (!fin(rv) || rv <= 0) continue;
    const ratio = desk?.ratio ?? iv / rv;
    rows.push({ key, name: label(key), iv: r(iv, 1), rv: r(rv, 1), ratio: r(ratio, 2), ...(ivrv && !desk ? { own: true } : {}), rr: fin(o.riskReversal) ? r(o.riskReversal, 2) : null, term: o.termShape ?? null, dte: fin(o.dte) ? o.dte : null,
      label: desk?.rich || ratio >= 1.25 ? 'dear' : ratio <= 0.8 ? 'cheap' : 'fair' });
  }
  rows.sort((a, b) => b.ratio - a.ratio);
  return rows.length ? { asOf: Object.values(O).find(o => o?.oiAsOf)?.oiAsOf ?? null, rows } : null;
}

/** The Chart of the Day's candidates: core macro-series keys, their plain names and units. */
export const CHART_SERIES = {
  hy: { name: 'US high-yield credit spread', unit: '%', what: 'the extra yield riskier US companies pay over the government' },
  ig: { name: 'US investment-grade credit spread', unit: '%', what: 'the extra yield safer US companies pay over the government' },
  us2y: { name: 'US 2-year Treasury yield', unit: '%', what: 'follows what traders expect from the Fed' },
  us10y: { name: 'US 10-year Treasury yield', unit: '%', what: 'the benchmark long-term borrowing cost' },
  tips: { name: 'US 10-year real yield', unit: '%', what: 'the 10-year yield after expected inflation' },
  bei: { name: 'US 10-year breakeven inflation', unit: '%', what: 'the inflation rate the bond market is pricing' },
  tp10: { name: 'US 10-year term premium', unit: '%', what: 'the extra pay for lending for ten years rather than rolling short loans' },
  vix: { name: 'VIX', unit: '', what: "the stock market's priced swings over the next month" },
  dxy: { name: 'Broad dollar index', unit: '', what: 'the dollar against the currencies of US trading partners' },
  sofr: { name: 'SOFR', unit: '%', what: 'the overnight rate banks pay to borrow against Treasuries' },
};

/**
 * THE CORE'S ANSWER ON EACH CHART (2026-12-23). The line drawn is the core macro series' own 90 readings; what is SAID about it (the level, the change, the percentile and the
 * window it is measured in) is the core's where the core holds that quantity, so the page cannot say "higher than 88% of the last 90 readings" of a spread the site calls the
 * 93rd percentile of the past year. facts = helixConsistency coreFacts. Returns { line (the sentence to print), last, lastDate, pct, window } or null (no core answer: the page
 * then states the window, "the last 90 readings").
 */
export function coreOnChart(key, facts) {
  const c = facts?.credit, U = facts?.rates?.ccys?.USD, u = facts?.rates?.us, day = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : ''; };
  const y = (name, v, date, c20) => ({ line: `${name} is ${v} percent on ${day(date)}${fin(c20) ? `, ${c20 >= 0 ? 'up' : 'down'} ${Math.abs(r(c20, 1))} basis points over 20 sessions` : ''}.`, last: v, lastDate: date, pct: null, window: null });
  if (key === 'hy' && c?.line) return { line: c.line, last: r(c.oas / 100, 3), lastDate: c.asOf, pct: c.pct, window: c.pctWindow };
  if (key === 'us2y' && U?.y2 != null) return y('The US 2-year yield', U.y2, U.y2Date, U.y2C20);
  if (key === 'us10y' && fin(u?.y10)) return y('The US 10-year yield', u.y10, u.y10Date, u.y10C20);
  return null;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** chartsBlock(j): { series: { key: { key, name, unit, what, points: [[date, value]], last, min, max, rank (0-100 within the window), chg20 } }, pick } from /api/core/macro-series/points. */
export function chartsBlock(j, facts = null) {
  const S = j?.series ?? {}, out = {};
  for (const [key, meta] of Object.entries(CHART_SERIES)) {
    const s = S[key]; const pts = (s?.points ?? []).filter(p => Array.isArray(p) && fin(p[1])).slice(-90); if (pts.length < 20) continue;
    const vals = pts.map(p => p[1]), last = vals.at(-1), min = Math.min(...vals), max = Math.max(...vals);
    out[key] = { key, ...meta, points: pts.map(p => [p[0], r(p[1], 3)]), last: r(last, 3), lastDate: pts.at(-1)[0], min: r(min, 3), max: r(max, 3),
      rank: Math.round(100 * vals.slice(0, -1).filter(v => v < last).length / Math.max(1, vals.length - 1)), chg20: vals.length > 20 ? r(last - vals.at(-21), 3) : null, window: `the last ${vals.length} readings` };
    const co = coreOnChart(key, facts); if (co) out[key].core = co;
  }
  const keys = Object.keys(out); if (!keys.length) return null;
  // the pure-code default: the series furthest toward the edge of its own window (the Editor may pick another)
  const pick = keys.slice().sort((a, b) => Math.abs(out[b].rank - 50) - Math.abs(out[a].rank - 50))[0];
  return { series: out, pick };
}

/**
 * A stored edition's charts carried on to the closes that were already out when its Editor wrote (24 December 2026: the caption said the VIX closed at 15.7 on the 23rd and the
 * line beside it stopped at 17.35 on the 22nd). Only closes dated before the edition's own day, and only where the held series still agrees on the line's last reading.
 * Returns the new charts block, or the one given when there is nothing to add.
 */
export function freshCharts(charts, j, date) {
  const series = { ...(charts?.series ?? {}) }; let added = false;
  for (const [key, c] of Object.entries(series)) {
    const pts = (j?.series?.[key]?.points ?? []).filter(p => Array.isArray(p) && fin(p[1])), same = pts.find(p => p[0] === c.lastDate);
    const add = same && r(same[1], 3) === c.last ? pts.filter(p => p[0] > c.lastDate && p[0] < date) : []; if (!add.length) continue;
    const next = chartsBlock({ series: { [key]: { points: [...c.points, ...add] } } })?.series?.[key]; if (!next) continue;
    series[key] = { ...next, ...(c.core ? { core: c.core } : {}) }; added = true;
  }
  return added ? { ...charts, series } : charts;
}

/**
 * The last issue's watch levels graded against this issue: prevThree = the previous edit's three ([{ level: { market, price, side } }]), levels = this edition's
 * levelsBlock. Each: { market, name, price, side, now, met (true = the condition holds now), title }.
 */
export function gradeWatch(prevThree, levels) {
  const M = Object.fromEntries((levels?.markets ?? []).map(m => [m.key, m]));
  return (prevThree ?? []).map(t => t?.level).filter(l => l && M[l.market] && fin(l.price) && (l.side === 'above' || l.side === 'below')).map(l => {
    const m = M[l.market], now = m.price; if (!fin(now)) return null;
    return { market: l.market, name: m.name, price: l.price, side: l.side, now, dp: m.dp, met: l.side === 'above' ? now > l.price : now < l.price };
  }).filter(Boolean);
}
