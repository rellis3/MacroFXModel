// js/terminal/pairEconomyView.js: THE TWO ECONOMIES on the Pair page (owner, 2026-12-30: does the macro analysis use what the education teaches about jobs, credit, funding and plumbing?).
// Draws /api/core/pair-economy (js/core/pairEconomy.js) into [data-pair-economy]: the answer in words, then each topic for both countries with why it moves a currency.
// Nothing is worked out here. Tested in pairEconomyView.test.mjs.
import { esc } from './worldStoryCore.js';

const GROUP = { economy: 'The economy', rates: 'Interest rates and prices', money: 'Money and credit' };
/** The month a monthly figure is for, or the day a rate was read. */
const forWhen = (x, id) => { const d = String(x?.asOf ?? ''); if (!/^\d{4}-\d{2}/.test(d)) return '· date not held'; const t = new Date(`${d.slice(0, 10).padEnd(10, '-01')}T12:00:00Z`), day = id === 'rates'; return `· ${day ? 'read ' : ''}${t.toLocaleDateString('en-GB', { ...(day ? { day: 'numeric' } : {}), month: 'short', ...(day ? {} : { year: 'numeric' }), timeZone: 'UTC' })}`; };
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
export function pairEconomyHtml(env) {
  const d = env?.data; if (!d?.rows) return env?.why ? `<div class="pec card"><span class="lbl">The two economies</span><p class="muted">${esc(env.why)}</p></div>` : '';
  if (!env.ok) return '<div class="pec card"><span class="lbl">The two economies</span><p class="muted">The economy scores did not answer, so the two cannot be compared right now.</p></div>';
  const tag = r => (r.side == null || r.shared ? '<span class="muted">context</span>' : r.side ? `<b>${esc(r.side > 0 ? d.base : d.quote)}</b>` : '<span class="muted">even</span>');
  const cell = (c, x, on, id) => `<div class="pec-c${on ? ' on' : ''}"><span class="pec-m">${esc(c)}</span>${x?.text ? `${esc(cap(x.text))} <span class="pec-when">${esc(forWhen(x, id))}</span>` : '<span class="muted">not held</span>'}</div>`;
  let last = null; const rows = d.rows.map(r => { const head = r.group === last ? '' : `<div class="pec-g">${esc(GROUP[r.group] ?? '')}</div>`; last = r.group;
    return `${head}<div class="pec-r"><div class="pec-t">${esc(r.name)}</div>${r.shared ? `<div class="pec-s">${esc(r.shared)}</div>` : cell(d.base, r.base, r.side > 0, r.id) + cell(d.quote, r.quote, r.side < 0, r.id)}<div class="pec-w"><span class="pec-m">Favours</span>${tag(r)}</div><small>${r.note ? `<span class="pec-n">${esc(r.note)}</span> ` : ''}${esc(r.why)}</small></div>`; }).join('');
  return `<div class="pec card"><div class="pec-h"><span class="lbl">The two economies: ${esc(d.names[0])} and ${esc(d.names[1])}</span><span class="chip">background, not a signal</span></div>
<p class="pec-a">${esc(d.text.join(' '))}</p>
<details class="pec-d"><summary>Topic by topic: ${esc(d.rows.map(r => r.name.toLowerCase()).join(', '))}, and why each one moves a currency</summary>${rows}</details>
<details class="tdy-n" data-keep="eco"><summary>How to read this</summary><p class="muted pec-f">"Strong", "soft" and "usual" compare each country with its own past, not with the other. This is the slow background and can differ from the macro bias above, which reads the last few weeks. Our tests found economy scores do not reliably say which way price goes next.${d.missing?.length ? ` Not loaded: ${esc(d.missing.join(', '))}.` : ''}</p></details></div>`;
}
export const CSS = `
.pec { margin: 0 0 14px; } .pec-h { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; } .pec-a { margin: 8px 0 12px; font-size: 15px; line-height: 1.55; color: var(--tx); }
.pec-d summary { cursor: pointer; padding: 6px 0; font: 500 13.5px/1.5 var(--sans); letter-spacing: normal; text-transform: none; color: var(--pur2); } .pec-d summary:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.pec-g { margin-top: 10px; padding: 6px 0; font: 600 10px var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--gold); }
.pec-r { display: grid; grid-template-columns: 150px minmax(0, 1fr) minmax(0, 1fr) 74px; gap: 4px 16px; padding: 9px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx2); }
.pec-t { color: var(--tx); font-weight: 600; } .pec-c.on { color: var(--tx); } .pec-s { grid-column: 2 / 4; } .pec-m { display: block; font: 600 10px var(--mono); letter-spacing: .06em; color: var(--tx3); } .pec-r small { grid-column: 2 / -1; font-size: 12.5px; color: var(--tx3); } .pec-n { color: var(--tx2); } .pec-when { display: inline-block; color: var(--tx3); font-size: 12px; }
.pec-w b { color: var(--gold); } .pec-f { margin: 10px 0 0; font-size: 12px; line-height: 1.5; }
@media (max-width: 700px) { .pec-r { grid-template-columns: repeat(2, minmax(0, 1fr)); } .pec-t, .pec-s, .pec-r small { grid-column: 1 / -1; } .pec-w { grid-column: 1 / -1; } .pec-w .pec-m { display: inline; margin-right: 6px; } }
`;
if (typeof document !== 'undefined' && !globalThis.pairEconomyUi) {
  if (!document.getElementById('pec-css')) { const st = document.createElement('style'); st.id = 'pec-css'; st.textContent = CSS; document.head.appendChild(st); }
  const held = new Map(), busy = new Set(), KEEP = 10 * 60_000, vis = e => !!e && e.offsetParent !== null, box = () => document.querySelector('[data-pair-economy]');
  function paint() { const b = box(), h = b && held.get(b.dataset.pairEconomy); if (!h) return; const t = pairEconomyHtml(h.env); if (b.pecHtml !== t) { const open = [...b.querySelectorAll('details')].map(x => x.open); b.innerHTML = t; b.pecHtml = t; b.querySelectorAll('details').forEach((x, i) => { x.open = !!open[i]; }); } b.dataset.pecAt = '1'; }
  async function draw() {
    const b = box(); if (document.hidden || !vis(b)) return; const n = b.dataset.pairEconomy, h = held.get(n); paint();
    if (busy.has(n) || (h && Date.now() - h.at < KEEP)) return; busy.add(n);
    try { const r = await fetch(`/api/core/pair-economy?market=${encodeURIComponent(n)}`, { cache: 'no-store' }), j = r.ok ? await r.json() : null; if (j?.data) held.set(n, { at: Date.now(), env: j }); else if (!h) held.set(n, { at: Date.now() - KEEP + 60_000, env: { why: 'The economy figures did not answer. Trying again in a minute.' } }); }
    catch { if (!h) held.set(n, { at: Date.now() - KEEP + 60_000, env: { why: 'The economy figures did not answer. Trying again in a minute.' } }); } finally { busy.delete(n); }
    paint();
  }
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (document.querySelector('[data-pair-economy]:not([data-pec-at])')) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('marketlive', draw); globalThis.pairEconomyUi = { draw }; draw();
}
