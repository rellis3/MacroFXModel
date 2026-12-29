/**
 * The Options tab's EXPORT panel, ported from OI Lab v2 (owner, 2026-12-20).
 *
 * OI Lab v2 carries seven pastes as a row of buttons in its page header, which is most of why that header runs to about
 * thirty controls. Here they are one panel: a list of what each paste is for, which indicator reads it, and one button
 * each. Nothing about the pastes themselves changes - the routes and their text are the server's.
 *
 * WHAT A PASTE IS. Every one of these draws LEVELS on a TradingView chart. The levels are a map of where the option book
 * sits. In our own studies they were touched and respected no more than shifted placebo lines beside them (our nightly
 * capture, 3.5 years of Databento gold, 6 years of euro), so a paste is a drawing aid and never a trade list. The panel
 * says that once, at the top, rather than on each row.
 *
 * Pure: no DOM, no fetch, no clipboard. The panel's wiring does the fetching. Tested in js/terminal/optionsExport.test.mjs.
 */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * id        used by the wiring to pick the route
 * label     the button
 * title     what it is
 * what      one line: what you get
 * indicator the Pine file that reads it
 * scope     'market' = the market on screen · 'core' = FX, gold and the indices · 'all' = those plus the commodities
 * slow      true where the server builds many markets and it takes 10-20 s
 */
export const EXPORTS = [
  { id: 'levels', label: 'Levels', scope: 'market', indicator: 'Confluence Zones',
    title: 'The normal levels paste',
    what: 'The confluence zones and option lines for the market on screen, as one block of text.' },
  { id: 'profile', label: 'OI Profile', scope: 'market', indicator: 'OI Profile',
    title: 'The profile paste for this market',
    what: 'Reaction levels with a live touch read, plus the GEX, vanna, volume, OI-change and vega profiles.' },
  { id: 'profile-core', label: 'Profile · core', scope: 'core', slow: true, indicator: 'OI Profile',
    title: 'Every core market in one paste',
    what: 'Every FX pair, gold and index in one block (about 28,000 characters, inside TradingView\'s limit). The indicator picks the block matching the chart.' },
  { id: 'profile-all', label: 'Profile · all', scope: 'all', slow: true, indicator: 'OI Profile',
    title: 'Core plus the commodities',
    what: 'As core, plus Brent, natural gas, WTI, silver, copper and platinum. Grains and palladium are left out; ask for them by name.' },
  { id: 'profile-books', label: 'Every expiry book', scope: 'core', slow: true, indicator: 'OI Profile',
    title: 'All lines, not only the strongest book',
    what: 'The lines of every expiry book rather than the strongest one. Hidden-book lines are tagged and drawn fainter; raise "max levels" in the indicator to see them all.' },
  { id: 'tiers', label: 'Tiers', scope: 'core', indicator: 'Confluence Zones',
    title: 'Distance-ranked tiers',
    what: 'OI levels, the forecast ladder, the IV-adjusted ladder and the Confluence Zones grouped into tiers by distance. A SEPARATE paste: use it instead of the OI section of the normal export.' },
  { id: 'sr-zones', label: 'S/R zones', scope: 'core', indicator: 'SR Zones',
    title: 'The support and resistance ladder',
    what: 'The same ladder the S/R zones panel shows, grouped into Support and Resistance tiers per instrument.' },
];

export const EXPORT_IDS = EXPORTS.map(e => e.id);
export const exportById = id => EXPORTS.find(e => e.id === id) ?? null;

export const SCOPE_WORDS = {
  market: 'the market on screen',
  core: 'FX, gold and the indices',
  all: 'FX, gold, the indices and the commodities',
};

/** The one caveat, said once for the whole panel. */
export const EXPORT_NOTE = 'Every paste draws levels: a map of where the option book sits. '
  + 'Tested against shifted placebo lines on our own captures, on 3.5 years of gold and on 6 years of euro, these levels were not respected more often than the placebos. '
  + 'A paste is a drawing aid, not a trade list.';

/** The panel: one row per paste, each with its own button. */
export function exportHtml({ busy = null, opts = defaultOptions() } = {}) {
  const row = e => `<div class="oe-row">
<div class="oe-main"><b>${esc(e.title)}</b><span class="oe-what">${esc(e.what)}</span>
<span class="oe-meta">${esc(SCOPE_WORDS[e.scope] ?? e.scope)} · paste it into our TradingView indicator <code>${esc(e.indicator)}</code>${e.slow ? ' · takes 10–20 s' : ''}</span></div>
<button type="button" class="btn oe-btn" data-export="${esc(e.id)}"${busy === e.id ? ' disabled' : ''}>${busy === e.id ? 'Building…' : esc(e.label)}</button>
</div>`;
  return `<p class="ob-note muted oe-top">${esc(EXPORT_NOTE)}</p>${optionsHtml(opts)}<div class="oe-list">${EXPORTS.map(row).join('')}</div>`;
}

/** The three switches OI Lab keeps on its export modal, carried over unchanged. */
export const OPTIONS = [
  { key: 'today', label: 'today only', def: true, note: 'Only levels for today\'s session.' },
  { key: 'futures', label: 'futures terms', def: false, note: 'Quote the levels in futures terms rather than spot.' },
  { key: 'lean', label: 'lean', def: true, note: 'Drop the explanatory sentences the indicator does not read.' },
];
export const defaultOptions = () => Object.fromEntries(OPTIONS.map(o => [o.key, o.def]));

export function optionsHtml(opts = defaultOptions()) {
  return `<div class="tt-pills oe-opts" role="group" aria-label="Export options">${OPTIONS.map(o =>
    `<button type="button" data-exopt="${o.key}" aria-pressed="${!!opts[o.key]}" title="${esc(o.note)}">${esc(o.label)}</button>`).join('')}</div>`;
}

/**
 * Where a paste comes from. These are the routes OI Lab v2 actually calls - checked against oi-dashboard-v2.html rather
 * than guessed, because four of the seven are not the shape the route name suggests (the levels paste is served by
 * /api/vol-forecast/zones, and the profile exports select their scope with pair=core / pair=all, not an `all` flag).
 * Kept here so the panel and the wiring cannot disagree about a route.
 */
export function routeFor(id, { pair = null, opts = defaultOptions() } = {}) {
  const q = [];
  if (opts.futures) q.push('terms=futures');
  if (opts.lean) q.push('lean=1');
  const tail = q.length ? `&${q.join('&')}` : '';
  switch (id) {
    case 'levels': return `/api/vol-forecast/zones?reach=1${opts.today ? '&mode=today' : ''}${tail}`;
    case 'tiers': return `/api/oi-tiers/export?mode=${opts.today ? 'today' : 'full'}${tail}`;
    case 'profile': return pair ? `/api/oi-profile/export?pair=${encodeURIComponent(pair)}${opts.futures ? '&terms=futures' : ''}` : null;
    case 'profile-core': return `/api/oi-profile/export?pair=core${opts.futures ? '&terms=futures' : ''}`;
    case 'profile-all': return `/api/oi-profile/export?pair=all${opts.futures ? '&terms=futures' : ''}`;
    case 'profile-books': return `/api/oi-profile/export?pair=core&books=all${opts.futures ? '&terms=futures' : ''}`;
    case 'sr-zones': return `/api/sr-zones/export?pair=all${opts.today ? '&mode=core' : ''}`;
    default: return null;
  }
}
