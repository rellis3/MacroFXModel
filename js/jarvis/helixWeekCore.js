// js/jarvis/helixWeekCore.js: the pure half of the H.E.L.I.X. WEEK programmes (owner, 28 Nov 2026: the Saturday "weekly recap" was a daily snapshot recorded on a Saturday).
// Two blocks, assembled server-side (js/helixRoutes.js GET /api/helix/week and /api/helix/week-ahead) and narrated by js/terminal/weekProgrammeCore.js:
//   buildWeek(inp)       THE WEEK IN REVIEW, every figure for the week to Friday: each desk market's Monday-open to Friday-close change and its weekly high-low range against its
//                        usual WEEKLY range (median of the previous 26 weeks, point-in-time), breadth, each day in one line, the week's high-impact releases with what followed
//                        (30 minutes and the London close, from 15-minute bars), central-bank decisions and the week's change in pricing, rates and credit over the week,
//                        CFTC positioning week on week, the chain's breaks and heals, Helix's own scorecard, and a next-week teaser.
//   buildWeekAhead(inp)  THE WEEK AHEAD: next week's calendar ranked by impact, central-bank meetings with what is priced, holidays, positioning, the vol regime, and the desk's
//                        validated base rates for that calendar. Last week in two sentences.
// No fetch, no clock (now is passed in), no Intl (London time by the DST rule below). DESCRIPTION ONLY: sizes, prints and base rates; never a direction or a trade.
import { weekDates, buildDigest, dayLabel } from './helixDigestCore.js';
import { nextCotRelease } from '../cotState.js';
import { FOMC_MEETINGS } from '../fomcCalendar.js';
import { BOC_MEETINGS } from '../bocCalendar.js';
import { RBNZ_MEETINGS } from '../rbnzCalendar.js';
import { SNB_MEETINGS } from '../snbCalendar.js';
import { RBA_MEETINGS } from '../rbaCalendar.js';
import { MEETINGS as PATH_MEETINGS } from '../cbMeetingPath.js';
import { playbook, familyOf } from '../releasePlaybook.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const num = v => (fin(v) ? +v : null);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 864e5;
const r = (v, d = 2) => (fin(v) ? Math.round(+v * 10 ** d) / 10 ** d : null);
const isoOf = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso, n) => isoOf(Date.parse(`${iso}T12:00:00Z`) + n * DAY);
const dow = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DOW3 = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const dm = iso => { const d = new Date(`${iso}T12:00:00Z`); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };

// ── London time without Intl: GMT, or BST from 01:00 UTC on the last Sunday of March to 01:00 UTC on the last Sunday of October ──
const lastSunday = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0)); return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1); };
export function londonOffsetMs(ms) { const y = new Date(ms).getUTCFullYear(); return ms >= lastSunday(y, 2) && ms < lastSunday(y, 9) ? 3600e3 : 0; }
export const londonIso = ms => isoOf(ms + londonOffsetMs(ms));
export const londonHm = ms => { const d = new Date(ms + londonOffsetMs(ms)); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
/** The instant of a London wall-clock time on a London date. */
export function londonMs(iso, hh = 0, mm = 0) { const guess = Date.parse(`${iso}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`); return guess - londonOffsetMs(guess - 3600e3); }

/** Are the markets shut? From Friday 22:00 London (the FX close) to Sunday 22:00 London (the Asia open), and all of 25 December and 1 January. */
export function marketsClosed(ms) {
  const iso = londonIso(ms), d = dow(iso), mins = (() => { const t = new Date(ms + londonOffsetMs(ms)); return t.getUTCHours() * 60 + t.getUTCMinutes(); })();
  if (/-12-25$|-01-01$/.test(iso)) return true;
  return (d === 5 && mins >= 22 * 60) || d === 6 || (d === 0 && mins < 22 * 60);
}
/** The week that has just ended (Mon..Fri) for a London date: Saturday and Sunday give the week just done; a weekday gives the week before when `done` (the last full week). */
export function lastWeek(iso) { const d = dow(iso); return weekDates(d === 6 || d === 0 ? iso : addDays(iso, -7)); }
/** The coming week (Mon..Fri): from Saturday or Sunday the next one; from a weekday the week that holds it. */
export function comingWeek(iso) { const d = dow(iso); return weekDates(d === 6 ? addDays(iso, 2) : d === 0 ? addDays(iso, 1) : iso); }
/** The on-screen labels: "WEEK TO FRI 27 NOV" and "WEEK AHEAD · 30 NOV–4 DEC". */
export const weekToLabel = fri => `WEEK TO ${DOW3[dow(fri)]} ${dm(fri)}`;
export function weekAheadLabel(mon, fri) { const a = dm(mon), b = dm(fri); return `WEEK AHEAD · ${a.split(' ')[1] === b.split(' ')[1] ? a.split(' ')[0] : a}–${b}`; }

// ── the week's moves from daily bars ──
const barDate = b => String(b?.datetime ?? '').slice(0, 10) || (fin(b?.t) ? londonIso(+b.t * 1000) : '');
/** One week of daily bars (Sunday's Asia-open sliver counts as Monday's start) into { open, close, high, low, oc %, hl % } or null. */
function weekBar(bars, mon, fri) {
  const sun = addDays(mon, -1), w = bars.filter(b => { const d = barDate(b); return d >= sun && d <= fri; });
  if (!w.length) return null;
  const o = num(w[0].open), c = num(w[w.length - 1].close), hs = w.map(b => num(b.high)).filter(Number.isFinite), ls = w.map(b => num(b.low)).filter(Number.isFinite);
  if (!(o > 0) || !fin(c) || !hs.length || !ls.length) return null;
  const hi = Math.max(...hs), lo = Math.min(...ls);
  return { open: o, close: c, high: hi, low: lo, oc: (c / o - 1) * 100, hl: ((hi - lo) / o) * 100, days: new Set(w.map(barDate).filter(d => dow(d) >= 1 && dow(d) <= 5)).size, last: barDate(w[w.length - 1]) };
}
export const USUAL_WEEKS = 26;
/**
 * barsByKey { KEY: daily bars (London-aligned, oldest first) }. Each market's week to Friday against its own usual week: the median weekly high-low range and the median absolute
 * weekly change over the previous USUAL_WEEKS complete weeks (point-in-time: the week never sets its own yardstick). Rows need 12+ prior weeks.
 */
export function weekMoves(barsByKey, mon, fri, { lookback = USUAL_WEEKS } = {}) {
  const rows = [], missing = [];
  for (const [key, bars0] of Object.entries(barsByKey ?? {})) {
    const bars = (Array.isArray(bars0) ? bars0 : []).filter(b => barDate(b)).sort((a, b) => (barDate(a) < barDate(b) ? -1 : 1));
    const wk = weekBar(bars, mon, fri); if (!wk || wk.days < 3) { missing.push(key); continue; }
    const prior = []; for (let k = 1; k <= lookback; k++) { const m = addDays(mon, -7 * k), x = weekBar(bars, m, addDays(m, 4)); if (x && x.days >= 3) prior.push(x); }
    if (prior.length < 12) { missing.push(key); continue; }
    const usualHl = median(prior.map(x => x.hl)), usualOc = median(prior.map(x => Math.abs(x.oc)));
    if (!(usualHl > 0) || !(usualOc > 0)) { missing.push(key); continue; }
    rows.push({ key, oc: r(wk.oc, 3), hl: r(wk.hl, 3), hi: r((wk.high / wk.open - 1) * 100, 3), lo: r((wk.low / wk.open - 1) * 100, 3), usualHl: r(usualHl, 3), usualOc: r(usualOc, 3), rangeX: r(wk.hl / usualHl, 2), moveX: r(Math.abs(wk.oc) / usualOc, 2), close: wk.close, weeks: prior.length });
  }
  rows.sort((a, b) => b.moveX - a.moveX);
  const up = rows.filter(x => x.oc > 0).length, dn = rows.filter(x => x.oc < 0).length, wide = rows.filter(x => x.rangeX > 1).length;
  return { rows, missing, breadth: { n: rows.length, up, dn, flat: rows.length - up - dn, wide, narrow: rows.length - wide } };
}
/** Each day of the week in one line: the day's biggest mover against that market's median absolute daily change of the previous 40 sessions (from the bars). */
export function dayMovers(barsByKey, dates) {
  const out = [];
  for (const date of dates) {
    let best = null;
    for (const [key, bars0] of Object.entries(barsByKey ?? {})) {
      const bars = Array.isArray(bars0) ? bars0 : [], i = bars.findIndex(b => barDate(b) === date); if (i < 0) continue;
      const prior = bars.slice(0, i).filter(b => { const d = dow(barDate(b)); return d >= 1 && d <= 5; }).slice(-40).map(b => Math.abs(num(b.close) / num(b.open) - 1) * 100);
      const u = median(prior), o = num(bars[i].open), c = num(bars[i].close); if (!(u > 0) || !(o > 0) || !fin(c) || prior.length < 20) continue;
      const oc = (c / o - 1) * 100, x = Math.abs(oc) / u; if (!best || x > best.x) best = { key, oc: r(oc, 3), x: r(x, 2) };
    }
    out.push({ date, label: dayLabel(date), src: best ? 'bars' : null, key: best?.key ?? null, oc: best?.oc ?? null, x: best?.x ?? null });
  }
  return out;
}

/** The week heat-strip: markets x Mon..Fri, each cell the day's open-to-close move against that market's median absolute daily move of the previous 40 sessions (signed). */
export function dayHeat(barsByKey, dates, keys) {
  return keys.map(key => {
    const bars = Array.isArray(barsByKey?.[key]) ? barsByKey[key] : [];
    const cells = dates.map(date => {
      const i = bars.findIndex(b => barDate(b) === date); if (i < 0) return null;
      const prior = bars.slice(0, i).filter(b => { const d = dow(barDate(b)); return d >= 1 && d <= 5; }).slice(-40).map(b => Math.abs(num(b.close) / num(b.open) - 1) * 100);
      const u = median(prior), o = num(bars[i].open), c = num(bars[i].close); if (!(u > 0) || !(o > 0) || !fin(c) || prior.length < 20) return null;
      return r(((c / o - 1) * 100) / u, 2);
    });
    return { key, cells };
  }).filter(x => x.cells.some(v => v != null));
}

// ── the releases and what followed (15-minute bars) ──
export const CTRY_CCY = { US: 'USD', EU: 'EUR', EZ: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', CN: 'CNY' };
/** The markets a release is read on: its currency's dollar pair; US releases on the euro, the yen, the Nasdaq and gold. */
export const HOME = { USD: ['EURUSD', 'USDJPY', 'NQ', 'GOLD'], EUR: ['EURUSD'], GBP: ['GBPUSD'], JPY: ['USDJPY'], AUD: ['AUDUSD'], NZD: ['NZDUSD'], CAD: ['USDCAD'], CHF: ['USDCHF'], CNY: ['AUDUSD'] };
export const REACT_KEYS = [...new Set(Object.values(HOME).flat())];
const evCcy = e => { const c = String(e?.ccy ?? e?.currency ?? '').toUpperCase(); return c.length === 3 ? c : CTRY_CCY[String(e?.country ?? '').toUpperCase()] ?? String(e?.country ?? '').toUpperCase(); };
const evMs = e => (fin(e?.ms) ? +e.ms : Date.parse(e?.date ?? e?.time ?? ''));
const evRank = e => (fin(e?.rank) ? +e.rank : { high: 3, medium: 2, low: 1 }[String(e?.impact ?? '').toLowerCase()] ?? 0);
const evName = e => String(e?.event ?? e?.title ?? '').trim();
export const CB_RE = /\b(rate decision|cash rate|official bank rate|bank rate|overnight rate|policy rate|federal funds rate|monetary policy (statement|decision)|main refinancing rate|deposit (facility )?rate|ocr)\b/i;
export const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', AUD: 'the RBA', NZD: 'the RBNZ', CAD: 'the Bank of Canada', CHF: 'the SNB', CNY: 'the PBoC' };
export const TIER1_RE = /\b(non-?farm|payrolls|cpi|fomc|federal funds|ppi)\b/i;

/** The move from the 15-minute bar that opens at (or holds) msFrom to the close of the bar that ends at msTo, in percent; null without bars. */
function moveBetween(bars, msFrom, msTo) {
  const i = bars.findIndex(b => b.t * 1000 + 900e3 > msFrom); if (i < 0) return null;
  let j = -1; for (let k = i; k < bars.length && bars[k].t * 1000 + 900e3 <= msTo + 1; k++) j = k;
  if (j < i) return null;
  const o = num(bars[i].open), c = num(bars[j].close); return o > 0 && fin(c) ? (c / o - 1) * 100 : null;
}
/** The usual size of an ordinary half hour in these bars: the median absolute change over consecutive non-overlapping 30-minute windows. */
export function usualHalfHour(bars) { const a = []; for (let k = 0; k + 1 < bars.length; k += 2) { const o = num(bars[k].open), c = num(bars[k + 1].close); if (o > 0 && fin(c) && bars[k + 1].t - bars[k].t === 900) a.push(Math.abs(c / o - 1) * 100); } return a.length >= 40 ? median(a) : null; }
const normBars = a => (Array.isArray(a) ? a : []).map(b => ({ t: fin(b?.t) ? +b.t : Math.floor(Date.parse(b?.time ?? '') / 1000), open: num(b?.open ?? b?.o), close: num(b?.close ?? b?.c) })).filter(b => fin(b.t) && b.open > 0 && fin(b.close)).sort((a, b) => a.t - b.t);
/**
 * The week's high-impact prints (actual present) with what followed: for each home market the move in the 30 minutes after and to the London close (21:00 London; four hours on for a
 * print after 19:00), and the 30-minute move against an ordinary half hour that week. surprise: abs(actual - forecast) in the release's own units, and z when the reactions log has it.
 */
/** The week's past high-impact rows with no actual on the calendar: { country, event } once each (the server looks these up in the surprise store, /api/release-history). */
export function releaseCandidates(events, mon, fri, { now = Date.now(), cap = 12 } = {}) {
  const out = [], seen = new Set();
  for (const e of Array.isArray(events) ? events : []) {
    const ms = evMs(e), d = Number.isFinite(ms) ? londonIso(ms) : ''; if (!d || d < mon || d > fri || ms > now || evRank(e) < 3 || (e.actual != null && e.actual !== '')) continue;
    const country = String(e?.country ?? '').toUpperCase(), event = evName(e), k = `${country}|${event}`; if (!country || !event || seen.has(k)) continue;
    seen.add(k); out.push({ country, event });
  }
  return out.slice(0, cap);
}
export function weekReleases(events, mon, fri, m15ByKey = {}, { now = Date.now(), reactions = [], printed = [], history = {} } = {}) {
  const bars = Object.fromEntries(Object.entries(m15ByKey ?? {}).map(([k, v]) => [k, normBars(v)]));
  const usual = Object.fromEntries(Object.entries(bars).map(([k, v]) => [k, usualHalfHour(v)]));
  const zOf = (ccy, name, ms) => { const x = (reactions ?? []).find(q => Math.abs(Date.parse(q?.at ?? '') - ms) < 5 * 60e3 && String(q?.event ?? '').toLowerCase() === name.toLowerCase()); return fin(x?.surprise?.z) ? r(x.surprise.z, 1) : null; };
  // the actual: the calendar's own, else the surprise store (/api/release-history rows, same release within 5 minutes), else the printed-rows feed (/api/calendar-feed printed,
  // same minute and a shared word), else the reactions log (same minute, the same name or a shared word: "Core PCE m/m" is the calendar's "Core PCE Price Index m/m"); null when no store holds it
  const words = t => new Set(String(t ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(the|and|rate|index|change|prelim|final|flash|price)$/.test(w)));
  const sameWords = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return false; const [s, l] = A.size <= B.size ? [A, B] : [B, A]; return [...s].every(t => l.has(t)); };
  const histOf = (e, ms, name) => { const rows = history?.[`${String(e?.country ?? '').toUpperCase()}|${name}`]; return Array.isArray(rows) ? rows.find(x => Math.abs(+x?.ms - ms) <= 5 * 60e3 && x?.actual != null && x.actual !== '') ?? null : null; };
  const actualOf = (e, ms, name) => {
    if (e.actual != null && e.actual !== '') return String(e.actual);
    const h = histOf(e, ms, name); if (h) return String(h.actual);
    const w = words(name), p = (printed ?? []).find(x => Math.abs(+x?.ms - ms) <= 5 * 60e3 && x?.actual != null && x.actual !== '' && [...words(x.event)].some(t => w.has(t)));
    if (p) return String(p.raw?.actual ?? p.actual);
    const q = (reactions ?? []).find(x => Math.abs(Date.parse(x?.at ?? '') - ms) < 5 * 60e3 && x?.surprise?.actual != null && (String(x?.event ?? '').toLowerCase() === name.toLowerCase() || sameWords(x?.event, name)));
    return q ? String(q.surprise.actual) + (/%\s*$/.test(String(e.estimate ?? e.forecast ?? '')) && !/%/.test(String(q.surprise.actual)) ? '%' : '') : null;
  };
  const out = [];
  for (const e of Array.isArray(events) ? events : []) {
    const ms = evMs(e), d = Number.isFinite(ms) ? londonIso(ms) : ''; if (!d || d < mon || d > fri || ms > now || evRank(e) < 3) continue;
    const ccy = evCcy(e), name = evName(e), lateAt = londonMs(d, 19), closeAt = ms >= lateAt ? ms + 4 * 3600e3 : londonMs(d, 21);
    const react = (HOME[ccy] ?? []).map(key => {
      const b = bars[key]; if (!b?.length) return null;
      const m30 = moveBetween(b, ms, ms + 30 * 60e3), mc = moveBetween(b, ms, closeAt); if (m30 == null) return null;
      return { key, m30: r(m30, 3), mClose: r(mc, 3), x30: usual[key] > 0 ? r(Math.abs(m30) / usual[key], 1) : null };
    }).filter(Boolean);
    const h = histOf(e, ms, name), z = zOf(ccy, name, ms) ?? (fin(h?.z) ? r(h.z, 1) : null);
    out.push({ date: d, time: londonHm(ms), ms, ccy, event: name, actual: actualOf(e, ms, name), forecast: e.estimate ?? e.forecast ?? null, previous: e.prev ?? e.previous ?? null,
      cb: CB_RE.test(name), tier1: TIER1_RE.test(name), z, closeLabel: ms >= lateAt ? 'four hours on' : 'the London close', react });
  }
  return out.sort((a, b) => a.ms - b.ms).slice(0, 30);
}

// ── central banks ──
// CORE BRAIN (2026-12-03, owner approved): the priced path and the next decisions read the core central-bank pricing store (js/core/cbPricing.js,
// /api/core/cb-pricing; passed in as `core`, the envelope or its data.banks): m3/m6/m12 = the cumulative bp at the last meeting inside about 3, 6 and 12 months,
// weekBp = that figure's change on the week (w1Bp); the next decision = the core's own row for that meeting (stepBp, prob). Until 2026-12-02 these read
// /api/cb-expectations (the futures rung nearest each horizon, and the ECB/BoE/BoJ meeting solve, which priced 22bp at the 17 Dec BoE meeting vs 4bp on the BoE
// OIS curve). With no core passed the old /api/cb-expectations read below still runs (older callers and tests); the Helix routes pass the core.
const coreBanks = core => (core?.data?.banks ?? (core && !core.dataset ? core : null)) || null;
const ymOf = d => (ISO.test(String(d ?? '')) ? String(d).slice(0, 4) + String(d).slice(5, 7) : null);
/** The priced path per bank: basis points above or below the policy rate 3, 6 and 12 months out, and the change over the past week. From the core when given, else /api/cb-expectations. */
export function cbPriced(cbx, core = null) {
  const out = [], K = coreBanks(core);
  if (K) {
    for (const [ccy, b] of Object.entries(K)) {
      if (!b || b.status !== 'priced') continue;
      const leg = k => (b[k] && fin(b[k].bp) ? { bp: +b[k].bp, weekBp: num(b[k].w1Bp), month: ymOf(b[k].date), date: b[k].date ?? null } : null);
      const row = { ccy, bank: BANK[ccy] ?? ccy, policy: num(b.policy), m3: leg('m3'), m6: leg('m6'), m12: leg('m12'), source: b.source?.label ?? null };
      if (row.m3 || row.m6 || row.m12) out.push(row);
    }
    return out;
  }
  for (const [ccy, b] of Object.entries(cbx?.banks ?? {})) {
    if (!b) continue; const leg = k => (b[k] && fin(b[k].bp) ? { bp: +b[k].bp, weekBp: num(b[k].weekBp), month: b[k].month ?? null } : null);
    const row = { ccy, bank: BANK[ccy] ?? ccy, policy: num(b.policy ?? cbx?.policy?.[ccy]?.rate), m3: leg('m3'), m6: leg('m6'), m12: leg('m12'), source: b.source ?? null };
    if (row.m3 || row.m6 || row.m12) out.push(row);
  }
  return out;
}

/** The week's central-bank EVENTS that are not decisions (hearings, meeting accounts, minutes, statements, reports, speakers): from the calendar at any impact, events first then speakers. */
export const CBEV_RE = /\b(MPC|FOMC|ECB|BOE|BOJ|RBA|RBNZ|BOC|SNB|FPC|Fed|Federal Reserve|Monetary Policy|Financial Stability|Beige Book|Buba|Bundesbank|Gov|Governor|Chair|Lagarde|Powell|Bailey|Ueda|Macklem|Bullock|Orr|Schlegel)\b/i;
const CBEV_NOT = /\b(CPI|PPI|auction|holiday|PMI|GDP|employment|sales)\b/i;
const CBEV_SPEECH = /\b(speaks|testifies|speech|remarks)\b/i;
export function cbEvents(events, mon, fri, { cap = 9 } = {}) {
  const rows = (Array.isArray(events) ? events : []).map(e => ({ e, ms: evMs(e), name: evName(e) })).filter(x => Number.isFinite(x.ms) && x.name && CBEV_RE.test(x.name) && !CBEV_NOT.test(x.name) && !CB_RE.test(x.name))
    .map(x => ({ date: londonIso(x.ms), time: londonHm(x.ms), ms: x.ms, ccy: evCcy(x.e), event: x.name, speech: CBEV_SPEECH.test(x.name), rank: evRank(x.e) }))
    .filter(x => x.date >= mon && x.date <= fri);
  const seen = new Set(), uniq = rows.filter(x => { const k = `${x.ccy}|${x.event}|${x.date}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const ev = uniq.filter(x => !x.speech).sort((a, b) => b.rank - a.rank || a.ms - b.ms), sp = uniq.filter(x => x.speech).sort((a, b) => a.ms - b.ms);
  return { events: ev.slice(0, cap).sort((a, b) => a.ms - b.ms), speakers: sp.slice(0, cap), speakerCount: sp.length };
}

/** Each G10 bank's decision calendar (hand-kept files in js/: the banks' own published dates). The date is the decision day in the bank's own time zone. */
export const DECISION_DATES = {
  USD: FOMC_MEETINGS.map(m => m.date), EUR: PATH_MEETINGS.EUR.dates, GBP: PATH_MEETINGS.GBP.dates, JPY: PATH_MEETINGS.JPY.dates,
  CAD: BOC_MEETINGS.map(m => m.date), AUD: RBA_MEETINGS.map(m => m.date), NZD: RBNZ_MEETINGS.map(m => m.date), CHF: SNB_MEETINGS.map(m => m.date),
};
const MON_NAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/**
 * The next decision of each G10 bank after a date, with what the futures price for it: the core store's own row for that meeting when `core` is given (since
 * 2026-12-03; null when the core has no row for that date, never a guess). Without a core, the old read (/api/cb-expectations): the meeting's own step where the bank has a meeting-by-meeting path
 * (ECB, BoE, BoJ: js/cbMeetingPath.js), else the first contract that ends after the meeting, against the policy rate (a 1-month contract for the month after; a 3-month strip
 * rung otherwise). PRICED, NOT FORECAST. Sorted soonest first.
 */
export function nextDecisions(afterIso, cbx, { calendars = DECISION_DATES, core = null } = {}) {
  const out = [], K = coreBanks(core);
  for (const [ccy, dates] of Object.entries(calendars ?? {})) {
    const date = (dates ?? []).filter(d => ISO.test(String(d)) && d > afterIso).sort()[0]; if (!date) continue;
    if (K) {   // the core: its own row for that meeting (the same {date, stepBp, prob} as its `next` when the meeting is the next one); prob as the old probMove (0..1)
      const k = K[ccy] ?? null, m = k?.status === 'priced' ? (k.meetings ?? []).find(x => String(x?.date).slice(0, 10) === date) : null;
      const priced = m && fin(m.stepBp) ? { kind: 'meeting', bp: r(m.stepBp, 0), prob: fin(m.prob) ? r(Math.min(1, Math.abs(+m.prob)), 2) : null, dir: Math.abs(+m.stepBp) < 2 ? 'none' : +m.stepBp > 0 ? 'hike' : 'cut' } : null;
      out.push({ ccy, bank: BANK[ccy] ?? ccy, date, policy: num(k?.policy), priced, source: k?.source?.label ?? null });
      continue;
    }
    const b = cbx?.banks?.[ccy] ?? null, ym = date.slice(0, 4) + date.slice(5, 7);
    let priced = null;
    const pm = Array.isArray(b?.path?.meetings) ? b.path.meetings.find(m => m?.date === date) : null;
    if (pm && fin(pm.stepBp)) priced = { kind: 'meeting', bp: r(pm.stepBp, 0), prob: fin(pm.probMove) ? r(pm.probMove, 2) : null, dir: pm.direction ?? (pm.stepBp > 0 ? 'hike' : pm.stepBp < 0 ? 'cut' : 'hold') };
    else if (Array.isArray(b?.rungs)) {
      const y = +ym.slice(0, 4), m = +ym.slice(4), nextYm = m === 12 ? `${y + 1}01` : `${y}${String(m + 1).padStart(2, '0')}`;
      const rung = b.kind === '1m' ? b.rungs.find(x => String(x?.month) === nextYm) : b.rungs.find(x => String(x?.month) > ym);
      if (rung && fin(rung.bp)) { const mm = String(rung.month); priced = { kind: b.kind === '1m' ? 'month' : 'strip', bp: r(rung.bp, 0), month: mm, monthName: MON_NAME[+mm.slice(4) - 1] ?? mm, year: mm.slice(0, 4) }; }
    }
    out.push({ ccy, bank: BANK[ccy] ?? ccy, date, policy: num(b?.policy ?? cbx?.policy?.[ccy]?.rate), priced, source: b?.source ?? null });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// ── rates, credit, vol over the week (/api/weekmap, the G10 yield series, the VIX curve) ──
const pickWm = (wm, id) => { const s = wm?.series?.[id]?.latest; return s && fin(s.value) ? { value: +s.value, chg: num(s.change), date: s.date ?? null, word: s.word ?? null } : null; };
/** The value on or before a date in date-sorted points, and the one on or before 7 days earlier: the change over the week. */
function weekChange(pts, end) {
  const a = (Array.isArray(pts) ? pts : []).map(p => (Array.isArray(p) ? { date: p[0], value: +p[1] } : { date: p?.date, value: +p?.value })).filter(p => ISO.test(String(p.date)) && Number.isFinite(p.value)).sort((x, y) => (x.date < y.date ? -1 : 1));
  const at = d => { let v = null; for (const p of a) { if (p.date <= d) v = p; else break; } return v; };
  const e = at(end), s = at(addDays(end, -7)); return e && s ? { value: e.value, date: e.date, start: s.value, chg: e.value - s.value } : e ? { value: e.value, date: e.date, start: null, chg: null } : null;
}
// CORE BRAIN (2026-12-03): js/helixRoutes.js fills these keys from the core 2y store (js/helixData.js core2ySeries: archive history of the same series before the
// store's first point). GBP and CHF have no same-series archive key ('core/...' = the store only); the archive's UK 5y is no longer read. NZD: neither holds one.
export const G10_2Y = [['USD', 'fred/DGS2', '2y'], ['EUR', 'g10_yields/EA_2Y', '2y'], ['GBP', 'core/GBP', '2y'], ['JPY', 'g10_yields/JP_2Y', '2y'], ['CAD', 'g10_yields/CA_2Y', '2y'], ['AUD', 'g10_yields/AU_2Y', '2y'], ['NZD', 'g10_yields/NZ_2Y', '2y'], ['CHF', 'core/CHF', '2y']];
export function ratesWeek({ weekmap = null, g10Series = {}, vixHist = null, end }) {
  const us2y = pickWm(weekmap, 'us2y'), us10y = pickWm(weekmap, 'us10y'), s2s10 = pickWm(weekmap, 's2s10'), hy = pickWm(weekmap, 'hy'), vix = pickWm(weekmap, 'vix'), dxy = pickWm(weekmap, 'dxy');
  const g10 = G10_2Y.map(([ccy, k, tenor]) => { const w = weekChange(g10Series?.[k], end); return w && fin(w.chg) ? { ccy, tenor, value: r(w.value, 3), chgBp: r(w.chg * 100, 0), date: w.date } : null; }).filter(Boolean);
  const vx = weekChange(vixHist?.vix, end), v3 = weekChange(vixHist?.vix3m, end);
  const curve = vx && v3 && fin(vx.value) && fin(v3.value) ? { vix: r(vx.value, 2), vix3m: r(v3.value, 2), inverted: vx.value > v3.value, date: vx.date } : null;
  const bp = x => (x ? { value: x.value, chgBp: fin(x.chg) ? r(x.chg, 0) : null } : null);
  return { us2y: bp(us2y), us10y: bp(us10y), s2s10: s2s10 ? { bp: r(s2s10.value * 100, 0), chgBp: r(s2s10.chg, 0) } : null, hy: hy ? { bp: r(hy.value * 100, 0), chgBp: r(hy.chg, 0) } : null,
    vix: vix ? { value: r(vix.value, 1), chg: r(vix.chg, 1), start: fin(vix.chg) ? r(vix.value - vix.chg, 1) : null } : vx ? { value: r(vx.value, 1), chg: r(vx.chg, 1), start: r(vx.start, 1) } : null,
    dxy: dxy && fin(dxy.chg) ? { chgPct: r(dxy.chg, 2) } : null, curve, g10, asOf: weekmap?.asOf ?? null };
}

// ── positioning (CFTC, /api/desk-cot-history) ──
export const COT_CCY = ['EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
/**
 * The latest report's speculator net share of open interest per currency and its change on the report before. Description only.
 * CORE BRAIN (2026-12-03): with `core` (the /api/core/cot envelope, js/core/cot.js) the rows are the core's netPctOI and week.pp, in "long the
 * currency" terms. Until then they were recomputed here from /api/desk-cot-history, whose JPY / CAD / CHF series are in USD-pair terms, so the
 * programme said "the yen ... to a net long" for a book long USD/JPY: those three now carry the currency's own sign. `core: null` (core down) = no
 * positioning block (no fallback to the series). Without the `core` key the old series path runs (tests, older callers).
 */
export function cotWeek(hist, { asOf = null, core } = {}) {
  if (core !== undefined) return cotWeekFromCore(core, hist, { asOf });
  const rows = [];
  let reportDate = null, prevDate = null;
  for (const ccy of COT_CCY) {
    const s = hist?.series?.[ccy]; if (!s?.dates?.length || !s?.specShare?.length) continue;
    const n = Math.min(s.dates.length, s.specShare.length), k = n - 1; if (k < 1 || !fin(s.specShare[k]) || !fin(s.specShare[k - 1])) continue;
    reportDate = reportDate && reportDate > s.dates[k] ? reportDate : s.dates[k]; prevDate = s.dates[k - 1];
    rows.push({ ccy, share: r(s.specShare[k], 1), chg: r(s.specShare[k] - s.specShare[k - 1], 1) });
  }
  return cotWeekOut(rows, reportDate, prevDate, asOf);
}
/** cotWeek's core path: the core store's markets (currency terms), the report before from the history series when it has one, else 7 days back. */
function cotWeekFromCore(core, hist, { asOf = null } = {}) {
  const M = core?.ok ? core?.data?.markets : null; if (!M) return null;
  const rows = [];
  let reportDate = null;
  for (const ccy of COT_CCY) {
    const m = M[ccy]; if (!m || !fin(m.netPctOI) || !fin(m.week?.pp) || !m.reportDate) continue;
    reportDate = reportDate && reportDate > m.reportDate ? reportDate : m.reportDate;
    rows.push({ ccy, share: r(m.netPctOI, 1), chg: r(m.week.pp, 1) });
  }
  if (!reportDate) return null;
  const d = hist?.series?.[COT_CCY.find(c => hist?.series?.[c]?.dates?.includes(reportDate))]?.dates ?? [], i = d.indexOf(reportDate);
  return cotWeekOut(rows, reportDate, i >= 1 ? d[i - 1] : addDays(reportDate, -7), asOf);
}
function cotWeekOut(rows, reportDate, prevDate, asOf) {
  rows.sort((a, b) => Math.abs(b.chg) - Math.abs(a.chg));
  const ageDays = reportDate && asOf ? Math.round((Date.parse(`${asOf}T12:00:00Z`) - Date.parse(`${reportDate}T12:00:00Z`)) / DAY) : null;
  if (!rows.length) return null;
  // the CFTC measures positions on a Tuesday and publishes them that Friday (the Monday after in a week with a federal holiday on the Thursday or Friday: js/cotState.js)
  // from 14 Dec 2026 two reports a week: Monday's positions out Wednesday, Wednesday's out Friday (js/cotFreshness.js), so the release is two days after the report
  const published = reportDate >= '2026-12-14' ? addDays(reportDate, 2) : nextCotRelease(addDays(reportDate, -7))?.release ?? addDays(reportDate, 3);
  const nx = nextCotRelease(reportDate), nextOut = nx && asOf ? nx.release <= asOf : false;
  const next = nx ? { dataDate: nx.dataDate, release: nx.release, delayed: !!nx.delayed, holiday: nx.delayed ? cotHoliday(nx.dataDate) : null, out: nextOut } : null;
  return { reportDate, prevDate, published, next, ageDays, late: !!(next && next.out), rows };
}
/** Which US federal holiday moved a report week's release (the Thursday or Friday after its Tuesday), by name; null when it cannot be named. */
export function cotHoliday(dataDate) {
  const thu = addDays(dataDate, 2), fri = addDays(dataDate, 3), y = +thu.slice(0, 4);
  const nthThu = (yy, m, n) => { const f = new Date(Date.UTC(yy, m, 1)).getUTCDay(); return isoOf(Date.UTC(yy, m, 1 + ((4 - f + 7) % 7) + (n - 1) * 7)); };
  const obs = d => { const w = dow(d); return w === 6 ? addDays(d, -1) : w === 0 ? addDays(d, 1) : d; };
  const named = [[nthThu(y, 10, 4), 'Thanksgiving'], [obs(`${y}-12-25`), 'Christmas'], [obs(`${y}-07-04`), 'Independence Day'], [obs(`${y + 1}-01-01`), "New Year's Day"], [obs(`${y}-01-01`), "New Year's Day"], [obs(`${y}-06-19`), 'Juneteenth'], [obs(`${y}-11-11`), 'Veterans Day']];
  for (const [d, n] of named) if (d === thu || d === fri) return n;
  return null;
}

// ── Helix's own scorecard for the week (helix/scores/<date>.json) ──
export function scoreWeek(scores) {
  let hit = 0, miss = 0; const days = [];
  for (const [date, s] of Object.entries(scores ?? {})) {
    const res = Array.isArray(s?.results) ? s.results : []; const h = res.filter(x => x?.hit === true).length, m = res.filter(x => x?.hit === false).length;
    if (h + m) { days.push(date); hit += h; miss += m; }
  }
  return hit + miss ? { days: days.sort(), hit, miss, n: hit + miss } : null;
}

// ── the next week's calendar ──
const BIGNAME = /\b(non-?farm|payrolls|cpi|inflation|fomc|rate decision|cash rate|bank rate|gdp|retail sales|employment change|unemployment|pmi|pce|ism|press conference)\b/i;
/** The high-impact rows between two London dates, ranked: central-bank decisions and tier-1 US prints first, then by time. */
export function calendarRows(events, from, to, { reactions = [] } = {}) {
  const usual = name => { const q = (reactions ?? []).find(x => String(x?.event ?? '').toLowerCase() === name.toLowerCase()); const m = q?.markets?.find(y => fin(y?.usual30)); return m ? { label: m.label, usual30: r(m.usual30, 3) } : null; };
  return (Array.isArray(events) ? events : []).map(e => ({ e, ms: evMs(e) })).filter(x => Number.isFinite(x.ms)).map(({ e, ms }) => ({ e, ms, d: londonIso(ms) }))
    .filter(x => x.d >= from && x.d <= to && evRank(x.e) >= 3)
    .map(({ e, ms, d }) => { const name = evName(e); return { date: d, day: dayLabel(d), time: londonHm(ms), ms, ccy: evCcy(e), event: name, forecast: e.estimate ?? e.forecast ?? null, previous: e.prev ?? e.previous ?? null, cb: CB_RE.test(name), tier1: TIER1_RE.test(name) && evCcy(e) === 'USD', big: BIGNAME.test(name), usual: usual(name) }; })
    .sort((a, b) => a.ms - b.ms);
}
const rankScore = x => (x.cb ? 3 : 0) + (x.tier1 ? 2.5 : 0) + (x.big ? 1 : 0) + (x.ccy === 'USD' ? 0.5 : 0);
// one central-bank decision, one row: a bank's rate and its vote count print at the same minute (13 Dec 2026: the BoE filled two of the three lead slots and
// was named twice in the meetings line); the rate row leads
const isVotes = x => /\bvotes?\b/i.test(String(x?.event ?? ''));
export function oneDecision(rows) {
  const out = [], seen = new Map();
  for (const x of [...rows].sort((a, b) => Number(isVotes(a)) - Number(isVotes(b)))) {
    if (!x.cb) { out.push(x); continue; }
    const k = `${x.ccy}|${x.date ?? ''}|${x.ms ?? ''}`; if (seen.has(k)) continue; seen.set(k, x); out.push(x);
  }
  return out.sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0));
}
// the lead: one slot per release (prints in the same currency at the same minute are one release, the highest-ranked leads)
export function topEvents(rows, n = 3) {
  const out = [], seen = new Set();
  for (const x of oneDecision(rows).sort((a, b) => rankScore(b) - rankScore(a) || a.ms - b.ms)) { const k = `${x.ccy}|${x.ms}`; if (seen.has(k)) continue; seen.add(k); out.push(x); if (out.length >= n) break; }
  return out;
}

// ── the validated base rates the week-ahead may say (js/deskEvidence.js; the test checks each id exists with this verdict) ──
// An entry the code audit (js/evidenceAudit.js) reopened or could not verify is cited as CONTEXT, never as validated: it keeps
// `banked` (the ledger word) and `audit` (the audit status) so the test can check both, and its line says so.
export const WEEK_EVIDENCE = {
  'event-impact-map': { verdict: 'context', banked: 'validated', audit: 'unverified', line: 'The desk\'s event book (a description of past releases, not a test: banked validated, unverified by the 2026-10-31 code audit) measures the first half hour after a release against an ordinary half hour: central-bank decisions run five to nine times, US payrolls about three times, US core CPI 2.8 times, and most releases move nothing. Size, not direction.' },
  'pre-release-ranging': { verdict: 'validated', line: 'On a tier-one US release day the London morning into the print has run about 10 percent narrower than an ordinary morning, for payrolls and CPI; about half of the day\'s range comes after the number.' },
  'calendar-range-profile': { verdict: 'context', line: 'Mondays have been the quietest day of the week on every market the desk measured, about 8 percent under an average day; the first two sessions of a month have run about 12 percent wider.' },
  'forecast-miss-month-end-fx': { verdict: 'validated', line: 'Around a month end, the last two and first two London sessions, currency ranges have run about 7 percent beyond the desk\'s range forecast.' },
  'surprise-size-pooled-fx': { verdict: 'validated', line: 'A big surprise, two standard deviations against half of one, has made the home currency\'s first 30 minutes about 10 percent wider; by the close the difference is gone.' },
  'vix-inversion': { verdict: 'validated', line: 'When the VIX first rises above its three-month, the following week has run wider on US indices, the yen and gold. That is range, not direction.' },
};
/** Which base rates fit a calendar: always the impact map when there are high-impact prints; pre-release ranging with payrolls or CPI; Monday and month-start profiles; the VIX inversion when inverted. */
export function evidenceFor(rows, mon, fri, { inverted = false } = {}) {
  const ids = [];
  if (rows.length) ids.push('event-impact-map');
  if (rows.some(x => x.ccy === 'USD' && /\b(non-?farm|payrolls|cpi)\b/i.test(x.event))) ids.push('pre-release-ranging');
  const days = [0, 1, 2, 3, 4].map(k => addDays(mon, k)), monthTurn = days.some(d => +d.slice(8) <= 2) || days.some(d => addDays(d, 3).slice(5, 7) !== d.slice(5, 7) && dow(d) === 5);
  ids.push('calendar-range-profile');
  if (monthTurn) ids.push('forecast-miss-month-end-fx');
  if (rows.some(x => x.big)) ids.push('surprise-size-pooled-fx');
  if (inverted) ids.push('vix-inversion');
  return ids.map(id => ({ id, ...WEEK_EVIDENCE[id] }));
}

// ── the week ahead, deeper (owner, 29 Nov 2026: the first Sunday run lasted 2 min 50 s and explained nothing) ──
/**
 * An ordinary half hour AT A CLOCK TIME: the median absolute move from hh:mm London to 30 minutes later over the last `days` weekdays of 15-minute bars (8 at least), so a 13:30 release
 * is set against other 13:30 half hours, not against the quiet Asian night. null without enough days.
 */
export function usualAt(m15, hm, { days = 20, min = 8 } = {}) {
  const bars = normBars(m15), [hh, mm] = String(hm ?? '').split(':').map(Number); if (!bars.length || !Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  const at = new Map(bars.map(b => [b.t, b]));
  const ds = [...new Set(bars.map(b => londonIso(b.t * 1000)))].filter(d => dow(d) >= 1 && dow(d) <= 5).sort(), a = [];
  for (const d of ds) { const t0 = londonMs(d, hh, mm) / 1000, b0 = at.get(t0), b1 = at.get(t0 + 900); if (b0 && b1 && b0.open > 0) a.push(Math.abs(b1.close / b0.open - 1) * 100); }
  const last = a.slice(-days); return last.length >= min ? median(last) : null;
}
/** The release study's market ids (js/releasePlaybook.js) that the desk prices as one of its own markets. */
export const PB_KEY = { eurusd: 'EURUSD', usdjpy: 'USDJPY', gbpusd: 'GBPUSD', gold: 'GOLD', nq: 'NQ', audusd: 'AUDUSD', usdcad: 'USDCAD' };
/**
 * The big releases of the week explained: one row per release (prints in the same currency at the same minute are one release), central-bank decisions left to the meetings, at most `cap`,
 * ranked by impact. Each carries its consensus and previous print as the calendar has them and, where the release study has the family (analysis/output/release_layer1 via
 * /api/release-layer1), the usual 30-minute move after it: the median absolute move over its past releases, for the desk market that moves most against an ordinary half hour
 * (usual(key, hm): the same clock half hour on the weekdays of the four weeks before, from 15-minute bars). HISTORY WITH ITS COUNT, never a forecast; no direction.
 */
export function releaseExplain(rows, { relRows = [], usual = () => null, cap = 4, minN = 8 } = {}) {
  const groups = [];
  for (const x of (rows ?? []).filter(y => !y.cb)) { const g = groups.find(q => q.ccy === x.ccy && q.ms === x.ms); if (g) g.rows.push(x); else groups.push({ ccy: x.ccy, ms: x.ms, rows: [x] }); }
  const pbs = {};
  const out = groups.map(g => {
    const rs = [...g.rows].sort((a, b) => rankScore(b) - rankScore(a)), lead = rs[0];
    const family = familyOf(lead.event, lead.ccy === 'USD' ? 'US' : lead.ccy);
    const pb = family ? (pbs[family] ??= playbook(relRows, family)) : null;
    let hist = null;
    if (pb?.markets) {
      for (const [id, m] of Object.entries(pb.markets)) {
        const key = PB_KEY[id], u = key ? usual(key, lead.time) : null; if (!key || !(u > 0) || !fin(m.abs30) || !(m.n >= minN)) continue;
        const x30 = m.abs30 / u; if (!hist || x30 > hist.x30) hist = { family, n: pb.n, from: pb.from ?? null, key, abs30: r(m.abs30, 3), usual30: r(u, 3), x30: r(x30, 1), nMarket: m.n };
      }
    }
    return { date: lead.date, day: lead.day, time: lead.time, ms: g.ms, ccy: g.ccy, event: lead.event, forecast: lead.forecast, previous: lead.previous, tier1: lead.tier1, big: lead.big,
      also: rs.slice(1).map(y => ({ event: y.event, forecast: y.forecast, previous: y.previous })), family, hist, score: Math.max(...rs.map(rankScore)) };
  });
  return out.filter(x => x.big || x.tier1).sort((a, b) => b.score - a.score || a.ms - b.ms).slice(0, cap).sort((a, b) => a.ms - b.ms);
}
/** The usual weekly range of the main markets (median high-to-low week over the previous 26 weeks, from the week block): history, not a forecast. */
export const RANGE_KEYS = ['GOLD', 'NQ', 'SPX500', 'EURUSD', 'USDJPY', 'GBPUSD'];
export function weekRanges(moves, keys = RANGE_KEYS) {
  return keys.map(k => (moves ?? []).find(m => m.key === k)).filter(m => m && fin(m.usualHl) && m.usualHl > 0).map(m => ({ key: m.key, usualHl: r(m.usualHl, 2), weeks: m.weeks ?? null }));
}

// ── the blocks ──
const CAP = { moves: 30, days: 5, cot: 7, cb: 9 };
/**
 * THE WEEK IN REVIEW. inp = { end (the Friday, ISO), now, daily: { KEY: daily bars }, m15: { KEY: 15-min bars }, records: { date: helix day record }, scores: { date: score file },
 * events, weekmap, g10Series, vixHist, core (the core central-bank pricing store; cbx only when no core), cot, reactions, items (published list) }. Every block that has no data is null and listed in `missing`.
 */
export function buildWeek(inp = {}) {
  const week = weekDates(inp.end ?? ''); if (!week.length) return { ok: false, error: 'end=YYYY-MM-DD' };
  const mon = week[0], fri = week[4], now = inp.now ?? Date.now(), missing = [];
  const dg = buildDigest({ week, records: inp.records ?? {}, events: inp.events ?? [], items: inp.items ?? [], now });
  const mv = weekMoves(inp.daily ?? {}, mon, fri); if (!mv.rows.length) missing.push('moves');
  // each day in one line: the stored briefing's headline and biggest mover where a record exists, else the bars
  const fromBars = dayMovers(inp.daily ?? {}, week);
  const days = week.map((date, i) => {
    const rec = inp.records?.[date], run = rec?.runs?.evening ?? rec?.runs?.morning ?? null, head = run?.headline?.headline ?? (typeof run?.headline === 'string' ? run.headline : null);
    const top = (run?.inputs?.movers ?? []).filter(m => m?.key && fin(m.vsUsual) && fin(m.oc)).sort((a, b) => Math.abs(b.vsUsual) - Math.abs(a.vsUsual))[0];
    if (top) return { date, label: dayLabel(date), src: 'record', key: top.key, oc: r(top.oc, 3), x: r(Math.abs(top.vsUsual), 2), headline: head ? String(head).slice(0, 160) : null };
    return { ...fromBars[i], headline: null };
  }).filter(d => d.key);
  if (!days.length) missing.push('days');
  const releases = weekReleases(inp.events ?? [], mon, fri, inp.m15 ?? {}, { now, reactions: inp.reactions ?? [], printed: inp.printed ?? [], history: inp.history ?? {} }); if (!releases.length) missing.push('releases');
  const decisions = releases.filter(x => x.cb).map(x => ({ date: x.date, time: x.time, ccy: x.ccy, bank: BANK[x.ccy] ?? x.ccy, event: x.event, actual: x.actual, forecast: x.forecast, previous: x.previous }));
  const priced = cbPriced(inp.cbx, inp.core); if (!priced.length && !decisions.length) missing.push('cb');
  const cbEv = cbEvents(inp.events ?? [], mon, fri), nextDec = nextDecisions(fri, inp.cbx, { core: inp.core });
  const rates = ratesWeek({ weekmap: inp.weekmap, g10Series: inp.g10Series, vixHist: inp.vixHist, end: fri }); if (!rates.us2y && !rates.g10.length) missing.push('rates');
  const cot = cotWeek(inp.cot, { asOf: fri, ...('cotCore' in inp ? { core: inp.cotCore } : {}) }); if (!cot) missing.push('cot');   // core cot (2026-12-03) when the route passes it
  const chain = dg.ok && dg.chain?.days?.length ? { broke: dg.chain.broke, healed: dg.chain.healed, stillBroken: dg.chain.stillBroken, days: dg.chain.days } : null; if (!chain) missing.push('chain');
  const score = scoreWeek(inp.scores); if (!score) missing.push('score');
  const next = dg.ok ? topEvents(calendarRows(inp.events ?? [], addDays(fri, 3), addDays(fri, 7)), 3) : [];
  const heat = dayHeat(inp.daily ?? {}, week, mv.rows.slice(0, 14).map(x => x.key));
  return { ok: true, kind: 'week', from: mon, to: fri, label: weekToLabel(fri), builtAt: new Date(now).toISOString(), dates: week, heat,
    moves: mv.rows.slice(0, CAP.moves), breadth: mv.breadth, days: days.slice(0, CAP.days), releases, cb: { decisions: decisions.slice(0, CAP.cb), priced: priced.slice(0, CAP.cb), events: cbEv.events, speakers: cbEv.speakers, speakerCount: cbEv.speakerCount, next: nextDec.slice(0, CAP.cb) },
    rates, cot: cot ? { ...cot, rows: cot.rows.slice(0, CAP.cot) } : null, chain, score, next, missing, recordDays: week.filter(d => inp.records?.[d]) };
}
/** THE WEEK AHEAD. inp = { start (the Monday, ISO), now, events, core (cbx only when no core), cot, vixHist, weekmap, reactions, closures: [{date, market, name, kind}], last: buildWeek() of the week before or null, move: { value, chg } or null,
 *  relRows: the release study's rows (/api/release-layer1), m15: { KEY: 15-minute bars of the four weeks before } for an ordinary half hour at each release's clock time }. */
export function buildWeekAhead(inp = {}) {
  const week = weekDates(inp.start ?? ''); if (!week.length) return { ok: false, error: 'start=YYYY-MM-DD' };
  const mon = week[0], fri = week[4], now = inp.now ?? Date.now(), missing = [];
  const rows = calendarRows(inp.events ?? [], mon, fri, { reactions: inp.reactions ?? [] }); if (!rows.length) missing.push('calendar');
  const priced = cbPriced(inp.cbx, inp.core);
  const meetings = oneDecision(rows.filter(x => x.cb)).map(x => ({ ...x, bank: BANK[x.ccy] ?? x.ccy, priced: priced.find(p => p.ccy === x.ccy) ?? null }));
  const closures = (Array.isArray(inp.closures) ? inp.closures : []).filter(c => c?.date >= mon && c?.date <= fri).slice(0, 12);
  const cot = cotWeek(inp.cot, { asOf: addDays(mon, -3), ...('cotCore' in inp ? { core: inp.cotCore } : {}) }); if (!cot) missing.push('cot');
  const rates = ratesWeek({ weekmap: inp.weekmap, g10Series: {}, vixHist: inp.vixHist, end: addDays(mon, -3) });
  const vol = rates.vix || rates.curve ? { vix: rates.vix, curve: rates.curve, move: inp.move ?? null } : null; if (!vol) missing.push('vol');
  const evidence = evidenceFor(rows, mon, fri, { inverted: !!rates.curve?.inverted });
  const L = inp.last?.ok ? inp.last : null;
  const last = L ? { label: L.label, top: (L.moves ?? []).slice(0, 2).map(m => ({ key: m.key, oc: m.oc, moveX: m.moveX })), breadth: L.breadth, releases: (L.releases ?? []).length } : null;
  const usual = typeof inp.usual === 'function' ? inp.usual : (key, hm) => { const u = usualAt(inp.m15?.[key], hm); return u > 0 ? u : null; };
  const explain = releaseExplain(rows, { relRows: inp.relRows ?? [], usual }); if (!explain.length) missing.push('explain');
  const cbev = cbEvents(inp.events ?? [], mon, fri), ranges = weekRanges(L?.moves); if (!ranges.length) missing.push('ranges');
  return { ok: true, kind: 'weekahead', from: mon, to: fri, label: weekAheadLabel(mon, fri), builtAt: new Date(now).toISOString(),
    events: rows.slice(0, 40), top: topEvents(rows, 3), counts: { high: rows.length, byDay: week.map(d => ({ date: d, day: dayLabel(d), n: rows.filter(x => x.date === d).length })) },
    meetings, priced: priced.slice(0, CAP.cb), nextDecisions: nextDecisions(addDays(mon, -1), inp.cbx, { core: inp.core }).slice(0, CAP.cb), closures, cot: cot ? { ...cot, rows: cot.rows.slice(0, CAP.cot) } : null, vol, evidence, last,
    explain, cbEvents: cbev, ranges, missing };
}
