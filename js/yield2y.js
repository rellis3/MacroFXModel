// js/yield2y.js — each of the eight currencies' 2-year government yield, daily closes, from the official free sources.
//
// WHY: the bias engine's policy driver reads the laptop's IBKR futures pull (KV cb_rate_futures_v1). When the laptop
// has not pushed for longer than MAX_AGE_DAYS.policy, every currency's policy driver was dropped, and GBP / NZD were
// never covered at all. The 2y government yield is the market's own read of the policy path over the next two years,
// published daily by each central bank or finance ministry, and reachable from the server with no laptop. The bias
// engine uses its change over the last 5 business days as a PROXY for the priced policy change when the futures are
// missing or stale (js/biasEngine.js fillPolicyFallback). The futures stay primary whenever they are fresh.
//
// Stored in KV yield2y_daily_v1 (server.js _y2Build): { generatedAt, byCcy: { CCY: { ok, source, url, points, last,
// error, fetchedAt, lastOkAt } } }. A currency whose fetch fails keeps the points of its last good fetch (real
// published values, with their dates; never filled in) and carries the error. Nothing here invents a value.
//
// Sources (checked from the dev sandbox 2026-11-16; the server's network may differ, the per-currency status says):
//   USD  US Treasury daily par yield curve, the '2 Yr' column (home.treasury.gov, one CSV per year), published the same evening
//        (the 2026-12-21 row was stamped 20:48 UTC that day). It IS FRED DGS2 (H.15 takes the 2-year constant maturity from this
//        file): 83 of 83 common dates to 2026-12-18 were equal to the last decimal. FRED publishes it a day later, so until
//        2026-12-22 the store held the US close two sessions back at London midnight. FRED DGS2 is now the fallback (and fills any
//        date the Treasury file lacks); each build says which one served (`via`).
//   EUR  ECB yield curve YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y (euro-area AAA spot, 2y), csvdata. Published about noon CET the NEXT
//        day, and the API is erratic (the same 48 KB took 0.2 s, 12 s, 29 s and 62 s on 2026-12-22; the 30 s limit timed out that
//        evening): 90 s and one retry now; a failure still keeps the last good points.
//        The unpublished day is ESTIMATED, never spliced: see PROXIES (the Bundesbank's same-day 2y Bund term-structure point).
//   GBP  Bank of England fitted nominal gilt curve (GLC), the 2-year point of the spot curve ('4. spot curve', the 2 years column),
//        from latest-yield-curve-data.zip ('GLC Nominal daily data current month.xlsx', ~190 KB, fetched with If-Modified-Since so
//        it is downloaded once per publication; the Bank publishes each business day's curve by about noon the next business
//        day). History that the current month's file does not hold (a first build, early in a month, or a gap) is read once
//        from the archive glcnominalddata.zip ('GLC Nominal daily data_2025 to present.xlsx', ~1.9 MB by HTTP range, never
//        the 39 MB zip). Until 2026-12-03 this slot held BoE IADB IUDSNPY, which is the 5-YEAR nominal par yield, labelled
//        2y by mistake; the IADB has no 2-year gilt series. Entries now carry `tenor` and `series`, and points from a
//        different series are never mixed in (a failed fetch never falls back to the old 5y points).
//   JPY  Japan MoF jgbcme.csv (this month) + historical/jgbcme_all.csv (to the end of last month), the 2Y column
//   CHF  SNB data portal cube rendoeid (yield and residual maturity of each Confederation bond issue), linearly
//        interpolated to 2 years. The fitted 2y spot cube rendoblid stopped at 2025-07-31; rendoeid is published
//        monthly (early in the month, to the last business day of the previous month), so the CHF proxy is usually
//        older than the policy age budget late in the month and is then dropped by the engine (said in the reason).
//   CAD  Bank of Canada Valet BD.CDN.2YR.DQ.YLD (2y benchmark bond yield)
//   AUD  RBA F2 (FCMYGBAG2D, Australian Government 2 year bond, interpolated)
//   NZD  none. The RBNZ B2 file (hb2-daily.xlsx) was the source, but rbnz.govt.nz answers every automated request with its
//        firewall page (403), so it never arrived; the pull was removed 2026-12-06 (owner). NZD is missing with that reason.
//
// CHECKED 2026-12-22 19:45-19:50 UTC for a same-day or same-evening official source (none of these has one; said in the core's quality):
//   GBP  BoE GLC: next working day about noon (the zip was last modified Fri 2026-12-18 11:45 UTC and still held 12-17 on Tue 12-22).
//        The DMO's daily gilt reference prices sit behind a bot wall (a captcha page for 3 of 4 automated requests): not used.
//   JPY  MoF posted 12-21 at 08:30 Tokyo the next morning (Last-Modified Mon 2026-12-21 23:30:13 UTC on the file holding 12-21). If
//        that hour is fixed in Tokyo time (one observation), it is 23:30 London in winter and 00:30 London in summer time, which
//        is after the 00:05 issue: in summer JPY would be one session short at the issue.
//   CAD  Bank of Canada Valet held 12-21 at 19:45 UTC on 12-22 (14:45 in Ottawa, before that day's close). The hour it posts a
//        day's close was not established here; the late slot takes it if it is posted by 23:40 London.
//   AUD  RBA F2: the file changes about weekly (Last-Modified Fri 2026-12-18 02:45 UTC, data to 12-16). The ASX lists 3y and 10y
//        bond futures only, no 2y. No free daily official 2y found.
//   CHF  SNB rendoeid is published monthly (PublishingDate 2026-12-01 14:30, data to 11-30); the daily spot cubes rendoblid and
//        rendopar stopped at 2025-07-31. No free daily official 2y found.
//   NZD  RBNZ blocks automated access (403); no other official daily 2y.
//
// BUILD SLOTS (London): 05:30, 18:30 and 21:40 (the US close, once the Treasury has posted it; 31 Dec 2026) on weekdays, and 23:40 Sunday to Friday (BUILD_SLOTS, latestDueSlot). The late slot is what
// puts the previous session's US close, and in winter Tokyo's, in the store before the swing book's 00:05 issue.
// Pure parsers are exported for tests (js/yield2y.test.mjs).

export const YIELD2Y_KV = 'yield2y_daily_v1';
export const YIELD2Y_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
// 90 (was 60 to 2026-12-03): the core's readers (the global-yields board/series, the fx-factors 3-month rates momentum, Helix G10) need just over 3 months; the
// 120-day fetch window holds ~85 business days, so 90 keeps all of it. The bias engines read only the last few weeks, so their numbers do not move.
export const KEEP_POINTS = 90;
export const BOE_GLC_ZIP_URL = 'https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/latest-yield-curve-data.zip';
export const BOE_GLC_ARCHIVE_URL = 'https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/glcnominalddata.zip';
import { statFetch, jgbHistory } from './core/officialStats.js';
import { usFetch, URLS as US_URLS } from './core/usOfficial.js';   // the one door to the US official sources (core layer 0): the Treasury's par yield curve
import { fredFetch } from './core/fred.js';   // the one door to FRED (core layer 0): same request, same Response   // the one door to the official statistics sources (core layer 0)
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const MON_NAMES = Object.keys(MON);
const p2 = x => String(x).padStart(2, '0');
const num = s => { const x = parseFloat(String(s ?? '').replace(/"/g, '').trim()); return Number.isFinite(x) ? x : null; };
const isoOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const sortDedupe = pts => { const m = new Map(); for (const p of pts) if (isoOk(p.date) && Number.isFinite(p.value)) m.set(p.date, p.value); return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, value]) => ({ date, value })); };
const csvSplit = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
const lines = t => String(t ?? '').replace(/^﻿/, '').split(/\r?\n/);

// `series` identifies what the points are: stored points are only ever carried forward under the same series.
export const SOURCES = {
  USD: { source: 'US Treasury daily par yield curve, 2y (the series FRED publishes a day later as DGS2)', series: 'FRED:DGS2', tenor: '2y', url: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve' },
  EUR: { source: 'ECB YC SR_2Y (euro-area AAA)', series: 'ECB:YC.SR_2Y', tenor: '2y', url: 'https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y?format=csvdata' },
  GBP: { source: 'BoE GLC nominal spot curve, 2y (fitted gilt curve)', series: 'BOE:GLC_NOMINAL_SPOT_2Y', tenor: '2y', url: BOE_GLC_ZIP_URL },
  JPY: { source: 'Japan MoF JGB 2Y', series: 'MOF:JGBCME_2Y', tenor: '2y', url: 'https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/jgbcme.csv' },
  CHF: { source: 'SNB rendoeid (Confederation bonds, interpolated 2y)', series: 'SNB:RENDOEID_2Y', tenor: '2y', url: 'https://data.snb.ch/api/cube/rendoeid/data/csv/en' },
  CAD: { source: 'BoC Valet BD.CDN.2YR.DQ.YLD', series: 'BOC:BD.CDN.2YR.DQ.YLD', tenor: '2y', url: 'https://www.bankofcanada.ca/valet/observations/BD.CDN.2YR.DQ.YLD/json' },
  AUD: { source: 'RBA F2 FCMYGBAG2D', series: 'RBA:FCMYGBAG2D', tenor: '2y', url: 'https://www.rba.gov.au/statistics/tables/csv/f2-data.csv' },
  NZD: { source: 'none (RBNZ blocks automated access)', series: 'RBNZ:B2_2Y', tenor: '2y', url: null },
};
/**
 * Same-day series used ONLY to estimate an official series' unpublished days from their day-on-day CHANGE (never as a level: a
 * different object sits at a different level; the 2y Bund point ran 4.5 bp above the euro AAA curve on average, -6 to +10 bp, over
 * 2026-08-20 to 12-21). The points are stored beside the official ones (byCcy[CCY].proxy), never mixed into them.
 *   EUR  Bundesbank term structure of listed Federal securities (Svensson), residual maturity 2 years, daily, 2 decimals. The value
 *        for day D is posted on D itself (2026-12-22's at 13:57 that day), so it is a midday read and the ECB's is the close: on 87
 *        daily changes to 2026-12-21 the official change = 0.64 x the Bund change, R2 0.40. An estimate, shown with its fit.
 */
export const PROXIES = {
  EUR: { source: 'Bundesbank 2y Bund term-structure point (BBSIS, Svensson, daily)', series: 'BBK:BBSIS.ZST.R02XX', url: 'https://api.statistiken.bundesbank.de/rest/data/BBSIS/D.I.ZST.ZI.EUR.S1311.B.A604.R02XX.R.A.A._Z._Z.A?format=csv&lang=en' },
};
/** The series a stored entry holds: its `series`, or for entries written before 2026-12-03 (no `series`), read from the label (GBP was IUDSNPY, the 5y). */
export const storedSeries = (ccy, e) => e?.series ?? (ccy === 'GBP' && /IUDSNPY/.test(String(e?.source ?? '')) ? 'BOE:IUDSNPY' : SOURCES[ccy]?.series ?? null);

// ── parsers (pure) ──────────────────────────────────────────────────────────────────────────────────────────────
/** ECB csvdata: header row with TIME_PERIOD and OBS_VALUE. */
export function parseEcbCsv(text) {
  const ls = lines(text).filter(Boolean); if (!ls.length) return [];
  const h = csvSplit(ls[0]), it = h.indexOf('TIME_PERIOD'), iv = h.indexOf('OBS_VALUE');
  if (it < 0 || iv < 0) throw new Error('ECB: no TIME_PERIOD / OBS_VALUE header');
  return sortDedupe(ls.slice(1).map(l => { const c = csvSplit(l); return { date: c[it], value: num(c[iv]) }; }));
}
/** US Treasury daily par yield curve CSV: a 'Date,"1 Mo",...,"2 Yr",...' header, then '12/21/2026,4.31,...' (month/day/year, newest first). */
export function parseTreasuryCsv(text, col = '2 Yr') {
  const ls = lines(text).filter(Boolean); if (!ls.length) return [];
  const h = csvSplit(ls[0]), ix = h.indexOf(col);
  if (h[0] !== 'Date' || ix < 0) throw new Error(`Treasury: no Date / ${col} header`);
  return sortDedupe(ls.slice(1).map(l => {
    const c = csvSplit(l), m = String(c[0] ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? { date: `${m[3]}-${p2(m[1])}-${p2(m[2])}`, value: num(c[ix]) } : null;
  }).filter(Boolean));
}
/** Bundesbank time-series CSV: metadata rows, then '2026-12-22,3.06,' per day; '.' = no value (weekends, holidays). */
export function parseBundesbankCsv(text) {
  const rows = lines(text).map(l => csvSplit(l)).filter(c => isoOk(c[0]));
  if (!rows.length) throw new Error('Bundesbank: no dated rows');
  return sortDedupe(rows.map(c => ({ date: c[0], value: c[1] === '.' ? null : num(c[1]) })));
}
/** BoE IADB CSV ("DATE,IUDSNPY" then "02 Jan 2025,4.75"). */
export function parseIadbCsv(text) {
  return sortDedupe(lines(text).slice(1).map(l => {
    const [dt, v] = l.split(','); const m = String(dt ?? '').trim().match(/^(\d{2}) (\w{3}) (\d{4})$/);
    return m && MON[m[2]] ? { date: `${m[3]}-${MON[m[2]]}-${m[1]}`, value: num(v) } : null;
  }).filter(Boolean));
}
/** MoF jgbcme(_all).csv: a "Date,1Y,2Y,..." header row, then "2026/11/2,1.671,1.88,...". "-" means no value. */
export function parseMofCsv(text) {
  const ls = lines(text), hi = ls.findIndex(l => /^Date,/i.test(l.trim()));
  if (hi < 0) throw new Error('MoF: no Date header');
  const ix = csvSplit(ls[hi]).indexOf('2Y'); if (ix < 0) throw new Error('MoF: no 2Y column');
  return sortDedupe(ls.slice(hi + 1).map(l => {
    const c = csvSplit(l), m = String(c[0] ?? '').match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    return m ? { date: `${m[1]}-${p2(m[2])}-${p2(m[3])}`, value: num(c[ix]) } : null;
  }).filter(Boolean));
}
/**
 * SNB rendoeid ("Date";"d0";"d1";"Value", d1 = R1 yield to maturity | LZ residual maturity in years): per date, the
 * yield at 2 years by linear interpolation between the nearest issues either side (each within 0.25..4 years).
 */
export function parseSnbRendoeid(text, target = 2) {
  const by = new Map();
  for (const l of lines(text)) {
    const c = l.split(';').map(s => s.replace(/"/g, '').trim());
    if (c.length < 4 || !isoOk(c[0])) continue;
    const v = num(c[3]); if (v == null) continue;
    const d = by.get(c[0]) ?? new Map(); by.set(c[0], d);
    const b = d.get(c[1]) ?? {}; d.set(c[1], b);
    if (c[2] === 'R1') b.y = v; else if (c[2] === 'LZ') b.m = v;
  }
  const out = [];
  for (const [date, bonds] of by) {
    const xs = [...bonds.values()].filter(b => Number.isFinite(b.y) && Number.isFinite(b.m));
    const lo = xs.filter(b => b.m <= target && b.m >= 0.25).sort((a, b) => b.m - a.m)[0];
    const hi = xs.filter(b => b.m >= target && b.m <= 4).sort((a, b) => a.m - b.m)[0];
    if (!lo || !hi) continue;
    const value = hi.m === lo.m ? lo.y : lo.y + (hi.y - lo.y) * (target - lo.m) / (hi.m - lo.m);
    out.push({ date, value: Math.round(value * 10000) / 10000 });
  }
  return sortDedupe(out);
}
/** Bank of Canada Valet JSON. */
export function parseValetJson(json, series = 'BD.CDN.2YR.DQ.YLD') {
  const obs = json?.observations; if (!Array.isArray(obs)) throw new Error('Valet: no observations');
  return sortDedupe(obs.map(o => ({ date: o.d, value: num(o?.[series]?.v) })));
}
/** RBA F2 CSV: metadata rows, a "Series ID" row naming FCMYGBAG2D, then "13-Nov-2026,4.748,...". */
export function parseRbaF2(text, id = 'FCMYGBAG2D') {
  const ls = lines(text), si = ls.findIndex(l => /^Series ID,/.test(l));
  if (si < 0) throw new Error('RBA F2: no Series ID row');
  const ix = csvSplit(ls[si]).indexOf(id); if (ix < 0) throw new Error(`RBA F2: no ${id} column`);
  return sortDedupe(ls.slice(si + 1).map(l => {
    const c = csvSplit(l), m = String(c[0] ?? '').match(/^(\d{1,2})-(\w{3})-(\d{4})$/);
    return m && MON[m[2]] ? { date: `${m[3]}-${MON[m[2]]}-${p2(m[1])}`, value: num(c[ix]) } : null;
  }).filter(Boolean));
}
/** FRED fredgraph.csv ("observation_date,DGS2" then "2026-10-01,4.78"; blank = no value). */
export function parseFredGraphCsv(text) {
  return sortDedupe(lines(text).slice(1).map(l => { const [d, v] = l.split(','); return { date: String(d ?? '').trim(), value: v?.trim() ? num(v) : null }; }));
}
const excelDate = v => {
  if (v instanceof Date && Number.isFinite(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;   // NZ day-first
  m = s.match(/^(\d{1,2})[ -](\w{3})[ -](\d{4})$/); if (m && MON[m[2]]) return `${m[3]}-${MON[m[2]]}-${p2(m[1])}`;
  return null;
};
/**
 * BoE GLC nominal workbook, sheet '4. spot curve' as rows (sheet_to_json header:1, raw:true): a 'years:' header row
 * (0.5, 1, 1.5, 2, ...), then one row per business day with an Excel serial date in column A. The value at `tenor` years.
 * Blank cells (holidays, the 'Refresh' row) are skipped, never filled.
 */
export function parseGlcSpotRows(rows, tenor = 2) {
  const hi = (rows ?? []).findIndex(r => /^years/i.test(String(r?.[0] ?? '').trim()));
  if (hi < 0) throw new Error('BoE GLC: no "years:" header row');
  const col = rows[hi].findIndex((v, j) => j > 0 && typeof v === 'number' && Math.abs(v - tenor) < 1e-6);
  if (col < 0) throw new Error(`BoE GLC: no ${tenor} years column`);
  return sortDedupe(rows.slice(hi + 1).map(r => {
    const a = r?.[0], v = r?.[col];
    if (!(typeof a === 'number' || a instanceof Date) || typeof v !== 'number') return null;
    return { date: excelDate(a), value: Math.round(v * 10000) / 10000 };
  }).filter(p => p && p.date));
}
/** The spot-curve sheet name ('4. spot curve', not the short end). */
export const pickGlcSpotSheet = names => names.find(n => /spot curve/i.test(n) && !/short/i.test(n)) ?? null;
/** Rows of the spot-curve sheet of a GLC nominal workbook; only that sheet is parsed (the 2025-to-present workbook is 1.9 MB). */
async function glcRows(buf, loadXlsx) {
  const X = await loadXlsx(), XL = X.default ?? X;
  const name = pickGlcSpotSheet(XL.read(buf, { type: 'buffer', bookSheets: true }).SheetNames);
  if (!name) throw new Error('BoE GLC workbook: no spot curve sheet');
  return XL.utils.sheet_to_json(XL.read(buf, { type: 'buffer', sheets: [name] }).Sheets[name], { header: 1, raw: true, defval: null });
}
/** True when the last `n` points hold a calendar gap longer than `maxDays` (a missed stretch the current month's file cannot fill). */
const hasGap = (pts, n = 30, maxDays = 7) => { const t = pts.slice(-n); for (let i = 1; i < t.length; i++) if ((Date.parse(t[i].date) - Date.parse(t[i - 1].date)) / 864e5 > maxDays) return true; return false; };

/**
 * UK 2y: the Bank of England's fitted nominal spot curve at 2 years. `prev` is the stored GBP entry (same series only):
 * its points are kept and merged, and its zipLastModified makes the daily file a 304 when nothing new is published.
 * The archive's 2025-to-present workbook is read by range only when the held points are too few (< 30) or hold a gap
 * longer than 7 days; at most once per UTC day (prev.archiveTriedOn).
 * Returns { points, zipLastModified, notModified, archive: { triedOn, points, bytes, error } | null }.
 */
export async function fetchUk2y({ fetchImpl = fetch, loadXlsx = () => import('xlsx'), readEntry = null, readRemoteEntry = null, now = Date.now(), from, prev = null } = {}) {
  const Z = (!readEntry || !readRemoteEntry) ? await import('./zipRead.js') : null;
  const rdEntry = readEntry ?? Z.readEntry, rdRemote = readRemoteEntry ?? Z.readRemoteEntry;
  const held = (prev?.points ?? []).filter(p => isoOk(p?.date) && Number.isFinite(p?.value));
  const ims = held.length >= 6 ? (prev?.zipLastModified ?? null) : null;
  const r = await fetchImpl(BOE_GLC_ZIP_URL, { headers: { 'User-Agent': BROWSER_UA, ...(ims ? { 'If-Modified-Since': ims } : {}) }, redirect: 'follow', signal: AbortSignal.timeout(45_000) });
  let cur = [], notModified = false, zipLastModified = prev?.zipLastModified ?? null;
  if (r.status === 304) notModified = true;
  else {
    if (!r.ok) throw new Error(`BoE GLC zip: HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 1000 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('BoE GLC zip: the answer was not a zip file');
    cur = parseGlcSpotRows(await glcRows(rdEntry(buf, /^GLC Nominal daily data current month/i).data, loadXlsx));
    zipLastModified = r.headers?.get?.('last-modified') ?? null;
  }
  let pts = sortDedupe([...held, ...cur]);
  let archive = null;
  const today = ymd(now);
  if ((pts.length < 30 || hasGap(pts)) && prev?.archiveTriedOn !== today) {
    archive = { triedOn: today, points: 0, bytes: 0, error: null };
    try {
      const got = await rdRemote(BOE_GLC_ARCHIVE_URL, /^GLC Nominal daily data.*present/i, { fetchImpl, headers: { 'User-Agent': BROWSER_UA } });
      const a = parseGlcSpotRows(await glcRows(got.data, loadXlsx)).filter(p => !from || p.date >= from);
      archive.points = a.length; archive.bytes = got.bytesFetched ?? null;
      pts = sortDedupe([...a, ...pts]);
    } catch (e) { archive.error = String(e?.message ?? e).slice(0, 200); }
  }
  if (!pts.length) throw new Error(archive?.error ? `BoE GLC: no points (archive: ${archive.error})` : 'BoE GLC: no points');
  return { points: pts, zipLastModified, notModified, archive };
}

/** The 2y change over the last 5 observations (business days) dated before `beforeDate` (YYYY-MM-DD), in bp. */
/**
 * CORE BRAIN readers (2026-12-03): one currency's 2y series from the store (the payload of KV yield2y_daily_v1), ascending [{date, value}].
 * `older`: the SAME issuer series from another pull (e.g. the world board's FRED DGS2), used ONLY for dates before the store's first point, so a
 * reader that needs more history than KEEP_POINTS keeps it. Never mixed inside the store's window. No store points -> [] (no fallback).
 */
export function y2Series(store, ccy, { older = null } = {}) {
  const clean = a => sortDedupe((Array.isArray(a) ? a : []).filter(p => p && p.value != null && p.value !== '').map(p => ({ date: String(p.date ?? ''), value: Number(p.value) })));
  const pts = clean(store?.byCcy?.[ccy]?.points);
  if (!pts.length) return [];
  return [...clean(older).filter(p => p.date < pts[0].date), ...pts];
}

export function yieldWeekChange(points, beforeDate, { maxSpanDays = 12 } = {}) {
  const pts = (points ?? []).filter(p => p && isoOk(p.date) && Number.isFinite(p.value) && (!beforeDate || p.date < beforeDate));
  if (pts.length < 6) return { ok: false, why: `only ${pts.length} daily 2y points` };
  const last = pts.at(-1), prev = pts.at(-6), span = (Date.parse(last.date) - Date.parse(prev.date)) / 864e5;
  if (span > maxSpanDays) return { ok: false, why: `gap in the 2y series (${prev.date} to ${last.date})` };
  return { ok: true, weekBp: Math.round((last.value - prev.value) * 1000) / 10, level: last.value, date: last.date, fromDate: prev.date };
}

// ── fetchers ────────────────────────────────────────────────────────────────────────────────────────────────────
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
async function getText(fetchImpl, url, { ua = BROWSER_UA, accept, ms = 30_000 } = {}) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': ua, ...(accept ? { Accept: accept } : {}) }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
  if (!r.ok) { const body = await r.text().catch(() => ''); throw new Error(`HTTP ${r.status}${/Website unavailable|access to the Reserve Bank/i.test(body) ? ' (RBNZ firewall block page)' : ''}`); }
  return r;
}
// The central banks' and MoF files through the one door (js/core/officialStats.js, core layer 0): the same headers, timeout and error text as getText.
const getStat = (fetchImpl, url, { ua = BROWSER_UA, accept, ms = 30_000, as = 'text' } = {}) => statFetch(url, { as, timeoutMs: ms,
  headers: { 'User-Agent': ua, ...(accept ? { Accept: accept } : {}) }, fetchImpl: fetchImpl === fetch ? undefined : fetchImpl,
  label: (s, _u, body) => `HTTP ${s}${/Website unavailable|access to the Reserve Bank/i.test(body) ? ' (RBNZ firewall block page)' : ''}` });

/**
 * US 2y: the Treasury's own daily par yield curve first (posted the same evening), FRED DGS2 as the fallback and for any date the
 * Treasury files lack (the same series, a day later). Returns { points, via: 'treasury' | 'treasury+fred' | 'fred', treasuryError, fredError }.
 * Throws only when both fail.
 */
export async function fetchUsd2y({ fetchImpl = fetch, fredObs = null, now = Date.now(), days = 120 } = {}) {
  const from = ymd(now - days * 864e5), y0 = Number(from.slice(0, 4)), y1 = Number(ymd(now).slice(0, 4));
  const err = e => String(e?.message ?? e).slice(0, 140);
  let ust = null, treasuryError = null, fr = null, fredError = null;
  try {
    const years = y0 === y1 ? [y1] : [y0, y1], get = y => () => getUs(fetchImpl, US_URLS.treasuryParCurve(y), { accept: 'text/csv' });
    ust = sortDedupe((await Promise.all(years.map(y => get(y)().catch(get(y))))).flatMap(t => parseTreasuryCsv(t))).filter(p => p.date >= from);
    if (!ust.length) throw new Error('no 2 Yr rows in the window');
  } catch (e) { ust = null; treasuryError = err(e); }
  const fresh = ust && (now - Date.parse(`${ust.at(-1).date}T00:00:00Z`)) / 864e5 <= 5;
  if (!ust || !fresh || ust.length < 60) {   // FRED only when the Treasury pull failed, is days behind, or is short of the window
    try {
      if (fredObs) fr = sortDedupe([...(await fredObs('DGS2', from))].map(([date, value]) => ({ date, value })));
      else { const u = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2&cosd=${from}`, get = () => getText(fetchImpl === fetch ? fredFetch : fetchImpl, u, { ua: 'MacroFXDashboard/1.0' });
        fr = parseFredGraphCsv(await (await get().catch(get)).text()); }   // one retry: fredgraph drops connections now and then
    } catch (e) { fr = null; fredError = err(e); }
  }
  if (!ust && !fr) throw new Error(`Treasury: ${treasuryError}; FRED: ${fredError}`);
  return { points: sortDedupe([...(fr ?? []), ...(ust ?? [])]), via: ust && fr ? 'treasury+fred' : ust ? 'treasury' : 'fred', treasuryError, fredError };   // the Treasury's value wins a shared date
}
/** A PROXIES series since ~`days` calendar days ago (for the change-based estimate only). */
export async function fetchProxy2y(ccy, { fetchImpl = fetch, now = Date.now(), days = 120 } = {}) {
  const from = ymd(now - days * 864e5);
  if (ccy === 'EUR') { const get = () => getStat(fetchImpl, `${PROXIES.EUR.url}&startPeriod=${from}`, { accept: 'text/csv', ms: 45_000 }); return parseBundesbankCsv(await get().catch(get)); }
  throw new Error(`no proxy series for ${ccy}`);
}
/**
 * A proxy yield series as the daily "bars" the swing book's nowcastY2 reads (js/core/swingBook.js: it fits the official yield's daily
 * change on the proxy's daily log price change and applies the fitted change to the unpublished days). c = exp(-yield / 100), so one
 * log-price step = minus one hundredth of the yield step and the fit is the plain regression of official change on proxy change.
 */
export const proxyBars = points => sortDedupe((points ?? []).map(p => ({ date: String(p?.date ?? ''), value: Number(p?.value) }))).map(p => ({ date: p.date, c: Math.exp(-p.value / 100), complete: true }));

/**
 * The build slots, London time: 05:30 (before the 07:00 issue), 18:30 (the European prints) and 23:40 (the US close of that evening,
 * posted about 20:50 UTC, and in winter Tokyo's 08:30 posting of the day before) on weekdays; on Sunday the late slot only, so Monday's 00:05
 * issue has what was posted over the weekend. Saturday has none.
 */
export const BUILD_SLOTS = [[5, 30], [18, 30], [21, 40], [23, 40]];
const dowOf = date => new Date(`${date}T12:00:00Z`).getUTCDay();
export const slotsOn = date => { const d = dowOf(date); return d === 6 ? [] : d === 0 ? [BUILD_SLOTS.at(-1)] : BUILD_SLOTS; };
/**
 * The newest build slot at or before `now` (ms), looking at today's and yesterday's London dates, or null. `londonDate(ms)` -> 'YYYY-MM-DD'
 * and `londonMs(date, h, m)` -> ms are the server's London-clock helpers. A store built before this time owes a build (server.js _y2Tick):
 * after midnight the previous evening's late slot is still owed, so a missed 23:40 is caught up before the 00:05 issue reads the store.
 */
export function latestDueSlot(now, londonDate, londonMs) {
  const today = londonDate(now), yday = new Date(Date.parse(`${today}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
  const due = [yday, today].flatMap(d => slotsOn(d).map(([h, m]) => londonMs(d, h, m))).filter(t => Number.isFinite(t) && t <= now);
  return due.length ? Math.max(...due) : null;
}

/**
 * A store whose US yield came from the fallback (the Treasury's own file failed) owes another build an hour later, whatever the slot: on 1 Jan 2027 a fixed source still left every US yield
 * a day old until 18:30, because the whole curve waits for this store's newest day (server.js _ustBefore).
 */
export function owesRetry(store, now, { gapMs = 55 * 60_000 } = {}) {
  const at = Date.parse(store?.generatedAt ?? ''), us = store?.byCcy?.USD;
  return Number.isFinite(at) && now - at >= gapMs && !!us && (us.ok === false || us.via === 'fred');
}

const getUs = (fetchImpl, url, { accept, ms = 45_000 } = {}) => usFetch(url, { as: 'text', timeoutMs: ms, headers: { 'User-Agent': BROWSER_UA, ...(accept ? { Accept: accept } : {}) },
  fetchImpl: fetchImpl === fetch ? undefined : fetchImpl, label: s => `HTTP ${s}` });

/**
 * One currency's daily 2y closes since ~`days` calendar days ago. `fredObs(id, fromIso)` -> Map(date -> value) is the
 * server's FRED helper (fetchFredObservations with FRED_KEY); without it, FRED's public fredgraph.csv is used.
 * `loadXlsx()` -> the xlsx module (NZD only).
 */
export async function fetchYield2y(ccy, { fetchImpl = fetch, fredObs = null, loadXlsx = () => import('xlsx'), now = Date.now(), days = 120 } = {}) {
  const from = ymd(now - days * 864e5);
  switch (ccy) {
    case 'USD': return (await fetchUsd2y({ fetchImpl, fredObs, now, days })).points;
    case 'EUR': {   // 90 s and one retry: the ECB API took 0.2 to 62 s for this file on 2026-12-22 and the old 30 s limit timed out that evening
      const get = () => getStat(fetchImpl, `${SOURCES.EUR.url}&startPeriod=${from}`, { accept: 'text/csv', ms: 90_000 });
      return parseEcbCsv(await get().catch(get));
    }
    // GBP: the BoE fitted nominal spot curve at 2y (history from 2025-01 at most: the archive's 2025-to-present workbook)
    case 'GBP': return (await fetchUk2y({ fetchImpl, loadXlsx, now, from })).points.filter(p => p.date >= from);
    case 'JPY': {
      // this month's file, plus the all-history file only when this month has too few days
      const cur = parseMofCsv(await getStat(fetchImpl, SOURCES.JPY.url));
      if (cur.length >= 25) return cur;
      const all = parseMofCsv(await jgbHistory({ timeoutMs: 60_000, headers: { 'User-Agent': BROWSER_UA }, fetchImpl: fetchImpl === fetch ? undefined : fetchImpl, label: s => `HTTP ${s}` }));
      return sortDedupe([...all.filter(p => p.date >= from), ...cur]);
    }
    case 'CHF': return parseSnbRendoeid(await getStat(fetchImpl, `${SOURCES.CHF.url}?fromDate=${from}`));
    case 'CAD': return parseValetJson(await getStat(fetchImpl, `${SOURCES.CAD.url}?start_date=${from}`, { accept: 'application/json', as: 'json' }));
    case 'AUD': return parseRbaF2(await getStat(fetchImpl, SOURCES.AUD.url)).filter(p => p.date >= from);
    // no NZD pull (owner, 2026-12-06): RBNZ answers every automated request with its firewall page, so the B2 file never arrived; NZD stays missing
    case 'NZD': throw new Error('no source: RBNZ blocks automated access to its statistics files (pull removed 2026-12-06)');
    default: throw new Error(`unknown currency ${ccy}`);
  }
}

/**
 * All eight, merged onto the previous payload: a failed currency keeps its last good points (with lastOkAt) and
 * carries the error. Never throws.
 */
export async function buildYield2yPayload(prev, opts = {}) {
  const now = opts.now ?? Date.now(), byCcy = {};
  await Promise.all(YIELD2Y_CCYS.map(async c => {
    const raw = prev?.byCcy?.[c], old = storedSeries(c, raw) === SOURCES[c].series ? raw : null;   // another series' points are never carried forward
    const meta = { source: SOURCES[c].source, series: SOURCES[c].series, tenor: SOURCES[c].tenor, url: SOURCES[c].url, fetchedAt: new Date(now).toISOString() };
    let extra = {};
    // the same-day series for the change-based estimate (PROXIES): fetched beside the official one, kept on a failure, never mixed into `points`
    const proxyP = PROXIES[c] ? (async () => {
      const pm = { source: PROXIES[c].source, series: PROXIES[c].series, url: PROXIES[c].url, fetchedAt: meta.fetchedAt }, po = raw?.proxy?.series === PROXIES[c].series ? raw.proxy : null;
      try {
        const pts = (await fetchProxy2y(c, { ...opts, now })).filter(p => p.date <= ymd(now)).slice(-KEEP_POINTS - 10);
        if (!pts.length) throw new Error('no observations in the window');
        return { ok: true, ...pm, points: pts, last: pts.at(-1), lastOkAt: pm.fetchedAt, error: null };
      } catch (e) { const err = String(e?.message ?? e).slice(0, 300); return po?.points?.length ? { ...po, ...pm, ok: false, error: err } : { ok: false, ...pm, points: [], last: null, lastOkAt: null, error: err }; }
    })() : null;
    try {
      let got;
      if (c === 'USD') {
        const u = await fetchUsd2y({ ...opts, now });
        got = u.points;
        extra = { via: u.via, ...(u.via === 'fred' ? { source: `FRED DGS2${opts.fredObs ? '' : ' (fredgraph.csv)'}: the Treasury file failed (${u.treasuryError}), so the newest print can be a day behind` } : {}),
          ...(u.treasuryError ? { treasuryError: u.treasuryError } : {}), ...(u.fredError ? { fredError: u.fredError } : {}) };
      } else if (c === 'GBP') {
        const u = await fetchUk2y({ ...opts, now, from: ymd(now - (opts.days ?? 120) * 864e5), prev: old });
        got = u.points;
        extra = { zipLastModified: u.zipLastModified, notModified: u.notModified, archiveTriedOn: u.archive?.triedOn ?? old?.archiveTriedOn ?? null, archive: u.archive ?? old?.archive ?? null };
      } else got = await fetchYield2y(c, { ...opts, now });
      // NEVER BACKWARDS (owner, 2027-01-01: "when markets are closed does it not hold the snapshot of data from market close?"): a backup source that runs a day behind must not
      // replace a newer official figure already held. Newer held days are put back on the end; kept = how many.
      const fresh = got.filter(p => p.date <= ymd(now)), newest = fresh.at(-1)?.date ?? '', held = newest ? (old?.points ?? []).filter(p => p.date > newest && p.date <= ymd(now)) : [], pts = [...fresh, ...held].slice(-KEEP_POINTS);
      if (held.length) extra = { ...extra, kept: held.length, ...(extra.source ? { source: `${extra.source}; the newer official figure already held is kept` } : {}) };
      if (!pts.length) throw new Error('no observations in the window');
      byCcy[c] = { ok: true, ...meta, ...extra, points: pts, last: pts.at(-1), lastOkAt: meta.fetchedAt, error: null };
    } catch (e) {
      const err = String(e?.message ?? e).slice(0, 300);
      byCcy[c] = old?.points?.length ? { ...old, ...meta, ok: false, error: err } : { ok: false, ...meta, points: [], last: null, lastOkAt: null, error: err, ...(raw && !old ? { replaced: storedSeries(c, raw) } : {}) };
    }
    if (proxyP) byCcy[c].proxy = await proxyP;
  }));
  return { version: 1, generatedAt: new Date(now).toISOString(), byCcy };
}
