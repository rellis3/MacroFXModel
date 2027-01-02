// js/terminal/pairStoryView.js: draws the story of the market the Pair page is on (js/terminal/pairStoryCore.js) into [data-pair-story], directly under the market's name.
// Figures come from the loader Today shares (js/terminal/storyData.js); what the market has moved with comes from the morning sheet the page already loads.
import { dayWords } from './shutDay.js';
import { farSay, boardNow } from './howFar.js';
import { loadStory, storyInputs } from './storyData.js';
import { placeOf } from '../core/pricePlace.js';
import { pairStory, storyHtml, CSS } from './pairStoryCore.js';
import { leansOn } from './leansOff.js'; import { biasLine } from './macroBiasCard.js'; import { changeRows, CSS as SCSS } from './storyChangeCard.js';

if (typeof document !== 'undefined' && !globalThis.pairStoryUi) {
  if (!document.getElementById('pst-css')) { const st = document.createElement('style'); st.id = 'pst-css'; st.textContent = CSS + SCSS; document.head.appendChild(st); }
  const box = () => document.querySelector('[data-pair-story]'), vis = e => !!e && e.offsetParent !== null, leadOf = n => globalThis.morningSheet?.sheet?.(n)?.lead ?? null;
  // the daily candles behind "the lowest close since", asked for once an hour for the market on the page
  const D1 = new Map(), place = n => { const h = D1.get(n); if (!h || Date.now() - h.at > 36e5) { D1.set(n, { at: Date.now(), v: h?.v ?? null }); fetch(`/api/desk-bars?inst=${encodeURIComponent(n)}&tf=1d`, { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j?.bars) { D1.set(n, { at: Date.now(), v: placeOf(j.bars) }); paint(); } }).catch(() => {}); } return D1.get(n)?.v ?? null; };
  function paint() {
    const b = box(), i = storyInputs(); if (!b || !i) return; const inst = b.dataset.pairStory, legs = (b.dataset.pstLegs || '').split(',').filter(Boolean);
    try { const t = dayWords(storyHtml(pairStory({ ...i, place: place(inst), far: farSay(inst, boardNow(), i.live, i.lines?.data), inst, name: b.dataset.pstName || inst, legs: legs.length === 2 ? legs : null, lead: leadOf(inst) }), biasLine(i.bias, inst), leansOn() ? changeRows(i.bias, inst) : ''), i.live, i.now); b.dataset.pstLead = leadOf(inst) ? '1' : ''; if (b.pstHtml !== t || !b.firstChild) { const op = [...b.querySelectorAll('details')].filter(d => d.open).map(d => d.dataset.keep); b.innerHTML = t; b.pstHtml = t; b.querySelectorAll('details').forEach(d => { if (op.includes(d.dataset.keep)) d.open = true; }); } b.classList.add('ready'); if (i.bias?.ok && b.dataset.pstBias !== inst) { b.dataset.pstBias = inst; dispatchEvent(new Event('macrobias')); } } catch (e) { console.warn('pair story', e); b.innerHTML = ''; b.classList.add('ready'); }
  }
  function draw() { const b = box(); if (document.hidden || !vis(b)) return; paint(); loadStory().then(x => { if (x || !b.classList.contains('ready')) paint(); }).catch(() => {}); }
  document.addEventListener('click', e => { const c = e.target.closest?.('[data-pst-ccy]'); if (c) globalThis.openCurrency?.(c.dataset.pstCcy); });
  addEventListener('marketlive', draw);
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; const b = box(); if (!vis(b)) return; if (!b.classList.contains('ready')) draw(); else if (!b.dataset.pstLead && leadOf(b.dataset.pairStory)) paint(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  globalThis.pairStoryUi = { draw, bias: n => { const e = storyInputs()?.bias; return e?.ok ? e.data?.rows?.find(r => r.id === n) ?? null : null; } }; draw();
}
