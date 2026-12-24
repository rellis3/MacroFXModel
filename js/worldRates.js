/**
 * World policy rates (plans/DESK_ANALYST_PIPELINE.md §9af): every central bank in the BIS policy-rate dataset
 * (WS_CBPOL, monthly, about 39 banks: the G10 plus Brazil, Mexico, South Africa, Turkey, India, Korea, China,
 * Poland and the rest), keyless from stats.bis.org. It colours the whole world map on the Desk Terminal and gives the
 * rates analyst the global cycle: who is hiking, who is cutting, how far each has moved in 3 and 12 months.
 *
 * The desk's own eight banks keep their daily official series (js/policyRates.js); this is the wider picture and is
 * monthly (the BIS publishes the month's last value with a lag of a few weeks).
 *
 * Pure. Tested in js/worldRates.test.mjs.
 */
import { URLS as OS_URLS } from './core/officialStats.js';   // the BIS address lives in the official-statistics service (core layer 0)
export const WORLD_RATES_URL = start => OS_URLS.bis('WS_CBPOL', 'M.', `startPeriod=${start}&format=csv`);
// The same dataset's DAILY series (owner 26 Nov 2026: the globe said 'as of October'; the monthly file lags a few weeks, the daily one runs to the last few days).
export const WORLD_RATES_DAILY_URL = start => OS_URLS.bis('WS_CBPOL', 'D.', `startPeriod=${start}&format=csv`);

// ISO2 → [ISO 3166 numeric (the world-atlas ids), name, currency]. XM is the euro area: it colours every member.
export const AREAS = {
  AR: ['032', 'Argentina', 'ARS'], AU: ['036', 'Australia', 'AUD'], BR: ['076', 'Brazil', 'BRL'], CA: ['124', 'Canada', 'CAD'], CH: ['756', 'Switzerland', 'CHF'],
  CL: ['152', 'Chile', 'CLP'], CN: ['156', 'China', 'CNY'], CO: ['170', 'Colombia', 'COP'], CZ: ['203', 'Czechia', 'CZK'], DK: ['208', 'Denmark', 'DKK'],
  GB: ['826', 'United Kingdom', 'GBP'], HK: ['344', 'Hong Kong', 'HKD'], HU: ['348', 'Hungary', 'HUF'], ID: ['360', 'Indonesia', 'IDR'], IL: ['376', 'Israel', 'ILS'],
  IN: ['356', 'India', 'INR'], IS: ['352', 'Iceland', 'ISK'], JP: ['392', 'Japan', 'JPY'], KR: ['410', 'South Korea', 'KRW'], KW: ['414', 'Kuwait', 'KWD'],
  MA: ['504', 'Morocco', 'MAD'], MK: ['807', 'North Macedonia', 'MKD'], MX: ['484', 'Mexico', 'MXN'], MY: ['458', 'Malaysia', 'MYR'], NO: ['578', 'Norway', 'NOK'],
  NZ: ['554', 'New Zealand', 'NZD'], PE: ['604', 'Peru', 'PEN'], PH: ['608', 'Philippines', 'PHP'], PL: ['616', 'Poland', 'PLN'], RO: ['642', 'Romania', 'RON'],
  RS: ['688', 'Serbia', 'RSD'], RU: ['643', 'Russia', 'RUB'], SA: ['682', 'Saudi Arabia', 'SAR'], SE: ['752', 'Sweden', 'SEK'], TH: ['764', 'Thailand', 'THB'],
  TR: ['792', 'Turkey', 'TRY'], US: ['840', 'United States', 'USD'], ZA: ['710', 'South Africa', 'ZAR'], XM: [null, 'Euro area', 'EUR'],
};
export const EURO_MEMBERS = ['040', '056', '191', '196', '233', '246', '250', '276', '300', '372', '380', '428', '440', '442', '470', '528', '620', '703', '705', '724'];

function csvRows(text) {
  const rows = [], s = String(text ?? '');
  let i = 0, field = '', row = [], q = false;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
/** BIS SDMX CSV (quoted fields with commas) → { AREA: [{ period, rate }] } sorted by period. */
export function parseCbpol(text, re = /^\d{4}-\d{2}$/) {
  const rows = csvRows(text);
  const head = rows[0] ?? [], A = head.indexOf('REF_AREA'), T = head.indexOf('TIME_PERIOD'), V = head.indexOf('OBS_VALUE');
  if (A < 0 || T < 0 || V < 0) throw new Error('BIS CBPOL CSV: unexpected header');
  const out = {};
  for (const r of rows.slice(1)) { const v = parseFloat(r[V]); if (!r[A] || !re.test(r[T] ?? '') || !Number.isFinite(v)) continue; (out[r[A]] ??= []).push({ period: r[T], rate: v }); }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.period.localeCompare(b.period));
  return out;
}

const back = (period, n) => { const [y, m] = period.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 - n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const at = (series, period) => { let v = null; for (const x of series) { if (x.period <= period) v = x.rate; else break; } return v; };
const r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);

/** BIS daily CSV -> { AREA: [{ period: 'YYYY-MM-DD', rate }] }. */
export const parseCbpolDaily = text => parseCbpol(text, /^\d{4}-\d{2}-\d{2}$/);
/** Lay the daily series over the monthly one: each month the daily file covers takes its last daily value, so the newest month is current to the last published day.
 *  Returns { byArea (monthly, merged), lastDay: { AREA: 'YYYY-MM-DD' } }. */
export function mergeDaily(byArea, daily) {
  const out = {}, lastDay = {};
  for (const area of new Set([...Object.keys(byArea ?? {}), ...Object.keys(daily ?? {})])) {
    const m = new Map((byArea?.[area] ?? []).map(x => [x.period, x.rate]));
    for (const d of daily?.[area] ?? []) { m.set(d.period.slice(0, 7), d.rate); lastDay[area] = d.period; }
    out[area] = [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([period, rate]) => ({ period, rate }));
  }
  return { byArea: out, lastDay };
}

/** The cycle word from the 3- and 12-month changes (pp). */
export const cycleOf = (d3, d12) => (d3 == null ? 'unknown' : d3 >= 0.2 ? 'hiking' : d3 <= -0.2 ? 'cutting' : d12 != null && Math.abs(d12) >= 0.5 ? (d12 > 0 ? 'on hold after hikes' : 'on hold after cuts') : 'on hold');
const summarise = banks => {
  const list = Object.values(banks).filter(b => !b.stale), count = c => list.filter(b => b.cycle === c).length;
  return { banks: list.length, hiking: count('hiking'), cutting: count('cutting'), onHold: list.length - count('hiking') - count('cutting'),
    hikers: list.filter(b => b.cycle === 'hiking').map(b => b.area), cutters: list.filter(b => b.cycle === 'cutting').map(b => b.area) };
};

/** Per bank: the latest rate, its month (and its day when the daily series has it), the change over 3 and 12 months (pp), and the cycle. */
export function worldRates(byArea, { staleMonths = 4, lastDay = {} } = {}) {
  const latestAll = Object.values(byArea).map(s => s.at(-1)?.period).filter(Boolean).sort().at(-1);
  const banks = {};
  for (const [area, s] of Object.entries(byArea)) {
    const meta = AREAS[area]; if (!meta || !s.length) continue;
    const last = s.at(-1), ch3 = at(s, back(last.period, 3)), ch12 = at(s, back(last.period, 12));
    const d3 = ch3 == null ? null : last.rate - ch3, d12 = ch12 == null ? null : last.rate - ch12;
    const cycle = cycleOf(d3, d12);
    banks[area] = { area, iso: meta[0], name: meta[1], ccy: meta[2], rate: last.rate, asOf: last.period, asOfDay: lastDay[area]?.startsWith(last.period) ? lastDay[area] : null, change3m: r2(d3), change12m: r2(d12), cycle,
      stale: latestAll && back(latestAll, staleMonths) > last.period, spark: s.slice(-13).map(x => x.rate) };
  }
  const asOfDay = Object.values(banks).map(b => b.asOfDay).filter(Boolean).sort().at(-1) ?? null;
  return { asOf: latestAll, asOfDay, banks, summary: summarise(banks), source: asOfDay ? 'BIS central bank policy rates (WS_CBPOL), daily to the last published day, monthly history' : 'BIS central bank policy rates (WS_CBPOL), monthly' };
}

/**
 * The BIS series lags a decision by days to weeks (on 2026-12-11 it still had the Fed at 3.875, "on hold", two days after the 9 Dec hike to
 * 4.00-4.25, and the BoC a hike behind). For the desk's own eight banks, a rate from /api/policy-rates (each bank's own series, decisions laid
 * over) dated AFTER the BIS day and different from it replaces the BIS rate: rate, asOfDay, change3m/12m (moved by the same step) and the cycle,
 * marked `official` with the BIS value kept as `bisRate`. rates: { CCY: { rate, asOf } }. Pure; returns a new object.
 */
export const DESK_AREAS = { US: 'USD', XM: 'EUR', GB: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', CH: 'CHF', NZ: 'NZD' };
export function overlayOfficial(wr, rates = {}) {
  if (!wr?.banks) return wr;
  const banks = { ...wr.banks }; let n = 0;
  for (const [area, ccy] of Object.entries(DESK_AREAS)) {
    const b = banks[area], o = rates?.[ccy], r = Number(o?.rate);
    if (!b || !Number.isFinite(r) || !o?.asOf || Math.abs(r - b.rate) < 1e-9) continue;
    const bisDay = b.asOfDay ?? `${b.asOf}-01`;
    if (String(o.asOf).slice(0, 10) <= bisDay) continue;
    const step = r - b.rate, d3 = b.change3m == null ? null : b.change3m + step, d12 = b.change12m == null ? null : b.change12m + step;
    banks[area] = { ...b, rate: r, asOfDay: String(o.asOf).slice(0, 10), change3m: r2(d3), change12m: r2(d12), cycle: cycleOf(d3, d12), bisRate: b.rate, bisAsOfDay: b.asOfDay,
      official: o.source ? `the bank's own series (${o.source}); BIS not yet updated` : 'the bank\'s own series; BIS not yet updated', spark: [...(b.spark ?? []).slice(0, -1), r] };
    n++;
  }
  if (!n) return wr;
  const asOfDay = Object.values(banks).map(b => b.asOfDay).filter(Boolean).sort().at(-1) ?? wr.asOfDay;
  return { ...wr, banks, asOfDay, summary: summarise(banks), overlaid: n, source: `${wr.source}; the desk's eight banks laid over from their own series where newer than BIS` };
}

/** ISO numeric → the bank record (the euro area spread over its members), for the map. */
export function byIsoNumeric(wr) {
  const out = {};
  for (const b of Object.values(wr.banks ?? {})) { if (b.iso) out[b.iso] = b; else if (b.area === 'XM') for (const m of EURO_MEMBERS) out[m] = b; }
  return out;
}

export const WORLD_RATES_KV = 'world_rates_last_v1';
/**
 * Keep the last good answer through a source outage. build() makes a fresh answer (and throws when the source fails); save/load keep it where a restart
 * cannot lose it. When build() fails, the last good answer is returned marked savedCopy (its own fetchedAt kept) with the error in `warning`, and the
 * source is tried again after retryMs. With nothing ever saved, build()'s error is thrown. Returns an async () => answer.
 */
export function lastGood({ build, load, save, ttlMs = 12 * 3600e3, retryMs = 30 * 60e3, now = Date.now }) {
  let data = null, due = 0;
  return async () => {
    if (data && now() < due) return data;
    try {
      data = await build(); due = now() + (data.viaBulk ? retryMs : ttlMs);
      await Promise.resolve(save(data)).catch(() => {});
    } catch (e) {
      data ??= await Promise.resolve(load()).catch(() => null);
      if (!data) throw e;
      data = { ...data, savedCopy: true, warning: e.message }; due = now() + retryMs;
    }
    return data;
  };
}

/** The same dataset as BIS's bulk file, one row per series and one column per month or day: the backup when the API is down. */
export const WORLD_RATES_BULK_URL = 'https://data.bis.org/static/bulk/WS_CBPOL_csv_col.zip';
/** Bulk CSV -> { monthly, daily }, each in parseCbpol's shape, from monthStart ('YYYY-MM') and dayStart ('YYYY-MM-DD'). */
export function parseCbpolBulk(text, { monthStart, dayStart }) {
  const rows = csvRows(String(text ?? '').replace(/^\uFEFF/, '')), head = rows[0] ?? [], F = head.indexOf('FREQ'), A = head.indexOf('REF_AREA');
  const cols = (re, start) => head.map((h, i) => [h, i]).filter(([h]) => re.test(h) && h >= start);
  const want = { M: ['monthly', cols(/^\d{4}-\d{2}$/, monthStart)], D: ['daily', cols(/^\d{4}-\d{2}-\d{2}$/, dayStart)] };
  if (F < 0 || A < 0 || !want.M[1].length) throw new Error('BIS CBPOL bulk CSV: unexpected header');
  const out = { monthly: {}, daily: {} };
  for (const r of rows.slice(1)) {
    const [key, c] = want[r[F]] ?? []; if (!key || !r[A]) continue;
    const series = c.map(([period, i]) => ({ period, rate: parseFloat(r[i]) })).filter(x => Number.isFinite(x.rate)).sort((a, b) => a.period.localeCompare(b.period));
    if (series.length) out[key][r[A]] = series;
  }
  return out;
}

/**
 * The monthly and daily series, from the API, or from the bulk file when the API's monthly pull fails (a failed daily pull alone keeps the monthly answer).
 * getText(url) and getBulkCsv() are the caller's downloads. Returns { byArea, lastDay, viaBulk }. When both fail, the error names both.
 */
export async function bisSeries({ getText, getBulkCsv, now = Date.now() }) {
  const d = new Date(now); d.setUTCMonth(d.getUTCMonth() - 16);
  const monthStart = d.toISOString().slice(0, 7), dayStart = new Date(now - 100 * 86400e3).toISOString().slice(0, 10);
  let monthly, daily = null, viaBulk = false;
  try {
    monthly = parseCbpol(await getText(WORLD_RATES_URL(monthStart)));
    try { daily = parseCbpolDaily(await getText(WORLD_RATES_DAILY_URL(dayStart))); } catch { daily = null; }
  } catch (apiErr) {
    try { ({ monthly, daily } = parseCbpolBulk(await getBulkCsv(), { monthStart, dayStart })); viaBulk = true; }
    catch (e) { throw new Error(`${apiErr.message}; BIS bulk file: ${e.message}`); }
  }
  return { ...(daily ? mergeDaily(monthly, daily) : { byArea: monthly, lastDay: {} }), viaBulk };
}
