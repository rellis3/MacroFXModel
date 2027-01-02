// js/terminal/worldRegions.js: THE WORLD, ONE ECONOMY A ROW: its shares, its 10-year yield and its currency at the last close, and what the first two together usually mean.
// Panel review, 1 Jan 2027: World listed markets by kind, so "what happened in Europe" had to be put together from four tables, and China was not on the page.
// Figures: /api/world-monitor (finished closes, each row with its own date), /api/em-gauges (the yuan), /api/bond-futures (an estimate for a yield whose official figure is late).
// Two figures are only read together when they are from the same day; one from an earlier day prints that day. What usually goes with what, never where price goes next. Pure. Tested in worldRegions.test.mjs.
import { inTheme } from './colourWords.js';
import { tokyoShut } from '../marketCalendars.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
/** fx: [row, 1 when the row rising means this currency rising against the dollar]. fut = the 10-year future that stands in while the official yield is late. */
export const REGIONS = [
  { n: 'US', eq: ['SPX500', 'S&P 500'], y: 'USD10y', fx: ['DXY', 1, 'dollar index'] },
  { n: 'Canada', y: 'CAD10y', fx: ['USDCAD', -1, 'Canadian dollar'] },
  { n: 'Euro zone', eq: ['EU50', 'Euro Stoxx 50'], y: 'EUR10y', yn: 'Germany', fx: ['EURUSD', 1, 'euro'], fut: 'FGBL' },
  { n: 'UK', eq: ['UK100', 'FTSE 100'], y: 'GBP10y', fx: ['GBPUSD', 1, 'pound'], fut: 'R' },
  { n: 'Japan', eq: ['JP225', 'Nikkei, offshore price'], y: 'JPY10y', fx: ['USDJPY', -1, 'yen'] },
  { n: 'China', eq: ['SSEC', 'Shanghai Composite'], eq2: ['HK33', 'Hong Kong, offshore price'], fx: ['USDCNH', -1, 'yuan'] },
  { n: 'Australia', eq: ['AU200', 'ASX 200, offshore price'], y: 'AUD10y', fx: ['AUDUSD', 1, 'Australian dollar'] },
  { n: 'Switzerland', fx: ['USDCHF', -1, 'franc'] },
  { n: 'New Zealand', fx: ['NZDUSD', 1, 'New Zealand dollar'] },
];
/** Shares in %, yields in basis points: under these a move is called flat and nothing is read into it. */
export const FLAT = { eq: 0.3, y: 3, fx: 0.1 };
const side = (v, min) => (fin(v) && Math.abs(v) >= min ? Math.sign(v) : 0);
/** What the two usually mean together, in a few words. Only from the same day. */
export function pairSay(eq, y) {
  if (!eq || !y || eq.at !== y.at) return ''; const s = side(eq.c, FLAT.eq), r = side(y.c, FLAT.y);
  return s < 0 && r > 0 ? 'dearer borrowing weighing on shares' : s < 0 && r < 0 ? 'the look of a nervous day' : s > 0 && r > 0 ? 'the look of a confident day' : s > 0 && r < 0 ? 'cheaper borrowing helping shares' : '';
}
/** -> { day, rows: [{ n, eq, y, fx, say }] } or null. Each cell { name, c, level, at, est, shut }. */
export function regionRows({ monitor, em = null, bonds = null, date = null, cgb = null } = {}) {
  const R = new Map((monitor?.sections ?? []).flatMap(s => s.rows ?? []).filter(r => r.ok && fin(r.d1) && r.asOf).map(r => [r.id, r])), day = R.get('SPX500')?.asOf ?? [...R.values()].map(r => r.asOf).sort().at(-1); if (!day) return null;
  const cell = (id, name) => { const r = R.get(id); return r ? { name, c: r.d1, level: r.level, z: fin(r.z) ? r.z : null, at: r.asOf } : null; };
  const rows = REGIONS.map(g => {
    const eq = (g.eq ? cell(...g.eq) : null) ?? (g.eq2 ? cell(...g.eq2) : null); if (eq && g.eq[0] === 'JP225' && tokyoShut(eq.at)) eq.shut = 'Tokyo was shut';
    let y = g.y ? cell(g.y, g.yn ?? '') : null; const f = g.fut && date === day ? bonds?.today?.[g.fut] : null;
    if (y && y.at < day && fin(f?.bp)) y = { ...y, c: f.bp, level: y.level, was: y.at, at: day, est: true };
    if (!y && g.n === 'China' && fin(cgb?.y10?.value) && fin(cgb.y10.bp) && cgb.date) y = { name: '', c: cgb.y10.bp, level: cgb.y10.value, z: null, at: cgb.date };   // the central depository's daily figure (js/chinaEm.js)
    let fx = cell(g.fx[0], g.fx[2]); if (!fx && g.fx[0] === 'USDCNH') { const p = em?.pairs?.USDCNH; if (p?.ok && fin(p.chg1d) && p.date) fx = { name: g.fx[2], c: p.chg1d, level: p.last, at: p.date, z: null }; }
    if (fx) fx = { ...fx, c: g.fx[1] * fx.c || 0 };
    return { n: g.n, eq, y, fx, say: pairSay(eq, y) };
  }).filter(r => r.eq || r.y || r.fx);
  return rows.length >= 3 ? { day, rows } : null;
}
const sg = (v, dp) => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(dp)}`;
export function regionsHtml(x) {
  const b = regionRows(x ?? {}); if (!b) return '';
  const late = c => (c.at !== b.day ? `<small class="wr-d">${esc(dm(c.at))}</small>` : ''), tone = (c, min) => { const s = side(c.c, min), old = c.at !== b.day; return `${s > 0 ? 'u' : s < 0 ? 'd' : 'q'}${old ? ' old' : ''}`; };
  const eq = c => (c ? `<span class="wr-c ${tone(c, FLAT.eq)}"><b>${sg(c.c, 1)}%</b><small>${esc(c.name)}${c.shut ? `; ${esc(c.shut)}` : ''}</small>${late(c)}</span>` : '<span class="wr-c none">\u2013</span>');
  const y = c => (c ? `<span class="wr-c ${tone(c, FLAT.y)}"><b>${c.est ? `about ${sg(c.c / 100, 2)}` : `${c.level.toFixed(2)}% <i>${sg(c.c / 100, 2)}</i>`}</b><small>${c.est ? `estimate from futures; last official ${c.level.toFixed(2)}% on ${esc(dm(c.was))}` : esc(c.name)}</small>${late(c)}</span>` : '<span class="wr-c none">\u2013</span>');
  const fx = c => (c ? `<span class="wr-c ${tone(c, FLAT.fx)}"><b>${sg(c.c, 1)}%</b><small>${esc(c.name)}</small>${late(c)}</span>` : '<span class="wr-c none">\u2013</span>');
  return `<div class="card wr"><div class="lnk-h"><span class="lbl">Economy by economy: ${esc(dm(b.day))}, at the close</span></div><p class="wr-k">${esc(inTheme('Green up, red down, grey hardly moved. A dashed box is an earlier day\u2019s figure.'))} Higher yields usually support a currency and weigh on its shares.</p>
<div class="wr-g wr-hd"><span></span><span>Shares</span><span>10-year yield</span><span>Currency against the dollar</span></div>
${b.rows.map(r => `<div class="wr-g"><span class="wr-n"><b>${esc(r.n)}</b>${r.say ? `<small>${esc(r.say)}</small>` : ''}</span>${eq(r.eq)}${y(r.y)}${fx(r.fx)}</div>`).join('')}
<p class="muted wr-f">The US row shows the dollar index against six currencies. China\u2019s shares are the close in Shanghai, or Hong Kong when that is missing${b.rows.find(r => r.n === 'China')?.y ? '; its yield is from China\u2019s central bond depository' : ''}. We hold no daily yield for Switzerland or New Zealand.</p></div>`;
}
export const CSS = `.wr{margin:0 0 14px}.wr-k{margin:2px 0 8px;font-size:13px;color:var(--tx2)}.wr-g{display:grid;grid-template-columns:150px repeat(3,minmax(0,1fr));gap:6px;padding:4px 0;border-top:1px solid var(--line);align-items:stretch}.wr-hd{border:0;font:600 11px var(--mono);color:var(--tx2);padding:0 0 2px}.wr-n b{display:block;font-size:14px}.wr small{display:block;font-size:11.5px;color:var(--tx2);line-height:1.3}.wr-c{border-radius:6px;padding:6px 9px;background:var(--line)}.wr-c b{font:600 14px var(--mono)}.wr-c i{font-style:normal;font-weight:400}.wr-c.u{background:rgba(var(--uprgb),.26)}.wr-c.d{background:rgba(var(--dnrgb),.28)}.wr-c.old{background:none;border:1px dashed var(--line2)}.wr-c.none{background:none;color:var(--tx3)}.wr-f{margin:8px 0 0;font-size:12px}@media(max-width:700px){.wr-g{grid-template-columns:repeat(3,minmax(0,1fr))}.wr-n{grid-column:1/-1}.wr-n small{display:inline;margin-left:6px}.wr-n b{display:inline}.wr-hd span:first-child{display:none}.wr-c{padding:5px 6px}.wr-c b{font-size:12.5px}.wr small{font-size:10.5px}}`;
if (typeof document !== 'undefined' && !document.getElementById('wr-css')) { const s = document.createElement('style'); s.id = 'wr-css'; s.textContent = CSS; document.head.append(s); }
