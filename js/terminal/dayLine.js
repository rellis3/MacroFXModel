// js/terminal/dayLine.js: THE DAY AS A TIMELINE, on News: one line per market on one clock, its sharpest hour picked out, and a dot where a headline about it came out.
// Owner, 2027-01-01: "start building pictures", "make sure the visuals are understandable by me" and "different data can be shown in different ways dont just copy the same visual"
// (plans/OWNER_DECISIONS.md). It answers WHEN each market moved and what was on the wire then. It does not say the headline caused the move: a headline is often written after the price has
// gone, and the reasons are given under it by the same sentences every page uses.
// Prices: /api/market-live paths (15 minutes, since 00:00 London). Yields: /api/bond-futures paths. The dollar: the plain average of its seven pairs. Headlines: /api/desk-news, quoted.
// Pure: no DOM, no fetch. Tested in dayLine.test.mjs.
import { bondsToday, cleanTitle, srcOf, why } from './worldStoryCore.js';
import { afterSay } from './todayPlain.js';
import { causeScore } from '../officialNews.js';
import { sessionNow } from './shutDay.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HOUR = 36e5, day = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
const and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), tier = h => h?.read?.tier ?? h?.tier ?? 9;
const UP = /\b(rise[sn]?|gains?|rall(y|ies)|climbs?|jumps?|surges?|soars?|higher|up|extends?|strengthens?)\b/i, DN = /\b(falls?|drops?|slips?|slides?|lower|sel{2}-?off|declines?|tumbles?|stumbles?|retreats?|down|pull back|weakens?|sinks?|drags?|limits?)\b/i;
// a headline about the year, a forecast or a chart is not what was on the wire about an hour: it keeps its dot and is never the one quoted
const LONG = /price forecast|technical|\bannual|\b(worst|best) (year|annual)|for the year|for a year|year-end|heads? for|outlook|\b20\d\d\b/i;
/** The lanes. big = a move in the sharpest hour worth a sentence; floor = the least half-height drawn, so a quiet market stays a flat line. rx = the headlines that are about this market. */
export const LANES = [
  { k: 'oil', n: 'Oil', of: 'BRENT', big: 0.8, floor: 1.5, unit: '%', rx: /\b(oil|crude|brent|wti)\b/i, not: /palm|stocks? to buy/i },
  { k: 'copper', n: 'Copper', of: 'COPPER', big: 0.8, floor: 1.5, unit: '%', rx: /\bcopper\b/i },
  { k: 'gold', n: 'Gold', of: 'GOLD', big: 0.5, floor: 0.8, unit: '%', rx: /\b(gold|bullion|precious metals?)\b/i, not: /gold stock|goldman/i },
  { k: 'shares', n: 'US shares', of: 'SPX500', big: 0.4, floor: 0.6, unit: '%', many: true, rx: /\b(s&p|wall street|nasdaq|dow|us stocks|stocks|equities|us equity)\b/i, not: /stocks? to buy|index fund|dips? more|european|asian|indian/i },
  { k: 'yields', n: 'US bond yields (our live estimate)', big: 3, floor: 6, unit: 'bp', many: true, rx: /\b(yields?|treasur(y|ies)|fed|fomc|jobless claims|payrolls?|nfp)\b/i, not: /mortgage|gold|dollar|pound|euro|yen|franc/i },
  { k: 'dollar', n: 'The dollar', big: 0.2, floor: 0.4, unit: '%', rx: /\b(us dollar|dollar index|dxy|dollar'?s?)\b/i, not: /\$|(canadian|australian|new zealand) dollar|aud|nzd|bill/i },
];
const SEVEN = [['EURUSD', -1], ['GBPUSD', -1], ['AUDUSD', -1], ['NZDUSD', -1], ['USDJPY', 1], ['USDCHF', 1], ['USDCAD', 1]];
const pathOf = m => (m?.open > 0 && m.path?.length === m.pathT?.length ? m.path.map((p, j) => ({ t: m.pathT[j], v: (p / m.open - 1) * 100 })).concat(fin(m.last) && m.at > m.pathT.at(-1) ? [{ t: m.at, v: (m.last / m.open - 1) * 100 }] : []).filter(p => fin(p.v) && fin(p.t)) : []);
/** The dollar against the other seven: the plain average of its seven pairs, at the times all seven have a price. */
function dollarPath(M) {
  const ps = SEVEN.map(([k, s]) => new Map(pathOf(M[k]).map(p => [Math.round(p.t / 9e5), p.v * s]))); if (ps.some(x => !x.size)) return [];
  return [...ps[0].keys()].filter(t => ps.every(x => x.has(t))).sort((a, b) => a - b).map(t => ({ t: t * 9e5, v: ps.reduce((a, x) => a + x.get(t), 0) / 7 }));
}
/** The hour in which the line went furthest: { from, to, d }, or null. */
export function sharpest(p) {
  let best = null, a = 0; for (let b = 1; b < p.length; b++) { while (p[b].t - p[a].t > HOUR + 6e4) a++; for (let c = a; c < b; c++) { const d = p[b].v - p[c].v; if (!best || Math.abs(d) > Math.abs(best.d) + 1e-9) best = { from: p[c].t, to: p[b].t, d }; } } return best;
}
/** The headline to quote beside an hour: about this market, out from a little before it began to two hours after it ended, not telling the opposite move, one that gives a cause first. */
function nearest(hs, h, s) {
  const far = x => (x.ms > h.to + HOUR ? 1 : 0), ok = hs.filter(x => !LONG.test(x.title) && (tier(x) <= 2 || causeScore(x.title) > 0) && x.ms >= h.from - HOUR / 2 && x.ms <= h.to + 2 * HOUR && !(s > 0 ? DN.test(x.title) && !UP.test(x.title) : UP.test(x.title) && !DN.test(x.title)));
  return ok.sort((a, b) => far(a) - far(b) || Math.min(tier(a), 3) - Math.min(tier(b), 3) || causeScore(b.title) - causeScore(a.title) || Math.abs(a.ms - h.to) - Math.abs(b.ms - h.to))[0] ?? null;
}
/** i = storyData inputs. -> { lanes, t0, t1 } or null before two hours of prices. */
export function dayLanes(i) {
  const M = i?.live?.markets, now = sessionNow(i?.live, i?.now ?? Date.now()); if (!M || !i.live.date) return null;
  const news = (i.news ?? []).filter(h => h?.title && fin(h.ms) && day(h.ms) === i.live.date && h.ms <= now + 6e4), yb = bondsToday(i.bonds, 'USD'), z = i.bonds?.today?.[yb?.tenor === 10 ? 'ZN' : 'ZT'], out = [];
  for (const L of LANES) {
    const p = L.k === 'yields' ? (z?.path?.length && z.path.length === z.pathT?.length && yb ? z.path.map((v, j) => ({ t: z.pathT[j], v })) : []) : L.k === 'dollar' ? dollarPath(M) : pathOf(M[L.of]);
    const q = p.filter(x => day(x.t) === i.live.date && fin(x.v)); if (q.length < 8) continue;
    const s = sharpest(q), hs = news.filter(h => L.rx.test(h.title) && !L.not?.test(h.title)), end = L.k === 'yields' ? yb.bp : L.of ? M[L.of].chgPct : q.at(-1).v, big = s && Math.abs(s.d) >= L.big ? s : null, head = big ? nearest(hs, big, Math.sign(big.d)) : null;
    // the dots: the quoted one, then the most market-moving, never two within forty minutes of each other
    const dots = []; for (const h of [...(head ? [head] : []), ...[...hs].sort((a, b) => tier(a) - tier(b) || a.ms - b.ms)]) if (dots.length < 6 && dots.every(d => Math.abs(d.ms - h.ms) >= 40 * 6e4)) dots.push(h);
    const after = L.k === 'dollar' && fin(i.today?.USD) ? afterSay(why('USD', { ...i, today: i.today.USD, week: i.week?.USD, now })) : '';   // the currency pages' own sentence on when it moved
    out.push({ ...L, after, p: q, end, sharp: big, head, gone: !!big && !(i.news ?? []).some(h => fin(h?.ms) && h.ms < big.from - HOUR / 2), near: !!big && hs.some(h => h.ms >= big.from && h.ms <= big.to), dots: dots.sort((a, b) => a.ms - b.ms) });
  }
  if (out.length < 3) return null; const t0 = Math.min(...out.map(l => l.p[0].t)), t1 = Math.max(...out.map(l => l.p.at(-1).t)); return t1 - t0 < 2 * HOUR ? null : { lanes: out, t0, t1 };
}
const amt = (l, v) => (l.unit === 'bp' ? `${(Math.abs(v) / 100).toFixed(2)} points` : `${Math.abs(v).toFixed(1)}%`), low = l => (/^US/.test(l.n) ? l.n : l.n.toLowerCase());
const round = ms => hm(Math.round(ms / 9e5) * 9e5);
/** The one-line answer: who made their sharpest move first, and which ones moved in the same hour. */
export function orderSay(x) {
  const s = x.lanes.filter(l => l.sharp).sort((a, b) => a.sharp.from - b.sharp.from); if (!s.length) return 'No market here has made a sharp move in any one hour today.';
  const same = s.filter(l => Math.abs(l.sharp.from - s[0].sharp.from) <= HOUR / 2), rest = s.filter(l => !same.includes(l)), groups = []; for (const l of rest) { const g = groups.find(a => Math.abs(a[0].sharp.from - l.sharp.from) <= HOUR / 2); if (g) g.push(l); else groups.push([l]); }
  const nm = g => and(g.map(low)), pairs = [same, ...groups].filter(g => g.length > 1);
  return `${cap(nm(same))} made ${same.length > 1 ? 'their' : 'its'} sharpest move first, around ${round(same[0].sharp.from)}${groups.length ? `; then ${and(groups.map(g => `${nm(g)} (${round(g[0].sharp.from)})`))}` : ''}.${pairs.length ? ` ${cap(nm(pairs[0]))} moving in the same hour often means one piece of news reached them both.` : ''}`;
}
/** One lane's words: what it has done, when, and what was on the wire then. */
export function laneSay(l) {
  const flat = Math.abs(l.end) < (l.unit === 'bp' ? 2 : 0.1), t = flat ? 'Little changed' : `${l.end > 0 ? 'Up' : 'Down'} ${amt(l, l.end)}`; if (!l.sharp) return { t: `${t} today.`, w: flat ? 'It hardly moved.' : 'It built up slowly, with no one sharp hour.' };
  return { t: `${t} today.`, w: `Sharpest from ${round(l.sharp.from)} to ${round(l.sharp.to)}: ${l.sharp.d > 0 ? 'up' : 'down'} ${amt(l, l.sharp.d)}.${l.after || (k => (k && (l.end - k.v) * Math.sign(l.end) > Math.abs(l.sharp.d) && l.sharp.d * l.end > 0 ? ` More of the day’s ${l.end > 0 ? 'rise' : 'fall'} came later than that.` : ''))(l.p?.find(p => p.t >= l.sharp.to))}`, h: l.head ? { late: l.head.ms > l.sharp.to + HOUR, at: l.head.ms < l.sharp.from ? 'On the wire before it' : l.head.ms <= l.sharp.to ? 'On the wire during it' : 'On the wire after it', q: cleanTitle(l.head.title).replace(/^investingLive [^:]{3,40}:\s*/, ''), s: [srcOf(l.head), hm(l.head.ms)].filter(Boolean).join(', ') } : null };
}
const W = 1000, H = 64, safe = u => (/^https?:\/\//i.test(u ?? '') ? u : null);
function laneHtml(l, x) {
  const hi = Math.max(l.floor, ...l.p.map(p => Math.abs(p.v))) * 1.12, lo0 = Math.min(0, ...l.p.map(p => p.v)), up0 = Math.max(0, ...l.p.map(p => p.v)), span = Math.max(up0 - lo0, hi), mid = (up0 + lo0) / 2, top = mid + span * 0.56, bot = mid - span * 0.56;
  const X = t => ((t - x.t0) / (x.t1 - x.t0)) * W, Y = v => ((top - v) / (top - bot)) * H, d = ps => ps.map((p, n) => `${n ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(''), at = ms => { let b = l.p[0]; for (const p of l.p) if (p.t <= ms) b = p; return b; }, s = l.sharp, y = laneSay(l);
  const dots = l.dots.filter(h => h.ms >= x.t0 && h.ms <= x.t1).map(h => { const t = `${hm(h.ms)} ${cleanTitle(h.title)}${srcOf(h) ? ` (${srcOf(h)})` : ''}`, st = `left:${(X(h.ms) / 10).toFixed(2)}%;top:${((Y(at(h.ms).v) / H) * 100).toFixed(1)}%`, c = `dln-d${h === l.head ? ' on' : ''}`, u = safe(h.link); return u ? `<a class="${c}" style="${st}" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(t)}" aria-label="${esc(t)}"></a>` : `<i class="${c}" style="${st}" title="${esc(t)}"></i>`; }).join('');
  return `<div class="dln-r"><span class="dln-n"><b>${esc(l.n)}</b><small>${esc(y.t)}</small></span><span class="dln-c" data-dln='${JSON.stringify(l.p.map(p => [+(X(p.t) / W).toFixed(4), +p.v.toFixed(l.unit === 'bp' ? 1 : 2)]))}' data-u="${l.unit}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${s ? `<rect class="dln-b" x="${X(s.from).toFixed(1)}" y="0" width="${(X(s.to) - X(s.from)).toFixed(1)}" height="${H}"/>` : ''}<path class="dln-0" d="M0 ${Y(0).toFixed(1)}H${W}"/><path class="dln-l" d="${d(l.p)}"/>${s ? `<path class="dln-l ${s.d > 0 ? 'up' : 'dn'}" d="${d(l.p.filter(p => p.t >= s.from && p.t <= s.to))}"/>` : ''}</svg>${dots}</span><span class="dln-w">${esc(y.w)}${y.h ? ` <span class="dln-q">${y.h.at}: \u201C${esc(y.h.q)}\u201D <small>(${esc(y.h.s)})</small></span>` : l.sharp ? ` <span class="dln-q">${l.gone ? 'We no longer hold the headlines from that hour.' : l.near ? 'Headlines named it then, but none explains a move that way.' : 'Nothing on our wire named that hour.'}</span>` : ''}</span></div>`;
}
export function dayLineHtml(i) {
  const x = dayLanes(i); if (!x) return ''; const ticks = []; for (let t = Math.ceil(x.t0 / (3 * HOUR)) * 3 * HOUR; t <= x.t1; t += 3 * HOUR) ticks.push(t);
  return `<div class="card dln"><div class="lnk-h"><span class="lbl">When each market moved today, and what was on the wire</span><span class="chip" data-dln-at>London time</span></div>
<p class="psh-ex">${esc(orderSay(x))}</p><p class="psh-key"><span><i class="k up"></i><i class="k dn"></i>its sharpest hour, up or down</span><span><i class="dln-k"></i>a headline about it: press to open, or hover to read it here</span><span><i class="dln-k0"></i>where it started the day</span></p>
${x.lanes.map(l => laneHtml(l, x)).join('')}<div class="dln-r dln-t" aria-hidden="true"><span></span><span class="dln-c">${ticks.map(t => `<small style="left:${(((t - x.t0) / (x.t1 - x.t0)) * 100).toFixed(2)}%">${hm(t)}</small>`).join('')}</span><span></span></div>
<details class="tdy-n" data-keep="dln"><summary>More on how this works</summary><p class="muted">Each line starts at midnight London time. A headline next to a move is not proof that it caused it: headlines are often written after the price has gone. Each market has its own height scale, so compare when they moved, not how tall they are. The dollar is the plain average of its seven main pairs. Bond yields are worked out from US bond futures${x.lanes.some(l => l.k === 'yields') && i.bonds?.today?.ZT?.official ? ', and the figure beside the line is the official one' : ''}.</p></details></div>`;
}
export const CSS = `
.dln { margin: 0 0 14px; } .dln-r { display: grid; grid-template-columns: 150px minmax(260px, 1.5fr) minmax(240px, 1fr); gap: 6px 18px; align-items: center; padding: 8px 0; border-top: 1px solid var(--line); } .dln-n b { display: block; font-size: 14px; } .dln-n small { color: var(--tx2); font-size: 12.5px; }
.dln-c { position: relative; display: block; height: 64px; } .dln-c svg { display: block; width: 100%; height: 100%; overflow: visible; } .dln path { fill: none; vector-effect: non-scaling-stroke; } .dln-l { stroke: var(--tx2); stroke-width: 2; stroke-linejoin: round; } .dln-l.up { stroke: var(--up); stroke-width: 3.5; } .dln-l.dn { stroke: var(--dn); stroke-width: 3.5; }
.dln-0 { stroke: var(--line3); stroke-width: 1; stroke-dasharray: 3 4; } .dln-b { fill: var(--purbg); } .dln-d { position: absolute; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; border-radius: 50%; background: var(--gold); border: 2px solid var(--bg1); box-sizing: border-box; } .dln-d::after { content: ''; position: absolute; inset: -8px; } .dln-d.on { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; } .dln-d:focus-visible { outline: 2px solid var(--pur2); }
.dln-k { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: var(--gold); margin-right: 6px; } .dln-k0 { display: inline-block; width: 20px; border-top: 1px dashed var(--tx3); vertical-align: middle; margin-right: 6px; } .dln .up.k { background: var(--up); } .dln .dn.k { background: var(--dn); }
.dln-w { font-size: 13.5px; line-height: 1.45; } .dln-q { color: var(--tx2); } .dln-q small { white-space: nowrap; } .dln-t { padding: 0; border-top: 0; } .dln-t .dln-c { height: 18px; } .dln-t small { position: absolute; transform: translateX(-50%); font: 400 11px var(--mono); color: var(--tx3); }
.dln-x { position: absolute; top: -8px; bottom: -8px; width: 1px; background: var(--tx3); pointer-events: none; } .dln-x::after { content: attr(data-v); position: absolute; left: 5px; top: 4px; padding: 0 4px; border-radius: 4px; background: var(--bg2); font: 600 11px var(--mono); color: var(--tx); white-space: nowrap; } .dln-x.l::after { left: auto; right: 5px; }
@media (max-width: 900px) { .dln-r { grid-template-columns: 1fr; gap: 6px; } .dln-n b { display: inline; margin-right: 8px; } .dln-t span:first-child, .dln-t span:last-child { display: none; } .dln-c { margin: 0 6px; } .dln-t small:nth-child(even) { display: none; } }
`;
/** The pointer's line through every lane at once, with each market's figure at that moment. */
export function crosshair(root) {
  const clear = () => root.querySelectorAll('.dln-x').forEach(e => e.remove());
  root.addEventListener('pointermove', e => {
    const c = e.target.closest?.('.dln-c[data-dln]'), card = c?.closest('.dln'); if (!c) { clear(); return; }
    const r = c.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    for (const b of card.querySelectorAll('.dln-c[data-dln]')) { b.pts ??= JSON.parse(b.dataset.dln); let p = b.pts[0]; for (const q of b.pts) if (Math.abs(q[0] - f) < Math.abs(p[0] - f)) p = q; let x = b.querySelector('.dln-x'); if (!x) { x = document.createElement('i'); x.className = 'dln-x'; b.append(x); } x.style.left = `${f * 100}%`; x.classList.toggle('l', f > 0.8); x.dataset.v = `${p[1] > 0 ? '+' : p[1] < 0 ? '\u2212' : ''}${b.dataset.u === 'bp' ? (Math.abs(p[1]) / 100).toFixed(2) : `${Math.abs(p[1]).toFixed(1)}%`}`; }
  }); root.addEventListener('pointerleave', clear);
}
