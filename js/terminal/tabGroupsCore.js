// js/terminal/tabGroupsCore.js: the PURE half of the tidy navigation (js/terminal/tabGroups.js). Which original tabs sit under which nav button. No DOM.
// Every id is an existing tab (data-t). The order of a group's tabs is the order of its pills; the first is where a click on the group lands the first time.
// SITE REVIEW STEP 4 (owner, 2026-12-27: "Yes, build both parts"): eight tabs. Chain and Trader's read fold into Today, Correlations and Insight into Markets, the two
// rates sections of the Macro tab are a tab of their own, the calls sit under Record, and Workspace / Media / Info map are a quiet "More" at the end of the bar.
// A PAGE is a tab id ('assets') or one VIEW of a tab ('macro@policy' = the Macro tab on its Rates & central banks section; 'overview@desk' = the Overview on its
// calls section). A tab with views shows whichever of them is open; the nav follows it.
// SITE MAP, approved change 1 (owner, 2026-12-30: "Yes to all six"): the same eight tabs in the order of the morning walk: Today, Currencies, Markets, Rates, Macro,
// Calendar & News, Options, Record, More. Rates sits before Macro because "why did this currency move" is answered first by the rate gaps and what central banks are priced to do.
export const GROUPS = [
  { id: 'today', label: 'Today', tabs: ['overview', 'changed', 'today', 'read'] },
  { id: 'ccy', label: 'Currencies', tabs: ['ccy'] },
  // 2026-12-30, site map step 2 (owner: "Yes to all six"): Pair is the first pill of Markets (the walk lands on ONE market), then its bigger chart; the boards of many markets follow
  { id: 'markets', label: 'Markets', tabs: ['pair', 'kchart', 'monitor', 'assets', 'world', 'deep', 'river', 'corr', 'insight'] },
  { id: 'rates', label: 'Rates', tabs: ['macro@policy', 'macro@rates'] },
  { id: 'macro', label: 'Macro', tabs: ['macro@economy', 'macro@credit', 'macro@markets'] },
  { id: 'events', label: 'Calendar & News', tabs: ['cal', 'news', 'live'] },
  { id: 'opts', label: 'Options', tabs: ['options', 'pos', 'oireplay'] },
  { id: 'record', label: 'Record', tabs: ['overview@desk', 'charts', 'ana', 'replay'] },
  { id: 'tools', label: 'More', quiet: true, tabs: ['workspace', 'media', 'infomap', 'datastatus'] },
];
/** What a view is called on its pill (a plain tab keeps the tab button's own words). */
export const VIEW_LABEL = { 'macro@policy': 'Rates & central banks', 'macro@rates': 'Curve & yields', 'macro@economy': 'Economy', 'macro@credit': 'Credit & liquidity', 'macro@markets': 'Markets & FX', 'overview@desk': 'Calls' };
export const tabOf = p => String(p ?? '').split('@')[0];
export const viewOf = p => String(p ?? '').split('@')[1] ?? null;
const ALL = GROUPS.flatMap(g => g.tabs);
/** The page a tab is on, given its open view: the exact view when one is listed, else the plain tab, else the tab's first view. null for a tab in no group. */
export function pageOf(tab, view = null) {
  if (!tab) return null;
  if (view && ALL.includes(`${tab}@${view}`)) return `${tab}@${view}`;
  return ALL.includes(tab) ? tab : (ALL.find(p => tabOf(p) === tab) ?? null);
}

/** The group id a page (or a plain tab) belongs to, or null. */
export const groupOf = t => { const p = ALL.includes(t) ? t : pageOf(tabOf(t), viewOf(t)); return GROUPS.find(g => g.tabs.includes(p))?.id ?? null; };

/** The pages of a group that this login may see (`off` = a Set of tab ids, or page ids, switched off). */
export const pillsFor = (gid, off = new Set()) => (GROUPS.find(g => g.id === gid)?.tabs ?? []).filter(p => !off.has(p) && !off.has(tabOf(p)));

/** The groups with at least one visible page. A single-page group is a plain button; the label is the group's. */
export const visibleGroups = (off = new Set()) => GROUPS.filter(g => pillsFor(g.id, off).length > 0);
