/**
 * The morning sheet against its sources, for the site's own check (_pcRun in server.js). Pure: the inputs are the routes' own payloads, the output is groups for checkSame and rows for
 * checkRules (js/jarvis/publishedCheck.js). The sheet composes and never works out, so any difference here is a copy gone wrong, or an input held longer than it should be.
 * A figure is only held against another of the same day, price stamp or save time; a route that did not answer is skipped.
 */
import { idOf } from '../terminal/optionsView.js';
import { ccysOf, evCcy } from '../core/marketCcys.js';
import { levelsOf } from '../optionLevels.js';
import { impliedKeyFor } from '../impliedMove.js';

const SHEET = '/api/core/morning-sheet', fin = v => typeof v === 'number' && Number.isFinite(v);
const nearestTo = (rows, v) => (rows ?? []).flatMap(r => r.prices ?? [r.price]).reduce((b, p) => (b == null || Math.abs(p - v) < Math.abs(b - v) ? p : b), null);

export function sheetChecks({ sheet = null, run = null, oi = null, live = null, used = null, levels = null, calendar = null, calls = null, chosen = null, standard = null, now = Date.now() } = {}) {
  const same = [], bad = { call: [], event: [], option: [], size: [] }, held = { call: 0, event: 0, option: 0, size: 0 };
  for (const [n, s] of Object.entries(sheet?.sheets ?? {})) {
    const L = run?.head?.book?.instruments?.[n]?.levels, m = live?.markets?.[n], book = Object.values(oi?.data?.markets ?? {}).find(x => idOf(x.key) === n);
    // OWNER 2026-12-30: the sheet's lines are the QLIKE per-line lines where that board covers the market. The desk run's card still carries the lines it was written with, so
    // the two are different lines on purpose and are held against each other only when the sheet says its lines ARE the card's (not QLIKE)
    if (s.lines?.ok && L && run.date === s.lines.date && !/qlike/i.test(`${s.lines.family ?? ''} ${s.lines.source ?? ''}`)) for (const [side, word] of [['up', 'high'], ['down', 'low']]) for (const q of ['p50', 'p75', 'p90']) if (fin(L[side]?.[q]))
      same.push({ key: `ms:${n}:${side}_${q}`, label: `${n} forecast ${word} ${q} on the morning sheet`, pctTol: 0.00002, items: [{ route: SHEET, value: nearestTo(s.rows, L[side][q]) }, { route: '/api/desk-run', value: L[side][q] }] });
    if (book && !book.withheld && book.oiAsOf === s.optionDay) for (const l of levelsOf(book, { now }).filter(x => x.headline)) {
      const mine = (s.src?.options ?? []).find(x => x.kind === l.kind && x.book === l.book);   // the full list carried, not only the levels near enough to draw
      held.option++; if (!mine) { bad.option.push(`${n} ${String(l.kind).replace(/_/g, ' ')} ${l.price}`); continue; }
      same.push({ key: `ms:${n}:${l.kind}:${l.book}`, label: `${n} ${String(l.kind).replace(/_/g, ' ')} on the morning sheet`, pctTol: 0.0005, items: [{ route: SHEET, value: mine.price }, { route: '/api/core/oi', value: l.price }] }); }
    if (m && live.date === s.date && m.at === s.priceAt) for (const [f, g, lab] of [['price', 'last', 'price'], ['open', 'open', '00:00 London open'], ['used', 'rangeUsed', 'range used']])
      same.push({ key: `ms:${n}:${f}`, label: `${n} ${lab} on the morning sheet`, ...(f === 'used' ? { tol: 0.011 } : { pctTol: 0.00001 }), items: [{ route: SHEET, value: s[f] }, { route: '/api/market-live', value: m[g] }] });
    const u = used?.data?.markets?.[n]; if (s.median && u?.forecastDate === s.median.date) same.push({ key: `ms:${n}:median`, label: `${n} median day on the morning sheet (%)`, tol: 0.0051, items: [{ route: SHEET, value: s.median.pct }, { route: '/api/core/range-used', value: u.medianPct }] });
    const im = levels?.implied?.[impliedKeyFor(n)]; if (s.sizes?.implied && im?.savedAtMs === s.sizes.implied.savedAtMs) same.push({ key: `ms:${n}:implied`, label: `${n} options' day on the morning sheet (%)`, tol: 0.0051, items: [{ route: SHEET, value: s.sizes.implied.pct }, { route: '/api/oi-levels', value: im.sigmaDayPct }] });
    // the forecast's day: the chosen forecast's own size where the lines are the chosen ones, the standard forecast's where it does not cover the market
    const z = s.sizes?.forecast, src = z?.family === 'chosen' ? chosen : standard, size = z?.family === 'chosen' ? src?.instruments?.[n]?.sigma_used_pct : src?.instruments?.[n]?.ladder?.sigma_used_pct;
    if (z && src?.session_date === z.date) same.push({ key: `ms:${n}:forecast`, label: `${n} ${z.family} forecast's day on the morning sheet (%)`, tol: 0.0051, items: [{ route: SHEET, value: z.pct }, { route: z.family === 'chosen' ? '/api/vol-forecast/persist-ladder/json' : '/api/vol-forecast', value: size }] });
    if (z && s.lines?.ok && L?.source && (L.source === 'plain') !== (z.family === 'standard')) bad.size.push(`${n} lines ${L.source}, size ${z.family}`); if (z) held.size++;
    const c = calls?.data?.calls?.[n]; if (c && s.call && s.call.call !== 'UNAVAILABLE') { held.call++; if (c.call !== s.call.call) bad.call.push(`${n} ${s.call.call} on the sheet, ${c.call} on the bias call`); }
    if (Array.isArray(calendar?.data?.rows) && !(s.late ?? []).includes('the calendar')) {
      held.event++;
      const ccys = ccysOf(n), ahead = calendar.data.rows.filter(e => /high|medium/i.test(e.impact ?? '') && e.certainty !== 'expected' && ccys.includes(evCcy(e)) && Number(e.ms) > now + 120e3 && Number(e.ms) <= now + 47 * 36e5).sort((a, b) => a.ms - b.ms)[0] ?? null, got = s.events?.next ?? null;
      if (ahead && (!got || got.ms > ahead.ms)) bad.event.push(`${n} names ${got?.name ?? 'none'}, the calendar has ${ahead.label ?? ahead.event} before it`);
      else if (got && !calendar.data.rows.some(e => Number(e.ms) === got.ms && ccys.includes(evCcy(e)))) bad.event.push(`${n} names ${got.name}, which the calendar does not hold at that time`);
    }
  }
  return { same, rules: [
    { id: 'sheet-size', ok: held.size ? bad.size.length === 0 : null, text: `The morning sheet sizes the day with another forecast than its lines: ${bad.size.slice(0, 4).join('; ')}` },
    { id: 'sheet-options', ok: held.option ? bad.option.length === 0 : null, text: `The morning sheet leaves out an option level the core holds: ${bad.option.slice(0, 4).join('; ')}` },
    { id: 'sheet-call', ok: held.call ? bad.call.length === 0 : null, text: `The morning sheet and the bias call differ: ${bad.call.slice(0, 4).join('; ')}` },
    { id: 'sheet-event', ok: held.event ? bad.event.length === 0 : null, text: `The morning sheet's next release is not the calendar's: ${bad.event.slice(0, 4).join('; ')}` }] };
}
