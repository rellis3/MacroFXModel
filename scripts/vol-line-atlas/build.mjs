/**
 * The vol-line ATLAS: what price actually did, given what the engine said. Descriptive, not a trade.
 *
 *   node scripts/vol-line-atlas/build.mjs            all 40 markets
 *   node scripts/vol-line-atlas/build.mjs GOLD NQ    just these
 *
 * WHY. Everything built so far scores the engine's LABEL - was the arrow right, did the touch pay. The owner's
 * question is different and was never answered: when the engine shows 3% breakout and 5% reversal at 03:00, what
 * HAPPENED? Do retouches of a line move further than first touches? Which lines behave differently from which? This
 * reads the engine's own output back against the price action, for every line, hour, touch number and odds level.
 *
 * DATA. replay_levels/<MKT>_<YEAR>.json, falling back to replay_levels_slim/ (the same fields, written by
 * VTS_U1_SLIM=1 python scripts/vol-term-structure/u1_levels.py <MARKET>; git-ignored because the full payload is
 * ~11 MB a market). Cash CFD only - the _F futures twins are a separate instrument and are not pooled. Per day:
 * h/l/c as 5-minute cumulative moves from the session open in 0.001% units, `lines` (the day's own forecast widths
 * as % of the open) and ev[] - each touch with lv / thr / rej in % from the open, p = [through, rejected, neither]
 * x1000, touch number n, side, London minute t, and the stored 4-hour outcome.
 *
 * WHAT IS MEASURED at each touch, over the 4 hours from the minute after it:
 *   went_on   how far price ran in the direction it was already travelling, from the level
 *   turned    how far it ran back the other way, from the level
 *   net1h/4h  where it actually was, signed by the travel direction
 *   resolved  whether it reached either target, and after how many minutes
 * Distances are given BOTH as % of the open and in DAY-RANGE UNITS - the day's own forecast high-low width (hl_p50) -
 * so a quiet day and a busy one can sit in the same table without the busy one dominating every average.
 *
 * ACROSS MARKETS. One market's table is a story; 40 markets agreeing is evidence. For every line, hour and touch
 * number the atlas also reports the MEDIAN ACROSS MARKETS and a COUNT - how many of the markets show the pattern -
 * with an exact two-sided binomial p against the 50/50 a no-effect world would give. A count near half the markets
 * is the no-effect answer, however large the per-market numbers look.
 *
 * NOT A TRADE. There is no entry, no stop and no cost here. "went on 0.4 day-ranges" says where price got to, not
 * that it was catchable. The payoff question is answered separately and negatively (scripts/vol-line-payoff).
 *
 * THE ODDS AGAINST THE CLOCK AND THE LINE (added 2026-12-19, owner: "what % from the analysis is the best decision of
 * what actually happened and what time ... a 6% breakout and 5% reversal at 8am reverses but the same % at 3pm breaks
 * out"). A second set of tables scores the engine's three odds against the engine's OWN stored outcome label (`out`,
 * made from 1-minute data - the label the odds were trained to predict, so said-vs-happened is like for like and does
 * not depend on this file's 5-minute re-race):
 *   line, hour                       said vs happened for through / rejected / neither
 *   line_full                        the same on touches that had their whole 4-hour window (a control: a cut-short
 *                                    window pushes an outcome toward "neither")
 *   line_h1 / line_h2                the same before and from SPLIT, so a gap that only lives in one half shows
 *   hour x through-odds band, hour x rejected-odds band, hour x the call (through odds minus rejected odds)
 *   line x the same three, and line x hour
 * The odds are walk-forward (c4_replay.oos: each 6-month block fitted on the 3 years before it), so every gap in these
 * tables is an out-of-sample miss of the engine as it runs, not a fit. A CORRECTION built from them would be fitted on
 * this same window and is untested. Descriptive: nothing here is a trade.
 *
 * HEAT. For a touch that resolved, how far price first went the WRONG way: before a through, the share of the distance
 * to the rejected target it gave back; before a rejection, the share of the distance to the through target it ran.
 * Bars strictly before the resolving bar, on the 5-minute re-race.
 *
 * OUTPUT. atlas.json (headline per market + the across-market tables; small enough for a page to load),
 * markets/<MKT>.json (the full per-market block, loaded on demand), calibration.json (the odds tables pooled over
 * every market, with per-market sign counts) and cal/<MKT>.json (the same tables for one market).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface');
// Full levels win by default. VLA_SRC=slim flips the order, which is how the slim writer was proved to give the
// atlas identical numbers on a market that has both (GOLD, 2026-12-19).
// The slim cache lives outside the OneDrive-synced repo (see u1_levels.py _slim_dir): same default, same override.
const SLIM_DIR = process.env.VTS_SLIM_DIR
  || (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'MacroFXModel', 'replay_levels_slim')
                               : path.join(SURF, 'replay_levels_slim'));
const FULL_DIR = path.join(SURF, 'replay_levels');
const SRCS = process.env.VLA_SRC === 'slim' ? [SLIM_DIR, FULL_DIR] : [FULL_DIR, SLIM_DIR];
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-atlas');
// The 40 CFD markets of the vol term structure book (scripts/vol-term-structure/common.py INSTRUMENTS + REPL).
const ALL = ['EURUSD', 'GBPUSD', 'GOLD', 'NQ', 'USDJPY', 'AUDUSD', 'USDCAD', 'EURGBP', 'GBPJPY', 'SPX500', 'DE30',
  'UK100', 'DOW', 'US2000', 'AUDCAD', 'AUDCHF', 'AUDJPY', 'AUDNZD', 'CADCHF', 'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD',
  'EURCHF', 'EURJPY', 'EURNZD', 'GBPAUD', 'GBPCAD', 'GBPCHF', 'GBPNZD', 'NZDCAD', 'NZDJPY', 'NZDUSD', 'USDCHF',
  'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'];
const WIN = 240, BAR = 5;
const MIN_CELL = 150;      // a per-market cell below this is not carried into an across-market count

const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r3 = v => v == null || !Number.isFinite(v) ? null : Math.round(v * 1000) / 1000;
const med = a => { const f = a.filter(Number.isFinite); return f.length ? r3(q(f, .5)) : null; };

/** exact two-sided binomial p for k of n against 1/2 - so a count is read against chance, not eyeballed. */
function binomP(k, n) {
  if (!n) return null;
  const lg = x => { let s = 0; for (let i = 2; i < x; i++) s += Math.log(i); return s; };
  const pmf = i => Math.exp(lg(n + 1) - lg(i + 1) - lg(n - i + 1) - n * Math.LN2);
  const t = pmf(k) * 1.0000001;
  let p = 0;
  for (let i = 0; i <= n; i++) if (pmf(i) <= t) p += pmf(i);
  return Math.round(Math.min(1, p) * 1000) / 1000;
}

/** Everything price did in the 4 hours after one touch. */
function what(d, e) {
  const b0 = Math.floor(e.t / BAR) + 1, bEnd = Math.min(Math.floor((e.t + WIN) / BAR), d.c.length - 1);
  const b1h = Math.min(Math.floor((e.t + 60) / BAR), d.c.length - 1);
  if (b0 > bEnd) return null;
  const up = e.thr > e.lv ? 1 : -1;                      // the way price was travelling into the line
  const thr = e.thr * 1000, rej = e.rej * 1000, lv = e.lv * 1000;
  let hi = -Infinity, lo = Infinity, at1h = null, atEnd = null, hitT = null, hitR = null, seen = 0;
  let hi1 = -Infinity, lo1 = Infinity;                   // the first hour only: the big-move engine's own window
  let adv = 0, fav = 0, snapT = null, snapR = null;      // the furthest price had gone each way BEFORE the resolving bar
  for (let i = b0; i <= bEnd; i++) {
    const H = d.h[i], L = d.l[i], Cl = d.c[i];
    if (H == null || L == null) continue;                // a missing bar carries no information
    seen++;
    if (H > hi) hi = H;
    if (L < lo) lo = L;
    if (i <= b1h) { if (H > hi1) hi1 = H; if (L < lo1) lo1 = L; }
    if (hitT == null && (up > 0 ? H >= thr : L <= thr)) { hitT = i; snapT = adv; }
    if (hitR == null && (up > 0 ? L <= rej : H >= rej)) { hitR = i; snapR = fav; }
    adv = Math.max(adv, up > 0 ? lv - L : H - lv);       // toward the rejected target
    fav = Math.max(fav, up > 0 ? H - lv : lv - L);       // toward the through target
    if (Cl != null) { atEnd = Cl; if (i <= b1h) at1h = Cl; }
  }
  if (!seen || atEnd == null) return null;
  const wentOn = up > 0 ? (hi - lv) : (lv - lo);         // in the travel direction
  const turned = up > 0 ? (lv - lo) : (hi - lv);         // back the other way
  const first = hitT != null && hitR != null ? (hitT <= hitR ? 'through' : 'rejected') : hitT != null ? 'through' : hitR != null ? 'rejected' : 'neither';
  const mins = first === 'neither' ? null : (Math.min(hitT ?? 1e9, hitR ?? 1e9) * BAR - e.t);
  const span1h = Number.isFinite(hi1) && Number.isFinite(lo1) ? (hi1 - lo1) / 1000 : null;
  const dT = Math.abs(thr - lv), dR = Math.abs(lv - rej);
  const heat = first === 'through' ? (dR > 0 ? Math.min(1, snapT / dR) : null)
             : first === 'rejected' ? (dT > 0 ? Math.min(1, snapR / dT) : null) : null;
  return {
    wentOn: wentOn / 1000, turned: turned / 1000,        // back to % of the open
    on1h: Number.isFinite(hi1) ? (up > 0 ? hi1 - lv : lv - lo1) / 1000 : null,
    span1h,                                              // high-to-low travelled in the hour, direction aside
    net1h: at1h == null ? null : up * (at1h - lv) / 1000,
    net4h: up * (atEnd - lv) / 1000,
    out: first, mins, heat,
    // the session's data stops at 22:00, so a late touch never gets its full 4 hours. Those rows are biased toward
    // "neither" and their resolution times are biased short, because only the quick ones are seen.
    truncated: Math.floor((e.t + WIN) / BAR) > d.c.length - 1,
  };
}

const cell = () => ({ n: 0, cut: 0, said: [0, 0, 0], out: { through: 0, rejected: 0, neither: 0 }, on: [], back: [], net: [], mins: [],
  bsaid: 0, bn: 0, bhit: 0, bon: 0, span1h: [], on1h: [], heatT: [], heatR: [] });
function add(c, e, w, scale) {
  c.n++;
  if (w.truncated) c.cut++;
  for (let k = 0; k < 3; k++) c.said[k] += e.p[k] / 1000;
  c.out[w.out]++;
  c.on.push(w.wentOn / scale); c.back.push(w.turned / scale); c.net.push(w.net4h / scale);
  if (w.mins != null) c.mins.push(w.mins);
  if (w.heat != null) (w.out === 'through' ? c.heatT : c.heatR).push(w.heat);
  if (w.span1h != null) c.span1h.push(w.span1h / scale);
  if (w.on1h != null) c.on1h.push(w.on1h / scale);
  // the big-move-next-hour engine: what it said, and whether the hour actually expanded (bigout, the stored label)
  if (e.big != null) { c.bsaid += e.big / 1000; c.bn++; }
  if (e.bigout != null) { c.bon++; c.bhit += e.bigout; }
}
function fin(c) {
  if (!c.n) return null;
  const pc = k => Math.round(1000 * c.out[k] / c.n) / 10;
  return {
    n: c.n,
    truncated_pct: Math.round(1000 * c.cut / c.n) / 10,
    said_pct: c.said.map(v => Math.round(1000 * v / c.n) / 10),
    happened_pct: { through: pc('through'), rejected: pc('rejected'), neither: pc('neither') },
    went_on: { p25: r3(q(c.on, .25)), median: r3(q(c.on, .5)), p75: r3(q(c.on, .75)), p90: r3(q(c.on, .9)) },
    turned_back: { p25: r3(q(c.back, .25)), median: r3(q(c.back, .5)), p75: r3(q(c.back, .75)), p90: r3(q(c.back, .9)) },
    net_4h: { p25: r3(q(c.net, .25)), median: r3(q(c.net, .5)), p75: r3(q(c.net, .75)) },
    minutes_to_resolve: c.mins.length ? { median: q(c.mins, .5), p75: q(c.mins, .75) } : null,
    // share of the distance to the OTHER target that price covered before it resolved (0 = never looked back)
    heat: { before_through: c.heatT.length ? { n: c.heatT.length, median: r3(q(c.heatT, .5)), p75: r3(q(c.heatT, .75)), p90: r3(q(c.heatT, .9)) } : null,
            before_rejected: c.heatR.length ? { n: c.heatR.length, median: r3(q(c.heatR, .5)), p75: r3(q(c.heatR, .75)), p90: r3(q(c.heatR, .9)) } : null },
    first_hour: { travelled_median: r3(q(c.span1h, .5)), travelled_p90: r3(q(c.span1h, .9)), went_on_median: r3(q(c.on1h, .5)) },
    // the size engine, which is the validated one: its average reading against the share of hours that did expand
    big_move: c.bn ? { n: c.bn, said_pct: Math.round(1000 * c.bsaid / c.bn) / 10,
      scored: c.bon, happened_pct: c.bon ? Math.round(1000 * c.bhit / c.bon) / 10 : null } : null,
  };
}

const NEITHER_BANDS = [[0, 40], [40, 55], [55, 70], [70, 85], [85, 101]];
const LEAN_BANDS = [[0, 10], [10, 20], [20, 30], [30, 45], [45, 101]];
const BIG_BANDS = [[0, 15], [15, 25], [25, 35], [35, 50], [50, 101]];

// ---- the odds against the engine's own stored outcome, cut by line, by clock and by the size of the reading ----
const ODDS_BANDS = [[0, 10], [10, 20], [20, 30], [30, 40], [40, 101]];
const bandKey = v => { const b = ODDS_BANDS.find(([a, z]) => v >= a && v < z); return b ? b.join('-') : null; };
// the call: through odds minus rejected odds, in points. "level" = the two within 3 points of each other.
const CALL_KEYS = ['rej>10', 'rej3-10', 'level', 'thr3-10', 'thr>10'];
const callKey = m => m <= -10 ? CALL_KEYS[0] : m <= -3 ? CALL_KEYS[1] : m < 3 ? CALL_KEYS[2] : m < 10 ? CALL_KEYS[3] : CALL_KEYS[4];
const SPLIT = '2023-11-01';      // about the middle of 2020-10 .. 2026-12
const MIN_GRID = 60;             // a per-market grid cell below this is not carried into an across-market count
const OUTK = { through: 0, rejected: 1, neither: 2 };
const GRIDS = ['line', 'line_full', 'line_h1', 'line_h2', 'hour', 'hour_through', 'hour_rejected', 'hour_call',
  'line_through', 'line_rejected', 'line_call', 'line_hour'];
const gcell = () => ({ n: 0, s: [0, 0, 0], o: [0, 0, 0] });
const r2 = v => Math.round(v * 100) / 100;
const gfin = c => ({ n: c.n, said: c.s.map(v => r2(100 * v / c.n)), happened: c.o.map(v => r2(100 * v / c.n)) });
function gridAdd(G, d, date, e) {
  const k = OUTK[e.out];
  if (k == null) return;
  const hh = String(Math.floor(e.t / 60)).padStart(2, '0');
  const cut = Math.floor((e.t + WIN) / BAR) > d.c.length - 1;
  const tb = bandKey(e.p[0] / 10), rb = bandKey(e.p[1] / 10), ck = callKey((e.p[0] - e.p[1]) / 10);
  const put = (g, key) => { const c = (G[g][key] ??= gcell()); c.n++; for (let i = 0; i < 3; i++) c.s[i] += e.p[i] / 1000; c.o[k]++; };
  put('line', e.line); if (!cut) put('line_full', e.line); put(date < SPLIT ? 'line_h1' : 'line_h2', e.line);
  put('hour', hh); put('line_hour', e.line + '|' + hh);
  if (tb) { put('hour_through', hh + '|' + tb); put('line_through', e.line + '|' + tb); }
  if (rb) { put('hour_rejected', hh + '|' + rb); put('line_rejected', e.line + '|' + rb); }
  put('hour_call', hh + '|' + ck); put('line_call', e.line + '|' + ck);
}
const RAW = {};                  // market -> its raw grids, for the pooled tables

/** every <MK>_<YEAR>.json across both source directories, newest source winning on a clash */
function files(MK) {
  const re = new RegExp('^' + MK + '_20\\d\\d\\.json$'), seen = new Map();
  for (const dir of SRCS) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(x => re.test(x))) if (!seen.has(f)) seen.set(f, path.join(dir, f));
  }
  return [...seen.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v);
}

function market(MK) {
  const fs_ = files(MK);
  if (!fs_.length) return null;
  const B = { line: {}, hour: {}, touch: {}, neither: {}, lean: {}, big: {}, both_low: cell(), all: cell() };
  const G = Object.fromEntries(GRIDS.map(g => [g, {}]));
  let evN = 0, used = 0, days = 0;
  for (const f of fs_) {
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [date, d] of Object.entries(J.days)) {
      const scale = d.lines?.hl_p50;                     // the day's own expected range, as the unit
      if (!(scale > 0)) continue;
      days++;
      for (const e of (d.ev || [])) {
        if (e.kind !== 'level' || !Array.isArray(e.p)) continue;
        evN++;
        gridAdd(G, d, date, e);
        const w = what(d, e);
        if (!w) continue;
        used++;
        add(B.all, e, w, scale);
        add(B.line[e.line] ??= cell(), e, w, scale);
        add(B.hour[String(Math.floor(e.t / 60)).padStart(2, '0')] ??= cell(), e, w, scale);
        add(B.touch[Math.min(e.n, 4)] ??= cell(), e, w, scale);
        const nb = NEITHER_BANDS.findIndex(([a, b]) => e.p[2] / 10 >= a && e.p[2] / 10 < b);
        if (nb >= 0) add(B.neither[NEITHER_BANDS[nb].join('-')] ??= cell(), e, w, scale);
        const lean = Math.max(e.p[0], e.p[1]) / 10;
        const lb = LEAN_BANDS.findIndex(([a, b]) => lean >= a && lean < b);
        if (lb >= 0) add(B.lean[LEAN_BANDS[lb].join('-')] ??= cell(), e, w, scale);
        if (e.big != null) {
          const gb = BIG_BANDS.findIndex(([a, b]) => e.big / 10 >= a && e.big / 10 < b);
          if (gb >= 0) add(B.big[BIG_BANDS[gb].join('-')] ??= cell(), e, w, scale);
        }
        if (e.p[0] <= 60 && e.p[1] <= 60) add(B.both_low, e, w, scale);   // the "3% and 5%" case
      }
    }
  }
  if (!B.all.n) return null;
  RAW[MK] = G;
  const pack = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fin(v)]).filter(([, v]) => v));
  return { market: MK, days, events: evN, measured: used, all: fin(B.all),
    by_line: pack(B.line), by_hour: pack(B.hour),
    by_touch: Object.fromEntries(Object.entries(B.touch).map(([k, v]) => [k === '4' ? '4+' : k, fin(v)])),
    by_neither_band: pack(B.neither), by_lean_band: pack(B.lean), by_big_move_band: pack(B.big),
    both_readings_under_6pct: fin(B.both_low) };
}

/** median across markets + a count against chance, for one slice of the per-market blocks */
function across(blocks, slice, keys) {
  const out = {};
  for (const k of keys) {
    const cells = blocks.map(b => b[slice]?.[k]).filter(c => c && c.n >= MIN_CELL);
    if (cells.length < 5) continue;
    const onBeatsBack = cells.filter(c => c.went_on.median > c.turned_back.median).length;
    out[k] = {
      markets: cells.length,
      touches: cells.reduce((s, c) => s + c.n, 0),
      went_on_median: med(cells.map(c => c.went_on.median)),
      turned_back_median: med(cells.map(c => c.turned_back.median)),
      neither_pct_median: med(cells.map(c => c.happened_pct.neither)),
      said_neither_pct_median: med(cells.map(c => c.said_pct[2])),
      minutes_median: med(cells.map(c => c.minutes_to_resolve?.median)),
      hour1_travelled_median: med(cells.map(c => c.first_hour?.travelled_median)),
      big_said_pct_median: med(cells.map(c => c.big_move?.said_pct)),
      big_happened_pct_median: med(cells.map(c => c.big_move?.happened_pct)),
      truncated_pct_median: med(cells.map(c => c.truncated_pct)),
      heat_before_through_median: med(cells.map(c => c.heat?.before_through?.median)),
      heat_before_through_p90: med(cells.map(c => c.heat?.before_through?.p90)),
      heat_before_rejected_median: med(cells.map(c => c.heat?.before_rejected?.median)),
      heat_before_rejected_p90: med(cells.map(c => c.heat?.before_rejected?.p90)),
      // how many markets run further ON than BACK. Under symmetry this is about half of them. The COUNT answers
      // "is there a lean"; the MEDIAN GAP answers "is it worth anything" - a sign test on 0.001-sized differences
      // can clear chance and still mean nothing, so both are reported and the page must quote both.
      markets_went_on_further: onBeatsBack,
      p_vs_half: binomP(onBeatsBack, cells.length),
      on_minus_back_median: med(cells.map(c => c.went_on.median - c.turned_back.median)),
    };
  }
  return out;
}

const want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const blocks = [];
fs.mkdirSync(path.join(OUT, 'markets'), { recursive: true });
for (const MK of want) {
  const b = market(MK);
  if (!b) { console.log(MK.padEnd(10), 'no replay levels on disk - skipped'); continue; }
  fs.writeFileSync(path.join(OUT, 'markets', MK + '.json'), JSON.stringify(b, null, 1));
  blocks.push(b);
  console.log(MK.padEnd(10), 'touches', String(b.measured).padStart(6), '| went on (median, day-ranges)',
    String(b.all.went_on.median).padEnd(6), '| turned back', String(b.all.turned_back.median).padEnd(6),
    '| neither', b.all.happened_pct.neither + '%');
}
if (!blocks.length) { console.error('nothing built'); process.exit(1); }

const lineKeys = [...new Set(blocks.flatMap(b => Object.keys(b.by_line)))].sort();
const hourKeys = [...new Set(blocks.flatMap(b => Object.keys(b.by_hour)))].sort();
const onBack = blocks.filter(b => b.all.went_on.median > b.all.turned_back.median).length;
// does a 4th+ touch run further than a 1st? Counted per market, so NQ cannot carry it alone.
const retouch = blocks.filter(b => b.by_touch['4+'] && b.by_touch['1'] && b.by_touch['4+'].n >= MIN_CELL && b.by_touch['1'].n >= MIN_CELL);
const retouchFurther = retouch.filter(b => b.by_touch['4+'].went_on.median > b.by_touch['1'].went_on.median).length;
const retouchSlower = retouch.filter(b => (b.by_touch['4+'].minutes_to_resolve?.median ?? -1) > (b.by_touch['1'].minutes_to_resolve?.median ?? 1e9)).length;

const index = {
  built: new Date().toISOString(), window_min: WIN, min_cell: MIN_CELL,
  note: 'What price did after each vol-line touch, by what the engine said. Distances are in DAY-RANGE UNITS (the '
      + "day's own forecast high-low width) unless a key says pct. No entry, no stop, no cost: this is price action, "
      + 'not a trade. Counts of markets carry an exact two-sided binomial p against 50/50.',
  markets_built: blocks.length,
  markets_missing: want.filter(m => !blocks.some(b => b.market === m)),
  totals: { touches: blocks.reduce((s, b) => s + b.measured, 0), days: blocks.reduce((s, b) => s + b.days, 0) },
  headline: blocks.map(b => ({
    market: b.market, touches: b.measured, days: b.days,
    went_on: b.all.went_on.median, turned_back: b.all.turned_back.median,
    neither_pct: b.all.happened_pct.neither, said_neither_pct: b.all.said_pct[2],
    minutes: b.all.minutes_to_resolve?.median ?? null,
    low_read_went_on: b.both_readings_under_6pct?.went_on.median ?? null,
    low_read_neither_pct: b.both_readings_under_6pct?.happened_pct.neither ?? null,
    low_read_n: b.both_readings_under_6pct?.n ?? 0,
    big_said_pct: b.all.big_move?.said_pct ?? null, big_happened_pct: b.all.big_move?.happened_pct ?? null,
    hour1_travelled: b.all.first_hour?.travelled_median ?? null,
  })).sort((a, b) => b.touches - a.touches),
  symmetry: { markets: blocks.length, markets_went_on_further: onBack, p_vs_half: binomP(onBack, blocks.length),
    on_minus_back_median: med(blocks.map(b => b.all.went_on.median - b.all.turned_back.median)),
    typical_went_on: med(blocks.map(b => b.all.went_on.median)) },
  retouch: { markets: retouch.length, further_than_first: retouchFurther, p_vs_half: binomP(retouchFurther, retouch.length),
    slower_than_first: retouchSlower, p_slower_vs_half: binomP(retouchSlower, retouch.length),
    // the size of each, so a count that clears chance cannot be read as a big effect
    went_on_delta_median: med(retouch.map(b => b.by_touch['4+'].went_on.median - b.by_touch['1'].went_on.median)),
    minutes_delta_median: med(retouch.map(b => (b.by_touch['4+'].minutes_to_resolve?.median ?? NaN) - (b.by_touch['1'].minutes_to_resolve?.median ?? NaN))),
    neither_delta_median: med(retouch.map(b => b.by_touch['4+'].happened_pct.neither - b.by_touch['1'].happened_pct.neither)) },
  across_markets: {
    by_line: across(blocks, 'by_line', lineKeys),
    by_hour: across(blocks, 'by_hour', hourKeys),
    by_touch: across(blocks, 'by_touch', ['1', '2', '3', '4+']),
    by_neither_band: across(blocks, 'by_neither_band', NEITHER_BANDS.map(b => b.join('-'))),
    by_lean_band: across(blocks, 'by_lean_band', LEAN_BANDS.map(b => b.join('-'))),
    by_big_move_band: across(blocks, 'by_big_move_band', BIG_BANDS.map(b => b.join('-'))),
  },
};
fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify(index, null, 1));

// ---- calibration.json + cal/<MKT>.json: the odds tables. Compact JSON: about 800 cells a market.
const calMeta = { built: index.built, window_min: WIN, split: SPLIT, min_grid: MIN_GRID, odds_bands: ODDS_BANDS.map(b => b.join('-')),
  call_keys: CALL_KEYS, outcomes: ['through', 'rejected', 'neither'],
  note: 'said / happened are % of touches, [through, rejected, neither], scored on the stored 1-minute outcome label. '
      + 'Odds are walk-forward, so a gap is an out-of-sample miss. gap = said minus happened.' };
fs.mkdirSync(path.join(OUT, 'cal'), { recursive: true });
for (const [MK, G] of Object.entries(RAW)) {
  const o = { market: MK, ...calMeta };
  for (const g of GRIDS) o[g] = Object.fromEntries(Object.entries(G[g]).map(([k, c]) => [k, gfin(c)]));
  fs.writeFileSync(path.join(OUT, 'cal', MK + '.json'), JSON.stringify(o));
}
const pooled = { markets: Object.keys(RAW).length, ...calMeta };
for (const g of GRIDS) {
  const keys = [...new Set(Object.values(RAW).flatMap(G => Object.keys(G[g])))].sort();
  pooled[g] = {};
  for (const key of keys) {
    const tot = gcell(), per = [];
    for (const G of Object.values(RAW)) {
      const c = G[g][key];
      if (!c) continue;
      tot.n += c.n; for (let i = 0; i < 3; i++) { tot.s[i] += c.s[i]; tot.o[i] += c.o[i]; }
      if (c.n >= MIN_GRID) per.push(c);
    }
    // per outcome: in how many markets did the engine say MORE than happened, against 50/50, and the median gap
    const sign = [0, 1, 2].map(i => {
      const gaps = per.map(c => 100 * (c.s[i] - c.o[i]) / c.n), over = gaps.filter(x => x > 0).length;
      return { markets: per.length, over, p: binomP(over, per.length), median_gap: gaps.length ? r2(q(gaps, .5)) : null };
    });
    pooled[g][key] = { ...gfin(tot), sign };
  }
}
fs.writeFileSync(path.join(OUT, 'calibration.json'), JSON.stringify(pooled));
console.log('\n' + blocks.length + ' markets, ' + index.totals.touches + ' touches');
console.log('ran further ON than BACK:', onBack, 'of', blocks.length, 'markets  p=' + index.symmetry.p_vs_half);
console.log('  median gap on-back:', index.symmetry.on_minus_back_median, 'day-ranges, against a typical run of',
  index.symmetry.typical_went_on);
console.log('4th+ touch runs further than 1st:', retouchFurther, 'of', retouch.length, ' p=' + index.retouch.p_vs_half,
  ' median gap', index.retouch.went_on_delta_median, 'day-ranges');
console.log('4th+ touch resolves slower than 1st:', retouchSlower, 'of', retouch.length, ' p=' + index.retouch.p_slower_vs_half);
console.log('wrote', path.join(OUT, 'atlas.json'), '+ markets/<MKT>.json');
