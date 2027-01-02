// js/terminal/togetherCore.js: WHICH MARKETS ARE MOVING TOGETHER, in plain words, for Today.
// Owner, 2026-12-30/31, with a video on the covariance matrix: "how one asset and another move together or don't? Should that analysis be good to have in Today?"
// Two answers a pair trader can use: which currencies are really one bet against the dollar, and whether the usual links between markets are holding.
// The maths is the Correlations & hedges tab's own (js/terminal/corrMath.js) on its own panel (/api/corr-terminal, finished daily closes), so the two cannot disagree.
// HOW FAR TOGETHER ONLY: nothing here says which way anything goes next. Pure: no DOM, no fetch. Tested in togetherCore.test.mjs.
import { finishedPanel, series, corrAt, corrWin, retOf } from './corrMath.js';
import { sayShock } from '../core/dayShock.js';
import { esc, NAME } from './worldStoryCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const LEG = { EUR: ['EURUSD', 1], GBP: ['GBPUSD', 1], AUD: ['AUDUSD', 1], NZD: ['NZDUSD', 1], JPY: ['USDJPY', -1], CAD: ['USDCAD', -1], CHF: ['USDCHF', -1] };
const the = c => `the ${/^(EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c]}`;
/** Three months of trading days. TIGHT: three quarters of one's day-to-day move shared in size and side. LOOSE: under this a currency goes its own way. */
export const DAYS = 60, TIGHT = 0.75, LOOSE = 0.6;
/** Two unrelated markets pass this over 60 days about one time in twenty, so a link under it is "not showing". */
export const NOISE = 2 / Math.sqrt(DAYS);
/** THREE WINDOWS (panel review, 1 Jan 2027: "US yields and USD/JPY: holding" over a link that had gone in the last 20 days). A month wobbles by about 0.45 on luck alone, so a link counts as gone
 *  from the month only when it is under SHOWN the usual way, and as back only past WILD. */
export const WINDOWS = Object.freeze([[20, '20 days'], [60, '60 days'], [250, 'a year']]), SHOWN = 0.2, WILD = 0.45;
/** The usual links, each with the reason it usually holds. s = the usual sign. */
export const LINKS = [
  { a: 'SPX500', b: 'AUD*', s: 1, t: 'shares and the Australian dollar', how: 'both do better when people are confident' },
  { a: 'SPX500', b: 'JPY*', s: -1, t: 'shares and the yen', how: 'they usually move in opposite directions, because money goes into the yen when people are nervous' },
  { a: 'GOLD', b: 'DXY', s: -1, t: 'gold and the dollar', how: 'they usually move in opposite directions, because gold is priced in dollars' },
  { a: 'US2Y', b: 'USDJPY', s: 1, t: 'US yields and USD/JPY', how: 'higher US yields pay more for holding dollars than yen' },
  { a: 'BRENT', b: 'CAD*', s: 1, t: 'oil and the Canadian dollar', how: 'Canada sells oil' },
  { a: 'COPPER', b: 'AUD*', s: 1, t: 'copper and the Australian dollar', how: 'Australia sells metals' },
];

/** One link at 20 days, 60 days and a year, whether the last month still agrees with the three months, and what one shock day does to it. */
function windowsOf(S, l, r60, shocks) {
  const w = Object.fromEntries(WINDOWS.map(([n]) => [n, S.n > n ? corrAt(S, l.a, l.b, n) : null])), on = r60 * l.s >= NOISE, m = fin(w[20]) ? w[20] * l.s : null;
  const sh = [l.a, l.b].flatMap(k => (shocks?.[k] ?? []).map(x => ({ ...x, market: k }))).map(x => ({ x, i: S.dates.indexOf(x.date) })).filter(o => o.i >= S.n - 20).sort((a, b) => Math.abs(b.x.z) - Math.abs(a.x.z))[0];
  let shock = null; if (sh) { const cut = id => { const a = retOf(S, id)?.slice(); if (a) a[sh.i] = null; return a; }, A = cut(l.a), B = cut(l.b), no = n => (A && B && S.n > n ? corrWin(A, B, S.n - 1, n) : null), b = { 20: no(20), 60: no(60) }; shock = { ...sh.x, without: b, moved: [20, 60].some(n => fin(b[n]) && fin(w[n]) && Math.abs(b[n] - w[n]) >= 0.1) }; }
  return { w, shock, now: m == null ? 'same' : on && m < SHOWN ? 'gone' : !on && m >= WILD ? 'back' : 'same' };
}
/** resp = the /api/corr-terminal body. shocks = /api/core/day-drivers data.shocks: { COPPER: [{ date, ... }] }, a day of 4 usual moves beside a headline; each link is worked out again without it.
 *  -> { asOf, group: [ccy], pairs, alone: ccy|null, links: [{ t, how, r, w: { 20, 60, 250 }, now: 'same'|'gone'|'back', shock, state: 'holding'|'quiet'|'backwards' }] } or null when it is missing or over a week old. */
export function together(resp, now = Date.now(), shocks = null) {
  if (!resp?.ok || !resp.panel) return null; const p = finishedPanel(resp.panel), asOf = p.to ?? p.dates?.at(-1); if (!asOf || now - Date.parse(`${asOf}T21:00:00Z`) > 7 * 864e5) return null;
  const S = series(p, { yields: resp.yields }), cs = Object.keys(LEG), r = (x, y) => { const v = corrAt(S, LEG[x][0], LEG[y][0], DAYS); return fin(v) ? v * LEG[x][1] * LEG[y][1] : null; };
  // the biggest set in which every two currencies pass TIGHT against the dollar; the tightest one when two sets are the same size
  let best = null; for (let m = 3; m < 1 << cs.length; m++) {
    const g = cs.filter((_, i) => m & (1 << i)); if (g.length < 2 || (best && g.length < best.g.length)) continue; const v = g.flatMap((x, i) => g.slice(i + 1).map(y => r(x, y))); if (!v.every(x => fin(x) && x >= TIGHT)) continue;
    const avg = v.reduce((a, b) => a + b, 0) / v.length; if (!best || g.length > best.g.length || avg > best.avg) best = { g, avg };
  }
  const av = cs.map(c => { const v = cs.filter(x => x !== c).map(x => r(c, x)).filter(fin); return { c, v: v.length === cs.length - 1 ? v.reduce((a, b) => a + b, 0) / v.length : null }; }).filter(x => fin(x.v)).sort((a, b) => a.v - b.v), lone = av[0] && av[0].v < LOOSE && !best?.g.includes(av[0].c) ? av[0].c : null;
  const links = LINKS.map(l => { const v = corrAt(S, l.a, l.b, DAYS); return fin(v) ? { ...l, r: v, ...windowsOf(S, l, v, shocks), strength: Math.abs(v) >= 0.6 ? 'strongly' : Math.abs(v) >= 0.4 ? 'clearly' : 'loosely', state: v * l.s >= NOISE ? 'holding' : v * l.s <= -NOISE ? 'backwards' : 'quiet' } : null; }).filter(Boolean);
  return { asOf, group: best?.g ?? [], avg: best?.avg ?? null, alone: lone, links };
}
/** Today's line: one bet or several, and any usual link that is not holding. */
export function togetherLine(t, now = {}) {
  if (!t) return ''; const out = [], off = t.links.filter(l => l.state !== 'holding');
  if (t.group.length) { const [a, b] = t.group.map(c => `${LEG[c][0].slice(0, 3)}/${LEG[c][0].slice(3)}`); out.push(`Over the past three months ${list(t.group.map(the))} have moved almost as one against the dollar, so ${a} and ${b} together are close to one bigger bet, not two.`);
    const L = now.live?.markets, vs = c => (fin(L?.[LEG[c][0]]?.chgPct) ? L[LEG[c][0]].chgPct * LEG[c][1] : null), sc = t.group.map(c => [c, vs(c)]).filter(([, v]) => fin(v) && Math.abs(v) >= 0.1), u1 = sc.filter(([, v]) => v > 0).map(([c]) => the(c)), d1 = sc.filter(([, v]) => v < 0).map(([c]) => the(c)); if (u1.length && d1.length) out.push(`Not today: against the dollar ${list(u1)} ${u1.length > 1 ? 'are' : 'is'} up while ${list(d1)} ${d1.length > 1 ? 'are' : 'is'} down.`); }
  if (t.alone) out.push(`${cap(the(t.alone))} goes its own way the most.`);
  if (off.length) out.push(off.slice(0, 2).map(l => `The usual link between ${l.t} ${l.state === 'backwards' ? 'is running backwards' : 'is not showing'} at the moment.`).join(' '));
  else if (t.links.length && t.links.some(l => l.now === 'gone')) {
    // the Correlations page has just said which in its own first line
    const g = t.links.filter(l => l.now === 'gone'); if (!now.noLinks) out.push(`Over three months the usual links between markets have held, but in the last 20 days ${g.length > 1 ? 'these have' : 'one has'} not: ${list(g.slice(0, 3).map(l => l.t))}.`);
  } else if (t.links.length) {
    const s = v => (fin(v) && Math.abs(v) >= 0.45 ? Math.sign(v) : 0), g = s(now.gold), u = s(now.usd), odd = g && g === u;
    out.push(`Over three months the usual links between markets have held${odd ? `, but not today for gold: it usually moves against the dollar, and both are ${g > 0 ? 'up' : 'down'}.` : ': for example, gold tends to fall on days the dollar rises.'}`);
  }
  return out.join(' ');
}
const PT = { 20: 'a', 60: 'b', 250: 'c' }, SAY = { gone: 'gone in the last 20 days', back: 'back in the last 20 days' };
/** In words for the row: the change first, then whether three months and the year agree. */
export const stateOf = l => (l.now !== 'same' ? SAY[l.now] : l.state === 'holding' ? `holding, ${l.strength}` : l.state === 'backwards' ? 'running backwards' : 'not showing');
/** What has changed, before anything else: one sentence, or that nothing has. */
export function changedLine(t) {
  const c = (t?.links ?? []).filter(l => l.now !== 'same' || l.state === 'backwards'); if (!t?.links?.length) return '';
  return c.length ? `What has changed: ${[c.filter(l => l.now === 'gone').map(l => `the link between ${l.t} has gone in the last 20 days`), c.filter(l => l.now === 'back').map(l => `the one between ${l.t} is back`), c.filter(l => l.now === 'same').map(l => `${l.t} are moving the unusual way round`)].flat().join('; ')}.${(n => (n > 1 ? ` The other ${n} are as usual.` : n ? ' The other one is as usual.' : ''))(t.links.length - c.length)}` : 'Nothing has changed: every usual link shows over the last 20 days as well as over three months.';
}
/** THE PICTURE: each link as three marks on one line, from "opposite ways" to "together": 20 days, 60 days and a year. The marks sit close when the link is steady. The shaded end is the usual side. */
export function linksPicture(t) {
  const L = (t?.links ?? []).filter(l => fin(l.w?.[60])); if (!L.length) return ''; const X = v => 50 + 50 * Math.max(-1, Math.min(1, v));
  const rank = l => (l.now !== 'same' ? 0 : l.state !== 'holding' ? 1 : 2), rows = [...L].sort((a, b) => rank(a) - rank(b));
  const mark = (l, n) => (fin(l.w[n]) ? `<i class="lk-m ${PT[n]}" style="left:${X(l.w[n]).toFixed(1)}%"></i>` : ''), f = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(2)}` : '\u2013');
  return `<div class="card lk"><div class="fxm-h"><span class="lbl">The usual links, at three lengths</span><span class="chip">to ${esc(dayOf(t.asOf))}</span></div>
<p class="lk-key"><i class="lk-m a"></i> 20 days <i class="lk-m b"></i> 60 days <i class="lk-m c"></i> a year <span>Left: they move opposite ways. Right: they move together. Shaded: the usual side.</span></p>
${rows.map(l => `<div class="lk-r${l.now !== 'same' ? ' hot' : ''}"><div class="lk-n"><b>${esc(cap(l.t))}</b><small>${esc(cap(l.how))}.</small></div><div class="lk-t" role="img" aria-label="${esc(`${l.t}: ${WINDOWS.map(([n, w]) => `${w} ${f(l.w[n])}`).join(', ')}`)}" title="${esc(WINDOWS.map(([n, w]) => `${w} ${f(l.w[n])}`).join(', '))}"><u class="${l.s > 0 ? 'r' : 'l'}"></u><s></s>${mark(l, 250)}${mark(l, 60)}${mark(l, 20)}</div><div class="lk-s"><b>${esc(cap(stateOf(l)))}</b><small>${f(l.w[20])} \u00b7 ${f(l.w[60])} \u00b7 ${f(l.w[250])}</small></div>${l.shock ? `<p class="lk-x">\u25c6 ${esc(sayShock(l.shock, cap(SHOCK_NAME[l.shock.market] ?? l.shock.market)))}. ${l.shock.moved ? 'It changes the link: without' : 'The link hardly depends on it: without'} that day, ${[20, 60].filter(n => fin(l.shock.without[n])).map(n => `${n} days ${f(l.shock.without[n])}`).join(', ')}.</p>` : ''}</div>`).join('')}
<p class="muted lk-f">+1 = they move in step every day, \u22121 = always opposite, 0 = no link. Two unrelated markets can show ${WILD.toFixed(2)} over 20 days by luck, so one month alone proves little. How closely, never which way next.</p></div>`;
}
const SHOCK_NAME = { COPPER: 'copper', GOLD: 'gold', BRENT: 'oil', WTI: 'oil', SPX500: 'the S&P 500', DXY: 'the dollar index', US2Y: 'the US 2-year yield', USDJPY: 'USD/JPY' }, dayOf = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const LINKS_CSS = `.lk{margin:0 0 12px}.lk-key{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;font-size:12.5px;color:var(--tx2);margin:2px 0 6px}.lk-key .lk-m{position:static;transform:none;display:inline-block}.lk-key span{margin-left:10px}.lk-r{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(140px,1fr) 190px;gap:4px 18px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.lk-n b,.lk-s b{display:block;font-size:14px;font-weight:600}.lk small{color:var(--tx2);font-size:12px}.lk-s small{font-family:var(--mono)}.lk-r.hot .lk-s b{color:var(--gold)}.lk-t{position:relative;height:26px}.lk-t s{position:absolute;left:0;right:0;top:12px;height:2px;background:var(--line2);text-decoration:none}.lk-t s::after{content:"";position:absolute;left:50%;top:-6px;width:1px;height:14px;background:var(--tx2)}.lk-t u{position:absolute;top:4px;height:18px;width:50%;background:var(--line);border-radius:4px}.lk-t u.r{right:0}.lk-t u.l{left:0}.lk-m{position:absolute;top:13px;width:13px;height:13px;transform:translate(-50%,-50%);border-radius:50%}.lk-m.a{background:var(--gold)}.lk-m.b{background:var(--pur2)}.lk-m.c{border:2px solid var(--tx2);background:var(--bg1);box-sizing:border-box}.lk-x{grid-column:1/-1;margin:0;font-size:12.5px;color:var(--tx2)}.lk-f{margin:8px 0 0;font-size:12px}@media(max-width:760px){.lk-r{grid-template-columns:minmax(0,1fr) auto}.lk-t{grid-column:1/-1;grid-row:2}.lk-s{text-align:right;max-width:130px}}`;
const ST = { holding: 'holding', quiet: 'not showing', backwards: 'running backwards' };
/** The detail: each usual link, why it usually holds, and whether it is. */
export function togetherHtml(t, foot = 'Every figure is on the Correlations tab.') {
  if (!t?.links.length) return '';
  return `<div class="card fxm wst"><div class="fxm-h"><span class="lbl">Which markets move together</span><span class="chip">the last three months, not a forecast</span></div>${t.links.map(l => `<div class="wst-r"><span class="wst-k">${ST[l.state]}${l.state === 'holding' && l.strength ? `, ${l.strength}` : ''}</span><span class="wst-t">${esc(cap(l.t))}: ${esc(l.how)}.</span></div>`).join('')}<p class="muted fxm-foot">Daily moves over ${DAYS} trading days to ${esc(t.asOf)}. \u201CHolding\u201D means stronger than two unrelated markets would usually show by luck; loosely, clearly and strongly say by how much. The Australian dollar, the yen and the Canadian dollar are measured against all the majors here, so a pair's own figure can differ. It says how closely they have moved together, not which way either goes next. ${esc(foot)}</p></div>`;
}
