/**
 * Event-day context: when a release, rate decision, Budget or refunding is today (or due within a day), what the same kind of
 * event did before, measured by Release Reaction (Layer 1, analysis/output/release_layer1/, KV release_layer1_v1), and what
 * this desk has tested about it. Plus the rate-legs line: which country's front end and which bond futures moved in the latest
 * session (the cog-chart legs, analysis/output/cog_chart/).
 *
 * Shared by the morning brief, the per-pair analysis, today.html and atlas.html through /api/event-day, so every paragraph
 * that mentions an event quotes the same numbers. Sizes and continuation shares only: Release Reaction is descriptive
 * (register row release-layer1), and every tested direction claim on these events is null or underpowered, so no line here
 * says which way anything goes.
 *
 * Pure. Tested in js/eventDayContext.test.mjs.
 */
import { sessionBefore, targetHolidays, usMarketDays } from './marketCalendars.js';
const MINUS = '−';
const UNIT = { sofr: 'bp', eur: 'bp', spr: 'bp', zt: '%', zn: '%', dx: '%', nq: '%', es: '%', eurusd: '%', gbpusd: '%', usdjpy: '%', gold: '%', vix: 'pt', vxn: 'pt', gilt: '%', bund: '%', ftse: '%', dax: '%', nikkei: '%' };
const LABEL = { sofr: 'SOFR Sep26 leg', eur: 'Euribor Mar27 leg', zt: 'US 2y note future', zn: 'US 10y note future', dx: 'dollar index', nq: 'Nasdaq', es: 'S&P 500',
  eurusd: 'EUR/USD', gbpusd: 'GBP/USD', usdjpy: 'USD/JPY', gold: 'gold', vix: 'VIX', vxn: 'VXN', gilt: '10y gilt (price)', bund: '10y Bund (price)', ftse: 'FTSE 100', dax: 'DAX', nikkei: 'Nikkei 225' };

const US_ASSETS = ['zn', 'dx', 'eurusd', 'usdjpy', 'gold', 'nq'];
// What each family's evidence says, in the ledger's own words (js/deskEvidence.js). Ids are quoted so the reader can look them up.
const US_DATA = 'Tested here: the surprise explains the first 15 minutes and gives no evidence on the next hour to five days (rate-surprise-eurusd, rate-surprise-nq, underpowered); release days run wider than ordinary days, but a BIGGER surprise was not shown to widen them further (surprise-size, re-banked underpowered 2026-11-28), never a direction.';
const CB = 'Tested here: a rate-decision day has run wider than a matched ordinary day (EUR/USD +0.38 ATR on the day, GBP/USD +0.38 the session after, S7 as run); the size of the surprise was not shown to matter (surprise-size, re-banked underpowered 2026-11-28); no direction rule has passed.';
export const FAMILIES = {
  NFP: { name: 'US payrolls', ccys: ['USD'], assets: US_ASSETS, evidence: US_DATA },
  CPI: { name: 'US CPI', ccys: ['USD'], assets: US_ASSETS, evidence: US_DATA },
  RETAIL: { name: 'US retail sales', ccys: ['USD'], assets: US_ASSETS, evidence: US_DATA },
  PCE: { name: 'US PCE inflation', ccys: ['USD'], assets: US_ASSETS, evidence: US_DATA },
  FOMC: { name: 'FOMC decision', ccys: ['USD'], assets: [...US_ASSETS, 'vix'], evidence: US_DATA },
  ECB: { name: 'ECB decision', ccys: ['EUR'], assets: ['eurusd', 'bund', 'dax', 'eur'], evidence: CB },
  BOE: { name: 'BoE decision', ccys: ['GBP'], assets: ['gbpusd', 'gilt', 'ftse'], evidence: CB },
  BOJ: { name: 'BoJ decision', ccys: ['JPY'], assets: ['usdjpy', 'nikkei'], evidence: CB + ' The BoJ minute is found from the largest USD/JPY move, which flatters the first minutes but not the 30-minute figure.' },
  UKFISCAL: { name: 'UK Budget / fiscal statement', ccys: ['GBP'], assets: ['gilt', 'gbpusd', 'ftse'],
    evidence: 'Tested here (fiscal-reaction-uk-size, underpowered; 32 events 2010-2026): a Budget widens the gilt swing while it is read (high-to-low 1.6x an ordinary day, described) but has not left a bigger net move by the end of the window; no direction from gilt-sales revisions (fiscal-reaction-uk-direction, underpowered).' },
  REFUNDING: { name: 'US Treasury refunding', ccys: ['USD'], assets: ['zn', 'dx', 'nq'],
    evidence: 'Tested here (fiscal-reaction-us-size: banked null on 75 statements 2008-2026, reopened by a code audit, not settled): a refunding statement was not shown to be a market event for the 10y on the day, and coupon-size changes give no direction (fiscal-reaction-us-direction, null).' },
};

const fmt = (v, unit, dp) => `${v > 0 ? '+' : v < 0 ? MINUS : ''}${Math.abs(v).toFixed(dp ?? (unit === 'bp' ? 1 : 2))}${unit === 'pt' ? ' pt' : unit}`;
const size = (v, unit) => `${Math.abs(v).toFixed(unit === 'bp' ? 1 : 2)}${unit === 'pt' ? ' pt' : unit}`;
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// One formatter each, built once. They used to be built inside the arrow functions, once per event row: native ICU memory V8 does not count (about 1 GB at boot; see js/marketHistory.js londonDate).
const _LON_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }), _LON_CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
export const londonDate = ms => _LON_DATE.format(new Date(ms));
const londonClock = ms => _LON_CLOCK.format(new Date(ms));

/** Past events of one family before `beforeMs`: per asset, the median 30-minute size, the median 4-hour size and how often the 4-hour move kept the 30-minute sign. */
export function familyHistory(rows, family, beforeMs) {
  const fam = FAMILIES[family]; if (!fam) return null;
  const past = rows.filter(r => r.family === family && Date.parse(r.t) < beforeMs && r.M);
  const assets = {};
  for (const k of fam.assets) {
    const m30 = [], m240 = [], keep = [];
    for (const r of past) {
      const m = r.M[k]; if (!m || m.m30 == null) continue;
      m30.push(Math.abs(m.m30));
      if (m.m240 != null) { m240.push(Math.abs(m.m240)); if (Math.abs(m.m30) > 1e-9) keep.push(Math.sign(m.m240) === Math.sign(m.m30)); }
    }
    if (m30.length) assets[k] = { n: m30.length, med30: median(m30), med240: median(m240), keepN: keep.length, keep: keep.filter(Boolean).length, all30: m30 };
  }
  const first = past.length ? past.map(r => r.t).sort()[0].slice(0, 7) : null;
  return { family, n: past.length, first, assets };
}

/** The events on today's London date, plus anything due within the next 24 hours. `rows` = Release Reaction rows (history and live), `ahead` = the live push's schedule. */
export function eventsToday(rows = [], ahead = [], now = Date.now()) {
  const today = londonDate(now), seen = new Map();
  for (const e of [...rows, ...ahead]) {
    const t = Date.parse(e.t); if (!Number.isFinite(t) || !FAMILIES[e.family]) continue;
    if (!(londonDate(t) === today || (t > now && t - now <= 24 * 3600e3))) continue;
    const key = `${londonDate(t)}|${e.family}`, had = seen.get(key);      // one event per family per London day: a measured row beats a schedule entry
    if (!had || (e.M && !had.M)) seen.set(key, { ...e, id: `${e.t}|${e.family}`, ms: t });
  }
  return [...seen.values()].sort((a, b) => a.ms - b.ms);
}

/** One event's paragraph: what the previous ones did, what this one has done so far (once 30 minutes have passed), and the evidence. */
export function eventLine(ev, hist, now = Date.now()) {
  const fam = FAMILIES[ev.family], released = ev.ms <= now;
  const day = londonDate(ev.ms) === londonDate(now) ? 'today' : 'tomorrow', clockFree = ev.family === 'BOJ' && !ev.M;      // a BoJ statement has no fixed time until it lands
  const when = clockFree ? `due ${day} in the Tokyo morning, usually 02:30-04:00 UTC` : released ? `released ${londonClock(ev.ms)} London` : `due ${londonClock(ev.ms)} London ${day}`;
  const parts = [`${ev.name ?? fam.name} (${when})`];
  const A = Object.entries(hist?.assets ?? {}).filter(([, a]) => a.n >= 3);
  if (A.length) {
    const n = Math.max(...A.map(([, a]) => a.n));
    parts.push(`: over the ${n} previous ${fam.name} events in the Release Reaction record (from ${hist.first}${n < 8 ? ', a small sample' : ''}), the typical first-30-minute move, either way, was `
      + A.map(([k, a]) => `${LABEL[k]} ${size(a.med30, UNIT[k])}`).join(', '));
    const kept = A.filter(([, a]) => a.keepN >= 3).map(([k, a]) => `${LABEL[k]} ${a.keep} of ${a.keepN}`);
    if (kept.length) parts.push(`. The 4-hour move pointed the same way as the 30-minute move in: ${kept.join(', ')}`);
  } else parts.push(': too few earlier events of this kind in the Release Reaction record to summarise');
  if (released && now - ev.ms >= 30 * 60e3 && ev.M) {
    const today = A.map(([k, a]) => { const v = ev.M[k]?.m30; if (v == null) return null; const below = a.all30.filter(x => x < Math.abs(v)).length;
      return `${LABEL[k]} ${fmt(v, UNIT[k])} (${below === 0 ? `smaller than all ${a.n} before it` : below === a.n ? `bigger than all ${a.n} before it` : `bigger than ${below} of ${a.n}`})`; }).filter(Boolean);
    if (today.length) parts.push(`. This one, at 30 minutes: ${today.join(', ')}`);
  }
  parts.push(`. Descriptive history, not a forecast. ${fam.evidence}`);
  return parts.join('');
}

/** Everything for a page or a prompt. `ccys` (optional) keeps only the events for those currencies. */
export function eventDay(rows = [], ahead = [], { now = Date.now(), ccys = null } = {}) {
  const want = ccys ? new Set(ccys.map(c => String(c).toUpperCase())) : null;
  const events = eventsToday(rows, ahead, now).filter(e => !want || FAMILIES[e.family].ccys.some(c => want.has(c)));
  return events.map(ev => {
    const hist = familyHistory(rows, ev.family, ev.ms);
    return { id: ev.id, family: ev.family, name: ev.name ?? FAMILIES[ev.family].name, t: ev.t, released: ev.ms <= now, ccys: FAMILIES[ev.family].ccys, line: eventLine(ev, hist, now) };
  });
}

// ── The schedule when the laptop's live push (which carries what is ahead) is not running: the desk's hand-kept calendars ──
/** UTC ms of a wall-clock time in a zone (two passes cover a DST edge). */
export function zonedMs(date, hhmm, tz) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number), want = Date.UTC(y, mo - 1, d, h, mi);
  let t = want;
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
    t += want - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  }
  return t;
}
const US_DATA_NAMES = [['NFP', /non.?farm/i], ['CPI', /CPI|consumer price/i], ['RETAIL', /retail sales/i], ['PCE', /PCE/i]];
/** Schedule entries ({t, family, name}) from js/fomcCalendar.js, ecbCalendar, boeCalendar, bojCalendar, fiscalEvents and the calendar feed (US data releases only).
 *  Times by the same rules as scripts/release_layer1/cb_schedule.py: ECB 14:15 Frankfurt, BoE 12:00 London, BoJ 03:00 UTC (placeholder: the statement has no fixed time), FOMC 14:00 New York. */
export function scheduleFromCalendars({ fomc = [], ecb = [], boe = [], boj = [], fiscal = [], calendar = [] } = {}) {
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z', out = [];
  for (const m of fomc) out.push({ t: iso(zonedMs(m.date, '14:00', 'America/New_York')), family: 'FOMC', name: 'FOMC decision' });
  for (const m of ecb) out.push({ t: iso(zonedMs(m.date, '14:15', 'Europe/Berlin')), family: 'ECB', name: 'ECB rate decision' });
  for (const m of boe) out.push({ t: iso(zonedMs(m.date, '12:00', 'Europe/London')), family: 'BOE', name: 'BoE rate decision' });
  for (const m of boj) out.push({ t: `${m.date}T03:00:00Z`, family: 'BOJ', name: 'BoJ rate decision' });
  for (const f of fiscal) if (Number.isFinite(f.ms)) out.push({ t: iso(f.ms), family: f.kind === 'refunding' ? 'REFUNDING' : 'UKFISCAL', name: f.title });
  for (const e of calendar) {
    if (String(e.country).toUpperCase() !== 'US' || String(e.impact).toLowerCase() !== 'high' || !Number.isFinite(e.ms)) continue;
    const hit = US_DATA_NAMES.find(([, re]) => re.test(e.event ?? '')); if (hit) out.push({ t: iso(e.ms), family: hit[0], name: e.event });
  }
  return out;
}

// ── Rate legs: the latest session's move in each country's front end and bond futures ──
/**
 * THE CONTRACTS ROLL BY RULE (2026-12-30). They used to be written here as December 2026 codes: Euribor Dec26 stopped trading on 14 December and went on being
 * printed as a live leg under the newest leg's time. Now the short-rate legs are worked out from the exchange's own last-trading-day rule, and the bond legs are the
 * laptop's rolling fronts (scripts/ibkr/continuous.py), whose current contract is named on the row.
 *   SOFR and €STR 3-month: the last trading day is the business day before the 3rd Wednesday of the month three months AFTER the contract month.
 *   Euribor 3-month: two TARGET days before the 3rd Wednesday of the contract month itself.
 */
const QCODE = { 3: 'H', 6: 'M', 9: 'U', 12: 'Z' }, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayIso = ms => new Date(ms).toISOString().slice(0, 10);
const thirdWednesday = (y, m) => { const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return Date.UTC(y, m - 1, 1 + ((3 - first + 7) % 7) + 14); };
function businessDaysBefore(ms, n, holidays) {
  let t = ms, left = n;
  while (left > 0) { t -= 864e5; const wd = new Date(t).getUTCDay(), y = new Date(t).getUTCFullYear(); if (wd % 6 && !holidays(y).some(h => h.date === dayIso(t) && !/early/i.test(h.kind))) left--; }
  return t;
}
/** The last trading day (YYYY-MM-DD) of a quarterly short-rate contract. kind: 'sofr' (SOFR, €STR) or 'euribor'. */
export function lastTradingDay(kind, y, m, holidays = kind === 'euribor' ? targetHolidays : usMarketDays) {
  if (kind === 'euribor') return dayIso(businessDaysBefore(thirdWednesday(y, m), 2, holidays));
  const m2 = m + 3 > 12 ? m - 9 : m + 3, y2 = m + 3 > 12 ? y + 1 : y;
  return dayIso(businessDaysBefore(thirdWednesday(y2, m2), 1, holidays));
}
/** The first `n` quarterly contracts still trading on `day`, nearest first: [{ y, m, code: 'Z6', month: 'Dec26' }]. */
export function liveQuarterlies(kind, day, n = 1, holidays) {
  const out = []; let y = +day.slice(0, 4) - 1, m = 9;
  while (out.length < n) {
    if (lastTradingDay(kind, y, m, holidays) >= day) out.push({ y, m, code: `${QCODE[m]}${y % 10}`, month: `${MON[m - 1]}${String(y).slice(2)}` });
    m += 3; if (m > 12) { m = 3; y++; }
  }
  return out;
}
/**
 * The SECOND quarterly contract over time (TradingView's SR32! / I2!): [{ from: epoch s, name }] for every roll up to `now`, starting with the contract `first` was
 * paired against. A contract gives way on the last trading day of the front one, as the episodes engine's hand-written December 2026 rolls did.
 */
export function secondQuarterlyRolls(kind, prefix, afterDay, now = Date.now(), holidays) {
  const out = []; let day = afterDay;
  for (let k = 0; k < 40; k++) {
    const front = liveQuarterlies(kind, day, 3, holidays), ltd = lastTradingDay(kind, front[0].y, front[0].m, holidays), from = Date.parse(`${ltd}T00:00:00Z`) / 1000;
    if (from * 1000 > now) break;
    out.push({ from, name: `${prefix}${front[2].code}` });
    day = dayIso(Date.parse(`${ltd}T00:00:00Z`) + 864e5);
  }
  return out;
}
/** The legs of the line on `now`: [leg file name, label, area, contract month or null (a rolling front names its own)]. */
export function frontLegs(now = Date.now()) {
  const day = londonDate(now), us = liveQuarterlies('sofr', day, 2), es = liveQuarterlies('sofr', day, 1, targetHolidays)[0], eu = liveQuarterlies('euribor', day, 1)[0];
  return [
    ...us.map(q => [`SR3${q.code}`, `SOFR ${q.month}`, 'US', q.month]), ['ZT1', 'US 2y note future', 'US', null], ['ZN1', 'US 10y note future', 'US', null],
    [`ER3${es.code}`, `€STR ${es.month}`, 'euro area', es.month], [`I${eu.code}`, `Euribor ${eu.month}`, 'euro area', eu.month],
    ['GBS1', 'Schatz (German 2y) future', 'euro area', null], ['GBL1', 'Bund future', 'euro area', null], ['BTP1', 'BTP (Italy 10y) future', 'euro area', null],
  ];
}
/** The contract month in a contract's own name: ZNH7 -> Mar27, FGBL2703 -> Mar27 (a one-digit year is read as the year nearest `now`). */
export function contractMonth(name, now = Date.now()) {
  const e = /(\d{2})(\d{2})$/.exec(String(name ?? '')); if (e && +e[2] >= 1 && +e[2] <= 12) return `${MON[+e[2] - 1]}${e[1]}`;
  const c = /([FGHJKMNQUVXZ])(\d)$/.exec(String(name ?? '')); if (!c) return null;
  const y0 = new Date(now).getUTCFullYear(), y = [y0 - 1, y0, y0 + 1, y0 + 2, y0 + 3].find(v => v % 10 === +c[2]);
  return y ? `${MON['FGHJKMNQUVXZ'.indexOf(c[1])]}${String(y).slice(2)}` : null;
}
const sessionsOf = t => { const out = new Map(); t.forEach((s, i) => { const d = londonDate(s * 1000); out.set(d, i); }); return [...out]; };   // [London date, index of its last bar]
const longDate = d => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`;

/**
 * legs: { name: { kind: 'rate'|'price', m5: { t: [epoch s], c: [] }, contract?: the contract a rolling front is on now, since?: epoch s of that contract's first bar } }.
 * Rate legs are prices too (100 − rate), so a move in bp = −Δprice × 100. Every row carries its OWN last bar; a leg whose last session is older than the last
 * trading day is marked not updated. A change that would reach back across a roll is left out: the step between two contracts is not a market move.
 */
export function frontEnds(legs = {}, { now = Date.now() } = {}) {
  const rows = [], due = sessionBefore(londonDate(now));
  for (const [name, plain, area, month] of frontLegs(now)) {
    const L = legs[name]; const t = L?.m5?.t, c = L?.m5?.c; if (!t?.length) continue;
    const ok = t.map((_, i) => i).filter(i => c[i] != null); if (ok.length < 2) continue;
    const tt = ok.map(i => t[i]), cc = ok.map(i => c[i]), S = sessionsOf(tt); if (S.length < 2) continue;
    const last = S.at(-1)[1], base1 = S.at(-2)[1], base5 = S.at(-Math.min(6, S.length))[1], since = Number.isFinite(L.since) ? L.since : -Infinity;
    const ch = b => tt[b] < since ? null : L.kind === 'rate' ? -(cc[last] - cc[b]) * 100 : (cc[last] / cc[b] - 1) * 100;
    const own = month ?? contractMonth(L.contract, now), session = S.at(-1)[0];
    rows.push({ name, label: month || !own ? plain : `${plain} ${own}`, area, month: own, unit: L.kind === 'rate' ? 'bp' : '%', session, asOf: tt[last] * 1000, stale: session < due, d1: ch(base1), d5: S.length >= 6 ? ch(base5) : null });
  }
  if (!rows.length) return { rows, line: null, stale: null };
  const asOf = Math.max(...rows.map(r => r.asOf)), session = rows.find(r => r.asOf === asOf).session, stale = rows.every(r => r.stale);
  const dp = r => r.unit === 'bp' ? 1 : 2;
  const one = r => `${r.label} ${r.d1 == null ? 'new contract, no change yet' : fmt(r.d1, r.unit, dp(r))}${r.d5 != null ? ` (5 sessions ${fmt(r.d5, r.unit, dp(r))})` : ''}${r.session !== session ? ` [last bar ${longDate(r.session)}${r.stale ? ', NOT UPDATED since' : ''}]` : ''}`;
  // the two front ends compared over the same contract month, both on the same session
  const eu = rows.find(r => /^I[HMUZ]/.test(r.name)) ?? rows.find(r => r.name.startsWith('ER3')), us = rows.find(r => r.name.startsWith('SR3') && r.month === eu?.month);
  const lead = us && eu && us.session === eu.session && us.d1 != null && eu.d1 != null ? ` The US front end (${us.label}) moved ${size(us.d1, 'bp')} against the euro front end's (${eu.label}) ${size(eu.d1, 'bp')}, so ${Math.max(Math.abs(us.d1), Math.abs(eu.d1)) < 2 ? 'neither moved much' : Math.abs(us.d1) > 1.5 * Math.abs(eu.d1) ? 'the US side did the moving' : Math.abs(eu.d1) > 1.5 * Math.abs(us.d1) ? 'the euro side did the moving' : 'neither side clearly led'}.` : '';
  const line = `RATE LEGS, latest session ${session} (futures, newest bar ${londonClock(asOf)} London${stale ? `; NOT UPDATED for ${Math.round((now - asOf) / 3600e3)} hours, so this is not today` : ''}). Short-rate legs in bp of implied rate; bond futures as PRICE change (price down = yields up): `
    + rows.map(one).join('; ') + `.${lead} Context only: these move with FX and the indices in the same bar, and no lead from them survived testing (stir-wide-scan and spread-episodes-eurusd null; stir-composite-nq null but reopened by a code audit, not settled).`;
  return { rows, line, stale, asOf };
}
