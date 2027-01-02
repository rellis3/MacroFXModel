// js/terminal/growthInflation.js: THE US, GROWTH AND INFLATION, ON ONE CARD (panel review, 2 Jan 2027, item 2 of the six): where each one is, and which way each is heading.
// It joins two cards that gave two different words on two pages: the levels (/api/regime-board quadrant: above or below trend, above or below target) and the monthly momentum
// (/api/regime: improving or fading). Both answers stay; they are now one sentence. Textbook names are named as that. Description only. Pure. Tested in growthInflation.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** A momentum score inside this is called flat. */
export const FLAT = 0.1;
const COL = { goldilocks: 'var(--up)', reflation: 'var(--gold)', stagflation: 'var(--dn)', deflation: 'var(--blue2)' };
const PLAIN = { goldilocks: 'growth up, inflation down', reflation: 'both up', stagflation: 'growth down, inflation up', deflation: 'both down' };
export const dirOf = v => (!fin(v) ? null : Math.abs(v) < FLAT ? 'flat' : v > 0 ? 'rising' : 'falling');
const nameOf = (g, i) => (g === 'up' ? (i === 'up' ? 'reflation' : 'goldilocks') : i === 'up' ? 'stagflation' : 'deflation');
/** rb = /api/regime-board, reg = /api/regime. -> { level: { growth, inflation, name, gWhy, iWhy }, dir: { growth, inflation, g, i }, months: [...] } or null. */
export function read(rb, reg) {
  const q = rb?.quadrant; if (!['up', 'down'].includes(q?.growth) || !['up', 'down'].includes(q?.inflation)) return null;
  const s = reg?.now?.scores ?? {}, g = Number(s.growth ?? NaN), i = Number(s.inflation ?? NaN), paren = (t, k) => (String(t ?? '').split(/,(?![^(]*\))/)[k] ?? '').match(/\(([^)]*)\)/)?.[1] ?? '';
  return { level: { growth: q.growth, inflation: q.inflation, name: nameOf(q.growth, q.inflation), gWhy: paren(q.why, 0), iWhy: paren(q.why, 1), nowcast: q.basis === 'nowcasts' }, dir: { growth: dirOf(g), inflation: dirOf(i), g, i }, months: (reg?.history ?? []).filter(x => COL[x.regime]).slice(-48), last: reg?.history?.at(-1)?.m ?? null };
}
/** The answer in one or two sentences. */
export function say(x) {
  if (!x) return ''; const { level: L, dir: D } = x, lv = `US growth is ${L.growth === 'up' ? 'above' : 'below'} its trend and inflation is ${L.inflation === 'up' ? 'above' : 'below'} its target`;
  if (!D.growth || !D.inflation) return `${lv}.`;
  const g = D.growth === 'flat' ? 'growth is flat' : `growth is ${D.growth === 'rising' ? 'picking up' : 'fading'}`, i = D.inflation === 'flat' ? 'inflation is steady' : `inflation is ${D.inflation}`;
  const better = (D.growth === 'rising' && L.growth === 'down') || (D.inflation === 'falling' && L.inflation === 'up'), worse = (D.growth === 'falling' && L.growth === 'down') || (D.inflation === 'rising' && L.inflation === 'up');
  return `${lv}. Lately ${g} ${new Set([D.growth, D.inflation]).has('rising') && new Set([D.growth, D.inflation]).has('falling') ? 'while' : 'and'} ${i}${worse && !better ? ', so the mix is not getting better' : better && !worse ? ', so the mix is getting better' : ''}.`;
}
function picture(x) {
  const W = 340, H = 236, cx = W / 2, cy = 108, q = (k, gx, gy, t) => { const on = x.level.name === k; return `<rect x="${gx}" y="${gy}" width="${W / 2 - 8}" height="92" rx="8" fill="${COL[k]}" opacity="${on ? 0.3 : 0.07}"/>${on ? `<rect x="${gx}" y="${gy}" width="${W / 2 - 8}" height="92" rx="8" fill="none" stroke="${COL[k]}" stroke-width="2"/>` : ''}<text x="${gx + 9}" y="${t ? gy + 18 : gy + 83}" fill="var(--tx${on ? '' : '2'})" font-size="12" font-weight="${on ? 700 : 400}">${k}</text>`; };
  const px = x.level.growth === 'up' ? cx + W / 4 : W / 4, py = x.level.inflation === 'up' ? 76 : 150, cl = v => Math.max(-1, Math.min(1, v)), ax = fin(x.dir.g) ? cl(x.dir.g / 0.6) * 46 : 0, ay = fin(x.dir.i) ? -cl(x.dir.i / 0.6) * 38 : 0, len = Math.hypot(ax, ay), a = Math.atan2(ay, ax), tip = [px + ax, py + ay], w = d => `${(tip[0] - 9 * Math.cos(a + d)).toFixed(1)},${(tip[1] - 9 * Math.sin(a + d)).toFixed(1)}`;
  const arrow = len > 8 ? `<line x1="${px}" y1="${py}" x2="${tip[0].toFixed(1)}" y2="${tip[1].toFixed(1)}" stroke="var(--tx)" stroke-width="3" stroke-linecap="round"/><polyline points="${w(0.5)} ${tip[0].toFixed(1)},${tip[1].toFixed(1)} ${w(-0.5)}" fill="none" stroke="var(--tx)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:380px" role="img" aria-label="${esc(`${x.level.name} now; growth ${x.dir.growth ?? 'not read'}, inflation ${x.dir.inflation ?? 'not read'}`)}">${q('stagflation', 4, 12, true)}${q('reflation', cx + 4, 12, true)}${q('deflation', 4, 112, false)}${q('goldilocks', cx + 4, 112, false)}
${arrow}<circle cx="${px}" cy="${py}" r="6.5" fill="var(--tx)"/><text x="${W - 4}" y="${H - 12}" text-anchor="end" fill="var(--tx2)" font-size="11.5">faster growth \u2192</text><text x="4" y="${H - 12}" fill="var(--tx2)" font-size="11.5">\u2191 higher inflation</text></svg>`;
}
/** A strip of the last 48 months, a cell a month, coloured by which way the two were heading. */
function strip(x) {
  const m = x.months; if (m.length < 6) return ''; const yr = m.findIndex(p => /-01$/.test(p.m)), lab = d => new Date(`${d}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const used = [...new Set(m.map(p => p.regime))];
  return `<div class="gi-st"><span class="lbl">Which way they were heading, month by month</span><div class="gi-ms">${m.map(p => `<i style="background:${COL[p.regime]}" title="${esc(`${lab(p.m)}: ${PLAIN[p.regime]}`)}"></i>`).join('')}</div><div class="gi-ax"><span>${esc(lab(m[0].m))}</span><span>${esc(lab(m.at(-1).m))}</span></div><p class="muted gi-key">${used.map(k => `<span><i style="background:${COL[k]}"></i>${esc(PLAIN[k])}</span>`).join('')}</p></div>`;
}
/** parts: already built detail (what the word is made of, the month-by-month path), drawn in folds by the page. */
export function growthInflationHtml(rb, reg, { more = '' } = {}) {
  const x = read(rb, reg); if (!x) return ''; const AR = { rising: '\u2191', falling: '\u2193', flat: '\u2192' }, cell = d => (d ? `<span class="gi-d">${AR[d]}</span> ${d}` : 'not read');
  const row = (n, lv, why, d) => `<tr><th scope="row">${n}</th><td><b>${lv}</b>${why ? `<small>${esc(why)}</small>` : ''}</td><td><b>${cell(d)}</b></td></tr>`;
  return `<div class="card gi" id="growth-inflation"><div class="ch"><span class="lbl">The US: growth and inflation</span><span class="r muted">${x.last ? `direction to ${esc(new Date(`${x.last}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }))}` : ''}</span></div>
<p class="gi-s">${esc(say(x))}</p><div class="gi-g"><div>${picture(x)}</div><div><table class="gi-t"><thead><tr><th></th><th>Where it is</th><th>Which way</th></tr></thead><tbody>${row('Growth', x.level.growth === 'up' ? 'above trend' : 'below trend', x.level.gWhy, x.dir.growth)}${row('Inflation', x.level.inflation === 'up' ? 'above target' : 'below target', x.level.iWhy, x.dir.inflation)}</tbody></table>${strip(x)}</div></div>
<p class="muted gi-n">The box is where the US is now, by its textbook name. The arrow is which way it has been heading; a long arrow is a strong move. The two can point apart, and that is the useful part. It describes the economy; no market has clearly followed these names in our own data.</p>${more}</div>`;
}
export const CSS = `.gi-s{margin:8px 0 10px;font-size:15.5px;line-height:1.5}.gi-g{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:22px;align-items:start}.gi-t{width:100%;border-collapse:collapse}.gi-t th,.gi-t td{text-align:left;padding:7px 8px 7px 0;border-bottom:1px solid var(--line);vertical-align:top}.gi-t thead th{font:600 11px var(--mono);color:var(--tx2)}.gi-t small{display:block;font-size:12px;color:var(--tx2)}.gi-d{font-size:17px}
.gi-st{margin-top:16px}.gi-ms{display:flex;gap:1px;margin:6px 0 3px}.gi-ms i{flex:1;height:20px;border-radius:1px;opacity:.85}.gi-ax{display:flex;justify-content:space-between;font:11px var(--mono);color:var(--tx2)}.gi-key{font-size:12px;margin:6px 0 0;display:flex;flex-wrap:wrap;gap:4px 14px}.gi-key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.gi-n{font-size:12px;margin:10px 0 0}
@media (max-width:760px){.gi-g{grid-template-columns:1fr;gap:10px}}`;
if (typeof globalThis !== 'undefined') globalThis.growthInflationHtml = growthInflationHtml;
if (typeof document !== 'undefined' && !document.getElementById('gi-css')) { const s = document.createElement('style'); s.id = 'gi-css'; s.textContent = CSS; document.head.append(s); }
