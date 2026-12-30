// js/terminal/oiFlowView.js: "Strikes through the day" under the OI Replay chart (owner 2026-12-23). The 15-minute captures of the real CME options:
// each strike's gamma beside the future's own path, every change split into price moving and new trading, and calls against puts through the day.
// The arithmetic is oiFlowCore.js. Data: /api/fop-intraday?view=strikes. It follows the tab's day, market and replay clock and shows nothing after the clock.
// CONTEXT ONLY: it names no trade. Its prices are the future's, not the spot chart's, so strikes sit where they really are.
import * as F from './oiFlowCore.js';
import { hhmm, DAY, dayLabel } from './oiReplayCore.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KEY = 'deskOiFlow.v1', REFRESH_MS = 5 * 60e3;
const COL = { C: 'var(--dn)', P: 'var(--up)' };   // the tab's own colours for calls and puts (its book by strike)

export function attachOiFlow({ host, win = window, store = null, getJson, view }) {
  const cfg = { open: true, book: 'today', base: '0' };
  try { const c = JSON.parse(store?.getItem(KEY) || '{}'); for (const k of Object.keys(cfg)) if (typeof c[k] === typeof cfg[k]) cfg[k] = c[k]; } catch { /* defaults */ }
  const save = () => { try { store?.setItem(KEY, JSON.stringify(cfg)); } catch { /* private window */ } };
  const cache = new Map();   // key -> { day, at, error }
  let dead = false, drawn = '', pick = null, pickFor = '', busy = '', ro = null, width = 0, timer = null;
  const seg = (id, opts, cur, label) => `<span class="or-seg" data-flow="${id}" role="group" aria-label="${esc(label)}">${opts.map(([v, lab, title]) => `<button type="button" data-v="${v}" aria-pressed="${cur === v}" title="${esc(title)}">${esc(lab)}</button>`).join('')}</span>`;
  const today = () => new Date(F.withClock({ t: [Date.now()] }).s[0] * 1000).toISOString().slice(0, 10);
  const fmtK = F.fmtStrike, bookOf = v => F.bookFor(v.pair, cfg.book);
  const keyOf = v => `${F.ROOTS[v.pair]}|${v.date}|${bookOf(v)}`;

  async function fetchDay(v, force = false) {
    const k = keyOf(v); if (busy === k || (cache.has(k) && !force)) return;
    busy = k;
    let rec;
    try {
      const j = await getJson(`/api/fop-intraday?sym=${F.ROOTS[v.pair]}&date=${v.date}&view=strikes&book=${bookOf(v)}`);
      rec = j?.ok ? { day: j.day ? F.withClock(j.day) : null } : { error: j?.error || 'the captures did not load' };
    } catch (e) { rec = { error: e.message }; }
    if (busy === k) busy = '';
    if (dead) return;
    if (!(rec.error && cache.get(k)?.day)) { cache.set(k, rec); if (cache.size > 12) cache.delete(cache.keys().next().value); }   // a failed refresh keeps what was shown
    paint();
  }
  function sync() {
    if (dead) return;
    const v = view();
    if (v.pair && v.date && v.open && cfg.open && F.ROOTS[v.pair] && v.date >= F.FIRST_DAY) fetchDay(v);
    // a replay ticks many times between captures: redraw only when something on the panel would change
    const rec = v.pair && cache.get(keyOf(v)), now = `${v.pair}|${v.date}|${v.replay}|${v.blind}|${JSON.stringify(cfg)}|${!!rec}|${rec?.day ? F.indexAt(rec.day.s, v.T) : ''}`;
    if (v.replay && now === drawn) return;
    drawn = now; paint();
  }
  timer = win.setInterval?.(() => { const v = view(); if (v.open && cfg.open && !v.replay && v.pair && F.ROOTS[v.pair] && v.date === today() && !win.document?.hidden) fetchDay(v, true); }, REFRESH_MS);

  // ── drawing (at the panel's own width, so text keeps its size) ──
  const linePath = (pts, X, Y, f) => F.runs(pts, f).map(r => r.map((p, k) => `${k ? 'L' : 'M'}${X(p.s).toFixed(1)} ${Y(p[f]).toFixed(1)}`).join('') + (r.length === 1 ? 'h2' : '')).join('');
  const holesSvg = (s, X, y0, y1) => F.holes(s).map(g => `<rect class="of-hole" x="${X(g.a).toFixed(1)}" y="${y0}" width="${Math.max(1, X(g.b) - X(g.a)).toFixed(1)}" height="${y1 - y0}"><title>No capture from ${hhmm(g.a)} to ${hhmm(g.b)}</title></rect>`).join('');
  const ticks = (a, b, w) => { const st = [1, 2, 3, 4, 6].map(h => h * 3600).find(h => (b - a) / h * 46 <= w) ?? 6 * 3600, out = []; for (let t = Math.ceil(a / st) * st; t <= b; t += st) out.push(t); return out; };

  // an hour label is centred on its own tick (drawn to the right of it, 10:00 sat over 09:16)
  const tickSvg = (x, y0, y, t) => `<line class="of-ax" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y0}" y2="${y0 + 4}"/><text class="of-t" x="${Math.max(15, x).toFixed(1)}" y="${y}" text-anchor="middle">${hhmm(t)}</text>`;
  function mainSvg(d, i, rows, W, blind) {
    const H = 380, top = 22, bot = H - 20, narrow = W < 560, axis = 56, pathW = Math.round((W - axis) * (narrow ? 0.4 : 0.5)), bx0 = pathW + axis, half = (W - bx0) / 2 - 4, mid = bx0 + half + 2;
    const path = d.px.slice(0, i + 1), px = path[i], xs = F.inView(rows, path, px); if (!xs.length) return '';
    const lo = Math.min(xs[0].K, ...path), hi = Math.max(xs.at(-1).K, ...path), pad = (hi - lo || 1) * 0.04;
    const Y = p => bot - (p - lo + pad) / (hi - lo + 2 * pad) * (bot - top);
    const s0 = d.s[0], s1 = Math.max(d.s[i], s0 + 3600), X = s => 4 + (s - s0) / (s1 - s0) * (pathW - 10);
    const gaps = xs.slice(1).map((r, k) => Y(xs[k].K) - Y(r.K)), gmin = gaps.length ? Math.min(...gaps) : 16, bh = Math.max(2, Math.min(13, gmin * 0.72));
    const max = Math.max(1, ...xs.flatMap(r => [r.C.size, r.P.size]));
    let lastY = Infinity;
    const bars = xs.map(r => {
      const y = Y(r.K), lab = lastY - y >= 12 ? (lastY = y, `<text class="of-k${r.K === pick ? ' on' : ''}" x="${pathW + axis / 2}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle">${fmtK(r.K)}</text>`) : '';
      const bar = cp => {
        const x = r[cp], w = x.size / max * half, tw = Math.max(0, Math.min(w, x.trade / max * half)), dir = cp === 'C' ? 1 : -1, at = (a, b) => (dir < 0 ? mid - b : mid + a);
        return `<rect x="${at(0, w - tw).toFixed(1)}" y="${(y - bh / 2).toFixed(1)}" width="${Math.max(0, w - tw).toFixed(1)}" height="${bh.toFixed(1)}" style="fill:${COL[cp]};opacity:.38"/><rect x="${at(w - tw, w).toFixed(1)}" y="${(y - bh / 2).toFixed(1)}" width="${tw.toFixed(1)}" height="${bh.toFixed(1)}" style="fill:${COL[cp]}"/>`;
      };
      const tip = ['C', 'P'].map(cp => `${cp === 'C' ? 'Calls' : 'Puts'} ${F.money(r[cp].size)} (price ${F.signed(r[cp].price)}, new trading ${F.signed(r[cp].trade)})`).join('\n');
      return `<g class="of-row" data-strike="${r.K}"><rect class="of-hit${r.K === pick ? ' on' : ''}" x="${pathW}" y="${(y - Math.max(bh, Math.min(gmin, 14)) / 2).toFixed(1)}" width="${W - pathW}" height="${Math.max(bh, Math.min(gmin, 14)).toFixed(1)}"/>${bar('C')}${bar('P')}${lab}<title>Strike ${fmtK(r.K)}${r.late ? ' (first recorded part-way through)' : ''}\n${tip}</title></g>`;
    }).join('');
    return `<svg width="${W}" height="${H}" role="img" aria-label="Price through the day beside the gamma at each strike">
${holesSvg(d.s.slice(0, i + 1), X, top, bot)}${ticks(s0, s1, pathW).map(t => tickSvg(X(t), bot, H - 5, t)).join('')}
<text class="of-t" x="4" y="12">Future${blind ? '' : ` ${esc(d.fut ?? '')}`}</text><text class="of-t" x="${mid - 6}" y="12" text-anchor="end">puts</text><text class="of-t" x="${mid + 6}" y="12">calls</text><text class="of-t" x="${W - 2}" y="12" text-anchor="end">full bar ${F.money(max)}</text>
<line class="of-ax" x1="${mid}" x2="${mid}" y1="${top}" y2="${bot}"/>${bars}
<path class="of-px" d="${linePath(path.map((p, k) => ({ s: d.s[k], p })), X, Y, 'p')}"/><line class="of-now" x1="0" x2="${W}" y1="${Y(px).toFixed(1)}" y2="${Y(px).toFixed(1)}"/><circle class="of-dot" cx="${X(d.s[i]).toFixed(1)}" cy="${Y(px).toFixed(1)}" r="3.5"/></svg>`;
  }
  function lineSvg(d, i, b, W) {
    const H = 130, top = 8, bot = H - 18, pts = F.strikeLine(d, pick, b, i), max = Math.max(1, ...pts.flatMap(p => [p.size ?? 0, p.still ?? 0]));
    const s0 = d.s[0], s1 = Math.max(d.s[i], s0 + 3600), X = s => 4 + (s - s0) / (s1 - s0) * (W - 70), Y = v => bot - v / max * (bot - top);
    return `<svg width="${W}" height="${H}" role="img" aria-label="Size of the ${esc(fmtK(pick))} strike through the day">${holesSvg(d.s.slice(0, i + 1), X, top, bot)}<line class="of-ax" x1="0" x2="${W - 62}" y1="${bot}" y2="${bot}"/><path class="of-still" d="${linePath(pts, X, Y, 'still')}"/><path class="of-size" d="${linePath(pts, X, Y, 'size')}"/>
<text class="of-t" x="${W - 58}" y="${top + 8}">${F.money(max)}</text>${ticks(s0, s1, W - 70).map(t => tickSvg(X(t), bot, H - 4, t)).join('')}</svg>`;
  }
  function balSvg(d, i, W) {
    const H = 96, top = 6, bot = H - 18, m = (top + bot) / 2, pts = F.balance(d, i), s0 = d.s[0], s1 = Math.max(d.s[i], s0 + 3600), X = s => 4 + (s - s0) / (s1 - s0) * (W - 70), Y = v => m - v * (m - top);
    const area = F.runs(pts).map(r => `M${X(r[0].s).toFixed(1)} ${m}${r.map(p => `L${X(p.s).toFixed(1)} ${Y(p.bal).toFixed(1)}`).join('')}L${X(r.at(-1).s).toFixed(1)} ${m}Z`).join('');
    const id = 'of' + Math.random().toString(36).slice(2, 8);
    return `<svg width="${W}" height="${H}" role="img" aria-label="Calls against puts through the day"><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${m}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${m}" width="${W}" height="${H}"/></clipPath>${holesSvg(d.s.slice(0, i + 1), X, top, bot)}<path d="${area}" clip-path="url(#${id}a)" style="fill:${COL.C};opacity:.55"/><path d="${area}" clip-path="url(#${id}b)" style="fill:${COL.P};opacity:.55"/><line class="of-ax" x1="0" x2="${W - 62}" y1="${m}" y2="${m}"/>
<text class="of-t" x="${W - 58}" y="${top + 9}">all calls</text><text class="of-t" x="${W - 58}" y="${bot}">all puts</text>${ticks(s0, s1, W - 70).map(t => tickSvg(X(t), bot, H - 4, t)).join('')}</svg>`;
  }

  function body(v) {
    if (!v.pair || !v.date) return '<p class="muted or-note">No day loaded yet.</p>';
    if (!F.ROOTS[v.pair]) return '<p class="muted or-note">No intraday option captures for this market. They cover the S&amp;P 500, Nasdaq 100, Russell 2000, gold, silver and the euro.</p>';
    if (v.date < F.FIRST_DAY) return `<p class="muted or-note">${v.blind ? 'No intraday option captures for this day.' : 'No intraday option captures for this day: they start on 10 December 2026.'}</p>`;
    const rec = cache.get(keyOf(v));
    if (!rec) return '<p class="muted or-note">Loading the captures…</p>';
    if (rec.error) return `<p class="or-warn">The captures did not load: ${esc(rec.error)}. <button type="button" class="btn" data-flow-retry="1">Try again</button></p>`;
    const d = rec.day;
    if (!d) return `<p class="muted or-note">Nothing was captured for this ${bookOf(v) === 'today' ? "day's expiring options" : 'book on this day'}. The captures only run while the laptop and the IBKR Gateway are on.</p>`;
    const i = F.indexAt(d.s, v.T);
    if (i < 0) return `<p class="muted or-note">The first capture of this day landed at ${hhmm(d.s[0])} London. Nothing is shown before it.</p>`;
    const b = F.baseIndex(d.s, i, +cfg.base), rows = F.strikes(d, b, i);
    if (!rows.length) return '<p class="muted or-note">This capture holds no strikes.</p>';
    const pf = `${keyOf(v)}`; if (pickFor !== pf || !rows.some(r => r.K === pick)) { pickFor = pf; pick = F.movers(rows, 1)[0]?.K ?? rows[0].K; }
    const W = Math.max(280, width || host.clientWidth - 26 || 700), two = W >= 760, hw = two ? Math.floor((W - 16) / 2) : W;
    const isToday = !v.replay && !v.blind && v.date === today(), nowS = F.withClock({ t: [Date.now()] }).s[0], age = Math.round((nowS - d.s[i]) / 60);
    const hs = F.holes(d.s.slice(0, i + 1)), day0 = Math.floor(d.s[0] / DAY) * DAY, endS = d.cutMs ? F.withClock({ t: [d.cutMs] }).s[0] : day0 + 21.5 * 3600;
    const expired = isToday && d.cutMs && Date.now() >= d.cutMs, warn = [];
    if (isToday && !expired && age > 30) warn.push(`The last capture is ${age >= 120 ? `${Math.round(age / 60)} hours` : `${age} minutes`} old, so this is not the current picture.`);
    if (!v.replay && !isToday && i === d.s.length - 1 && endS - d.s[i] > 3600) warn.push(`The captures stopped at ${hhmm(d.s[i])}; the rest of the day was not recorded.`);
    if (hs.length) warn.push(`Not recorded: ${hs.map(g => `${hhmm(g.a)} to ${hhmm(g.b)}`).join(', ')} (shaded).`);
    const last = F.balance(d, i).at(-1), mv = F.movers(rows, 8);
    const cell = x => `<td class="num">${F.signed(x)}</td>`;
    return `<div class="of-meta muted">Capture ${hhmm(d.s[i])} London${isToday ? ' (latest)' : ''} · prices in it are 10 to 15 minutes older · ${i + 1} capture${i ? 's' : ''} so far${v.blind ? '' : bookOf(v) === 'today' ? ` · options expiring on ${esc(dayLabel(v.date, { year: false }))}${d.cutMs && Date.now() >= d.cutMs ? ', finished' : ''}` : ` · ${d.expiries.length} expiries, ${esc(d.expiries[0].slice(5))} to ${esc(d.expiries.at(-1).slice(5))}`} · future ${fmtK(d.px[i])} · strikes and prices here are the future's own, not the spot prices of the chart above</div>
${warn.map(w => `<div class="or-warn">${esc(w)}</div>`).join('')}
<div class="of-svg">${mainSvg(d, i, rows, W, v.blind)}</div>
<p class="or-note"><b class="of-swatch"></b>Bright part: new trading since ${hhmm(d.s[b])}. Pale part: what was already there, resized by price. ${esc(F.readOf(rows, fmtK))} Each figure is rounded on its own, so parts can miss their total by 0.1.</p>
<div class="of-two" style="grid-template-columns:${two ? '1fr 1fr' : '1fr'}">
<div><div class="or-h"><span class="or-k">Biggest changes since ${hhmm(d.s[b])}</span></div><div class="of-tblwrap"><table class="or-tbl"><thead><tr><th>Strike</th><th class="num">Size now</th><th class="num" title="The change in size had nobody traded since: price, volatility and the clock">Price moved</th><th class="num" title="The gamma, at today's price, of the contracts traded since">New trading</th></tr></thead><tbody>${mv.map(x => `<tr data-strike="${x.K}" class="of-pick${x.K === pick ? ' on' : ''}"><td>${fmtK(x.K)} ${x.cp === 'C' ? 'calls' : 'puts'}${x.late ? ' *' : ''}</td><td class="num">${F.money(x.size)}</td>${cell(x.price)}${cell(x.trade)}</tr>`).join('')}</tbody></table></div>${mv.some(x => x.late) ? '<p class="muted or-note">* First recorded part-way through; its change counts from then.</p>' : ''}</div>
<div><div class="or-h"><span class="or-k">Strike ${fmtK(pick)}, calls and puts</span><span class="muted">click a strike to change it</span></div>${lineSvg(d, i, b, hw)}<p class="muted or-note">Solid: its size. Dashed: its size had nobody traded since ${hhmm(d.s[b])}. Where the two move together, it is price, not trading.</p>
<div class="or-h"><span class="or-k">Calls against puts</span><span class="muted">${F.money(last.calls)} calls · ${F.money(last.puts)} puts</span></div>${balSvg(d, i, hw)}</div>
</div>
<p class="muted or-note">Size is dollar gamma for a 1% move: contracts held at the start of the day plus everything traded since, as if every trade opened a position, so it is the most it could be. New trading also gathers wherever price is. Every contract has a buyer and a seller and the feed does not say who started the trade, so more puts does not mean more sellers. Whether a growing strike says anything about where price goes next is untested here. This is not a signal.</p>`;
  }
  function paint() {
    if (dead) return;
    const v = view(), sc = host.querySelector('.of-tblwrap')?.scrollLeft ?? 0;
    host.innerHTML = `<div class="of-head"><button type="button" class="of-title" data-flow-open="1" aria-expanded="${cfg.open}"><span aria-hidden="true">${cfg.open ? '▾' : '▸'}</span> Strikes through the day</button>${cfg.open ? (F.LATER_ONLY.has(v.pair) ? '<span class="muted" title="On the day they expire, the feed is too noisy to split price from trading">Later expiries only</span>' : seg('book', F.BOOKS, cfg.book, 'Which expiries')) + seg('base', F.BASES, cfg.base, 'Measure the change from') : ''}</div>${cfg.open ? body(v) : ''}`;
    const w = host.querySelector('.of-tblwrap'); if (w) w.scrollLeft = sc;
  }
  function onClick(e) {
    const t = e.target, b = t.closest?.('[data-flow] button'), s = t.closest?.('[data-strike]');
    if (t.closest?.('[data-flow-open]')) { cfg.open = !cfg.open; save(); sync(); }
    else if (t.closest?.('[data-flow-retry]')) { cache.delete(keyOf(view())); sync(); }
    else if (b) { cfg[b.parentElement.dataset.flow] = b.dataset.v; save(); sync(); }
    else if (s) { pick = +s.dataset.strike; paint(); }
  }
  host.addEventListener('click', onClick);
  if (win.ResizeObserver) { ro = new win.ResizeObserver(() => { const w = Math.floor(host.clientWidth - 26); if (w > 0 && Math.abs(w - width) > 2) { width = w; paint(); } }); ro.observe(host); }
  paint();
  return { sync, paint, destroy() { dead = true; ro?.disconnect(); win.clearInterval?.(timer); host.removeEventListener('click', onClick); host.innerHTML = ''; } };
}
