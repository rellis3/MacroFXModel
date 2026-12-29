// js/terminal/biasRecordView.js: the desk bias's own record beside each currency's bias on the Currencies tab (owner 2026-11-29: a
// macro / directional-bias terminal shows how its biases have fared). Reads GET /api/desk-bias-record ({ ok, byCcy: { USD: { h1, h5, h20 } },
// all, days, from, to, startNote, note }) once a page load; the wording is js/biasRecord.js recordWord, so it reads the same everywhere.
// Muted text, never green or red: a record is not a direction. A route that is missing (404), refused or failing draws nothing.
// The pure half (ccyLineHtml, totalLineHtml) is tested in biasRecordView.test.mjs; fill() is the DOM half.
import { recordWord, dollarWord } from '../biasRecord.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usable = rec => !!(rec && rec.ok && rec.byCcy && typeof rec.byCcy === 'object');

/** One small line under a currency's bias: its record at 1 and 5 sessions. '' with no record. */
export function ccyLineHtml(rec, ccy) {
  if (!usable(rec)) return '';
  const r = rec.byCcy[ccy]; if (!r) return '';
  return `<div class="muted brec-l" style="font-size:11px;margin-top:4px" title="${E(rec.startNote ?? '')}">Bias record: ${E(recordWord(r.h1, 1))}; ${E(recordWord(r.h5, 5))}</div>`;
}
/** The benchmark: the same calls answered by always backing the dollar. '' on an older record without the count. */
const dollarHtml = all => { const w = [dollarWord(all.h1, 1), dollarWord(all.h5, 5)].filter(Boolean); return w.length ? ` Always backing the dollar on the same calls: right ${E(w.join('; '))}.` : ''; };
/** The one-line total at the top of the Currencies tab. '' with no record. */
export function totalLineHtml(rec) {
  if (!usable(rec) || !rec.all) return '';
  return `<p class="brec-t" style="font-size:13px;line-height:1.5;margin:0 0 12px;padding:9px 13px;border:1px solid var(--line2);border-left:3px solid var(--gold);border-radius:8px;background:var(--bg2)" title="${E([rec.startNote, rec.note].filter(Boolean).join('. '))}">Desk bias record since ${E(rec.from ?? '–')}: ${E(recordWord(rec.all.h1, 1))}; ${E(recordWord(rec.all.h5, 5))}.${dollarHtml(rec.all)}</p>`;
}

let REC = null, asked = false;
/** Fill every placeholder under root: [data-brec-all] and [data-brec-ccy="USD"]. */
export function fill(root = document) {
  if (!REC) return;
  root.querySelectorAll?.('[data-brec-all]').forEach(el => { el.innerHTML = totalLineHtml(REC); });
  root.querySelectorAll?.('[data-brec-ccy]').forEach(el => { el.innerHTML = ccyLineHtml(REC, el.dataset.brecCcy); });
}
async function load() {
  if (asked) return; asked = true;
  const A = globalThis.deskAccessState;
  if (A && A.role === 'viewer' && typeof A.mayCall === 'function' && !A.mayCall('GET', '/api/desk-bias-record')) return;
  try { const r = await fetch('/api/desk-bias-record', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (usable(j)) { REC = j; fill(); } } catch { /* no record: nothing drawn */ }
}
if (typeof document !== 'undefined') {
  globalThis.biasRecordFill = root => { fill(root); load(); };
  if (globalThis.deskAccessState) load(); else addEventListener('deskaccess', load, { once: true });
}
