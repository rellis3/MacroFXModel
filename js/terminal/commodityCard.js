// js/terminal/commodityCard.js: COMMODITY CURRENCIES IN ONE CARD (panel review, 2 Jan 2027). Three cards on Macro, Markets and FX asked whether a currency follows what its country sells, each
// another way, and gave the Aussie's exports as +22.0% and +5.1%. This one leads with the central bank's own index, then how closely the two move day to day, each with and without a one-day
// shock (the US copper tariff of 31 Dec 2026). The three older cards sit folded beneath it with their own method. Pure but for the two page hooks at the foot. Tested in commodityCard.test.mjs.
//   cf = /api/commodity-fx   cp = /api/markets-extra coupling   cg = /api/copper-gold (split: js/globalBoards.js copperSplit)
import { sayShock, sayWithout } from '../core/dayShock.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sg = (v, d = 1) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–'), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => { const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(d ?? '')); return m ? `${m[3] ? `${+m[3]} ` : ''}${MON[+m[2] - 1]}${m[3] ? '' : ` ${m[1]}`}` : ''; };
const NAME = { AUD: 'Australian dollar', NZD: 'New Zealand dollar', CAD: 'Canadian dollar', NOK: 'Norwegian krone' }, SELLS = { AUD: 'iron ore, coal, gas, gold', NZD: 'dairy: no free price, copper stands in', CAD: 'oil, gas, metals, timber', NOK: 'oil and gas' };
const how = v => (!fin(v) ? '–' : v >= 0.6 ? 'close' : v >= 0.35 ? 'fair' : v >= 0.15 ? 'loose' : v > -0.15 ? 'none' : 'the other way');

/** One row a currency: { ccy, goods, fx, gap, to, corr, without, usual, com }. */
export function commodityRows({ cf = null, cp = null, cg = null } = {}) {
  return ['AUD', 'CAD', 'NZD', 'NOK'].map(c => { const a = (cf?.rows ?? []).find(r => r.ccy === c && r.ok), b = (Array.isArray(cp) ? cp : []).find(r => r.ccy === c && r.ok), L = b?.comLabel === 'copper' ? cg?.split?.links?.[c] : null; if (!a && !b) return null;
    return { ccy: c, goods: a?.commodity12m ?? null, fx: a?.ccy12m ?? null, to: a?.asOf ?? null, com: b?.comLabel ?? null, corr: b?.corr ?? null, without: L?.hit?.length && fin(L.without) ? L.without : null, usual: b?.median ?? null, corrTo: b?.asOf ?? null }; }).filter(Boolean);
}
/** Copper against gold, said with the tariff day out of it. */
export function copperSay(cg) {
  const r = cg?.copperGold, s = cg?.split, d = s?.ratio?.d20; if (!r?.ok) return '';
  if (d?.rests) return `${sayShock(s.shock, 'Copper')}. Against gold, copper is ${sayWithout(d, { unit: 'pct' })}. So this is ${s.shock.cause?.short ?? 'one day’s event'}, not a sign of stronger growth.`;
  return `Copper against gold is ${sg(r.chg20)}% over 20 sessions (to ${day(r.date)}). It usually rises when people expect growth and falls when they look for safety.`;
}
const bar = (a, b, mx) => { const w = v => `${Math.min(50, Math.abs(v) / mx * 50).toFixed(1)}%`, one = (v, c) => (fin(v) ? `<i class="${c}" style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${w(v)}"></i>` : ''); return `<span class="cmc-bar" aria-hidden="true">${one(a, 'g')}${one(b, 'f')}<b></b></span>`; };
export function commodityCardHtml(i) {
  const rows = commodityRows(i), cg = i.cg, bw = cg?.brentWti; if (!rows.length && !cg?.ok) return '';
  const mx = Math.max(10, ...rows.flatMap(r => [r.goods, r.fx]).filter(fin).map(Math.abs)), behind = rows.filter(r => fin(r.goods) && fin(r.fx) && r.goods - r.fx >= 5);
  const lead = behind.length ? `${behind.length === rows.filter(r => fin(r.goods)).length ? 'What these countries sell' : `What ${behind.map(r => NAME[r.ccy].split(' ')[0]).join(', ')} sells`} rose over the year, and ${behind.length > 1 ? 'their currencies did' : 'its currency did'} not keep up with it. A strong dollar can do that.` : 'These currencies have moved roughly with what their countries sell over the year.';
  const row = r => `<tr><td><b>${esc(r.ccy)}</b><small>${esc(SELLS[r.ccy])}</small></td><td>${fin(r.goods) ? `${bar(r.goods, r.fx, mx)}<small>exports <b>${sg(r.goods)}%</b>, currency <b>${sg(r.fx)}%</b>, to ${esc(day(r.to))}</small>` : '<small>no export index held</small>'}</td><td>${fin(r.corr) ? `<b>${how(r.without ?? r.corr)}</b><small>with ${esc(r.com)}: ${sg(r.without ?? r.corr, 2)}${r.without != null ? ` (${sg(r.corr, 2)} with the tariff day)` : ''}, usually ${sg(r.usual, 2)}</small>` : '<small>not measured daily</small>'}</td></tr>`;
  return `<div class="card cmc"><div class="ch"><span class="lbl">Commodity currencies against what they sell</span></div><p class="psh-ex">${esc(lead)}</p>
<table><thead><tr><th>Currency</th><th>Past year: its exports <i class="cmc-k g"></i> and the currency against the dollar <i class="cmc-k f"></i></th><th>Moving together, 60 days</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>
${copperSay(cg) ? `<p class="cmc-p"><b>Copper and gold.</b> ${esc(copperSay(cg))}</p>` : ''}${bw?.ok ? `<p class="cmc-p"><b>World oil less US oil.</b> $${bw.value.toFixed(2)} a barrel, ${sg(bw.chg20, 2)} over 20 sessions (to ${esc(day(bw.date))}). A wider gap usually means oil is scarcer outside the US.</p>` : ''}
<p class="muted cmc-f">1.00 is always together, 0 is no link. Why it matters: dearer exports usually help the currency, unless the dollar is moving more.</p></div><style>${CSS}</style>`;
}
const CSS = '.cmc table{width:100%;table-layout:fixed}.cmc th:first-child,.cmc td:first-child{width:24%}.cmc th:last-child,.cmc td:last-child{width:32%}.cmc td{vertical-align:top;overflow-wrap:anywhere}.cmc small{display:block;font-size:11.5px;color:var(--tx2);line-height:1.4}.cmc-bar{display:block;position:relative;height:16px;margin:2px 0 4px;background:var(--bg3);border-radius:4px;overflow:hidden}.cmc-bar i{position:absolute;height:7px}.cmc-bar i.g{top:0;background:var(--gold)}.cmc-bar i.f{bottom:0;background:var(--pur2)}.cmc-bar b{position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--tx3)}.cmc-k{display:inline-block;width:10px;height:7px;vertical-align:middle}.cmc-k.g{background:var(--gold)}.cmc-k.f{background:var(--pur2)}.cmc-p{margin:10px 0 0;font-size:13px;line-height:1.5}.cmc-f{margin:8px 0 0;font-size:11.5px}';
if (typeof document !== 'undefined') { globalThis.commodityCard = commodityCardHtml; globalThis.copperSay = copperSay; }
