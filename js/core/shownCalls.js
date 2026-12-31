// js/core/shownCalls.js: CORE BRAIN, layer 4. THE RECORD OF THE CALLS THE DESK TERMINAL SHOWS, after costs (forge/SHOWN_CALL_FORWARD_PREREG.md, 2026-12-30).
//
// WHAT IT ANSWERS: "are the calls this page shows me any good?" The call is core bias-call's LONG / SHORT / FLAT / NO VIEW, the one every card draws. It is frozen once each
// weekday INSIDE the asset-bias 08:00 London read (server.js _abReadTick), with the bid, the ask and the financing rates of that minute; the 21:00 read holds the exit of the
// same day and later 08:00 reads the exit five sessions on. So every price in the score was written down at the time, once, and nothing is pulled again to score it.
//
// RULES are the prereg's and are not changed here: horizons, costs, benchmark, counts and words. A missed read is a gap that is counted, never filled in. Before
// RULES.few scored mornings the word is "too few to judge" and no interval is given; between that and RULES.full only harm can be called.
//
// Pure: no fetch, no KV, no clock (now is passed in). Served at /api/core/bias-call/record. Tested in js/core/shownCalls.test.mjs.
import { DESK_MAP } from './biasCall.js';

export const RULES = Object.freeze({ id: 'shown-call-forward', prereg: 'forge/SHOWN_CALL_FORWARD_PREREG.md', slot: '0800', exitSlot: '2100', sessions: 5, late: 2, few: 60, full: 250, end: '2028-06-30',
  useful: 0.05, finDefault: -0.03, maxQuoteMin: 30, seed: 20261230, B: 4000, block: 5 });
export const HORIZONS = Object.freeze({ day: { id: 'day', name: 'Same day', says: '08:00 to 21:00 London' }, five: { id: 'five', name: 'Five sessions', says: '08:00 to 08:00 five weekdays later' } });
const fin = v => typeof v === 'number' && Number.isFinite(v), r = (v, d = 3) => (fin(v) ? +v.toFixed(d) : null), mean = v => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
const LIVE = c => c === 'LONG' || c === 'SHORT', dayNo = d => Date.parse(`${d}T12:00:00Z`) / 864e5, isoOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
const weekday = d => { const w = new Date(`${d}T12:00:00Z`).getUTCDay(); return w > 0 && w < 6; };
/** The date k weekdays after d. */
export function weekdayAfter(d, k) { let n = dayNo(d); while (k > 0) { n++; if (weekday(isoOf(n))) k--; } return isoOf(n); }

/** What the pages show at this minute, in the small form kept with the read. env = the core bias-call answer. */
export function freezeShown(env, now) {
  const ok = !!(env?.ok && env.data?.calls);
  return { at: new Date(now).toISOString(), ok, version: env?.version ?? null, engine: env?.data?.source?.swingBookVersion ?? null, ...(ok ? {} : { why: 'the bias system did not answer' }),
    calls: ok ? Object.fromEntries(Object.entries(env.data.calls).map(([m, c]) => [m, { c: c.call, t: c.evidence?.tag ?? '-', ...(c.watchOnly ? { w: 1 } : {}) }])) : {} };
}
/** { SYM: { bid, ask } } from OANDA pricing rows: tradeable, two-sided and no older than RULES.maxQuoteMin. */
export function quotesOf(prices, now) {
  const out = {};
  for (const p of prices ?? []) { const b = +p?.bids?.[0]?.price, a = +p?.asks?.[0]?.price, at = Date.parse(p?.time ?? '');
    if (p?.tradeable === false || !(b > 0) || !(a >= b) || (Number.isFinite(at) && now - at > RULES.maxQuoteMin * 60e3)) continue; out[p.instrument] = { bid: b, ask: a }; }
  return out;
}
/** The read's rows with the quote and (at 08:00) the financing rates on each. Everything else in the read is untouched. */
export function withQuotes(rows, quotes, financing = null) {
  return Object.fromEntries(Object.entries(rows ?? {}).map(([a, x]) => { const q = quotes?.[x.sym], f = financing?.[x.sym];
    return [a, { ...x, ...(q ? { bid: q.bid, ask: q.ask } : {}), ...(fin(f?.longRate) && fin(f?.shortRate) ? { finL: f.longRate, finS: f.shortRate } : {}) }]; }));
}

/** The part of a stored read the record needs (the server keeps these in memory). */
export const slimRead = x => ({ at: x?.at ?? null, ...(x?.shown ? { shown: x.shown } : {}), ...(x?.macro ? { macro: { at: x.macro.at, ok: x.macro.ok, engine: x.macro.engine, calls: x.macro.calls } } : {}), rows: Object.fromEntries(Object.entries(x?.rows ?? {}).filter(([, v]) => fin(v?.bid) && fin(v?.ask)).map(([a, { bid, ask, sigmaPct, finL, finS }]) => [a, { bid, ask, sigmaPct, finL, finS }])) });

const quoted = x => fin(x?.bid) && fin(x?.ask) && x.bid > 0 && x.ask >= x.bid;
/** One side between two rows, after the spread at both ends and financing: { sigma, pct, cost (sigma) } or null. nights = calendar nights held. */
export function netOf(side, a, b, nights) {
  if (!quoted(a) || !quoted(b) || !(a.sigmaPct > 0)) return null;
  const s = side === 'LONG' ? 1 : -1, inn = s > 0 ? a.ask : a.bid, out = s > 0 ? b.bid : b.ask, rate = s > 0 ? a.finL : a.finS, f = nights * (fin(rate) ? rate : RULES.finDefault) / 365 * 100;
  const pct = s * (out / inn - 1) * 100 + f, gross = s * (((b.bid + b.ask) / (a.bid + a.ask)) - 1) * 100;
  return { pct, sigma: pct / a.sigmaPct, cost: (gross - pct) / a.sigmaPct, finAssumed: nights > 0 && !fin(rate) };
}

/** A seeded circular block bootstrap interval for the mean of a series of mornings. */
export function bootCi(x, level, { B = RULES.B, block = RULES.block, seed = RULES.seed } = {}) {
  const n = x.length; if (n < 2) return null;
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const m = []; for (let b = 0; b < B; b++) { let sum = 0, k = 0; while (k < n) { const i = Math.floor(rnd() * n); for (let j = 0; j < block && k < n; j++, k++) sum += x[(i + j) % n]; } m.push(sum / n); }
  m.sort((p, q) => p - q); const at = p => m[Math.min(B - 1, Math.max(0, Math.round(p * (B - 1))))];
  return [r(at((1 - level) / 2)), r(at((1 + level) / 2))];
}

/** The word the prereg allows. days = [{ net, long }] scored mornings, oldest first. */
export function verdictOf(days, today) {
  const n = days.length, last = n >= RULES.full || (today > RULES.end && n > 0);
  if (last) {
    const x = days.slice(0, RULES.full), ci = bootCi(x.map(d => d.net), 0.975), vs = bootCi(x.map(d => d.net - d.long), 0.975), of = `${x.length} scored mornings`;
    if (!ci) return { word: 'few', look: 2, n, text: `Too few to judge: ${of}.` };
    const [w, t] = ci[0] > 0 && vs[0] > 0 ? ['good', 'Made money after costs, and more than being long the same markets'] : ci[1] < 0 ? ['bad', 'Lost money after costs'] : ci[1] < RULES.useful ? ['null', 'No useful edge after costs'] : ['open', 'Cannot tell: the range is too wide to call it good or bad'];
    return { word: w, look: 2, n, ci, vs, text: `${t}, over ${of}.` };
  }
  if (n >= RULES.few) { const ci = bootCi(days.slice(0, RULES.few).map(d => d.net), 0.99); if (ci[1] < 0) return { word: 'losing', look: 1, n, ci, text: `Losing after costs over the first ${RULES.few} scored mornings.` };
    return { word: 'counting', look: 1, n, text: `No verdict yet: ${n} of ${RULES.full} scored mornings.` }; }
  return { word: 'few', look: 0, n, text: `Too few to judge: ${n} of ${RULES.few} scored mornings.` };
}

/**
 * The record. reads = [{ date, am, pm }] ascending: am / pm the stored 08:00 and 21:00 reads ({ at, shown, rows }) or null. Days before the first read that carries the shown
 * calls are not part of it. today = the London date.
 */
export function gradeShown(reads, { today } = {}) {
  const all = (reads ?? []).filter(d => d?.date).sort((a, b) => (a.date < b.date ? -1 : 1)), have = all.filter(d => d.am?.shown?.ok), by = new Map(all.map(d => [d.date, d]));
  const out = { ok: true, rules: RULES, started: null, engine: null, earlier: [], mornings: { recorded: 0, withCall: 0, noCall: 0, notRecorded: 0, calls: 0, long: 0, short: 0 }, list: [], horizons: {}, latest: null };
  const engine = have.at(-1)?.am.shown.engine ?? null; let start = 0; for (let i = have.length - 1; i >= 0; i--) if (have[i].am.shown.engine !== engine) { start = i + 1; break; }
  for (const d of have.slice(0, start)) { const e = d.am.shown.engine, l = out.earlier.at(-1); if (l?.engine === e) { l.to = d.date; l.mornings++; } else out.earlier.push({ engine: e, from: d.date, to: d.date, mornings: 1 }); }
  const run = have.slice(start), H = Object.fromEntries(Object.keys(HORIZONS).map(k => [k, { ...HORIZONS[k], days: [], calls: [], waiting: 0, notMarked: 0 }]));
  out.engine = engine; out.started = run[0]?.date ?? null;
  if (run.length) for (let d = run[0].date; d <= today; d = weekdayAfter(d, 1)) if (!by.get(d)?.am?.shown?.ok && d < today) { out.mornings.notRecorded++; out.list.push({ date: d, state: 'missing', calls: 0 }); }
  for (const d of run) {
    const calls = Object.entries(d.am.shown.calls).filter(([, c]) => LIVE(c.c)), M = out.mornings, row = { date: d.date, at: d.am.at, state: calls.length ? 'calls' : 'none', calls: calls.length };
    M.recorded++; M[calls.length ? 'withCall' : 'noCall']++; M.calls += calls.length; M.long += calls.filter(([, c]) => c.c === 'LONG').length; M.short += calls.filter(([, c]) => c.c === 'SHORT').length;
    const exits = { day: { due: d.date, on: d.pm ? [[d.date, d.pm]] : [], open: d.date === today && !d.pm },
      five: (() => { const due = weekdayAfter(d.date, RULES.sessions), tries = [due, weekdayAfter(due, 1), weekdayAfter(due, 2)]; return { due, on: tries.map(t => [t, by.get(t)?.am]).filter(([, x]) => x), open: tries.at(-1) >= today }; })() };
    for (const [k, h] of Object.entries(H)) {
      const got = [];
      for (const [m, c] of calls) {
        const a = d.am.rows?.[DESK_MAP[m]], hit = exits[k].on.find(([, x]) => quoted(x.rows?.[DESK_MAP[m]])), nights = hit ? dayNo(hit[0]) - dayNo(d.date) : 0, x = hit && netOf(c.c, a, hit[1].rows[DESK_MAP[m]], nights);
        if (!x) { if (exits[k].open && quoted(a) && a.sigmaPct > 0) h.waiting++; else h.notMarked++; continue; }
        got.push({ date: d.date, market: m, side: c.c, tag: c.t, watch: !!c.w, ...x, long: netOf('LONG', a, hit[1].rows[DESK_MAP[m]], nights).sigma });
      }
      // a morning is scored once none of its calls is still waiting for a price
      if (got.length && (got.length === calls.length || !exits[k].open)) { h.days.push({ date: d.date, net: mean(got.map(g => g.sigma)), long: mean(got.map(g => g.long)) }); h.calls.push(...got); row[k] = r(h.days.at(-1).net, 2); }
      else if (got.length) h.waiting += got.length;
    }
    out.list.push(row);
  }
  out.list.sort((a, b) => (a.date < b.date ? -1 : 1)); out.list = out.list.slice(-60);
  const cell = c => ({ calls: c.length, wins: c.filter(x => x.pct > 0).length, mean: r(mean(c.map(x => x.sigma))) });
  for (const [k, h] of Object.entries(H)) {
    const c = h.calls; out.horizons[k] = { id: k, name: h.name, says: h.says, mornings: h.days.length, calls: c.length, wins: c.filter(x => x.pct > 0).length, mean: r(mean(h.days.map(d => d.net))), long: r(mean(h.days.map(d => d.long))),
      meanPct: r(mean(c.map(x => x.pct))), cost: r(mean(c.map(x => x.cost))), waiting: h.waiting, notMarked: h.notMarked, finAssumed: c.filter(x => x.finAssumed).length,
      split: { validated: cell(c.filter(x => x.tag === 'V' && !x.watch)), untested: cell(c.filter(x => x.tag !== 'V' && !x.watch)), watch: cell(c.filter(x => x.watch)) }, verdict: verdictOf(h.days, today) };
  }
  const L = have.at(-1); if (L) out.latest = { date: L.date, at: L.am.at, calls: Object.entries(L.am.shown.calls).filter(([, c]) => LIVE(c.c)).map(([m, c]) => ({ market: m, call: c.c, tag: c.t, watch: !!c.w })), markets: Object.keys(L.am.shown.calls).length };
  return out;
}

/** The served answer: the record, and the engine's own older trades beside it as history (js/core/swingBook.js bookStats, unchanged). */
export function recordStore(reads, { today, now, trades = [], stats = null } = {}) {
  const closed = trades.filter(t => t.status === 'closed'), dates = closed.map(t => t.entryDate).filter(Boolean).sort();
  return { ...gradeShown(reads, { today }), builtAt: new Date(now).toISOString(),
    history: stats?.all ? { closed: stats.all.n, mean: stats.all.meanSigma, winShare: stats.all.hit, watch: stats.watch ?? null, open: trades.filter(t => t.status === 'open').length, from: dates[0] ?? null, to: closed.map(t => t.exitDate).filter(Boolean).sort().at(-1) ?? null, source: '/api/core/swing-book/book' } : null };
}
