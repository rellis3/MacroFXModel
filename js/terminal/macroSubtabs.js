// js/terminal/macroSubtabs.js: the Macro tab's five sections (Rates & central banks / Curve & yields / Economy / Credit & liquidity / Markets & FX).
// The sixth, "Bias engine" (the V1 driver grid and the V2 shadow panel), was removed 2026-12-22 (owner: one bias on the site); an old #macro/engine link or a remembered
// 'engine' section falls back to the first section (pickSub).
// Pure: no DOM, no fetch. desk-terminal.html draws ONLY the open section (the others are built on first open), and fetches the feeds only
// one section reads (SUB_FEEDS) when that section is first opened. Every Macro block is a registered surface (panel.macro.*, js/terminal/tabRegistry.js)
// and sits in exactly one section here; macroSubtabs.test.mjs fails if a block has no section, a section names a block that is not registered,
// or a block is in two sections.

/** The sections, in pill order, with their blocks in on-screen order. `alias` is the URL hash part: #macro/rates, #macro/rates/fedyields. */
export const MACRO_SUBS = [
  // "Rates & central banks" (2026-11-29 declutter: the nine central-bank boards were split over Policy and Rates & curve). The id and the hash stay 'policy',
  // so old #macro/policy links and the remembered section still land here. The summary row per bank leads; every board below it is FOLDED (foldHtml), closed
  // by default and remembered per viewer (FOLD_LS).
  { id: 'policy', alias: 'policy', label: 'Rates & central banks',
    // 2026-12-29 (page order): pricing (the meeting board, then the same figures drawn other ways), pairs, tone, reference
    // 2026-12-30 (site map 2.12, owner: "Yes to all six"): the summary (it now carries what repriced, the rate cycle's line and the 10-year after inflation), the pair
    // path gaps open, pricing as one table (the futures bars inside the meeting board's fold), what the banks say (statements, then one calendar fold), reference.
    // MERGED_INTO_LEAD is drawn inside the summary card, not as a block of its own; CALENDAR_FOLD shares one fold.
    blocks: ['panel.macro.cbsummary', 'panel.macro.pathdiff', 'panel.macro.cbpricing', 'panel.macro.cbfutures', 'panel.macro.fedyields', 'panel.macro.boepath', 'panel.macro.cbboard', 'panel.macro.speakers', 'panel.macro.speechdrift', 'panel.macro.fomcstrip', 'panel.macro.ratediff', 'panel.macro.cbcards', 'panel.macro.taylor', 'panel.macro.ratecycle'] },
  { id: 'rates', alias: 'rates', label: 'Curve & yields',
    // 2026-12-29: the US curve board (ratesboard) moved here from Rates & central banks; its two Fed-path cards are still drawn there, inside the Fed path fold
    // 2026-12-30 (site map 2.13): Global yields second (the one home of the 2-year gaps), Rates overnight third
    blocks: ['panel.macro.ratesboard', 'panel.macro.globalyields', 'panel.macro.ratesnight', 'panel.macro.realyields', 'panel.macro.inflation', 'panel.macro.termprem', 'panel.macro.curve', 'panel.macro.legchart', 'panel.macro.jgb', 'panel.macro.fiscalauct'] },
  { id: 'economy', alias: 'economy', label: 'Economy',
    // 2026-12-30 (site map 2.14): the eight economies lead (the lead sentence, the table and World economies, which arrived from Insight, are drawn above the grid and are
    // not blocks of their own), then the surprise grid, the US card (headline word + nowcasts), the releases fold, and the reference folds
    // 2027-01-02 (panel review, item 4): a short line for each economy, above everything else
    blocks: ['panel.macro.economyline', 'panel.macro.engines', 'panel.macro.nowcasts', 'panel.macro.releases', 'panel.macro.scorecard', 'panel.macro.cli'] },
  { id: 'credit', alias: 'credit', label: 'Credit & liquidity',
    // 2026-12-30 (site map 2.15): the headline word leads, then credit spreads beside the Baa line (a part of creditliq), the plumbing read with its figures in one fold
    // (the table and Fed liquidity), financial conditions, then reference folds and one BIS fold (Bank credit by quarter arrived from Insight)
    blocks: ['panel.macro.creditspreads', 'panel.macro.plumbing', 'panel.macro.fedliq', 'panel.macro.fci', 'panel.macro.xccy', 'panel.macro.creditliq', 'panel.macro.creditcycle', 'panel.macro.bankcredit'] },
  { id: 'markets', alias: 'markets', label: 'Markets & FX',
    // 2027-01-02 (panel review): one picture on top (js/terminal/marketPicture.js), the one list of bigger-day conditions (a part of regime), the size-of-day table and its record;
    // the rest is folded: what is behind the picture, the currency cards (the commodity ones are one card now) and the slow references
    blocks: ['panel.macro.regime', 'panel.macro.rangecoverage', 'panel.macro.states', 'panel.macro.vol', 'panel.macro.signalnoise', 'panel.macro.livelayer', 'panel.macro.connected', 'panel.macro.fxfv', 'panel.macro.tot', 'panel.macro.commodfx', 'panel.macro.coupling', 'panel.macro.copper', 'panel.macro.analogues', 'panel.macro.uncertainty', 'panel.macro.gpr'] },
];

/** Rates & central banks, 2026-12-30: the rate cycle's one line is the first line of the summary card (its switch still hides it); the speakers, the speech drift and
 *  FOMC day share one "Central-bank calendar" fold (each keeps its own surface and switch inside it). */
export const MERGED_INTO_LEAD = ['panel.macro.ratecycle'];
export const CALENDAR_FOLD = { id: 'cbcalendar', blocks: ['panel.macro.speakers', 'panel.macro.speechdrift', 'panel.macro.fomcstrip'] };
/** panel.macro.carryside is a column inside the carry block, not a block of its own. */
export const MACRO_CHILD_SURFACES = ['panel.macro.carryside'];
/** Boards that left Macro but keep their surface id and Access switch: where each one opens now (js/terminal/macroLeadView.js go). 2026-12-30; carry, fair value and the trend basket 2027-01-02. */
export const MOVED_OUT = { 'panel.macro.walls': 'opt:levels', 'panel.macro.skewhist': 'rec:skewhist', 'panel.macro.trendbasket': 'rec:trendbasket', 'panel.macro.carry': 'ccy', 'panel.macro.fairvalue': 'ccy' };

export const SUB_IDS = MACRO_SUBS.map(s => s.id);
export const ALL_BLOCKS = MACRO_SUBS.flatMap(s => s.blocks);
export const BLOCK_SUB = Object.fromEntries(MACRO_SUBS.flatMap(s => s.blocks.map(b => [b, s.id])));
const shortOf = b => b.replace(/^panel\.macro\./, '');

/** The feeds ONLY the Macro tab reads, per section: fetched the first time the section opens, not on page load. Everything the Overview map layers
 *  or another tab reads (world-rates, fed-path, global-yields, bank-credit, fair-value, cb-board, macro-engines-board) stays on the page-load list. */
export const SUB_FEEDS = {
  policy: ['speech-drift', 'policy-extra', 'rates-board', 'cb-path/boe', 'cb-pricing', 'taylor-board'],
  rates: ['curve-board', 'term-premium', 'rates-extra', 'real-yields'],
  economy: ['core/economy-line', 'nowcast', 'leading-indicators', 'releases-board', 'state?part=countries', 'labor-market', 'core/econ-levels'],   // the last two: the plain country table (site review step 5)
  credit: ['credit-board', 'credit-cycle', 'liquidity-board', 'xccy-basis', 'funding-read?spark=0', 'credit-liquidity', 'fci-board'],
  markets: ['regime-board', 'vol-board', 'live-layer', 'fx-fair-value', 'commodity-fx', 'copper-gold', 'markets-extra', 'tot-board', 'core/line-record'],
};

/** Feeds a section also reads that another section owns (each feed is listed once in SUB_FEEDS): the Fed path board reads the term premium. */
export const SUB_FEEDS_ALSO = { policy: ['term-premium', 'real-yields'], rates: ['rates-board'], credit: ['regime-board'], economy: ['regime-board', 'regime'], markets: ['credit-board', 'nowcast', 'funding-read?spark=0'] };   // the headline-word strip reads the regime stack's credit frame and quadrant
export const feedsFor = sub => [...(SUB_FEEDS[sub] ?? []), ...(SUB_FEEDS_ALSO[sub] ?? [])];

export const subById = id => MACRO_SUBS.find(s => s.id === id) ?? null;
export const subOfBlock = b => BLOCK_SUB[b] ?? BLOCK_SUB[`panel.macro.${b}`] ?? null;

/** A section shows when at least one of its blocks is switched on for this session (isOn(surfaceId) -> bool). */
export function visibleSubs(isOn = () => true) { return MACRO_SUBS.filter(s => s.blocks.some(b => isOn(b))).map(s => s.id); }

/** "#macro/rates/curve" -> { sub: 'rates', block: 'panel.macro.curve' } (a block always lands in ITS section, whatever section the address names); "#macro/credit" -> { sub: 'credit', block: null }; anything else -> null. */
export function parseHash(h) {
  const m = /^#?macro(?:\/([a-z]+))?(?:\/([a-z0-9]+))?$/i.exec(String(h ?? '').trim());
  if (!m) return null;
  const a = (m[1] ?? '').toLowerCase(), b = (m[2] ?? '').toLowerCase();
  let sub = MACRO_SUBS.find(s => s.alias === a)?.id ?? null, block = null;
  if (b) { const id = `panel.macro.${b}`; if (ALL_BLOCKS.includes(id)) { block = id; sub = BLOCK_SUB[id]; } }
  else if (a && !sub) { const id = `panel.macro.${a}`; if (ALL_BLOCKS.includes(id)) { block = id; sub = BLOCK_SUB[id]; } }   // "#macro/fedyields"
  return { sub, block };
}
export const hashFor = (sub, block = null) => `#macro/${subById(sub)?.alias ?? 'policy'}${block ? `/${shortOf(block)}` : ''}`;

/** Which section opens: the URL hash, else the remembered one, else the first visible. Always one of the visible sections (null when none). */
export function pickSub({ hash = '', saved = '', visible = SUB_IDS } = {}) {
  const h = parseHash(hash)?.sub, ok = id => id && visible.includes(id);
  return ok(h) ? h : ok(saved) ? saved : (visible[0] ?? null);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** The pill row. Same look as the other pills (.filters); phone: scrolls sideways (.msub-pills in desk-terminal.html). */
export function pillsHtml(active, visible = SUB_IDS) {
  const subs = MACRO_SUBS.filter(s => visible.includes(s.id));
  return `<div class="filters msub-pills" role="tablist" aria-label="Macro sections">${subs.map(s => `<button role="tab" id="msubtab-${s.id}" aria-selected="${s.id === active}" aria-pressed="${s.id === active}" aria-controls="msub" tabindex="${s.id === active ? 0 : -1}" data-msub="${s.id}">${esc(s.label)}</button>`).join('')}</div>`;
}

/** Arrow-key movement along the pills (roving tabindex): returns the id to move to. */
export function stepSub(current, dir, visible = SUB_IDS) {
  if (!visible.length) return null;
  const i = visible.indexOf(current);
  return visible[(i < 0 ? 0 : i + (dir < 0 ? -1 : 1) + visible.length) % visible.length];
}

/** Feeds a section still needs: its SUB_FEEDS names whose store key (the part before "?") is not in `have` (an object keyed by feed name). */
export const missingFeeds = (sub, have = {}) => feedsFor(sub).filter(f => have[f.replace(/\?.*$/, '')] === undefined);

// ── folds (2026-11-29 declutter): a detailed board folded under its one-line title, closed by default, the open ones remembered per viewer ──
/** localStorage key: a JSON array of the open fold ids. */
export const FOLD_LS = 'deskMacroFolds:v1';
/** The open fold ids from storage text; anything unreadable is "none open". */
export function parseFolds(text) {
  try { const a = JSON.parse(text ?? '[]'); return new Set(Array.isArray(a) ? a.filter(x => typeof x === 'string' && /^[a-z0-9.-]{1,60}$/.test(x)) : []); } catch { return new Set(); }
}
/** The open set after one fold opened or closed, as the sorted array to store. */
export function nextFolds(open, id, isOpen) {
  const s = new Set(open ?? []);
  if (isOpen) s.add(id); else s.delete(id);
  return [...s].sort();
}
/** The open folds from this browser ('' in a private window or under Node: every fold in its default state). */
export function readFolds() { try { return parseFolds(globalThis.localStorage?.getItem(FOLD_LS)); } catch { return new Set(); } }
/** A fold inside a board's own HTML (2026-12-29), remembered like the page's folds: the view modules call it with their reference cards. */
export const cardFold = (id, title, html, preview = '', o = {}) => foldHtml(id, title, html, readFolds(), preview, o);
/** The id a fold is stored under. A fold that is OPEN by default stores the exception, that the reader shut it: "<id>.shut". */
export const foldKey = (id, openByDefault = false) => (openByDefault ? `${id}.shut` : id);
/** One folded board: '' when the board drew nothing (so the section never shows an empty fold). `open` is the set of open ids. */
// `preview` (2026-12-29): one live line of what is inside, on the fold's own bar, so the folded page reads as a summary. Plain text; it never replaces the title.
export function foldHtml(id, title, html, open = new Set(), preview = '', { openByDefault = false } = {}) {
  if (!String(html ?? '').trim()) return '';
  const pv = String(preview ?? '').trim(), isOpen = openByDefault ? !open.has(foldKey(id, true)) : open.has(id);
  return `<details class="card mx-fold" data-fold="${esc(id)}"${openByDefault ? ' data-default="open"' : ''}${isOpen ? ' open' : ''}><summary class="mx-fold-s"><span class="lbl">${esc(title)}</span>${pv ? `<span class="mx-fold-p">${esc(pv)}</span>` : ''}</summary><div class="mx-fold-b">${html}</div></details>`;
}
