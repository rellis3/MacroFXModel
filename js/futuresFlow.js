/**
 * Futures flow on the live gamma chart (owner, 2027-01-01): futures bought against sold at each price, and the net through the day, as an on/off layer.
 * One piece of code for the Desk Terminal's Options tab (js/terminal/gammaLivePanel.js) and OI Lab v2 (oi-dashboard-v2.html).
 *
 * Data: /api/footprint/day?view=flow (js/footprintCore.js flowSummary of the NinjaTrader recorder's day). The chart is in CFD prices, so futures prices are moved
 * on to it by the median ratio of the two at the same minutes. 6J, 6C and 6S are quoted the other way up from USD/JPY, USD/CAD and USD/CHF: their prices are
 * turned over and the sides swapped (buying yen futures is selling USD/JPY).
 *
 * CONTEXT ONLY. Tests: buying against selling did not predict the next 5 or 15 minutes (Evidence Book: orderflow-lead, orderflow-lead-aggressor). Flow read at an
 * option strike is untested (forge/FOOTPRINT_AT_STRIKE_PREREG.md).
 */
export const FLOW_ROOT = { 'XAU/USD': 'GC', 'XAG/USD': 'SI', 'XCU/USD': 'HG', WTICO_USD: 'CL', NATGAS_USD: 'NG', NAS100_USD: 'NQ', SPX500_USD: 'ES', US2000_USD: 'RTY', US30_USD: 'YM',
  'EUR/USD': '6E', 'GBP/USD': '6B', 'AUD/USD': '6A', 'USD/JPY': '6J', 'USD/CAD': '6C', 'USD/CHF': '6S' };
const TURNED = new Set(['USD/JPY', 'USD/CAD', 'USD/CHF']);
export const BOUGHT = '79,209,197', SOLD = '240,176,74';
const MONO = 'ui-monospace,Consolas,monospace', fin = Number.isFinite;
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

/**
 * flow = the route's answer, candles = the chart's own rows [{ time, close }] in ascending order.
 * -> { rows: [{ lo, hi, p, buy, sell }], strip: [{ time, net }], buy, sell, ratio, matched } in the chart's prices, or null when no minute of the two can be matched.
 */
export function alignFlow(sym, flow, candles) {
  if (!flow?.bars?.length || !flow.rows?.length || !(candles?.length > 1)) return null;
  const turn = TURNED.has(sym), t0 = Date.parse(`${flow.day}T00:00:00Z`) / 1000, len = flow.base * 60;
  const endClose = new Map(flow.bars.map(b => [t0 + b[0] * 60 + len, b[3]]));
  const r = []; // a candle closes when the next one opens; a gap (weekend, daily break) is not a close to compare with, and the newest candle is still forming
  const bar = Math.min(...candles.slice(1).map((c, i) => c.time - candles[i].time));
  for (let i = 0; i < candles.length - 1; i++) { const f = endClose.get(candles[i].time + bar); if (f > 0) r.push(turn ? candles[i].close * f : candles[i].close / f); }
  const k = median(r); if (!(k > 0)) return null;
  const px = f => (turn ? k / f : f * k), sides = (s, b) => (turn ? { buy: s, sell: b } : { buy: b, sell: s });
  const rows = flow.rows.map(([p, s, b]) => { const a = px(p), z = px(p + flow.step); return { lo: Math.min(a, z), hi: Math.max(a, z), p: (a + z) / 2, ...sides(s, b) }; });
  const net = new Map(); let i = 0;
  for (const [m, s, b] of flow.bars) {
    const t = t0 + m * 60; if (t < candles[0].time) continue;
    while (i < candles.length - 1 && candles[i + 1].time <= t) i++;
    if (t >= candles[i].time + bar) continue;                       // futures trade while the CFD is shut: no candle to stand under
    const x = sides(s, b); net.set(candles[i].time, (net.get(candles[i].time) ?? 0) + x.buy - x.sell);
  }
  const cells = (flow.cells ?? []).map(([m, j, s, b]) => ({ t: t0 + m * 60, j, ...sides(s, b) }));
  return { day: flow.day, slot: (flow.slot ?? 15) * 60, bar, cells, rows, strip: [...net].map(([time, v]) => ({ time, net: v })), buy: rows.reduce((a, x) => a + x.buy, 0), sell: rows.reduce((a, x) => a + x.sell, 0), ratio: k, matched: r.length };
}

/** The same lane for one candle only (owner, 2027-01-01: "orders at 10am may be different to orders at 3pm if price touched the same line"). t = the candle's open;
 *  a candle shorter than the stored block gets the block it sits in. Null when nothing is stored for it. */
export function flowAt(A, t) {
  if (!A?.cells?.length || !fin(t)) return null;
  const from = Math.floor(t / A.slot) * A.slot, to = Math.max(t + A.bar, from + A.slot), rows = new Map();
  for (const c of A.cells) if (c.t >= from && c.t < to) { const x = rows.get(c.j) ?? rows.set(c.j, { ...A.rows[c.j], buy: 0, sell: 0 }).get(c.j); x.buy += c.buy; x.sell += c.sell; }
  return rows.size ? { ...A, from, to, rows: [...rows.values()] } : null;
}

/** The strip under the candles, as rows for a lightweight-charts histogram series. */
export const stripRows = A => (A?.strip ?? []).map(x => ({ time: x.time, value: x.net, color: `rgba(${x.net >= 0 ? BOUGHT : SOLD},.75)` }));
/** Options for that series: its own hidden scale along the bottom of the plot. */
export const STRIP = { priceScaleId: 'flow', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false, base: 0 };
export const STRIP_SCALE = { scaleMargins: { top: 0.88, bottom: 0.01 }, visible: false };

const clock = s => new Date(s * 1000).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' });      // as the chart's own time axis prints it
const TOP = 31, dayWord = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
/** What the side bars show (owner, 2027-01-01: "add that as configuration to the view"). Over a day the two sides nearly cancel, so the difference is the default. */
export const FLOW_MODES = { net: 'difference', both: 'both sides' };
/** The difference at each price, with close rows put together so a phone can show them: at most `max` rows, and the three biggest marked. */
export function netRows(rows, max = 48) {
  const s = [...rows].sort((a, b) => a.lo - b.lo), n = Math.max(1, Math.ceil(s.length / max)), out = [];
  for (let i = 0; i < s.length; i += n) { const g = s.slice(i, i + n), buy = g.reduce((a, r) => a + r.buy, 0), sell = g.reduce((a, r) => a + r.sell, 0); out.push({ lo: g[0].lo, hi: g.at(-1).hi, net: buy - sell, vol: buy + sell }); }
  for (const r of [...out].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 3)) if (r.net) r.top = true;
  return out;
}
/** Width of the lane for a plot this wide. */
export const laneWidth = plotW => Math.max(84, Math.min(150, plotW * 0.13));
/** The lane: sold to the left of its middle line, bought to the right, one row per price, drawn on the candles' own price scale. It does not clear the canvas. */
export function paintFlow(cv, { series: S, h, plotW, x0 = 6, flow: A, mode = 'net' }) {
  if (!A?.rows?.length) return 0;
  const c = cv.getContext('2d'), w = laneWidth(plotW), mid = x0 + w / 2, half = w / 2 - 4, net = mode !== 'both';
  c.fillStyle = 'rgba(8,11,16,.68)'; c.fillRect(x0, 0, w, h);
  c.font = `600 9.5px ${MONO}`; c.textAlign = 'center';
  c.fillStyle = `rgb(${SOLD})`; c.fillText(net ? '+SOLD' : 'SOLD', x0 + w / 4, 12); c.fillStyle = `rgb(${BOUGHT})`; c.fillText(net ? '+BOUGHT' : 'BOUGHT', x0 + w * 0.75, 12);
  c.fillStyle = 'rgba(232,237,245,.85)'; c.fillText(A.from ? `${clock(A.from)}-${clock(A.to)}` : dayWord(A.day), mid, 25);      // just after midnight the newest day held is still the last session's
  const at = r => { const a = S.priceToCoordinate(r.hi), b = S.priceToCoordinate(r.lo); if (a == null || b == null || b < TOP || a > h) return null; const y = Math.max(TOP, a); return [y, Math.max(1, (b - y) * 0.88)]; };
  if (net) {
    const R = netRows(A.rows), mv = Math.max(1, ...R.map(r => r.vol)), mn = Math.max(1, ...R.map(r => Math.abs(r.net))), marks = [];
    for (const r of R) {
      const q = at(r); if (!q) continue; const [y, ht] = q, v = r.vol / mv * half, d = Math.abs(r.net) / mn * half;
      c.fillStyle = 'rgba(168,177,189,.20)'; c.fillRect(mid - v, y, 2 * v, ht);
      c.fillStyle = `rgba(${r.net >= 0 ? BOUGHT : SOLD},.95)`; c.fillRect(r.net >= 0 ? mid : mid - d, y, d, ht);
      if (r.top) marks.push([y + ht / 2, r.net]);
    }
    const put = []; c.font = `600 10px ${MONO}`;      // the size goes on the empty side of its bar
    for (const [y, v] of marks.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))) { if (put.some(p => Math.abs(p - y) < 12)) continue; put.push(y); c.textAlign = v >= 0 ? 'right' : 'left'; c.fillStyle = '#e8edf5'; c.fillText(Math.abs(v).toLocaleString('en-GB'), mid + (v >= 0 ? -4 : 4), y + 3.5); }
  } else {
    const mx = Math.max(1, ...A.rows.flatMap(r => [r.buy, r.sell]));
    for (const r of A.rows) {
      const q = at(r); if (!q) continue; const [y, ht] = q;
      c.fillStyle = `rgba(${SOLD},.88)`; c.fillRect(mid - r.sell / mx * half, y, r.sell / mx * half, ht);
      c.fillStyle = `rgba(${BOUGHT},.88)`; c.fillRect(mid, y, r.buy / mx * half, ht);
    }
  }
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(mid, TOP); c.lineTo(mid, h); c.stroke();
  return w;
}

const big = n => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} million` : Math.round(n).toLocaleString('en-GB'));
/** The line of words under the chart. */
export function flowWords(sym, flow, A, err = null, mode = 'net') {
  if (!FLOW_ROOT[sym]) return 'Futures flow is not recorded for this market.';
  if (err) return `Futures flow: ${err}`;
  if (!flow) return 'Futures flow is loading.';
  const day = dayWord(flow.day);
  if (!A) return `Futures flow: ${day} is recorded, but this chart has no candles for that day to line it up with.`;
  const last = fin(Date.parse(flow.last_trade)) ? new Date(flow.last_trade).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }) : null;
  return `Futures flow: ${flow.instrument ?? flow.sym}, ${day} from 00:00 UTC${last ? ` to ${last} London` : ''}: ${big(A.buy)} contracts bought, ${big(A.sell)} sold`
    + `${TURNED.has(sym) ? `, turned round to read as ${sym}` : ''}. Every trade has both; "bought" means the buyer paid the asking price. ${mode === 'both' ? 'The side bars are the two sides at each price over the whole day' : 'The side bars are the difference at each price over the whole day, left for more sold and right for more bought, the three biggest with their size; the faint shape behind is how much traded there'}; point at a candle to see only what traded in it. The strip under the candles is bought less sold. It shows who traded where: in our tests it did not predict the next 5 or 15 minutes.`;
}

/** One market's newest recorded day, or an Error whose message can be shown. */
export async function fetchFlow(sym, fetcher = globalThis.fetch) {
  const r = await fetcher(`/api/footprint/day?sym=${FLOW_ROOT[sym]}&day=latest&view=flow`, { cache: 'no-store' });
  if (r.status === 404) throw new Error('nothing recorded for this market yet.');
  if (!r.ok) throw new Error('it did not load. Trying again shortly.');
  return r.json();
}
