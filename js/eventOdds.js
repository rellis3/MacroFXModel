// js/eventOdds.js: what the prediction markets priced for a release (Kalshi, a CFTC-regulated exchange; public market data, no key).
// Pure: the route half is js/eventOddsRoutes.js. Owner 2026-12-10: "add weight to the analysis of moves expected on the day".
//
// A release's markets come in three shapes:
//   'greater'           a ladder of "above k" contracts: each price is P(print > k)
//   'greater_or_equal'  "at least k": P(print >= k) (jobless claims)
//   'custom'            mutually exclusive buckets (rate decisions: hold, hike 25, cut 25, ...)
// The price used is the mid of bid and ask. A ladder is forced monotone (a lower strike can't be less likely), then read as a
// survival curve S(x) = P(print > x), linear between strikes. From it: the middle (S = 0.5), the 80% range (S = 0.9 to 0.1) and,
// once the print is out, how likely a print at least this far out was, by the market's own odds (the smaller tail).
// CONTEXT, not a lean: nothing here says which way a market moves. Untested whether "surprise against the odds" explains the
// size of the move better than surprise against consensus (pre-register before claiming it).

/** Calendar event -> Kalshi series. tick = the print's last decimal step (CPI 0.1) or 0 for a continuous print; scale turns
 *  the calendar's units into the contract's (payrolls: the calendar says 64K, the contract counts jobs). */
export const ODDS_SERIES = [
  { series: 'KXCPI', say: 'monthly US CPI', country: 'US', event: /^CPI m\/m$/i, tick: 0.1, unit: '%' },
  { series: 'KXCPICORE', say: 'monthly core CPI', country: 'US', event: /^Core CPI m\/m$/i, tick: 0.1, unit: '%' },
  { series: 'KXCPIYOY', say: 'annual US CPI', country: 'US', event: /^CPI y\/y$/i, tick: 0.1, unit: '%' },
  { series: 'KXCPICOREYOY', say: 'annual core CPI', country: 'US', event: /^Core CPI y\/y$/i, tick: 0.1, unit: '%' },
  { series: 'KXPCECORE', say: 'core PCE inflation', country: 'US', event: /^Core PCE Price Index m\/m$/i, tick: 0.1, unit: '%' },
  { series: 'KXPAYROLLS', say: 'US payrolls', country: 'US', event: /^Non-Farm Employment Change$/i, tick: 0, unit: 'K', scale: 1000 },
  { series: 'KXU3', say: 'the US unemployment rate', country: 'US', event: /^Unemployment Rate$/i, tick: 0.1, unit: '%' },
  { series: 'KXJOBLESSCLAIMS', say: 'US jobless claims', country: 'US', event: /^Unemployment Claims$/i, tick: 0, unit: 'K', scale: 1000 },
  { series: 'KXGDP', say: 'US GDP', country: 'US', event: /^Advance GDP q\/q$/i, tick: 0.1, unit: '%' },
  { series: 'KXUSISMSERV', say: 'the ISM services index', country: 'US', event: /^ISM Services PMI$/i, tick: 0.1, unit: '' },
  { series: 'KXCANCPIYOY', say: 'Canadian CPI', country: 'CA', event: /^CPI y\/y$/i, tick: 0.1, unit: '%' },
  { series: 'KXFEDDECISION', say: 'the Fed', country: 'US', event: /^Federal Funds Rate$/i, decision: true },
  { series: 'KXCBDECISIONEU', say: 'the ECB', country: 'EU', event: /^Main Refinancing Rate$/i, decision: true },
  { series: 'KXCBDECISIONCANADA', say: 'the Bank of Canada', country: 'CA', event: /^Overnight Rate$/i, decision: true },
  { series: 'KXCBDSWISS', say: 'the Swiss National Bank', country: 'CH', event: /^SNB Policy Rate$/i, decision: true },
  { series: 'KXCBDECISIONNZ', say: 'the Reserve Bank of New Zealand', country: 'NZ', event: /^Official Cash Rate$/i, decision: true },
];

/** Only a market that trades counts: below these it is shown as "thin" and never spoken. */
export const LIQUID = { minVolume: 1000, maxSpread: 0.08 };

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = v => (v == null || v === '' ? null : Number(v));
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);

/** The series config for a calendar row ({country, event}), or null. */
export function seriesFor(row) {
  if (!row) return null;
  const c = String(row.country || '').toUpperCase();
  return ODDS_SERIES.find(s => s.country === c && s.event.test(String(row.event || '').trim())) || null;
}

/** Mid of a Kalshi market (or candle) in 0..1; null when one side is missing or the book is empty (0 / 1). */
export function midOf(bid, ask) {
  const b = num(bid), a = num(ask);
  if (!fin(b) || !fin(a) || a <= 0 || b >= 1 || a < b) return null;
  return (b + a) / 2;
}

/** Ladder points [{k, p}] (p = price of the contract) -> monotone survival points [{x, s}] with s = P(print > x), ascending x.
 *  greater_or_equal is shifted by the tick so it reads the same way: P(X >= k) = P(X > k - tick). */
export function survival(points, strikeType = 'greater', tick = 0) {
  const pts = (points || []).filter(p => fin(p.k) && fin(p.p)).map(p => ({ x: strikeType === 'greater_or_equal' ? p.k - (tick || 0) : p.k, s: Math.min(1, Math.max(0, p.p)) }))
    .sort((a, b) => a.x - b.x);
  // monotone: S can only fall as x rises (pool adjacent violators)
  const blocks = [];
  for (const p of pts) {
    blocks.push({ xs: [p.x], sum: p.s, n: 1 });
    while (blocks.length > 1 && blocks[blocks.length - 2].sum / blocks[blocks.length - 2].n < blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n) {
      const b = blocks.pop(); const a = blocks[blocks.length - 1];
      a.xs.push(...b.xs); a.sum += b.sum; a.n += b.n;
    }
  }
  return blocks.flatMap(b => b.xs.map(x => ({ x, s: b.sum / b.n })));
}

/** S(x) by linear interpolation; outside the ladder it holds the end value (we can't see past the last strike). */
export function sAt(surv, x) {
  if (!surv?.length || !fin(x)) return null;
  if (x <= surv[0].x) return surv[0].s;
  for (let i = 1; i < surv.length; i++) {
    const a = surv[i - 1], b = surv[i];
    if (x <= b.x) return b.x === a.x ? b.s : a.s + (b.s - a.s) * (x - a.x) / (b.x - a.x);
  }
  return surv[surv.length - 1].s;
}

/** x where S falls to `level` (0.5 = the middle); null when the ladder never crosses it. */
export function quantileX(surv, level) {
  if (!surv?.length) return null;
  for (let i = 1; i < surv.length; i++) {
    const a = surv[i - 1], b = surv[i];
    if (a.s >= level && b.s <= level) return a.s === b.s ? (a.x + b.x) / 2 : a.x + (b.x - a.x) * (a.s - level) / (a.s - b.s);
  }
  return null;
}

/** Bucket odds from a survival ladder: "below the lowest strike", between strikes, "above the top one". Sums to 1. */
export function ladderBuckets(surv, tick = 0) {
  if (!surv?.length) return [];
  const out = [{ lo: null, hi: surv[0].x, p: 1 - surv[0].s }];
  for (let i = 1; i < surv.length; i++) out.push({ lo: surv[i - 1].x, hi: surv[i].x, p: surv[i - 1].s - surv[i].s });
  out.push({ lo: surv[surv.length - 1].x, hi: null, p: surv[surv.length - 1].s });
  // a one-tick bucket (CPI: above 0.1 and not above 0.2) is the single value 0.2
  return out.map(b => ({ ...b, p: r3(Math.max(0, b.p)), value: tick && b.lo != null && b.hi != null && Math.abs(b.hi - b.lo - tick) < tick / 10 ? r3(b.hi) : null }));
}

/** How likely a print at least as far out as `actual` was, by the ladder: the smaller of the two tails, with its side. */
export function tailOdds(surv, actual, tick = 0) {
  if (!surv?.length || !fin(actual)) return null;
  const upper = sAt(surv, actual - (tick || 0));    // P(X >= a)
  const lower = 1 - sAt(surv, actual);              // P(X <= a)
  if (!fin(upper) || !fin(lower)) return null;
  return upper <= lower ? { side: 'high', p: r3(upper) } : { side: 'low', p: r3(lower) };
}

/** Decision buckets: label -> 'hold' | 'hike25' | 'hikeBig' | 'cut25' | 'cutBig'. */
export function decisionKey(label) {
  const t = String(label || '').toLowerCase();
  if (/maintain|hold|unchanged/.test(t)) return 'hold';
  const big = />\s*25|more than 25/.test(t);
  if (/hike|raise|increase/.test(t)) return big ? 'hikeBig' : 'hike25';
  if (/cut|lower|decrease/.test(t)) return big ? 'cutBig' : 'cut25';
  return null;
}
export const DECISION_WORDS = { hold: 'no change', hike25: 'a quarter-point hike', hikeBig: 'a hike bigger than a quarter point', cut25: 'a quarter-point cut', cutBig: 'a cut bigger than a quarter point' };

/**
 * One release's odds from its Kalshi markets.
 * markets: [{ticker, strikeType, strike (floor_strike), label (yes_sub_title), bid, ask, volume, result}] priced at the moment wanted
 * (live, or the minutes before the release). cfg: the ODDS_SERIES row. actual: the print in calendar units (null before it).
 */
export function summarize(markets, cfg, { actual = null, consensus = null } = {}) {
  const ms = (markets || []).map(m => ({ ...m, mid: fin(m.mid) ? m.mid : midOf(m.bid, m.ask) })).filter(m => m.mid != null);
  if (!ms.length || !cfg) return null;
  const volume = Math.round(ms.reduce((a, m) => a + (num(m.volume) || 0), 0));
  const spreads = ms.map(m => (fin(num(m.ask)) && fin(num(m.bid)) ? num(m.ask) - num(m.bid) : null)).filter(fin).sort((a, b) => a - b);
  const spread = spreads.length ? r3(spreads[Math.floor(spreads.length / 2)]) : null;
  const liquid = volume >= LIQUID.minVolume && (spread == null || spread <= LIQUID.maxSpread);
  const base = { series: cfg.series, liquid, volume, spread };
  if (cfg.decision) {
    const tot = ms.reduce((a, m) => a + m.mid, 0) || 1;
    const buckets = ms.map(m => ({ key: decisionKey(m.label), label: m.label, p: r3(m.mid / tot), won: m.result === 'yes' ? true : m.result === 'no' ? false : null }))
      .filter(b => b.key).sort((a, b) => b.p - a.p);
    const won = buckets.find(b => b.won) || null;
    return { ...base, kind: 'decision', buckets, favourite: buckets[0] || null, delivered: won, pDelivered: won ? won.p : null };
  }
  const scale = cfg.scale || 1, tick = cfg.tick || 0;
  const strikeType = ms[0].strikeType || 'greater';
  const surv = survival(ms.map(m => ({ k: num(m.strike) / scale, p: m.mid })), strikeType, tick);
  const middle = quantileX(surv, 0.5), lo = quantileX(surv, 0.9), hi = quantileX(surv, 0.1);
  const out = { ...base, kind: 'ladder', unit: cfg.unit, tick, middle: r3(middle), range80: lo != null && hi != null ? [r3(lo), r3(hi)] : null, buckets: ladderBuckets(surv, tick), surv: surv.map(p => ({ x: r3(p.x), s: r3(p.s) })) };
  if (fin(consensus)) { out.consensus = consensus; out.pAboveConsensus = r3(sAt(surv, consensus)); }
  if (fin(actual)) { out.actual = actual; out.tail = tailOdds(surv, actual, tick); }
  return out;
}

/** Calendar value ("0.2%", "64K", "-12.5K", "4.25%") -> number in calendar units. */
export function calNum(v) {
  if (v == null || v === '') return null;
  if (fin(v)) return v;
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  let n = Number(m[0]);
  if (/M\b/i.test(String(v))) n *= 1000;          // a calendar "1.2M" in a K series
  return n;
}

/** A spoken number: thousands whole; a ticked print at the tick's decimals (+1 for a middle, which falls between prints). */
const fmt = (v, unit, dp = 2) => (!fin(v) ? '' : unit === 'K' ? `${Math.round(v)} thousand` : `${v.toFixed(dp).replace(/^-(?=0\.0+$)/, '').replace(/^-/, 'minus ')}${unit === '%' ? ' percent' : ''}`);
const dpOf = tick => (tick ? Math.max(0, Math.round(-Math.log10(tick))) : 1);
const pct = p => `${Math.round(p * 100)} percent`;
function oneIn(p) {
  if (!fin(p) || p <= 0) return 'almost no chance';
  if (p >= 0.45) return 'about an even chance';
  const n = Math.round(1 / p);
  return n <= 1 ? 'about an even chance' : `about a 1 in ${n} chance`;
}

/** Spoken line before the release (null when the market is thin). Description only. */
export function preLine(sum, name) {
  if (!sum?.liquid) return null;
  if (sum.kind === 'decision') {
    const f = sum.favourite; if (!f) return null;
    return `On the prediction markets, ${DECISION_WORDS[f.key]} from ${name} is ${pct(f.p)} likely.`;
  }
  if (sum.middle == null) return null;
  const d = dpOf(sum.tick);
  const r = sum.range80 ? `, with an 80 percent chance it lands between ${fmt(sum.range80[0], sum.unit, d)} and ${fmt(sum.range80[1], sum.unit, d)}` : '';
  return `The prediction markets put the middle of the range for ${name} at ${fmt(sum.middle, sum.unit, d + 1)}${r}.`;
}

/** Spoken line after the release: how surprising the print was by the market's own odds (null when thin or not yet out). */
export function postLine(sum, name) {
  if (!sum?.liquid) return null;
  if (sum.kind === 'decision') {
    const d = sum.delivered; if (!d) return null;
    return d.p >= 0.8 ? `The prediction markets had ${pct(d.p)} on ${DECISION_WORDS[d.key]}, so the decision itself was no surprise.`
      : `The prediction markets gave ${DECISION_WORDS[d.key]} only ${pct(d.p)}, so the decision itself was the surprise.`;
  }
  const t = sum.tail; if (!t) return null;
  const word = t.side === 'high' ? 'this high or higher' : 'this low or lower';
  if (t.p >= 0.35) return `By the prediction markets' own odds, ${name} at ${fmt(sum.actual, sum.unit, dpOf(sum.tick))} was close to what was expected.`;
  return `By the prediction markets' own odds, a print ${word} for ${name} had ${oneIn(t.p)}.`;
}

const CCY_COUNTRY = { USD: 'US', EUR: 'EU', CAD: 'CA', CHF: 'CH', NZD: 'NZ', GBP: 'GB', JPY: 'JP', AUD: 'AU' };
/** The calendar country of a currency (the odds map keys on country). */
export const countryOf = ccy => CCY_COUNTRY[String(ccy || '').toUpperCase()] || null;

/**
 * One spoken odds line for a release minute, from the odds blocks of its prints ({odds, say} as /api/event-odds gives them).
 * Liquid markets only. A decision first, unless `skipDecision` (the priced-vs-delivered line already says it); else the print
 * that was most surprising by its own odds (smallest tail). null when nothing liquid is out.
 */
export function pickOddsLine(blocks, { skipDecision = false } = {}) {
  const ok = (blocks || []).filter(b => b?.odds?.liquid && b?.say?.post);
  const dec = ok.find(b => b.odds.kind === 'decision');
  if (dec && !skipDecision) return dec.say.post;
  const ladders = ok.filter(b => b.odds.kind === 'ladder' && b.odds.tail).sort((a, b) => a.odds.tail.p - b.odds.tail.p);
  return ladders[0]?.say.post ?? null;
}

/** Compact text for the desk (numbers, not speech): "middle -0.15, 80% range -0.3 to 0.0; a print this low or lower: 73%". */
export function deskOddsText(sum) {
  if (!sum) return null;
  const thin = sum.liquid ? '' : ' (thin market, low weight)';
  if (sum.kind === 'decision') {
    const top = sum.buckets.slice(0, 3).map(b => `${DECISION_WORDS[b.key]} ${Math.round(b.p * 100)}%`).join(', ');
    return `${top}${sum.delivered ? `; delivered: ${DECISION_WORDS[sum.delivered.key]} (${Math.round(sum.delivered.p * 100)}%)` : ''}${thin}`;
  }
  if (sum.middle == null) return null;
  const d = dpOf(sum.tick), u = sum.unit === 'K' ? 'K' : '';
  const fx = (v, n) => v.toFixed(n).replace(/^-(?=0\.?0*$)/, '');
  const r = sum.range80 ? `, 80% range ${fx(sum.range80[0], d)} to ${fx(sum.range80[1], d)}${u}` : '';
  const t = sum.tail ? `; a print this ${sum.tail.side} or ${sum.tail.side === 'high' ? 'higher' : 'lower'}: ${Math.round(sum.tail.p * 100)}%` : '';
  return `middle ${fx(sum.middle, d + 1)}${u}${r}${t}${thin}`;
}

/**
 * The bars a picture draws for one odds summary: [{ label, p, printed, consensus }], left to right. Decisions in policy order (cut big -> hike big); ladders trimmed of
 * edge buckets under 1% (never the printed or consensus one). Used by the Helix odds scene (js/terminal/jarvisViewOdds.js).
 */
export function oddsBars(sum) {
  if (!sum) return [];
  if (sum.kind === 'decision') {
    const order = ['cutBig', 'cut25', 'hold', 'hike25', 'hikeBig'], short = { hold: 'No change', hike25: 'Hike 25bp', hikeBig: 'Hike >25bp', cut25: 'Cut 25bp', cutBig: 'Cut >25bp' };
    return order.map(k => sum.buckets.find(b => b.key === k)).filter(Boolean).map(b => ({ label: short[b.key], p: b.p, printed: b.won === true, consensus: false }));
  }
  const d = dpOf(sum.tick), u = sum.unit === 'K' ? 'K' : sum.unit === '%' ? '%' : '';
  const fx = v => v.toFixed(d).replace(/^-(?=0\.?0*$)/, '');
  const inB = (b, v) => fin(v) && (b.lo == null || v > b.lo + 1e-9) && (b.hi == null || v <= b.hi + 1e-9);
  let bs = sum.buckets.slice();
  const keep = b => inB(b, sum.actual) || inB(b, sum.consensus);
  while (bs.length > 3 && bs[0].p < 0.01 && !keep(bs[0])) bs.shift();
  while (bs.length > 3 && bs[bs.length - 1].p < 0.01 && !keep(bs[bs.length - 1])) bs.pop();
  return bs.map(b => ({ label: b.value != null ? fx(b.value) + u : b.lo == null ? `≤${fx(b.hi)}${u}` : b.hi == null ? `>${fx(b.lo)}${u}` : `${fx(b.lo)}–${fx(b.hi)}${u}`, p: b.p, printed: inB(b, sum.actual), consensus: inB(b, sum.consensus) }));
}

/** The block an odds scene plays after prints: a delivered decision first, else the print the market found most surprising (the smallest tail). keep filters (date, country, minute). */
export function pickReleased(events, keep = () => true) {
  const at = (Array.isArray(events) ? events : []).filter(e => e?.phase === 'released' && e.odds?.liquid && keep(e));
  const dec = at.find(e => e.odds.kind === 'decision' && e.odds.delivered);
  const lad = at.filter(e => e.odds.kind === 'ladder' && e.odds.tail).sort((a, b) => a.odds.tail.p - b.odds.tail.p)[0];
  return dec ?? lad ?? null;
}

/** The morning's priced releases still to come: liquid, with a spoken line; decisions first, then by contracts traded; at most n. */
export function pickAhead(events, keep = () => true, n = 2) {
  return (Array.isArray(events) ? events : []).filter(e => e?.phase === 'upcoming' && e.odds?.liquid && e.say?.pre && keep(e))
    .sort((a, b) => (b.odds.kind === 'decision') - (a.odds.kind === 'decision') || (b.odds.volume ?? 0) - (a.odds.volume ?? 0)).slice(0, n);
}

/** The morning line: each pre line, the second without repeating "the prediction markets". */
export function aheadScript(blocks) {
  const ls = (blocks ?? []).map(b => b?.say?.pre).filter(Boolean);
  if (!ls.length) return null;
  return ls.map((l, i) => (i === 0 ? l : l.replace(/^The prediction markets put/, 'They put').replace(/^On the prediction markets, /, 'And '))).join(' ');
}

/** The odds numbers as the voice says them (middle to one more decimal than the tick, the 80% range to the tick), for the picture, so screen and voice agree. */
export function oddsFigures(sum) {
  if (!sum || sum.kind === 'decision' || sum.middle == null) return null;
  const d = dpOf(sum.tick), u = sum.unit === '%' ? '%' : sum.unit === 'K' ? 'K' : '', f = (v, k) => (sum.unit === 'K' ? `${Math.round(v)}K` : `${v.toFixed(k).replace(/^-(?=0\.?0*$)/, '')}${u}`);
  return { middle: f(sum.middle, d + 1), lo: sum.range80 ? f(sum.range80[0], d) : null, hi: sum.range80 ? f(sum.range80[1], d) : null };
}
