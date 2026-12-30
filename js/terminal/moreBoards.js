/**
 * Desk Terminal, Macro tab: the newer boards in one place, so desk-terminal.html needs ONE hook (globalThis.macroMoreHtml, set in terminalTabs.js).
 * Each board draws only once its feed has landed (E[key] undefined = still loading: draw nothing, never a spinner); a failed feed says so in
 * the board's own card. Each board wraps itself in its own data-surface (js/terminal/tabRegistry.js), so the admin panel switches it.
 * A throwing board is logged and skipped: it can never blank the tab.
 */
import * as CL from './creditLiquidityView.js';
import * as CV from './curveBoardView.js';
import * as RG from './regimeBoardView.js';
import * as RL from './releasesBoardView.js';
import * as VB from './volBoardView.js';
import * as CS from './ccyStrengthView.js';
import { load as loadStrength } from './ccyStrengthRead.js';   // the terminal's one strength read: the core dataset (2026-12-22)
import * as LV from './liveLayerView.js';

const BOARDS = [
  ['credit-liquidity', CL.boardHtml],
  ['curve-board', CV.boardHtml],
  ['regime-board', RG.boardHtml],
  ['releases-board', RL.boardHtml],
  ['vol-board', VB.boardHtml],
  ['live-layer', LV.boardHtml],
];

/** The Overview's extra block. Since 2026-11-29 (declutter: currency strength was drawn in five places) the live board itself is on the Currencies tab
 *  (panel.ccy.strength, #csx); the Overview keeps a one-line summary of it (#csxsum) with the link to the board. */
// 2026-12-30 (owner, site map change 2): "Analyst read vs price read" is drawn on the Currencies tab now (desk-terminal.html currencies(), the same #prx slot); the Overview keeps the one-line pointer
export const overviewMoreHtml = () => `<div class="sfc" data-surface="panel.ov.ccystrength"><div id="csxsum"></div></div>`;
/** Attach the live board to its slot wherever it is on the page (idempotent: the tab re-renders its slot, the state survives), and fill the Overview's one-line
 *  summary. getJson = the page's fetcher. */
export function mountOverview(getJson) {
  const doc = typeof document !== 'undefined' ? document : null; if (!doc) return;
  const root = doc.getElementById('csx'); if (root) CS.mount(root, { getJson });
  const sum = doc.getElementById('csxsum');
  if (sum && getJson && !sum.dataset.busy) { sum.dataset.busy = '1'; Promise.resolve(loadStrength(getJson)).then(p => { sum.innerHTML = CS.summaryLineHtml(p); }).catch(() => { sum.innerHTML = CS.summaryLineHtml(null); }).finally(() => { delete sum.dataset.busy; }); }
}

/** The one-line strength summary wherever a tab leaves a [data-cs-sum] slot (the Assets tab, 2026-11-30: it had its own live strip, a second strength
 *  board). One read of the core strength (js/terminal/ccyStrengthRead.js) per 90 s, shared by every slot; a repaint between reads puts the last line back without a fetch. */
const SUM = { at: 0, html: '', busy: false };
export function fillStrengthSummaries(getJson, doc = typeof document !== 'undefined' ? document : null, now = Date.now()) {
  if (!doc) return;
  const put = () => doc.querySelectorAll('[data-cs-sum]').forEach(el => { if (SUM.html && el.innerHTML !== SUM.html) el.innerHTML = SUM.html; });
  put();
  if (SUM.busy || !getJson || (SUM.html && now - SUM.at < 90e3) || !doc.querySelector('[data-cs-sum]')) return;
  SUM.busy = true;
  return Promise.resolve().then(() => loadStrength(getJson)).then(p => CS.summaryLineHtml(p)).catch(() => CS.summaryLineHtml(null))
    .then(html => { SUM.html = html; SUM.at = now; SUM.busy = false; put(); });
}
export const _sum = SUM;

/** E = the terminal's enrichment store ({ 'feed-name': payload }). Returns the HTML for every board whose feed has landed. */
export function macroMoreHtml(E, extra = {}) {
  let out = '';
  for (const [key, draw] of BOARDS) {
    if (!E || E[key] === undefined) continue;
    try { out += draw(E[key], extra); } catch (e) { console.warn('board', key, e); }
  }
  return out;
}

/** One of the boards above by its feed key (the Macro tab draws them one section at a time): '' while its feed has not landed or if it throws. */
export function macroMoreBoard(key, E, extra = {}) {
  const draw = BOARDS.find(([k]) => k === key)?.[1];
  if (!draw || !E || E[key] === undefined) return '';
  try { return draw(E[key], { ...extra, E }); } catch (e) { console.warn('board', key, e); return ''; }   // E: a board may read a sibling feed (credit-liquidity reads credit-board)
}

/** The live layer (js/terminal/liveLayerView.js): start its refresh and fill the Overview's price-read slot. getAnalyst = () => the desk's dawn read per currency. */
export const mountLive = (getJson, getAnalyst) => LV.mount({ getJson, getAnalyst });
export const liveEmCell = LV.liveEmCell, liveWiderChip = LV.liveWiderChip;
