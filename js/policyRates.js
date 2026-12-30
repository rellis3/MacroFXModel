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
 *   JPY  BIS WS_CBPOL D.JP              the BoJ's target for the overnight call rate ("around 1.25%"). The BoJ data API FM01 STRDCLUCON
 *                                      (the call rate's daily average, a market rate ~2bp under the target) rides along as `overnight`.
 *                                      Until 2026-12-12 `rate` WAS the call rate (1.232 for a 1.25 target), and the pricing core then took
 *                                      another 2bp off it as the overnight spread: BoJ hike odds read ~72% where 1.25 gives ~64%. BIS lags
 *                                      a decision by a week or two, so a newer call rate that rounds to a different 25bp step wins, said so.
 *   NZD  RBNZ decisions                OCR from the latest decision; when that fails (the RBNZ site returns 403 to the server), BIS WS_CBPOL
 *                                      D.NZ, which lags 1-2 weeks, said in the source.
 * (The OECD central-bank series on FRED stopped updating in 2023 for several of these, so they are not used.)
 *
 * The parsers are pure and tested (js/policyRates.test.mjs); policyRates() takes the fetchers.
 */
import { URLS as OS_URLS } from './core/officialStats.js';
import { parseCbpolDaily } from './worldRates.js';
import * as Q from './core/quality.js';

export const SOURCES = {
  USD: { label: 'Fed funds target range, midpoint', fred: 'DFEDTARU', fredLower: 'DFEDTARL' },
  EUR: { label: 'ECB deposit rate', fred: 'ECBDFR' },
  GBP: { label: 'Bank Rate', fred: 'BOE_IUDBEDR' },
  CAD: { label: 'BoC overnight target', url: 'https://www.bankofcanada.ca/valet/observations/V39079/json?recent=5' },
  AUD: { label: 'RBA cash rate target', url: 'https://www.rba.gov.au/statistics/tables/csv/f1-data.csv' },
  CHF: { label: 'SNB policy rate', url: 'https://data.snb.ch/api/cube/snbgwdzid/data/csv/en' },
  JPY: { label: 'BoJ policy target (uncollateralised overnight call rate guideline)', url: null },
  NZD: { label: 'RBNZ OCR' },
};
/** BIS central-bank policy rates, daily, for the two banks whose own series is not the target (JPY) or is not reachable (NZD). */
export const bisPolicyUrl = (now = new Date()) => OS_URLS.bis('WS_CBPOL', 'D.JP+NZ', `startPeriod=${new Date(now.getTime() - 60 * 864e5).toISOString().slice(0, 10)}&format=csv`);
/** The last value per area of a BIS WS_CBPOL daily CSV: { JP: { date, value }, NZ: ... }. */
export function parseBisDaily(text) {
  const out = {};
  for (const [area, rows] of Object.entries(parseCbpolDaily(text))) { const x = rows.at(-1); if (x) out[area] = { date: x.period, value: x.rate }; }
  return out;
}
/** The BoJ target from BIS and the call rate: BIS unless a newer call rate sits on a different 25bp step (a decision BIS has not caught up with). */
export function jpyTarget(bis, call) {
  const step = call && Number.isFinite(call.value) ? Math.round(call.value * 4) / 4 : NaN;
  const inferred = Number.isFinite(step) && Math.abs(call.value - step) <= 0.06 ? +step.toFixed(2) : null;
  if (bis && Number.isFinite(bis.value) && (inferred == null || call.date <= bis.date || Math.abs(inferred - bis.value) < 1e-9)) return { date: bis.date, value: bis.value, how: 'BIS WS_CBPOL' };
  if (inferred != null) return { date: call.date, value: inferred, how: bis ? `call rate ${call.value} on ${call.date} rounded to the 25bp step (BIS still ${bis.value} at ${bis.date})` : `call rate ${call.value} rounded to the 25bp step (BIS not read)`, inferred: true };
  return null;
}
/**
 * WHERE THE OVERNIGHT RATE TRADES AGAINST THE POLICY RATE (2026-12-30). Short-rate futures settle on the overnight rate itself (the effective fed funds rate, ESTR,
 * the call rate, SARON, the interbank cash rate), not on the policy rate, so the priced path has to start from it. The Fed was measured from its range midpoint, 4.125,
 * while the effective rate printed 4.14 every day from 10 December: the 27 January step read 22.5bp (90%) where 4.35 against 4.14 is 21bp (84%).
 * overnight, policy: [{ date, value }] or Map<date, value>, any order. Each of the last `n` overnight prints is read against the policy rate in force ON ITS OWN DATE
 * (so a day-old decision leaves no false gap) and the median is the spread: one odd month-end print does not move it. null when nothing can be read, or when the
 * spread is over MAX_ON_SPREAD (a units or date fault: the caller keeps its assumed spread).
 */
export const MAX_ON_SPREAD = 0.15, ON_PRINTS = 5;
const dated = x => (x instanceof Map ? [...x].map(([date, value]) => ({ date, value })) : [...(x ?? [])]).filter(p => p && Number.isFinite(p.value) && p.date).sort((a, b) => (a.date < b.date ? -1 : 1));
export function overnightSpread(overnight, policy, n = ON_PRINTS) {
  const on = dated(overnight), pol = dated(policy), gaps = [];
  for (const p of on.slice(-n)) { const q = pol.filter(x => x.date <= p.date).at(-1); if (q) gaps.push(p.value - q.value); }
  if (!gaps.length) return null;
  const g = gaps.sort((a, b) => a - b), m = g.length % 2 ? g[(g.length - 1) / 2] : (g[g.length / 2 - 1] + g[g.length / 2]) / 2, last = on.at(-1);
  if (Math.abs(m) > MAX_ON_SPREAD) return null;
  return { overnight: last.value, overnightAsOf: last.date, overnightSpread: +m.toFixed(4) };
}
const ON_SOURCE = { USD: 'effective fed funds rate (New York Fed, FRED EFFR)', EUR: '€STR (ECB, FRED ECBESTRVOLWGTTRMDMNRT)', AUD: 'interbank overnight cash rate (RBA table F1)', CHF: 'SARON (SNB data portal)' };
const withOn = (c, on, pol) => { const x = overnightSpread(on, pol); return x ? { ...x, overnightSource: ON_SOURCE[c] } : {}; };
const ON_KEYS = ['overnight', 'overnightAsOf', 'overnightSource', 'overnightSpread'];
const onOf = cur => Object.fromEntries(ON_KEYS.filter(k => cur?.[k] != null).map(k => [k, cur[k]]));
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
/** Every dated value of one RBA F1 column, by its title. */
export function rbaF1Rows(csv, title) {
  const lines = String(csv ?? '').split(/\r?\n/), col = (lines.find(l => /^Title,/.test(l)) ?? '').split(',').indexOf(title), out = [];
  if (col < 1) return out;
  for (const l of lines) { const c = l.split(','), m = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})$/.exec(c[0]); if (!m || !c[col]) continue; const v = parseFloat(c[col]); if (Number.isFinite(v)) out.push({ date: `${m[3]}-${MON[m[2]]}-${m[1]}`, value: v }); }
  return out;
}
/** Every dated value of one SNB cube code. */
export function snbRows(csv, code) {
  const out = [];
  for (const l of String(csv ?? '').split(/\r?\n/)) { const c = l.split(';').map(x => x.replace(/"/g, '')); if (c[1] !== code) continue; const v = parseFloat(c[2]); if (Number.isFinite(v)) out.push({ date: c[0].slice(0, 10), value: v }); }
  return out;
}
/** Every dated value of a BoJ data API answer. */
export function bojRows(json) {
  const v = json?.RESULTSET?.[0]?.VALUES, out = [];
  (v?.SURVEY_DATES ?? []).forEach((x, i) => { const n = v.VALUES[i], d = String(x); if (n != null && n !== '' && Number.isFinite(+n)) out.push({ date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, value: +n }); });
  return out;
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
  let bisP = null; const bis = () => (bisP ??= getText(bisPolicyUrl(now)).then(parseBisDaily));   // one fetch for JP and NZ
  await Promise.all([
    // USD: the target range. The midpoint is the rate (the effective rate trades there); the bounds ride along. A missing lower bound
    // leaves the upper bound as the rate, said in the source, never guessed.
    (async () => {
      try {
        const [hiS, loS, effr] = await Promise.all([fred(SOURCES.USD.fred), fred(SOURCES.USD.fredLower).catch(() => null), fred('EFFR').catch(() => null)]), hi = latest(hiS), lo = latest(loS);
        if (!hi || !Number.isFinite(hi.value)) { errors.USD = 'DFEDTARU: no value'; return; }
        if (lo && Number.isFinite(lo.value) && lo.date === hi.date && lo.value < hi.value) {
          rates.USD = { rate: +((hi.value + lo.value) / 2).toFixed(3), lower: lo.value, upper: hi.value, asOf: hi.date, source: `${SOURCES.USD.label} · DFEDTARL-DFEDTARU`,
            ...withOn('USD', effr, dated(hiS).map(p => ({ date: p.date, value: p.value - (hi.value - lo.value) / 2 }))) };
        } else rates.USD = { rate: hi.value, upper: hi.value, asOf: hi.date, source: 'Fed funds target, upper bound (lower bound not read) · DFEDTARU' };
      } catch (e) { errors.USD = `DFEDTARU: ${e.message}`; }
    })(),
    job('GBP', async () => latest(await fred(SOURCES.GBP.fred)), SOURCES.GBP.fred.replace('BOE_', 'BoE ')),
    (async () => {
      const estr = await fred('ECBESTRVOLWGTTRMDMNRT').catch(() => null); let pol = null;
      await job('EUR', async () => latest(pol = await fred(SOURCES.EUR.fred)), SOURCES.EUR.fred);
      if (rates.EUR) Object.assign(rates.EUR, withOn('EUR', estr, pol));
    })(),
    job('CAD', async () => parseBoc(await getJson(SOURCES.CAD.url)), 'Bank of Canada Valet'),
    (async () => { let t = null; await job('AUD', async () => parseRbaF1(t = await getText(SOURCES.AUD.url)), 'RBA table F1');
      if (rates.AUD) Object.assign(rates.AUD, withOn('AUD', rbaF1Rows(t, 'Interbank Overnight Cash Rate'), rbaF1Rows(t, 'Cash Rate Target'))); })(),
    (async () => { let t = null; await job('CHF', async () => parseSnb(t = await getText(SOURCES.CHF.url)), 'SNB data portal');
      if (rates.CHF) Object.assign(rates.CHF, withOn('CHF', snbRows(t, 'SARON'), snbRows(t, 'LZ'))); })(),
    (async () => {
      let boj = null;
      const [b, call] = await Promise.all([bis().then(x => x.JP ?? null).catch(e => { errors.JPY_BIS = e.message; return null; }), getJson(bojUrl(now)).then(j => parseBoj(boj = j)).catch(e => { errors.JPY_CALL = e.message; return null; })]);
      // the target by date is not held daily: each call rate is read against the 25bp step it sits on, the same reading as jpyTarget
      const callRows = bojRows(boj), on = overnightSpread(callRows, callRows.map(p => ({ date: p.date, value: Math.round(p.value * 4) / 4 })));
      const tgt = jpyTarget(b, call), why = [errors.JPY_BIS && `BIS: ${errors.JPY_BIS}`, errors.JPY_CALL && `BoJ data API: ${errors.JPY_CALL}`].filter(Boolean).join('; ');
      delete errors.JPY_BIS; delete errors.JPY_CALL;
      if (!tgt) { errors.JPY = why || 'BIS WS_CBPOL / BoJ data API: no value'; return; }
      rates.JPY = { rate: tgt.value, asOf: tgt.date, source: `${SOURCES.JPY.label} · ${tgt.how}`, ...(tgt.inferred ? { inferred: true } : {}),
        ...(call ? { overnight: call.value, overnightAsOf: call.date, overnightSource: 'BoJ uncollateralised overnight call rate, daily average (FM01 STRDCLUCON)', ...(on ? { overnightSpread: on.overnightSpread } : {}) } : {}) };
    })(),
    (async () => {
      let why;
      try { const r = await rbnz(); if (Number.isFinite(r?.current?.rate)) { rates.NZD = { rate: r.current.rate, asOf: r.current.date, source: `${SOURCES.NZD.label} · RBNZ decisions` }; return; } why = 'no value'; } catch (e) { why = e.message; }
      try { const b = (await bis()).NZ; if (b && Number.isFinite(b.value)) { rates.NZD = { rate: b.value, asOf: b.date, source: `${SOURCES.NZD.label} · BIS WS_CBPOL (RBNZ decisions failed: ${why}); BIS lags a decision by 1-2 weeks`, fallback: 'BIS' }; return; } errors.NZD = `RBNZ decisions: ${why}; BIS: no value`; }
      catch (e) { errors.NZD = `RBNZ decisions: ${why}; BIS: ${e.message}`; }
    })(),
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
 * A DECISION PRINT LAID OVER A LAGGING PUBLISHER SERIES (rewritten 2026-12-22, owner: "one answer per quantity, every number dated").
 * The fault it fixes: on 2026-12-22 /api/policy-rates held JPY 1.25 though the BoJ set 1.50 on 12-18 (BIS lags a week or two, and the live release
 * tracker's own row had no actual), and EUR 2.50 though the ECB moved on 12-17 (ECBDFR changes on the EFFECTIVE date, the Wednesday after; the
 * calendar prints the main refinancing rate, which the old rule skipped). The priced path is measured against this rate, so cb-pricing then showed
 * a move already made as "priced for the next meeting" (+58.9 bp for the ECB).
 *
 * rows: decision rows from the calendar stores (the eco grid, the live surprise reader, the release tracker): { ccy, event, ms, actual | surprise.actual,
 * prev }. Per bank the LATEST decision print is compared with the publisher series (USD: the range's upper bound; EUR: the deposit rate, and a main
 * refinancing rate print is read as deposit = refi - 15 bp, the ECB's corridor since 2024-09-18):
 *   - they agree within 1 bp                                                   the publisher series stands
 *   - the print is NEWER than the series' date                                 the print is the rate, source "decision print <date>", fromDecision set
 *   - the series is dated on or after the print but still sits at the print's PREVIOUS value, within CATCH_UP_DAYS of the decision
 *                                                                              the same (a series carried forward daily has a newer date and the old rate)
 *   - anything else (the series has had its chance and says otherwise)         the publisher value is KEPT and a warning names both
 * Returns { rates, warnings: [{ ccy, why, decision, publisher }], decisions: { CCY: { date, rate, prev, event, status } } }. Pure.
 */
const DECISION_EVENT = /\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|interest rate decision|rate decision|main refinancing rate|refinancing rate|refi rate)\b/i;
export const DECISION_TOL = 0.0101;      // 1 bp (in percentage points, with float slack)
export const CATCH_UP_DAYS = 10;         // an ECB change takes effect within a week; FRED's Fed range moves the next day; BIS lags a week or two (its date lags too)
export const DECISION_WARN_DAYS = 45;    // older than this a print can have been superseded by a decision we do not hold: no warning is raised on it
export const ECB_CORRIDOR = 0.15;        // main refinancing rate minus deposit facility rate (operational framework from 2024-09-18)
const pctOf = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace('%', '').trim()); return Number.isFinite(x) && /^-?[\d.]/.test(String(v ?? '').trim()) ? x : NaN; };
const r4p = v => +v.toFixed(4);
/** The decision rows among calendar rows, one shape: { ccy, event, ms, day, value, prev, refi }. Unreadable actuals ("<1.50%", null) are dropped. */
export function decisionRows(rows = [], now = Date.now()) {
  const out = [];
  for (const r of rows ?? []) {
    const c = r?.ccy, ev = String(r?.event ?? ''), ms = Number.isFinite(r?.ms) ? r.ms : Date.parse(String(r?.at ?? ''));
    if (!c || !SOURCES[c] || !Number.isFinite(ms) || ms > now || !DECISION_EVENT.test(ev) || /unemploy|inflation|mortgage|prime rate|lending/i.test(ev)) continue;
    const a = pctOf(r.actual ?? r.surprise?.actual); if (!Number.isFinite(a)) continue;
    const refi = c === 'EUR' && !/deposit/i.test(ev) && /refi|main/i.test(ev), p = pctOf(r.prev ?? r.previous ?? r.surprise?.prev);
    out.push({ ccy: c, event: ev, ms, day: new Date(ms).toISOString().slice(0, 10), value: refi ? r4p(a - ECB_CORRIDOR) : a, prev: Number.isFinite(p) ? (refi ? r4p(p - ECB_CORRIDOR) : p) : null, refi, printed: a,
      raw: { ccy: c, event: ev, ms, actual: r.actual ?? r.surprise?.actual, prev: r.prev ?? r.previous ?? r.surprise?.prev ?? null } });   // raw: the row as a store keeps it (server.js _prDecisionRows)
  }
  return out;
}
export function overlayDecisions(rates = {}, rows = [], now = Date.now()) {
  const out = { ...rates }, warnings = [], decisions = {}, latestBy = {};
  // per bank the newest decision day; on that day a non-refi row beats a refi one, a row with its previous value beats one without, then the later minute
  const better = (a, b) => (a.day !== b.day ? a.day > b.day : a.refi !== b.refi ? !a.refi : (a.prev != null) !== (b.prev != null) ? a.prev != null : a.ms > b.ms);
  for (const d of decisionRows(rows, now)) if (out[d.ccy] && (!latestBy[d.ccy] || better(d, latestBy[d.ccy]))) latestBy[d.ccy] = d;
  for (const [c, d] of Object.entries(latestBy)) {
    const cur = out[c], sRate = c === 'USD' ? (cur.upper ?? cur.rate) : cur.rate, sDate = cur?.asOf ?? null;
    // A refi print carries the DEPOSIT rate in rate/prev under the calendar's event name "Main Refinancing Rate" (2026-12-29: the desk run read that as
    // "main refi 2.50->2.75", which is the deposit rate's move; the refinancing rate went 2.65 to 2.90). rateName and say spell out which rate each figure is.
    const refiSay = d.refi ? { rateName: 'deposit facility rate', printed: { event: d.event, rate: d.printed, prev: d.prev != null ? r4p(d.prev + ECB_CORRIDOR) : null },
      say: `ECB deposit facility rate ${d.prev != null ? `${d.prev}% -> ` : ''}${d.value}% on ${d.day} (the site's ECB policy rate). The calendar prints the main refinancing rate, ${d.prev != null ? `${r4p(d.prev + ECB_CORRIDOR)}% -> ` : ''}${d.printed}%: the deposit rate is that less the ${Math.round(ECB_CORRIDOR * 100)} bp corridor. Never call ${d.value}% the main refinancing rate.` } : {};
    const rec = decisions[c] = { date: d.day, rate: d.value, prev: d.prev, event: d.event, ...(d.refi ? { from: `main refinancing rate ${d.printed}% less the ${Math.round(ECB_CORRIDOR * 100)} bp corridor` } : {}), ...refiSay, status: 'agrees' };
    if (!sDate || !Number.isFinite(sRate) || Math.abs(d.value - sRate) <= DECISION_TOL) continue;
    const ageD = (now - d.ms) / 864e5, atPrev = d.prev != null && Math.abs(d.prev - sRate) <= DECISION_TOL;
    const lay = d.day > sDate ? 'the publisher series is dated before the decision'
      : d.day === sDate && d.prev == null ? 'the publisher series is dated the decision day and holds the rate from before the announcement'
        : atPrev && ageD <= CATCH_UP_DAYS ? `the publisher series (as of ${sDate}) still holds the pre-decision ${sRate}%` : null;
    if (!lay) {
      rec.status = 'disagrees';
      if (ageD <= DECISION_WARN_DAYS) warnings.push({ ccy: c, decision: { date: d.day, rate: d.value, event: d.event }, publisher: { rate: sRate, asOf: sDate, source: cur.source ?? null },
        why: `the decision print (${d.event}, ${d.day}: ${d.value}%${rec.from ? `, from the ${rec.from}` : ''}) and the publisher series (${cur.source ?? SOURCES[c]?.label ?? c}: ${sRate}% as of ${sDate}) disagree by ${Math.round(Math.abs(d.value - sRate) * 100)} bp; the publisher value is kept` });
      continue;
    }
    rec.status = 'overlaid';
    const at = new Date(d.ms).toISOString(), src = `decision print ${d.day} (${d.event}${rec.from ? `: ${rec.from}` : ''}; ${lay})`;
    if (c === 'USD') {
      const step = Number.isFinite(cur.upper) && Number.isFinite(cur.lower) ? cur.upper - cur.lower : 0.25;
      out.USD = { ...onOf(cur), rate: +(d.value - step / 2).toFixed(3), lower: +(d.value - step).toFixed(3), upper: d.value, asOf: d.day, fromDecision: at, seriesRate: cur.rate, seriesAsOf: sDate, source: `Fed funds target range, midpoint · ${src}` };
    } else {
      out[c] = { ...onOf(cur), rate: d.value, asOf: d.day, fromDecision: at, seriesRate: cur.rate, seriesAsOf: sDate, source: `${SOURCES[c]?.label ?? c} · ${src}` };
    }
  }
  return { rates: out, warnings, decisions };
}
/** The rates only (the shape every older caller takes). */
export function withDecisions(rates = {}, rows = [], now = Date.now()) { return overlayDecisions(rates, rows, now).rates; }

/** The /api/policy-rates quality block (js/core/quality.js conventions): one item per bank; a decision/publisher disagreement and a carried or fallback rate warn. */
export const QUALITY = [
  { id: 'decision', what: 'the latest decision print and the publisher series agree (1 bp), or the print is laid over a series that has not caught up', warn: 'they disagree: the publisher value is kept and both are named' },
  { id: 'source', what: 'the bank\'s own series answered', warn: 'a carried last-good reading or a lagging fallback (BIS)' },
  { id: 'fetch', what: 'a rate is held for the bank', warn: 'none: the source failed' },
];
export function qualityOf(rates = {}, errors = {}, warnings = [], now = Date.now()) {
  const items = {};
  for (const c of Object.keys(SOURCES)) {
    const v = rates[c], w = warnings.find(x => x.ccy === c);
    items[c] = Q.item([
      Q.rule('fetch', !!v && Number.isFinite(v.rate), 'warn', `no policy rate held${errors[c] ? `: ${String(errors[c]).slice(0, 120)}` : ''}`),
      v ? Q.rule('decision', !w, 'warn', w?.why) : null,
      v ? Q.rule('source', !v.carried && !v.fallback, 'warn', v.carried ? `last good reading carried (${String(v.error ?? 'source failed').slice(0, 100)})` : `fallback source ${v.fallback}`) : null,
    ]);
  }
  return Q.summarise(items, { now });
}
