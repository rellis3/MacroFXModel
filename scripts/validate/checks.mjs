// scripts/validate/checks.mjs: the pure checks behind the daily self-check (scripts/validate/daily_check.mjs).
//
// WHY. On 2026-12-11 a manual validation pass compared what the site serves with the primary sources and found wrong numbers
// nobody had noticed (payroll prints swapped, the BoJ call rate shown as the target, an empty calendar, OANDA bond CFDs stopped
// on 4 Dec while every health check said "pass"). This file holds that pass as small functions, so a machine repeats it daily.
// No network, no clock, no file system here: the runner fetches, these judge, and the tests feed them fixtures.
//
// Severity of one result:
//   ok     checked and agrees with its source
//   wrong  a served number or date contradicts its source beyond tolerance, or the calendar is empty on a weekday (FAILS the job)
//   stale  served value is right for its date but old: the source or the cadence has moved on
//   warn   worth a look (a claim near a reopened entry, a source that lags the site, a route the catalogue marks warn/fail)
//   error  the check could not run (a source or route did not answer); says nothing about the data
export const SEVERITIES = ['wrong', 'stale', 'warn', 'error', 'ok'];
export const FAILING = new Set(['wrong']);

const r = (group, id, label, severity, detail, extra = {}) => ({ group, id, label, severity, detail, ...extra });
const num = v => { if (v == null || v === '' || v === '.') return null; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const fmt = v => (v == null ? 'n/a' : Math.abs(v) >= 100 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 10000) / 10000));
const day = s => (typeof s === 'string' ? s.slice(0, 10) : null);

// ── parsers (one per primary source) ──────────────────────────────────────────────────────────────────────────────────────
/** RFC 4180-ish CSV: quoted fields, doubled quotes, CRLF. Returns rows of strings. */
export function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  const s = String(text ?? '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
/** FRED / ALFRED graph CSV (observation_date,<ID>): numeric observations, oldest first. "." and blanks are skipped. */
export function parseFredCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length || !/date/i.test(rows[0][0] ?? '')) return [];
  return rows.slice(1).map(([date, v]) => ({ date, value: num(v) })).filter(o => /^\d{4}-\d{2}-\d{2}$/.test(o.date) && o.value != null);
}
/** BIS SDMX CSV (WS_CBPOL): { REF_AREA: [{date, value}] }, oldest first. */
export function parseBisCsv(text) {
  const rows = parseCsv(text); if (rows.length < 2) return {};
  const h = rows[0], ia = h.indexOf('REF_AREA'), it = h.indexOf('TIME_PERIOD'), iv = h.indexOf('OBS_VALUE');
  if (ia < 0 || it < 0 || iv < 0) return {};
  const out = {};
  for (const row of rows.slice(1)) { const v = num(row[iv]); if (v == null) continue; (out[row[ia]] ??= []).push({ date: row[it], value: v }); }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.date < b.date ? -1 : 1));
  return out;
}
/** NY Fed reference rates (rates/.../last/N.json): [{date, value %}], oldest first. */
export function parseNyFedRates(json) {
  return (json?.refRates ?? []).map(x => ({ date: x.effectiveDate, value: num(x.percentRate) })).filter(o => o.date && o.value != null).sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** NY Fed reverse repo operations: [{date, value $bn}] summed per day, oldest first. */
export function parseNyFedRrp(json) {
  const by = {};
  for (const o of json?.repo?.operations ?? []) { if (!/reverse/i.test(o.operationType ?? '')) continue; const v = num(o.totalAmtAccepted); if (v == null) continue; by[o.operationDate] = (by[o.operationDate] ?? 0) + v / 1e9; }
  return Object.entries(by).map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** Daily Treasury Statement operating cash: the TGA closing balance per day in $bn (2022+ layout: the closing row's
 *  open_today_bal; close_today_bal reads "null"). Independent of js/treasuryDts.js on purpose. */
export function parseDtsTga(json) {
  const out = {};
  for (const row of json?.data ?? []) {
    const t = String(row.account_type ?? '').toLowerCase();
    if (!t.startsWith('treasury general account (tga) closing balance')) continue;
    const v = num(row.close_today_bal) ?? num(row.open_today_bal); if (v != null) out[row.record_date] = v / 1000;
  }
  return Object.entries(out).map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const monthIdx = s => { const k = String(s).trim().toLowerCase().slice(0, 3); return MONTHS.findIndex(m => m.startsWith(k)); };
/** federalreserve.gov/monetarypolicy/fomccalendars.htm: every scheduled meeting as its decision (second) day, with the SEP flag.
 *  Notation votes and unscheduled meetings (a date with words after it) are skipped. */
export function parseFomcCalendar(html) {
  const out = [], s = String(html ?? '');
  const heads = [...s.matchAll(/(\d{4}) FOMC Meetings/g)];
  heads.forEach((h, k) => {
    const year = +h[1], part = s.slice(h.index, k + 1 < heads.length ? heads[k + 1].index : undefined);
    const re = /fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>[\s\S]*?fomc-meeting__date[^>]*>([^<]+)</g;
    for (const m of part.matchAll(re)) {
      const months = m[1].split(/[/-]/).map(monthIdx), txt = m[2].trim();
      const dm = txt.match(/^(\d{1,2})(?:-(\d{1,2}))?(\*)?$/); if (!dm || months[0] < 0) continue;
      const d1 = +dm[1], d2 = dm[2] ? +dm[2] : d1;
      const mon = d2 < d1 && months.length > 1 ? months[1] : months[0];   // "Apr/May 30-1": the decision day is in the second month
      out.push({ date: `${year}-${String(mon + 1).padStart(2, '0')}-${String(d2).padStart(2, '0')}`, sep: !!dm[3] });
    }
  });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** "92K", "-6K", "1.2M", "−29K" as thousands. */
export function parseThousands(s) {
  const m = String(s ?? '').replace('−', '-').replace(/,/g, '').match(/^\s*([+-]?\d+(?:\.\d+)?)\s*([KkMm])?/); if (!m) return null;
  const v = parseFloat(m[1]); return m[2] && /m/i.test(m[2]) ? v * 1000 : v;
}

// ── A. data vs source ────────────────────────────────────────────────────────────────────────────────────────────────────
const at = (series, date) => series.find(o => o.date === date) ?? null;
const asOfIn = (series, date) => { let b = null; for (const o of series) { if (o.date <= date) b = o; else break; } return b; };

/**
 * One served observation against the same series at the source, by date.
 *   spec: { id, label, site: {value, date}, series: [{date, value}] (source units), scale (source -> site units), tol (site units),
 *           maxLagObs (source prints newer than the site's before it is stale), unit, src (where the source came from) }
 */
export function compareObs({ id, label, site, series, scale = 1, tol, maxLagObs = 2, unit = '', src = '' }) {
  const base = { site: site ?? null, src };
  if (!series?.length) return r('A', id, label, 'error', `source returned no observations (${src})`, base);
  if (site?.value == null || !site?.date) return r('A', id, label, 'stale', 'the site serves no value or no date for this series', base);
  const date = day(site.date), last = series[series.length - 1];
  const o = at(series, date);
  if (!o) {
    if (date > last.date) return r('A', id, label, 'warn', `site dated ${date}, newer than the source's last print (${last.date} = ${fmt(last.value * scale)}${unit})`, base);
    return r('A', id, label, 'warn', `site date ${date} is not a date the source has (source last ${last.date})`, base);
  }
  const sv = o.value * scale, diff = site.value - sv;
  const source = { value: +sv.toFixed(6), date };
  if (Math.abs(diff) > tol) return r('A', id, label, 'wrong', `site ${fmt(site.value)}${unit} vs source ${fmt(sv)}${unit} on ${date} (diff ${fmt(diff)}, tol ${tol})`, { ...base, source });
  const newer = series.filter(x => x.date > date);
  if (newer.length > maxLagObs) return r('A', id, label, 'stale', `matches on ${date} (${fmt(site.value)}${unit}), but the source has ${newer.length} newer prints (last ${last.date} = ${fmt(last.value * scale)}${unit})`, { ...base, source });
  return r('A', id, label, 'ok', `${fmt(site.value)}${unit} on ${date} matches${newer.length ? ` (source ${newer.length} print${newer.length > 1 ? 's' : ''} ahead)` : ''}`, { ...base, source });
}

/**
 * A policy rate (a step series) against the bank's series as of the site's date. When the source's last print is BEFORE the
 * site's date and the values differ by at least one policy step (stepMin), the source may simply not have the decision yet:
 * a warning. A difference smaller than any policy step cannot be a decision, so it is wrong (a market rate shown as the target,
 * a unit slip) whatever the dates.
 */
export function compareStep({ id, label, site, series, tol = 0.001, stepMin = 0.1, unit = '%', src = '' }) {
  const base = { site: site ?? null, src };
  if (!series?.length) return r('A', id, label, 'error', `source returned no observations (${src})`, base);
  if (site?.value == null || !site?.date) return r('A', id, label, 'stale', 'the site serves no value or no date', base);
  const date = day(site.date), o = asOfIn(series, date), last = series[series.length - 1];
  if (!o) return r('A', id, label, 'error', `source has nothing on or before ${date}`, base);
  const diff = site.value - o.value, source = { value: o.value, date: o.date };
  const carried = site.carried ? ' (the site marks it carried: its own source failed)' : '';
  if (Math.abs(diff) <= tol) {
    if (last.date > date && Math.abs(last.value - site.value) > tol) return r('A', id, label, 'stale', `site ${fmt(site.value)}${unit} as of ${date}; the source moved to ${fmt(last.value)}${unit} on ${last.date}${carried}`, { ...base, source });
    return r('A', id, label, site.carried ? 'warn' : 'ok', `${fmt(site.value)}${unit} as of ${date} matches (source ${o.date})${carried}`, { ...base, source });
  }
  const msg = `site ${fmt(site.value)}${unit} as of ${date} vs source ${fmt(o.value)}${unit} (${o.date}), diff ${fmt(diff)}`;
  if (last.date >= date) return r('A', id, label, 'wrong', `${msg}: the source covers that date${carried}`, { ...base, source });
  if (Math.abs(diff) < stepMin) return r('A', id, label, 'wrong', `${msg}: smaller than any policy step, so not a decision the source has yet to show (wrong series or units?)${carried}`, { ...base, source });
  return r('A', id, label, 'warn', `${msg}: the source's last print is ${last.date}, before the site's date; a decision may not be in the source yet${carried}`, { ...base, source });
}

/** y/y % change of a monthly index at the site's month against the served value. Stale when the source has a newer month. */
export function compareYoy({ id, label, site, series, tol = 0.02, src = '' }) {
  const base = { site: site ?? null, src };
  if (!series?.length) return r('A', id, label, 'error', `source returned no observations (${src})`, base);
  if (site?.value == null || !site?.date) return r('A', id, label, 'stale', 'the site serves no value or no date', base);
  const date = day(site.date), o = at(series, date), y = +date.slice(0, 4) - 1, prev = at(series, `${y}${date.slice(4)}`);
  const last = series[series.length - 1];
  if (!o || !prev) return r('A', id, label, date > last.date ? 'warn' : 'error', `source has no ${!o ? date : `${y}${date.slice(4)}`} (last ${last.date})`, base);
  const yoy = (o.value / prev.value - 1) * 100, source = { value: +yoy.toFixed(4), date };
  if (Math.abs(site.value - yoy) > tol) return r('A', id, label, 'wrong', `site ${fmt(site.value)}% y/y for ${date} vs source ${yoy.toFixed(2)}% (tol ${tol})`, { ...base, source });
  if (last.date > date) return r('A', id, label, 'stale', `matches for ${date} (${fmt(site.value)}%), but the source has ${last.date} (${((last.value / (at(series, `${+last.date.slice(0, 4) - 1}${last.date.slice(4)}`)?.value ?? NaN) - 1) * 100).toFixed(2)}% y/y)`, { ...base, source });
  return r('A', id, label, 'ok', `${fmt(site.value)}% y/y for ${date} matches`, { ...base, source });
}

/**
 * The 2s10s slope on the rates board: its bp against (DGS10 - DGS2) on the slope's own date, and the slope's date against the
 * 10y's (a slope dated a day behind the 10y means one leg lags).
 */
export function compareSlope({ board, dgs2, dgs10, tol = 1.01, src = 'FRED DGS2, DGS10' }) {
  const id = 'us-2s10s', label = 'US 2s10s slope (rates-board)';
  const sl = board?.slopes?.find(s => s.k === '2s10s'), t10 = board?.tenors?.find(t => t.k === '10y');
  if (!sl || sl.bp == null) return r('A', id, label, 'stale', 'the board serves no 2s10s', { src });
  if (!dgs2?.length || !dgs10?.length) return r('A', id, label, 'error', 'source returned no observations', { src });
  const d = day(sl.asOf), a = at(dgs2, d), b = at(dgs10, d), site = { value: sl.bp, date: d };
  if (!a || !b) return r('A', id, label, 'warn', `source has no 2y and 10y both on ${d}`, { site, src });
  const bp = (b.value - a.value) * 100, source = { value: +bp.toFixed(2), date: d };
  if (Math.abs(sl.bp - bp) > tol) return r('A', id, label, 'wrong', `site ${sl.bp}bp on ${d} vs source ${bp.toFixed(1)}bp`, { site, source, src });
  const lastCommon = dgs2.filter(o => at(dgs10, o.date)).map(o => o.date).pop();
  const behind = t10?.asOf && day(t10.asOf) > d ? `; the board's 10y is dated ${day(t10.asOf)}, so the slope runs on a lagging leg` : '';
  if (behind || (lastCommon && lastCommon > d)) return r('A', id, label, 'stale', `${sl.bp}bp on ${d} matches, but FRED has both legs to ${lastCommon}${behind}`, { site, source, src });
  return r('A', id, label, 'ok', `${sl.bp}bp on ${d} matches`, { site, source, src });
}

/**
 * Payroll prints in the surprise store against the first release (ALFRED vintage on the release day). The print is
 * last month minus the month before in that vintage, in thousands.
 *   rows: release-history rows [{date, actual}]; vintages: { 'YYYY-MM-DD': [{date, value}] } (ALFRED PAYEMS by vintage date)
 */
export function comparePayrolls({ rows, vintages, tol = 1.5, src = 'ALFRED PAYEMS first-release vintages' }) {
  const out = [];
  for (const row of rows ?? []) {
    const id = `us-payrolls-${row.date}`, label = `US payrolls print of ${row.date} (surprise store)`;
    const actual = parseThousands(row.actual), v = vintages?.[row.date];
    if (actual == null) { out.push(r('A', id, label, 'stale', 'the store has no actual for this print', { src })); continue; }
    if (!v || v.length < 2) { out.push(r('A', id, label, 'error', `no ALFRED vintage for ${row.date}`, { src })); continue; }
    const n = v.length, ref = v[n - 1], prior = v[n - 2], first = Math.round(ref.value - prior.value);
    // the reference month must be the month before the release (a delayed release would shift it): otherwise do not judge
    const rel = new Date(`${row.date}T00:00:00Z`); rel.setUTCDate(1); rel.setUTCMonth(rel.getUTCMonth() - 1);
    const expectMonth = rel.toISOString().slice(0, 7);
    const site = { value: actual, date: row.date }, source = { value: first, date: ref.date };
    if (ref.date.slice(0, 7) !== expectMonth) { out.push(r('A', id, label, 'warn', `the vintage's last month is ${ref.date.slice(0, 7)}, not ${expectMonth}: not judged`, { site, source, src })); continue; }
    if (Math.abs(actual - first) > tol) out.push(r('A', id, label, 'wrong', `store ${actual}K vs first release ${first}K for ${ref.date.slice(0, 7)} (vintage ${row.date})`, { site, source, src }));
    else out.push(r('A', id, label, 'ok', `${actual}K matches the first release for ${ref.date.slice(0, 7)}`, { site, source, src }));
  }
  return out;
}

// ── B. freshness ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** London calendar date and weekday (0 = Sunday) of an instant. */
export function londonDay(nowMs) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date(nowMs)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}
/** Weekdays d with fromDate < d <= toDate (YYYY-MM-DD): how many trading days a series has missed. */
export function tradingDaysBetween(fromDate, toDate) {
  let n = 0; const t = Date.parse(`${toDate}T12:00:00Z`);
  for (let d = Date.parse(`${fromDate}T12:00:00Z`) + 864e5; d <= t; d += 864e5) { const w = new Date(d).getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}

/**
 * The desk pack (/api/desk-pack?summary=1): is it today's (the last weekday's), and which feeds it marked not ok.
 * The pack builds at ~06:45 London on weekdays, so before that the previous weekday's is the newest.
 */
export function checkDeskPack(summary, nowMs) {
  const out = [];
  if (!summary?.builtAt) return [r('B', 'desk-pack', 'Desk pack (the desk run\'s inputs)', 'error', 'no desk pack summary')];
  const ageH = (nowMs - Date.parse(summary.builtAt)) / 3600e3, { dow } = londonDay(nowMs);
  const limit = dow === 1 ? 80 : dow === 0 ? 56 : 32;   // Monday morning: Friday's; Sunday: Friday's; else yesterday's at worst
  const h = summary.health ?? {};
  out.push(r('B', 'desk-pack', 'Desk pack (the desk run\'s inputs)', ageH > limit ? 'stale' : 'ok',
    `pack ${summary.date} built ${summary.builtAt} (${ageH.toFixed(1)}h ago, allowed ${limit}h): ${h.ok ?? '?'} ok, ${h.stale ?? '?'} stale, ${(h.total ?? 0) - (h.usable ?? 0)} gaps of ${h.total ?? '?'}`));
  for (const [fid, f] of Object.entries(summary.feeds ?? {})) {
    if (f.status === 'ok') continue;
    const why = f.error ? `: ${String(f.error).slice(0, 160)}` : f.ageH != null ? `: data ${f.ageH}h old` : '';
    out.push(r('B', `desk-pack:${fid}`, `Desk feed ${fid}`, f.status === 'stale' ? 'stale' : 'warn', `${f.status} in the ${summary.date} pack${why}`));
  }
  return out;
}

/**
 * "ok:true but the data is old": a route that answers ok while its newest data date (js/deskPack.js findAsOf, the desk
 * pack's own dating) is older than the feed allows, or that flags itself stale inside the payload.
 *   tools: { asOfAt, staleFlags } from js/deskPack.js (passed in so this file stays free of the app)
 */
export function checkOkButOld({ route, json, maxAgeH, asOfPath, nowMs, tools, catalogue }) {
  const id = `fresh:${route}`, label = `Freshness of ${route}`;
  if (json == null) return r('B', id, label, 'error', 'no answer');
  if (json.ok === false) return r('B', id, label, 'warn', `answers ok:false: ${String(json.error ?? json.reason ?? '').slice(0, 160)}`);
  const hit = tools.asOfAt(json, asOfPath, nowMs), flags = tools.staleFlags(json);
  const ageH = hit ? (nowMs - hit.ms) / 3600e3 : null;
  const cat = catalogue?.routes?.[`/api/${route.replace(/\?.*$/, '')}`]?.status;
  const says = cat ? ` (core catalogue: ${cat})` : '';
  const dated = hit ? `${hit.kind === 'built' ? 'built' : 'data'} ${new Date(hit.ms).toISOString().slice(0, 16)}Z via ${hit.key}` : 'no date found';
  if (flags.all) return r('B', id, label, 'stale', `answers ok but flags itself stale (${flags.parts.join(', ')}); ${dated}${says}`);
  if (maxAgeH != null && ageH != null && hit.kind === 'data' && ageH > maxAgeH) return r('B', id, label, 'stale', `answers ok but its data is ${ageH.toFixed(0)}h old, allowed ${maxAgeH}h; ${dated}${says}`);
  return r('B', id, label, 'ok', `${dated}${ageH != null ? ` (${ageH.toFixed(0)}h)` : ''}${maxAgeH != null ? `, allowed ${maxAgeH}h` : ''}${flags.parts.length ? `; parts flagged stale: ${flags.parts.join(', ')}` : ''}`);
}

/** Core catalogue (/api/core/catalogue): served routes it marks fail or warn. */
export function checkCatalogue(cat) {
  if (!cat?.routes) return [r('B', 'catalogue', 'Core catalogue', 'error', 'no catalogue')];
  const out = [];
  for (const [route, v] of Object.entries(cat.routes)) {
    if (v.status !== 'fail' && v.status !== 'warn') continue;
    out.push(r('B', `catalogue:${route}`, `Core catalogue ${route}`, 'warn', `${v.status}${v.issues?.length ? `: ${v.issues.map(i => (typeof i === 'string' ? i : i.msg ?? i.message ?? JSON.stringify(i))).join('; ').slice(0, 200)}` : ''}`));
  }
  const s = cat.served ?? {};
  out.unshift(r('B', 'catalogue', 'Core catalogue', 'ok', `${s.total ?? '?'} served routes: ${s.pass ?? '?'} pass, ${s.warn ?? '?'} warn, ${s.fail ?? '?'} fail`));
  return out;
}

// ── C. calendar sanity ───────────────────────────────────────────────────────────────────────────────────────────────────
/** /api/events: an empty calendar on a London weekday fails the job; served-from-cache (X-Calendar-Stale) is a warning. */
export function checkEvents(payload, headers, nowMs) {
  const id = 'events', label = 'Economic calendar (/api/events)', { dow } = londonDay(nowMs), weekday = dow >= 1 && dow <= 5;
  if (payload === undefined) return r('C', id, label, 'error', 'no answer from /api/events');
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.events) ? payload.events : [];
  if (!rows.length) {
    const why = payload?.reason ?? payload?.error ?? '';
    return r('C', id, label, weekday ? 'wrong' : 'warn', `empty calendar${weekday ? ' on a weekday' : ' (weekend)'}${why ? `: ${String(why).slice(0, 160)}` : ''}`);
  }
  const stale = headers?.['x-calendar-stale'] === '1';
  return r('C', id, label, stale ? 'warn' : 'ok', `${rows.length} rows${stale ? `, served from the saved week because the feed refused: ${headers['x-calendar-reason'] ?? ''}` : ''}`);
}

/** js/fomcCalendar.js against the Fed's own calendar page: the next meeting must match (wrong otherwise); later ones are warnings. */
export function checkFomc(local, fed, nowMs, { horizonDays = 400 } = {}) {
  const today = londonDay(nowMs).date, id = 'fomc-next', label = 'Next FOMC decision (js/fomcCalendar.js vs federalreserve.gov)';
  if (!fed?.length) return [r('C', id, label, 'error', 'could not read meetings from the Fed calendar page')];
  const lim = new Date(Date.parse(`${today}T00:00:00Z`) + horizonDays * 864e5).toISOString().slice(0, 10);
  const L = local.filter(m => m.date >= today), F = fed.filter(m => m.date >= today);
  const out = [];
  if (!F.length) out.push(r('C', id, label, 'warn', 'the Fed page lists no future meeting'));
  else if (!L.length) out.push(r('C', id, label, 'wrong', `the repo lists no future meeting; the Fed's next is ${F[0].date}`));
  else if (L[0].date !== F[0].date) out.push(r('C', id, label, 'wrong', `repo next ${L[0].date}, Fed next ${F[0].date}`, { site: L[0], source: F[0] }));
  else out.push(r('C', id, label, L[0].sep === F[0].sep ? 'ok' : 'warn', `${L[0].date}${L[0].sep !== F[0].sep ? `: SEP flag differs (repo ${L[0].sep}, Fed ${F[0].sep})` : ' matches'}`, { site: L[0], source: F[0] }));
  const ls = new Set(L.filter(m => m.date <= lim).map(m => m.date)), fs = new Set(F.filter(m => m.date <= lim).map(m => m.date));
  const missing = [...fs].filter(d => !ls.has(d)), extra = [...ls].filter(d => !fs.has(d));
  const fedLast = F.length ? F[F.length - 1].date : null;
  const extraReal = extra.filter(d => fedLast && d <= fedLast);   // a repo date beyond the Fed's published horizon is not a contradiction
  if (missing.length || extraReal.length) out.push(r('C', 'fomc-later', 'Later FOMC meetings', 'warn', `${missing.length ? `on the Fed page, not in the repo: ${missing.join(', ')}` : ''}${missing.length && extraReal.length ? '; ' : ''}${extraReal.length ? `in the repo, not on the Fed page: ${extraReal.join(', ')}` : ''}`));
  else out.push(r('C', 'fomc-later', 'Later FOMC meetings', 'ok', `${ls.size} meetings in the next ${horizonDays} days match`));
  return out;
}

/** OANDA bond CFD bars via the stored rates-regime state (US 2y CFD vs NAS100, M15): no more than maxDays trading days old. */
export function checkBondBars(rr, nowMs, { maxDays = 3 } = {}) {
  const id = 'oanda-bond-bars', label = 'OANDA bond CFD bars (USB02Y_USD via /api/rates-regime)';
  const asOf = rr?.state?.asOf;
  if (!asOf) return r('C', id, label, 'error', `no state.asOf in /api/rates-regime${rr?.error ? `: ${rr.error}` : ''}`);
  const n = tradingDaysBetween(day(asOf), londonDay(nowMs).date);
  return r('C', id, label, n > maxDays ? 'stale' : 'ok', `last bar ${asOf}, ${n} trading day${n === 1 ? '' : 's'} ago (allowed ${maxDays})${rr.state.stale ? '; the payload flags itself stale' : ''}${rr.ok ? ' while the route answers ok' : ''}`);
}

// ── D. claims ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Conservative on purpose: two rules, a short list of phrases each, judged only in the clause around an Evidence Book id
// (bounded by the next id on the line). Hits are warnings. A hit that is fine goes in scripts/validate/claims_allowlist.json.
export const CLAIM_RULES = [
  { rule: 'reopened-as-settled', why: 'js/evidenceAudit.js marks the entry REOPENED: it may not be cited as settled (validated / tested null)',
    applies: (e, audit) => audit?.status === 'reopened', phrase: /\b(validated|VALIDATED|Validated|proven|tested null|tested NULL|NULL)\b/, hedge: /reopen|under review|re-run|rerun|unverified|not settled|unconfirmed|pending/i },
  // 2026-12-12: the same for an entry the audit could not verify (it may not be cited as validated), and the bare verdict word
  // in capitals ("(funding-stress, NULL)", "execution-gate, Validated"), which the phrase lists above missed.
  { rule: 'unverified-as-validated', why: 'js/evidenceAudit.js marks the entry UNVERIFIED: it may not be cited as validated',
    applies: (e, audit) => audit?.status === 'unverified' && e.verdict === 'validated', phrase: /\b(validated|VALIDATED|Validated|proven)\b/, hedge: /unverified|not verified|could not (?:verify|reproduce|trace)|not traced|unconfirmed|reopen|not settled|under review/i },
  { rule: 'null-as-positive', why: 'the entry is NULL: it may not be described as leading, predicting or validated',
    applies: (e, audit) => e.verdict === 'null' && audit?.status !== 'reopened', phrase: /\b(leads|predicts|validated|VALIDATED|proven)\b/, hedge: /\b(not|no|null|NULL|never|didn't|doesn't|does not|did not|failed|fails|untested|nothing)\b/ },
];
const ID_TOKEN = /[a-z0-9]+(?:-[a-z0-9]+)+/g;
/**
 * files: [{ path, text }]; evidence: DESK_EVIDENCE; audit: EVIDENCE_AUDIT; allow: { files: [{path}], hits: [{file, id, rule}] }.
 * Returns warn results, one per hit.
 */
export function scanClaims({ files, evidence, audit, allow = {}, window = 140 }) {
  const byId = new Map(evidence.filter(e => e.id.includes('-') && e.id.length >= 8).map(e => [e.id, e]));
  const skipFiles = new Set((allow.files ?? []).map(f => f.path));
  const allowed = new Set((allow.hits ?? []).map(h => `${h.file}|${h.id}|${h.rule}`));
  const out = [];
  for (const { path, text } of files) {
    if (skipFiles.has(path)) continue;
    const lines = String(text).split('\n');
    // A lesson verdict box (data-evidence="id") gets theory-lab/assets/verdicts.js's live "Under review" / "Not yet checked" note when
    // the audit reopened or could not verify the entry, so text inside the box naming that id is not a claim hit. The box is the nearest
    // data-evidence attribute on this line or the 8 lines above it.
    const boxed = (i, id) => { if (!/\.html$/.test(path)) return false; for (let k = i; k >= Math.max(0, i - 8); k--) { const m = lines[k].match(/data-evidence="([^"]+)"/); if (m) return m[1].split(',').map(s => s.trim()).includes(id); } return false; };
    lines.forEach((line, i) => {
      if (!line.includes('-')) return;
      // every hyphenated token bounds a window (another id, or a word like month-end): a phrase belongs to the nearest id only
      const toks = [...line.matchAll(ID_TOKEN)].filter(m => !/[\w-]/.test(line[m.index - 1] ?? '') && !/[\w-]/.test(line[m.index + m[0].length] ?? ''));
      toks.forEach((m, k) => {
        if (!byId.has(m[0]) || boxed(i, m[0])) return;
        const e = byId.get(m[0]), au = audit?.[m[0]];
        const lo = Math.max(k > 0 ? toks[k - 1].index + toks[k - 1][0].length : 0, m.index - window), hi = Math.min(k + 1 < toks.length ? toks[k + 1].index : line.length, m.index + m[0].length + window);
        // and the clause: from the last , ; . ! ? before the id to the first one after it
        const before = line.slice(lo, m.index).replace(/<[^>]+>/g, ' '), after = line.slice(m.index + m[0].length, hi).replace(/<[^>]+>/g, ' ');
        const cutB = Math.max(...[',', ';', '. ', '!', '?'].map(c => before.lastIndexOf(c))), cutA = Math.min(...[',', ';', '. ', '!', '?'].map(c => { const j = after.indexOf(c); return j < 0 ? after.length : j; }));
        // "(id, NULL)" / "id, Validated": a verdict word right after the id and its comma belongs to the id, though the comma ends the clause
        const tag = after.match(/^\s*,\s*([A-Za-z]+)\b/)?.[1] ?? '';
        const w = before.slice(cutB + 1) + ' ' + after.slice(0, cutA) + ' ' + tag, wide = before + ' ' + after;   // the phrase must be in the clause; a hedge anywhere near clears it
        for (const rule of CLAIM_RULES) {
          if (!rule.applies(e, au)) continue;
          const p = w.match(rule.phrase); if (!p || rule.hedge.test(wide)) continue;
          if (allowed.has(`${path}|${m[0]}|${rule.rule}`)) continue;
          out.push(r('D', `claim:${path}:${i + 1}:${m[0]}`, `${path}:${i + 1} cites ${m[0]}`, 'warn', `${rule.rule}: "${p[0]}" near ${m[0]} (${rule.why}). Text: ${w.replace(/\s+/g, ' ').trim().slice(0, 200)}`, { file: path, line: i + 1, evidenceId: m[0], rule: rule.rule }));
        }
      });
    });
  }
  return out;
}

// ── output ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const GROUPS = { A: 'Data vs source', B: 'Freshness', C: 'Calendar', D: 'Claims' };
export function tally(results) {
  const t = Object.fromEntries(SEVERITIES.map(s => [s, 0]));
  for (const x of results) t[x.severity] = (t[x.severity] ?? 0) + 1;
  return t;
}
export const failed = results => results.some(x => FAILING.has(x.severity));

/** The job summary: counts, then every non-ok result by group (worst first), then the ok ones folded away. */
export function toMarkdown({ results, startedAt, base, requests }) {
  const t = tally(results), esc = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = [];
  L.push(`# Daily self-check ${failed(results) ? '— FAILED' : '— passed'}`);
  L.push('');
  L.push(`Run ${startedAt} against ${base} (${requests} requests). ${SEVERITIES.map(s => `**${t[s]}** ${s}`).join(', ')}.`);
  L.push('');
  L.push('The job fails only on `wrong` (a served number contradicts its source, or the calendar is empty on a weekday). Stale, warn and claim hits are for reading.');
  const order = s => SEVERITIES.indexOf(s);
  for (const [g, name] of Object.entries(GROUPS)) {
    const rows = results.filter(x => x.group === g), bad = rows.filter(x => x.severity !== 'ok').sort((a, b) => order(a.severity) - order(b.severity));
    const tg = tally(rows);
    L.push('', `## ${g}. ${name}: ${SEVERITIES.filter(s => tg[s]).map(s => `${tg[s]} ${s}`).join(', ') || 'nothing checked'}`, '');
    if (bad.length) {
      L.push('| severity | item | detail |', '|---|---|---|');
      for (const x of bad.slice(0, 80)) L.push(`| ${x.severity === 'wrong' ? '**WRONG**' : x.severity} | ${esc(x.label)} | ${esc(x.detail)} |`);
      if (bad.length > 80) L.push(`| | … ${bad.length - 80} more in the JSON artifact | |`);
    }
    const ok = rows.filter(x => x.severity === 'ok');
    if (ok.length) { L.push('', `<details><summary>${ok.length} ok</summary>`, ''); for (const x of ok) L.push(`- ${esc(x.label)}: ${esc(x.detail)}`); L.push('', '</details>'); }
  }
  return L.join('\n') + '\n';
}
