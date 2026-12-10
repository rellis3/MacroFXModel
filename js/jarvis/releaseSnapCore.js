// js/jarvis/releaseSnapCore.js: THE RELEASE SNAPSHOT, a fresh cut of the market taken when a release special or flash is made (owner, 4 Dec 2026: "the special is the same
// information from this morning ... three minutes after this was announced gold lurched X percent"). Pure functions; server.js GET /api/helix/release-snapshot feeds them
// OANDA 5-minute bars and the surprise store's prints, and the video special (jarvisViewSession.js 'relsnap' scenes) and the podcast flash (helixPodcastCore.js) speak the lines.
// Description only: what printed and how far each market moved after it, sized against that market's usual half hour at the same time of day. Never a direction call.

const fin = x => typeof x === 'number' && Number.isFinite(x);

/** The markets a release is measured on: gold and the Nasdaq always, then the release currency against the dollar (the dollar's own release: euro and yen). key = desk key. */
const PAIR = { USD: ['EURUSD', 'USDJPY'], EUR: ['EURUSD'], GBP: ['GBPUSD'], JPY: ['USDJPY'], CAD: ['USDCAD'], AUD: ['AUDUSD'], NZD: ['NZDUSD'], CHF: ['USDCHF'] };
export function snapMarkets(ccy) { return ['GOLD', 'NQ', ...(PAIR[ccy] ?? ['EURUSD'])]; }
export const SNAP_NAME = { GOLD: 'gold', NQ: 'the Nasdaq', EURUSD: 'euro dollar', USDJPY: 'dollar yen', GBPUSD: 'sterling dollar', USDCAD: 'dollar Canada', AUDUSD: 'Aussie dollar', NZDUSD: 'Kiwi dollar', USDCHF: 'dollar Swiss franc' };
/** The surprise store's country prefixes for a currency ("US|non-farm employment change"). */
export const CCY_COUNTRY = { USD: ['US'], CAD: ['CA'], AUD: ['AU'], NZD: ['NZ'], JPY: ['JP'], CHF: ['CH'], GBP: ['UK', 'GB'], EUR: ['EU', 'EZ', 'DE', 'FR', 'IT'] };

/** "2026-12-04|USD|13:30" (helixBroadcastCore.releaseKey: London date, ccy, UTC time) -> { ms, ccy }, or null. */
export function parseReleaseKey(key) {
  const m = /^(\d{4}-\d{2}-\d{2})\|([A-Z]{3})\|(\d{2}):(\d{2})$/.exec(String(key ?? '')); if (!m) return null;
  const ms = Date.parse(`${m[1]}T${m[3]}:${m[4]}:00Z`); return fin(ms) ? { ms, ccy: m[2] } : null;
}

const median = a => { const s = a.filter(fin).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

/**
 * One market's reaction. bars = 5-minute bars [{ t (seconds, bar start), o, h, l, c }] ascending; ms = the release minute; nowMs = when the snapshot is taken.
 * Moves are percent from the last close before the release. usual30 = the median size of the same 30 minutes (same UTC clock time) over the prior `days` weekdays.
 */
export function reactionOf(bars, ms, nowMs, { days = 20 } = {}) {
  const B = (bars ?? []).filter(b => b && fin(+b.t) && fin(+b.c)).map(b => ({ t: +b.t * 1000, h: +b.h, l: +b.l, c: +b.c })).sort((a, b) => a.t - b.t);
  const end = b => b.t + 300e3, pre = B.filter(b => end(b) <= ms).pop(); if (!pre || pre.c <= 0) return null;
  if (ms - end(pre) > 30 * 60e3) return null;                                // no bar in the half hour before the print (market shut): nothing to measure from
  const pct = v => (fin(v) ? (v / pre.c - 1) * 100 : null), upto = (m) => B.filter(b => b.t >= ms && end(b) <= Math.min(ms + m * 60e3, nowMs)).pop();
  const after = B.filter(b => b.t >= ms && b.t < nowMs); if (!after.length) return null;
  const at = m => (nowMs >= ms + m * 60e3 ? pct(upto(m)?.c) : null);
  let peak = null;
  for (const b of after) for (const v of [b.h, b.l]) { const p = pct(v); if (fin(p) && (!peak || Math.abs(p) > Math.abs(peak.pct))) peak = { pct: p, min: Math.min(Math.round((b.t - ms) / 60e3) + 5, Math.round((nowMs - ms) / 60e3)) }; }
  // the usual: the same half hour on the previous weekdays (the bar that ends at the release minute to the bar that ends 30 minutes later)
  const sizes = [];
  for (let d = 1; d <= days * 1.6 && sizes.length < days; d++) {
    const t0 = ms - d * 864e5, wd = new Date(t0).getUTCDay(); if (wd === 0 || wd === 6) continue;
    const a = B.filter(b => end(b) <= t0).pop(), z = B.filter(b => end(b) <= t0 + 30 * 60e3).pop();
    if (a && z && z.t > a.t && t0 - end(a) <= 10 * 60e3 && a.c > 0) sizes.push(Math.abs(z.c / a.c - 1) * 100);
  }
  return { pre: pre.c, m5: at(5), m15: at(15), m30: at(30), now: pct(after[after.length - 1].c), nowMin: Math.round((nowMs - ms) / 60e3),
    hi: pct(Math.max(...after.map(b => b.h))), lo: pct(Math.min(...after.map(b => b.l))), peak, usual30: sizes.length >= 5 ? median(sizes) : null, usualN: sizes.length };
}

/** The prints at the release minute for its currency, from seriesHistory ({ 'US|non-farm employment change': [{ ms, actual, estimate }] }); the named release first. */
export function printsAt(series, ms, ccy, name = '') {
  const pre = new Set(CCY_COUNTRY[ccy] ?? []), want = String(name).toLowerCase(), out = [];
  for (const [k, rows] of Object.entries(series ?? {})) {
    const [c, ev] = k.split('|'); if (!pre.has(c) || !ev) continue;
    const x = (rows ?? []).find(r => r && fin(+r.ms) && Math.abs(+r.ms - ms) <= 2 * 60e3 && r.actual != null && r.actual !== ''); if (!x) continue;
    out.push({ event: ev, actual: String(x.actual), estimate: x.estimate == null || x.estimate === '' ? null : String(x.estimate), main: !!want && (want === ev || want.startsWith(`${ev},`) || want.startsWith(`${ev} and`)) });
  }
  return out.sort((a, b) => (b.main - a.main) || a.event.localeCompare(b.event));
}

/**
 * The live reaction tracker's prints (server.js /api/release-reactions log: { country, event, ms, surprise: { actual, estimate } }) folded into seriesHistory where the
 * surprise store has nothing at that minute yet. The store fills a few hours late; the tracker reads the print within minutes (9 Dec 2026: the FOMC special was made
 * at 19:41 with no Fed figure, while the tracker had 4.25% since 19:00). A store row at the same minute always wins.
 */
export function withLivePrints(series, live) {
  const out = { ...(series ?? {}) };
  for (const r of live ?? []) {
    const ms = +r?.ms, a = r?.surprise?.actual; if (!fin(ms) || a == null || a === '' || !r.country || !r.event) continue;
    const k = `${String(r.country).toUpperCase()}|${String(r.event).toLowerCase().trim()}`, rows = out[k] ?? [];
    if (rows.some(x => x && fin(+x.ms) && Math.abs(+x.ms - ms) <= 2 * 60e3 && x.actual != null && x.actual !== '')) continue;
    const e = r.surprise.estimate; out[k] = [...rows, { ms, actual: String(a), estimate: e == null || e === '' ? null : String(e) }];
  }
  return out;
}

// ── the spoken lines ──
const num1 = a => (a >= 10 ? String(Math.round(a)) : a >= 1 ? a.toFixed(1) : String(+a.toFixed(2)));
export const pctSay = v => `${num1(Math.abs(v))} percent`;
/** "-6K" -> "minus 6 thousand", "4.0%" -> "4.0 percent", "7.74M" -> "7.74 million". */
export function valSay(s) {
  const m = /^\s*([-+−]?)\s*([\d.,]+)\s*([KMB%]?)\s*$/i.exec(String(s ?? '')); if (!m) return String(s ?? '').trim() || null;
  const unit = { K: ' thousand', M: ' million', B: ' billion', '%': ' percent' }[m[3].toUpperCase()] ?? '';
  return `${m[1] === '-' || m[1] === '−' ? 'minus ' : ''}${m[2].replace(/,/g, '')}${unit}`;
}
const EVENT_SAY = { 'non-farm employment change': 'payrolls', 'employment change': 'employment', 'unemployment rate': 'the unemployment rate', 'average hourly earnings m/m': 'average hourly earnings' };
const evSay = e => EVENT_SAY[e] ?? e.replace(/\bm\/m\b/, 'on the month').replace(/\by\/y\b/, 'on the year').replace(/\bq\/q\b/, 'on the quarter').replace(/\b(cpi|gdp|pmi|pce|ppi|ism|hicp|zew|ifo)\b/gi, w => w.toUpperCase());   // CPI, not Cpi
/** "Payrolls came in at minus 6 thousand against 92 thousand expected. Alongside it, the unemployment rate 4.0 percent against 4.1 percent expected." */
export function printLine(prints, ccy = null) {
  // a rate decision is said the way a person would (2026-12-10, "Snb policy rate came in at 0.00 percent against 0.00 percent expected" was not):
  // "The Swiss National Bank set its policy rate at 0 percent, exactly as forecast."
  const dec = (prints ?? []).find(p => DECISION_RE.test(p?.event ?? '') && p.actual != null && BANK_SAY[ccy]);
  if (dec) {
    const v = x => valSay(String(x).replace(/(\.\d*?)0+%/, '$1%').replace(/\.%/, '%')), same = dec.estimate != null && parseFloat(dec.actual) === parseFloat(dec.estimate);
    const b = BANK_SAY[ccy], line = `${b.charAt(0).toUpperCase()}${b.slice(1)} set its policy rate at ${v(dec.actual)}${dec.estimate == null ? '' : same ? ', exactly as forecast' : `, against ${v(dec.estimate)} forecast`}.`;
    const rest = printLine((prints ?? []).filter(p => p !== dec && !DECISION_RE.test(p?.event ?? '')));
    return rest ? `${line} ${rest}` : line;
  }
  const P = (prints ?? []).filter(p => p.estimate != null).slice(0, 3); if (!P.length) return null;
  const one = (p, verb) => `${evSay(p.event)} ${verb} ${valSay(p.actual)} against ${valSay(p.estimate)} expected`;
  const [a, ...rest] = P, first = one(a, 'came in at');
  return `${first.charAt(0).toUpperCase()}${first.slice(1)}.${rest.length ? ` Alongside it, ${rest.map(p => one(p, 'at')).join(', and ')}.` : ''}`;
}
const verb = (v, big) => (v > 0 ? (big ? 'jumped' : 'rose') : (big ? 'dropped' : 'fell'));
/** How big a move is against the usual half hour: "about four times its usual half hour at this time of day" (null without a usual). */
export function sizeSay(v, usual) {
  if (!fin(v) || !fin(usual) || usual <= 0) return null; const r = Math.abs(v) / usual;
  if (r < 0.7) return 'less than its usual half hour at this time of day';
  if (r < 1.4) return 'about its usual half hour at this time of day';
  if (r < 1.8) return 'about one and a half times its usual half hour at this time of day';
  return `about ${r < 2.5 ? 'twice' : `${Math.round(r)} times`} its usual half hour at this time of day`;
}
const strong = (base, up) => (up ? `the ${base} stronger against the dollar` : `the ${base} weaker against the dollar`);
const PAIR_MEANS = { USDCAD: v => strong('Canadian dollar', v < 0), USDJPY: v => strong('yen', v < 0), USDCHF: v => strong('Swiss franc', v < 0),
  EURUSD: v => strong('euro', v > 0), GBPUSD: v => strong('pound', v > 0), AUDUSD: v => strong('Aussie dollar', v > 0), NZDUSD: v => strong('Kiwi dollar', v > 0) };
/** One market told: the first five minutes, the half hour (or so far), the furthest point and where it stands now. */
export function marketLine(key, r) {
  if (!r) return null; const nm = SNAP_NAME[key] ?? key, s = [];
  const first = fin(r.m5) ? r.m5 : null, half = fin(r.m30) ? r.m30 : r.now, halfWhen = fin(r.m30) ? 'after half an hour' : `${r.nowMin} minutes in`;
  const big = fin(r.usual30) && r.usual30 > 0 && fin(first) && Math.abs(first) >= 2 * r.usual30;
  // a dollar pair is said with what it means for the currency (owner, 4 Dec 2026: the flash read 'dollar Canada dropped' as the Canadian dollar falling)
  const means = fin(first) && PAIR_MEANS[key] ? ` (${PAIR_MEANS[key](first)})` : '';
  if (fin(first) && Math.abs(first) >= 0.05) s.push(`In the first five minutes ${nm} ${verb(first, big)} ${pctSay(first)}${means}${sizeSay(first, r.usual30) ? `, ${sizeSay(first, r.usual30)}` : ''}.`);
  else s.push(`${nm.charAt(0).toUpperCase()}${nm.slice(1)} barely moved in the first five minutes.`);
  if (fin(half)) s.push(Math.sign(half) !== Math.sign(first ?? half) && Math.abs(half) >= 0.05 ? `It had turned ${half > 0 ? 'up' : 'down'} ${pctSay(half)} ${halfWhen}.` : `It was ${half >= 0 ? 'up' : 'down'} ${pctSay(half)} ${halfWhen}.`);
  if (r.peak && fin(r.peak.pct) && Math.abs(r.peak.pct) >= Math.abs(half ?? 0) * 1.25 && Math.abs(r.peak.pct) >= 0.1) s.push(`At its furthest it was ${r.peak.pct > 0 ? 'up' : 'down'} ${pctSay(r.peak.pct)}, ${r.peak.min} minutes after the print.`);
  if (fin(r.now) && fin(r.m30) && r.nowMin >= 40) s.push(`Now, ${r.nowMin} minutes on, it is ${r.now >= 0 ? 'up' : 'down'} ${pctSay(r.now)}.`);
  return s.join(' ');
}
/** The markets in order of how unusual their move was (first five minutes, else so far, against the usual half hour). */
export function rankMarkets(markets) {
  const score = r => { const v = fin(r?.m5) ? r.m5 : r?.now; return fin(v) ? Math.abs(v) / (fin(r.usual30) && r.usual30 > 0 ? r.usual30 : 0.2) : -1; };
  return Object.entries(markets ?? {}).filter(([, r]) => r).sort((a, b) => score(b[1]) - score(a[1])).map(([key, r]) => ({ key, r }));
}
export const SAME_MINUTE_BIG = /non-farm|employment change|cpi|consumer price|federal funds|rate decision|bank rate|cash rate|overnight rate|policy rate|refinancing|deposit facility|gdp|retail sales/i;
const CCY_PLACE = { USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Switzerland' };
/** The other currencies with a big release at the same minute (Canada's jobs with US payrolls, 4 Dec 2026): one programme covers them all. */
export function coReleases(series, ms, ccy) { return Object.keys(CCY_COUNTRY).filter(c => c !== ccy && printsAt(series, ms, c).some(p => SAME_MINUTE_BIG.test(p.event))); }
/** The markets a snapshot measures: gold, the Nasdaq and every printing currency's dollar pair, once each. */
export function snapPlan({ ms, ccy, series = {} }) { const co = coReleases(series, ms, ccy); return { ccys: [ccy, ...co], markets: [...new Set([...snapMarkets(ccy), ...co.flatMap(c => PAIR[c] ?? [])])] }; }
const lower1 = t => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const DECISION_RE = /\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|main refinancing rate|interest rate decision|rate decision)\b/i;
const BANK_SAY = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', CHF: 'the Swiss National Bank', CAD: 'the Bank of Canada', AUD: 'the Reserve Bank of Australia', NZD: 'the Reserve Bank of New Zealand' };
/**
 * What was priced against what came, for a rate decision (owner 2026-12-10: "if we know the hike is priced in, why do we not say so").
 * priced: { stepBp, probMove } for this meeting, read the morning of the decision (the desk pack's cb-expectations, the core pricing store).
 * Description only: it never says which way a market should go. null without a decision print or without pricing.
 */
export function pricedLine(prints, ccy, priced) {
  const d = (prints ?? []).find(p => DECISION_RE.test(p?.event ?? '')); if (!d || !priced || !Number.isFinite(priced.stepBp)) return null;
  const bank = BANK_SAY[ccy] ?? 'the central bank', step = priced.stepBp, pc = Number.isFinite(priced.probMove) ? Math.round(priced.probMove * 100) : null;
  const what = Math.abs(step) < 5 ? 'no change' : `a quarter-point ${step > 0 ? 'hike' : 'cut'}`;
  const odds = Math.abs(step) < 5 ? 'was close to certain' : pc != null && pc >= 85 ? `was ${pc} percent priced` : pc != null ? `was only ${pc} percent priced` : 'was priced';
  const inLine = d.estimate != null && String(d.actual).trim() === String(d.estimate).trim();
  if (inLine && (Math.abs(step) < 5 || (pc ?? 0) >= 85)) return `Going in, ${what} ${odds}, and that is what ${bank} delivered. So the rate itself was not the news: whatever moved markets came from what ${bank} said alongside it.`;
  if (inLine) return `Going in, ${what} ${odds}, so even a decision in line with the forecasts settled a real doubt.`;
  return `Going in, markets priced ${what} (${odds.replace(/^was /, '')}), and ${bank} delivered something else: that gap is the surprise.`;
}
/**
 * The whole snapshot: { at, ms, ccy, ccys, name, prints, markets: { KEY: reaction }, order: [keys], printLine, pricedLine, oddsLine, shared, lines: { KEY: text } }.
 * oddsLine: the prediction-market line for this minute (js/eventOdds.js pickOddsLine, picked by the route), carried through as is.
 * With a big release from another currency at the same minute, printLine says both ("... In Canada, employment came in at ...") and shared says the moves carry both.
 */
export function buildSnapshot({ ms, ccy, name = '', nowMs, bars = {}, series = {}, priced = null, oddsLine = null }) {
  const plan = snapPlan({ ms, ccy, series }), markets = {};
  for (const k of plan.markets) markets[k] = reactionOf(bars[k], ms, nowMs);
  const prints = printsAt(series, ms, ccy, name), order = rankMarkets(markets).map(x => x.key), co = plan.ccys.slice(1);
  const coLines = co.map(c => { const l = printLine(printsAt(series, ms, c).sort((a, b) => SAME_MINUTE_BIG.test(b.event) - SAME_MINUTE_BIG.test(a.event)), c); return l ? `In ${CCY_PLACE[c] ?? c}, ${lower1(l)}` : null; }).filter(Boolean);
  const main = printLine(prints, ccy), line = [co.length && main ? `In ${CCY_PLACE[ccy] ?? ccy}, ${lower1(main)}` : main, ...coLines].filter(Boolean).join(' ') || null;
  const shared = co.length ? 'They came out at the same minute, so the moves after carry all of them together.' : null;
  return { at: new Date(nowMs).toISOString(), ms, ccy, ccys: plan.ccys, name, prints, markets, order, printLine: line, pricedLine: pricedLine(prints, ccy, priced), oddsLine: oddsLine || null, shared, lines: Object.fromEntries(order.map(k => [k, marketLine(k, markets[k])])) };
}
