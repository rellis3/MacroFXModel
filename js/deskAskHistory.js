/**
 * Ask the desk's history tools (owner 2026-12-12: "do them all"; the expert's edge is knowing what is normal).
 *
 *   unusual     how unusual today is for one market: today's move against its own history (percentile, size in typical days, the last
 *               time a move this big happened), the day's range, where the price sits in its 20/60/250-day range, the streak.
 *   lastTimes   "the last N times this happened": past days that match a condition (a move this big, a streak this long, a new N-day
 *               high or low), what followed 1/5/20 days later, AGAINST THE SAME MARKET'S ORDINARY DAYS (the benchmark), with a plain
 *               noise flag. History in the sample, not a tested rule: the answer says so.
 *   trackRecord the desk's own calls on one market (or the whole book) for the last few scored days: what the card said, how it scored,
 *               and the evening review's lesson, so Helix can own a call that went wrong.
 *   instrumentsIn the markets a question names, as OANDA names (for the up-front lookups).
 *
 * Data: OANDA daily candles (the same feed as the prices tool; the core holds no daily-bars dataset yet: when one lands, the server reads it
 * instead and these functions stay as they are). Every rolling figure uses only the days BEFORE the day it describes (no lookahead).
 * Pure: no network, no clock. Tested in js/deskAskHistory.test.mjs.
 */

const fin = Number.isFinite;
const r4 = x => (fin(x) ? +x.toFixed(4) : null);
const r2 = x => (fin(x) ? +x.toFixed(2) : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

/** OANDA daily candle time (s, the 17:00 New York open of the session) -> the trading day it belongs to (YYYY-MM-DD). */
export const barDate = t => new Date((Number(t) + 12 * 3600) * 1000).toISOString().slice(0, 10);

/** Bars [{ time, open, high, low, close, complete }] -> rows { date, o, h, l, c, ret (% vs the previous close), range (% of the previous close) }. */
export function dailyRows(bars) {
  const b = (bars ?? []).filter(x => fin(x?.close) && fin(x?.high) && fin(x?.low));
  return b.map((x, i) => {
    const pc = i ? b[i - 1].close : null;
    return { date: barDate(x.time), o: x.open, h: x.high, l: x.low, c: x.close, complete: x.complete !== false,
      ret: pc ? ((x.close / pc) - 1) * 100 : null, range: pc ? ((x.high - x.low) / pc) * 100 : null };
  });
}

/** The share of `hist` at or below `v` (0-100). */
const pctRank = (hist, v) => (hist.length ? (hist.filter(x => x <= v).length / hist.length) * 100 : null);

/** Consecutive closes in the same direction ending at row i: +n up days, -n down days. */
export function streakAt(rows, i) {
  const s = Math.sign(rows[i]?.ret ?? 0); if (!s) return 0;
  let n = 0; for (let j = i; j > 0 && Math.sign(rows[j].ret ?? 0) === s; j--) n++;
  return s * n;
}

/** Typical daily move before row i: the standard deviation of the previous `win` daily returns (%), no lookahead. */
const sigmaBefore = (rows, i, win = 60) => sd(rows.slice(Math.max(1, i - win), i).map(r => r.ret).filter(fin));

/**
 * How unusual the latest day is. `rows` from dailyRows (the last one may be today, still forming). Returns plain numbers with their meaning.
 */
export function unusual(rows, { instrument = '' } = {}) {
  const n = rows?.length ?? 0;
  if (n < 80) return { ok: false, error: `only ${n} daily bars for ${instrument}: too few to say what is normal` };
  const i = n - 1, d = rows[i], hist = rows.slice(1, i);
  const absHist = hist.map(r => Math.abs(r.ret)).filter(fin), rangeHist = hist.map(r => r.range).filter(fin);
  const sig = sigmaBefore(rows, i, 60);
  const sameSide = d.ret >= 0 ? j => rows[j].ret >= d.ret : j => rows[j].ret <= d.ret;
  let since = null, sinceAny = null;
  for (let j = i - 1; j > 0; j--) { if (sinceAny == null && Math.abs(rows[j].ret) >= Math.abs(d.ret)) sinceAny = j; if (since == null && sameSide(j)) since = j; if (since != null && sinceAny != null) break; }
  const inRange = w => { const s = rows.slice(Math.max(0, i - w + 1), i + 1); const hi = Math.max(...s.map(r => r.h)), lo = Math.min(...s.map(r => r.l)); return { high: hi, low: lo, positionPct: hi > lo ? r2(((d.c - lo) / (hi - lo)) * 100) : null, atHigh: d.c >= Math.max(...s.slice(0, -1).map(r => r.c)), atLow: d.c <= Math.min(...s.slice(0, -1).map(r => r.c)) }; };
  const ch20 = i >= 20 ? ((d.c / rows[i - 20].c) - 1) * 100 : null;
  const ch20Hist = []; for (let j = 21; j < i; j++) ch20Hist.push(((rows[j].c / rows[j - 20].c) - 1) * 100);
  const ago = j => (j == null ? null : { date: rows[j].date, movePct: r4(rows[j].ret), daysAgo: i - j });
  return {
    ok: true, instrument, date: d.date, dayComplete: d.complete, close: d.c, sample: { from: rows[0].date, to: rows[i - 1].date, days: hist.length },
    move: {
      pct: r4(d.ret), typicalDayPct: r4(sig), inTypicalDays: sig ? r2(d.ret / sig) : null,
      percentileOfSize: r2(pctRank(absHist, Math.abs(d.ret))),
      biggestSince: ago(since), biggestEitherWaySince: ago(sinceAny),
      meaning: 'percentileOfSize: share of past days with a smaller move either way; inTypicalDays: the move over the standard deviation of the 60 days before',
    },
    range: { pct: r4(d.range), percentile: r2(pctRank(rangeHist, d.range)), medianPct: r4(median(rangeHist)) },
    position: { d20: inRange(20), d60: inRange(60), d250: inRange(Math.min(250, n)) },
    streak: { days: streakAt(rows, i), meaning: '+n = n up closes in a row, -n = n down closes' },
    change20d: { pct: r4(ch20), percentile: r2(pctRank(ch20Hist, ch20)) },
    label: dayLabel(sig ? Math.abs(d.ret / sig) : null),
    note: d.complete ? 'the last bar is a finished day' : 'the last bar is today, still forming: its move and range can still change',
  };
}

/** Words for a move's size in typical days (the Helix house scale: about usual is ordinary, twice usual is big, three times or more is rare). */
export function dayLabel(z) {
  if (!fin(z)) return null;
  return z < 0.5 ? 'a quiet day' : z < 1.5 ? 'an ordinary day' : z < 2.5 ? 'a big day' : z < 3.5 ? 'a rare day' : 'an extreme day';
}

export const CONDITIONS = ['move', 'streak', 'high', 'low'];

/**
 * The days in history that match a condition, and what followed. Conditions (defaults come from the latest day):
 *   move   { z }: a daily move at least z typical days in the same direction as `sign` (default today's size and sign)
 *   streak { n }: at least n closes in a row in the same direction (default today's streak)
 *   high / low { days }: a close at a new `days`-day high / low (default 60)
 * Events closer than `gap` days to the previous counted one are skipped (one episode, one count). Forward moves are close to close.
 * Returns per horizon the events' mean/median/share up AGAINST all days in the same sample (the benchmark) and a noise flag.
 */
export function lastTimes(rows, { condition = 'move', z = null, sign = null, n: streakN = null, days = 60, horizons = [1, 5, 20], gap = 5, instrument = '' } = {}) {
  const N = rows?.length ?? 0;
  if (N < 120) return { ok: false, error: `only ${N} daily bars for ${instrument}: too few for a history` };
  if (!CONDITIONS.includes(condition)) return { ok: false, error: `condition is one of ${CONDITIONS.join(', ')}` };
  const last = N - 1, today = rows[last];
  const sigToday = sigmaBefore(rows, last, 60);
  const zz = fin(+z) && +z > 0 ? +z : sigToday ? Math.max(1, Math.abs(today.ret / sigToday)) : 2;
  const sg = sign === 'up' ? 1 : sign === 'down' ? -1 : Math.sign(today.ret) || 1;
  const sn = fin(+streakN) && +streakN >= 2 ? Math.round(+streakN) : Math.max(2, Math.abs(streakAt(rows, last)));
  const ss = condition === 'streak' ? (sign ? sg : Math.sign(streakAt(rows, last)) || 1) : sg;
  const dd = Math.max(10, Math.min(250, Math.round(+days) || 60));
  const hit = i => {
    const r = rows[i]; if (!fin(r.ret)) return false;
    if (condition === 'move') { const s = sigmaBefore(rows, i, 60); return !!s && Math.sign(r.ret) === sg && Math.abs(r.ret) / s >= zz; }
    if (condition === 'streak') return Math.sign(streakAt(rows, i)) === ss && Math.abs(streakAt(rows, i)) === sn;   // the day the streak reaches n (one count per streak)
    const prior = rows.slice(i - dd, i).map(x => x.c);
    return condition === 'high' ? r.c > Math.max(...prior) : r.c < Math.min(...prior);
  };
  const H = horizons.map(Number).filter(h => h >= 1 && h <= 60);
  const fwd = (i, h) => (i + h <= last && rows[i + h].complete !== false ? ((rows[i + h].c / rows[i].c) - 1) * 100 : null);
  const start = Math.max(61, condition === 'high' || condition === 'low' ? dd : 0);
  const events = [];
  for (let i = start; i < last; i++) { if (!hit(i)) continue; if (events.length && i - events.at(-1) < gap) continue; events.push(i); }
  const byH = {};
  for (const h of H) {
    const ev = events.map(i => fwd(i, h)).filter(fin);
    const all = []; for (let i = start; i < last; i++) { const f = fwd(i, h); if (fin(f)) all.push(f); }
    const up = ev.length ? ev.filter(x => x > 0).length / ev.length : null, upAll = all.length ? all.filter(x => x > 0).length / all.length : null;
    const se = upAll != null && ev.length ? Math.sqrt((upAll * (1 - upAll)) / ev.length) : null;
    byH[`${h}d`] = {
      n: ev.length, meanPct: r4(mean(ev)), medianPct: r4(median(ev)), upShare: r2(up),
      benchmark: { n: all.length, meanPct: r4(mean(all)), upShare: r2(upAll), what: 'every day in the same sample' },
      noise: ev.length < 20 ? 'too few cases to read' : se && Math.abs(up - upAll) > 2 * se ? 'up-share outside two standard errors of the ordinary days' : 'inside the noise of the ordinary days',
    };
  }
  const desc = condition === 'move' ? `a ${sg > 0 ? 'rise' : 'fall'} of at least ${r2(zz)} typical days` : condition === 'streak' ? `${sn} ${ss > 0 ? 'up' : 'down'} closes in a row` : `a close at a new ${dd}-day ${condition}`;
  return {
    ok: true, instrument, condition: desc, sample: { from: rows[0].date, to: rows[last].date, days: N }, events: events.length,
    after: byH,
    recent: events.slice(-8).reverse().map(i => ({ date: rows[i].date, movePct: r4(rows[i].ret), next5dPct: r4(fwd(i, 5)) })),
    label: 'history in this sample, not a tested rule (no costs, one market, the condition chosen after seeing today). Under 20 cases is an anecdote.',
  };
}

/**
 * The desk's own calls, newest first. `days`: [{ date, cards: { INST: { rating, conviction, why } }, score: { S, eligible, placebo, cards: { INST: { dir, R, race } } }, reflection: { headline, lessons } }].
 * With `instrument`, that market's rows; without, the book's day scores. R is the card's move in its own units (desk/score prereg), + = the call worked.
 */
export function trackRecord(days, { instrument = '', limit = 10 } = {}) {
  const list = (days ?? []).filter(d => d?.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  if (!list.length) return { ok: false, error: 'no scored desk days on record' };
  const key = String(instrument ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const find = obj => (obj ? Object.keys(obj).find(k => k.toUpperCase().replace(/[^A-Z0-9]/g, '') === key) : null);
  const lessonsFor = d => (d.reflection?.lessons ?? []).filter(l => !key || `${l.about ?? ''} ${l.lesson ?? ''}`.toUpperCase().replace(/[^A-Z0-9 ]/g, '').includes(key)).map(l => String(l.lesson ?? '').slice(0, 240)).slice(0, 2);
  const what = 'R = the card\'s move from 08:00 to 21:00 London in its own units (+ = the call went the right way); the desk score prereg, scored on OANDA M1';
  if (key) {
    const rows = list.map(d => {
      const ck = find(d.cards), sk = find(d.score?.cards); const c = ck ? d.cards[ck] : null, s = sk ? d.score.cards[sk] : null;
      if (!c && !s) return null;
      return { date: d.date, rating: c?.rating ?? null, conviction: c?.conviction ?? null, why: c?.why ? String(c.why).slice(0, 220) : null, dir: s?.dir ?? null, R: s?.R ?? null, missing: s?.missing ?? null, lessons: lessonsFor(d) };
    }).filter(Boolean);
    const scored = rows.filter(r => fin(r.R) && r.dir);
    return { ok: true, instrument: key, days: rows.length, scored: scored.length, right: scored.filter(r => r.R > 0).length, wrong: scored.filter(r => r.R < 0).length,
      meanR: r4(mean(scored.map(r => r.R))), rows, what, label: 'the desk\'s own record on a handful of days: an account of its calls, not evidence of skill' };
  }
  const rows = list.map(d => ({ date: d.date, dayScore: d.score?.S ?? null, placeboP95: d.score?.placebo?.p95 ?? null, counts: !!d.score?.eligible, headline: d.reflection?.headline ?? null, lessons: lessonsFor(d) }));
  return { ok: true, instrument: null, days: rows.length, rows, what, label: 'the desk\'s own day scores: an account of its calls, not evidence of skill' };
}

/** Market words in a question -> OANDA names (first mention first, at most 3). */
const WORDS = [
  [/\b(gold|xau(?:usd)?)\b/, 'XAU_USD'], [/\b(silver|xag(?:usd)?)\b/, 'XAG_USD'], [/\b(oil|wti|crude)\b/, 'WTICO_USD'], [/\bbrent\b/, 'BCO_USD'],
  [/\b(nasdaq|nq|nas100|tech stocks)\b/, 'NAS100_USD'], [/\b(s&p|spx|spx500|es|s and p|stocks|equities)\b/, 'SPX500_USD'], [/\b(dow|us30)\b/, 'US30_USD'],
  [/\b(dax|de30|de40)\b/, 'DE30_EUR'], [/\b(ftse|uk100)\b/, 'UK100_GBP'], [/\b(nikkei|jp225)\b/, 'JP225_USD'],
  [/\b(euro|eur)\b/, 'EUR_USD'], [/\b(cable|sterling|pound|gbp)\b/, 'GBP_USD'], [/\b(yen|jpy)\b/, 'USD_JPY'], [/\b(aussie|aud)\b/, 'AUD_USD'],
  [/\b(kiwi|nzd)\b/, 'NZD_USD'], [/\b(loonie|cad)\b/, 'USD_CAD'], [/\b(swissie|franc|chf)\b/, 'USD_CHF'],
  [/\b(10[- ]?year|10y|tens|treasur(?:y|ies)|bonds?)\b/, 'USB10Y_USD'], [/\b(2[- ]?year|2y|twos)\b/, 'USB02Y_USD'], [/\bbunds?\b/, 'DE10YB_EUR'],
];
const G10 = ['EUR', 'USD', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'NOK', 'SEK', 'XAU', 'XAG'];
export function instrumentsIn(q) {
  const s = String(q ?? '');
  const found = [], spans = [];
  for (const m of s.matchAll(/\b([A-Za-z]{3})\s?\/?\s?([A-Za-z]{3})\b/g)) {
    const a = m[1].toUpperCase(), b = m[2].toUpperCase();
    if (G10.includes(a) && G10.includes(b) && a !== b) { found.push({ at: m.index, id: `${a}_${b}` }); spans.push([m.index, m.index + m[0].length]); }
  }
  const low = s.toLowerCase();
  // a word inside a pair named in full is that pair, not a market of its own ("EUR/USD" is not also "euro")
  for (const [re, id] of WORDS) for (const m of low.matchAll(new RegExp(re.source, 'g'))) if (!spans.some(([a, b]) => m.index >= a && m.index < b)) { found.push({ at: m.index, id }); break; }
  const out = [];
  for (const f of found.sort((x, y) => x.at - y.at)) if (!out.includes(f.id)) out.push(f.id);
  return out.slice(0, 3);
}
