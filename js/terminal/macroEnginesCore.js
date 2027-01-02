/**
 * Macro engines board (Desk Terminal, Macro tab): the shaping behind the currency x indicator heatmap.
 *
 * Why it exists. The terminal showed one composite per currency (the Macro scorecard); the per-currency engines that make it
 * up (labour, CPI, PPI, GDP, PMI/ISM, retail sales, trade, confidence) reached the AI analysts only. Each engine stores a
 * score, the latest level and its date, but no consensus and no history, so a cell built from the engines alone could not
 * say "this print beat expectations". The surprise store (/api/econ-surprise) holds every release with consensus and
 * prior for all eight currencies, so the cell is built from that: the family's headline release, what it printed against
 * what was expected, sized by that release's own history (z, js/econSurprise.js scoreReleases, polarity-adjusted so
 * positive = stronger economy than expected; unemployment, claims and trade deficits are inverted there).
 * The engine reading is carried beside it (score, as-of date, age, stale/discontinued) and shown in the drawer, so the
 * composite on the row is visibly the sum of its parts.
 *
 * It describes. Surprise size is tested for the release session's RANGE (deskEvidence 'surprise-size'); no direction is
 * claimed here, and a cell's colour is the sign of the surprise in economic-strength terms, never a market direction.
 * Pure: no fetch, no KV, no DOM. Tested in js/terminal/macroEngines.test.mjs.
 */
import { scoreReleases, parseCalNumber, polarityFor, COUNTRY_TO_CCY } from '../econSurprise.js';

export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];

/** key, column label, the scorecard dimension that is the same family, and the engine page. */
export const FAMILIES = [
  { key: 'labour', label: 'Labour', dim: 'laborMarket', page: 'labor-market.html' },
  { key: 'cpi', label: 'Inflation', dim: 'cpi', page: 'cpi.html' },
  { key: 'ppi', label: 'PPI', dim: 'ppi', page: 'ppi.html' },
  { key: 'gdp', label: 'Growth', dim: 'gdp', page: 'gdp.html' },
  { key: 'pmi', label: 'PMI / ISM', dim: 'ism', page: 'ism.html' },
  { key: 'retail', label: 'Retail sales', dim: 'retailSales', page: 'retail-sales.html' },
  { key: 'trade', label: 'Trade', dim: 'tradeBalance', page: 'trade-balance.html' },
  { key: 'confidence', label: 'Confidence', dim: 'consumerConfidence', page: 'consumer-confidence.html' },
];
export const FAMILY_BY_KEY = Object.fromEntries(FAMILIES.map(f => [f.key, f]));

/**
 * Which releases are a family's headline. Titles are the vendors' own (lower-cased, anchored): the regional euro-area
 * releases ("German ...", "French ...") do not match, so the EUR cell is the euro-area print. Lower rank = preferred
 * when two series printed within a few days of each other; otherwise the most recent print is the cell.
 */
const RULES = {
  labour: [[/^non-farm employment change$/, 1], [/^unemployment rate( s\.a\.?)?$/, 2], [/^employment change( q\/q| 3m\/3m)?$/, 3], [/^claimant count change$/, 4], [/^(average hourly earnings m\/m|average earnings index 3m\/y|wage price index q\/q|average cash earnings y\/y)$/, 5]],
  cpi: [[/^(cpi y\/y|cpi flash estimate y\/y|final cpi y\/y|national cpi|monthly cpi indicator)$/, 1], [/^cpi q\/q$/, 2], [/^cpi m\/m$/, 3], [/^(core cpi( flash estimate)? y\/y|final core cpi y\/y|core cpi m\/m|trimmed mean cpi q\/q|national core cpi)$/, 4], [/^tokyo core cpi( y\/y)?$/, 5]],
  ppi: [[/^ppi( output)?( (m\/m|y\/y|q\/q))?$/, 1], [/^ppi input( (m\/m|y\/y|q\/q))?$/, 2], [/^core ppi m\/m$/, 3]],
  gdp: [[/^(advance |prelim |flash |second estimate |final )?gdp( (q\/q|m\/m|y\/y))?$/, 1], [/^monthly gdp 3m\/3m change$/, 2]],
  pmi: [[/^ism manufacturing pmi$/, 0], [/^((flash |final )?manufacturing pmi|ivey pmi|s&p global manufacturing pmi|hcob eurozone manufacturing pmi|procure\.ch manufacturing pmi|business nz pmi)$/, 1], [/^(ism services pmi|(flash |final )?services pmi|tankan manufacturing index|tankan large manufacturers index|s&p global services pmi|hcob eurozone services pmi)$/, 2], [/^(kof economic barometer|philly fed manufacturing index|empire state manufacturing index)$/, 3]],
  retail: [[/^retail sales( (m\/m|y\/y|q\/q))?$/, 1], [/^core retail sales( m\/m)?$/, 2], [/^brc retail sales monitor$/, 3]],
  trade: [[/^(goods )?trade balance$/, 1]],
  confidence: [[/^(cb consumer confidence|(gfk|westpac|nationwide) consumer confidence)$/, 1], [/^(prelim|revised) uom consumer sentiment$/, 2], [/consumer (confidence|sentiment)/, 3], [/^household confidence$/, 3]],
};
// The live prints come from two calendars with different titles: ForexFactory ("Flash Manufacturing PMI", "CPI y/y") carried the actual until
// 2025-04, Nasdaq ("HCOB Eurozone Manufacturing PMI", "Monthly CPI Indicator") carries it now. Matching only the ForexFactory titles left a
// cell on a print from 2025 while the same release printed this week under its Nasdaq name (review 2026-11-27): both are listed above.

/** How far apart the family's competing series may be for the more headline one (lower rank) to win; inflation looks wider so the headline
    y/y beats a later regional (Tokyo) print in the same month. */
const PICK_WINDOW_DAYS = { cpi: 10 };
/** The one rank-0 release (the US ISM manufacturing index) stays the cell until its own next print is due: S&P Global's later flash is not the number the market trades. */
const LEAD_WINDOW_DAYS = 35;

/** The unit a print is in, from its title; a few vendor titles carry none and are y/y by definition. '' when the title does not say. */
/** The unit of a cell for one economy: the US GDP headline is quarter on quarter at an ANNUALISED rate (the calendar's title says only "q/q"; 2026-12-29: 4.3% read as a plain quarter). */
/** Calendar titles that say no unit, with the measure the statistics office publishes under them (2026-12-29: Japan's GDP read "−0.2%" with nothing beside it).
 *  Japan's "GDP" equals the "Prelim GDP q/q" print of the same day (8 Sept 2026, 0.4%); Japan's and Switzerland's retail headline is on the year; Canada's is on the month;
 *  New Zealand's producer prices and retail sales are quarterly; Westpac's Australian figure is the monthly CHANGE of its index, not the index. */
const TITLE_UNITS = { 'JPY|gdp': 'q/q', 'JPY|retail sales': 'y/y', 'CHF|retail sales': 'y/y', 'CAD|retail sales': 'm/m', 'NZD|retail sales': 'q/q', 'NZD|ppi output': 'q/q', 'AUD|westpac consumer sentiment': 'm/m change' };
export const unitFor = (ccy, family, event) => { const u = unitOf(event) || TITLE_UNITS[`${ccy}|${String(event ?? '').trim().toLowerCase()}`] || ''; return ccy === 'USD' && family === 'gdp' && u === 'q/q' && /gdp/i.test(String(event ?? '')) && !/price|deflator/i.test(String(event ?? '')) ? 'q/q annualised' : u; };
/** The same rule for a cell already built (an older server's payload says "q/q"). */
export const shownUnit = (ccy, c) => (!c?.unit || c.unit === 'q/q' ? unitFor(ccy, c?.family, c?.event) : c.unit);
export function unitOf(event) {
  const t = String(event ?? '').trim().toLowerCase();
  const m = t.match(/(m\/m|q\/q|y\/y|3m\/3m|3m\/y)/); if (m) return m[1];
  if (/^(national (core )?cpi|monthly cpi indicator|tokyo core cpi|tokyo cpi)$/.test(t) || /\byoy\b/.test(t)) return 'y/y';
  return '';
}

/** Which measure a labour cell is: the column carries payrolls for the US and the jobless rate for the rest, so the cell says which (2026-12-29). */
export const measureOf = c => (c?.family !== 'labour' ? '' : /unemployment/i.test(c.event ?? '') ? 'jobless' : /claimant/i.test(c.event ?? '') ? 'claims' : /employment/i.test(c.event ?? '') ? 'jobs' : 'pay');

/** Whole London calendar days from a print to now: the age read 12d at 09:25 and 13d at 10:10 on the same morning when it counted 24-hour periods (2026-12-29). */
const londonDay = ms => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms)));
export const calendarDays = (ms, now = Date.now()) => (Number.isFinite(ms) && Number.isFinite(now) ? Math.max(0, Math.round((londonDay(now) - londonDay(ms)) / 864e5)) : null);

/** A "prior" that cannot belong to its series: more than twice the largest quarter among the prints beside it on a plain q/q growth series (Switzerland, 30 Nov 2026: prior 1.7%
 *  on quarters of 0.1% to 0.7%; the feed appears to carry the y/y figure there). Shown as "–" with that reason, never as the last quarter. */
export function doubtfulPrior(c, x) {
  if (c?.family !== 'gdp' || c.unit !== 'q/q') return false;
  const v = Math.abs(parseCalNumber(x?.prev) ?? NaN), near = (c.prints ?? []).map(p => Math.abs(p.value)).filter(Number.isFinite);
  return Number.isFinite(v) && near.length >= 4 && v > 1 && v > 2 * Math.max(...near);
}

/** Canada's retail release carries two figures a minute apart under one title: the month's print (with a consensus) and the office's advance estimate of the NEXT month (none).
 *  The advance figure is checked by the next release's own print: 20 Nov said −1.5% for October, 18 Dec printed −1.0%. True for the advance row. */
export const isAdvanceRow = (x, rows) => (x?.estimate == null || x.estimate === '') && (rows ?? []).some(r => r !== x && Math.abs(r.ms - x.ms) < 5 * 60e3 && r.ms !== x.ms && r.estimate != null && r.estimate !== '');

/**
 * THE PERIOD A PRINT IS FOR (panel review, 1 Jan 2027: "print the reference month instead of 'released'"). A calendar carries only the day a figure came out; each office's
 * own timetable says which month or quarter that is. Quarterly figures: the quarter before. Monthly ones: the month before, except the slower ones named here (euro-area and
 * Japanese unemployment, UK three-month averages, Japanese pay) and a survey's or an inflation flash's own month. -> { date: 'YYYY-MM-01', quarter, span? } or null.
 */
const LOCAL_H = { JPY: 9, AUD: 10, NZD: 12 };
export function periodFor(ccy, family, event, ms) {
  if (!Number.isFinite(ms)) return null;
  const t = String(event ?? '').toLowerCase(), day = new Date(ms + (LOCAL_H[ccy] ?? 0) * 36e5), first = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10), back = n => first(day.getUTCFullYear(), day.getUTCMonth() - n), lag = d => { const x = new Date(day.getTime() - d * 864e5); return first(x.getUTCFullYear(), x.getUTCMonth()); };
  const monthly = date => ({ date, quarter: false }), lastQuarter = () => ({ date: first(day.getUTCFullYear(), Math.floor(day.getUTCMonth() / 3) * 3 - 3), quarter: true });
  if (/q\/q|wage price index|labou?r cost/.test(t) || (family === 'gdp' && !/m\/m|3m\/3m/.test(t)) || (ccy === 'NZD' && (family === 'cpi' || family === 'labour'))) return lastQuarter();
  if (family === 'gdp') return monthly(back(2));
  if (family === 'pmi') return monthly(/s&p global|hcob|flash/.test(t) && day.getUTCDate() >= 10 ? back(0) : back(1));
  if (family === 'cpi') return monthly(/tokyo/.test(t) || (/flash/.test(t) && day.getUTCDate() >= 25) ? back(0) : back(1));
  if (family === 'labour') return ccy === 'GBP' && !/claimant/.test(t) ? { date: back(2), quarter: false, span: 3 } : ccy === 'EUR' ? monthly(lag(38)) : ccy === 'JPY' ? monthly(/unemployment/.test(t) ? lag(32) : back(2)) : monthly(back(1));
  return monthly(back(1));
}

/**
 * A RELEASE IS SCORED ONCE, AT ITS FIRST ESTIMATE (panel review, 1 Jan 2027). The cell holds the newest version of a figure, and a final version is forecast from the first one,
 * so it nearly always reads "in line": euro inflation was "3.7% as expected" on 17 Dec when the first estimate on 1 Dec had missed (3.7% against 3.8%). Where the cell holds a later
 * version and the first one for the same period is held beside it (`also`), this returns that one, scored by the same rule; otherwise the cell itself. Only the scoring uses it: the
 * figure printed is still the newest.
 */
const FIRST_OF = [
  { fam: 'cpi', later: /^final (core )?cpi y\/y$/i, first: /^(core )?cpi flash estimate y\/y$/i, core: /core/i, days: 35 },
  { fam: 'gdp', later: /^(final|second estimate|prelim) gdp q\/q$/i, first: /^(advance|flash|prelim) gdp q\/q$/i, days: 85 },
  { fam: 'pmi', later: /^final (manufacturing|services) pmi$/i, first: /^flash (manufacturing|services) pmi$/i, core: /services/i, days: 20 },
];
export function scoredPrint(c) {
  const R = FIRST_OF.find(r => r.fam === c?.family && r.later.test(String(c.event ?? '').trim())); if (!R) return c;
  const f = (c.also ?? []).filter(a => R.first.test(String(a.event ?? '').trim()) && (!R.core || R.core.test(a.event) === R.core.test(c.event)) && a.ms < c.ms && c.ms - a.ms <= R.days * DAY && a.estimate != null && a.estimate !== '').sort((a, b) => a.ms - b.ms)[0];
  const strength = f ? strengthOf(f, f.estimate) : null; if (strength == null) return c;
  return { ...c, event: f.event, ms: f.ms, actual: f.actual, estimate: f.estimate, z: Number.isFinite(f.z) && Math.sign(f.z) === strength ? f.z : null, strength, basis: 'consensus', firstEstimate: true };
}

/** The services survey beside the factory one (panel review, 1 Jan 2027: both were stored and only factories were shown). pmi = the grid's own PMI cell. -> a cell of the same shape, or null. */
export function servicesCell(pmi, now = Date.now()) {
  const x = (pmi?.also ?? []).filter(a => /^(s&p global|hcob eurozone|ism) services pmi$/i.test(String(a.event ?? '').trim()) && now - a.ms < STALE_AFTER_DAYS.monthly * DAY).sort((a, b) => b.ms - a.ms)[0]; if (!x) return null;
  const s = strengthOf(x, x.estimate), v = s ?? strengthOf(x, x.prev);
  return { ...x, family: 'pmi', cadence: 'monthly', unit: '', status: s != null ? 'surprise' : 'print', strength: v, basis: s != null ? 'consensus' : v != null ? 'prior' : 'none', ageDays: calendarDays(x.ms, now), stale: false, stopped: false };
}

/** { family, rank } for a release title, or null. */
export function familyOf(event) {
  const t = String(event ?? '').trim().toLowerCase();
  if (!t) return null;
  for (const [family, list] of Object.entries(RULES)) for (const [re, rank] of list) if (re.test(t)) return { family, rank };
  return null;
}

/** A quarterly release is judged against a quarter, the rest against a month. */
export const cadenceOf = event => { const t = String(event ?? ''); return /q\/q|tankan/i.test(t) || (/\bgdp\b/i.test(t) && !/m\/m|3m\/3m/i.test(t)) ? 'quarterly' : 'monthly'; };
export const STALE_AFTER_DAYS = { monthly: 45, quarterly: 110 };
/** Past about twice its cadence a print is not "the latest release" any more: the feed for it has stopped (ISM and the Conference Board are
    proprietary and stopped reaching the store in 2025). The cell then says "feed stopped" and when, never the old print as current. */
export const STOPPED_AFTER_DAYS = { monthly: 70, quarterly: 200 };
/** A cell's "feed stopped" flag, worked out from its age and cadence when a board built before the flag existed is served. */
export const isStopped = c => !!c && (c.stopped ?? (Number.isFinite(c.ageDays) && c.ageDays > (STOPPED_AFTER_DAYS[c.cadence] ?? STOPPED_AFTER_DAYS.monthly)));

/** The cadence a series actually prints at, from the gaps between its prints (ms); the title's rule when there are too few. */
export function seriesCadence(event, msList = []) {
  const days = [...new Set((msList ?? []).filter(Number.isFinite).map(ms => Math.floor(ms / 864e5)))].sort((a, b) => b - a).slice(0, 7);
  const gaps = []; for (let i = 1; i < days.length; i++) { const g = days[i - 1] - days[i]; if (g >= 5) gaps.push(g); }
  if (!gaps.length) return cadenceOf(event);
  gaps.sort((a, b) => a - b);
  // euro-area GDP prints two or three estimates inside a month and then nothing for two (site review 2026-12-29: 46 days after the flash it read as a late monthly release)
  if (cadenceOf(event) === 'quarterly' && gaps[0] < 45 && gaps.filter(g => g > 50).length >= 2) return 'quarterly';
  return gaps[Math.floor(gaps.length / 2)] > 60 ? 'quarterly' : 'monthly';
}

/**
 * OFFICIAL PRINTS (owner yes, 2026-12-28): the release calendars stopped carrying four headline releases (Australian producer prices after May 2026 and retail
 * sales after July 2025, New Zealand's CPI after July 2026 and its trade balance in 2019), so their cells read "feed stopped" while the statistics offices kept
 * publishing. For the three the site already reads from the office (js/core/nationalStats.js) the office's own figure fills the cell, under the calendar's title
 * so the history is one series. An office gives no consensus: the print is held against the prior one and the cell says so. NZ trade has no office source we read.
 * kind 'change' = the period's % change of an index; 'level' = the figure as published. `differs` is said on the cell when the measure is not the calendar's.
 */
export const OFFICIAL_PRINTS = [
  { key: 'ppi.AUD.headline', engine: 'ppi', ccy: 'AUD', factor: 'headline', country: 'AU', event: 'PPI q/q', kind: 'change', source: 'ABS producer prices, final demand' },
  { key: 'retail.AUD.headline', engine: 'retail', ccy: 'AUD', factor: 'headline', country: 'AU', event: 'Retail Sales m/m', kind: 'change', source: 'ABS retail turnover in the household spending indicator', differs: 'the ABS ended the retail trade survey in 2025; this is retail turnover from its household spending indicator' },
  { key: 'cpi.NZD.headline', engine: 'cpi', ccy: 'NZD', factor: 'headline', country: 'NZ', event: 'CPI y/y', kind: 'level', source: 'Stats NZ CPI' },
];
/** The last moment of the period a point is labelled with (its first day): a print is never dated before its period has ended, nor after its release. */
const periodEndMs = (date, gapMonths) => { const t = new Date(`${date.slice(0, 7)}-01T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + gapMonths); return t.getTime() - 1000; };
/**
 * points = { key: [[date, value], ...] ascending } as the national reader holds them; rows = the surprise store. Returns store-shaped rows for the periods that
 * ended after the calendar's own newest print of that release, each { country, event, ms (the period's end), actual, prev, estimate: null, official: { source, differs } }.
 */
export function officialPrintRows(points = {}, rows = [], { now = Date.now(), specs = OFFICIAL_PRINTS } = {}) {
  const out = [];
  for (const sp of specs) {
    const pts = (points[sp.key] ?? []).filter(p => p && Number.isFinite(p[1])); if (pts.length < 3) continue;
    const m = d => +d.slice(0, 4) * 12 + +d.slice(5, 7), gap = Math.max(1, Math.min(3, m(pts.at(-1)[0]) - m(pts.at(-2)[0])));
    const fig = pts.map((p, i) => (sp.kind === 'level' ? p[1] : i && pts[i - 1][1] ? (p[1] / pts[i - 1][1] - 1) * 100 : null));
    const key = `${sp.country}|${sp.event.toLowerCase()}`;
    const newestCal = Math.max(0, ...rows.filter(r => r && !r.official && r.actual != null && r.actual !== '' && `${String(r.country).toUpperCase()}|${String(r.event).trim().toLowerCase()}` === key).map(r => Number(r.ms)).filter(Number.isFinite));
    for (let i = 1; i < pts.length; i++) {
      const ms = periodEndMs(pts[i][0], gap); if (fig[i] == null || ms <= newestCal || ms > now) continue;
      out.push({ country: sp.country, event: sp.event, impact: 'Medium', ms, time: new Date(ms).toISOString().slice(0, 19).replace('T', ' '), actual: `${fig[i].toFixed(1)}%`, prev: fig[i - 1] == null ? null : `${fig[i - 1].toFixed(1)}%`, estimate: null,
        official: { source: sp.source, period: gap === 3 ? `Q${Math.floor((+pts[i][0].slice(5, 7) - 1) / 3) + 1} ${pts[i][0].slice(0, 4)}` : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+pts[i][0].slice(5, 7) - 1]} ${pts[i][0].slice(0, 4)}`, ...(sp.differs ? { differs: sp.differs } : {}) } });
    }
  }
  return out;
}

/** Two different values on the same release day under one title (Nasdaq prints Canada's retail m/m and y/y both as "Retail Sales"): which
    is the headline cannot be told, so the series is not used for a cell. Rows newest first. */
export function ambiguousSeries(rows = []) {
  const top = rows[0]; if (!top) return false;
  return rows.some(r => r !== top && Math.abs(r.ms - top.ms) < 12 * 3600e3 && String(r.actual).trim() !== String(top.actual).trim());
}

/** Claimant-count change is "more = weaker". econSurprise's inverted list has carried it since 2026-12-05 (e456647f), so polarityFor and the stored z already
 *  flip it; flipping again here scored every UK claimant print the wrong way round. Kept only as a guard for a list without it. */
const extraSign = event => (/claimant count/i.test(String(event ?? '')) && !polarityFor(event).matched ? -1 : 1);

const DAY = 864e5;
const ccyOf = c => COUNTRY_TO_CCY[String(c ?? '').toUpperCase()] ?? (CCYS.includes(String(c ?? '').toUpperCase()) ? String(c).toUpperCase() : null);
const r2 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);

/** The strength of a print against its expectation: +1 stronger economy than expected, -1 weaker, 0 inline, null unknown. */
function strengthOf(row, base) {
  const a = parseCalNumber(row.actual), b = parseCalNumber(base);
  if (a == null || b == null) return null;
  const sign = polarityFor(row.event).sign * extraSign(row.event);
  const d = (a - b) * sign;
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}

/** Flatten the calendar's upcoming lists (day groups from calendarFeed.upcoming, or flat Nasdaq rows) to [{ms, ccy, event}]. */
export function flattenAhead(...lists) {
  const out = [];
  for (const l of lists) {
    for (const x of Array.isArray(l) ? l : []) {
      if (Array.isArray(x?.events)) { for (const e of x.events) out.push({ ms: Number(e.ms), ccy: ccyOf(e.country ?? e.ccy), event: e.event ?? e.title }); }
      // a date worked out from the release's past dates is marked, so no screen prints it as confirmed (2026-12-30)
      else if (x) out.push({ ms: Number(x.ms), ccy: ccyOf(x.country ?? x.ccy), event: x.event ?? x.title, ...(x.certainty === 'expected' ? { about: true } : {}) });
    }
  }
  return out.filter(e => Number.isFinite(e.ms) && e.ccy && e.event);
}

/**
 * rows: the surprise store ({country, event, impact, ms, estimate, prev, actual}). scorecard: /api/macro-scorecard's
 * object (ranked, discontinued, ...). ahead: flattenAhead(...). Returns { cells, composite, coverage, families, ccys }.
 */
export function buildMacroBoard({ rows = [], scorecard = null, ahead = [], now = Date.now() } = {}) {
  const store = (Array.isArray(rows) ? rows : []).filter(r => r && r.ms != null);
  // z for every release that has a consensus and enough history, scored once on the whole store (each series on its own scale)
  const scored = scoreReleases(store, { now }).scored;
  // the site's one surprise scale (2026-12-30): the point-in-time z every calendar and the one-line currency panel print. The whole-history z this board showed until then
  // gave the same EUR confidence print as +3.0 here and +4.0 there.
  const zBy = new Map(scored.map(s => [`${s.series}|${s.ms}`, s.zPit]));

  // series -> printed rows, for the headline families on the eight currencies only
  const bySeries = new Map();
  for (const r of store) {
    if (r.actual == null || r.actual === '') continue;
    const ccy = ccyOf(r.country); if (!ccy || !CCYS.includes(ccy)) continue;
    // the euro area is its own headline: a member state's print under a generic Nasdaq title ("PPI" for France) is not the EUR cell
    if (ccy === 'EUR' && !['EU', 'EZ', 'EUR', 'EA'].includes(String(r.country).toUpperCase())) continue;
    const fam = familyOf(r.event); if (!fam) continue;
    const key = `${String(r.country).toUpperCase()}|${String(r.event).trim().toLowerCase()}`;
    if (!bySeries.has(key)) bySeries.set(key, { ccy, family: fam.family, rank: fam.rank, event: r.event, rows: [] });
    bySeries.get(key).rows.push(r);
  }
  const printOf = (s, r) => {
    const sign = polarityFor(r.event).sign * extraSign(r.event);
    const zRaw = zBy.get(`${String(r.country).toUpperCase()}|${String(r.event).trim().toLowerCase()}|${r.ms}`);
    // z is polarity-adjusted in econSurprise; the claimant-count flip is applied here
    const zScored = zRaw == null ? null : r2(zRaw * extraSign(r.event));
    const vsEst = strengthOf(r, r.estimate), vsPrev = strengthOf(r, r.prev);
    // z is the miss measured from this release's USUAL surprise (its median), so an in-line print can carry a z of its own
    // sign-opposite to the beat or miss. A number that contradicts the arrow beside it is dropped, not shown.
    const z = zScored != null && vsEst != null && vsEst !== 0 && Math.sign(zScored) === vsEst ? zScored : null;
    return {
      ms: r.ms, actual: r.actual, estimate: r.estimate ?? null, prev: r.prev ?? null, z,
      strength: vsEst ?? vsPrev, basis: vsEst != null ? 'consensus' : vsPrev != null ? 'prior' : 'none',
      value: parseCalNumber(r.actual), sign, official: r.official ?? null,
    };
  };
  const series = [];
  for (const [, s] of bySeries) {
    s.rows.sort((a, b) => b.ms - a.ms);
    if (s.ccy === 'CAD' && s.family === 'retail') s.rows = s.rows.filter(r => !isAdvanceRow(r, s.rows));
    if (ambiguousSeries(s.rows)) continue;
    // the last year of prints, oldest first, for the per-currency strip's 12-month sparkline (additive: nothing else reads it)
    const history = s.rows.filter(r => r.ms >= s.rows[0].ms - 400 * DAY).slice(0, 14).map(r => ({ ms: r.ms, v: parseCalNumber(r.actual) })).filter(x => Number.isFinite(x.v)).reverse();
    series.push({ ccy: s.ccy, family: s.family, rank: s.rank, event: s.event, cadence: seriesCadence(s.event, s.rows.map(r => r.ms)), unit: unitFor(s.ccy, s.family, s.event), latestMs: s.rows[0].ms, history, prints: s.rows.slice(0, 6).map(r => printOf(s, r)) });
  }

  const engineRow = ccy => (scorecard?.ranked ?? []).find(r => r.ccy === ccy) ?? null;
  const cells = {}, coverage = {}, composite = {};
  for (const ccy of CCYS) {
    cells[ccy] = {};
    const er = engineRow(ccy);
    composite[ccy] = er ? { composite: er.composite ?? null, factorsScored: er.factorsScored ?? null, factorsTotal: er.factorsTotal ?? null } : { composite: null, factorsScored: null, factorsTotal: null };
    for (const f of FAMILIES) {
      const cand = series.filter(s => s.ccy === ccy && s.family === f.key);
      let cell = { family: f.key, status: 'none' };
      if (cand.length) {
        const newest = Math.max(...cand.map(s => s.latestMs));
        // within four days of the newest print, the lower rank (the more headline release) wins
        const pick = cand.filter(s => newest - s.latestMs <= (s.rank === 0 ? LEAD_WINDOW_DAYS : PICK_WINDOW_DAYS[f.key] ?? 4) * DAY).sort((a, b) => a.rank - b.rank || b.latestMs - a.latestMs || (/q\/q/i.test(b.event) ? 1 : 0) - (/q\/q/i.test(a.event) ? 1 : 0))[0];
        const p = pick.prints[0];
        const ageDays = calendarDays(p.ms, now);
        const stale = ageDays > STALE_AFTER_DAYS[pick.cadence];
        const stopped = ageDays > STOPPED_AFTER_DAYS[pick.cadence];
        cell = {
          family: f.key, status: p.basis === 'consensus' ? 'surprise' : p.basis === 'prior' ? 'prior' : 'print',
          event: pick.event, cadence: pick.cadence, unit: pick.unit, ms: p.ms, ageDays, stale, stopped,
          actual: p.actual, estimate: p.estimate, prev: p.prev, z: p.z, strength: p.strength, basis: p.basis,
          prints: pick.prints.map(x => ({ ms: x.ms, actual: x.actual, estimate: x.estimate, prev: x.prev, z: x.z, value: x.value })),
          history: pick.history,
          ...(p.official ? { official: p.official } : {}),   // the statistics office's own print: no consensus exists for it
          also: cand.filter(s => s !== pick).sort((a, b) => b.latestMs - a.latestMs).slice(0, 4).map(s => ({ event: s.event, ms: s.latestMs, actual: s.prints[0].actual, estimate: s.prints[0].estimate, prev: s.prints[0].prev, z: s.prints[0].z })),
        };
      }
      // the engine's own reading of this family (a z-score of the latest level against its own history, scaled -1..+1)
      const dim = f.dim, score = er?.dims?.[dim] ?? null;
      const staleDim = (er?.stale ?? []).find(x => x.dim === dim);
      const disc = scorecard?.discontinued?.[dim]?.[ccy] ?? null;
      if (score != null || disc) {
        cell.engine = { score: score == null ? null : r2(score), asOf: er?.asOf?.[dim] ?? null, ageDays: er?.ageDays?.[dim] ?? null, stale: !!staleDim, discontinued: disc };
        if (cell.status === 'none' && score != null) cell.status = 'engine';
      }
      // next release in this family on this currency
      const nxt = ahead.filter(e => e.ccy === ccy && e.ms > now).map(e => ({ ...e, fam: familyOf(e.event) })).filter(e => e.fam?.family === f.key).sort((a, b) => a.ms - b.ms || a.fam.rank - b.fam.rank)[0];
      if (nxt) cell.next = { ms: nxt.ms, event: nxt.event, ...(nxt.about ? { about: true } : {}) };
      cells[ccy][f.key] = cell;
    }
    const mine = Object.values(cells[ccy]);
    coverage[ccy] = {
      surprise: mine.filter(c => c.status === 'surprise').length,
      prior: mine.filter(c => c.status === 'prior' || c.status === 'print').length,
      engineOnly: mine.filter(c => c.status === 'engine').length,
      none: mine.filter(c => c.status === 'none').length,
      missing: FAMILIES.filter(f => cells[ccy][f.key].status === 'none').map(f => f.label),
      stale: FAMILIES.filter(f => cells[ccy][f.key].stale).map(f => f.label),
      stopped: FAMILIES.filter(f => cells[ccy][f.key].stopped).map(f => f.label),
    };
  }
  // whole-economy pay the calendar holds as a figure on the year, where the labour engine's own series is factory pay only (Australia, panel review 1 Jan 2027)
  const wages = {};
  for (const [ccy, country, title] of [['AUD', 'AU', 'wage price index y/y']]) { const r = store.filter(x => String(x.country).toUpperCase() === country && String(x.event).trim().toLowerCase() === title && parseCalNumber(x.actual) != null).sort((a, b) => b.ms - a.ms); if (r.length) wages[ccy] = { v: parseCalNumber(r[0].actual), prev: r[1] ? parseCalNumber(r[1].actual) : null, ms: r[0].ms, event: r[0].event, source: 'ABS Wage Price Index, whole economy, y/y' }; }
  return { cells, composite, coverage, wages, ccys: CCYS, families: FAMILIES.map(f => ({ key: f.key, label: f.label, page: f.page })), storeRows: store.length, scoredReleases: scored.length };
}
