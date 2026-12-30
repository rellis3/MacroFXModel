// js/terminal/ratesLeadView.js: the thin DOM half of the Rates tab's two lead pieces (site map 2.12 and 2.13, 2026-12-30):
//   ratesRepricedCore.js  what repriced per central bank, and the line above the summary (the world's rate cycle, what is due today)
//   tenYearPartsCore.js   what the US 10-year is made of
// desk-terminal.html draws both from feeds it already holds. The one feed it does not hold is the strength read's raw answer (the currency's own move in
// percent), so this file asks the core for it (GET /api/core/ccy-strength, at most once a minute) and has the page redraw the summary card when it lands.
// Nothing is posted. The two buttons on the lead line open the Calendar tab and the rate-cycle layer of the map.
import * as RR from './ratesRepricedCore.js';
import * as TY from './tenYearPartsCore.js';

if (typeof document !== 'undefined') {
  const KEEP = 60_000, S = { env: null, at: 0, busy: false };
  /** The last core strength answer (null until the first lands). Asking starts a refresh when the held one is over a minute old. */
  const strength = () => {
    if (!S.busy && Date.now() - S.at > KEEP) {
      S.busy = true;
      fetch('/api/core/ccy-strength', { cache: 'no-store', credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null))
        .then(j => { S.at = Date.now(); if (j?.data?.ccys) { S.env = j; try { globalThis.ratesLeadRepaint?.(); } catch (e) { console.warn('rates lead', e); } } })
        .catch(() => { S.at = Date.now(); }).finally(() => { S.busy = false; });
    }
    return S.env;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-rr-go]'); if (!b) return;
    e.stopPropagation();
    if (b.dataset.rrGo === 'cal') document.querySelector('#tabs [data-t="cal"]')?.click();
    else if (b.dataset.rrGo === 'map') globalThis.goMapLayer?.('rates');
  });
  globalThis.ratesLead = { RR, TY, strength };
}
