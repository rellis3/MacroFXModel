/**
 * The jobs-report read (owner 2026-12-04): what the central-bank language read does for statements, this does for a
 * country's employment report. It reads the report as a whole: the headline jobs number, the unemployment rate, wages
 * and (US) the revision to last month, each against its consensus, folded into ONE score from -1 (the labour market
 * came in clearly weaker than expected) to +1 (clearly stronger), with its parts shown, so a mixed report reads as mixed.
 *
 * Each part: surprise = actual - consensus (js/surpriseReader.js surprise(), the same parsing and wrong-row check), z =
 * surprise / a ROBUST scale of that release's past 60 surprises (1.4826 x the median absolute deviation: a plain SD is
 * blown up by the 2020 prints, which put a 36K payrolls miss at z -0.03), turned the labour-market way round
 * (a HIGHER unemployment rate or claimant count is WEAKER), then score = clip(z / 2, -1, 1): a two-SD surprise is a full
 * point. With fewer than six past surprises there is no z: the part counts at half a point the way it went, and says so.
 * The US revision: last month's payrolls as revised in this report (BLS, row.revised) against their first print (the calendar's
 * "previous", row.prev), in units of the payroll surprise scale, the same clip. Only BLS gives the revised figure: the calendar feeds'
 * "previous" is the first print, and the store's earlier print can be a different month (2025-26 shutdown delays), so neither is used alone.
 *
 * The score is the weighted mean of the parts present (weights fixed here, written before any result was looked at,
 * renormalised over the parts that printed). It describes the report; it is NOT a forecast of the market's move, and
 * nothing here has been tested for direction (the desk's tests say a release surprise explains the first 15 minutes).
 *
 * Pure: no fetch, no KV, no clock. Tested in js/jobsReportRead.test.mjs.
 */
import { parseValue, historyFor, surprise } from './surpriseReader.js';

export const JOBS_VERSION = 'jobs-read-v1';
const r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);
const clip = x => Math.max(-1, Math.min(1, x));
const med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** 1.4826 x MAD of past surprises (the SD when the MAD is 0), or null under six. */
export function robustScale(h) {
  const v = (h ?? []).filter(Number.isFinite); if (v.length < 6) return null;
  const c = med(v), mad = 1.4826 * med(v.map(x => Math.abs(x - c)));
  if (mad > 0) return mad;
  const m = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  return sd > 0 ? sd : null;
}

/**
 * The parts of each country's report. re matches the calendar's event name (ForexFactory and Nasdaq spellings);
 * sign +1 = a higher number is a stronger labour market; w = the weight in the score. The first matching row with a
 * consensus wins, so a renamed series (UK earnings, NZ employment) still lands on its part.
 */
/** UK average earnings come with and without bonuses under one name (3.3% total pay and 3.4% ex bonus on 15 Dec 2026): the row says which the calendar printed. */
const partLabel = (p, row) => (p.label !== "Average earnings" ? p.label : /ex bonus/i.test(row.event) ? "Average earnings ex bonus" : "Average earnings with bonus");
export const JOBS = {
  US: { label: 'US jobs report', ccy: 'USD', parts: [
    { key: 'jobs', label: 'Payrolls', re: /^non-?farm (employment change|payrolls)$/i, sign: 1, w: 0.40 },
    { key: 'unemployment', label: 'Unemployment rate', re: /^unemployment rate$/i, sign: -1, w: 0.25 },
    { key: 'wages', label: 'Hourly earnings m/m', re: /^average hourly earnings m\/m$/i, sign: 1, w: 0.25 },
    { key: 'revision', label: 'Revision to last month', revisionOf: 'jobs', sign: 1, w: 0.10 },
  ] },
  GB: { label: 'UK labour market', ccy: 'GBP', parts: [
    { key: 'jobs', label: 'Employment change 3m/3m', re: /^employment change 3m\/3m$/i, sign: 1, w: 0.15 },
    { key: 'claimant', label: 'Claimant count change', re: /^claimant count change$/i, sign: -1, w: 0.20 },
    { key: 'unemployment', label: 'Unemployment rate', re: /^(ilo )?unemployment rate$/i, sign: -1, w: 0.30 },
    { key: 'wages', label: 'Average earnings', re: /^average earnings (index 3m\/y|ex bonus|index \+bonus)$/i, sign: 1, w: 0.35 },
  ] },
  CA: { label: 'Canada jobs report', ccy: 'CAD', parts: [
    { key: 'jobs', label: 'Employment change', re: /^employment change$/i, sign: 1, w: 0.50 },
    { key: 'unemployment', label: 'Unemployment rate', re: /^unemployment rate$/i, sign: -1, w: 0.35 },
    { key: 'wages', label: 'Hourly wages', re: /^(avg|average) hourly wages( permanent employee)?( y\/y)?$/i, sign: 1, w: 0.15 },
  ] },
  AU: { label: 'Australia labour force', ccy: 'AUD', parts: [
    { key: 'jobs', label: 'Employment change', re: /^employment change$/i, sign: 1, w: 0.50 },
    { key: 'unemployment', label: 'Unemployment rate', re: /^unemployment rate$/i, sign: -1, w: 0.40 },
    { key: 'participation', label: 'Participation rate', re: /^participation rate$/i, sign: 1, w: 0.10 },
  ] },
  NZ: { label: 'NZ labour market (quarterly)', ccy: 'NZD', parts: [
    { key: 'jobs', label: 'Employment change', re: /^employment change( q\/q)?$/i, sign: 1, w: 0.40 },
    { key: 'unemployment', label: 'Unemployment rate', re: /^unemployment rate$/i, sign: -1, w: 0.45 },
    { key: 'wages', label: 'Labour cost index', re: /^labou?r cost index q\/q$/i, sign: 1, w: 0.15 },
  ] },
};
export const JOBS_COUNTRIES = Object.keys(JOBS);
const CLUSTER_MS = 90 * 60_000;   // parts of one report print within minutes of each other

/** Is this calendar row a part of a jobs report? Returns the country's part or null. */
export function jobsPartOf(country, event) {
  const c = JOBS[String(country ?? '').toUpperCase()]; if (!c) return null;
  return c.parts.find(p => p.re && p.re.test(String(event ?? '').trim())) ?? null;
}

/**
 * THE RELEASE CLOCK (2026-12-05). Each report prints at one local time: US 08:30 New York, UK 07:00 London, Canada 08:30 Toronto,
 * Australia 11:30 Sydney, NZ 10:45 Auckland. Two stored-time faults split a report and put it at the wrong minute:
 *   - the ForexFactory archive's date-only rows sit at 19:30 / 20:30 UTC the evening BEFORE (data-rules fault #27; e.g. Canada's
 *     unemployment rate 2024-10-10 20:30, its employment change 2024-10-11 12:30): moved to the country's next release minute (within 30 h);
 *   - the 2025 Nasdaq backfill's rows an hour off (Canada 2025-04-04 11:30, true 12:30): moved to the release minute within 75 minutes.
 * Any other time is left as stored (the UK printed at 09:30 before 2020). The store is not changed; the read aligns its own copy.
 */
const CLOCK = { US: ['America/New_York', 8, 30], GB: ['Europe/London', 7, 0], CA: ['America/Toronto', 8, 30], AU: ['Australia/Sydney', 11, 30], NZ: ['Pacific/Auckland', 10, 45] };
const FMT = new Map(), DAY = 864e5, MIN = 60_000;
function localParts(tz, ms) {   // one formatter per zone, reused (a formatter per call is the 2026-11-22 Railway memory fault)
  let f = FMT.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); FMT.set(tz, f); }
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, x.value]));
  return { y: +p.year, mo: +p.month - 1, d: +p.day, h: +p.hour, mi: +p.minute };
}
const offsetOf = (tz, ms) => { const p = localParts(tz, ms); return Date.UTC(p.y, p.mo, p.d, p.h, p.mi) - Math.floor(ms / MIN) * MIN; };
function clockOn(tz, h, mi, y, mo, d) { const g = Date.UTC(y, mo, d, h, mi); return g - offsetOf(tz, g - offsetOf(tz, g)); }
/** The stored instant moved onto the country's release clock where it is one of the two known faults; otherwise unchanged. */
export function onClock(country, ms) {
  const c = CLOCK[String(country ?? '').toUpperCase()], t = Number(ms); if (!c || !Number.isFinite(t)) return ms;
  const [tz, h, mi] = c, inst = [-1, 0, 1, 2].map(k => { const p = localParts(tz, t + k * DAY); return clockOn(tz, h, mi, p.y, p.mo, p.d); });
  if (inst.some(i => Math.abs(i - t) < MIN)) return t;
  const u = new Date(t), hm = u.getUTCHours() * 60 + u.getUTCMinutes();
  if (hm === 19 * 60 + 30 || hm === 20 * 60 + 30) { const next = inst.filter(i => i > t && i - t <= 30 * 3600e3).sort((a, b) => a - b)[0]; return next ?? t; }
  return inst.find(i => Math.abs(i - t) <= 75 * MIN) ?? t;
}
const ALIGNED = new WeakMap();
/** The rows with this country's jobs parts on the release clock (msStored keeps the stored instant); cached per rows array. */
export function alignRows(rows, country) {
  let byC = ALIGNED.get(rows); if (!byC) { byC = new Map(); ALIGNED.set(rows, byC); }
  if (!byC.has(country)) byC.set(country, rows.map(r => {
    if (String(r?.country).toUpperCase() !== country || !jobsPartOf(country, r.event)) return r;
    const m = onClock(country, r.ms); return m === Number(r.ms) || m === r.ms ? r : { ...r, ms: m, msStored: r.ms };
  }));
  return byC.get(country);
}

/** The times of a country's jobs reports in the rows (newest first): each cluster of its parts' prints. */
export function reportTimes(rows, country) {
  rows = alignRows(rows, country);
  const ms = rows.filter(r => String(r.country).toUpperCase() === country && jobsPartOf(country, r.event) && parseValue(r.actual)).map(r => Number(r.ms)).sort((a, b) => b - a), out = [];
  for (const t of ms) if (!out.length || out.at(-1) - t > CLUSTER_MS) out.push(t);
  return out;
}

const word = s => (s >= 0.5 ? 'clearly stronger than expected' : s >= 0.2 ? 'stronger than expected' : s > -0.2 ? 'about as expected' : s > -0.5 ? 'weaker than expected' : 'clearly weaker than expected');
const partWord = s => (s >= 0.25 ? 'stronger' : s <= -0.25 ? 'weaker' : 'as expected');

/**
 * The read of one report. rows = the store's printed rows plus any live prints ({ country, event, ms, actual, estimate,
 * prev }); at = any instant inside the report's cluster (from reportTimes). History for each part = that release's
 * prints before the report.
 */
export function readReport(rows, country, at) {
  const C = JOBS[country]; if (!C) return null;
  rows = alignRows(rows, country);
  const inCluster = rows.filter(r => String(r.country).toUpperCase() === country && Math.abs(Number(r.ms) - at) <= CLUSTER_MS);
  const parts = [];
  for (const p of C.parts) {
    if (p.revisionOf) continue;
    const cands = inCluster.filter(r => p.re.test(String(r.event ?? '').trim()) && parseValue(r.actual));
    const row = cands.find(r => parseValue(r.estimate)) ?? cands[0];
    if (!row) continue;
    const h = historyFor(rows, row, { before: Number(row.ms) }), s = surprise({ actual: row.actual, estimate: row.estimate, history: h });
    if (!s.ok) { parts.push({ key: p.key, label: partLabel(p, row), event: row.event, actual: row.actual, estimate: row.estimate ?? null, score: null, weight: p.w, note: s.why }); continue; }
    const scale = robustScale(h); s.sd = scale == null ? null : +scale.toPrecision(3); s.n = h.length;
    const z = scale == null ? null : p.sign * s.diff / scale, score = z == null ? (s.diff === 0 ? 0 : 0.5 * p.sign * Math.sign(s.diff)) : clip(z / 2);
    parts.push({ key: p.key, label: partLabel(p, row), event: row.event, ms: Number(row.ms), actual: row.actual, estimate: row.estimate, prev: row.prev ?? null, revised: row.revised ?? null, diffText: s.diffText, z: r2(z), n: s.n ?? 0, sd: s.sd ?? null,
      score: r2(score), weight: p.w, note: z == null ? `only ${s.n ?? 0} past surprises, so no z: counted at half a point the way it went` : null });
  }
  // the revision (US): last month as revised (BLS) against its first print (the calendar's "previous"), in payroll-surprise SDs
  const rev = C.parts.find(p => p.revisionOf), base = rev && parts.find(x => x.key === rev.revisionOf);
  if (rev && base?.revised != null && base.prev != null) {
    const now = parseValue(base.revised), was = parseValue(base.prev);
    if (now && was && now.unit === was.unit && base.sd > 0) {
      const delta = +(now.v - was.v).toFixed(6), z = rev.sign * delta / base.sd;
      parts.push({ key: rev.key, label: rev.label, actual: base.revised, estimate: base.prev, diffText: `${delta > 0 ? '+' : ''}${r2(delta)}${now.unit || ''}`, z: r2(z), score: r2(clip(z / 2)), weight: rev.w,
        note: `last month's payrolls now ${base.revised}, first printed ${base.prev}` });
    }
  }
  const scored = parts.filter(x => Number.isFinite(x.score)), wsum = scored.reduce((s, x) => s + x.weight, 0);
  const score = wsum > 0 ? r2(scored.reduce((s, x) => s + x.weight * x.score, 0) / wsum) : null;
  const up = scored.filter(x => x.score >= 0.25), dn = scored.filter(x => x.score <= -0.25), mixed = up.length > 0 && dn.length > 0;
  const reportMs = Math.min(...parts.filter(x => x.ms).map(x => x.ms), at);
  return {
    version: JOBS_VERSION, country, ccy: C.ccy, label: C.label, at: new Date(reportMs).toISOString(), score, word: score == null ? 'no parts printed with a consensus' : word(score), mixed,
    mixedText: mixed ? `mixed: ${up.map(x => x.label.toLowerCase()).join(', ')} stronger; ${dn.map(x => x.label.toLowerCase()).join(', ')} weaker` : null,
    coverage: r2(wsum / C.parts.reduce((s, p) => s + p.w, 0)), parts,
  };
}

/** The latest reports for a country, newest first. */
export function readReports(rows, country, { last = 12 } = {}) {
  return reportTimes(rows, country).slice(0, last).map(t => readReport(rows, country, t)).filter(Boolean);
}

/** One line: "US jobs report: weaker than expected (-0.42). Payrolls 29K vs 65K (z -0.6) · ..." */
export function readText(r) {
  if (!r) return '';
  const p = r.parts.map(x => `${x.label} ${x.actual}${x.estimate != null && x.key !== 'revision' ? ` vs ${x.estimate}` : ''}${x.key === 'revision' ? ` (was ${x.estimate})` : ''}${x.z != null ? ` (z ${x.z > 0 ? '+' : ''}${x.z}, ${partWord(x.score)})` : x.score != null ? ` (${partWord(x.score)})` : ''}`);
  return `${r.label}: ${r.word}${r.score != null ? ` (${r.score > 0 ? '+' : ''}${r.score})` : ''}${r.mixed ? `, ${r.mixedText}` : ''}. ${p.join(' · ')}.`;
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Telegram HTML for one report. */
export function jobsMessage(r) {
  const weights = JOBS[r.country].parts.map(p => `${p.label.toLowerCase()} ${Math.round(p.w * 100)}%`).join(', ');
  const lines = r.parts.map(x => `• ${esc(x.label)}: <b>${esc(x.actual)}</b>${x.key === 'revision' ? ` (first printed ${esc(x.estimate)})` : x.estimate != null ? ` vs ${esc(x.estimate)}` : ''}${x.z != null ? ` · z ${x.z > 0 ? '+' : ''}${x.z}` : ''} · <i>${x.score == null ? esc(x.note ?? 'not scored') : partWord(x.score)}</i>`);
  return [`👷 <b>${esc(r.label)}</b>: <b>${esc(r.word)}</b>${r.score != null ? ` (${r.score > 0 ? '+' : ''}${r.score} on −1 weaker … +1 stronger)` : ''}`,
    ...(r.mixed ? [`⚖️ ${esc(r.mixedText)}`] : []), ...lines,
    `<i>The labour market against consensus, all parts together (weights: ${esc(weights)}). Describes the report; not a call on the market's move.</i>`].join('\n');
}
