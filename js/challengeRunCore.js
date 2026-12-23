/**
 * CHALLENGE RUN: the pure core. A prop-firm style challenge played one real past trading day at a time. One breach of the rules ends the run.
 * No fetch, no DOM, no clock, no Math.random: everything random comes from a seed, so a seed can be shared and replayed.
 *
 *   rng / seedHash                    the seeded generator (xmur3 hash -> mulberry32)
 *   RULE_PRESETS / makeRules          GENERIC rule sets. They are NOT any firm's real terms. Every number can be edited.
 *   SPECS                             per market: pip size, unit, an ASSUMED spread, a default stop, and how profit converts to US dollars
 *   schedule                          the run's ordered draws { day, door, inst, date, spares } on weekdays
 *   sessionBars / usableDay           cut one London day of minute bars into the context (before the bell) and the part that is played
 *   newRun / startDay / order / step / endDay     the engine. One position at a time.
 *   gauges / riskPreview / summary    what the page shows
 *
 * The fills, stated once (all of this is a simplification, and the page says so):
 *   - Bars are mid prices. The bid is mid minus half the spread, the ask is mid plus half the spread.
 *   - An order placed while a bar is on screen fills at the NEXT bar's open: a buy at open + half spread, a sell at open - half spread.
 *   - Size comes from the risk percent and the stop distance: cash at risk = balance x risk%, units = cash at risk / (stop distance x conversion).
 *     The stop sits stop-distance from the fill price, so the spread is inside the risk, not on top of it.
 *   - A stop or target is checked on every bar's high and low (bid side for a long, ask side for a short). If both sit inside the same bar the STOP
 *     is taken first. A bar that opens beyond the stop fills at that open (a gap costs more than the planned risk).
 *   - A position still open after the session's last bar is closed at that bar's close.
 *   - After every bar the rules are checked on EQUITY (balance plus the open position marked at the bar's worst point). Touching a limit is a breach.
 *     On a breach the position is closed at that worst point and the run is over.
 *   - The target counts on closed balance, once the minimum number of trading days (days with at least one fill) is reached.
 *
 *   node js/challengeRunCore.test.mjs
 */

const fin = v => v != null && Number.isFinite(+v);
const HOUR = 3600e3;

// ── seeded randomness ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A string -> 32-bit integer (xmur3). */
export function seedHash(str) {
  const s = String(str ?? '');
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
/** mulberry32: a function returning the next number in [0, 1). */
export function rng(seed) {
  let a = seedHash(seed);
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── rules ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * GENERIC presets. The words (profit target, daily loss, maximum loss, minimum days) are the ones the repo's prop-firm notes use
 * (education/bank-verbatim/Prop-Firm-Toolkit-/PAGE_TEXT.md). The numbers are round, made-up teaching values, not a quote of any firm.
 */
export const RULE_PRESETS = {
  standard: { key: 'standard', name: 'Generic standard', startBalance: 100000, targetPct: 8, dailyLossPct: 5, totalLossPct: 10, minDays: 4, maxDays: 20 },
  tight: { key: 'tight', name: 'Generic tight', startBalance: 100000, targetPct: 10, dailyLossPct: 4, totalLossPct: 8, minDays: 5, maxDays: 20 },
  roomy: { key: 'roomy', name: 'Generic roomy', startBalance: 100000, targetPct: 6, dailyLossPct: 5, totalLossPct: 12, minDays: 3, maxDays: 30 },
};
export const RULE_LIMITS = { targetPct: [1, 50], dailyLossPct: [0.5, 20], totalLossPct: [1, 50], minDays: [1, 30], maxDays: [1, 60], startBalance: [1000, 10000000] };
const clampN = (v, [lo, hi], dflt) => (fin(v) ? Math.min(hi, Math.max(lo, +v)) : dflt);
/** A preset with edits applied and clamped to sane limits. A preset that was edited is named "custom". */
export function makeRules(preset = 'standard', edits = {}) {
  const base = RULE_PRESETS[preset] ?? RULE_PRESETS.standard;
  const r = { ...base };
  let edited = false;
  for (const k of Object.keys(RULE_LIMITS)) {
    if (edits[k] == null || edits[k] === '') continue;
    const v = clampN(edits[k], RULE_LIMITS[k], base[k]);
    if (v !== base[k]) { r[k] = v; edited = true; }
  }
  r.minDays = Math.round(r.minDays); r.maxDays = Math.max(Math.round(r.maxDays), r.minDays);
  if (edited) { r.key = 'custom'; r.name = `Custom (from ${base.name.toLowerCase()})`; }
  return r;
}
/** The largest risk per trade the engine accepts, in percent of balance. */
export const MAX_RISK_PCT = 10;
export const RISK_CHOICES = [0.25, 0.5, 1, 2, 3];

// ── markets ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Keys match js/replayCore.js INSTRUMENTS (the test checks it). pip = one distance unit in price terms. spread is in price terms and is an
 * ASSUMPTION: a round, typical-looking retail spread, not a measured one. It does not widen at the open, at news or overnight, as a real one does.
 * quote 'usd': profit is already in US dollars. quote 'inv': the market is USD/xxx, so profit is divided by the price to get dollars.
 */
export const SPECS = {
  EURUSD: { label: 'EUR/USD', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00008, defaultStop: 15, quote: 'usd' },
  GBPUSD: { label: 'GBP/USD', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00012, defaultStop: 20, quote: 'usd' },
  USDJPY: { label: 'USD/JPY', pip: 0.01, unit: 'pips', dp: 3, spread: 0.010, defaultStop: 15, quote: 'inv' },
  AUDUSD: { label: 'AUD/USD', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00010, defaultStop: 12, quote: 'usd' },
  NZDUSD: { label: 'NZD/USD', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00014, defaultStop: 12, quote: 'usd' },
  USDCAD: { label: 'USD/CAD', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00014, defaultStop: 15, quote: 'inv' },
  USDCHF: { label: 'USD/CHF', pip: 0.0001, unit: 'pips', dp: 5, spread: 0.00014, defaultStop: 15, quote: 'inv' },
  GOLD: { label: 'Gold', pip: 1, unit: 'dollars', dp: 2, spread: 0.30, defaultStop: 5, quote: 'usd' },
  NQ: { label: 'Nasdaq 100', pip: 1, unit: 'points', dp: 1, spread: 1.5, defaultStop: 40, quote: 'usd' },
  SPX500: { label: 'S&P 500', pip: 1, unit: 'points', dp: 1, spread: 0.5, defaultStop: 10, quote: 'usd' },
  US30: { label: 'Dow 30', pip: 1, unit: 'points', dp: 1, spread: 2.0, defaultStop: 80, quote: 'usd' },
  US2000: { label: 'Russell 2000', pip: 1, unit: 'points', dp: 1, spread: 0.4, defaultStop: 6, quote: 'usd' },
};
export const SPREAD_NOTE = 'Spreads are assumptions: one fixed, round number per market. Real spreads move, and widen at the open and at news.';
const conv = (spec, price) => (spec.quote === 'inv' ? 1 / price : 1);

// ── the schedule ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The replay route serves days from 2015. The end date is FIXED (not "today") so the same seed gives the same run on any day it is played. */
export const SCHEDULE_FROM = '2015-01-05';
export const SCHEDULE_TO = '2026-11-27';
export const DOORS = 3;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayNum = date => Math.round(Date.parse(`${date}T12:00:00Z`) / 864e5);
const numDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
/** Monday to Friday, and not 25 December or 1 January (markets shut). Other holidays are caught by the too-few-bars check. */
export function isTradingDate(date) {
  if (!DATE_RE.test(String(date))) return false;
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(+d) || d.toISOString().slice(0, 10) !== date) return false;
  const wd = d.getUTCDay();
  if (wd === 0 || wd === 6) return false;
  const md = date.slice(5);
  return md !== '12-25' && md !== '01-01';
}
/**
 * The run's draws, in order: for each day, `doors` draws on DIFFERENT markets, each with its own hidden date and `spares` more dates on the same
 * market in case the first has too few bars (a holiday, or a year the feed does not reach).
 *   -> [{ day (0-based), door (0-based), inst, date, spares: [date, ...] }, ...]   length = days x doors
 * The same seed and options always give the same list.
 */
export function schedule(seed, { instruments = Object.keys(SPECS), fromDate = SCHEDULE_FROM, toDate = SCHEDULE_TO, days = 20, doors = DOORS, spares = 3 } = {}) {
  const insts = instruments.filter(k => SPECS[k]);
  if (!insts.length) throw new Error('no known market in the schedule');
  const a = dayNum(fromDate), b = dayNum(toDate);
  if (!fin(a) || !fin(b) || b < a) throw new Error('the schedule needs fromDate <= toDate, both YYYY-MM-DD');
  let any = false;
  for (let n = a; n <= b && n < a + 7; n++) if (isTradingDate(numDay(n))) any = true;
  if (!any) throw new Error('no weekday between fromDate and toDate');
  const r = rng(`${seed}|schedule`);
  const used = new Set();
  const pickDate = inst => {
    for (let tries = 0; tries < 5000; tries++) {
      const date = numDay(a + Math.floor(r() * (b - a + 1)));
      if (!isTradingDate(date)) continue;
      const k = `${inst}|${date}`;
      if (used.has(k) && tries < 200) continue;
      used.add(k);
      return date;
    }
    throw new Error('could not draw a weekday');
  };
  const out = [];
  const nDoors = Math.min(doors, insts.length);
  for (let day = 0; day < days; day++) {
    const pool = insts.slice();
    for (let door = 0; door < nDoors; door++) {
      const inst = pool.splice(Math.floor(r() * pool.length), 1)[0];
      const date = pickDate(inst);
      const sp = []; for (let i = 0; i < spares; i++) sp.push(pickDate(inst));
      out.push({ day, door, inst, date, spares: sp });
    }
  }
  return out;
}

// ── the session ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The game plays 07:00 to 21:00 London. The hours before the bell are drawn as context and cannot be traded. */
export const SESSION = { fromHour: 7, toHour: 21, minBars: 400 };
/**
 * bars = [[tMs, o, h, l, c], ...] ascending; win = { start, end } (the London day, start = 00:00 London).
 * -> { context: bars from 00:00 to the bell, play: bars from the bell to the close }. Weekdays never hold a clock change, so start + 7 h is 07:00.
 */
export function sessionBars(bars, win, { fromHour = SESSION.fromHour, toHour = SESSION.toHour } = {}) {
  const a = win.start + fromHour * HOUR, b = win.start + toHour * HOUR;
  const ok = r => Array.isArray(r) && r.length >= 5 && r.slice(0, 5).every(fin) && r[2] >= r[3];
  const clean = (bars ?? []).filter(ok);
  return { context: clean.filter(r => r[0] >= win.start && r[0] < a), play: clean.filter(r => r[0] >= a && r[0] < b), bell: a, close: b };
}
export const usableDay = (play, minBars = SESSION.minBars) => Array.isArray(play) && play.length >= minBars;

// ── the engine ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const STATUS = { ACTIVE: 'active', PASSED: 'passed', BREACHED: 'breached', OUT_OF_DAYS: 'out_of_days' };
export const BREACH_TEXT = {
  daily: 'Maximum daily loss',
  total: 'Maximum total loss',
};

export function newRun(seed, rules = makeRules()) {
  const start = rules.startBalance;
  return {
    v: 1, seed: String(seed), rules: { ...rules }, status: STATUS.ACTIVE, breach: null,
    startBalance: start, balance: start, equity: start,
    targetBalance: start * (1 + rules.targetPct / 100), totalFloor: start * (1 - rules.totalLossPct / 100),
    day: null, pos: null, pending: null, reject: null, lastBar: null,
    trades: [], days: [], path: [{ day: 0, t: null, equity: start }],
  };
}

/** Open a trading day on one market. The day's loss floor is fixed here, from the balance the day starts with. */
export function startDay(state, { inst, date }) {
  if (state.status !== STATUS.ACTIVE) throw new Error('the run is over');
  if (state.day) throw new Error('a day is already open');
  if (!SPECS[inst]) throw new Error(`unknown market ${inst}`);
  const startBalance = state.balance;
  return {
    ...state, pos: null, pending: null, reject: null, lastBar: null,
    day: { n: state.days.length + 1, inst, date: date ?? null, startBalance, floor: startBalance * (1 - state.rules.dailyLossPct / 100),
      minEquity: startBalance, fills: 0, trades: 0, bars: 0 },
  };
}

const validOpen = (a, spec) => {
  if (a.side !== 'buy' && a.side !== 'sell') return 'side must be buy or sell';
  if (!fin(a.riskPct) || a.riskPct <= 0 || a.riskPct > MAX_RISK_PCT) return `risk must be above 0 and at most ${MAX_RISK_PCT}%`;
  if (!fin(a.stopDist) || a.stopDist < spec.spread * 2) return 'the stop is too close: it must be at least twice the spread';
  if (a.targetDist != null && (!fin(a.targetDist) || a.targetDist <= 0)) return 'the target distance must be above 0';
  return null;
};

/**
 * Queue an action to fill at the NEXT bar's open. action = { type: 'none' } | { type: 'open', side: 'buy'|'sell', riskPct, stopDist, targetDist? } | { type: 'close' }.
 * stopDist and targetDist are in PRICE terms (pips x SPECS[inst].pip). A bad order is not queued: state.reject says why.
 */
export function order(state, action) {
  const type = typeof action === 'string' ? action : action?.type ?? 'none';
  if (type === 'none' || state.status !== STATUS.ACTIVE || !state.day) return state;
  if (type === 'open') {
    if (state.pos) return { ...state, reject: 'one position at a time: close the open one first' };
    const why = validOpen(action, SPECS[state.day.inst]);
    if (why) return { ...state, reject: why };
    return { ...state, reject: null, pending: { type: 'open', side: action.side, riskPct: +action.riskPct, stopDist: +action.stopDist, targetDist: action.targetDist == null ? null : +action.targetDist } };
  }
  if (type === 'close') {
    if (!state.pos && state.pending?.type === 'open') return { ...state, reject: null, pending: null };      // cancel an order that has not filled
    if (!state.pos) return { ...state, reject: 'nothing to close' };
    return { ...state, reject: null, pending: { type: 'close' } };
  }
  return { ...state, reject: `unknown action ${type}` };
}

const pnlAt = (pos, spec, price) => pos.dir * (price - pos.entry) * pos.units * conv(spec, price);

function closeAt(s, spec, price, t, reason) {
  const p = s.pos, pnl = pnlAt(p, spec, price);
  const trade = { day: s.day.n, inst: s.day.inst, side: p.side, tIn: p.t, tOut: t, entry: p.entry, exit: price, stop: p.stop, target: p.target,
    units: p.units, riskCash: p.riskCash, pnl, r: p.riskCash > 0 ? pnl / p.riskCash : null, reason };
  s.balance += pnl; s.pos = null;
  s.trades = s.trades.concat([trade]);
  s.day = { ...s.day, trades: s.day.trades + 1 };
  s.path = s.path.concat([{ day: s.day.n, t, equity: s.balance }]);
}

function finishDay(s, t) {
  const d = s.day, limit = d.startBalance - d.floor;
  const rec = { n: d.n, inst: d.inst, date: d.date, startBalance: d.startBalance, endBalance: s.balance, pnl: s.balance - d.startBalance,
    minEquity: d.minEquity, lossUsed: limit > 0 ? Math.max(0, d.startBalance - d.minEquity) / limit : null, trades: d.trades, traded: d.fills > 0, bars: d.bars };
  s.days = s.days.concat([rec]);
  const last = s.path[s.path.length - 1];
  if (!(last.day === d.n && last.equity === s.balance && last.t === t)) s.path = s.path.concat([{ day: d.n, t, equity: s.balance }]);
  s.day = null; s.pending = null; s.equity = s.balance;
}

const tradedDays = s => s.days.filter(d => d.traded).length + (s.day?.fills > 0 ? 1 : 0);

function checkPass(s, t) {
  if (s.status !== STATUS.ACTIVE || s.pos) return;
  if (s.balance >= s.targetBalance && tradedDays(s) >= s.rules.minDays) { s.status = STATUS.PASSED; s.endedAt = { day: s.day?.n ?? s.days.length, t }; if (s.day) finishDay(s, t); }
}

/**
 * Play one bar. bar = [tMs, o, h, l, c]. In order: the queued order fills at this bar's open; the stop and target are checked on this bar's
 * high and low (stop first); the rules are checked on equity at the bar's worst point; then `action` (the decision made on seeing this bar)
 * is queued for the next bar's open. Returns a new state; the old one is not changed.
 */
export function step(state, bar, action = { type: 'none' }) {
  if (state.status !== STATUS.ACTIVE || !state.day) return state;
  const [t, o, h, l, c] = bar;
  const spec = SPECS[state.day.inst], half = spec.spread / 2;
  const s = { ...state, day: { ...state.day, bars: state.day.bars + 1 }, lastBar: bar, reject: null };

  // 1. the queued order, at this bar's open
  const q = s.pending; s.pending = null;
  if (q?.type === 'open' && !s.pos) {
    const dir = q.side === 'buy' ? 1 : -1, entry = o + dir * half;
    const riskCash = s.balance * q.riskPct / 100;
    const stop = entry - dir * q.stopDist;
    const units = riskCash / (q.stopDist * conv(spec, stop));           // sized so that a fill AT the stop loses exactly the cash at risk
    s.pos = { side: q.side, dir, entry, stop, target: q.targetDist == null ? null : entry + dir * q.targetDist, units, riskCash, riskPct: q.riskPct, t };
    s.day.fills += 1;
  } else if (q?.type === 'close' && s.pos) {
    closeAt(s, spec, o - s.pos.dir * half, t, 'closed by hand');
  }

  // 2. stop and target, on the side of the book the position exits on. Stop first.
  let worst = null;
  if (s.pos) {
    const p = s.pos;
    const lo = l - p.dir * half, hi = h - p.dir * half, open = o - p.dir * half;      // the exit-side prices of this bar
    const adverse = p.dir > 0 ? lo : hi, fav = p.dir > 0 ? hi : lo;
    const stopHit = p.dir > 0 ? adverse <= p.stop : adverse >= p.stop;
    const tgtHit = p.target != null && (p.dir > 0 ? fav >= p.target : fav <= p.target);
    if (stopHit) closeAt(s, spec, p.dir > 0 ? Math.min(p.stop, open) : Math.max(p.stop, open), t, 'stop');
    else if (tgtHit) closeAt(s, spec, p.target, t, 'target');
    else worst = adverse;
  }

  // 3. the rules, on equity at the bar's worst point
  const worstEq = s.pos ? s.balance + pnlAt(s.pos, spec, worst) : s.balance;
  if (worstEq < s.day.minEquity) s.day.minEquity = worstEq;
  const floors = [{ rule: 'daily', limit: s.day.floor }, { rule: 'total', limit: s.totalFloor }].sort((x, y) => y.limit - x.limit);
  const hit = floors.find(f => worstEq <= f.limit + 1e-9);
  if (hit) {
    if (s.pos) closeAt(s, spec, worst, t, 'breach');
    s.status = STATUS.BREACHED;
    s.breach = { rule: hit.rule, label: BREACH_TEXT[hit.rule], limit: hit.limit, equity: worstEq, day: s.day.n, inst: s.day.inst, date: s.day.date, t };
    s.endedAt = { day: s.day.n, t };
    finishDay(s, t);
    return s;
  }
  s.equity = s.pos ? s.balance + pnlAt(s.pos, spec, c - s.pos.dir * half) : s.balance;

  // 4. the target (closed balance, after the minimum days)
  checkPass(s, t);
  if (s.status !== STATUS.ACTIVE) return s;

  // 5. the decision made on seeing this bar waits for the next open
  return order(s, action);
}

/** The session is over: close what is open at the last bar's close, drop any queued order, bank the day. The run ends if it has used its days. */
export function endDay(state) {
  if (!state.day) return state;
  const s = { ...state, day: { ...state.day }, reject: null, pending: null };
  const t = s.lastBar?.[0] ?? null;
  if (s.status === STATUS.ACTIVE && s.pos && s.lastBar) {
    const spec = SPECS[s.day.inst];
    closeAt(s, spec, s.lastBar[4] - s.pos.dir * spec.spread / 2, t, 'session end');
  }
  if (s.status === STATUS.ACTIVE) checkPass(s, t);
  if (s.day) finishDay(s, t);
  if (s.status === STATUS.ACTIVE && s.days.length >= s.rules.maxDays) { s.status = STATUS.OUT_OF_DAYS; s.endedAt = { day: s.days.length, t }; }
  return s;
}

// ── what the page shows ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The three gauges. Each `share` is 0..1: for the target, how much of the journey is done; for the two loss rooms, how much room is LEFT. */
export function gauges(state) {
  const r = state.rules, eq = state.equity, start = state.startBalance;
  const dayStart = state.day?.startBalance ?? state.balance, dayFloor = state.day?.floor ?? dayStart * (1 - r.dailyLossPct / 100);
  const c01 = v => Math.min(1, Math.max(0, v));
  const dailyLimit = dayStart - dayFloor, totalLimit = start - state.totalFloor;
  return {
    target: { cash: Math.max(0, state.targetBalance - eq), share: c01((eq - start) / (state.targetBalance - start)) },
    daily: { cash: Math.max(0, eq - dayFloor), share: c01((eq - dayFloor) / dailyLimit), limit: dailyLimit, floor: dayFloor },
    total: { cash: Math.max(0, eq - state.totalFloor), share: c01((eq - state.totalFloor) / totalLimit), limit: totalLimit, floor: state.totalFloor },
    tradedDays: tradedDays(state), minDays: r.minDays, dayNo: state.day?.n ?? state.days.length, maxDays: r.maxDays,
  };
}

/** Before the click: the cash at risk, the size, and how much of each loss room that one stop would use. price is the latest close. */
export function riskPreview(state, { riskPct, stopDist, price }) {
  if (!state.day || !fin(riskPct) || !fin(stopDist) || stopDist <= 0 || !fin(price)) return null;
  const spec = SPECS[state.day.inst], g = gauges(state);
  const riskCash = state.balance * riskPct / 100;
  return { riskCash, units: riskCash / (stopDist * conv(spec, price)), ofDailyRoom: g.daily.cash > 0 ? riskCash / g.daily.cash : null, ofTotalRoom: g.total.cash > 0 ? riskCash / g.total.cash : null,
    tooClose: stopDist < spec.spread * 2 };
}

/** The run in numbers. Averages are null (the page shows a dash) when there is nothing to average. */
export function summary(state) {
  const tr = state.trades, wins = tr.filter(x => x.pnl > 0), losses = tr.filter(x => x.pnl <= 0);
  const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const used = state.days.map(d => d.lossUsed).filter(fin);
  const worstDay = state.days.reduce((w, d) => (fin(d.lossUsed) && (!w || d.lossUsed > w.lossUsed) ? d : w), null);
  const minEq = Math.min(state.startBalance, ...state.days.map(d => d.minEquity));
  return {
    seed: state.seed, rules: state.rules.name, status: state.status, breach: state.breach,
    startBalance: state.startBalance, endBalance: state.balance, pnl: state.balance - state.startBalance, pnlPct: (state.balance / state.startBalance - 1) * 100,
    days: state.days.length, tradedDays: state.days.filter(d => d.traded).length,
    trades: tr.length, wins: wins.length, winRate: tr.length ? wins.length / tr.length : null,
    avgWinR: mean(wins.map(x => x.r).filter(fin)), avgLossR: mean(losses.map(x => x.r).filter(fin)),
    largestDailyLossUsed: used.length ? Math.max(...used) : null, largestDailyLossDay: worstDay?.n ?? null,
    totalLossUsed: (state.startBalance - minEq) / (state.startBalance - state.totalFloor),
    path: state.path,
  };
}
