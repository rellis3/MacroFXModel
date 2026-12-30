/**
 * The Options tab's BOOK PANELS — the OI Lab v2 cards that are pure functions of one stored option book, rebuilt as
 * terminal panels (owner, 2026-12-20: "make them fit into desk terminal ... redesign so it feels right").
 *
 *   zonesHtml       OI Lab card 03, "Zones near price"            the biggest gamma zones above and below spot
 *   expiryHtml      OI Lab card 04, "When the gamma expires"      how much of the book's gamma leaves at each expiry
 *   gammaPriceHtml  OI Lab card 05, "Gamma by price level"        net gamma per price bucket, whole book against near
 *   rippleHtml      OI Lab card 05b, "What each level is made of" each band's gamma split by days to expiry
 *   heatHtml        OI Lab card A, "Strike against expiry"        every strike in every expiry by share of book gamma
 *
 * Not a code shift: OI Lab draws these at a fixed 1000-1500px against its own palette and ids, writes into `#zones`,
 * `#timebar`, `#bars`, `#ripple`, `#heat`, and leans on page globals (CUR, PEAKS, showTip). These take the book and the
 * width and return a string, use the terminal's own tokens (var(--up) / var(--dn) / var(--gold) / var(--pur)), and carry
 * the Evidence Book's verdict in the panel rather than in a page-wide legend.
 *
 * WHAT THESE MAY SAY. All five are pictures of positioning. The gamma-range effect is an equity-index RANGE statement
 * (gex-range-es validated, gex-range underpowered) and does not carry on FX, and the option lines came back null against
 * shifted placebo lines, so no panel here says a level will hold, break or attract price. "Long gamma" and "short gamma"
 * per price band describe the modelled book at that strike, never a forecast and never the market's state (js/gammaState.js).
 *
 * Input `D` is js/gammaLiveChart.js deriveBook(entry): { e, L {strikes, series}, ser, spot, rm, use, nearUse, idx, total,
 * share, nearShare, flip, mp, cw, pw }. `peaks` is gammaField(D, bars).peaks. Both already computed by the gamma panel.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsBook.test.mjs.
 */

import { levelsOf, namedAt } from '../optionLevels.js';
import { finishedWords } from '../liveBook.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Price at the market's own precision, the rule the read and the gamma panel use. */
export const px = (p, spot = p) => (!fin(p) ? '–' : (+p).toFixed(!fin(spot) ? 2 : Math.abs(spot) >= 1000 ? 1 : Math.abs(spot) >= 100 ? 2 : Math.abs(spot) < 10 ? 4 : 2));
const pct1 = v => (fin(v) ? `${v.toFixed(1)}%` : '–');
const empty = what => `<p class="muted" style="margin:0">${esc(what)}</p>`;
/** The one sentence every one of these panels ends on. */
export const DESCRIPTIVE_NOTE = 'A picture of where the book sits. In our tests price held at these option levels no more often than at made-up levels beside them, so nothing here says a level will hold or break.';

/** Which book these pictures are drawn from, in one line: the open interest is the saved capture; the price is the live one the store was moved to when it was read (2026-12-29: none of them said so). */
export function bookStamp(D) {
  const t = fin(D?.e?.savedAtMs) ? D.e.savedAtMs : null, at = t ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(t).replace(',', '') : D?.e?.savedAt ? String(D.e.savedAt) : null;
  return `CME open interest captured ${at ? `${esc(at)} London` : 'at an unstated time'}${fin(D?.spot) ? `, drawn around the live price when this page read it, ${px(D.spot)}` : ''}.${finishedWords(D?.e) ? ` ${finishedWords(D.e)}` : ''}`;
}
/** The one price grid of the by-price pictures (this file and the Greek layers), so a band has one centre everywhere. */
export const GRID = { nb: 24, span: 1.6 };
/** The site's named levels that fall in a band: the headline four and the main expiry's re-priced flip, each with its own price, so a band's centre is not read as the level's price. */
function bandLevels(D, core, p0, p1) {
  const L = core ? levelsOf(core).filter(l => l.headline || (l.kind === 'gex_flip' && l.book === 'main')) : [];
  if (L.length) return L.filter(l => l.price >= p0 && l.price < p1).map(l => ({ t: `${namedAt(l, core?.gamma?.price ?? core?.spot).short}${l.kind === 'gamma_switch' ? '' : ', main'} ${px(l.price, D.spot)}`, flip: /flip|switch/.test(l.kind) }));
  return [[D.flip, 'Flip, re-priced, main'], [D.mp, 'Max pain, main']].filter(([p]) => fin(p) && p >= p0 && p < p1).map(([p, t], i) => ({ t: `${t} ${px(p, D.spot)}`, flip: /Flip/.test(t) }));
}

/** Percentile of an array, for scaling bars against outliers. */
export function pctl(xs, q) {
  const a = xs.filter(fin).sort((x, y) => x - y); if (!a.length) return 0;
  return a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))];
}

/** Which expiry a price band's gamma mostly comes from: the series with the most |net| within two tenths of a ref move. */
export function sourceAt(D, P) {
  if (!D?.L?.strikes || !D.ser) return '–';
  const tol = (D.rm || 0) * 0.1, ks = D.L.strikes;
  let best = null, bv = 0;
  for (const s of D.ser) {
    let t = 0;
    ks.forEach((k, i) => { if (Math.abs(k - P) <= tol) t += Math.abs(s.net[i] || 0); });
    if (t > bv) { bv = t; best = s; }
  }
  return best ? (best.rest ? laterWords(D) : `${best.dte}d`) : '–';
}
/** The expiries the "later" group adds together, naming the main expiry when it is one of them. */
export function laterWords(D) {
  const own = D?.ser?.filter(s => !s.rest && fin(s.dte)).map(s => s.dte) ?? [], main = D?.e?.dte, after = own.length ? Math.max(...own) : null;
  return `later${after != null ? ` than ${after}d` : ''}${fin(main) && !own.includes(main) ? ` (with the main expiry, ${main}d)` : ''}`;
}

/** ── OI Lab 03: the biggest gamma zones each side of spot, as a terminal table. */
export function zonesHtml(D, peaks = [], { n = 3, core = null } = {}) {
  if (!D?.L || !peaks.length) return empty('No gamma zones in this book.');
  const mx = Math.max(...peaks.map(f => Math.abs(f.v))) || 1;
  const above = peaks.filter(f => f.P > D.spot).sort((a, b) => a.P - b.P).slice(0, n).reverse();
  const below = peaks.filter(f => f.P <= D.spot).sort((a, b) => b.P - a.P).slice(0, n);
  const row = f => {
    const up = f.v >= 0, col = up ? 'var(--up)' : 'var(--dn)';
    return `<tr><td>${px(f.P, D.spot)}</td><td>${((f.P / D.spot - 1) * 100).toFixed(2)}%</td>`
      + `<td style="color:${col}">${up ? 'long gamma' : 'short gamma'}</td>`
      + `<td><span style="display:inline-block;height:6px;border-radius:3px;background:${col};width:${Math.max(6, Math.round(Math.abs(f.v) / mx * 70))}px"></span> <span class="muted">${Math.round(Math.abs(f.v) / mx * 100)}</span></td>`
      + `<td class="muted">${esc(sourceAt(D, f.P))}</td></tr>`;
  };
  return `<table class="ob-t"><thead><tr><th>Level</th><th title="From the live price when this page read the book, on the row in the middle">From the price</th><th>Modelled as</th><th title="Against the largest zone of this book, which is 100">Size, largest = 100</th><th title="The expiry that holds most of the gamma there, in days from today">Mostly from</th></tr></thead><tbody>`
    + above.map(row).join('')
    + `<tr class="ob-spot"><td>${px(D.spot, D.spot)}</td><td colspan="4">price when this page read the book</td></tr>`
    + below.map(row).join('')
    + `</tbody></table><p class="ob-note muted">${bookStamp(D)} ${DESCRIPTIVE_NOTE}</p>`;
}

const mainShare = (D, core) => { const a = (D?.e?.totalCallOI ?? 0) + (D?.e?.totalPutOI ?? 0), b = core?.gamma?.bookOI, t = (b?.calls ?? 0) + (b?.puts ?? 0); return a > 0 && t > 0 ? a / t * 100 : null; };
const nextDte = D => { const d = Math.min(...D.ser.filter(s => !s.rest && fin(s.dte)).map(s => s.dte)); return fin(d) ? ` (the nearest has ${d} days)` : ''; };
/** ── OI Lab 04: how much of the book's gamma expires when. */
export function expiryHtml(D, { core = null } = {}) {
  if (!D?.L || !D.ser?.length) return empty('No per-expiry book stored for this market.');
  const segs = D.ser.map((s, j) => {
    const near = D.nearUse.includes(j), share = D.share[j] ?? 0;
    return `<div class="ob-seg${near ? ' on' : ''}" style="flex:${Math.max(share, 2)}" title="${esc(s.rest ? laterWords(D) : `${s.dte} days to expiry${s.dte === D.e?.dte ? ' (the main expiry)' : ''}`)}: ${pct1(share)} of the book's gamma">`
      + `<b>${esc(s.rest ? 'later' : `${s.dte}d${s.dte === D.e?.dte ? ' main' : ''}`)}</b><span>${Math.round(share)}%</span></div>`;
  }).join('');
  return `<div class="ob-bar">${segs}</div>`
    + `<p class="ob-note muted">${D.nearNone ? `Nothing in this book expires within three days${nextDte(D)}, so no block is amber.` : `The amber blocks are everything expiring within three days: <b>${pct1(D.nearShare)}</b> of the book's gamma. The more amber, the more of today's modelled hedging comes from contracts about to expire.`} ${D.ser.some(s => s.rest) && fin(D.e?.dte) && !D.ser.some(s => !s.rest && s.dte === D.e.dte) ? `The main expiry (${D.e.dte} days${mainShare(D, core) != null ? `, ${pct1(mainShare(D, core))} of the open contracts` : ''}) is inside "later". ` : ''}Days are counted from today. ${bookStamp(D)}</p>`;
}

/** Bucket the book into NB price bands around spot: total net gamma and the near-expiry part of it. */
export function priceBuckets(D, { nb = GRID.nb, span = GRID.span } = {}) {
  if (!D?.L?.strikes || !D.ser) return null;
  const lo = D.spot - span * D.rm, hi = D.spot + span * D.rm, bw = (hi - lo) / nb;
  if (!(bw > 0)) return null;
  const tot = new Array(nb).fill(0), near = new Array(nb).fill(0);
  D.L.strikes.forEach((k, i) => {
    if (k < lo || k >= hi) return;
    const b = Math.min(nb - 1, Math.floor((k - lo) / bw));
    D.ser.forEach((s, j) => { const v = s.net[i] || 0; tot[b] += v; if (D.nearUse.includes(j)) near[b] += v; });
  });
  return { lo, hi, bw, nb, tot, near };
}

/** ── OI Lab 05: net gamma per price band, whole book (faint) against the part expiring within three days (bright). */
export function gammaPriceHtml(D, { width = 760, core = null } = {}) {
  const B = priceBuckets(D); if (!B) return empty('No gamma ladder in this book.');
  // the longest bar is the scale: cut at the 95th percentile, a 14% band drew as long as a 9% one (2026-12-30)
  const m = Math.max(...B.tot.map(Math.abs), ...B.near.map(Math.abs)) || 1;
  const rowH = 19, T = 30, L = 118, R = 210, H = T + B.nb * rowH + 12;
  const W = Math.max(520, width), zx = L + (W - L - R) / 2, half = (W - L - R) / 2 * 0.96;
  const bx = v => Math.max(-1, Math.min(1, v / m)) * half;
  let h = `<text x="${(zx - half / 2).toFixed(0)}" y="16" text-anchor="middle" fill="var(--dn)" font-size="11">&#9668; short gamma</text>`
    + `<text x="${(zx + half / 2).toFixed(0)}" y="16" text-anchor="middle" fill="var(--up)" font-size="11">long gamma &#9658;</text>`
    + `<line x1="${zx}" x2="${zx}" y1="${T - 6}" y2="${H - 10}" stroke="var(--line2)"/>`;
  for (let r = 0; r < B.nb; r++) {
    const b = B.nb - 1 - r, y = T + r * rowH, p0 = B.lo + b * B.bw, p1 = p0 + B.bw, mid = (p0 + p1) / 2;
    const hasSpot = D.spot >= p0 && D.spot < p1;
    const at = bandLevels(D, core, p0, p1);
    const tcol = B.tot[b] >= 0 ? 'var(--up)' : 'var(--dn)', ncol = B.near[b] >= 0 ? 'var(--up)' : 'var(--dn)';
    const tip = `${px(p0, D.spot)} to ${px(p1, D.spot)} · whole book ${B.tot[b] >= 0 ? 'long gamma' : 'short gamma'} (${(Math.abs(B.tot[b]) / (D.total || 1) * 100).toFixed(1)}% of book) · within 3 days ${B.near[b] === 0 ? 'none' : (Math.abs(B.near[b]) / (D.total || 1) * 100).toFixed(1) + '%'}`;
    const tags = [...(hasSpot ? [`<tspan fill="var(--gold)">spot ${px(D.spot)}</tspan>`] : []), ...at.map(l => `<tspan fill="${l.flip ? 'var(--pur2)' : 'var(--gold)'}">${esc(l.t)}</tspan>`)];
    const tag = tags.length ? `<text x="${W - 6}" y="${y + rowH * 0.7}" text-anchor="end" font-size="10.5">${tags.join('<tspan fill="var(--tx3)"> · </tspan>')}</text>` : '';
    h += `<g><title>${esc(tip)}</title>`
      + (hasSpot ? `<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="rgba(var(--goldrgb),.08)"/>` : '')
      + (B.tot[b] || hasSpot || at.length
        ? `<text x="${L - 9}" y="${y + rowH * 0.7}" text-anchor="end" fill="${hasSpot ? 'var(--gold)' : 'var(--tx3)'}" font-size="11">${px(mid, D.spot)}</text>` : '')
      + `<rect x="${(B.tot[b] >= 0 ? zx : zx + bx(B.tot[b])).toFixed(1)}" y="${y + 3}" width="${Math.abs(bx(B.tot[b])).toFixed(1)}" height="${rowH - 6}" rx="3" fill="${tcol}" opacity=".28"/>`
      + `<rect x="${(B.near[b] >= 0 ? zx : zx + bx(B.near[b])).toFixed(1)}" y="${y + 6}" width="${Math.abs(bx(B.near[b])).toFixed(1)}" height="${rowH - 12}" rx="2" fill="${ncol}"/>`
      + tag + `</g>`;
  }
  return `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Net dealer gamma at each price band">${h}</svg>`
    + `<p class="ob-note muted">Each row is a band ${px(B.bw, D.spot)} wide, labelled at its middle; the longest bar is ${(Math.max(...B.tot.map(Math.abs)) / (D.total || 1) * 100).toFixed(1)}% of the book's gamma. Named levels carry their own price. ${bookStamp(D)} Faint bar: the whole book. ${D.nearNone ? `No bright bars: nothing in this book expires within three days${nextDte(D)}.` : 'Bright bar: the part expiring within three days.'} ${DESCRIPTIVE_NOTE}</p>`;
}

/** The days-to-expiry buckets the ripple splits each band by. */
export const RIPPLE_BUCKETS = [
  { k: 'd0_1', label: '0–1 days', col: 'var(--gold)' },
  { k: 'd2_7', label: '2–7 days', col: 'var(--blue)' },
  { k: 'd8_45', label: '8–45 days', col: 'var(--up)' },
  { k: 'd46p', label: '46+ days', col: 'var(--pur2)' },
  { k: 'unk', label: 'undated', col: 'var(--flat)' },
];

/** ── OI Lab 05b: each price band's gamma split by how soon it expires. `book` is js/oi.js oiRippleBook(D.e). */
export function rippleHtml(D, book, { width = 760 } = {}) {
  if (!D?.L) return empty('No book for this market.');
  if (!book?.rows?.length) return empty('No per-expiry book stored for this market, so the levels cannot be split by expiry.');
  const nb = GRID.nb, lo = D.spot - GRID.span * D.rm, hi = D.spot + GRID.span * D.rm, bw = (hi - lo) / nb;
  if (!(bw > 0)) return empty('No usable price range in this book.');
  const bands = Array.from({ length: nb }, () => ({}));
  for (const r of book.rows) {
    if (!fin(r.strike) || r.strike < lo || r.strike >= hi) continue;
    const b = bands[Math.min(nb - 1, Math.floor((r.strike - lo) / bw))];
    for (const k in (r.absByBucket ?? {})) b[k] = (b[k] || 0) + r.absByBucket[k];
  }
  const totals = bands.map(b => RIPPLE_BUCKETS.reduce((a, x) => a + (b[x.k] || 0), 0));
  const m = Math.max(...totals) || 1, all = totals.reduce((a, b) => a + b, 0) || 1;
  const rowH = 18, T = 14, L = 118, R = 118, H = T + nb * rowH + 10, W = Math.max(520, width), full = W - L - R;
  let h = '';
  for (let r = 0; r < nb; r++) {
    const b = nb - 1 - r, y = T + r * rowH, mid = lo + (b + 0.5) * bw, tot = totals[b];
    const hasSpot = D.spot >= lo + b * bw && D.spot < lo + (b + 1) * bw;
    let x = L;
    const parts = RIPPLE_BUCKETS.map(x0 => {
      const v = bands[b][x0.k] || 0; if (!(v > 0)) return '';
      const w = Math.min(1, tot / m) * full * (v / (tot || 1));
      const seg = `<rect x="${x.toFixed(1)}" y="${y + 3}" width="${Math.max(0, w).toFixed(1)}" height="${rowH - 6}" fill="${x0.col}" opacity=".85"><title>${esc(`${px(mid, D.spot)} · ${x0.label}: ${(v / (tot || 1) * 100).toFixed(0)}% of this band`)}</title></rect>`;
      x += w; return seg;
    }).join('');
    h += (hasSpot ? `<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="rgba(var(--goldrgb),.08)"/>` : '')
      + (tot || hasSpot
        ? `<text x="${L - 9}" y="${y + rowH * 0.7}" text-anchor="end" fill="${hasSpot ? 'var(--gold)' : 'var(--tx3)'}" font-size="11">${px(mid, D.spot)}</text>` : '')
      + parts + (tot || hasSpot ? `<text x="${W - 6}" y="${y + rowH * 0.7}" text-anchor="end" fill="${hasSpot ? 'var(--gold)' : 'var(--tx3)'}" font-size="10.5">${hasSpot ? `spot ${px(D.spot)} · ` : ''}${(tot / all * 100).toFixed(0)}%</text>` : '');
  }
  const key = RIPPLE_BUCKETS.filter(x => bands.some(b => b[x.k] > 0)).map(x => `<span><i style="background:${x.col}"></i>${esc(x.label)}</span>`).join('');
  return `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Each price band's gamma split by days to expiry">${h}</svg>`
    + `<div class="ob-key">${key}</div>`
    + `<p class="ob-note muted">How soon each level's gamma expires. The figure on the right is the band's share of the gamma drawn here, and the bar's length follows it. ${bookStamp(D)} A band that is mostly amber (0–1 days) is built from contracts that will be gone within a day. ${DESCRIPTIVE_NOTE}</p>`;
}

/** The ladder's strikes with the copies of one listed strike merged: [{ k, ids }]. The price kept is that of the copy with the most gamma. */
export function groupStrikes(D) {
  const S = D.L.strikes.map((k, i) => ({ k, i })).filter(x => fin(x.k)).sort((a, b) => a.k - b.k), size = i => D.ser.reduce((a, s) => a + Math.abs(s.net[i] || 0), 0);
  let step = Infinity;
  for (const s of D.ser) { if (s.rest) continue; const own = S.filter(x => s.net[x.i]).map(x => x.k); for (let i = 1; i < own.length; i++) if (own[i] - own[i - 1] > D.spot * 1e-4) step = Math.min(step, own[i] - own[i - 1]); }
  const tol = fin(step) ? step / 3 : D.spot * 1e-5, out = [];
  for (const x of S) { const g = out.at(-1); if (g && x.k - g.first <= tol) { g.ids.push(x.i); if (size(x.i) > g.best) { g.best = size(x.i); g.k = x.k; } } else out.push({ first: x.k, k: x.k, ids: [x.i], best: size(x.i) }); }
  return out.map(({ k, ids }) => ({ k, ids }));
}

/** ── OI Lab card A: strike against expiry, each cell its share of the book's |gamma|. */
export function heatHtml(D, { width = 900, maxStrikes = 28 } = {}) {
  if (!D?.L?.strikes || !D.ser?.length) return empty('No strike-by-expiry book stored for this market.');
  // 2026-12-29: each expiry sits on its own future, so one listed strike lands at slightly different spot prices (gold 3612.0, 3612.2, 3612.7, 3612.9) and was drawn as
  // several rows. Strikes closer than a third of the listed spacing are one row.
  // the strikes with the most gamma, not the nearest 28: on gold those were a five-dollar ladder with nothing in most rows (2026-12-30)
  const held = x => D.ser.reduce((a, s) => a + Math.abs(x.ids.reduce((b, i) => b + (s.net[i] || 0), 0)), 0), inRange = groupStrikes(D).filter(x => Math.abs(x.k - D.spot) <= 2 * D.rm && held(x) > 0);
  const ks = inRange.slice()
    .sort((a, b) => held(b) - held(a))
    .slice(0, maxStrikes)
    .sort((a, b) => b.k - a.k);
  if (!ks.length) return empty('No strikes near spot in this book.');
  const cols = D.ser;
  const net1 = (s, x) => x.ids.reduce((a, i) => a + (s.net[i] || 0), 0);
  const mx = Math.max(...ks.flatMap(x => cols.map(s => Math.abs(net1(s, x))))) || 1;
  const spotRow = ks.reduce((a, x) => (Math.abs(x.k - D.spot) < Math.abs(a.k - D.spot) ? x : a), ks[0]);
  // the viewBox must be the width the panel is actually rendered at: a narrow viewBox stretched to 100% scales the text
  // up with it, which made a four-expiry book print at roughly three times the page's font size.
  const rowH = 17, L = 112, T = 26, W = Math.max(520, width), H = T + ks.length * rowH + 10;
  const cw = Math.max(28, (W - L - 10) / cols.length);
  let h = cols.map((s, j) => `<text x="${L + j * cw + cw / 2}" y="${T - 9}" text-anchor="middle" fill="var(--tx3)" font-size="10">${esc(s.rest ? 'later' : `${s.dte}d`)}</text>`).join('');
  ks.forEach((x, r) => {
    const y = T + r * rowH, hasSpot = x === spotRow;
    h += `<text x="${L - 8}" y="${y + rowH * 0.72}" text-anchor="end" fill="${hasSpot ? 'var(--gold)' : 'var(--tx3)'}" font-size="10.5">${px(x.k, D.spot)}</text>`;
    cols.forEach((s, j) => {
      const net = net1(s, x), v = Math.abs(net), share = v / (D.total || 1) * 100;
      if (!v) { h += `<rect x="${L + j * cw + 1}" y="${y + 1}" width="${cw - 2}" height="${rowH - 2}" rx="2" fill="none" stroke="var(--line)" stroke-width=".5"/>`; return; }
      h += `<rect x="${L + j * cw + 1}" y="${y + 1}" width="${cw - 2}" height="${rowH - 2}" rx="2" fill="${net >= 0 ? 'var(--up)' : 'var(--dn)'}" opacity="${(0.2 + 0.75 * (v / mx)).toFixed(3)}">`
        + `<title>${esc(`${px(x.k, D.spot)} · ${s.rest ? 'later' : s.dte + 'd'} · ${share.toFixed(2)}% of the book's gamma, ${net >= 0 ? 'long gamma' : 'short gamma'}`)}</title></rect>`;
    });
  });
  return `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Strike against expiry, by share of the book's gamma">${h}</svg>`
    + `<p class="ob-note muted">Every cell is one strike in one expiry, shaded by its share of the book's gamma; green is long gamma at that strike, red short. The brightest cell is ${(mx / (D.total || 1) * 100).toFixed(1)}% of the book's gamma; an empty cell has no contracts at that strike. The strike nearest the price is in amber, and one strike listed in several expiries is one row. ${inRange.length > ks.length ? `The ${ks.length} strikes with the most gamma of the ${inRange.length} within two of the day's sizes of that price.` : `Strikes with gamma within two of the day's sizes of that price.`} ${bookStamp(D)} ${DESCRIPTIVE_NOTE}</p>`;
}
