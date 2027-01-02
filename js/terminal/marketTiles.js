// js/terminal/marketTiles.js: EVERY MARKET TODAY, AT A GLANCE, at the top of Assets: one tile a market, in its family, coloured by which way it went and wider and stronger the more unusual the
// day is for that market. Owner, 2027-01-01: pictures, each in the shape that suits its data (plans/OWNER_DECISIONS.md). Same figures as marketsPlain.js assetsSay(): /api/market-live chgPct and
// nowU, the move since 00:00 London in this market's own normal days. Pure. Tested in marketTiles.test.mjs.
// The markets the live layer does not price (panel review, 1 Jan 2027: "the DAX can never have a tile") come from two feeds the site already holds, one close a day, each with its date:
//   /api/world-monitor   shares abroad and the 10-year yields: d1 (% or basis points) and z, that change against a year of this market's own closes
//   /api/em-gauges       the yuan, peso, rand and lira: chg1d, set against the last 20 sessions' usual day (vol20). USD/peso up = a weaker peso.
// A close is never sized against a live move: the two kinds sit in their own rows, and a tile whose close is not the day on the page says which day it is.
import { instLabel } from './commandCore.js';
import { inTheme } from './colourWords.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FAM = [['Metals', /^(GOLD|SILVER|COPPER|PLATINUM|PALLADIUM)$/], ['Energy', /^(WTI|BRENT|NATGAS)$/], ['Shares', /^(NQ|SPX500|US30|US2000|UK100|DE30)$/], ['Crypto', /^BTCUSD$/], ['Food and farm', /^(SOYBEAN|WHEAT|CORN|SUGAR)$/], ['Against the dollar', /^(USD[A-Z]{3}|[A-Z]{3}USD)$/], ['Currency against currency', /^[A-Z]{6}$/]];
export function tileGroups(L) {
  const all = Object.entries(L ?? {}).filter(([, m]) => fin(m?.nowU) && fin(m.chgPct)).map(([id, m]) => ({ id, n: instLabel(id), c: m.chgPct, u: m.nowU })), used = new Set();
  return FAM.map(([name, re]) => { const xs = all.filter(m => !used.has(m.id) && re.test(m.id)); xs.forEach(m => used.add(m.id)); return { name, xs: xs.sort((a, b) => Math.abs(b.u) - Math.abs(a.u)) }; }).filter(g => g.xs.length);
}
const LAST = 'Currency against currency';
const ABROAD = [['DE30', 'DAX'], ['EU50', 'Euro Stoxx 50'], ['JP225', 'Nikkei price'], ['HK33', 'Hong Kong'], ['AU200', 'Australia 200']], TENS = [['USD10y', 'US'], ['EUR10y', 'Germany'], ['GBP10y', 'UK'], ['JPY10y', 'Japan'], ['CAD10y', 'Canada'], ['AUD10y', 'Australia']];
const EMS = [['USDCNH', 'USD/yuan'], ['USDMXN', 'USD/peso'], ['USDZAR', 'USD/rand'], ['USDTRY', 'USD/lira']];
const WHY = { yields: 'Higher US yields usually lift the dollar.', em: 'The peso shows appetite for risk: it usually falls first when investors get nervous. The yuan shows China, which buys much of what Australia and New Zealand sell.' };
/** The rows one close a day feeds. m = /api/world-monitor, em = /api/em-gauges, L = the live markets (a market with a live tile is not drawn twice). -> [{ name, why, xs: [{ id, n, c, u, unit, at, last }] }] */
export function closeGroups({ monitor = null, em = null, L = null } = {}) {
  const R = new Map((monitor?.sections ?? []).flatMap(s => s.rows ?? []).filter(r => r.ok && fin(r.d1)).map(r => [r.id, r])), at = r => r.asOf ?? null;
  const of = (ids, unit) => ids.filter(([id]) => R.has(id) && !fin(L?.[id]?.nowU)).map(([id, n]) => { const r = R.get(id); return { id, n, c: r.d1, u: fin(r.z) ? r.z : null, unit, at: at(r), last: r.level }; });
  const ems = EMS.map(([id, n]) => { const g = em?.pairs?.[id]; return g?.ok && fin(g.chg1d) ? { id, n, c: g.chg1d, u: g.vol20 > 0 ? g.chg1d / (g.vol20 / Math.sqrt(252)) : null, unit: 'pct', at: g.date ?? null, last: g.last, m20: g.chg20d } : null; }).filter(Boolean);
  return [{ name: 'Shares abroad', xs: of(ABROAD, 'pct') }, { name: '10-year yields', why: WHY.yields, xs: of(TENS, 'bp') }, { name: 'Emerging currencies', why: WHY.em, xs: ems }].filter(g => g.xs.length);
}
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const word = u => { const a = Math.abs(u); return a < 0.5 ? 'hardly moved for this market' : a < 1 ? 'an ordinary move for this market' : a < 2 ? 'bigger than its usual day' : `${a.toFixed(a < 10 ? 1 : 0)} times its usual day`; };
/** One line on what kind of day it was: which families moved more than their usual day, and whether the dollar moved one way. */
export function dayTheme(L) {
  const g = tileGroups(L), med = xs => { const v = xs.map(m => Math.abs(m.u)).sort((a, b) => a - b); return v[v.length >> 1]; }, out = [];
  const wild = g.filter(x => /^(Metals|Energy|Shares)$/.test(x.name) && x.xs.length >= 2 && med(x.xs) >= 1.5).map(x => x.name.toLowerCase().replace('shares', 'US shares'));
  if (wild.length) out.push(`${wild.length > 1 ? `${wild.slice(0, -1).join(', ')} and ${wild.at(-1)}` : wild[0]} made the unusual moves today`);
  const usd = (g.find(x => x.name === 'Against the dollar')?.xs ?? []).map(m => (m.id.startsWith('USD') ? m.c : -m.c)).filter(v => Math.abs(v) >= 0.05), up = usd.filter(v => v > 0).length, big = Math.max(up, usd.length - up);
  if (usd.length >= 6) out.push(big / usd.length >= 0.75 ? `the dollar ${up === big ? 'rose' : 'fell'} against ${big} of ${usd.length} currencies here, so most dollar pairs are one story` : `the dollar was mixed: up against ${up} of ${usd.length} currencies here`);
  const t = out.join('; '); return t ? `${t[0].toUpperCase()}${t.slice(1)}.` : '';
}
export function tilesHtml(L, { monitor = null, em = null, day = null } = {}) {
  const g = tileGroups(L); if (g.reduce((a, x) => a + x.xs.length, 0) < 5) return ''; const d = v => (v === 0 ? 0 : Math.abs(v) >= 1 ? 1 : 2), t = m => { const a = Math.min(Math.abs(m.u), 4), k = Math.abs(m.u) < 0.5 ? 'q' : m.u > 0 ? 'u' : 'd';
    return `<button type="button" class="mtl-t ${k}" data-mtl="${esc(m.id)}" style="--w:${(1 + a * 0.55).toFixed(2)};--a:${(0.16 + a * 0.13).toFixed(2)}" title="${esc(`${m.n}: ${m.c > 0 ? 'up' : m.c < 0 ? 'down' : 'flat'} ${Math.abs(m.c).toFixed(2)}%, ${word(m.u)}. Opens its page`)}"><b>${esc(m.n)}</b><span>${m.c > 0 ? '+' : m.c < 0 ? '\u2212' : ''}${Math.abs(m.c).toFixed(d(m.c))}%</span></button>`; };
  // one close a day: no live page to open, so these are not buttons; the day is printed when it is not the day on the page
  const cl = m => { const a = Math.min(Math.abs(m.u ?? 0), 4), k = m.u == null || Math.abs(m.u) < 0.5 ? 'q' : m.c > 0 ? 'u' : 'd', late = day && m.at && m.at !== day, s = m.c > 0 ? '+' : m.c < 0 ? '\u2212' : '', v = m.unit === 'bp' ? `${(+m.last).toFixed(2)}% <i>${s}${(Math.abs(m.c) / 100).toFixed(2)}</i>` : `${s}${Math.abs(m.c).toFixed(d(m.c))}%`;
    return `<span class="mtl-t ${k}${late ? ' late' : ''}" style="--w:${(1 + a * 0.55).toFixed(2)};--a:${(0.16 + a * 0.13).toFixed(2)}" title="${esc(`${m.n}: ${m.unit === 'bp' ? `${(Math.abs(m.c) / 100).toFixed(2)} points ${m.c < 0 ? 'lower' : 'higher'}` : `${m.c < 0 ? 'down' : 'up'} ${Math.abs(m.c).toFixed(2)}%`} at the close of ${m.at ? dm(m.at) : 'its last day'}${m.u == null ? '' : `, ${word(m.u)}`}${fin(m.m20) ? `; ${m.m20 > 0 ? '+' : '\u2212'}${Math.abs(m.m20).toFixed(1)}% over 20 sessions` : ''}`)}"><b>${esc(m.n)}</b><span>${v}</span>${late ? `<small>${esc(dm(m.at))}</small>` : ''}</span>`; };
  const more = closeGroups({ monitor, em, L }).map(x => `<div class="mtl-g"><h4>${esc(x.name)}<small>last close</small></h4><div>${x.xs.map(cl).join('')}${x.why ? `<p class="mtl-why">${esc(x.why)}</p>` : ''}</div></div>`).join('');
  const theme = dayTheme(L);
  const one = x => `<div class="mtl-g"><h4>${esc(x.name)}</h4><div>${x.xs.map(t).join('')}</div></div>`;
  return `<div class="card mtl"><div class="lnk-h"><span class="lbl">Every market today, at a glance</span></div>${theme ? `<p class="mtl-say"><b>${esc(theme)}</b></p>` : ''}<p class="psh-ex">${inTheme('Green went up, red went down, grey hardly moved.')} A wider, stronger tile is a bigger move for that market.</p>${g.filter(x => x.name !== LAST).map(one).join('')}${more}${g.filter(x => x.name === LAST).map(x => `<details data-keep="mtl-x"><summary>The ${x.xs.length} pairs without the dollar</summary>${one(x)}</details>`).join('')}</div>`;
}
export const CSS = `.mtl{margin:0 0 14px}.mtl-g{display:grid;grid-template-columns:130px minmax(0,1fr);gap:4px 14px;padding:7px 0;border-top:1px solid var(--line)}.mtl-g h4{margin:6px 0 0;font-size:12.5px;font-weight:600;color:var(--tx2)}.mtl-g>div{display:flex;flex-wrap:wrap;gap:4px}.mtl-t{flex:0 1 calc(var(--w)*66px);min-width:82px;border:0;border-radius:6px;padding:7px 9px;text-align:left;cursor:pointer;color:var(--tx);font:inherit;background:var(--line)}.mtl-t.u{background:rgba(var(--uprgb),var(--a))}.mtl-t.d{background:rgba(var(--dnrgb),var(--a))}.mtl-t i{font-style:normal}span.mtl-t{min-width:112px}.mtl-t small,.mtl-g h4 small{display:block;font-size:10.5px;font-weight:400;color:var(--tx2)}.mtl-t.late{border:1px dashed var(--tx2)}.mtl-say{margin:4px 0;font-size:15px}.mtl-why{flex-basis:100%;margin:3px 0 0;font-size:12.5px;color:var(--tx2)}span.mtl-t{cursor:default}.mtl-t b{display:block;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mtl-t span{font:12px var(--mono)}.mtl-t:hover,.mtl-t:focus-visible{outline:1px solid var(--tx2)}@media(max-width:800px){.mtl-g{grid-template-columns:1fr}.mtl-g h4{margin:0}.mtl-t{min-width:74px;flex-basis:calc(var(--w)*48px)}}`;
if (typeof document !== 'undefined' && !document.getElementById('mtl-css')) { const s = document.createElement('style'); s.id = 'mtl-css'; s.textContent = CSS; document.head.append(s); document.addEventListener('click', e => { const b = e.target.closest?.('[data-mtl]'); if (b) globalThis.openPairPage?.(b.dataset.mtl); }); }
