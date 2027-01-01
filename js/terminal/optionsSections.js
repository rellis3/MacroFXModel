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
 * SITE MAP STEP 7 (owner, 2026-12-30: "Yes to all six", change 4). The day ahead moves from Path & time into The read, so the
 * first screen is the chart, the six tiles and the cone. Zones near price is drawn directly under the chart it describes, and
 * the fear gauge sits beside The read on the equity indices. The IV smile follows the terrain (it folds itself when its pull
 * is more than a day old). Option walls in expected moves arrives in Levels from Macro, folded. Nothing leaves the tab.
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
    note: 'The answer for this market is above. Six more questions, the live gamma chart and the simulated day ahead are one press away.',
    cards: ['panel.opt.read', 'panel.opt.vix', 'panel.opt.gammalive', 'panel.opt.zones', 'panel.opt.ahead'] },
  { key: 'flow', label: 'Order flow', words: ['flow', 'tape', 'orders', 'buyers', 'sellers'],
    note: 'The S&P 500, and the Nasdaq 100 from 4 January, the two markets recorded every minute: where the day\'s options trading is building, calls against puts, and buyers against sellers.',
    cards: ['panel.opt.tape'] },
  { key: 'levels', label: 'Levels', words: ['levels', 'walls', 'zones', 'lines'],
    note: 'Where the book sits: the support and resistance zones first, then the option lines behind them. The zones nearest price are under the live chart in The read. Our tests found these lines no better than placebo lines beside them, and the panels say so.',
    cards: ['panel.opt.srzones', 'panel.opt.lines', 'panel.opt.orders'] },
  { key: 'dealers', label: 'Dealers', words: ['dealers', 'hedging', 'hedge', 'gamma'],
    note: 'What the people who sold the options have to trade: the hedging read, net gamma at each price (with what each level is made of and the same gamma by expiry folded under it), the flow to each price, the Greek layers, and calls against puts.',
    cards: ['panel.opt.dealers', 'panel.opt.gammaprice', 'panel.opt.ripple', 'panel.opt.heat', 'panel.opt.hedgeflow', 'panel.opt.greeks', 'panel.opt.putcall'] },
  { key: 'vol', label: 'Vol & structure', words: ['vol', 'volatility', 'iv', 'smile', 'skew', 'terrain'],
    note: 'What vol is being charged and how it is shaped: the skew and risk reversals, the terrain, and the smile. The VIX is beside The read on the equity indices.',
    cards: ['panel.opt.skew', 'panel.opt.terrain', 'panel.opt.smile'] },
  { key: 'path', label: 'Path & time', words: ['path', 'time', 'expiry'],
    note: 'The book across time: open interest by expiry and strike, and how much of the gamma leaves at each expiry. The day ahead is in The read.',
    cards: ['panel.opt.path', 'panel.opt.expiry', 'panel.opt.intraday'] },
  { key: 'export', label: 'Export', words: ['export', 'exports', 'paste', 'tradingview', 'tv'],
    note: 'The pastes for the TradingView indicators. Every one of them draws levels, and those levels were not respected more often than placebo lines beside them, so a paste is a drawing aid rather than a trade list.',
    cards: ['panel.opt.export'] },
];

export const SECTION_KEYS = SECTIONS.map(s => s.key);
export const DEFAULT_SECTION = 'read';
/** Every panel surface the tab can draw, in section order. */
export const ALL_CARDS = SECTIONS.flatMap(s => s.cards);
/** A panel that arrives from another tab and is hosted in a section here: it keeps its own surface id (and its Access switch), so it is not one of ALL_CARDS. */
export const GUESTS = { levels: ['panel.macro.walls'] };
export const guestsOf = key => GUESTS[pickSection(key)] ?? [];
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
