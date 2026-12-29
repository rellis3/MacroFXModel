/**
 * The Options tab's SECTIONS (owner, 2026-12-20: "port the remaining OI Lab cards across, but make them fit into desk
 * terminal ... redesign so it feels right").
 *
 * OI Lab v2 (oi-dashboard-v2.html) is 18 cards on one scrolling page. The terminal's Options tab had 10. Stacking all of
 * them flat would rebuild the thing the owner called clunky, so the cards are grouped the way the Deep dive tab groups
 * its 13 (js/terminal/deepDive.js DEEP_SECTIONS): a section registry, one nav row, one section open at a time.
 *
 * TWO AXES, KEPT SEPARATE. They are orthogonal and must not be confused:
 *   - the MARKET CLASS (js/terminal/optionsGroups.js): FX & commodity against equity index. It decides which markets the
 *     selector lists and which rows the all-market tables keep. It lives in the context bar.
 *   - the SECTION (this file): which question you are asking of the book. It lives in its own nav row under the bar.
 * A panel is drawn when its section is open AND its market class allows it: `shows` below needs both.
 *
 * The read section is the default, and holds the live chart and the six-question read, so the tab still opens on the
 * answer. The chart stays first inside it (owner, 2026-12-17).
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsSections.test.mjs.
 */

export const LS_KEY = 'deskOptSection:v1';

/**
 * key    the id in the hash, the command line and localStorage
 * label  the nav button
 * words  what the command line accepts for it
 * note   the one line under the nav, saying what the section answers
 * cards  the panel surfaces, in on-screen order
 */
export const SECTIONS = [
  { key: 'read', label: 'The read', words: ['read', 'brief', 'summary'],
    note: 'What the book says right now: the live gamma chart and the six questions in order.',
    cards: ['panel.opt.gammalive', 'panel.opt.read'] },
  { key: 'levels', label: 'Levels', words: ['levels', 'walls', 'zones', 'lines'],
    note: 'Where the book sits: the support and resistance zones first, then the option lines behind them and the zones nearest price. Our tests found these lines no better than placebo lines beside them, and the panels say so.',
    cards: ['panel.opt.srzones', 'panel.opt.lines', 'panel.opt.zones', 'panel.opt.orders'] },
  { key: 'dealers', label: 'Dealers', words: ['dealers', 'hedging', 'hedge', 'gamma'],
    note: 'What the people who sold the options have to trade: the hedging read, net gamma at each price (with what each level is made of and the same gamma by expiry folded under it), the flow to each price, the Greek layers, and calls against puts.',
    cards: ['panel.opt.dealers', 'panel.opt.gammaprice', 'panel.opt.ripple', 'panel.opt.heat', 'panel.opt.hedgeflow', 'panel.opt.greeks', 'panel.opt.putcall'] },
  { key: 'vol', label: 'Vol & structure', words: ['vol', 'volatility', 'iv', 'smile', 'skew', 'terrain'],
    note: 'What vol is being charged and how it is shaped: the skew and risk reversals, the smile, the terrain, and the VIX.',
    cards: ['panel.opt.skew', 'panel.opt.smile', 'panel.opt.terrain', 'panel.opt.vix'] },
  { key: 'path', label: 'Path & time', words: ['path', 'time', 'expiry'],
    note: 'The book across time: open interest by expiry and strike, where the simulated paths can plausibly take price next, and how much of the gamma leaves at each expiry.',
    cards: ['panel.opt.path', 'panel.opt.ahead', 'panel.opt.expiry', 'panel.opt.intraday'] },
  { key: 'export', label: 'Export', words: ['export', 'exports', 'paste', 'tradingview', 'tv'],
    note: 'The pastes for the TradingView indicators. Every one of them draws levels, and those levels were not respected more often than placebo lines beside them, so a paste is a drawing aid rather than a trade list.',
    cards: ['panel.opt.export'] },
];

export const SECTION_KEYS = SECTIONS.map(s => s.key);
export const DEFAULT_SECTION = 'read';
/** Every panel surface the tab can draw, in section order. */
export const ALL_CARDS = SECTIONS.flatMap(s => s.cards);
export const sectionOfCard = surface => SECTIONS.find(s => s.cards.includes(surface)) ?? null;

/** A valid section from anything (a remembered one, a hash, a typed word), else the default. */
export function pickSection(word) {
  const w = String(word ?? '').trim().toLowerCase(); if (!w) return DEFAULT_SECTION;
  return (SECTIONS.find(s => s.key === w) ?? SECTIONS.find(s => s.words.includes(w)))?.key ?? DEFAULT_SECTION;
}
export const sectionOf = key => SECTIONS.find(s => s.key === pickSection(key)) ?? SECTIONS[0];

/**
 * Should this panel be drawn? Both axes must allow it.
 * groupShows is optionsGroups.shows bound to the open market class, so this file never imports that one.
 */
export const shows = (section, surface, groupShows = () => true) =>
  sectionOf(section).cards.includes(surface) && groupShows(surface);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The section nav, in the terminal's own pill style (the same markup as the market-class pills). */
export function navHtml(active = DEFAULT_SECTION) {
  const a = pickSection(active);
  return `<div class="filters msub-pills opt-sections" role="tablist" aria-label="Options sections">${SECTIONS.map(s =>
    `<button type="button" role="tab" data-optsec="${s.key}" aria-selected="${s.key === a}" aria-pressed="${s.key === a}" tabindex="${s.key === a ? 0 : -1}">${esc(s.label)}</button>`).join('')}</div>`;
}
/** The line under the nav. */
export const noteOf = key => sectionOf(key).note;
