// js/terminal/overviewSubtabs.js: the Overview tab's sections, 2026-11-17. Four since 2026-12-27: Today / Currencies / Risk & markets, and Calls (id 'desk'), which
// opens under Record > Calls. "News & events" is gone (its blocks were about the calls). Three since 2026-12-30: the Currencies section emptied (owner, site map change 2;
// see OV_MERGED and OV_MOVED below) and the Currencies tab answers its question.
// Pure: no DOM, no fetch. The DOM part is overviewSections.js (an OWNER-ONLY PREVIEW, registry surface widget.ov.sections): it adds a pill row under the
// "At a glance" block and shows only the blocks of the open section. Every Overview block stays its own registered surface (panel.ov.*), so the Access page
// switches work as before and a desk login keeps its hidden blocks hidden (trade, P&L and internal blocks are never shown by a section: a section only
// chooses WHICH of the blocks already allowed for the session are on screen). overviewSubtabs.test.mjs fails if an Overview surface has no section, a section
// names a surface that is not registered, or a surface sits in two sections.

/** The sections, in pill order, with their blocks in on-screen order. `alias` is the URL hash part: #overview/currencies. */
// SITE REVIEW STEP 4 (owner, 2026-12-27: "Yes, build both parts"): Today is the state of the world, and the calls are one section of their own, reached from the Record
// tab and marked experimental. Every block is still in exactly one section; nothing is removed. The calls section keeps the old 'desk' id and alias, so #overview/desk links
// still land on it (a remembered choice does not: a new visit opens on the state of the world, js/terminal/overviewSections.js saved()). The 'news' section ("More on the day") is gone: its three blocks were all about the calls.
// 2026-12-30 (owner: "Is euro strong? Is USD weak? What does that mean for the pairs that sit underneath them?"): Today opens on the currencies-and-pairs block, then the
// morning sheet, the bigger-day signals (moved here from the calls), the releases and what moved. The rest of Today is folded in place (js/terminal/foldedPanels.js).
export const OV_SUBS = [
  // the picture of the day: rates overnight, what moved and why, the regime, the next releases, the wire, the alerts. (The globe and map are PINNED above the pills on every
  // section, see OV_PINNED; the At a glance block and the risk-flag history card belong to Today only: overview-sections.css hides them on the others.)
  { id: 'today', alias: 'today', label: 'Today',
    blocks: ['panel.ov.fxmorning', 'panel.ov.morningboard', 'panel.ov.sizesignals', 'panel.ov.releases', 'panel.ov.movedwhy', 'panel.ov.overnight', 'panel.ov.ratesnight', 'panel.ov.regime', 'panel.ov.wire', 'panel.ov.alerts'] },
  // 2026-12-30 (owner, site map change 2: "Yes to all six"): the Overview's own Currencies section is empty, so it has no pill. Its two one-line pointers are covered by
  // Today's currencies and pairs table (OV_MERGED below) and "Analyst read vs price read" is drawn on the Currencies tab (OV_MOVED). Nothing is deleted: js/terminal/foldedPanels.js.
  { id: 'risk', alias: 'risk', label: 'Risk & markets',
    blocks: ['panel.ov.riskstate', 'panel.ov.em', 'panel.ov.dayshape'] },
  // THE CALLS: the book and everything said about it, in the order the page draws them. 2026-12-30 (site map step 8): the section opens on the one records table
  // (panel.ov.records, js/terminal/recordBoardView.js): were the reads right, and which panels have earned trust.
  { id: 'desk', alias: 'desk', label: 'Calls',
    blocks: ['panel.ov.records', 'panel.ov.book', 'panel.ov.callrecord', 'panel.ov.playbooks', 'panel.ov.exposure', 'panel.ov.booktape', 'panel.ov.week', 'panel.ov.riskwarn', 'panel.ov.bookintel', 'panel.ov.record'] },
];
/** The calls section: reached from the Record tab (js/terminal/tabGroupsCore.js), not from the Overview's own pill row. */
export const CALLS_SUB = 'desk';
export const CALLS_NOTE = 'The calls are the bias system\'s; none has a forward record long enough to call an edge. The state of the world is on Today.';

/** MERGED (2026-12-30): the two one-line strength pointers. Today's currencies and pairs table carries both answers (price strength, and the desk's view as its own column), so
 *  with sections on they are in no section and no section shows them. They are still drawn and keep their Access switches; the address #overview/strength or
 *  #overview/ccystrength opens Today with that one pointer shown (the Access page's list links there). With sections off the long page shows them as before. */
export const OV_MERGED = ['panel.ov.strength', 'panel.ov.ccystrength'];
/** MOVED (2026-12-30): drawn on another tab now. The old addresses (#overview/currencies, #overview/priceread) open that tab. */
export const OV_MOVED = { 'panel.ov.priceread': 'ccy' };
export const OV_GONE_ALIAS = { currencies: 'ccy', priceread: 'ccy' };

/** The block that stays on screen above the pills for EVERY section: the globe and map ("The desk's world"). It keeps its surface id and its Access switch; a small
 *  fold control (remembered per browser) shrinks it to a slim strip. It is in no section, so no section ever hides it. */
export const OV_PINNED = ['panel.ov.hero'];
export const HERO_LS = 'deskOverviewHero:v1';
/** Is the pinned map folded? `stored` is { today?: 'open'|'folded', other?: 'open'|'folded' } (the owner's own choice, one for Today and one for the other four sections).
 *  With no choice: folded everywhere (review 2026-11-27: open, the globe and the chrome filled the whole first screen and At a glance started ~1,170px
 *  down on a laptop, two screens down on a phone). A choice the owner made is kept either way. `phone` no longer changes the default. */
export function heroFolded(sub, stored = {}, phone = false) {
  const group = sub === 'today' ? 'today' : 'other', s = stored?.[group];
  if (s === 'open') return false;
  return true;
}
export const heroGroup = sub => (sub === 'today' ? 'today' : 'other');

/** Overview surfaces that are NOT blocks of a section: the tab itself, the block above the pills, the lean lists that live inside the regime card, and the switch. */
export const OV_NOT_BLOCKS = ['tab.overview', 'panel.ov.glance', 'panel.ov.regime-lists', 'widget.ov.sections'];

export const SURFACE = 'widget.ov.sections';
export const SUB_IDS = OV_SUBS.map(s => s.id);
export const ALL_BLOCKS = OV_SUBS.flatMap(s => s.blocks);
export const TODAY_ONLY_EXTRAS = ['.fl-host', '.rfs-compact'];   // the glance wrapper and the risk-flag history card: Today only (overview-sections.css)
export const BLOCK_SUB = Object.fromEntries(OV_SUBS.flatMap(s => s.blocks.map(b => [b, s.id])));
export const LS_KEY = 'deskOverviewSub:v1';

export const subById = id => OV_SUBS.find(s => s.id === id) ?? null;
export const subOfBlock = b => BLOCK_SUB[b] ?? BLOCK_SUB[`panel.ov.${b}`] ?? null;

/** A section shows when at least one of its blocks is switched on for this session (isOn(surfaceId) -> bool). `present` (optional) narrows it to blocks that are on the page. */
export function visibleSubs(isOn = () => true, present = null) {
  return OV_SUBS.filter(s => s.blocks.some(b => isOn(b) && (!present || present(b)))).map(s => s.id);
}

/** "#overview/risk" -> { sub: 'risk', block: null }; "#overview/week" -> { sub: 'desk', block: 'panel.ov.week' }; "#overview" -> { sub: null, block: null }; else null.
 *  Since 2026-12-30: "#overview/currencies" and "#overview/priceread" -> { sub: null, block: null, tab: 'ccy' } (the section emptied; the reader is sent to the Currencies tab);
 *  "#overview/strength" -> { sub: 'today', block: 'panel.ov.strength', merged: true } (a merged pointer, shown only when asked for by address). */
export function parseHash(h) {
  const m = /^#?overview(?:\/([a-z]+))?$/i.exec(String(h ?? '').trim());
  if (!m) return null;
  const a = (m[1] ?? '').toLowerCase();
  if (!a) return { sub: null, block: null };
  const byAlias = OV_SUBS.find(s => s.alias === a)?.id ?? null;
  if (byAlias) return { sub: byAlias, block: null };
  if (OV_GONE_ALIAS[a]) return { sub: null, block: null, tab: OV_GONE_ALIAS[a] };
  const id = `panel.ov.${a}`;
  if (OV_MERGED.includes(id)) return { sub: 'today', block: id, merged: true };
  return ALL_BLOCKS.includes(id) ? { sub: BLOCK_SUB[id], block: id } : { sub: null, block: null };
}
export const hashFor = sub => `#overview/${subById(sub)?.alias ?? 'today'}`;

/** Which section opens: the URL hash, else the remembered one, else the first visible. Always one of the visible sections (null when none). */
export function pickSub({ hash = '', saved = '', visible = SUB_IDS } = {}) {
  const h = parseHash(hash)?.sub, ok = id => id && visible.includes(id);
  return ok(h) ? h : ok(saved) ? saved : (visible[0] ?? null);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** The pill row. One visible section means no row (nothing to choose between). */
export function pillsHtml(active, visible = SUB_IDS) {
  const subs = OV_SUBS.filter(s => visible.includes(s.id));
  if (subs.length < 2) return '';
  return `<div class="ovs-pills" role="tablist" aria-label="Overview sections" data-surface="widget.ov.sections">${subs.map(s => `<button type="button" role="tab" id="ovsubtab-${s.id}" data-ovsub="${s.id}" aria-selected="${s.id === active}" aria-pressed="${s.id === active}" tabindex="${s.id === active ? 0 : -1}">${esc(s.label)}</button>`).join('')}</div>`;
}

/** Arrow-key movement along the pills (roving tabindex): returns the id to move to. */
export function stepSub(current, dir, visible = SUB_IDS) {
  if (!visible.length) return null;
  const i = visible.indexOf(current);
  return visible[(i < 0 ? 0 : i + (dir < 0 ? -1 : 1) + visible.length) % visible.length];
}

/** Home / End jump to the first / last visible pill. */
export const edgeSub = (end, visible = SUB_IDS) => (visible.length ? visible[end ? visible.length - 1 : 0] : null);
