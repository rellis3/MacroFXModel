/**
 * Each central bank's policy rate, with its as-of date and source (Desk Terminal; the comparison point for the rate
 * expectations in js/cbExpectations.js).
 *
 * The rate-diff engine's `latestRate` is a 3-month interbank / short rate (the carry leg), not the policy rate. This
 * reads each bank's own published series instead:
 *   USD  FRED DFEDTARU + DFEDTARL      Fed funds target range (daily): `rate` is the MIDPOINT (3.75-4.00 -> 3.875, where the
 *                                      effective rate trades), with `lower` / `upper` beside it. Before 2026-11-27 `rate` was the
 *                                      upper bound, which put USD 12.5bp too high in every rate gap and carry figure.
 *   EUR  FRED ECBDFR                   ECB deposit facility rate (daily)
 *   GBP  BoE IADB IUDBEDR              Bank Rate (daily)
 *   CAD  Bank of Canada Valet V39079   target for the overnight rate (daily)
 *   AUD  RBA statistical table F1      cash rate target (daily)
 *   CHF  SNB data portal snbgwdzid LZ  SNB policy rate
 *   JPY  BoJ data API FM01 STRDCLUCON  uncollateralised overnight call rate (the BoJ's operating target), daily average
 *   NZD  RBNZ decisions                OCR from the latest decision
 * (The OECD central-bank series on FRED stopped updating in 2023 for several of these, so they are not used.)
 *
 * The parsers are pure and tested (js/policyRates.test.mjs); policyRates() takes the fetchers.
 */
import { URLS as OS_URLS } from './core/officialStats.js';

export const SOURCES = {
  USD: { label: 'Fed funds target range, midpoint', fred: 'DFEDTARU', fredLower: 'DFEDTARL' },
  EUR: { label: 'ECB deposit rate', fred: 'ECBDFR' },
  GBP: { label: 'Bank Rate', fred: 'BOE_IUDBEDR' },
  CAD: { label: 'BoC overnight target', url: 'https://www.bankofcanada.ca/valet/observations/V39079/json?recent=5' },
  AUD: { label: 'RBA cash rate target', url: 'https://www.rba.gov.au/statistics/tables/csv/f1-data.csv' },
  CHF: { label: 'SNB policy rate', url: 'https://data.snb.ch/api/cube/snbgwdzid/data/csv/en' },
  JPY: { label: 'BoJ overnight call rate (operating target)', url: null },
  NZD: { label: 'RBNZ OCR' },
};
export const bojUrl = (now = new Date()) => { const d = new Date(now.getTime() - 40 * 864e5); return OS_URLS.bojFm01('STRDCLUCON', `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`); };   // the address lives in the official-statistics service (core layer 0)

const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
/** The latest point of a Map<date, value>. */
export const latest = m => { let best = null; for (const [d, v] of m ?? []) if (Number.isFinite(v) && (!best || d > best.date)) best = { date: d, value: v }; return best; };
/** Bank of Canada Valet JSON. */
export function parseBoc(json) {
  // Valet lists newest first: take the latest date, whatever the order
  const o = (json?.observations ?? []).filter(x => x?.V39079?.v != null && x.V39079.v !== '').sort((a, b) => String(a.d).localeCompare(String(b.d))).at(-1);
  return o ? { date: o.d, value: parseFloat(o.V39079.v) } : null;
}
/** RBA F1 CSV: the "Cash Rate Target" column, last row with a value (dates like 03-Nov-2026). */
export function parseRbaF1(csv) {
  const lines = String(csv ?? '').split(/\r?\n/), head = lines.find(l => /^Title,/.test(l));
  const col = head ? head.split(',').indexOf('Cash Rate Target') : -1; if (col < 1) return null;
  let best = null;
  for (const l of lines) { const c = l.split(','), m = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})$/.exec(c[0]); if (!m || c[col] === '' || c[col] == null) continue; const v = parseFloat(c[col]); const date = `${m[3]}-${MON[m[2]]}-${m[1]}`; if (Number.isFinite(v) && (!best || date > best.date)) best = { date, value: v }; }
  return best;
}
/** SNB data portal CSV ("date";"code";"value"), the policy rate rows (code LZ). */
export function parseSnb(csv, code = 'LZ') {
  let best = null;
  for (const l of String(csv ?? '').split(/\r?\n/)) { const c = l.split(';').map(x => x.replace(/"/g, '')); if (c[1] !== code) continue; const v = parseFloat(c[2]), date = c[0].slice(0, 10); if (Number.isFinite(v) && (!best || date > best.date)) best = { date, value: v }; }
  return best;
}
/** BoJ data API JSON: the last non-empty value. */
export function parseBoj(json) {
  const v = json?.RESULTSET?.[0]?.VALUES; if (!v?.SURVEY_DATES) return null;
  for (let i = v.SURVEY_DATES.length - 1; i >= 0; i--) { const x = v.VALUES[i]; if (x != null && x !== '' && Number.isFinite(+x)) { const d = String(v.SURVEY_DATES[i]); return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, value: +x }; } }
  return null;
}

/**
 * fred(id) → Promise<Map<date, value>>; getText(url) → Promise<string>; getJson(url) → Promise<object>; rbnz() → Promise<{ current }>.
 * Returns { rates: { CCY: { rate, asOf, source } }, errors: { CCY: message } }.
 */
export async function policyRates({ fred, getText, getJson, rbnz, now = new Date() }) {
  const rates = {}, errors = {};
  const put = (c, p, what) => { if (p && Number.isFinite(p.value)) rates[c] = { rate: p.value, asOf: p.date, source: `${SOURCES[c].label} · ${what}` }; else errors[c] = `${what}: no value`; };
  const job = async (c, fn, what) => { try { put(c, await fn(), what); } catch (e) { errors[c] = `${what}: ${e.message}`; } };
  await Promise.all([
    // USD: the target range. The midpoint is the rate (the effective rate trades there); the bounds ride along. A missing lower bound
    // leaves the upper bound as the rate, said in the source, never guessed.
    (async () => {
      try {
        const [hi, lo] = await Promise.all([fred(SOURCES.USD.fred).then(latest), fred(SOURCES.USD.fredLower).then(latest).catch(() => null)]);
        if (!hi || !Number.isFinite(hi.value)) { errors.USD = 'DFEDTARU: no value'; return; }
        if (lo && Number.isFinite(lo.value) && lo.date === hi.date && lo.value < hi.value) {
          rates.USD = { rate: +((hi.value + lo.value) / 2).toFixed(3), lower: lo.value, upper: hi.value, asOf: hi.date, source: `${SOURCES.USD.label} · DFEDTARL-DFEDTARU` };
        } else rates.USD = { rate: hi.value, upper: hi.value, asOf: hi.date, source: 'Fed funds target, upper bound (lower bound not read) · DFEDTARU' };
      } catch (e) { errors.USD = `DFEDTARU: ${e.message}`; }
    })(),
    ...['EUR', 'GBP'].map(c => job(c, async () => latest(await fred(SOURCES[c].fred)), SOURCES[c].fred.replace('BOE_', 'BoE '))),
    job('CAD', async () => parseBoc(await getJson(SOURCES.CAD.url)), 'Bank of Canada Valet'),
    job('AUD', async () => parseRbaF1(await getText(SOURCES.AUD.url)), 'RBA table F1'),
    job('CHF', async () => parseSnb(await getText(SOURCES.CHF.url)), 'SNB data portal'),
    job('JPY', async () => parseBoj(await getJson(bojUrl(now))), 'BoJ data API'),
    job('NZD', async () => { const r = await rbnz(); return Number.isFinite(r?.current?.rate) ? { date: r.current.date, value: r.current.rate } : null; }, 'RBNZ decisions'),
  ]);
  return { rates, errors };
}

/**
 * Each bank's policy rate minus the Fed's, in basis points, worked out here so nothing downstream has to subtract. The analysts read
 * /api/policy-rates through the Desk Pack and did the arithmetic themselves; on 2026-11-27 the ruling said "275bp spread to EUR" (Fed 4.00 -
 * ECB 2.50 is 150; 275 was Fed - BoJ) and "227bp" for CAD (also 150). { CCY: bp } with USD omitted; {} without a Fed rate.
 */
export function spreadsToUsd(rates = {}) {
  const usd = Number(rates?.USD?.rate);
  if (!Number.isFinite(usd)) return {};
  const out = {};
  for (const [c, v] of Object.entries(rates)) { const r = Number(v?.rate); if (c !== 'USD' && Number.isFinite(r)) out[c] = Math.round((r - usd) * 100); }
  return out;
}

/**
 * A decision the published series have not caught up with yet. FRED's Fed range moves the day AFTER an FOMC (the 9 Dec 2026 hike to
 * 4.00-4.25 still read 3.75-4.00 the next morning), and the other banks' series lag by a day or more. The live release tracker
 * (/api/release-reactions `live`) holds the decided rate within minutes. A tracked decision on or after a bank's as-of date, whose
 * rate differs from the series, replaces it, marked `fromDecision` with the series value kept as `seriesRate`. The BoJ series is the
 * call rate (a market rate near the target, not the target), so it is never replaced. Pure; rows: { ccy, event, ms, surprise: { actual } }.
 */
const DECISION_EVENT = /\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|interest rate decision|rate decision)\b/i;
export function withDecisions(rates = {}, rows = [], now = Date.now()) {
  const out = { ...rates };
  const latestBy = {};
  for (const r of rows ?? []) {
    const c = r?.ccy, a = parseFloat(String(r?.surprise?.actual ?? '').replace('%', ''));
    if (!c || c === 'JPY' || !out[c] || !Number.isFinite(a) || !Number.isFinite(r.ms) || r.ms > now || !DECISION_EVENT.test(r.event ?? '')) continue;
    if (c === 'EUR' && !/deposit/i.test(r.event) && /refi|main/i.test(r.event)) continue;   // the ECB series is the deposit rate
    if (!latestBy[c] || r.ms > latestBy[c].ms) latestBy[c] = { ...r, value: a };
  }
  for (const [c, r] of Object.entries(latestBy)) {
    const cur = out[c], day = new Date(r.ms).toISOString().slice(0, 10);
    if (!cur?.asOf || day < cur.asOf) continue;
    const at = new Date(r.ms).toISOString();
    if (c === 'USD') {
      if (Math.abs(r.value - (cur.upper ?? cur.rate)) < 1e-9) continue;
      const step = Number.isFinite(cur.upper) && Number.isFinite(cur.lower) ? cur.upper - cur.lower : 0.25;
      out.USD = { rate: +(r.value - step / 2).toFixed(3), lower: +(r.value - step).toFixed(3), upper: r.value, asOf: day, fromDecision: at, seriesRate: cur.rate, source: `Fed funds target range from the ${day} decision (live release tracker; FRED has not updated yet)` };
    } else {
      if (Math.abs(r.value - cur.rate) < 1e-9) continue;
      out[c] = { rate: r.value, asOf: day, fromDecision: at, seriesRate: cur.rate, source: `${SOURCES[c]?.label ?? c} from the ${day} decision (live release tracker; the published series has not updated yet)` };
    }
  }
  return out;
}
