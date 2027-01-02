// js/terminal/homeMoves.js: WHAT EACH RELEASE DID TO ITS OWN CURRENCY (panel review, 2 Jan 2027, item 1 of the six: UK inflation against the pound, not against gold).
// One row a release: what came out against the forecast, and how far the home currency moved in the first half hour and by four hours. Right of the middle = that currency stronger.
// Figures: /api/release-reactions (js/releaseReaction.js). It says what happened, with the day; never what the next one will do. Pure. Tested in homeMoves.test.mjs.
import { oneRowPerMoment } from './reactionPanel.js';
import { countable } from '../releasesBoardCore.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Country -> its currency, and the market that measures it: sign 1 when that market rising means the currency rising. The dollar is the basket, or the euro turned round when the basket was not read. */
export const HOME_OF = { US: ['dollar', ['dx', 1], ['eurusd', -1]], EU: ['euro', ['eurusd', 1]], DE: ['euro', ['eurusd', 1]], GB: ['pound', ['gbpusd', 1]], JP: ['yen', ['usdjpy', -1]], AU: ['Australian dollar', ['audusd', 1]], NZ: ['New Zealand dollar', ['nzdusd', 1]], CA: ['Canadian dollar', ['usdcad', -1]], CH: ['Swiss franc', ['usdchf', -1]] };
const LAND = { US: 'US', EU: 'Euro zone', DE: 'Germany', GB: 'UK', JP: 'Japan', AU: 'Australia', NZ: 'New Zealand', CA: 'Canada', CH: 'Switzerland' };
const DECISION = /policy rate|bank rate|cash rate|overnight rate|funds rate|refinancing rate|rate decision|deposit facility|interest rate/i;
const dm = ms => new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const num = v => { const n = parseFloat(String(v ?? '').replace(/[<>,%\s]/g, '')); return Number.isFinite(n) ? n : null; };
/** Under this a currency hardly moved. */
export const FLAT = 0.05;
/** p = /api/release-reactions. -> [{ ms, land, ccy, prints: [{ name, actual, est, side }], m30, m240, usual, shared }], newest first. */
export function homeRows(p, { max = 8, printOf = null } = {}) {
  const ok = [...(p?.live ?? []), ...(p?.recent ?? [])].filter(r => r?.ms && HOME_OF[r.country]), bad = new Set(ok.filter(r => r.rejected || r.surprise?.heldBack || (r.surprise?.ok && !countable(r))).map(r => `${r.country}|${r.ms}`)), seen = new Set();
  const uniq = ok.filter(r => { const k = r.key ?? `${r.source}|${r.country}|${r.event}|${r.ms}`; if (seen.has(k) || bad.has(`${r.country}|${r.ms}`)) return false; seen.add(k); return true; });
  return oneRowPerMoment(uniq).map(r => {
    const [ccy, ...ways] = HOME_OF[r.country], got = ways.map(([id, s]) => { const m = (r.markets ?? []).find(x => x.id === id); return m && (fin(m.m30) || fin(m.m240)) ? { m, s } : null; }).find(Boolean); if (!got) return null;
    const names = new Set(), prints = (r.prints ?? [r]).filter(x => { const n = x.event ?? x.family; if (!n || names.has(n)) return false; names.add(n); return true; }).map(x => { const s = typeof x.surprise?.actual === 'string' ? x.surprise : printOf?.(x.country, x.ms, x.event) ?? {}, a = s.actual ?? null, e = s.estimate ?? null, d = num(a) != null && num(e) != null ? Math.sign(num(a) - num(e)) : null;
      return { name: x.event ?? x.family, actual: a, est: e, side: d == null ? null : d > 0 ? 'above' : d < 0 ? 'below' : 'as' }; }).sort((a, b) => (b.actual != null) - (a.actual != null));
    const say = v => (fin(v) ? got.s * v || 0 : null);
    return { ms: r.ms, country: r.country, land: LAND[r.country], ccy, prints, m30: say(got.m.m30), m240: say(got.m.m240), usual: fin(got.m.usual30) && got.m.usual30 > 0 ? got.m.usual30 : null, decision: prints.some(x => DECISION.test(x.name)) };
  }).filter(Boolean).sort((a, b) => b.ms - a.ms).slice(0, max).map((r, _, all) => ({ ...r, shared: all.filter(x => x !== r && x.ms === r.ms).map(x => x.land) }));
}
const sg = v => `${v >= 0.005 ? '+' : v <= -0.005 ? '\u2212' : ''}${Math.abs(v).toFixed(2)}%`;
const printSay = x => (x.actual == null ? '' : x.est == null ? `<b>${esc(x.actual)}</b>` : x.side === 'as' ? `<b>${esc(x.actual)}</b>, as forecast` : `<b>${esc(x.actual)}</b> against ${esc(x.est)} forecast`);
/** How big, in words: against its own usual move when that is held, otherwise only "hardly moved". */
export const sizeSay = r => { const v = r.m30; if (!fin(v)) return ''; if (Math.abs(v) < FLAT) return 'hardly moved'; if (!r.usual) return ''; const x = Math.abs(v) / Math.max(r.usual, 0.005); return x >= 1.5 ? `${x.toFixed(1)} times its usual move` : x <= 0.5 ? 'less than half its usual move' : 'about its usual move'; };
/** The one sentence on top: the release that moved its own currency most, or that none did. */
export function leadSay(rows) {
  const b = rows.filter(r => fin(r.m30)).sort((a, c) => Math.abs(c.m30) - Math.abs(a.m30))[0]; if (!b) return '';
  if (Math.abs(b.m30) < FLAT) return 'None of these moved its own currency by more than 0.05% in the first half hour.';
  const x = b.prints[0]; return `The biggest: the ${b.ccy} ${b.m30 > 0 ? 'rose' : 'fell'} ${Math.abs(b.m30).toFixed(2)}% in half an hour on ${b.land === 'US' ? 'the US' : b.land === 'UK' ? 'the UK' : b.land === 'Euro zone' ? 'the euro zone' : b.land}'s ${b.decision ? 'rate decision' : x.name} (${dm(b.ms)})${fin(b.m240) ? `, and was ${Math.abs(b.m240) < FLAT ? 'back where it started' : `${b.m240 > 0 ? 'up' : 'down'} ${Math.abs(b.m240).toFixed(2)}%`} after four hours` : ''}.`;
}
export function homeMovesHtml(p, opt = {}) {
  const rows = homeRows(p, opt); if (!rows.length) return ''; const top = Math.max(0.2, ...rows.flatMap(r => [r.m30, r.m240]).filter(fin).map(Math.abs)), w = v => Math.max(0.6, Math.abs(v) / top * 50).toFixed(1);
  const bar = (v, c) => (fin(v) ? `<i class="${c} ${Math.abs(v) < FLAT ? 'q' : v > 0 ? 'u' : 'd'}" style="${v >= 0 ? 'left' : 'right'}:50%;width:${w(v)}%"></i>` : '');
  const row = r => `<div class="hmv-r"><div class="hmv-w"><b>${esc(r.land)}</b> <small>${esc(dm(r.ms))}</small>${r.prints.slice(0, 2).map(x => `<span>${[esc(x.name), printSay(x)].filter(Boolean).join(': ')}</span>`).join('')}${r.shared.length ? `<small>${esc(r.shared.join(' and '))} data came out in the same minute</small>` : ''}</div>
<div class="hmv-b" role="img" aria-label="${esc(`${r.ccy}: ${fin(r.m30) ? sg(r.m30) : 'not measured'} after 30 minutes, ${fin(r.m240) ? sg(r.m240) : 'not measured'} after four hours`)}"><u></u>${bar(r.m30, 'a')}${bar(r.m240, 'b')}</div>
<div class="hmv-v"><b>${esc(r.ccy)} ${fin(r.m30) ? sg(r.m30) : 'not measured'}</b><small>${[sizeSay(r), fin(r.m240) ? `four hours: ${sg(r.m240)}` : ''].filter(Boolean).map(esc).join(' \u00b7 ')}</small></div></div>`;
  return `<div class="card hmv" id="cal-homemoves"><div class="ch"><span class="lbl">What each release did to its own currency</span><span class="r muted">right = stronger, left = weaker</span></div>
<p class="hmv-s">${esc(leadSay(rows))}</p><p class="muted hmv-k"><i class="a"></i> first 30 minutes <i class="b"></i> by four hours</p>
${rows.map(row).join('')}
<details class="tdy-n" data-keep="homemoves"><summary>How to read this</summary><p class="muted">Each currency is measured against the US dollar; the dollar itself against a basket of four. A strong number usually lifts its currency, but only if it was a surprise: as forecast is already in the price. "Usual" is the middle move after past releases of the same kind, where we hold enough of them. It describes these releases, not the next one.</p></details></div>`;
}
export const CSS = `.hmv{margin:0 0 14px}.hmv-s{margin:8px 0 4px;font-size:15px;line-height:1.5}.hmv-k{font-size:12px;margin:0 0 6px}.hmv-k i{display:inline-block;width:16px;height:8px;border-radius:2px;background:var(--tx2);vertical-align:baseline;margin:0 3px 0 6px}.hmv-k i.b{height:3px;vertical-align:middle;opacity:.7}
.hmv-r{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,.9fr);gap:14px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.hmv-w span{display:block;font-size:13px;color:var(--tx2)}.hmv-w span b{color:var(--tx)}.hmv small{font-size:12px;color:var(--tx2)}.hmv-v b{display:block;font:600 13.5px var(--mono)}
.hmv-b{position:relative;height:26px;background:var(--line);border-radius:4px;overflow:hidden}.hmv-b u{position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--tx3)}.hmv-b i{position:absolute;border-radius:2px}.hmv-b i.a{top:4px;height:11px}.hmv-b i.b{top:18px;height:4px;opacity:.7}.hmv-b i.u{background:var(--up)}.hmv-b i.d{background:var(--dn)}.hmv-b i.q{background:var(--tx3)}
@media (max-width:700px){.hmv-r{grid-template-columns:1fr;gap:5px}}`;
if (typeof globalThis !== 'undefined') globalThis.homeMovesHtml = homeMovesHtml;
if (typeof document !== 'undefined' && !document.getElementById('hmv-css')) { const s = document.createElement('style'); s.id = 'hmv-css'; s.textContent = CSS; document.head.append(s); }
