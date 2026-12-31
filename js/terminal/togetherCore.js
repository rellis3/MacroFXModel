// js/terminal/togetherCore.js: WHICH MARKETS ARE MOVING TOGETHER, in plain words, for Today.
// Owner, 2026-12-30/31, with a video on the covariance matrix: "how one asset and another move together or don't? Should that analysis be good to have in Today?"
// Two answers a pair trader can use: which currencies are really one bet against the dollar, and whether the usual links between markets are holding.
// The maths is the Correlations & hedges tab's own (js/terminal/corrMath.js) on its own panel (/api/corr-terminal, finished daily closes), so the two cannot disagree.
// HOW FAR TOGETHER ONLY: nothing here says which way anything goes next. Pure: no DOM, no fetch. Tested in togetherCore.test.mjs.
import { finishedPanel, series, corrAt } from './corrMath.js';
import { esc, NAME } from './worldStoryCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const LEG = { EUR: ['EURUSD', 1], GBP: ['GBPUSD', 1], AUD: ['AUDUSD', 1], NZD: ['NZDUSD', 1], JPY: ['USDJPY', -1], CAD: ['USDCAD', -1], CHF: ['USDCHF', -1] };
const the = c => `the ${/^(EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c]}`;
/** Three months of trading days. TIGHT: three quarters of one's day-to-day move shared in size and side. LOOSE: under this a currency goes its own way. */
export const DAYS = 60, TIGHT = 0.75, LOOSE = 0.6;
/** Two unrelated markets pass this over 60 days about one time in twenty, so a link under it is "not showing". */
export const NOISE = 2 / Math.sqrt(DAYS);
/** The usual links, each with the reason it usually holds. s = the usual sign. */
export const LINKS = [
  { a: 'SPX500', b: 'AUD*', s: 1, t: 'shares and the Australian dollar', how: 'both do better when people are confident' },
  { a: 'SPX500', b: 'JPY*', s: -1, t: 'shares and the yen', how: 'they usually move in opposite directions, because money goes into the yen when people are nervous' },
  { a: 'GOLD', b: 'DXY', s: -1, t: 'gold and the dollar', how: 'they usually move in opposite directions, because gold is priced in dollars' },
  { a: 'US2Y', b: 'USDJPY', s: 1, t: 'US yields and USD/JPY', how: 'higher US yields pay more for holding dollars than yen' },
  { a: 'BRENT', b: 'CAD*', s: 1, t: 'oil and the Canadian dollar', how: 'Canada sells oil' },
  { a: 'COPPER', b: 'AUD*', s: 1, t: 'copper and the Australian dollar', how: 'Australia sells metals' },
];

/** resp = the /api/corr-terminal body. -> { asOf, group: [ccy], pairs, alone: ccy|null, links: [{ t, how, r, state: 'holding'|'quiet'|'backwards' }] } or null when it is missing or over a week old. */
export function together(resp, now = Date.now()) {
  if (!resp?.ok || !resp.panel) return null; const p = finishedPanel(resp.panel), asOf = p.to ?? p.dates?.at(-1); if (!asOf || now - Date.parse(`${asOf}T21:00:00Z`) > 7 * 864e5) return null;
  const S = series(p, { yields: resp.yields }), cs = Object.keys(LEG), r = (x, y) => { const v = corrAt(S, LEG[x][0], LEG[y][0], DAYS); return fin(v) ? v * LEG[x][1] * LEG[y][1] : null; };
  // the biggest set in which every two currencies pass TIGHT against the dollar; the tightest one when two sets are the same size
  let best = null; for (let m = 3; m < 1 << cs.length; m++) {
    const g = cs.filter((_, i) => m & (1 << i)); if (g.length < 2 || (best && g.length < best.g.length)) continue; const v = g.flatMap((x, i) => g.slice(i + 1).map(y => r(x, y))); if (!v.every(x => fin(x) && x >= TIGHT)) continue;
    const avg = v.reduce((a, b) => a + b, 0) / v.length; if (!best || g.length > best.g.length || avg > best.avg) best = { g, avg };
  }
  const av = cs.map(c => { const v = cs.filter(x => x !== c).map(x => r(c, x)).filter(fin); return { c, v: v.length === cs.length - 1 ? v.reduce((a, b) => a + b, 0) / v.length : null }; }).filter(x => fin(x.v)).sort((a, b) => a.v - b.v), lone = av[0] && av[0].v < LOOSE && !best?.g.includes(av[0].c) ? av[0].c : null;
  const links = LINKS.map(l => { const v = corrAt(S, l.a, l.b, DAYS); return fin(v) ? { ...l, r: v, strength: Math.abs(v) >= 0.6 ? 'strongly' : Math.abs(v) >= 0.4 ? 'clearly' : 'loosely', state: v * l.s >= NOISE ? 'holding' : v * l.s <= -NOISE ? 'backwards' : 'quiet' } : null; }).filter(Boolean);
  return { asOf, group: best?.g ?? [], avg: best?.avg ?? null, alone: lone, links };
}
/** Today's line: one bet or several, and any usual link that is not holding. */
export function togetherLine(t, now = {}) {
  if (!t) return ''; const out = [], off = t.links.filter(l => l.state !== 'holding');
  if (t.group.length) { const [a, b] = t.group.map(c => `${LEG[c][0].slice(0, 3)}/${LEG[c][0].slice(3)}`); out.push(`Over the past three months ${list(t.group.map(the))} have moved almost as one against the dollar, so ${a} and ${b} together are close to one bigger bet, not two.`);
    const L = now.live?.markets, vs = c => (fin(L?.[LEG[c][0]]?.chgPct) ? L[LEG[c][0]].chgPct * LEG[c][1] : null), sc = t.group.map(c => [c, vs(c)]).filter(([, v]) => fin(v) && Math.abs(v) >= 0.1), u1 = sc.filter(([, v]) => v > 0).map(([c]) => the(c)), d1 = sc.filter(([, v]) => v < 0).map(([c]) => the(c)); if (u1.length && d1.length) out.push(`Not today: against the dollar ${list(u1)} ${u1.length > 1 ? 'are' : 'is'} up while ${list(d1)} ${d1.length > 1 ? 'are' : 'is'} down.`); }
  if (t.alone) out.push(`${cap(the(t.alone))} goes its own way the most.`);
  if (off.length) out.push(off.slice(0, 2).map(l => `The usual link between ${l.t} ${l.state === 'backwards' ? 'is running backwards' : 'is not showing'} at the moment.`).join(' '));
  else if (t.links.length) {
    const s = v => (fin(v) && Math.abs(v) >= 0.45 ? Math.sign(v) : 0), g = s(now.gold), u = s(now.usd), odd = g && g === u;
    out.push(`Over three months the usual links between markets have held${odd ? `, but not today for gold: it usually moves against the dollar, and both are ${g > 0 ? 'up' : 'down'}.` : ': for example, gold tends to fall on days the dollar rises.'}`);
  }
  return out.join(' ');
}
const ST = { holding: 'holding', quiet: 'not showing', backwards: 'running backwards' };
/** The detail: each usual link, why it usually holds, and whether it is. */
export function togetherHtml(t, foot = 'Every figure is on the Correlations tab.') {
  if (!t?.links.length) return '';
  return `<div class="card fxm wst"><div class="fxm-h"><span class="lbl">Which markets move together</span><span class="chip">the last three months, not a forecast</span></div>${t.links.map(l => `<div class="wst-r"><span class="wst-k">${ST[l.state]}${l.state === 'holding' && l.strength ? `, ${l.strength}` : ''}</span><span class="wst-t">${esc(cap(l.t))}: ${esc(l.how)}.</span></div>`).join('')}<p class="muted fxm-foot">Daily moves over ${DAYS} trading days to ${esc(t.asOf)}. \u201CHolding\u201D means stronger than two unrelated markets would usually show by luck; loosely, clearly and strongly say by how much. The Australian dollar, the yen and the Canadian dollar are measured against all the majors here, so a pair's own figure can differ. It says how closely they have moved together, not which way either goes next. ${esc(foot)}</p></div>`;
}
