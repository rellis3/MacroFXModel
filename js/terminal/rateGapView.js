// js/terminal/rateGapView.js: draws "Rate gap against price" inside the Rates card of a pair (Pair page and Deep dive), from /api/core/rate-gap (js/core/rateGap.js).
// One dated chart: the 2-year gap (or the 10-year, by a switch that is remembered) on the left scale in bp, the pair's daily close on the right scale. The gap line ENDS at the last
// day both sides published, with the reason written on it; the price line goes on. The reading in words and the record of what was tested stand under it. It works nothing out.
import { signed } from '../core/rateGap.js';
import { oneJumpOf } from '../core/oneJump.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const dm = d => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
const mon = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3);
const nice = m => `${m.slice(0, 3)}/${m.slice(3)}`;
export const pxDp = v => (Math.abs(v) >= 20 ? 2 : 4);
/** 3 to 4 round ticks inside [lo, hi]. */
export function ticks(lo, hi, want = 4) {
  const span = hi - lo; if (!(span > 0)) return [lo];
  const raw = span / want, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw * 0.8) ?? 10 * p, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toFixed(8));
  return out;
}
/** The chart's shared date axis and its two scales. gap: [[date, bp, est?]], price: [[date, close]]. */
export function frameOf(gap, price, w, h) {
  const from = gap[0]?.[0] ?? price[0]?.[0], P = price.filter(p => p[0] >= from), days = [...new Set([...gap.map(p => p[0]), ...P.map(p => p[0])])].sort(), ix = new Map(days.map((d, i) => [d, i]));
  const L = 46, R = 54, T = 10, B = 22, pad = (lo, hi) => { const m = (hi - lo || Math.abs(hi) * 0.01 || 1) * 0.07; return [lo - m, hi + m]; };
  const g = pad(Math.min(...gap.map(p => p[1])), Math.max(...gap.map(p => p[1]))), q = P.length ? pad(Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))) : [0, 1];
  const X = d => L + (ix.get(d) / Math.max(1, days.length - 1)) * (w - L - R), Y = ([lo, hi]) => v => T + ((hi - v) / (hi - lo)) * (h - T - B);
  return { days, P, L, R, T, B, X, g, q, Yg: Y(g), Yq: Y(q) };
}
export function chartSvg(a, tenor, w = 640, h = 230) {
  const gap = a.series[`y${tenor}`]; if (!(gap?.length > 1)) return '';
  const F = frameOf(gap, a.series.price, w, h), { X, Yg, Yq, days, P } = F, f = v => v.toFixed(1), line = (s, Y) => s.map((p, i) => `${i ? 'L' : 'M'}${f(X(p[0]))},${f(Y(p[1]))}`).join('');
  const r = a.read[`y${tenor}`], last = gap.at(-1), lp = P.at(-1), c = r.chg20, wait = a.wait?.[`y${tenor}`], stop = lp && lp[0] > last[0], x1 = X(last[0]), xe = w - F.R;
  const months = days.filter((d, i) => i && d.slice(0, 7) !== days[i - 1].slice(0, 7)), dp = P.length ? pxDp(P[0][1]) : 2, tq = P.length ? ticks(...F.q) : [], tdp = Math.max(0, ...tq.map(v => (String(v).split('.')[1] ?? '').length));
  return `<svg class="rg-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${E(`${tenor}-year yield gap and ${nice(a.market)}, ${dm(days[0])} to ${dm(days.at(-1))}. Gap ${signed(last[1])} bp on ${dm(last[0])}${lp ? `, price ${lp[1].toFixed(dp)} on ${dm(lp[0])}` : ''}.`)}">
${ticks(...F.g).map(v => `<line class="rg-grid" x1="${F.L}" x2="${xe}" y1="${f(Yg(v))}" y2="${f(Yg(v))}"/><text class="rg-tg" x="${F.L - 6}" y="${f(Yg(v) + 3.5)}" text-anchor="end">${v < 0 ? '−' : ''}${Math.abs(v)}</text>`).join('')}
${tq.map(v => `<text class="rg-tp" x="${xe + 6}" y="${f(Yq(v) + 3.5)}">${v.toFixed(Math.min(dp, tdp))}</text>`).join('')}
${months.map(d => (X(d) > xe - 14 ? '' : `<text class="rg-tx" x="${f(X(d))}" y="${h - 6}">${E(mon(d))}</text>`)).join('')}
${c && days.includes(c.from) ? `<rect class="rg-win" x="${f(X(c.from))}" y="${F.T}" width="${f(X(c.to) - X(c.from))}" height="${h - F.T - F.B}"><title>${E(`the 20 sessions the sentence measures: ${dm(c.from)} to ${dm(c.to)}`)}</title></rect>` : ''}
${stop && wait ? `<rect class="rg-gone" x="${f(x1)}" y="${F.T}" width="${f(Math.max(2, xe - x1))}" height="${h - F.T - F.B}"><title>${E(wait.why)}</title></rect>` : ''}
${P.length ? `<path class="rg-price" d="${line(P, Yq)}"/><circle class="rg-dp" cx="${f(X(lp[0]))}" cy="${f(Yq(lp[1]))}" r="3.5"/>` : ''}
<path class="rg-gap" d="${line(gap, Yg)}"/><circle class="rg-dg" cx="${f(x1)}" cy="${f(Yg(last[1]))}" r="4"/>${last[2] ? `<circle class="rg-est" cx="${f(x1)}" cy="${f(Yg(last[1]))}" r="7"/>` : ''}
<g class="rg-hov" visibility="hidden"><line y1="${F.T}" y2="${h - F.B}"/><circle class="rg-dg" r="3.5"/><circle class="rg-dp" r="3.5"/></g></svg>`;
}
/** Both yields as two lines on one scale: which side moved the gap. legs = { EUR: [[date, %]], USD: [...] }. '' until both are held. */
export function legsHtml(a, tenor = 2, w = 640, h = 190) {
  const S = a?.series?.[`legs${tenor}`], K = a?.ok && S ? [a.base, a.quote] : []; if (K.length !== 2 || !K.every(c => S[c]?.length > 1)) return '';
  const days = [...new Set(K.flatMap(c => S[c].map(p => p[0])))].sort(), ix = new Map(days.map((d, i) => [d, i])), all = K.flatMap(c => S[c].map(p => p[1])), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || 1) * 0.08, L = 40, R = 52, T = 10, B = 22, X = d => L + ix.get(d) / (days.length - 1) * (w - L - R), Y = v => T + (hi + pad - v) / (hi - lo + 2 * pad) * (h - T - B), f = v => v.toFixed(1);
  const ch = c => { const s = S[c], z = s.at(-1), k = s.at(-Math.min(s.length, 21)), m = z[1] - k[1]; let big = null; for (let i = Math.max(1, s.length - 20); i < s.length; i++) { const d = (s[i][1] - s[i - 1][1]) * 100; if (!big || Math.abs(d) > Math.abs(big.bp)) big = { bp: d, date: s[i][0] }; } return { c, last: z, m, from: k[0], j: oneJumpOf({ d20: { bp: m * 100, big } }) }; }, C = K.map(ch), top = [...C].sort((x, y) => Math.abs(y.m) - Math.abs(x.m))[0], o = C.find(x => x !== top), pt = v => `${Math.abs(v).toFixed(2)} points`, W = { USD: 'US', EUR: tenor === 2 ? 'Euro-area' : 'German', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' }, nm = c => W[c] ?? c;
  const say = Math.abs(top.m) < 0.05 ? 'Neither side has moved much in 20 sessions.' : `${top.j ? `${nm(top.c)} yields were ${top.j.word} for the month until a ${(Math.abs(top.j.bp) / 100).toFixed(2)}-point ${top.j.bp > 0 ? 'jump' : 'drop'} on ${dm(top.j.date)}` : `${nm(top.c)} yields moved most in 20 sessions: ${top.m > 0 ? 'up' : 'down'} ${pt(top.m)} to ${dm(top.last[0])}`}. ${nm(o.c)} ones ${Math.abs(o.m) < 0.02 ? 'hardly moved' : `${o.m > 0 ? 'rose' : 'fell'} ${pt(o.m)}`}, to ${dm(o.last[0])}.`;
  return `<div class="ch rg-h"><span class="lbl">Both yields, ${tenor}-year</span></div><p class="rg-say">${E(say)}</p><div class="rg-key">${C.map((x, i) => `<span class="${i ? 'rg-kp' : 'rg-kg'}"><i></i>${E(x.c)} <b class="mono">${x.last[1].toFixed(2)}%</b> <small>${E(dm(x.last[0]))}</small></span>`).join('')}</div>
<div class="rg-box"><svg class="rg-legs" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${E(say)}">${ticks(lo, hi, 3).map(v => `<line class="rg-grid" x1="${L}" x2="${w - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text class="rg-tx" x="${L - 6}" y="${f(Y(v) + 3.5)}" text-anchor="end">${v.toFixed(2)}</text>`).join('')}${days.filter((d, i) => i && d.slice(0, 7) !== days[i - 1].slice(0, 7) && X(d) < w - R - 14).map(d => `<text class="rg-tx" x="${f(X(d))}" y="${h - 6}">${E(mon(d))}</text>`).join('')}
${K.map((c, i) => `<path class="${i ? 'rg-price' : 'rg-gap'}" d="${S[c].map((p, j) => `${j ? 'L' : 'M'}${f(X(p[0]))},${f(Y(p[1]))}`).join('')}"/><text class="${i ? 'rg-tp' : 'rg-tg'}" x="${f(X(S[c].at(-1)[0]) + 6)}" y="${f(Y(S[c].at(-1)[1]) + 3.5)}">${E(c)}</text>`).join('')}</svg></div>`;
}
const chipHtml = ev => { const core = (ev ?? []).slice(0, 4), known = core.filter(e => e.verdict), all = known.length === 4 && known.every(e => e.verdict === 'null'); return `<span class="chip" title="${E(`Evidence Book: ${(ev ?? []).map(e => `${e.id} ${e.verdict ?? 'not found'}`).join(' · ')}`)}">${all ? 'no edge found' : 'see the Evidence Book: a verdict changed'}</span>`; };

/** The block. a = the route's answer, null while loading. */
export function gapHtml(a, tenor = 2, w = 640) {
  const head = `<div class="ch rg-h"><span class="lbl">Rate gap against price</span>${a?.ok ? chipHtml(a.evidence) : ''}<span class="r rg-sw" role="group" aria-label="Which yield">${[2, 10].map(t => `<button type="button" class="btn" data-rgt="${t}" aria-pressed="${t === tenor}">${t}-year</button>`).join('')}</span></div>`;
  if (!a) return `${head}<p class="muted">Loading the gap and the closes…</p>`;
  if (!a.ok) return `<div class="ch rg-h"><span class="lbl">Rate gap against price</span></div><p class="muted">No chart: ${E(a.error ?? 'the rate gap did not load')}.</p>`;
  const r = a.read[`y${tenor}`], gap = a.series[`y${tenor}`], wait = a.wait?.[`y${tenor}`], lp = a.series.price.at(-1);
  if (!r.ok || gap.length < 2) return `${head}<p class="muted">No ${tenor}-year chart: ${E(r.why ?? 'too few days are held')}.</p>`;
  const dp = lp ? pxDp(lp[1]) : 2;
  return `${head}<p class="rg-say">${E(r.words)}</p>
<div class="rg-key"><span class="rg-kg"><i></i>${E(a.base)} minus ${E(a.quote)}, ${tenor}-year, bp <b class="mono">${signed(r.bp)}</b> <small>${E(dm(r.date))}${r.estimated ? ', newest day estimated' : ''}</small></span>${lp ? `<span class="rg-kp"><i></i>${E(nice(a.market))} daily close <b class="mono">${lp[1].toFixed(dp)}</b> <small>${E(dm(lp[0]))}</small></span>` : '<span class="muted">the daily closes did not load</span>'}<span class="rg-read mono" aria-live="off"></span></div>
<div class="rg-box">${chartSvg(a, tenor, w)}</div>
${wait ? `<p class="rg-wait"><span class="chip gold">${E(wait.ccy)} ${E(wait.word)}</span> The gap line stops at ${E(dm(gap.at(-1)[0]))}. ${E(wait.why)}</p>` : ''}
${a.link && tenor === 2 ? `<p class="muted">Day by day, the 2-year gap went with ${a.link.pct < 1 ? 'under 1' : a.link.pct}% of ${E(nice(a.market))}'s movement over the last ${a.link.sessions} sessions (to ${E(dm(a.link.asOf))}): ${E(a.link.words)}.</p>` : ''}
<p class="muted">${E(a.verdict)}</p>${a.notes?.length ? `<p class="muted">${a.notes.map(E).join(' ')}</p>` : ''}`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.rateGap) {
  const S = new Map(), LS = 'desk.rategap.v1', KEEP = 5 * 60_000, on = () => globalThis.deskSurfaceOn?.('panel.pair.rategap') !== false;
  let tenor = 2; try { tenor = localStorage.getItem(LS) === '10' ? 10 : 2; } catch { /* private window: the 2-year */ }
  const width = e => Math.max(280, Math.min(1100, Math.floor(e.clientWidth || 640)));
  function draw(e) {
    const m = e.dataset.rg, x = S.get(m); e.innerHTML = gapHtml(x?.body ?? null, tenor, width(e)); e.dataset.w = String(width(e)); e.classList.toggle('rg-none', !!x?.body && !e.querySelector('.rg-svg'));
    // the Rates card's 10-year row prints this read (both sides on one day), so the card and the chart carry one figure
    const y = x?.body?.read?.y10, row = document.querySelector(`[data-rg10="${m}"]`); if (row && y?.ok) { row.textContent = `${signed(y.bp)} bp`; const lab = document.querySelector(`[data-rg10l="${m}"]`); if (lab) lab.textContent = `10-year gap, as of ${dm(y.date)}`; }
  }
  const drawLegs = e => { const t = legsHtml(S.get(e.dataset.rglegs)?.body, tenor, width(e)); if (e.legsHtml !== t) { e.innerHTML = t; e.legsHtml = t; } };
  async function load(m) {
    const x = S.get(m); if (x && (x.busy || Date.now() - x.at < KEEP)) return;
    S.set(m, { ...(x ?? { body: null }), at: Date.now(), busy: true });
    let body = null; try { const r = await fetch(`/api/core/rate-gap?market=${m}`, { cache: 'no-store' }); body = await r.json(); } catch { body = null; }
    // a failed read keeps what is held and asks again in a minute
    S.set(m, body ? { at: Date.now(), body } : { at: Date.now() - KEEP + 60_000, body: x?.body ?? { ok: false, error: 'the rate gap did not load; it is asked for again shortly' } });
    document.querySelectorAll(`[data-rg="${m}"]`).forEach(draw); document.querySelectorAll(`[data-rglegs="${m}"]`).forEach(drawLegs);
  }
  const fill = (root = document) => { if (!on()) return; root.querySelectorAll('[data-rg]').forEach(e => { draw(e); load(e.dataset.rg); }); root.querySelectorAll('[data-rglegs]').forEach(drawLegs); };
  globalThis.rateGap = { fill, data: m => S.get(m)?.body ?? null };
  document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-rgt]'); if (!b) return; tenor = +b.dataset.rgt; try { localStorage.setItem(LS, String(tenor)); } catch { /* this view only */ } const host = b.closest('[data-rg]'); document.querySelectorAll('[data-rg]').forEach(draw); document.querySelectorAll('[data-rglegs]').forEach(drawLegs); host?.querySelector(`[data-rgt="${tenor}"]`)?.focus(); });
  // hover or touch: the day's two figures, read off the drawn series
  const move = ev => {
    const svg = ev.target.closest?.('.rg-svg'), host = svg?.closest('[data-rg]'); if (!host) return;
    const a = S.get(host.dataset.rg)?.body, gap = a?.series?.[`y${tenor}`]; if (!gap) return;
    const w = +svg.getAttribute('width'), h = +svg.getAttribute('height'), F = frameOf(gap, a.series.price, w, h), b = svg.getBoundingClientRect(), x = (ev.clientX - b.left) * (w / b.width);
    const d = F.days[Math.max(0, Math.min(F.days.length - 1, Math.round(((x - F.L) / (w - F.L - F.R)) * (F.days.length - 1))))], g = gap.find(p => p[0] === d), p = F.P.find(q => q[0] === d), H = svg.querySelector('.rg-hov'), [c1, c2] = H.querySelectorAll('circle');
    H.setAttribute('visibility', 'visible'); const l = H.querySelector('line'); l.setAttribute('x1', F.X(d)); l.setAttribute('x2', F.X(d));
    for (const [c, v, Y] of [[c1, g, F.Yg], [c2, p, F.Yq]]) { c.setAttribute('visibility', v ? 'inherit' : 'hidden'); if (v) { c.setAttribute('cx', F.X(d)); c.setAttribute('cy', Y(v[1])); } }
    host.querySelector('.rg-read').textContent = `${dm(d)}: gap ${g ? `${signed(g[1])} bp` : 'no print'} · ${p ? p[1].toFixed(pxDp(p[1])) : 'no close'}`;
  };
  const out = ev => { const svg = ev.target.closest?.('.rg-svg'); if (!svg || svg.contains(ev.relatedTarget)) return; svg.querySelector('.rg-hov')?.setAttribute('visibility', 'hidden'); const r = svg.closest('[data-rg]')?.querySelector('.rg-read'); if (r) r.textContent = ''; };
  document.addEventListener('pointermove', move); document.addEventListener('pointerdown', move); document.addEventListener('pointerout', out);
  let t = null; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => document.querySelectorAll('[data-rg]').forEach(e => { if (e.offsetParent && String(width(e)) !== e.dataset.w) draw(e); }), 150); });
  fill();
}
