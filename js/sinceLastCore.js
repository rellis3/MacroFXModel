/**
 * "Since you last looked" (Desk Terminal, preview): the pure part. Compares two saved CORE snapshots of the terminal (js/deskSnapshot.js, one a little before the moment the owner last
 * looked, one the latest) and writes what moved as ranked, plain sentences: the stress lights, the risk flags and VIX, the currency strength leaders, the Fed path's next meeting, the growth
 * and inflation regime, central-bank statements, the curve, the vol gauges, the term premium, the wider market state, feeds that went missing, and the releases that printed in between
 * (from the Release Reaction record, with the move in the 30 minutes after against that kind's typical size).
 *
 * It DESCRIBES what changed. It never says what the change means for direction (the Evidence Book has no validated direction rule for any of these), and every point is point in time:
 * each side is the saved record as it was published then, nothing is rebuilt. No model call.
 */
import { ordinal } from './terminal/ordinal.js';
import { zonedEpoch } from './yieldLegs.js';
import { listReleases, unitFor, familyLabel, marketLabel, niceDay, hhmm, fin } from './eventReplayCore.js';

/** The snapshot sections this comparison needs (the `fields` of /api/desk-snapshots). */
export const FIELDS = ['stress', 'risk', 'strength', 'fed', 'regime', 'cb', 'curve', 'vol', 'termprem', 'market'];

// the gauges' codes in words (site review 1 Jan 2027: "MOVE went from 71 to 84")
const GAUGE = { VIX: 'Fear in US shares (VIX)', VVIX: 'Nerves about the fear gauge itself (VVIX)', MOVE: 'Fear in US bonds (MOVE)', OVX: 'Fear in oil (OVX)', GVZ: 'Fear in gold (GVZ)' };
const SLOPE = { '2s10s': 'two- and ten-year US yields', '5s30s': 'five- and thirty-year US yields', '3m10y': 'three-month and ten-year US yields' };
const LEVEL = { ok: 0, calm: 0, watch: 1, stress: 2 };   // the overall light says 'calm' where a tile says 'ok' (js/marketBoards.js worldStress)
const TILE = { risk: 'Risk flags', credit: 'Credit', funding: 'Dollar funding', em: 'EM carry', liquidity: 'Fed liquidity', tp: 'Term premium', cycle: 'Global rate cycle', basis: 'Borrowing dollars abroad' };
const FLAG = { vix_level: 'VIX level', vix_term: 'VIX term structure', hy_speed: 'the speed of the high-yield spread', jpy_bid: 'the yen bid', evz_stress: 'euro vol stress', stock_bond_corr: 'the correlation of stocks with bond prices' };
const BANK = { fomc: 'the Fed', ecb: 'the ECB', boe: 'the Bank of England', boj: 'the Bank of Japan', boc: 'the Bank of Canada', rba: 'the RBA', rbnz: 'the RBNZ', snb: 'the SNB' };
const SPAN = { '1H': '1-hour', '4H': '4-hour', '1D': '1-day', '1W': '1-week' };
const CN = { USD: 'The dollar', EUR: 'The euro', GBP: 'The pound', JPY: 'The yen', AUD: 'The Australian dollar', NZD: 'The New Zealand dollar', CAD: 'The Canadian dollar', CHF: 'The Swiss franc' };
/** A strength score in words: inside half a typical move is flat; past two it is a strong move. */
const pace = (v, past = false) => `${past ? 'had' : 'has'} ${Math.abs(v) < 0.5 ? 'hardly moved' : `${v > 0 ? 'risen' : 'fallen'}${Math.abs(v) >= 2 ? ' strongly' : ''}`}`;
const WINDOW = { '1H': 'the last hour', '4H': 'the last four hours', '1D': 'the last day', '1W': 'the last week' };
const word = l => (l === 2 ? 'stress' : l === 1 ? 'watch' : 'OK');
const overallWord = v => (v === 'calm' ? 'calm' : word(LEVEL[v]));
// a gap is { id, why } since the store keeps the reason, and a plain string in the first points; a section carried from its last good read is not missing
const gapId = g => (typeof g === 'string' ? g : g && !g.carried ? g.id ?? null : null);
const GAP_NAME = { stress: 'world stress', risk: 'risk flags', strength: 'currency strength', fed: 'Fed path', regime: 'regime board', cb: 'central bank statements', curve: 'yield curve', vol: 'volatility gauges', termprem: 'term premium', market: 'wider market' };
const sg = (v, d = 1) => (fin(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}` : '–');
const num = v => (fin(v) ? v : null);

/** The point of `points` (ascending or not) that was in force at `ts`: the latest at or before it; if all are later, the earliest (and `early` is true). */
export function pickPoint(points, ts) {
  const ok = (points ?? []).filter(p => p && fin(p.ts) && p.d).sort((a, b) => a.ts - b.ts); if (!ok.length) return null;
  const before = ok.filter(p => p.ts <= ts); return before.length ? { point: before.at(-1), early: false } : { point: ok[0], early: true };
}

/** Today's issue of the desk's morning call, 06:45 London, in ms; null at the weekend, in the first 15 minutes after it, or when it is more than 20 hours old. The call itself never changes during the day (it is the scored record); this only lets the card list what moved AFTER it. */
export function issueFrom(now, bookAtMs = null) {
  const day = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), dow = new Date(`${day}T12:00:00Z`).getUTCDay();
  if (dow === 0 || dow === 6) return null;
  // the book's own publication time when the page has it and it is today's (review 2026-11-27: "06:45" beside a book stamped 06:53)
  const bookDay = fin(bookAtMs) ? new Date(bookAtMs).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) : null;
  const ms = bookDay === day ? bookAtMs : zonedEpoch(day, 6, 45, 'Europe/London') * 1000, age = now - ms;
  return age >= 15 * 60e3 && age < 20 * 3600e3 ? ms : null;
}

/** The ranges the card offers: label, and the start time for a given "now". `lastLook` is the stored time of the previous visit (ms) or null. */
export function ranges(now, lastLook, bookAtMs = null) {
  const out = [];
  if (fin(lastLook) && now - lastLook >= 10 * 60e3) out.push({ id: 'last', label: `Since your last visit (${ago(now - lastLook)} ago)`, from: lastLook });
  const issue = issueFrom(now, bookAtMs), hhmm = new Date(issue ?? 0).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
  if (issue != null) out.push({ id: 'issue', label: `Since this morning's book (${hhmm} London, ${ago(now - issue)} ago)`, from: issue });
  out.push({ id: '1h', label: 'Last hour', from: now - 3600e3 }, { id: '4h', label: 'Last 4 hours', from: now - 4 * 3600e3 }, { id: '24h', label: 'Last 24 hours', from: now - 24 * 3600e3 });
  return out;
}
export const ago = ms => { const m = Math.round(ms / 60e3); return m < 90 ? `${m} min` : m < 36 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };

/** All the changes between two CORE points as { kind, key, weight, title, detail }, unsorted. `ctx.printed` are Release Reaction rows that printed between them, `ctx.rows` the whole record (for units). */
export function compare(a, b, ctx = {}) {
  const out = [], A = a?.d ?? {}, B = b?.d ?? {}, push = (kind, key, weight, title, detail = '') => out.push({ kind, key, weight, title, detail });
  // the stress lights
  if (A.stress && B.stress) {
    const la = LEVEL[A.stress.overall], lb = LEVEL[B.stress.overall];
    if (la != null && lb != null && la !== lb) push('stress', 'overall', 7 + (lb > la ? 1 : 0), `World stress went from ${overallWord(A.stress.overall)} to ${overallWord(B.stress.overall)}`, `score ${A.stress.score ?? '?'} to ${B.stress.score ?? '?'}`);
    for (const k of new Set([...Object.keys(A.stress.tiles ?? {}), ...Object.keys(B.stress.tiles ?? {})])) {
      const x = LEVEL[A.stress.tiles?.[k]], y = LEVEL[B.stress.tiles?.[k]]; if (x == null || y == null || x === y) continue;
      push('stress', `tile-${k}`, 4 + (y > x ? 1.5 : 0), `${TILE[k] ?? k} went from ${word(x)} to ${word(y)}`, y > x ? 'more strain than before' : 'less strain than before');
    }
  }
  // the risk flags and VIX
  if (A.risk && B.risk) {
    for (const k of new Set([...Object.keys(A.risk.flags ?? {}), ...Object.keys(B.risk.flags ?? {})])) {
      const x = A.risk.flags?.[k], y = B.risk.flags?.[k]; if (!x || !y || x[0] === y[0]) continue;
      push('risk', `flag-${k}`, 6, `${FLAG[k] ? FLAG[k][0].toUpperCase() + FLAG[k].slice(1) : k} flag turned ${y[0] ? 'on' : 'off'}`, `reading ${x[1] ?? '–'} to ${y[1] ?? '–'}`);
    }
    const va = A.risk.flags?.vix_level?.[1], vb = B.risk.flags?.vix_level?.[1];
    if (fin(va) && fin(vb) && Math.abs(vb - va) >= 1) push('risk', 'vix', 3 + Math.abs(vb - va) * 0.6, `VIX ${vb > va ? 'rose' : 'fell'} from ${va} to ${vb}`);
    if (A.risk.level && B.risk.level && A.risk.level !== B.risk.level) push('risk', 'level', 6, `The risk-flag level went from ${A.risk.level.toLowerCase()} to ${B.risk.level.toLowerCase()}`, `${A.risk.active ?? '?'} to ${B.risk.active ?? '?'} of ${B.risk.available ?? '?'} flags on`);
  }
  // currency strength
  if (A.strength?.h && B.strength?.h) {
    // on a shut day "the last four hours" are the hours before the close, not hours anybody traded: only the day is compared (1 Jan 2027)
    for (const w of ctx.shut ? ['1D'] : ['4H', '1D']) {
      const x = A.strength.h[w], y = B.strength.h[w]; if (!x?.s || !y?.s) continue;
      // a new leader or laggard is said only when its gap to the next currency clears the noise floor (2026-12-22): inside it the order flips on noise. A
      // stored snapshot holds no 5-minute bars to measure the floor, so it is the core's stated constant (js/core/ccyStrength.js NOISE_FALLBACK, 0.25).
      const ord = Object.entries(y.s).filter(([, v]) => fin(v)).sort((a, b) => b[1] - a[1]), FLOOR = 0.25;
      const topClear = ord.length < 2 || ord[0][1] - ord[1][1] > FLOOR, botClear = ord.length < 2 || ord.at(-2)[1] - ord.at(-1)[1] > FLOOR;
      if (x.lead && y.lead && x.lead !== y.lead && topClear) push('strength', `lead-${w}`, 4, `${y.lead} now leads ${WINDOW[w]}`, `${x.lead} did before; ${y.lag} is last (spread ${y.spread ?? '–'} typical moves)`);
      if (x.lag && y.lag && x.lag !== y.lag && botClear) push('strength', `lag-${w}`, 3, `${y.lag} is now the weakest over ${WINDOW[w]}`, `it was ${x.lag}. A rolling window ending now: not "today" (the Overview's tile counts from 00:00 London) and not the desk's read (an opinion from the morning run)`);
      // the score is a rolling window's strength read twice (then and now), not a move over that window (review 2026-11-27: "NZD moved +3.8σ over
      // the last four hours" compared the 4H score at 06:42 with the 4H score now)
      for (const c of Object.keys(y.s)) { const d = (y.s[c] ?? NaN) - (x.s[c] ?? NaN); if (fin(d) && Math.abs(d) >= 1.2) push('strength', `${w}-${c}`, 2 + Math.abs(d), `${CN[c] ?? c} ${pace(y.s[c])} over ${WINDOW[w]}.${Math.sign(y.s[c]) === Math.sign(x.s[c]) && Math.abs(x.s[c]) >= 0.95 && Math.abs(y.s[c]) >= 0.95 ? ` That is ${Math.abs(y.s[c]) > Math.abs(x.s[c]) ? 'faster' : 'slower'} than before, when it ${pace(x.s[c], true)}` : ` Before that it ${pace(x.s[c], true)}`}`, `${sg(x.s[c])}× then, ${sg(y.s[c])}× now: its move against the other seven currencies over ${WINDOW[w]}, in typical moves of that length`); }
    }
  }
  // the Fed path's next meeting
  // two records on different sources (the core Fed path from 2026-12-03, src 'core'; the second fed funds pull before it) are not compared
  const sameSrc = (A.fed?.src ?? 'zq') === (B.fed?.src ?? 'zq');
  const fa = sameSrc ? A.fed?.meetings?.[0] : null, fb = sameSrc ? B.fed?.meetings?.[0] : null;
  if (fa && fb && fa[0] === fb[0] && fin(fa[2]) && fin(fb[2]) && Math.abs(fb[2] - fa[2]) >= 5) push('fed', 'fed', 5 + Math.min(3, Math.abs(fb[2] - fa[2]) / 8), `The Fed path's chance of a move at ${fb[0]} went from ${fa[2]}% to ${fb[2]}%`, `priced, not forecast: the futures-implied move is ${sg(fb[1])} bp`);
  // the regime
  if (A.regime && B.regime) {
    // only two reads made from the same inputs are compared: a point saved before 2026-12-25 does not say which it used, and the swap of inputs read as a regime change
    if (A.regime.qBasis && A.regime.qBasis === B.regime.qBasis && A.regime.quadrant && B.regime.quadrant && A.regime.quadrant !== B.regime.quadrant) push('regime', 'quad', 6, `The growth and inflation regime went from ${A.regime.qName ?? A.regime.quadrant} to ${B.regime.qName ?? B.regime.quadrant}`);
    if (A.regime.corr?.state && B.regime.corr?.state && A.regime.corr.state !== B.regime.corr.state) push('regime', 'corr', 4, `Correlation between markets went from ${A.regime.corr.state.toLowerCase()} to ${B.regime.corr.state.toLowerCase()}`);
  }
  // central-bank statements
  for (const k of new Set([...Object.keys(A.cb ?? {}), ...Object.keys(B.cb ?? {})])) {
    const x = A.cb?.[k], y = B.cb?.[k]; if (!x || !y) continue;
    if (x.date !== y.date) push('cb', `cb-${k}`, 5.5, `${(BANK[k] ?? k.toUpperCase())[0].toUpperCase() + (BANK[k] ?? k.toUpperCase()).slice(1)}: a newer statement (${y.date}) has been read`, `tone ${String(y.regime ?? '?').toLowerCase()}, score ${y.score ?? '?'}${fin(y.delta) ? ` (${sg(y.delta, 2)} on the previous one)` : ''}`);
    else if (x.regime !== y.regime) push('cb', `cbr-${k}`, 4, `${(BANK[k] ?? k)} tone read changed from ${String(x.regime).toLowerCase()} to ${String(y.regime).toLowerCase()}`);
  }
  // the curve
  if (A.curve?.slopes && B.curve?.slopes) for (const k of Object.keys(B.curve.slopes)) {
    const x = A.curve.slopes[k]?.[0], y = B.curve.slopes[k]?.[0]; if (fin(x) && fin(y) && Math.abs(y - x) >= 4) push('curve', `curve-${k}`, 3 + Math.abs(y - x) / 4, `The gap between ${SLOPE[k] ?? `${k}`} ${y > x ? 'widened' : 'narrowed'} by ${(Math.abs(y - x) / 100).toFixed(2)} points`, `${(x / 100).toFixed(2)} to ${(y / 100).toFixed(2)} points`);
  }
  // the vol gauges (only where the gauge's own data date moved, so a stale one is not a change)
  if (A.vol?.gauges && B.vol?.gauges) for (const k of Object.keys(B.vol.gauges)) {
    if (k === 'VIX' && out.some(x => x.key === 'vix')) continue;   // the risk read above already said the VIX moved
    const x = A.vol.gauges[k], y = B.vol.gauges[k]; if (!x || !y || x[3] === y[3]) continue;
    const dp = (y[1] ?? NaN) - (x[1] ?? NaN); if (fin(dp) && Math.abs(dp) >= 10) push('vol', `vol-${k}`, 3 + Math.abs(dp) / 10, `${GAUGE[k] ?? k} ${y[0] > x[0] ? 'rose' : 'fell'} from ${x[0]} to ${y[0]}`, `${ordinal(x[1])} to ${ordinal(y[1])} out of 100 against its own five years, where 100 is the highest`);
  }
  if (A.termprem && B.termprem && fin(A.termprem.value) && fin(B.termprem.value) && Math.abs(B.termprem.value - A.termprem.value) >= 0.04) push('termprem', 'tp', 2.5, `The term premium moved from ${A.termprem.value}% to ${B.termprem.value}%`);
  if (A.market && B.market && A.market.name && B.market.name && A.market.name !== B.market.name) push('market', 'mkt', 4, `The wider-market state went from ${A.market.name} to ${B.market.name}`);
  // feeds that went missing or came back
  const ga = new Set((a?.gaps ?? []).map(gapId).filter(Boolean)), gb = new Set((b?.gaps ?? []).map(gapId).filter(Boolean)), gn = g => GAP_NAME[g] ?? g;
  for (const g of gb) if (!ga.has(g)) push('feed', `gap-${g}`, 0.5, `The latest saved snapshot has no ${gn(g)} reading`, 'so it could not be compared; the board itself may still be working');
  for (const g of ga) if (!gb.has(g)) push('feed', `back-${g}`, 1, `The saved snapshots hold a ${gn(g)} reading again`);
  // releases that printed in between, with the move in the 30 minutes after
  for (const r of ctx.printed ?? []) {
    const mk = r.family === 'BOE' ? 'gbpusd' : r.family === 'BOJ' ? 'usdjpy' : r.family === 'ECB' ? 'eurusd' : 'nq', m = num(r.M?.[mk]?.m30), u = unitFor(ctx.rows ?? [], r.family, mk);
    const surprise = fin(r.actual) && fin(r.consensus) ? `${r.actual} against ${r.consensus} expected${fin(r.surprise) ? ` (${r.surprise > 0 ? '+' : ''}${r.surprise})` : ''}` : 'no stored consensus';
    push('release', `rel-${r.id}`, 9, `${familyLabel(r.family)} printed at ${fmtHm(Date.parse(r.t))} London: ${r.name}`, `${surprise}${m != null ? `; ${marketLabel(mk)} moved ${sg(m, 2)}% in the next 30 minutes${u ? ` (a typical reaction to this kind of release is ${u.toFixed(2)}%)` : ''}` : ''}`);
  }
  return out;
}

/** The ranked list, at most `n`. Currency strength is a rolling score that always moves, so it takes at most `strengthMax` rows and cannot fill the list. */
export function rank(items, n = 14, { strengthMax = 3 } = {}) {
  let s = 0;
  return [...items].sort((x, y) => y.weight - x.weight).filter(x => x.kind !== 'strength' || ++s <= strengthMax).slice(0, n);
}

/** The releases (Release Reaction rows) that printed after `fromMs` and up to `toMs`. */
export function printedBetween(rows, fromMs, toMs) { return listReleases(rows, toMs).filter(r => Date.parse(r.t) > fromMs && Date.parse(r.t) <= toMs); }

// London time, as every other clock on the page (2026-12-29: this card alone printed UTC, and its span line said "06:49 UTC" under a button reading "06:52 London")
const fmtT = ms => new Date(ms).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) + ' London';
function fmtHm(ms) { return Number.isFinite(ms) ? new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : '–'; }
/** One sentence about what was compared, honest about an early start. */
export function spanText(a, b, early, n) {
  const t = `${fmtT(a.ts)} to ${fmtT(b.ts)} (${ago(b.ts - a.ts)})`;
  return `Compared: the saved snapshot of ${t}. A snapshot is saved every few minutes, so the start is the last one at or before the time on the button. ${early ? `The saved record only begins ${fmtT(a.ts)}, so the comparison starts there. ` : ''}${n} snapshot${n === 1 ? '' : 's'} held for the span. Each side is the record as it was published then.`;
}

/** The context line for an empty result, so "nothing moved" is not read as "nothing was checked". */
export function quietText(a, b) {
  const checked = FIELDS.filter(f => a?.d?.[f] && b?.d?.[f]);
  return `Nothing moved past this card's set cut-offs across ${checked.length} of ${FIELDS.length} sections checked (${checked.map(f => GAP_NAME[f] ?? f).join(', ')}). Prices of gold, oil, stocks and bonds are not among them: What moved and why, below, and Overnight on Today carry those.`;
}
