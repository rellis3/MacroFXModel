// js/terminal/linkStoryView.js: draws js/terminal/linkStoryCore.js on the tabs that hold the evidence: [data-lnk="rates"] (Rates), [data-lnk="data"] (Macro, Economy),
// [data-lnk="credit"] (Macro, Credit) and [data-ccy-story] (Currencies). Figures from the loader Today and Pair share (js/terminal/storyData.js).
import { loadStory, storyInputs } from './storyData.js';
import { ratesMeaning, dataMeaning, meaningHtml, creditMeaningHtml, ccyStory, ccyStoryHtml, CSS } from './linkStoryCore.js';
import { economyLead } from './macroLeadCore.js';
import { pairName } from './ccyLineView.js';
import { CHAIN_LINKS } from '../macroChain.js';

/* global E */
if (typeof document !== 'undefined' && !globalThis.linkStory) {
  if (!document.getElementById('lnk-css')) { const st = document.createElement('style'); st.id = 'lnk-css'; st.textContent = CSS; document.head.appendChild(st); }
  const vis = e => !!e && e.offsetParent !== null, put = (b, t) => { if (b.innerHTML !== t) b.innerHTML = t; b.dataset.done = '1'; }, hosts = () => [...document.querySelectorAll('[data-lnk],[data-ccy-story]')].filter(b => vis(b.parentElement));
  let pick = null, mb = null, asked = false, wasOpen = null;
  const board = () => { let e = null; try { e = typeof E === 'undefined' ? null : E?.['macro-engines-board']; } catch { e = null; } if (e?.cells) return e; if (!mb && !asked) { asked = true; fetch('/api/macro-engines-board', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { mb = j; paint(); }).catch(() => {}); } return mb; };
  function paint() {
    const i = storyInputs(); if (!i) return;
    for (const b of hosts()) try {
      const k = b.dataset.lnk;
      if (k === 'rates') put(b, meaningHtml(ratesMeaning(i)));
      else if (k === 'data') { const m = board(); put(b, m ? meaningHtml(dataMeaning(i, economyLead({ mb: m, now: i.now }).rows)) : ''); }
      else if (k === 'credit') put(b, creditMeaningHtml(i, CHAIN_LINKS));
      else {
        // a currency opened from Today or a tile (window.openCurrency, js/terminal/ccyLineView.js) is the one told; then the reader's own press; then the one that has moved furthest
        const op = globalThis.ccyLine?.pick?.() ?? null; if (op && op !== wasOpen) { wasOpen = op; pick = op; }
        const far = Object.entries(i.today).sort((a, z) => Math.abs(z[1]) - Math.abs(a[1]))[0]?.[0] ?? 'USD';
        put(b, ccyStoryHtml(ccyStory(pick ?? far, i), { today: i.today, pairName }));
      }
    } catch (e) { console.warn('link story', e); b.dataset.done = '1'; }
  }
  function draw() { if (document.hidden || !hosts().length) return; paint(); loadStory().then(x => { if (x) paint(); }).catch(() => {}); }
  const GO = { yields: ['macro', '#macro/rates'], rates: ['macro', '#macro/policy'], cal: ['cal'], pos: ['pos'] };
  document.addEventListener('click', e => {
    const t = s => e.target.closest?.(s), p = t('[data-ccy-story-pick]'), c = t('[data-lnk-ccy]'), q = t('[data-lnk-pair]'), g = t('[data-lnk-go]');
    if (p) { pick = p.dataset.ccyStoryPick; paint(); } else if (c) { pick = c.dataset.lnkCcy; globalThis.openCurrency?.(c.dataset.lnkCcy); setTimeout(draw, 80); } else if (q) globalThis.openPairPage?.(q.dataset.lnkPair);
    else if (g) { const to = GO[g.dataset.lnkGo]; if (to) { document.querySelector(`#tabs [data-t="${to[0]}"]`)?.click(); if (to[1]) location.hash = to[1]; } }
  });
  addEventListener('marketlive', draw);
  let tm = null; new MutationObserver(() => { if (tm) return; tm = setTimeout(() => { tm = null; if (hosts().some(b => !b.dataset.done) || (globalThis.ccyLine?.pick?.() ?? null) !== wasOpen) draw(); }, 180); }).observe(document.body, { childList: true, subtree: true });
  globalThis.linkStory = { draw }; draw();
}
