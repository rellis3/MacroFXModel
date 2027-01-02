// js/terminal/driversPicture.js: WHAT DROVE THE DAY, the ranked picture at the top of Today. One bar a driver (how unusual its move was for that market), ticks and crosses for what usually
// goes with it, and the headline of the same session. Owner, 1 Jan 2027 (panel review, item 3). Every figure is core's (js/core/dayDrivers.js, /api/core/day-drivers); nothing is worked out here.
// Also the short lines other tabs print from the same answer: yieldsLine() and copperLine(). Pure: no DOM, no fetch. Tested in driversPicture.test.mjs.
import { fmtMove, sayWithout } from '../core/dayShock.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
export const TOP = 4, FULL = 6;      // rows drawn open; the bar is full at six usual days
const MARK = { yes: ['✓', 'fits'], no: ['✕', 'does not fit'], flat: ['○', 'hardly moved'] };
const chip = f => `<span class="ddv-f ${f.st}" title="${esc(`${cap(f.name)} ${f.says}: ${MARK[f.st][1]}${f.loose ? ', though the two did not move at the same hours' : ''}`)}"><i aria-hidden="true">${MARK[f.st][0]}</i><span class="sr">${MARK[f.st][1]}: </span>${esc(cap(f.name.replace(/^the /, '')))} <small>${esc(f.says)}${f.loose ? ', loosely' : ''}</small></span>`;
function row(r) {
  const w = fin(r.z) ? Math.min(100, (Math.abs(r.z) / FULL) * 100) : 0;
  return `<div class="ddv-r${r.old ? ' old' : ''}"><div class="ddv-n"><b>${esc(r.name)}</b><span class="ddv-m ${r.dir > 0 ? 'up' : r.dir < 0 ? 'dn' : ''}">${esc(r.text)}</span><small>${esc([r.old ? `last figure, ${dm(r.date)}` : r.est ? 'estimate from bond futures' : '', r.est ? '' : r.level].filter(Boolean).join(' · '))}</small></div>
<div class="ddv-b">${r.old || !fin(r.z) ? '<small>not ranked: no figure for this day yet</small>' : `<span class="ddv-t" role="img" aria-label="${esc(`${Math.abs(r.z).toFixed(1)} times its usual day of the past year`)}"><i class="${r.shock ? 'shock' : ''}" style="width:${w.toFixed(0)}%"></i><u style="left:${(100 / FULL).toFixed(1)}%" title="its usual day over the past year"></u></span><small>${Math.abs(r.z).toFixed(1)}× a usual day of the past year</small>`}</div>
<div class="ddv-x">${r.fits.length ? `<div class="ddv-fs">${r.fits.map(chip).join('')}</div>` : ''}${r.note ? `<p>${esc(r.note)}</p>` : ''}${r.month?.hit?.length ? `<p>${esc(`Its month: ${sayWithout(r.month, { unit: r.unit })}.`)}</p>` : ''}${r.cause ? `<p class="ddv-h">“${esc(r.cause.title)}” <small>${esc([r.cause.src, hm(r.cause.ms)].filter(Boolean).join(', '))}</small></p>` : ''}<p class="ddv-w">${esc(r.why)}</p></div></div>`;
}
/** env = /api/core/day-drivers. '' when it has not answered. */
export function driversHtml(env) {
  const d = env?.ok ? env.data : null, R = d?.rows ?? []; if (!R.length) return '';
  const top = R.filter(r => !r.old).slice(0, TOP), rest = R.filter(r => !top.includes(r));
  return `<div class="card fxm ddv" data-drivers><div class="fxm-h"><span class="lbl">What drove the day, ranked</span><span class="r muted">${esc(dm(d.day))}</span></div>
<p class="ddv-l">${esc(d.lead ?? 'No driver has a figure for this day yet.')}</p><div class="ddv-k muted" aria-hidden="true"><span>✓ usually goes with it, and did</span><span>✕ went the other way</span><span>○ hardly moved</span></div>
${top.map(row).join('')}${rest.length ? `<details class="tdy-n" data-keep="drivers"><summary>The other ${rest.length}: ${esc(rest.map(r => r.low ?? r.name).join(', '))}</summary>${rest.map(row).join('')}</details>` : ''}
<details class="tdy-n" data-keep="drivers-how"><summary>How this is ranked</summary><p class="muted fxm-foot">Each move is set against that market’s own usual day over the past year. The mark on each bar is one usual day. “Loosely” means it went the usual way, but not at the same hours. A headline beside a move is timing, not proof, and none of this says what comes next.</p></details></div>`;
}
/** US yields in one line for the tabs that lead with what is new. '' when the day's figure is not in. */
export function yieldsLine(env) {
  const r = env?.ok ? env.data?.rows?.find(x => x.id === 'yields') : null; if (!r || r.old || !fin(r.move)) return '';
  const a = Math.abs(r.move) < 3; return a ? `US yields hardly moved today (${r.text}).` : `US yields ${r.move > 0 ? 'rose' : 'fell'} ${fmtMove(Math.abs(r.move), 'bp').slice(1)} today${r.level && !r.est ? `: the ${r.level.replace(/(\d-year) /g, '$1 to ').replace(', ', ', the ')}` : ' by the bond futures’ estimate'}.${fin(r.z) && Math.abs(r.z) >= 1.5 ? ` That is ${Math.abs(r.z).toFixed(1)} times a usual day of the past year.` : ''} ${r.move > 0 ? 'Higher yields usually lift the dollar and weigh on gold and shares.' : 'Lower yields usually weigh on the dollar and help gold and shares.'}`;
}
/** Copper's event day, for the links that rest on it. '' when its last 20 sessions hold no such day. */
export function copperLine(env) {
  const s = env?.ok ? env.data?.shocks?.COPPER?.[0] : null, m = env?.data?.moves?.COPPER?.d20; if (!s || !m?.hit?.includes(s.date)) return '';
  return `Copper ${fmtMove(s.move)} on ${dm(s.date)} was ${s.cause?.short ?? 'one headline'}${m.rests ? `. Without that day its month is ${fmtMove(m.without)}, not ${fmtMove(m.all)}` : ''}.`;
}
export const CSS = `
.ddv{margin-bottom:14px}.ddv-l{margin:10px 0 6px;font-size:17px;line-height:1.45;color:var(--tx)}.ddv-k{display:flex;flex-wrap:wrap;gap:3px 16px;font-size:12px;margin-bottom:4px}
.ddv-r{display:grid;grid-template-columns:170px 150px minmax(0,1fr);gap:4px 20px;padding:11px 0;border-top:1px solid var(--line)}.ddv-r.old{opacity:.7}.ddv-n b{display:block;font-size:15px;color:var(--tx)}.ddv-m{font:600 16px var(--mono)}.ddv-m.up{color:var(--up)}.ddv-m.dn{color:var(--dn)}.ddv-n small,.ddv-b small{display:block;font-size:12px;line-height:1.4;color:var(--tx3)}
.ddv-b{padding-top:7px}.ddv-t{position:relative;display:block;height:10px;border-radius:5px;background:var(--line);margin-bottom:4px}.ddv-t i{display:block;height:100%;border-radius:5px;background:var(--pur2)}.ddv-t i.shock{background:var(--gold)}.ddv-t u{position:absolute;top:-3px;width:2px;height:16px;background:var(--tx2)}
.ddv-fs{display:flex;flex-wrap:wrap;gap:6px}.ddv-f{display:inline-flex;align-items:baseline;gap:5px;padding:2px 9px;border:1px solid var(--line2);border-radius:999px;font-size:13px;color:var(--tx)}.ddv-f i{font-style:normal;font-weight:700}.ddv-f small{color:var(--tx2);font-size:12px}.ddv-f.yes{border-color:var(--pur2)}.ddv-f.yes i{color:var(--pur2)}.ddv-f.no{border-color:var(--gold)}.ddv-f.no i{color:var(--gold)}.ddv-f.flat{border-style:dashed}.ddv-f.flat i{color:var(--tx3)}
.ddv-x p{margin:6px 0 0;font-size:13.5px;line-height:1.45;color:var(--tx2)}.ddv-x p.ddv-w{color:var(--tx3);font-size:12.5px}.ddv-h small{color:var(--tx3)}.ddv .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:700px){.ddv-r{grid-template-columns:minmax(0,1fr) 120px;gap:6px 12px}.ddv-x{grid-column:1/-1}.ddv-k{display:none}}`;
