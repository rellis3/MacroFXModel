// js/terminal/insightView.js: the Insight tab (PREVIEW surface tab.insight): a row of boards that read what the terminal already holds in a new way.
// Each board is its own registered surface (panel.insight.*) so the owner can switch one off for the desk login, and its code is imported only when
// its pill is first opened. The tab itself is loaded by terminalFeel.js only when the registry says this session may see it.
//
// To add a board: write js/terminal/<name>View.js exporting mount<Name>(host, ctx) -> { destroy }, add a row to PANELS below (the literal
// data-surface="panel.insight.<key>" in `pill` is what the registry guard reads), register the surface in tabRegistry.js and give it a command
// in commandCore.js (INSIGHT_WORDS). ctx: { getBundle(), fetchJson(url), go(target), win, doc }.
import { getBundle, getExtras } from './insightData.js';

// In the order a morning reads them (2026-12-29).
export const PANELS = [
  { key: 'unusual', surface: 'panel.insight.unusual', pill: '<button type="button" class="in-tab" data-p="unusual" data-surface="panel.insight.unusual">Unusual now</button>', load: () => import('./unusualView.js').then(m => m.mountUnusual) },
  { key: 'matrix', surface: 'panel.insight.matrix', pill: '<button type="button" class="in-tab" data-p="matrix" data-surface="panel.insight.matrix">Cross-asset</button>', load: () => import('./matrixView.js').then(m => m.mountCross) },
  { key: 'flags', surface: 'panel.insight.flags', pill: '<button type="button" class="in-tab" data-p="flags" data-surface="panel.insight.flags">Risk flags</button>', load: () => import('./flagsView.js').then(m => m.mountFlags) },
  { key: 'reach', surface: 'panel.insight.reach', pill: '<button type="button" class="in-tab" data-p="reach" data-surface="panel.insight.reach">Level engine</button>', load: () => Promise.resolve(mountReachPointer) },   // 2026-12-30 (site map change 3): the Level engine moved to the Pair page; this pill says so and opens it there. The surface id is kept
  { key: 'spreads', surface: 'panel.insight.spreads', pill: '<button type="button" class="in-tab" data-p="spreads" data-surface="panel.insight.spreads">Spreads &amp; ratios</button>', load: () => import('./spreadsView.js').then(m => m.mountSpreads) },
  { key: 'gold', surface: 'panel.insight.gold', pill: '<button type="button" class="in-tab" data-p="gold" data-surface="panel.insight.gold">Gold</button>', load: () => Promise.resolve(mountGoldPointer) },   // 2 Jan 2027: the Gold board moved to gold's own Pair page; the pill opens it there. The surface id is kept
  { key: 'roc', surface: 'panel.insight.roc', pill: '<button type="button" class="in-tab" data-p="roc" data-surface="panel.insight.roc">Momentum</button>', load: () => import('./rocView.js').then(m => m.mountRoc) },
  { key: 'rotation', surface: 'panel.insight.rotation', pill: '<button type="button" class="in-tab" data-p="rotation" data-surface="panel.insight.rotation">Sector rotation</button>', load: () => import('./matrixView.js').then(m => m.mountRotation) },
  { key: 'fxmatrix', surface: 'panel.insight.fxmatrix', pill: '<button type="button" class="in-tab" data-p="fxmatrix" data-surface="panel.insight.fxmatrix">Currency matrix</button>', load: () => import('./fxMatrixView.js').then(m => m.mountFxPointer) },   // a pointer since 2026-11-29: the board is on the Currencies tab (panel.ccy.strength)
  { key: 'economies', surface: 'panel.insight.economies', pill: '<button type="button" class="in-tab" data-p="economies" data-surface="panel.insight.economies">Economies</button>', load: () => Promise.resolve(mountEconomiesPointer) },   // 2026-12-30 (site map change 3): World economies moved to Macro, Economy; this pill says so and opens it there. The surface id is kept
  { key: 'bis', surface: 'panel.insight.bis', pill: '<button type="button" class="in-tab" data-p="bis" data-surface="panel.insight.bis">Bank credit</button>', load: () => Promise.resolve(mountBisPointer) },   // 2026-12-30 (site map change 3): Bank credit moved to Macro, Credit & liquidity; the pill is a pointer. The surface id is kept
  { key: 'evidence', surface: 'panel.insight.evidence', pill: '<button type="button" class="in-tab" data-p="evidence" data-surface="panel.insight.evidence">Evidence week</button>', load: () => Promise.resolve(mountEvidencePointer) },   // 2026-12-13: what the Evidence Book banked this week. 2026-12-30 (site map change 3): the board moved to Record, Calls; this pill says so and opens it there. The surface id is kept
];
/** THE PAGE (panel review, 2 Jan 2027: twelve pills, five of them only saying that a board had moved). One board stays open, the rest are folds on the same page, and the moved ones are one line of links.
 *  Every board keeps its key, its surface and its command; a pill opens its board and goes to it. */
export const OPEN_BOARDS = ['unusual'];
export const MOVED_TO = { reach: 'Pair', gold: 'gold\u2019s Pair page', fxmatrix: 'Currencies', economies: 'Macro, Economy', bis: 'Macro, Credit', evidence: 'Record, Calls' };
export const FOLD_SAY = { matrix: 'Cross-asset: 23 markets over 1, 5 and 20 sessions, and how they move together', flags: 'Risk flags: each stress light beside what our tests found for it', spreads: 'Spreads and ratios: one market against another, and its own past', roc: 'Momentum: who has gained and lost speed over 50 sessions', rotation: 'Sector rotation: which US sectors lead and lag the S&P 500' };
/** The Level engine's old place on Insight: one line that says where it went, and the button that opens it on the market the terminal is on. */
export function mountReachPointer(host, ctx) {
  const win = ctx.win ?? window;
  host.innerHTML = '<p class="in-cap">The Level engine moved to the <b>Pair page</b> on 30 Dec 2026: it opens there on the market you have picked, beside that market\'s levels and chart. It works as before: the chance of any price today or this week, and which of two prices comes first. How far, never which way.</p><p><button type="button" class="btn" data-reach-go>Open the Level engine on the Pair page</button></p>';
  const onClick = e => { if (!e.target.closest?.('[data-reach-go]')) return; win.deskLevelWant = { ...(win.deskLevelWant ?? {}) }; win.openPairPage?.(win.deskPairMarket?.() ?? win.deskSelection?.get?.()?.inst ?? 'EURUSD'); };
  host.addEventListener('click', onClick);
  return { destroy() { host.removeEventListener('click', onClick); } };
}
/** World economies and Bank credit left Insight for Macro on 30 Dec 2026 (site map change 3): each old place is one line that says where the board went, and the button that opens it. */
const movedPointer = (text, label, open) => (host, ctx) => {
  const win = ctx.win ?? window;
  host.innerHTML = `<p class="in-cap">${text}</p><p><button type="button" class="btn" data-moved-go>${label}</button></p>`;
  const onClick = e => { if (e.target.closest?.('[data-moved-go]')) open(win); };
  host.addEventListener('click', onClick);
  return { destroy() { host.removeEventListener('click', onClick); } };
};
export const mountEconomiesPointer = movedPointer('World economies moved to <b>Macro, Economy</b> on 30 Dec 2026: the same eight tiles (growth, prices, jobs and spending, each against its own anchor) now sit under the eight-economies table that opens that page, so the economies are read in one place.', 'Open World economies on Macro, Economy', win => win.openMacroBoard?.('panel.macro.engines'));
export const mountBisPointer = movedPointer('Bank credit by quarter moved to <b>Macro, Credit &amp; liquidity</b> on 30 Dec 2026: it is in the fold "Bank credit (BIS, quarterly)" at the foot of that page, beside the credit cycle and global bank credit. It works as before, with its download.', 'Open Bank credit on Macro, Credit & liquidity', win => win.openMacroBoard?.('panel.macro.bankcredit'));
export const mountGoldPointer = movedPointer('The Gold board moved to <b>gold\'s own Pair page</b> on 2 Jan 2027: whether gold is doing better than the dollar and real yields say it should, and the gold held in the funds, sit beside gold\'s levels and chart.', 'Open it on gold\'s Pair page', win => { win.deskGoldWant = true; win.openPairPage?.('GOLD'); });
/** Evidence week's old place on Insight: one line that says where it went, and the button that opens it on Record. */
export function mountEvidencePointer(host, ctx) {
  const win = ctx.win ?? window;
  host.innerHTML = '<p class="in-cap">Evidence week moved to <b>Record</b> on 30 Dec 2026: it is the first fold under "Studies and reference" at the foot of Record, Calls, below the one table of every record the site keeps of its own reads. It works as before: what the Evidence Book banked in the last 7 and 30 days, validated first.</p><p><button type="button" class="btn" data-evidence-go>Open Evidence week on Record</button></p>';
  const onClick = e => { if (!e.target.closest?.('[data-evidence-go]')) return; win.deskRecordBoard?.open?.('evidence'); };
  host.addEventListener('click', onClick);
  return { destroy() { host.removeEventListener('click', onClick); } };
}
/** '#insight/unusual' -> 'unusual' (any other hash -> null). */
export const panelFromHash = h => { const m = /^#insight\/([a-z0-9-]+)$/.exec(String(h ?? '')); return m && PANELS.some(p => p.key === m[1]) ? m[1] : null; };

export function mountInsight({ doc = document, win = window, fetchJson = null } = {}) {
  const sec = doc.getElementById('insight');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const getJson = fetchJson ?? (async url => { const r = await win.fetch(url, { credentials: 'same-origin' }); try { return await r.json(); } catch { return { ok: false, error: `The server answered ${r.status}.` }; } });
  const on = id => win.deskSurfaceOn?.(id) ?? true;

  sec.innerHTML = `<div class="in-tools"><div class="in-tabs" role="tablist" aria-label="Insight boards">${PANELS.filter(p => !MOVED_TO[p.key]).map(p => p.pill).join('')}</div></div>
<p class="in-intro muted">What is far from its own normal. Context, never a call. <span class="in-moved">Moved: ${PANELS.filter(p => MOVED_TO[p.key]).map(p => `<span data-surface="${p.surface}">${p.pill.replace('class="in-tab"', 'class="in-tab in-link"')} on ${MOVED_TO[p.key]}</span>`).join(' \u00b7 ')}</span></p>
${OPEN_BOARDS.map(k => PANELS.find(p => p.key === k)).map(p => `<div class="in-panel in-open" id="in-p-${p.key}" data-p="${p.key}" data-surface="${p.surface}"></div>`).join('')}
${PANELS.filter(p => FOLD_SAY[p.key]).map(p => `<details class="tdy-n in-fold" data-infold="${p.key}" data-surface="${p.surface}"><summary>${FOLD_SAY[p.key].replace('&', '&amp;')}</summary><div class="in-panel" id="in-p-${p.key}" data-p="${p.key}" data-surface="${p.surface}"></div></details>`).join('')}
${PANELS.filter(p => MOVED_TO[p.key]).map(p => `<div class="in-panel" id="in-p-${p.key}" data-p="${p.key}" data-surface="${p.surface}" hidden></div>`).join('')}`;
  const tabs = [...sec.querySelectorAll('.in-tab')];
  const mounted = {};
  const ctx = {
    win, doc, fetchJson: getJson, getBundle: () => getBundle({ fetchJson: getJson }), getExtras: () => getExtras({ fetchJson: getJson }),
    go(target) {
      if (!target) return false;
      if (String(target).startsWith('panel.macro.')) return typeof win.openMacroBoard === 'function' ? win.openMacroBoard(target) !== false : false;
      if (String(target).startsWith('panel.insight.')) return show(target.slice('panel.insight.'.length));
      return typeof win.openPairPage === 'function' ? (win.openPairPage(target), true) : false;
    },
  };
  let current = null;
  /** Open a board and go to it. A moved one goes straight to where it lives now; go = false only draws it. */
  async function show(key, go = true) {
    const p = PANELS.find(x => x.key === key && on(x.surface)); if (!p) return false;
    current = key;
    if (go) { for (const t of tabs) t.setAttribute('aria-selected', t.dataset.p === key ? 'true' : 'false'); const f = sec.querySelector(`[data-infold="${key}"]`); if (f) f.open = true; }
    if (!mounted[key]) {
      const host = sec.querySelector(`#in-p-${key}`);
      mounted[key] = {};   // claim it now so a second click while the module loads does not mount twice
      try { const fn = await p.load(); mounted[key] = fn(host, ctx) ?? {}; } catch (e) { host.innerHTML = `<div class="in-empty">This board could not load (${String(e?.message ?? e).replace(/</g, '&lt;')}).</div>`; }
    }
    if (go && key === 'fxmatrix') win.openCcyStrength?.(); else if (go && MOVED_TO[key]) sec.querySelector(`#in-p-${key} button, #in-p-${key} [data-open-strength]`)?.click();
    else if (go) sec.querySelector(`#in-p-${key}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    return true;
  }
  sec.addEventListener('toggle', e => { const k = e.target?.dataset?.infold; if (k && e.target.open && !mounted[k]) show(k, false); }, true);
  sec.addEventListener('click', e => { const t = e.target.closest?.('.in-tab'); if (t) show(t.dataset.p); });
  const tabBtn = doc.querySelector('#tabs [data-t="insight"]');
  const enter = async () => { if (current) return; const k = panelFromHash(win.location?.hash); for (const b of OPEN_BOARDS) await show(b, false); if (k && PANELS.some(p => p.key === k && on(p.surface))) show(k); };
  tabBtn?.addEventListener('click', () => win.setTimeout(enter, 0));
  if (tabBtn?.getAttribute('aria-selected') === 'true') enter();
  win.deskInsight = { show: k => show(k), panels: () => PANELS.map(p => p.key) };
  return { show, destroy() { for (const m of Object.values(mounted)) m?.destroy?.(); sec.innerHTML = ''; delete sec.dataset.mounted; } };
}
