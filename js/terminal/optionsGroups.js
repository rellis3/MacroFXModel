// js/terminal/optionsGroups.js: the Options tab in two sub-sections (2026-11-29 declutter). The tab opens on FX and commodity options (FX skew / risk reversals, the option
// lines, the terrain and path for the chosen market, calls against puts and dealer hedging for the non-index markets); the equity-index content (GEX terrain and dealer
// gamma for the indices, the IV smile from the Cboe index chains, the VIX fear gauge, index dealer hedging) is the "Equity index options" sub-section. Nothing is
// removed: every panel keeps its surface id (panel.opt.*) and is one click away. Pure: no DOM, no storage.

export const GROUPS = [
  { id: 'fx', label: 'FX & commodity options' },
  { id: 'index', label: 'Equity index options' },
];
export const GROUP_IDS = GROUPS.map(g => g.id);
export const DEFAULT_GROUP = 'fx';
export const LS_KEY = 'deskOptGroup:v1';
/** The equity-index markets of the tab (js/terminal/optionsView.js ids). */
export const INDEX_IDS = ['NQ', 'SPX500', 'US30', 'US2000'];
export const isIndex = id => INDEX_IDS.includes(String(id ?? '').toUpperCase());
export const groupOf = id => (isIndex(id) ? 'index' : 'fx');

/** WHICH MARKET CLASS EACH PANEL BELONGS TO — membership, NOT order. On-screen order is owned by one file only,
 *  js/terminal/optionsSections.js SECTIONS, so the two cannot drift apart; this one answers "may this panel be drawn for
 *  the open market class?" and nothing else. INDEX_ONLY panels need an equity-index book by their data: the smile and the
 *  day drift come from the Cboe index chains, the VIX is an index gauge, and the order flow is Nasdaq. Everything else is
 *  in both, with the all-market tables' rows cut to the class (rowsFor, skewFor). */
const INDEX_ONLY = ['panel.opt.smile', 'panel.opt.vix'];
const BOTH = [
  'panel.opt.gammalive', 'panel.opt.read',
  'panel.opt.tape',   // always the two recorded index markets, whichever class is open: its section says so
  'panel.opt.lines', 'panel.opt.zones', 'panel.opt.ripple', 'panel.opt.srzones',
  'panel.opt.orders',
  'panel.opt.dealers', 'panel.opt.hedgeflow', 'panel.opt.gammaprice', 'panel.opt.greeks', 'panel.opt.putcall',
  'panel.opt.terrain', 'panel.opt.skew', 'panel.opt.heat',
  'panel.opt.path', 'panel.opt.ahead', 'panel.opt.expiry',
  'panel.opt.intraday',
  'panel.opt.export',
];
export const PANELS = { fx: [...BOTH], index: [...BOTH, ...INDEX_ONLY] };
export const ALL_PANELS = [...new Set(Object.values(PANELS).flat())];
export const shows = (group, surface) => (PANELS[group] ?? PANELS[DEFAULT_GROUP]).includes(surface);

/** A valid group from anything (the remembered one, a hash), else the default. */
export const pickGroup = saved => (GROUP_IDS.includes(saved) ? saved : DEFAULT_GROUP);
/** The markets the selector lists in a sub-section; when a group has none, every market (so the selector is never empty). */
export function marketsFor(group, markets = []) {
  const m = markets.filter(id => groupOf(id) === group);
  return m.length ? m : markets.slice();
}
/** The market a sub-section opens on: the remembered one when it belongs there, else gold for FX (the tab's old default), else the first. */
export function pickMarket(group, markets = [], saved = null) {
  const list = marketsFor(group, markets);
  if (saved && list.includes(saved)) return saved;
  if (group === 'fx' && list.includes('GOLD')) return 'GOLD';
  if (group === 'index' && list.includes('SPX500')) return 'SPX500';
  return list[0] ?? null;
}
/** Rows of an all-market table (calls against puts, dealer hedging) kept for a sub-section; idOf maps a row key to a market id. */
export const rowsFor = (group, rows = [], idOf = x => x) => rows.filter(r => groupOf(idOf(r)) === group);

/** The /api/options-skew payload with only the open sub-section's rows (the same split as rowsFor); idOf maps a skew row to a market id
 *  (terminalTabs passes OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair): NQ -> NQ, ES -> SPX500, EUR -> EURUSD, GOLD -> GOLD). A payload without rows passes through. */
export const skewFor = (group, sk, idOf = r => r?.id) => (sk && Array.isArray(sk.rows) ? { ...sk, rows: rowsFor(group, sk.rows, idOf) } : sk);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** The pill row (the same look as the Macro section pills). */
export function pillsHtml(active) {
  return `<div class="filters msub-pills opt-groups" role="tablist" aria-label="Options sections">${GROUPS.map(g => `<button type="button" role="tab" data-optgrp="${g.id}" aria-selected="${g.id === active}" aria-pressed="${g.id === active}" tabindex="${g.id === active ? 0 : -1}">${esc(g.label)}</button>`).join('')}</div>`;
}
