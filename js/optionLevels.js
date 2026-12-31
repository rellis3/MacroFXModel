/**
 * ONE NAME, ONE BOOK, ONE PRICE for every option level on the site (2026-12-29).
 *
 * The site review found three naming schemes for one set of levels: gold carried seven prices for "where gamma flips", the Chart tab drew the euro's call wall as
 * "Put wall", and "call wall 1" on one panel was "call wall 2" on the next. The prices were right; the names were not. This file holds the names, and
 * js/core/oiLevels.js builds the list the core open-interest dataset serves (js/core/oi.js data.markets[KEY].levels). Option lines, the S/R zones, Level orders, the live gamma chart, OI
 * Replay, the Pair card and the Chart tab all name a level through here.
 *
 * Every level says two things: WHAT it is and WHICH BOOK (which expiries) it was read from.
 *
 *   the site's headline levels
 *     Gamma flip · whole book           every CME-listed expiry together, re-priced: the price the site's gamma state turns at (js/gammaState.js switchPrice)
 *     Call wall / Put wall · main expiry  the nearest strike each side of the capture price among the main expiry's listed walls, by open interest
 *     Max pain · main expiry
 *   the same things from a smaller book, named with it
 *     ... · today's expiry (or the nearest one)
 *     Gamma flip, simple count          each strike's net gamma worked out once at today's price; where that changes sign between two strikes
 *     Gamma flip · (its expiries)       one expiry's (or a few expiries') whole net gamma added up again at each price; where the total changes sign
 *     Call wall 1 / 2 · ..., by gamma    the OI Profile's walls: most call (put) GAMMA above (below) the price in one group of expiries, not most open interest
 *
 * Pure: no fetch. The one clock is `now` in levelsOf, which drops a level once its expiry has stopped trading (js/optionExpiry.js). Nothing stored or scored is renamed or moved: this is display. Tested in js/optionLevels.test.mjs.
 */
import { bookExpiry, isExpired, dteOf, londonDate } from './optionExpiry.js';
const fin = v => typeof v === 'number' && Number.isFinite(v);

export const KIND = {
  gamma_switch: { name: 'Gamma flip', how: 'Every CME-listed expiry together, re-priced at each level: the price at which the site\'s estimate turns between long and short gamma. This is the site\'s headline flip.' },
  call_wall: { name: 'Call wall', how: 'A strike with large open interest in calls.' },
  put_wall: { name: 'Put wall', how: 'A strike with large open interest in puts.' },
  max_pain: { name: 'Max pain', how: 'The price at which the fewest contracts of that expiry pay out. Not a target.' },
  gamma_flip: { name: 'Gamma flip, simple count', how: 'Each strike\'s net gamma is worked out once, at today\'s price; the line is where that changes sign between two neighbouring strikes, nearest the price.' },
  gex_flip: { name: 'Gamma flip', how: 'The expiry\'s whole net gamma is added up again as if the price stood at each level; the line is where that total changes sign, nearest the price.' },
  hvl: { name: 'Largest gamma strike', how: 'The strike with the most gamma near the price in that expiry.' },
  oi_volume: { name: 'Busiest strike', how: 'A strike with heavy option volume in the last session.' },
  oi_cluster: { name: 'OI cluster', how: 'Two or more neighbouring strikes with heavy open interest, at their middle.' },
};
/** The one sentence that ranks the flips, wherever more than one can be on screen. */
export const FLIP_RANK = 'The gamma flip is the price where dealers\' estimated gamma changes sign. The site\'s headline one is the whole book\'s (every expiry together), the price the gamma state turns at. '
  + 'Every other flip on the site is one expiry\'s or a few expiries\', and carries that book in its name. "Simple count" works each strike out once at today\'s price; '
  + 'the others add the whole net gamma up again at each price.';

/** Which expiries a level was read from, in words. book: 'whole' | 'main' | 'day' | 'near3' | 'd0_1' | 'd2_7' | 'd8_45' | 'd46p' | 'all'. */
export function bookWords(book, { code = null, dte = null } = {}) {
  const d = fin(dte) ? `${Math.round(dte)}d` : null;
  if (book === 'whole') return 'whole book';
  if (book === 'main') return `main expiry${code ? ` ${code}` : ''}${d ? `${code ? ',' : ''} ${d}` : ''}`;
  if (book === 'day') return dte === 0 ? 'today\'s expiry' : `nearest expiry${d ? ` ${d}` : ''}`;
  if (book === 'near3') return 'expiries within 3 days';
  if (book === 'all') return 'all expiries';
  return { d0_1: '0–1d expiries', d2_7: '2–7d expiries', d8_45: '8–45d expiries', d46p: '46+d expiries' }[book] ?? '';
}
/** "Call wall · main expiry OGG7, 28d". */
export const levelName = l => [KIND[l?.kind]?.name ?? String(l?.kind ?? 'level').replace(/_/g, ' '), l?.bookWords ?? bookWords(l?.book, l)].filter(Boolean).join(' · ');
/** A call wall under the price, or a put wall over it, is open interest already in the money: named for what it is at this price. */
export function namedAt(l, price) {
  if (fin(price) && l?.kind === 'call_wall' && l.price < price) return { ...l, itm: true, short: 'Call OI below price', name: ['Call OI below price', bookWords(l.book, l)].filter(Boolean).join(' · ') };
  if (fin(price) && l?.kind === 'put_wall' && l.price > price) return { ...l, itm: true, short: 'Put OI above price', name: ['Put OI above price', bookWords(l.book, l)].filter(Boolean).join(' · ') };
  // the main expiry has several walls; one each side is the headline "Put wall" / "Call wall" every tile prints, so the others say they are others (gold 2026-12-30: "put wall" 3539.8 and 3590.0)
  if (l?.headline === false && l.book === 'main' && /_wall$/.test(l.kind)) { const s = l.kind === 'call_wall' ? 'Another call wall' : 'Another put wall'; return { ...l, itm: false, short: s, name: [s, bookWords(l.book, l)].filter(Boolean).join(' · ') }; }
  return { ...l, itm: false, short: KIND[l?.kind]?.name ?? l?.kind, name: levelName(l) };
}

/** One expiry of a core market now: { dte (days from today), expiry, over }. A market with no capture time keeps the count it was stored with. */
export function expiryNow(m, dte, code = null, now = Date.now()) {
  const t = Date.parse(m?.savedAt ?? ''), x = fin(t) && fin(dte) ? bookExpiry(londonDate(t), dte, code) : null;
  return x ? { dte: dteOf(londonDate(now), x), expiry: x, over: isExpired(x, m.key ?? m.pair, now, code) } : { dte: fin(dte) ? dte : null, expiry: null, over: false };
}
/** The main expiry now: the count every panel prints, and whether it has stopped trading since the capture. */
export const mainNow = (m, now = Date.now()) => expiryNow(m, m?.dte, m?.expiry ?? null, now);
/** The list of one core market as it stands now: a level whose expiry has stopped trading is not in it, and days are counted from today. all: true gives the capture's own list.
 *  A reply from before the list existed still yields its headline levels, from the same fields. */
export function levelsOf(m, { now = Date.now(), all = false } = {}) {
  const L = capturedLevels(m); if (all) return L;
  return L.flatMap(l => { if (!fin(l.dte)) return [l]; const r = expiryNow(m, l.dte, l.code, now); return r.over ? [] : [{ ...l, dte: r.dte }]; });
}
function capturedLevels(m) {
  if (!m || m.withheld) return [];
  if (Array.isArray(m.levels)) return m.levels;
  const out = [], add = (kind, book, price, headline = false, oi = null) => { if (fin(price) && price > 0) out.push({ kind, book, code: book === 'main' ? m.expiry ?? null : null, dte: book === 'main' ? m.dte ?? null : null, price, strike: null, tier: null, oi, headline }); };
  if (m.gamma?.state) add('gamma_switch', 'whole', m.gamma.switchPrice, true);
  add('call_wall', 'main', m.callWall, true, m.callWallOI); add('put_wall', 'main', m.putWall, true, m.putWallOI); add('max_pain', 'main', m.maxPain, true);
  add('gamma_flip', 'main', m.gammaFlip); add('gex_flip', 'main', m.gexFlip);
  return out;
}
export const levelOf = (m, kind, book, opts) => levelsOf(m, opts).find(l => l.kind === kind && (!book || l.book === book)) ?? null;

/** The headline levels of one core market as rows for a level list ([{ price, label, kind: 'option' }]), named for the price: the Pair page's list, its tiles, the Monitor and the
 *  morning sheet all take them from here. */
export const headlineRows = (m, last = null, opts) => levelsOf(m, opts).filter(l => l.headline && fin(l.price)).map(l => ({ price: l.price, label: namedAt(l, last).name, kind: 'option' }));

// ── the OI Profile's lines (the live gamma chart, Level orders, OI Replay) ──
const GROUP = t => { const s = String(t ?? '').replace(/[–-]/g, '-').replace(/\s*(DTE|d)\b.*$/i, ''); return /^0-1/.test(s) ? 'd0_1' : /^2-7/.test(s) ? 'd2_7' : /^8-45/.test(s) ? 'd8_45' : /^46/.test(s) ? 'd46p' : null; };
export const groupId = GROUP;
/**
 * One Profile line in the site's words. The Profile reads its walls and gamma strikes from ONE group of expiries (the one with the most gamma near the price), but its
 * zero gamma from the expiries within three days, and its max pain, GEX flip, vanna and charm flips from the main expiry: each line is named for its own book, where the
 * chart used to print the group's name on all of them.
 *   type, rank, group ('8–45DTE' or 'd8_45'), hidden (a line from another group: its gex_flip is worked out strike by strike) -> { name, book, short }
 */
export function profileLineName(type, { rank = null, group = null, hidden = false, main = null } = {}) {
  const g = /^d\d/.test(String(group ?? '')) ? group : GROUP(group), gw = bookWords(g), mw = main ? bookWords('main', main) : 'main expiry', r = rank ? ` ${rank}` : '';
  const T = {
    call_wall: [`Call wall${r}`, gw ? `${gw}, by gamma` : 'by gamma'], put_wall: [`Put wall${r}`, gw ? `${gw}, by gamma` : 'by gamma'], gamma_peak: ['Largest gamma strike', gw],
    long_gamma_node: ['Long-gamma strike', gw], short_gamma_node: ['Short-gamma strike', gw],
    zero_gamma: ['Gamma flip', bookWords('near3')], gex_flip: hidden ? ['Gamma flip, simple count', gw] : ['Gamma flip', mw], max_pain: ['Max pain', hidden ? gw : mw],
    vanna_flip: ['Vanna flip', mw], charm_flip: ['Charm flip', mw], oi_volume: ['Busiest strike', bookWords('all')],
    // the Profile draws the forecast's one-day size, except when the main expiry has two days or fewer left: then it is the options' own price for that expiry
    exp_hi: main && main.dte <= 2 ? ['Implied move, up', mw] : ['One day\'s size, up', 'forecast'], exp_lo: main && main.dte <= 2 ? ['Implied move, down', mw] : ['One day\'s size, down', 'forecast'],
  };
  const [short, book] = T[type] ?? [String(type ?? 'level').replace(/_/g, ' '), gw];
  return { short, book, name: [short, book].filter(Boolean).join(' · ') };
}

// ── risk reversal: one sign on the site ──
/** Call vol minus put vol, everywhere on the site: above zero, calls are the dearer side; below zero, puts are. */
export const RR_CONVENTION = 'call vol minus put vol: below zero, puts are the dearer side';
/** The stored option book keeps put vol minus call vol (js/ivMetrics.js riskReversal). Turned to the site's sign at display; the stored number is not changed. */
export const rrSite = stored => (fin(stored) ? (stored === 0 ? 0 : -stored) : null);
export const rrSide = v => (!fin(v) || Math.abs(v) < 0.005 ? 'Neither side is dearer' : v < 0 ? 'Puts are the dearer side' : 'Calls are the dearer side');
