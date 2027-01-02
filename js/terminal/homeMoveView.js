// js/terminal/homeMoveView.js: how much a release usually moves its home currency (2026-12-30), from data.homeMoves of the one calendar (js/core/releaseBook.js homeMovesFor).
// One line on the calendar row that opens to the split by above / in line / below forecast, and a shorter one on the morning sheet. Size first, in one neutral colour; which way it
// went is a count with its interval. Under MIN releases it says "too few" and prints no figure (the release study's own minimum, js/releaseImpact.js MIN_N).
import { sayOnce } from './releasePlain.js';
export const MIN = 10;
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v), pct = bp => (bp / 100).toFixed(bp >= 100 ? 1 : 2) + '%', pr = p => `${p.slice(0, 3)}/${p.slice(3)}`, p100 = x => Math.round(x * 100);
const CCY = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar', CHF: 'the franc' };
const mon = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }), cap = s => s[0].toUpperCase() + s.slice(1);
/** The entry for one calendar row, or null. */
export const homeOf = (H, key) => H?.series?.[H?.rows?.[key]] ?? null;
const noSides = h => ![h.above, h.inline, h.below].some(c => c?.n);
const few = c => !(c?.n >= MIN && c.m30), hasClose = c => c?.nClose >= MIN && c.close;

/** "EUR/USD usually 0.18% in 30 minutes, 0.27% by 21:00": the one line. */
export function headText(h) {
  if (few(h.all)) return `${pr(h.pair)}: only ${h.n} past release${h.n === 1 ? '' : 's'} measured, too few to give a usual move`;
  return `${pr(h.pair)} usually ${pct(h.all.m30[0])} in 30 minutes${hasClose(h.all) ? `, ${pct(h.all.close[0])} by 21:00` : ''}`;
}
/** The calendar row's own line, in words: "Usually moves EUR/USD about 0.18% in the half hour after it, against 0.05% on an ordinary day". */
export const rowText = h => (few(h.all) ? headText(h) : `Usually moves ${pr(h.pair)} about ${pct(h.all.m30[0])} in the half hour after it${fin(h.ord30) ? `, against ${pct(h.ord30)} on an ordinary day${h.all.m30[0] <= h.ord30 * 1.25 ? ', so it rarely matters much here, whatever its rating' : ''}` : ''}`);
/** What the same hours do on a day without it, so a big evening figure is not read as the release's own. */
export const ordText = h => (fin(h.ord30) ? `· ordinary day ${pct(h.ord30)}${hasClose(h.all) && fin(h.ordClose) ? ` and ${pct(h.ordClose)}` : ''} ` : '') + `· ${h.n} releases`;
/** The direction as counts. '' when neither side has MIN prints. */
export function wayText(h) {
  const say = (c, w) => (c.n >= MIN && c.up30 ? `${c.up30[0]} of ${c.up30[1]} times ${w} (likely ${p100(c.up30[2])}% to ${p100(c.up30[3])}%)` : null), got = [say(h.above, 'after a number above forecast'), say(h.below, 'after one below')].filter(Boolean);
  return got.length ? `${cap(CCY[h.ccy])} rose in the first 30 minutes ${got.join(' and ')}. ${h.stated ? 'The release study finds this lean consistent' : 'The release study does not find a consistent lean'}.` : '';
}
/** The sheet's line. */
export function sheetText(h) {
  if (few(h.all)) return `${headText(h)}.`;
  const c = (x, w) => `${w} ${few(x) ? (x.n ? `too few (${x.n})` : 'none') : `${pct(x.m30[0])}${hasClose(x) ? ` and ${pct(x.close[0])}` : ''}`}`;
  return `${headText(h)}${hasClose(h.all) && fin(h.ordClose) ? ` (an ordinary day ${fin(h.ord30) ? `${pct(h.ord30)} and ` : ''}${pct(h.ordClose)})` : ''}. ${noSides(h) ? '' : `${c(h.above, 'Above forecast')}, ${c(h.inline, 'in line')}, ${c(h.below, 'below')}. `}${h.n} releases to ${mon(h.last)}.`;
}
const bar = (v, max) => `<i class="hm-b"><b style="left:${(v[1] / max * 100).toFixed(1)}%;width:${Math.max(1, (v[2] - v[1]) / max * 100).toFixed(1)}%"></b><u style="left:${(v[0] / max * 100).toFixed(1)}%"></u></i>`;
export function splitHtml(h) {
  const rows = [['Every release', h.all], ['Above forecast', h.above], ['In line', h.inline], ['Below forecast', h.below]].filter(([, c], i) => !i || !noSides(h)), max = Math.max(...rows.filter(([, c]) => !few(c)).flatMap(([, c]) => [c.m30[2], hasClose(c) ? c.close[2] : 0]), h.ordClose ?? 0, 1);
  const td = (v, ok, why) => (ok ? `<span class="hm-c"><b class="mono">${pct(v[0])}</b>${bar(v, max)}</span>` : `<span class="hm-c muted">${why}</span>`);
  const row = ([w, c]) => `<div class="hm-r"><span>${w} <em class="mono">${c.n}</em></span>${few(c) ? `<span class="hm-few muted">${c.n ? `too few to say: ${c.n} release${c.n === 1 ? '' : 's'}` : 'none held'}</span>` : `${td(c.m30, true)}${td(c.close, hasClose(c), 'out after 21:00')}`}</div>`;
  const ord = `<div class="hm-r muted"><span>Ordinary day, same clock</span><span class="hm-c"><b class="mono">${fin(h.ord30) ? pct(h.ord30) : '–'}</b></span><span class="hm-c"><b class="mono">${fin(h.ordClose) ? pct(h.ordClose) : '–'}</b></span></div>`;
  return `<div class="hm-g"><div class="hm-r hm-h"><span>${E(pr(h.pair))}, size of move</span><span>30 minutes</span><span>by 21:00 London</span></div>${rows.map(row).join('')}${ord}</div>
${wayText(h) ? `<p>${E(wayText(h))}</p>` : ''}${h.with?.length ? `<p>Usually out at the same minute: ${E(h.with.join(', '))}. The move belongs to all of them together.</p>` : ''}
<p class="muted">The figure is the middle move, the bar the middle half of them. Counted from just before ${noSides(h) ? 'it came out' : 'the number'}, so not a move anyone could have joined. ${h.n} releases, ${E(mon(h.first))} to ${E(mon(h.last))}; newer ones are not in it yet.</p>`;
}
/** The sheet's lines by event key: one line a minute and pair (three US numbers at 13:30 share one move), so the same figure is not printed three times. */
export function sheetLines(events) {
  const out = new Map(), by = new Map();
  for (const e of events ?? []) { if (!e.home || e.past) continue; const k = `${e.ms}|${e.home.pair}`; if (by.has(k)) by.get(k).also.push(e); else by.set(k, { e, also: [] }); }
  for (const { e, also } of by.values()) out.set(e.key, sheetText(e.home) + (also.length ? ` One move for everything out at that minute, ${also.map(a => a.name).join(' and ')} included.` : ''));
  return out;
}
const opened = new Set();
/** The calendar row's line. key: the row's key, kept so an opened one stays open when the list is drawn again. */
export function homeMoveHtml(h, key = '', row = null) {
  if (!h) return ''; if (few(h.all)) return `<small class="hm-one muted">${E(headText(h))}</small>`;
  return `<details class="hm" data-hm="${E(key)}"${opened.has(key) ? ' open' : ''}><summary title="How much this release has usually moved its home currency">${E(rowText(h))}</summary><div class="hm-body" data-noexport><p class="muted">${E(headText(h))} ${E(ordText(h))}</p>${splitHtml(h)}<p class="hm-go"><a href="#" data-hm-pair="${E(h.pair)}" title="Its levels, the size of its day and what is due, on the Pair page">Open ${E(pr(h.pair))} on the Pair page \u203a</a></p></div></details>`;
}
if (typeof document !== 'undefined' && !globalThis.deskHomeMove) {
  globalThis.deskReleaseSay = sayOnce;
  globalThis.deskHomeMove = (H, row) => (H ? homeMoveHtml(homeOf(H, row.key), row.key, row) : '');
  document.addEventListener('click', e => { const a = e.target.closest?.('[data-hm-pair]'); if (!a) return; e.preventDefault(); globalThis.openPairPage?.(a.dataset.hmPair); });
  document.addEventListener('toggle', e => { const d = e.target; if (d?.matches?.('details.hm')) opened[d.open ? 'add' : 'delete'](d.dataset.hm); }, true);
}
