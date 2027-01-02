// js/terminal/fromHereView.js: WHAT USUALLY HAPPENS FROM HERE on the Pair page (owner, 2026-12-30: "Yes, build the box"). Draws /api/core/from-here (js/core/fromHere.js) into [data-from-here],
// with the chance of reaching the next forecast line from the morning sheet the page already holds. Base rates with their counts and weak spots; nothing is worked out here and
// nothing says what to do. Tested in fromHereView.test.mjs.
import { esc } from './worldStoryCore.js';
import { whenOf } from './storyChangeCard.js';
import { distText } from './pairLead.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), pc = v => (v < 0.01 ? 'under 1%' : `${Math.round(v * 100)}%`);
const LINE = { p50: 'usual', p75: 'big-day', p90: 'far' };
/** The nearest forecast line still ahead on each side, with the sheet's own chance of reaching it by 22:00. */
export function reach(sheet) {
  if (!sheet?.rows?.length || sheet.clock?.state !== 'open') return [];
  const at = side => sheet.rows.filter(r => r.side === side && !r.traded && fin(r.p) && r.kinds?.includes('line')).sort((a, b) => a.dist - b.dist)[0];
  return ['above', 'below'].map(side => { const r = at(side); if (!r) return null; const l = r.labels.find(x => /QLIKE/.test(x)) ?? r.labels[0], q = /p\d\d/.exec(l)?.[0]; return { side, price: r.price, p: r.p, name: LINE[q] ? `the ${LINE[q]} ${side === 'above' ? 'high' : 'low'}` : l }; }).filter(Boolean);
}
const digits = v => (v >= 1000 ? 1 : v >= 20 ? 2 : 4);
const row = (k, body, small = '', cls = '') => ({ k, small, t: `<div class="fh-r ${cls}"><span class="fh-k">${esc(k)}</span><div>${body}</div></div>` });
/** "After a print above forecast, X rose in the first 30 minutes 46 times out of 66." -> "A higher number than forecast usually lifts X." 70% or more is "usually", under that "more often than
 *  not". The counts themselves go under the fold, word for word. A sentence of any other shape is printed as it came. */
export const plainDir = t => { const m = /^After a print (above|below) forecast, (.+) (rose|fell) in the first 30 minutes (\d+) times out of (\d+)\.$/.exec(t); if (!m) return t; return `A ${m[1] === 'above' ? 'higher' : 'lower'} number than forecast ${m[4] / m[5] >= 0.7 ? 'usually' : 'more often than not'} ${m[3] === 'rose' ? 'lifts' : 'pulls down'} ${m[2]}.`; };
/** "about 19 pips, against 5 in an ordinary half hour", or the multiple when no price is held. */
const far = (m, v) => distText(m, v).replace(/^(\d+)\.(\d) pips$/, (x, a, b) => (+a >= 3 ? `${Math.round(+`${a}.${b}`)} pips` : x));
const sizeOf = (e, d, last) => (fin(last) && fin(e.usual30Pct) ? `usually moves it <b>about ${far(d.market, last * e.usual30Pct / 100)}</b> in half an hour${fin(e.ordinary30Pct) ? `, against ${far(d.market, last * e.ordinary30Pct / 100)} in an ordinary one` : ''}` : `usually moves it <b>${e.times.toFixed(1)} times</b> an ordinary half hour`);
export function fromHereHtml(env, sheet = null) {
  const d = env?.data; if (!d) return env?.why ? `<div class="fh card"><span class="lbl">What usually happens from here</span><p class="muted">${esc(env.why)}</p></div>` : '';
  const R = reach(sheet), out = [];
  if (R.length) out.push(row('Rest of today', R.map(r => `<b>${pc(r.p)}</b> chance of reaching ${esc(r.name)}, ${r.price.toFixed(digits(r.price))}`).join('; ') + '.', 'By 22:00 London. Tested on years the model had not seen.'));
  for (const e of d.releases ?? []) {
    const s = e.times >= 1.3 ? sizeOf(e, d, sheet?.price) : 'rarely moves it more than an ordinary half hour';
    out.push(row(whenOf(e.ms), `<b>${esc(e.name)}</b> ${s}.${e.direction.length ? ` ${esc(e.direction.map(plainDir).join(' '))}` : ''}`, `${e.direction.length ? `${esc(e.direction.join(' '))} ` : ''}${e.n} past releases${d.bookTo ? ` to ${esc(d.bookTo)}` : ''}${e.sure ? '' : ', expected date'}.${e.direction.length ? '' : ' No steady direction after a surprise.'}`));
  }
  if (!d.releases?.length && !d.missing?.some(m => /release|calendar/.test(m))) out.push(row('Releases', `Nothing in the next ${d.days} days that has a history for this market.`));
  if (d.crowd) out.push(row('Crowded', esc(d.crowd.text)));
  if (d.fed?.on) out.push(row(`After the Fed, day ${d.fed.session || 1} of 5`, esc(d.fed.text), esc(d.fed.weak)));
  if (d.macro) out.push(row('What drives it', esc(d.macro.text), esc(d.macro.weak)));
  const off = d.fed && !d.fed.on && d.fed.next ? ` Also on file, not running now: the dollar in the week after a Fed meeting (next: ${esc(whenOf(d.fed.next).split(',')[0])}).` : '';
  return `<div class="fh card"><div class="fh-h"><span class="lbl">What usually happens from here</span><span class="chip">past odds, not a signal</span></div>${out.map(r => r.t).join('')}
<details class="tdy-n" data-keep="fh"><summary>How sure is this? Number of cases and weak spots</summary>${out.filter(r => r.small).map(r => `<p class="muted fh-f"><b>${esc(r.k)}.</b> ${r.small}</p>`).join('')}<p class="muted fh-f">After a release, moves are measured from just before the print, so they show how news was priced, not a move anyone could have joined.${off}${d.missing?.length ? ` Not loaded: ${esc(d.missing.join(', '))}.` : ''}</p></details></div>`;
}
export const CSS = `
.fh { margin-top: 12px; } .fh-h { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-bottom: 8px; }
.fh-r { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 4px 16px; padding: 9px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx2); } .fh-r b { color: var(--tx); } .fh-r small { display: block; font-size: 12px; color: var(--tx3); }
.fh-k { font-size: 12.5px; color: var(--gold); } .fh-f { margin: 8px 0 0; font-size: 12px; line-height: 1.5; }
@media (max-width: 700px) { .fh-r { grid-template-columns: minmax(0, 1fr); } }
`;
if (typeof document !== 'undefined' && !globalThis.fromHereUi) {
  if (!document.getElementById('fh-css')) { const st = document.createElement('style'); st.id = 'fh-css'; st.textContent = CSS; document.head.appendChild(st); }
  const held = new Map(), busy = new Set(), KEEP = 10 * 60_000, vis = e => !!e && e.offsetParent !== null, box = () => document.querySelector('[data-from-here]');
  function paint() { const b = box(), h = b && held.get(b.dataset.fromHere); if (!h) return; const t = fromHereHtml(h.env, globalThis.morningSheet?.sheet?.(b.dataset.fromHere) ?? null); if (b.fhHtml !== t) { const op = b.querySelector('details')?.open; b.innerHTML = t; b.fhHtml = t; if (op) b.querySelector('details').open = true; } b.dataset.fhAt = '1'; }
  async function draw() {
    const b = box(); if (document.hidden || !vis(b)) return; const n = b.dataset.fromHere, h = held.get(n); paint();
    if (busy.has(n) || (h && Date.now() - h.at < KEEP)) return; busy.add(n);
    try { const r = await fetch(`/api/core/from-here?market=${encodeURIComponent(n)}`, { cache: 'no-store' }), j = r.ok ? await r.json() : null; if (j?.data) held.set(n, { at: Date.now(), env: j }); else if (!h) held.set(n, { at: Date.now() - KEEP + 60_000, env: { why: 'This did not load. It tries again in a minute.' } }); } catch (e) { console.warn('from here', e); } finally { busy.delete(n); }
    paint();
  }
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (document.querySelector('[data-from-here]:not([data-fh-at])')) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('marketlive', draw); document.addEventListener('toggle', () => draw(), true); addEventListener('sheetheld', paint); globalThis.fromHereUi = { draw, held: n => held.get(n)?.env?.data ?? null }; draw();
}
