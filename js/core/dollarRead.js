// js/core/dollarRead.js: the dollar in one read (2026-12-29), for the dollar panel on Currencies (js/terminal/dollarView.js) and the DXY tile of the overnight strip.
//   dxyLive(markets)      DXY now and since 00:00 London, by the site's one DXY formula (js/dxyIce.js) on the live layer's own prices and opens of the six pairs
//   dollarAgainst(markets) the nine pairs against the dollar: each pair's own change as every tile prints it, and which way that is for the dollar
//   movedWith(board, ...)  the Correlations tab's factor row for DXY (js/terminal/corrMath.js factorBoard): how DXY moved with the US 2-year, the S&P 500 and oil, and whether that is
//                         more than chance over that many days
//   nextUs(events, ...)    the next US releases, high impact first named
// No fetch, no store and no second calculation: every figure comes from the payload of the route that owns it. Pure; now is passed in.
import { dxyFrom, DXY_WEIGHTS } from '../dxyIce.js';

export const VERSION = 'core-dollar-1';
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const DXY_PAIRS = Object.keys(DXY_WEIGHTS).map(k => k.toUpperCase());
/** The nine G10 currencies against the dollar: dir +1 when the pair rising is the dollar rising. */
export const AGAINST = [['EUR', 'EURUSD', -1], ['JPY', 'USDJPY', 1], ['GBP', 'GBPUSD', -1], ['CHF', 'USDCHF', 1], ['CAD', 'USDCAD', 1], ['AUD', 'AUDUSD', -1], ['NZD', 'NZDUSD', -1], ['SEK', 'USDSEK', 1], ['NOK', 'USDNOK', 1]];

export function dxyLive(markets) {
  const of = k => dxyFrom(Object.fromEntries(DXY_PAIRS.map(p => [p.toLowerCase(), markets?.[p]?.[k]])));
  const last = of('last'), open = of('open'), missing = DXY_PAIRS.filter(p => !fin(markets?.[p]?.last) || !fin(markets?.[p]?.open));
  if (!fin(last) || !fin(open)) return { ok: false, missing, why: missing.length === DXY_PAIRS.length ? 'no live price yet' : `no live price for ${missing.join(', ')}, and DXY needs all six pairs` };
  return { ok: true, last, open, chgPct: (last / open - 1) * 100, at: Math.min(...DXY_PAIRS.map(p => markets[p].at).filter(fin)) };
}

/** How much of DXY's move each of its six pairs made: the index is a weighted product, so each part is its weight times the pair's own log move. Percent of the index; largest first. */
export function dxyParts(markets) {
  const d = dxyLive(markets); if (!d.ok) return null;
  return { chgPct: d.chgPct, parts: DXY_PAIRS.map(p => ({ pair: p, ccy: p.replace('USD', ''), weight: Math.abs(DXY_WEIGHTS[p.toLowerCase()]), v: 100 * DXY_WEIGHTS[p.toLowerCase()] * Math.log(markets[p].last / markets[p].open) })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)) };
}
/** "Of DXY's 0.46% rise, 0.31 came from the euro, which is 58% of the index." '' on a day under 0.1%. */
export function dxyPartsSay(x) {
  if (!x || Math.abs(x.chgPct) < 0.1) return ''; const s = Math.sign(x.chgPct), t = x.parts[0]; if (Math.sign(t.v) !== s) return '';
  const N = { EUR: 'the euro', JPY: 'the yen', GBP: 'the pound', CAD: 'the Canadian dollar', SEK: 'the Swedish krona', CHF: 'the Swiss franc' };
  return `Of DXY\u2019s ${Math.abs(x.chgPct).toFixed(2)}% ${s > 0 ? 'rise' : 'fall'}, ${Math.abs(t.v).toFixed(2)} came from ${N[t.ccy] ?? t.ccy}, which is ${Math.round(t.weight * 100)}% of the index${Math.abs(t.v) >= 0.5 * Math.abs(x.chgPct) ? `` : ''}.`;
}

/** { rows: [{ ccy, pair, chgPct (the pair's own), usd (+ = the dollar's way), at }], up, down, flat }: strongest for the dollar first. */
export function dollarAgainst(markets) {
  const rows = AGAINST.map(([ccy, pair, dir]) => { const m = markets?.[pair], c = m?.chgPct; return fin(c) ? { ccy, pair, chgPct: c, usd: dir * c, at: m.at ?? null } : null; }).filter(Boolean).sort((a, b) => b.usd - a.usd);
  const flat = r => Math.abs(r.usd) < 0.005;
  return { rows, up: rows.filter(r => !flat(r) && r.usd > 0).length, down: rows.filter(r => !flat(r) && r.usd < 0).length, flat: rows.filter(flat).length, missing: AGAINST.filter(([, p]) => !fin(markets?.[p]?.chgPct)).map(([c]) => c) };
}

/** A correlation over n days has to pass 2 / sqrt(n) before it is more than two unrelated series would show 1 time in 20. */
export const chanceLine = n => 2 / Math.sqrt(n);
const NAME = { RATES: 'US 2-year yield', RISK: 'S&P 500', OIL: 'WTI oil' };
/** row = factorBoard(S, ['DXY'], { w })[0]. { ok, w, asOf, line, rows: [{ key, name, r, pct, real }], words } */
export function movedWith(row, { w = 60, asOf = null, proxy = false } = {}) {
  const line = chanceLine(w), rows = ['RATES', 'RISK', 'OIL'].map(k => ({ key: k, name: k === 'RATES' && proxy ? 'USD/JPY (standing in for rates)' : NAME[k], r: row?.f?.[k]?.r })).filter(x => fin(x.r))
    .map(x => ({ ...x, pct: x.r * x.r * 100, real: Math.abs(x.r) > line })).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  if (!rows.length) return { ok: false, why: 'the correlation panel holds no dollar row' };
  const real = rows.filter(x => x.real), top = rows[0], pc = x => (x.pct < 1 ? 'under 1' : String(Math.round(x.pct)));
  const words = real.length
    ? `Over the last ${w} finished days DXY moved ${top.r > 0 ? 'with' : 'against'} the ${top.name} most: ${pc(top)}% of its daily movement went with it.${real.length < rows.length ? ` ${rows.filter(x => !x.real).map(x => x.name).join(' and ')} ${rows.length - real.length > 1 ? 'are' : 'is'} no more than chance.` : ''}`
    : `Over the last ${w} finished days none of the three passed what chance alone gives, so no driver is named.`;
  return { ok: true, w, asOf, line, rows, words };
}

/** ahead = pairLead.eventsAhead rows for USD: the next one and the next high-impact one (null when that is the same row or there is none). */
export function nextUs(ahead) {
  const first = ahead?.[0] ?? null, high = (ahead ?? []).find(e => /high/i.test(e.impact)) ?? null;
  return { first, high: high && high !== first ? high : null };
}

/** One sentence for the top of the panel. day = 'today' or the weekday the live layer's prices belong to. */
export function dollarWords({ dxy, against } = {}) {
  if (!against?.rows?.length) return 'No live price for the dollar pairs right now.';
  const n = against.rows.length, top = against.rows[0], bot = against.rows.at(-1), pc = v => `${Math.abs(v).toFixed(2)}%`;
  const head = dxy?.ok ? `DXY is ${Math.abs(dxy.chgPct) < 0.005 ? 'unchanged' : `${dxy.chgPct > 0 ? 'up' : 'down'} ${pc(dxy.chgPct)}`} since 00:00 London. ` : '';
  const lead = against.up >= against.down ? ` Its largest gain is against ${top.ccy}.` : ` Its largest fall is against ${bot.ccy}.`;
  const all = against.up === n ? `up against all ${n} currencies` : against.down === n ? `down against all ${n} currencies` : `up against ${against.up} of ${n} currencies and down against ${against.down}${against.flat ? `, flat against ${against.flat}` : ''}`;
  return `${head}The dollar is ${all}.${against.up + against.down ? lead : ''}`;
}
