// js/terminal/moneyGlobeFlows.js: the PURE half of the MONEY GLOBE's two extra modes (owner, 2026-12-21: "build the two new modes"). No DOM, no fetch, no three.js.
//
//   WHO FUNDS AMERICA   holdersModel(/api/tic-holders): each country that holds US Treasuries as an arc to Washington. Width = how much it holds; colour = whether its
//                       holdings rose or fell over twelve months. These are HOLDINGS by where the securities are kept, not flows and not always the final owner:
//                       the UK, Belgium, Luxembourg, Ireland and the Cayman Islands are custody centres, marked as such. Monthly, about seven weeks late.
//   DOLLAR STRESS       stressModel(/api/xccy-basis): the four routes by which the rest of the world borrows dollars through the FX swap market (euro, pound, yen,
//                       franc), each an arc from New York. Width and colour = how dear dollars are on that route (the cross-currency basis, in basis points):
//                       normal, dear (-30 bp or worse) or a squeeze (-60 bp or worse): the same bands as the Macro tab's board (js/marketBoards.js basisBoard).
// Both are published levels. Neither says where money goes next.
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const WASHINGTON = [38.9, -77.0], NEW_YORK = [40.7, -74.0];
/** Where each TIC row sits on the globe: key (as js/g10FreeCapture.js ticKey writes it) -> [lat, lon, name, custody centre?]. A row with no place here is counted in "others". */
export const TIC_PLACES = {
  JAPAN: [35.7, 139.7, 'Japan'], CHINA_MAINLAND: [39.9, 116.4, 'China'], CHINA: [39.9, 116.4, 'China'], UNITED_KINGDOM: [51.5, -0.1, 'United Kingdom', true], LUXEMBOURG: [49.6, 6.1, 'Luxembourg', true],
  CAYMAN_ISLANDS: [19.3, -81.4, 'Cayman Islands', true], CANADA: [45.4, -75.7, 'Canada'], BELGIUM: [50.8, 4.4, 'Belgium', true], IRELAND: [53.3, -6.3, 'Ireland', true], FRANCE: [48.9, 2.4, 'France'],
  SWITZERLAND: [47.4, 8.5, 'Switzerland'], TAIWAN: [25.0, 121.5, 'Taiwan'], INDIA: [19.1, 72.9, 'India'], HONG_KONG: [22.3, 114.2, 'Hong Kong'], SINGAPORE: [1.3, 103.8, 'Singapore'], BRAZIL: [-15.8, -47.9, 'Brazil'],
  NORWAY: [59.9, 10.8, 'Norway'], SAUDI_ARABIA: [24.7, 46.7, 'Saudi Arabia'], KOREA: [37.6, 127.0, 'South Korea'], GERMANY: [50.1, 8.7, 'Germany'], UNITED_ARAB_EMIRATES: [24.5, 54.4, 'UAE'],
  MEXICO: [19.4, -99.1, 'Mexico'], AUSTRALIA: [-33.9, 151.2, 'Australia'], THAILAND: [13.8, 100.5, 'Thailand'], BERMUDA: [32.3, -64.8, 'Bermuda', true], NETHERLANDS: [52.4, 4.9, 'Netherlands'],
  KUWAIT: [29.4, 48.0, 'Kuwait'], ISRAEL: [31.8, 35.2, 'Israel'], POLAND: [52.2, 21.0, 'Poland'], SWEDEN: [59.3, 18.1, 'Sweden'], PHILIPPINES: [14.6, 121.0, 'Philippines'], COLOMBIA: [4.7, -74.1, 'Colombia'],
  ITALY: [41.9, 12.5, 'Italy'], SPAIN: [40.4, -3.7, 'Spain'], BAHAMAS: [25.0, -77.4, 'Bahamas', true], VIETNAM: [21.0, 105.8, 'Vietnam'], CHILE: [-33.4, -70.7, 'Chile'], IRAQ: [33.3, 44.4, 'Iraq'],
  PERU: [-12.0, -77.0, 'Peru'], TURKEY: [39.9, 32.9, 'Turkey'], INDONESIA: [-6.2, 106.8, 'Indonesia'], MALAYSIA: [3.1, 101.7, 'Malaysia'], RUSSIA: [55.8, 37.6, 'Russia'], DENMARK: [55.7, 12.6, 'Denmark'],
};
export const FLAT_BN = 5;      // a twelve-month change inside +-$5bn is "little changed"

/**
 * The holders as arcs. j = /api/tic-holders ({ ok, asOf, prev, totalBn, holders: [{ key, usdBn, prevBn, chgBn }] }).
 * Returns { ok, asOf, prev, totalBn, holders: [{ key, name, lat, lon, usdBn, chgBn, dir: 'add'|'cut'|'flat'|'none', custody, share (0..1 of the biggest), w (line width) }],
 *           placedBn, othersBn, biggest, biggestAdd, biggestCut } or { ok: false, why }.
 */
export function holdersModel(j) {
  if (!j || j.ok === false || !Array.isArray(j.holders)) return { ok: false, why: j?.error ? `the Treasury holders record answered: ${j.error}` : 'the Treasury holders record is not available', holders: [] };
  const rows = j.holders.filter(h => TIC_PLACES[h?.key] && fin(h.usdBn) && h.usdBn > 0), max = Math.max(0, ...rows.map(h => h.usdBn));
  if (!rows.length) return { ok: false, why: 'the Treasury holders record names no country this globe can place', holders: [] };
  const holders = rows.map(h => {
    const p = TIC_PLACES[h.key], chg = fin(h.chgBn) ? +h.chgBn : null, share = h.usdBn / max;
    return { key: h.key, name: p[2], lat: p[0], lon: p[1], usdBn: +h.usdBn, chgBn: chg, dir: chg == null ? 'none' : chg > FLAT_BN ? 'add' : chg < -FLAT_BN ? 'cut' : 'flat', custody: !!p[3], share, w: 1.2 + 5.3 * share };
  }).sort((a, b) => b.usdBn - a.usdBn);
  const placedBn = +holders.reduce((a, h) => a + h.usdBn, 0).toFixed(1), totalBn = fin(j.totalBn) ? +j.totalBn : null;
  const withChg = holders.filter(h => h.chgBn != null);
  return { ok: true, asOf: j.asOf ?? null, prev: j.prev ?? null, totalBn, holders, placedBn, othersBn: totalBn != null ? +Math.max(0, totalBn - placedBn).toFixed(1) : null,
    biggest: holders[0], biggestAdd: [...withChg].sort((a, b) => b.chgBn - a.chgBn).find(h => h.dir === 'add') ?? null, biggestCut: [...withChg].sort((a, b) => a.chgBn - b.chgBn).find(h => h.dir === 'cut') ?? null };
}

export const STRESS_HOME = { EUR: [50.1, 8.7, 'Frankfurt'], GBP: [51.5, -0.1, 'London'], JPY: [35.7, 139.7, 'Tokyo'], CHF: [47.4, 8.5, 'Zurich'] };
export const DEAR_BP = -30, SQUEEZE_BP = -60, STRESS_CAP = 80;
/** How dear dollars are on a route: 'normal', 'dear' (basis at -30 bp or below) or 'squeeze' (-60 bp or below). */
export const stressTone = bp => (!fin(bp) ? 'none' : bp <= SQUEEZE_BP ? 'squeeze' : bp <= DEAR_BP ? 'dear' : 'normal');
/**
 * The four dollar-funding routes. j = /api/xccy-basis ({ ok, asOf, ageH, state, rows: [{ ccy, basis (bp; negative = dollars dear offshore), chg5d }] }).
 * Returns { ok, asOf, ageH, state, routes: [{ ccy, place, lat, lon, basis, chg5d, tone, share (0..1 of STRESS_CAP), w }], worst } or { ok: false, why }.
 */
export function stressModel(j) {
  const rows = (Array.isArray(j?.rows) ? j.rows : []).filter(r => STRESS_HOME[r?.ccy] && fin(r.basis));
  if (!rows.length) return { ok: false, why: j?.error ? `the dollar-funding record answered: ${j.error}` : 'the dollar-funding record has no reading (it is pushed from the laptop)', routes: [] };
  const routes = rows.map(r => {
    const p = STRESS_HOME[r.ccy], cost = clamp(-r.basis, 0, STRESS_CAP), share = cost / STRESS_CAP;      // only a NEGATIVE basis is a cost of dollars; a positive one draws the thinnest line
    return { ccy: r.ccy, place: p[2], lat: p[0], lon: p[1], basis: +(+r.basis).toFixed(1), chg5d: fin(r.chg5d) ? +r.chg5d : null, tone: stressTone(r.basis), share, w: 1.2 + 5.3 * share };
  }).sort((a, b) => a.basis - b.basis);
  return { ok: true, asOf: j.asOf ?? null, ageH: fin(j.ageH) ? +j.ageH : null, state: j.state ?? null, routes, worst: routes[0] };
}

const tn = b => (b >= 1000 ? `$${(b / 1000).toFixed(2)}tn` : `$${Math.round(b)}bn`);
const sbn = b => `${b > 0 ? '+' : b < 0 ? '−' : ''}$${Math.round(Math.abs(b))}bn`;
const bp = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}bp`;
export { tn as fmtTn, sbn as fmtSbn, bp as fmtBp };

/** The readout card for each new mode: { title, lines: [[text, tone?]] }. */
export function flowReadout(layer, hm, sm) {
  if (layer === 'holders') {
    if (!hm?.ok) return { title: 'MONEY GLOBE · WHO FUNDS AMERICA', lines: [[hm?.why ?? 'not available', 'tx2']] };
    return { title: `MONEY GLOBE · WHO FUNDS AMERICA · ${hm.asOf ?? ''}`, lines: [
      [hm.totalBn != null ? `${tn(hm.totalBn)} of US Treasuries held abroad` : `${hm.holders.length} holders placed`],
      [`biggest: ${hm.biggest.name} ${tn(hm.biggest.usdBn)}`, 'cy'],
      ...(hm.biggestAdd ? [[`added most in 12m: ${hm.biggestAdd.name} ${sbn(hm.biggestAdd.chgBn)}`, 'up']] : []),
      ...(hm.biggestCut ? [[`cut most: ${hm.biggestCut.name} ${sbn(hm.biggestCut.chgBn)}`, 'dn']] : []),
      ['holdings, not flows · custody centres hold for others', 'tx2'], ['US Treasury TIC, monthly, ~7 weeks late', 'tx2']] };
  }
  if (!sm?.ok) return { title: 'MONEY GLOBE · DOLLAR STRESS', lines: [[sm?.why ?? 'not available', 'tx2']] };
  const tone = { squeeze: 'dn', dear: 'gold', normal: 'tx' };
  return { title: `MONEY GLOBE · DOLLAR STRESS${sm.asOf ? ` · ${String(sm.asOf).slice(0, 10)}` : ''}`, lines: [
    [`most negative: ${sm.worst.ccy} ${bp(sm.worst.basis)}`, tone[sm.worst.tone] ?? 'tx'],
    ...sm.routes.map(r => [`${r.ccy} ${bp(r.basis)}${r.chg5d != null ? ` · ${bp(r.chg5d)} in 5 days` : ''}`, tone[r.tone] ?? 'tx']),
    ['includes rate moves the market expects', 'tx2'], [sm.ageH != null ? `pulled ${sm.ageH < 48 ? `${Math.round(sm.ageH)} h` : `${Math.round(sm.ageH / 24)} days`} ago (laptop feed)` : 'laptop feed', 'tx2']] };
}
/** The headline of each new mode: { value, label } or null. */
export function flowHero(layer, hm, sm) {
  if (layer === 'holders') return hm?.ok && hm.totalBn != null ? { value: tn(hm.totalBn), label: `US Treasuries held abroad, ${hm.asOf ?? 'latest month'}` } : hm?.ok ? { value: tn(hm.biggest.usdBn), label: `the biggest holder: ${hm.biggest.name}` } : null;
  if (layer === 'stress') return sm?.ok ? { value: bp(sm.worst.basis), label: `the most negative route into dollars: ${sm.worst.ccy}, expected rate moves included` } : null;
  return null;
}
/** The card for a clicked holder or route: { title, tone, lines: [[label, value]], foot } or null. */
export function flowCard(kind, code, hm, sm) {
  if (kind === 'holder') {
    const h = hm?.holders?.find(x => x.key === code); if (!h) return null;
    return { title: `${h.name.toUpperCase()} · HOLDER${h.custody ? ' · CUSTODY CENTRE' : ''}`, tone: h.dir === 'add' ? 'up' : h.dir === 'cut' ? 'dn' : 'flat', lines: [
      ['US Treasuries held', tn(h.usdBn)], ['Change over 12 months', h.chgBn != null ? sbn(h.chgBn) : 'n/a'], ['Share of all held abroad', hm.totalBn ? `${(h.usdBn / hm.totalBn * 100).toFixed(1)}%` : 'n/a'],
      ['As of', hm.asOf ?? 'n/a']], foot: h.custody ? 'A custody centre: held here for owners elsewhere.' : 'US Treasury TIC: holdings by where they are kept, not flows.' };
  }
  const r = sm?.routes?.find(x => x.ccy === code); if (!r) return null;
  return { title: `${r.ccy} · DOLLAR FUNDING ROUTE`, tone: r.tone === 'squeeze' ? 'dn' : r.tone === 'normal' ? 'flat' : 'gold', lines: [
    ['Basis plus expected rate moves', bp(r.basis)], ['Change in 5 days', r.chg5d != null ? bp(r.chg5d) : 'n/a'], ['Amber at', `${DEAR_BP}bp`], ['Red at', `${SQUEEZE_BP}bp`]],
    foot: 'Negative = dollars dearer through the forward, or a Fed hike expected. A price, not a flow.' };
}
