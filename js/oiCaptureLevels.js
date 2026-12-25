/**
 * ONE STORED CAPTURE READ BACK AS IT STOOD: its own spot, and every level on the gap ("basis") of the future its expiry settles into (js/oiExpiryBasis.js).
 *
 * Why the replays need it. The day-by-day archive (oi_history) is re-written through its day after the live re-basis, so a row saved at 06:45 carries the evening's
 * price and gap; and in a quarterly roll week that gap belongs to another contract. The raw capture (oi_raw_<date>) keeps the capture's own spot, futures and
 * book, so the row is worked out again from it. Read-time only: nothing stored is changed.
 *
 *   buildPlaced(cap, pair, { carry }) the capture through the live build (js/oi.js buildOIEntry), placed -> { inst, r } or { error }
 *   captureRow(row, cap, pair, near)  an archive row with its levels, spot and days to expiry from the capture; rollNote when the capture cannot settle the contract
 *   rollRisk(date, pair, dte)         could this day's book and quote sit on different futures? (so only those days' captures are read)
 */
import { buildOIEntry, oiPlacedByFuture, oiRegimeAtSpot, parseOIMatrix, futuresIsInverted } from './oi.js';
import { expiryBasis, basisWords, coversPair, futureDate } from './oiExpiryBasis.js';

const DAY = 864e5, fin = Number.isFinite;

export async function buildPlaced(cap, pair, { carry = null } = {}) {
  if (!cap?.rawOI) return { error: 'no OI ladder in the capture' };
  const r = expiryBasis({ pair, rawOI: cap.rawOI, rawIVTerm: cap.rawIVTerm || '', basis: cap.basis, spot: cap.spot, atMs: cap.savedAtMs, carry });
  // built on the main expiry's own gap from the start, so its gamma is worked out with the strikes where they belong
  let futures = fin(cap.futures) ? cap.futures : NaN;
  const pi = r.ok ? parseOIMatrix(cap.rawOI)?.primaryExpiry?.index : null, bp = r.cols[pi]?.basis;
  if (fin(bp) && fin(futures)) { const f = cap.spot + bp; futures = futuresIsInverted(pair) ? 1 / f : f; }
  const entry = await buildOIEntry({ pair, rawOI: cap.rawOI, rawChg: cap.rawChg || '', rawVol: cap.rawVol || '', rawIV: cap.rawIV || '', rawIVTerm: cap.rawIVTerm || '',
    dteRaw: fin(cap.dte) ? cap.dte : NaN, spotRaw: fin(cap.spot) ? cap.spot : NaN, futuresRaw: futures, manualFutures: fin(futures), skipLiveQuote: true });
  if (!entry || entry.error || !entry.inst?.spot) return { error: entry?.error || 'the capture did not build' };
  const inst = entry.inst; inst.pair = inst.pair || pair;
  return { inst: oiPlacedByFuture(inst, r), r, note: basisWords(r, cap.basis, cap.spot) };
}

/** Days whose capture must be read again: the two weeks into a quarterly roll, a main expiry beyond the next roll, or a gold expiry on a later future. */
export function rollRisk(date, pair, dte = null) {
  if (!coversPair(pair)) return false;
  const t = Date.parse(`${date}T12:00:00Z`), end = t + (fin(dte) ? dte : 0) * DAY;
  if (pair === 'XAU/USD') return fin(dte) && dte > 35;
  const y = new Date(t).getUTCFullYear();
  for (const [yy, m] of [[y, 'H'], [y, 'M'], [y, 'U'], [y, 'Z'], [y + 1, 'H']]) {
    const roll = futureDate(pair, `X${m}${yy % 10}`, t);
    if (roll == null || t > roll + 2 * DAY) continue;
    return roll - t <= 13 * DAY || end >= roll - DAY;
  }
  return false;
}

/**
 * How fast this market's gap grows per day, read off the captures around a date (the nearest one that shows it, up to 20 days either way): what an FX roll week needs,
 * when the whole book sits on the next future and the price may still be on the old one. readCap(date) -> capture or null; dates: the capture days held.
 */
export async function carryNear(date, pair, { readCap, dates = [] }) {
  const t = Date.parse(date), away = d => Math.abs(Date.parse(d) - t) / DAY;
  for (const d of dates.filter(x => x !== date && away(x) <= 20).sort((a, b) => away(a) - away(b)).slice(0, 14)) {
    const c = await readCap(d).catch(() => null); if (!c?.rawOI) continue;
    const r = expiryBasis({ pair, rawOI: c.rawOI, rawIVTerm: c.rawIVTerm || '', basis: c.basis, spot: c.spot, atMs: c.savedAtMs });
    if (r.ok && fin(r.carry)) return r.carry;
  }
  return null;
}
/** The capture of one day built and placed, asking the days around it only when it cannot settle its contract alone. */
export async function buildPlacedNear(cap, pair, date, { readCap, dates }) {
  const b = await buildPlaced(cap, pair);
  if (b.error || b.r?.ok || !b.note) return b;
  const carry = await carryNear(date, pair, { readCap, dates }).catch(() => null);
  return fin(carry) ? buildPlaced(cap, pair, { carry }) : b;
}

const top = a => (Array.isArray(a) ? a.slice(0, 8).map(w => ({ strike: w.strike, oi: w.oi, chg: w.chg ?? null, tier: w.tier ?? null })) : []);
/** The archive row with its levels as the capture had them. The row comes back unchanged when the capture does not build. */
export async function captureRow(row, cap, pair, near = null) {
  const b = await (near ? buildPlacedNear(cap, pair, near.date, near) : buildPlaced(cap, pair)).catch(() => null); if (!b?.inst) return row;
  const i = b.inst, g = oiRegimeAtSpot(i);
  return { ...row, spot: i.spot, maxPain: i.maxPain, callWall: i.callWall, putWall: i.putWall, callWalls: top(i.callWalls), putWalls: top(i.putWalls), gammaFlip: i.gammaFlip ?? null,
    gexFlips: Array.isArray(i.gexFlips) ? i.gexFlips.filter(f => fin(f?.price)).map(f => ({ price: f.price, dir: f.dir ?? null })) : null, regime: g?.regime ?? row?.regime ?? null,
    primaryDTE: i.dte ?? row?.primaryDTE ?? null, primaryCode: i.primaryExpiry?.code ?? null, primaryExpiryDate: b.r?.cols?.[i.primaryExpiry?.index]?.expiry ?? null, expiryShift: null, rollNote: b.note || null };
}

/** An archive row carrying its own correction (`expiryShift`, written with new captures): the levels moved by it, once. */
export function shiftedRow(row) {
  const s = row?.expiryShift; if (!s) return row;
  const d = s.d, mv = v => (fin(v) && v > 0 ? v + d : v), walls = a => (Array.isArray(a) ? a.map(w => ({ ...w, strike: mv(w.strike) })) : a);
  const out = { ...row, expiryShift: null, rollNote: s.note ?? null, primaryDTE: s.dte ?? row.primaryDTE ?? null };
  if (!fin(d) || !d) return out;
  return { ...out, maxPain: mv(row.maxPain), callWall: mv(row.callWall), putWall: mv(row.putWall), callWalls: walls(row.callWalls), putWalls: walls(row.putWalls), gammaFlip: mv(row.gammaFlip),
    gexFlips: Array.isArray(row.gexFlips) ? row.gexFlips.map(f => ({ ...f, price: mv(f.price) })) : row.gexFlips };
}

/**
 * One market's archive rows ({ date: row }) ready to draw. New rows carry their correction; an older row in a roll window is read again from its capture.
 * readCap(date) -> the raw capture of this market or null · only: dates to look at (default all) · every: re-read every one of them.
 */
export async function placedRows(per, pair, { readCap, only = null, every = false } = {}) {
  const out = { ...per }, dates = Object.keys(per ?? {}).sort();
  for (const d of only ?? Object.keys(per ?? {})) {
    const row = per?.[d]; if (!row) continue;
    out[d] = shiftedRow(row);
    if (!readCap || !(every || (!row.expiryShift && rollRisk(d, pair, row.primaryDTE)))) continue;
    const cap = await readCap(d).catch(() => null); if (!cap?.rawOI) { if (!every) out[d] = { ...out[d], rollNote: 'Roll week: the raw capture is not held, so these levels may be off by the gap between two futures.' }; continue; }
    out[d] = await captureRow(row, cap, pair, { date: d, readCap, dates });
  }
  return out;
}
