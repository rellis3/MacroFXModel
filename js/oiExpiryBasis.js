/**
 * WHICH FUTURE DOES EACH OPTION EXPIRY SETTLE INTO, and that future's own gap to spot ("basis").
 *
 * An option strike is a price of ONE futures contract. js/oi.js turns every strike into a spot level with a single gap, taken from whatever contract the quote
 * feed (Yahoo's front month: NQ=F, 6E=F ...) is on. That is right while the quote and the option share a contract. Around a quarterly roll they do not:
 *   indices  Yahoo moved to the March future on 14-15 Dec 2026 while the week's options still settled into December: NQ levels drawn about 270 points too low;
 *   FX       CME listed the week's options on March from 7 Dec while Yahoo stayed on December until the 14th: EUR/USD about 43 pips out;
 *   gold     each far expiry sits on a later future, 30 to 160 dollars above the front one, every day.
 *
 * WHERE THE ANSWER IS. The capture says it: the matrix header names the underlying future over every expiry column, and the Settlements table gives that future's
 * settlement price per expiry code. Differences between two futures come from one settlement, so they carry no timing error. What the capture does not say is which
 * contract the quote was on. Two ways to tell:
 *   'carry'    the gap grows with time to delivery at a rate the book's own two contracts show (or a nearby capture's), so the stored gap fits one contract's date;
 *   'only'     one contract in the book and the one before it has already stopped trading.
 * When neither settles it, ok is false: nothing is moved, and the caller says so on screen. Checked against the futures minute bars of 9-24 Dec 2026 (NQ, ES, EUR, JPY, gold):
 * the contract named here was the one trading every time. The bars are not used for the gap itself: a price a minute apart is off by more than the stored gap is.
 *
 * Read-time only: no stored capture is changed. The bots' plans use it too since 2026-12-25 (oiForBots in js/oi.js: levels moved, day counts as stored). Pure. Tested in js/oiExpiryBasis.test.mjs.
 */
import { bookExpiry, londonDate, dayDiff } from './optionExpiry.js';

const DAY = 864e5, MONTHS = 'FGHJKMNQUVXZ', fin = Number.isFinite;
const CODE = /^([A-Z0-9]{1,3})([FGHJKMNQUVXZ])(\d)$/;
const INV = new Set(['USD/JPY', 'USD/CAD', 'USD/CHF']);
const INDEX = new Set(['NAS100_USD', 'SPX500_USD', 'US30_USD', 'US2000_USD']);
const FX = new Set(['EUR/USD', 'GBP/USD', 'AUD/USD', 'NZD/USD', 'USD/JPY', 'USD/CAD', 'USD/CHF']);
/** Markets whose capture this reads. Energy, grains and the other metals are left alone: their CFD follows a contract of its own. */
export const coversPair = pair => INDEX.has(pair) || FX.has(pair) || pair === 'XAU/USD';

/** The day a future's gap to spot runs out (epoch ms): index third Friday, FX the Monday before the third Wednesday, gold the first day of its delivery month. */
export function futureDate(pair, code, refMs) {
  const m = CODE.exec(String(code ?? '')); if (!m || !fin(refMs)) return null;
  const ry = new Date(refMs).getUTCFullYear(); let y = Math.floor(ry / 10) * 10 + +m[3]; if (y < ry - 2) y += 10; else if (y > ry + 8) y -= 10;
  const mo = MONTHS.indexOf(m[2]), nth = (wd, n) => { const f = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return Date.UTC(y, mo, 1 + ((wd - f + 7) % 7) + (n - 1) * 7); };
  return INDEX.has(pair) ? nth(5, 3) : FX.has(pair) ? nth(3, 3) - 2 * DAY : Date.UTC(y, mo, 1);
}
/** The quarterly contract before this one ('NQH7' -> 'NQZ6'); gold: the listed month before it. */
function prevContract(pair, code) {
  const m = CODE.exec(String(code ?? '')); if (!m) return null;
  const cyc = pair === 'XAU/USD' ? 'GJMQZ' : 'HMUZ', i = cyc.indexOf(m[2]); if (i < 0) return null;
  return i ? `${m[1]}${cyc[i - 1]}${m[3]}` : `${m[1]}${cyc.at(-1)}${(+m[3] + 9) % 10}`;
}

const num = t => { const v = String(t ?? '').replace(/,/g, '').trim(); return /^-?\d*\.?\d+$/.test(v) ? +v : null; };
/** The header over the matrix's columns: [{ code, und, dte, px }] in column order, or [] when the header is incomplete (a code is never guessed). */
export function headerColumns(raw) {
  const L = String(raw ?? '').slice(0, 20000).replace(/\r/g, '').split('\n').map(l => l.split('\t'));
  const hdr = L.findIndex(c => { const x = c.map(s => s.trim()).filter(Boolean); return x.length >= 2 && x.every(s => s === 'C' || s === 'P'); });
  const sr = L.findIndex((c, i) => i < hdr && c[0].trim().toUpperCase() === 'STRIKE');
  if (hdr < 0 || sr < 0) return [];
  const n = Math.floor(L[hdr].filter(s => s.trim()).length / 2), und = [], codes = [], dtes = [];
  for (let i = 0; i < sr; i++) { const u = (L[i][1] ?? '').trim(); if (u) und.push({ und: u, px: num(L[i + 1]?.[0]) }); }
  for (let i = sr; i < hdr; i++) { const c = (L[i][1] ?? '').trim(); if (c) codes.push(c); const m = /^\s*(-?\d+)\s*DTE/.exec(L[i][0] ?? ''); if (m) dtes.push(+m[1]); }
  if (und.length !== n || !und.every(u => CODE.test(u.und))) return [];
  return und.map((u, i) => ({ ...u, code: codes.length === n ? codes[i] : null, dte: dtes.length === n ? dtes[i] : null }));
}
/** The Settlements table: option code -> { expiry 'YYYY-MM-DD', fut (that expiry's future at settlement), iv (percent) }. */
export function settlementRows(raw) {
  const out = new Map();
  for (const l of String(raw ?? '').split('\n')) {
    const c = l.replace(/\r$/, '').split('\t'), d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(c[2] ?? '').trim()), code = String(c[0] ?? '').trim();
    if (!d || !code || out.has(code)) continue;
    const iv = num(c[10]); out.set(code, { expiry: `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`, fut: num(c[4]), iv: iv > 0 ? iv : null });
  }
  return out;
}

/**
 * One capture -> { ok, how, why, quote (the contract the stored gap belongs to), carry (share of spot per day, to hand to the next capture),
 *                  cols: [{ code, und, dte (days from the capture day to the expiry date), expiry, iv, basis (this expiry's own gap, null when not known) }] }
 * basis, spot: as stored with the capture · atMs: when that gap was taken · savedAtMs: when the book was captured · carry: from another capture of the market.
 */
export function expiryBasis({ pair, rawOI, rawIVTerm = '', basis, spot, atMs, savedAtMs = atMs, carry = null } = {}) {
  const heads = headerColumns(rawOI), rows = settlementRows(rawIVTerm), capDay = fin(savedAtMs) ? londonDate(savedAtMs) : null;
  const cols = heads.map(h => { const s = rows.get(h.code), expiry = s?.expiry ?? (capDay && fin(h.dte) ? bookExpiry(capDay, h.dte, h.code) : null);
    return { code: h.code, und: h.und, expiry, dte: expiry && capDay ? Math.max(0, dayDiff(expiry, capDay)) : h.dte, iv: s?.iv ?? null, basis: null }; });
  const no = why => ({ ok: false, how: null, why, quote: null, carry: fin(carry) ? carry : null, cols });
  if (!coversPair(pair)) return no('this market is not split by contract');
  if (!cols.length) return no('the capture does not name the future under each expiry');
  if (!(spot > 0) || !fin(atMs)) return no('no price or time with the capture');
  const term = p => (INV.has(pair) ? 1 / p : p);
  // each contract's price in pair terms: from the settlement table (one moment for every contract), else the header's own prices
  const px = new Map(), put = (u, p) => { if (p > 0 && !px.has(u)) px.set(u, term(p)); };
  heads.forEach(h => put(h.und, rows.get(h.code)?.fut));
  const us = [...new Set(heads.map(h => h.und))];
  if (us.some(u => !px.has(u))) { px.clear(); heads.forEach(h => put(h.und, h.px)); }
  if (us.some(u => !px.has(u))) return no('the capture does not price every future');
  const left = u => { const t = futureDate(pair, u, atMs); return t == null ? null : (t - atMs) / DAY; };
  const near = us.slice().sort((a, b) => left(a) - left(b));
  const finish = (how, quote, gap, c) => ({ ok: true, how, why: null, quote, stored: basis, carry: c, cols: cols.map(x => ({ ...x, basis: gap(x.und) })) });
  // the daily growth of the gap, in price: from the two nearest futures in the book, else the last capture's
  let rate = null;
  if (near.length > 1) { const d = left(near[1]) - left(near[0]); if (d > 20) rate = (px.get(near[1]) - px.get(near[0])) / d; }
  const own = rate != null ? rate / spot : null; if (rate == null && fin(carry)) rate = carry * spot;
  const keep = own ?? (fin(carry) ? carry : null);
  if (!fin(basis) || basis === 0) return no('the capture stored no futures gap');
  const prev = prevContract(pair, near[0]), prevLeft = prev ? left(prev) : null, prevAlive = fin(prevLeft) && prevLeft > -1;
  if (rate == null) {
    if (near.length === 1 && !prevAlive) { const T = left(near[0]); return finish('only', near[0], () => basis, T >= 20 ? basis / spot / T : keep); }
    return no('the quote may have been on either of two futures');
  }
  const cand = [...(prevAlive ? [prev] : []), ...near].map(u => ({ u, d: Math.abs(basis - rate * left(u)) })).sort((a, b) => a.d - b.d);
  // the stored gap must sit clearly on one contract: well inside half the distance to the next
  if (cand.length > 1 && !(cand[0].d < 0.5 * cand[1].d)) return no('the stored gap does not fit one future');
  const q = cand[0].u, step = u => (px.has(u) && px.has(q) ? px.get(u) - px.get(q) : rate * (left(u) - left(q)));
  return finish('carry', q, u => basis + step(u), keep);
}

/** The largest correction in the book as a share of spot: what the panels test before they say anything. */
export const maxCorrection = (r, basis, spot) => (r?.ok && spot > 0 ? Math.max(0, ...r.cols.map(c => Math.abs((c.basis ?? basis) - basis))) / spot : 0);
/** Plain words for a book: empty when every expiry shares the quote's future. */
export function basisWords(r, basis, spot) {
  if (!r) return '';
  if (!r.ok) return r.why === 'the quote may have been on either of two futures' || r.why === 'the stored gap does not fit one future' ? 'Roll week: the capture does not show which future the price came from, so these levels may be off by the gap between two contracts.' : '';
  if (maxCorrection(r, basis, spot) < 0.0002) return '';
  return `Each expiry is placed with the gap of the future it settles into; the quote was on ${r.quote}.`;
}
