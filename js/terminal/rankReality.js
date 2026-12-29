/**
 * The Currency Manager's ranking against the realised currency performance (Desk Terminal, Charts tab). Descriptive:
 * the desk's own record, never a score or a signal, with n shown.
 *
 * Source: the thesis-vs-reality records (js/thesisReality.js; GET /api/thesis-reality?date=), built after each evening
 * score from the stored run and the day's bars. Each record's currencies block holds the morning ranking, the realised
 * ranking (08:00-21:00 London, moves in u), the biases and the Spearman rank correlation of the two orders
 * (thesisReality.rankCorr). Recomputed here: the desk's ranks, with the same bias ranked as a tie, the Spearman on those ranks (2026-12-29), and averages over the days that exist.
 *
 * Pure. Tested in js/terminal/bookView.test.mjs.
 */
import { esc } from './bookView.js';

/**
 * The desk's rank per currency from its own biases, ties as ties (site review 2026-12-29): the morning list is a strict order, so on a day with EUR at −1 it still
 * put EUR second, above four currencies at 0. Same bias = same rank: { rank (the middle of the tie), text ('6=') }. A day without every bias keeps the listed order.
 */
export function deskRanks(c) {
  const L = c?.ranking ?? [], b = k => c?.biases?.[k];
  if (!L.length || !L.every(k => Number.isFinite(b(k)))) return Object.fromEntries(L.map((k, i) => [k, { rank: i + 1, text: String(i + 1) }]));
  return Object.fromEntries(L.map(k => { const above = L.filter(x => b(x) > b(k)).length, same = L.filter(x => b(x) === b(k)).length; return [k, { rank: above + (same + 1) / 2, text: `${above + 1}${same > 1 ? '=' : ''}` }]; }));
}
/** Spearman with ties: the correlation of the two sets of ranks. Null under three currencies or when the desk ranked none above another. */
export function rankRho(c) {
  const d = deskRanks(c), ks = (c?.ranking ?? []).filter(k => (c.realisedRanking ?? []).includes(k)); if (ks.length < 3) return null;
  const R = (c.realisedRanking ?? []).filter(k => ks.includes(k)), x = ks.map(k => d[k].rank), y = ks.map(k => R.indexOf(k) + 1), m = a => a.reduce((s, v) => s + v, 0) / a.length, mx = m(x), my = m(y);
  const sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0), sx = x.reduce((s, v) => s + (v - mx) ** 2, 0), sy = y.reduce((s, v) => s + (v - my) ** 2, 0);
  return sx > 0 && sy > 0 ? +(sxy / Math.sqrt(sx * sy)).toFixed(3) : null;
}
/** How the hit count sits against a coin: " · within what chance gives (30, give or take 8)". '' under ten calls. */
export function chanceNote({ n, right } = {}) {
  if (!(n >= 10)) return '';
  const band = Math.round(Math.sqrt(n)), mid = Math.round(n / 2);
  return Math.abs(right - n / 2) <= Math.sqrt(n) ? ` · within what chance gives (${mid}, give or take ${band})` : ` · outside what chance gives (${mid}, give or take ${band})`;
}

/** One day's table: desk rank, realised rank, bias and move per currency, in the desk's order, with the day's Spearman. */
export function rankRows(day) {
  const c = day?.currencies; if (!c?.ranking?.length) return null;
  const dk = deskRanks(c), rows = c.ranking.map(ccy => { const rr = c.realisedRanking.indexOf(ccy); return { ccy, desk: dk[ccy].rank, deskText: dk[ccy].text, realised: rr < 0 ? null : rr + 1, bias: c.biases?.[ccy] ?? null, move: c.realised?.[ccy] ?? null }; });
  for (const r of rows) r.gap = r.realised == null ? null : r.realised - r.desk;
  rows.sort((a, b) => a.desk - b.desk);
  return { date: day.date, rows, rho: rankRho(c), n: rows.filter(r => r.realised != null).length,
    strongest: c.strongest ?? null, weakest: c.weakest ?? null };
}

/**
 * The history over several day records (oldest first): the heat cells, each day's Spearman, the rolling mean (window w)
 * and the hit rate of the desk's top and bottom calls (the top currency finishing in the realised top half, the
 * bottom one in the bottom half: thesisReality's strongest / weakest verdicts).
 */
export function rankHistory(days, { w = 5 } = {}) {
  const xs = (days ?? []).filter(d => d?.currencies?.ranking?.length).slice().sort((a, b) => a.date.localeCompare(b.date));
  const ORDER = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'], ccys = [...new Set(xs.flatMap(d => d.currencies.ranking))].sort((a, b) => ((ORDER.indexOf(a) + 99) % 99) - ((ORDER.indexOf(b) + 99) % 99));
  const cells = xs.map(d => { const c = d.currencies, n = c.ranking.length, dk = deskRanks(c); return { date: d.date, of: c.realisedRanking.length, by: Object.fromEntries(ccys.map(k => { const dr = c.ranking.indexOf(k), rr = c.realisedRanking.indexOf(k);
    return [k, { desk: dr < 0 ? null : dk[k].text, realised: rr < 0 ? null : rr + 1, mark: dr === 0 ? 'top' : dr === n - 1 ? 'bottom' : null }]; })) }; });
  const rho = xs.map(d => ({ date: d.date, rho: rankRho(d.currencies) }));
  const rolling = rho.map((_, i) => { const win = rho.slice(Math.max(0, i - w + 1), i + 1).map(r => r.rho).filter(Number.isFinite); return { date: rho[i].date, mean: win.length ? +(win.reduce((s, v) => s + v, 0) / win.length).toFixed(3) : null, n: win.length }; });
  const calls = xs.flatMap(d => [d.currencies.strongest?.verdict, d.currencies.weakest?.verdict]).filter(v => v === 'right' || v === 'wrong');
  const valid = rho.map(r => r.rho).filter(Number.isFinite);
  return { ccys, cells, rho, rolling, w, days: xs.length,
    meanRho: valid.length ? +(valid.reduce((s, v) => s + v, 0) / valid.length).toFixed(3) : null, rhoN: valid.length,
    hit: { n: calls.length, right: calls.filter(v => v === 'right').length, share: calls.length ? +(calls.filter(v => v === 'right').length / calls.length).toFixed(3) : null } };
}

const sg = v => (v == null || !Number.isFinite(+v) ? '–' : `${+v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
/** realised rank → a colour from green (1st) to red (last). */
export function rankColour(rank, of) {
  if (!rank || !(of > 1)) return 'rgba(var(--flatrgb),.15)';
  const t = (rank - 1) / (of - 1);
  return t <= 0.5 ? `rgba(var(--uprgb),${(0.65 - t * 1.0).toFixed(2)})` : `rgba(var(--dnrgb),${(0.15 + (t - 0.5) * 1.0).toFixed(2)})`;
}

/** The latest day's table. */
export function rankTableHtml(t) {
  if (!t) return '<p class="muted">No scored day yet.</p>';
  return `<div class="scroll"><table class="bf-tbl"><thead><tr><th>Ccy</th><th class="n">Desk rank</th><th class="n">Realised rank</th><th class="n">Gap</th><th class="n">Bias</th><th class="n">Move u</th></tr></thead><tbody>${t.rows.map(r => `<tr><td class="mono"><b>${esc(r.ccy)}</b></td><td class="n mono">${esc(r.deskText ?? r.desk)}</td><td class="n mono" style="background:${rankColour(r.realised, t.n)}">${r.realised ?? '–'}</td><td class="n mono">${r.gap == null ? '–' : r.gap > 0 ? `+${r.gap}` : r.gap}</td><td class="n mono ${r.bias > 0 ? 'up' : r.bias < 0 ? 'dn' : ''}">${r.bias == null ? '–' : (r.bias > 0 ? '+' : '') + r.bias}</td><td class="n mono ${r.move > 0 ? 'up' : r.move < 0 ? 'dn' : ''}">${sg(r.move)}</td></tr>`).join('')}</tbody></table></div>
<div class="muted" style="font-size:12px;margin-top:6px">Spearman for ${esc(t.date)}: <b class="mono">${sg(t.rho)}</b> over ${t.n} currencies (1 = the same order, −1 = reversed). Desk rank is by the morning bias: currencies with the same bias share a rank (6= is a tie from sixth), and count as the middle of the tie. Gap = realised rank minus desk rank.</div>`;
}

/** The heat of history: days down, currencies across; ▲/▼ where the desk ranked a currency top / bottom (coloured by its realised rank). */
export function rankHeatHtml(h) {
  if (!h?.days) return '<p class="muted">No scored day yet.</p>';
  const head = `<tr><th>Day</th>${h.ccys.map(c => `<th class="n">${esc(c)}</th>`).join('')}<th class="n" title="Spearman rank correlation">rho</th></tr>`;
  const body = h.cells.slice().reverse().map(d => { const r = h.rho.find(x => x.date === d.date)?.rho;
    return `<tr><td class="mono">${esc(d.date.slice(5))}</td>${h.ccys.map(c => { const x = d.by[c];
      return `<td class="n mono rr-c${x.mark ? ' rr-m' : ''}" style="background:${x.mark ? rankColour(x.realised, d.of) : 'transparent'}" title="${esc(`${d.date} ${c}: desk #${x.desk ?? '–'}, realised #${x.realised ?? '–'}`)}">${x.mark === 'top' ? '▲' : x.mark === 'bottom' ? '▼' : ''}${x.realised ?? '–'}</td>`; }).join('')}<td class="n mono">${sg(r)}</td></tr>`; }).join('');
  return `<div class="scroll" style="max-height:330px;overflow:auto" tabindex="0" role="region" aria-label="ranking history, scrolls"><table class="bf-tbl rr-heat"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
