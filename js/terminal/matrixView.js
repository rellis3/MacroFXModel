// js/terminal/matrixView.js: the Cross-asset board and the Sector rotation map (Insight tab), drawn from js/terminal/matrixCore.js.
//   Cross-asset   a grid of every asset's 1 / 5 / 20 session move (colour = which way it went, brightness = how unusual that move is for THAT asset), and a
//                 correlation matrix of daily moves (20 sessions, 120 sessions, or how far the 20 session one has moved from the 120), with the pairs that moved.
//   Rotation      the 11 US sectors against the S&P 500: a glowing map (relative strength across, momentum up) with a trail behind each sector.
// Presentation only; theme tokens only (insight.css); motion off under prefers-reduced-motion. Describes what has happened, never what comes next.
import { returnsGrid, corrMatrix, corrWords, rotation, QUADRANT_TEXT, CORR_BASKET, ASSET_BASKET } from './matrixCore.js';
import { GROUPS, metaFor } from './insightSeries.js';
import { esc } from './boardViz.js';
import { corrPast, lastFull, MIN_CHANGE } from './matrixCore.js';
import { pastRows, standing, standingText } from './boardHistory.js';

const nth = p => { const n = Math.round(p * 100); return `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')}`; };
const pct1 = x => `${x >= 0 ? '+' : '-'}${Math.abs(x * 100).toFixed(1)}%`;
const abbr = k => (k === 'dxyIce' ? 'DXY' : k.toUpperCase());
const lbl = k => metaFor(k).label;

/** The returns grid as HTML. Colour = sign of the move; brightness (--s) = percentile of the move against that asset's own history. */
export function gridHtml(g) {
  if (!g.rows.length) return '<div class="in-empty">None of the basket is in the bundle.</div>';
  const by = new Map(); for (const r of g.rows) { if (!by.has(r.group)) by.set(r.group, []); by.get(r.group).push(r); }
  const body = [...by.entries()].map(([grp, rows]) => `<tbody><tr class="in-grp"><th colspan="4">${esc(GROUPS[grp] ?? grp)}</th></tr>${rows.map(r => `<tr><th scope="row"><button type="button" class="in-link" ${r.go ? `data-go="${esc(r.go)}"` : 'disabled'}>${esc(r.label)}</button>${r.stale ? ` <i class="in-gr">stale</i>` : ''}${r.to && g.asOf && r.to !== g.asOf && !r.stale ? ` <i class="in-gr" title="This row's last close; its windows end there">to ${esc(r.to.slice(5))}</i>` : ''}</th>${r.moves.map((m, i) => m
    ? `<td><span class="in-mv ${m.chg > 0 ? 'u' : m.chg < 0 ? 'd' : ''}" style="--s:${m.pct.toFixed(2)}" title="${esc(`${['1','5','20'][i]} session move ${m.text}: bigger than ${Math.round(m.pct * 100)}% of its own such moves`)}">${esc(m.text)}</span></td>` : '<td class="muted">n/a</td>').join('')}</tr>`).join('')}</tbody>`).join('');
  return `<div class="in-tblw"><table class="in-tbl"><thead><tr><th>Market</th><th>1 session</th><th>5 sessions</th><th>20 sessions</th></tr></thead>${body}</table></div>
<p class="in-foot muted">Colour is which way it moved; brightness is how big that move is for that market against its own history (a dim cell is an ordinary move for it). Each row counts sessions back from its own last close: ${esc(g.asOf)} unless the row says otherwise, so a 20-session move here can end a day apart from one on another board.</p>`;
}

/** The correlation matrix as HTML. mode: 'short' (20 sessions), 'long' (120) or 'chg' (20 minus 120). */
export function corrHtml(c, mode = 'short', st = null) {
  if (!c.keys.length) return '<div class="in-empty">No correlation can be drawn: the bundle lacks the basket.</div>';
  const val = x => (!x ? null : mode === 'short' ? x.r20 : mode === 'long' ? x.r120 : x.r20 - x.r120);
  const scale = mode === 'chg' ? 1 : 1;
  const head = `<tr><th></th>${c.keys.map(k => `<th class="in-ch" title="${esc(lbl(k))}">${esc(abbr(k))}</th>`).join('')}</tr>`;
  const rows = c.keys.map((a, i) => `<tr><th scope="row" title="${esc(lbl(a))}">${esc(abbr(a))}</th>${c.keys.map((b, j) => {
    const x = c.cells[i][j], v = val(x);
    if (i === j) return '<td class="in-cc self"></td>';
    if (v == null) return '<td class="in-cc muted">.</td>';
    const s = Math.min(1, Math.abs(v) / scale);
    return `<td class="in-cc ${v >= 0 ? 'pos' : 'neg'}${x.moved ? ' moved' : ''}" style="--s:${s.toFixed(2)}" title="${esc(`${lbl(a)} and ${lbl(b)}: ${x.r20.toFixed(2)} over 20 sessions (${corrWords(x.r20)}), ${x.r120.toFixed(2)} over 120${x.moved ? '. The 20 session value is further from the 120 session one than its own noise.' : ''}`)}">${v.toFixed(2).replace('-0.', '-.').replace(/^0\./, '.')}</td>`;
  }).join('')}</tr>`).join('');
  const f = c.flagged.slice(0, 5).map(p => `<li><b>${esc(lbl(p.a))}</b> and <b>${esc(lbl(p.b))}</b>: ${p.r20.toFixed(2)} over the last ${c.short} sessions against ${p.r120.toFixed(2)} over ${c.long} (${corrWords(p.r20)} now, ${corrWords(p.r120)} before)</li>`).join('');
  const tabs = [['short', `${c.short} sessions`], ['long', `${c.long} sessions`], ['chg', 'What changed']].map(([m, t]) => `<button type="button" class="in-pill" data-mode="${m}" aria-pressed="${mode === m}">${t}</button>`).join('');
  return `<div class="in-pills" role="group" aria-label="Correlation window">${tabs}</div>
<div class="in-tblw"><table class="in-corr"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<p class="in-chance ${st?.word === 'high' ? 'busy' : 'quiet'}"><b>${c.flagged.length}</b> of ${c.pairs.length} pairs have a ${c.short} session correlation further from their ${c.long} session one than one correlation's own noise, and by at least ${MIN_CHANGE} (a ringed cell). ${esc(standingText(st))} Twenty daily moves are few: a single correlation is only good to about plus or minus 0.4.</p>
${f ? `<p class="in-foot"><b>The biggest changes</b></p><ul class="in-ul">${f}</ul>` : ''}
<p class="in-foot muted">Correlation of daily moves (a log change for prices and volatility, a plain difference for yields and spreads). Blue = move together, gold = move opposite ways, brighter = closer. It describes the last few weeks; it does not say the link will hold. As at the close of ${esc(c.asOf)}.</p>`;
}

/** The board in one line: which markets made a move they rarely make, and the pair whose link has changed most. Counts and figures from the two tables under it. */
export function crossLead(grid, corr) {
  const big = grid.rows.flatMap(r => r.moves.map((m, i) => (m && m.pct >= 0.95 ? { r, m, w: [1, 5, 20][i] } : null))).filter(Boolean).sort((a, b) => b.m.pct - a.m.pct), seen = new Set(), top = big.filter(x => !seen.has(x.r.key ?? x.r.label) && seen.add(x.r.key ?? x.r.label)).slice(0, 3), n = new Set(big.map(x => x.r.label)).size;
  const p = corr.flagged?.[0];
  return `<p class="in-chance quiet" style="max-width:none"><b>${n ? `${n} of ${grid.rows.length} markets ${n === 1 ? 'has made a move bigger than 95% of its own' : 'have made a move bigger than 95% of their own'}:` : 'No market has made a move bigger than 95% of its own.'}</b> ${top.map(x => `${esc(x.r.label)} ${esc(x.m.text)} over ${x.w} session${x.w === 1 ? '' : 's'}`).join(', ')}${top.length ? '.' : ''} ${p ? `<b>Links:</b> ${corr.flagged.length} of ${corr.pairs.length} pairs have changed by more than noise, most of all ${esc(lbl(p.a))} with ${esc(lbl(p.b))} (${p.r120.toFixed(2)} before, ${p.r20.toFixed(2)} now).` : '<b>Links:</b> no pair has changed by more than noise.'}</p>`;
}
export function crossHtml(grid, corr, mode, st = null) { return `${grid.rows.length && corr.keys.length ? crossLead(grid, corr) : ''}<div class="in-two"><div><h3 class="in-h">Moves across markets</h3>${gridHtml(grid)}</div><div><h3 class="in-h">How markets have been moving together</h3>${corrHtml(corr, mode, st)}</div></div>`; }

// ── the rotation map ──
const W = 640, H = 420, PADL = 46, PADR = 14, PADT = 16, PADB = 40;
export function rotationSvg(r) {
  // the scale is set by where the sectors are now and were a week ago; older tail points can run off the plot, where they are cut at its edge
  const near = r.items.flatMap(i => [i.now, ...i.trail.slice(-1)]);
  const xr = Math.max(2, ...near.map(p => Math.abs(p.rs - 100))) * 1.15, yr = Math.max(1, ...near.map(p => Math.abs(p.mom))) * 1.15;
  const X = v => PADL + ((v - 100 + xr) / (2 * xr)) * (W - PADL - PADR), Y = v => PADT + (1 - (v + yr) / (2 * yr)) * (H - PADT - PADB);
  const cx = X(100), cy = Y(0), q = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="in-q ${c}"/>`;
  const ticks = [-xr * 0.66, 0, xr * 0.66].map(d => `<text x="${X(100 + d).toFixed(1)}" y="${H - 22}" class="in-ax" text-anchor="middle">${(100 + d).toFixed(1)}</text>`).join('')
    + [-yr * 0.66, 0, yr * 0.66].map(d => `<text x="${PADL - 6}" y="${(Y(d) + 3).toFixed(1)}" class="in-ax" text-anchor="end">${d >= 0 ? '+' : ''}${d.toFixed(1)}</text>`).join('');
  // labels: beside the dot; one that would sit on another label or dot moves to the left of its dot, or down, until it is clear
  const used = r.items.map(i => [X(i.now.rs) - 6, Y(i.now.mom) - 6, 12, 12]), hit = b => used.some(u => b[0] < u[0] + u[2] && u[0] < b[0] + b[2] && b[1] < u[1] + u[3] && u[1] < b[1] + b[3]);
  const tagAt = i => {
    const x = X(i.now.rs), y = Y(i.now.mom), w = i.key.length * 6.6 + 2;
    for (const [dx, dy] of [[8, 0], [-8 - w, 0], [8, 12], [8, -12], [-8 - w, 12], [-8 - w, -12], [8, 24], [8, -24]]) { const b = [x + dx, y + dy - 6, w, 11]; if (b[0] + w <= W - PADR && b[0] >= PADL && !hit(b)) { used.push(b); return [x + dx, y + dy + 3.5]; } }
    return [x + 8, y + 3.5];
  };
  const dots = r.items.map(i => {
    const pts = [...i.trail, i.now].map(p => [X(p.rs), Y(p.mom)]);
    // the last week of the tail is drawn plainly and each older week fainter: eleven full tails were a tangle over the dots
    const path = pts.slice(1).map(([x, y], k) => `<path d="M${pts[k][0].toFixed(1)},${pts[k][1].toFixed(1)}L${x.toFixed(1)},${y.toFixed(1)}" class="in-trail" style="opacity:${[0.6, 0.16, 0.08, 0.05][pts.length - 2 - k] ?? 0.05}"/>`).join('');
    const [tx, ty] = tagAt(i);
    const [ex, ey] = pts[pts.length - 1];
    return `<g class="in-sec ${i.quadrant}"><title>${esc(`${i.label}: ${QUADRANT_TEXT[i.quadrant]}. 20 session relative strength ${i.now.rs.toFixed(1)}, momentum ${i.now.mom >= 0 ? '+' : ''}${i.now.mom.toFixed(1)}.`)}</title>
<g clip-path="url(#in-rotclip)">${path}</g><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="6" class="in-glow"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.6" class="in-pt"/>
<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="in-tag">${esc(i.key.toUpperCase())}</text></g>`;
  }).join('');
  return `<svg class="in-rot" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Sector rotation map: relative strength against the S&amp;P 500 across, momentum up. ${r.counts.map(c => `${c.n} ${c.q}`).join(', ')}."><defs><clipPath id="in-rotclip"><rect x="${PADL}" y="${PADT}" width="${W - PADR - PADL}" height="${H - PADB - PADT}"/></clipPath></defs>
${q(cx, PADT, W - PADR - cx, cy - PADT, 'leading')}${q(PADL, PADT, cx - PADL, cy - PADT, 'improving')}${q(cx, cy, W - PADR - cx, H - PADB - cy, 'weakening')}${q(PADL, cy, cx - PADL, H - PADB - cy, 'lagging')}
<line x1="${cx}" x2="${cx}" y1="${PADT}" y2="${H - PADB}" class="in-axl"/><line x1="${PADL}" x2="${W - PADR}" y1="${cy}" y2="${cy}" class="in-axl"/>
<text x="${W - PADR - 6}" y="${PADT + 14}" class="in-ql" text-anchor="end">LEADING</text><text x="${PADL + 6}" y="${PADT + 14}" class="in-ql">IMPROVING</text><text x="${W - PADR - 6}" y="${H - PADB - 8}" class="in-ql" text-anchor="end">WEAKENING</text><text x="${PADL + 6}" y="${H - PADB - 8}" class="in-ql">LAGGING</text>
${ticks}<text x="${(PADL + W - PADR) / 2}" y="${H - 4}" class="in-ax" text-anchor="middle">relative strength over ${r.rsWin} sessions (100 = level with the S&amp;P 500)</text>
<text transform="translate(11 ${(PADT + H - PADB) / 2}) rotate(-90)" class="in-ax" text-anchor="middle">momentum (change over ${r.momWin} sessions)</text>${dots}</svg>`;
}
/** The quadrant names are about the sector AGAINST the S&P 500, not its own price: "weakening" stood beside a sector up on the week (review 2026-12-29). */
const REL_WORD = { leading: 'ahead by more than a week ago', weakening: 'ahead by less than a week ago', lagging: 'behind by more than a week ago', improving: 'behind by less than a week ago' };
export function rotationHtml(r) {
  if (!r) return '<div class="in-empty">The bundle has no S&amp;P 500 ETF or no sector ETFs, so the rotation map cannot be drawn.</div>';
  const rows = r.items.map(i => `<tr><td class="in-rk">${i.rank}</td><th scope="row">${esc(i.label)} <i class="in-gr">${esc(i.key.toUpperCase())}</i></th><td><span class="in-mv ${i.rel20 >= 0 ? 'u' : 'd'}" style="--s:${Math.min(1, Math.abs(i.rel20) / 10).toFixed(2)}">${i.rel20 >= 0 ? '+' : '-'}${Math.abs(i.rel20).toFixed(1)}</span></td><td>${i.abs20 == null ? 'n/a' : pct1(i.abs20)}</td><td>${i.abs5 == null ? 'n/a' : pct1(i.abs5)}</td><td class="in-qc ${i.quadrant}">${i.quadrant} <i class="in-gr">${REL_WORD[i.quadrant]}</i></td></tr>`).join('');
  const lead = r.items.filter(i => i.quadrant === 'leading').map(i => i.label), imp = r.items.filter(i => i.quadrant === 'improving').map(i => i.label);
  const read = `Over the last ${r.rsWin} sessions ${r.counts.find(c => c.q === 'leading').n + r.counts.find(c => c.q === 'weakening').n} of 11 sectors beat the S&P 500. ${lead.length ? `Further ahead than a week ago: ${lead.join(', ')}. ` : 'None is further ahead than a week ago. '}${imp.length ? `Behind by less than a week ago: ${imp.join(', ')}.` : ''}`;
  // one number for the balance: the plain average lead over the S&P 500 of four cyclical sectors against three defensive ones, from the rows below
  const avg = ks => { const v = r.items.filter(i => ks.includes(i.key) && Number.isFinite(i.rel20)); return v.length === ks.length ? v.reduce((a, i) => a + i.rel20, 0) / v.length : null; }, cy = avg(['xly', 'xli', 'xlb', 'xlf']), de = avg(['xlp', 'xlu', 'xlv']), sp = x => `${x >= 0 ? '+' : '-'}${Math.abs(x).toFixed(1)}`;
  const bal = cy == null || de == null ? '' : ` <b title="Plain averages of the first column: consumer discretionary, industrials, materials and financials, against staples, utilities and health care">Cyclicals ${sp(cy)} points against the S&amp;P, defensives ${sp(de)}.</b>`;
  return `<p class="in-chance quiet">${esc(read)}${bal}</p><div class="in-rotw">${rotationSvg(r)}
<div class="in-tblw"><table class="in-tbl"><thead><tr><th>#</th><th>Sector</th><th>vs S&amp;P ${r.rsWin}s (pts)</th><th>${r.rsWin} sessions</th><th>5 sessions</th><th>Against the S&amp;P</th></tr></thead><tbody>${rows}</tbody></table></div></div>
<p class="in-foot muted">Each dot is where a sector stands against the S&amp;P 500 now; the bright tail is the last five sessions and the faint ones the three weeks before (cut where they leave the map). "Weakening" and "improving" compare the ${r.rsWin}-session lead over the S&amp;P 500 now with the same lead ${r.momWin} sessions ago. They are not about the last week alone: a sector can beat the index this week and still read weakening, because a better week has dropped out of the ${r.rsWin} sessions. Describes where money has been going. It is not a forecast: we have not found that rotation continues, so read it as context. As at the close of ${esc(r.asOf)}.</p>`;
}

function wire(host, ctx, redraw, state) {
  const onClick = e => {
    const t = e.target.closest?.('button'); if (!t || !host.contains(t)) return;
    if (t.dataset.go) { ctx.go?.(t.dataset.go); return; }
    if (t.dataset.mode) { state.mode = t.dataset.mode; redraw(); }
  };
  host.addEventListener('click', onClick);
  return () => host.removeEventListener('click', onClick);
}
export function mountCross(host, ctx) {
  const state = { mode: 'short' }; let g = null, c = null, st = null, alive = true;
  const redraw = () => { if (g && c) host.innerHTML = crossHtml(g, c, state.mode, st); };
  const off = wire(host, ctx, redraw, state);
  host.innerHTML = '<div class="in-empty">Reading the daily market bundle…</div>';
  ctx.getBundle().then(b => { if (!alive) return; if (!b?.ok) { host.innerHTML = `<div class="in-empty">${esc(b?.error || 'The daily market bundle is not available.')}</div>`; return; } g = returnsGrid(b, ASSET_BASKET); const end = lastFull(b, CORR_BASKET); c = corrMatrix(b, CORR_BASKET, { end }); st = standing(c.flagged.length, corrPast(b, pastRows(end + 1, { from: 125 }), CORR_BASKET, c.pairs.length)); redraw(); });
  return { destroy() { alive = false; off(); } };
}
export function mountRotation(host, ctx) {
  let alive = true; const off = wire(host, ctx, () => {}, {});
  host.innerHTML = '<div class="in-empty">Reading the daily market bundle…</div>';
  ctx.getBundle().then(b => { if (!alive) return; if (!b?.ok) { host.innerHTML = `<div class="in-empty">${esc(b?.error || 'The daily market bundle is not available.')}</div>`; return; } host.innerHTML = rotationHtml(rotation(b)); });
  return { destroy() { alive = false; off(); } };
}
