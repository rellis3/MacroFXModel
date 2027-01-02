// js/terminal/ecoGridView.js: the economic calendar grid (ECO style) at the top of the Calendar tab, from the one calendar
// (/api/core/event-calendar data.rows, js/core/eventCalendar.js). One filterable table: time (London), country, event, impact, consensus, actual, previous, revision, surprise and its z. Filters: country,
// impact, released / upcoming. A held-back row keeps its numbers, is greyed and says why; it is never scored. The surprise is drawn in a neutral colour
// (above / below consensus is not a call on the currency). Clicking a row opens the release drill (calendarDrillsView.js) when that preview is on.
import { weekStripHtml } from './weekStrip.js';
import { filterEco, IMPACTS } from './ecoGridCore.js';
import { esc } from './fxPerfView.js';
import { closuresBetween } from '../marketCalendars.js';
import { homeMoveHtml, homeOf } from './homeMoveView.js';
import { sayOnce, nextSay, whatIs, plainName, expectSay } from './releasePlain.js';
import { linkedMarket, followLinked } from './pairPlanCore.js';
import { ccyLegs } from './selectionCore.js';
import { nextBigHtml, twoWeeksHtml } from './nextBigCard.js';

const fin = v => v != null && Number.isFinite(+v);
const LONDON = 'Europe/London';
export const timeLondon = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' });
export const dayLondon = ms => new Date(ms).toLocaleDateString('en-GB', { timeZone: LONDON, weekday: 'long', day: 'numeric', month: 'short' });
const IMP_CHIP = { high: 'dn', medium: 'gold', low: '' };
const zTxt = z => (fin(z) ? `${z > 0 ? '+' : z < 0 ? '−' : ''}${Math.abs(z).toFixed(2)}` : '');

/** The London calendar day as YYYY-MM-DD, so days compare as text. */
const dayKey = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: LONDON });

/** moves: optional Map of row key -> { text, title } from /api/event-moves (js/terminal/eventMovesView.js cellMap): one more column, filled on upcoming
 *  high-impact rows only. Without it the grid is drawn as before. */
/** The replay family of a row (js/eventReplayCore.js): the big US prints and the four banks' decisions, which are the ones the replay holds. null for the rest. */
export function replayFamily(r) {
  const e = String(r?.event ?? ''), c = r?.country;
  if (c === 'US') return /federal funds rate|fomc statement/i.test(e) ? 'FOMC' : /non-farm employment change|nonfarm payrolls/i.test(e) ? 'NFP' : /^(core )?cpi (m\/m|y\/y)/i.test(e) ? 'CPI' : null;
  return c === 'EU' && /refinancing rate|deposit facility/i.test(e) ? 'ECB' : c === 'GB' && /bank rate/i.test(e) ? 'BOE' : c === 'JP' && /policy rate/i.test(e) ? 'BOJ' : null;
}
export function rowHtml(r, { drill = false, moves = null, say = '', same = false } = {}) {
  const fam = globalThis.deskEventReplay ? replayFamily(r) : null, rp = fam ? ` <button type="button" class="btn eco-rp" data-eco-replay="${fam}" title="Replay the last one minute by minute, over the five before it. Size and timing only">▶ replay</button>` : '';
  // two figures more than twice apart are not one series revised ("-62.2B → -149.5B" for US goods trade, 2026-12-28): said, not printed as a revision
  const amt = v => { const m = /^([+\-−]?[\d.]+)([MBT])$/.exec(String(v ?? '').replace(/,/g, '')); return m ? Math.abs(parseFloat(m[1].replace('−', '-'))) * { M: 1e6, B: 1e9, T: 1e12 }[m[2]] : null; };
  const wasA = amt(r.revision?.was), nowA = amt(r.revision?.now), odd = wasA > 0 && nowA > 0 && Math.max(wasA, nowA) > 2 * Math.min(wasA, nowA);
  const rev = odd ? `<span class="muted" title="${esc(`The store holds ${r.revision.was} for the print before and this release gives ${r.revision.now}. They are more than twice apart, so they are probably not the same series: no revision is claimed`)}">not comparable</span>` : r.revision ? `<span title="the previous print as first reported, and as this release now gives it">${esc(r.revision.was)} → ${esc(r.revision.now)}</span>` : '';
  const sur = r.held ? `<span class="chip" title="${esc(r.heldWhy)}">held back</span>${r.surpriseText ? ` <span class="muted mono">${esc(r.surpriseText)}</span>` : ''}`
    : r.surpriseText && r.actual ? `<b class="mono eco-s">${esc(r.surpriseText)}</b>` : r.noSurprise ? `<span class="muted" title="${esc(r.noSurprise)}">–</span>` : '';
  // one empty mark in the column (2026-12-29: "n/a", "–" and blank stood for the same thing): blank = not out yet, a dash = out and not scored, with the reason on hover
  const zDash = why => `<span class="muted" title="${esc(why)}">–</span>`;
  const z0 = r.held || r.status !== 'released' ? '' : fin(r.z) ? `<span class="mono eco-z${Math.abs(r.z) >= 2 ? ' eco-zbig' : ''}" title="The core surprise z, against ${r.zN} earlier surprises of this release; + = a stronger economy than expected">${zTxt(r.z)}</span>` : zDash(r.noZ ?? r.noSurprise ?? 'no consensus is held for this print, so there is no surprise to scale');
  const z = z0;
  const st0 = r.oddWhy ? ` <span class="chip gold" title="${esc(r.oddWhy)}">unusual, not checked</span>` : '';
  const st = r.noPrint ? ` <span class="chip" title="${esc(`This was due at ${r.london ?? timeLondon(r.ms)}. None of the free feeds the desk reads has carried its number since, so it is probably out and we do not hold it. The News tab may have the headline.`)}">out, number not held</span>` : r.status === 'awaiting' ? ' <span class="chip" title="the time has passed and no feed carries the actual yet">awaiting</span>' : r.certainty === 'expected' ? ` <span class="chip" title="${esc(r.note)}">expected, ±${esc(r.marginDays)}d</span>` : r.timeTentative ? ` <span class="chip" title="${esc(r.note)}">time not set</span>` : '';
  return `<tr class="eco-r${r.held ? ' eco-held' : ''}${r.status === 'upcoming' ? ' eco-up' : ''}${drill ? ' eco-click' : ''}" data-key="${esc(r.key)}"${drill ? ' tabindex="0" title="Open the release drill"' : ''}>
<td class="n" title="${esc(r.sourceLabel ?? r.source ?? '')}">${r.certainty === 'expected' ? '~' : ''}${timeLondon(r.ms)}</td><td><b>${esc(r.country)}</b></td><td class="eco-ev"${r.label || r.aka?.length ? ` title="${esc(`On the feeds as: ${[r.event, ...(r.aka ?? [])].join('; ')}`)}"` : ''}>${esc(r.label ?? r.event)}${st}${st0}${rp}${say ? `<small class="eco-say">${esc([whatIs(r), say, r.status === 'upcoming' ? expectSay(r) : ''].filter(Boolean).join(' '))}</small>` : ''}${r.home === undefined || same ? '' : homeMoveHtml(r.home, r.key, r)}</td><td>${r.impact ? `<span class="chip ${IMP_CHIP[r.impact] ?? ''}">${esc(r.impact)}</span>` : ''}</td>
<td class="n">${r.estimate ? esc(r.estimate) : noCons(r)}</td><td class="n"><b>${esc(r.actual ?? '')}</b></td><td class="n muted"${r.prevNote ? ` title="${esc(r.prevNote)}"` : ''}>${esc(r.prev ?? '')}${r.prevNote ? '*' : ''}</td><td class="n muted">${rev}</td><td class="n">${sur}</td><td class="n">${z}</td>${moves ? movesTd(r, moves) : ''}</tr>`;
}

/** The consensus cell with nothing in it. A top release weeks ahead has none on any free feed: the forward lists carry dates and previous values only. */
const noCons = r => (r.numberless || r.kind === 'decision' || r.kind === 'auction' || r.kind === 'fiscal' || r.kind === 'document' || r.status !== 'upcoming' ? '' : '<span class="muted" title="No free source gives a consensus this far ahead. It appears when the release reaches the current week\'s file, and some releases never get one.">no forecast yet</span>');
const movesTd = (r, moves) => { const m = r.status === 'upcoming' && r.impact === 'high' ? moves.get(r.key) : null; return `<td class="eco-mv muted" style="font-size:11px;white-space:nowrap"${m?.title ? ` title="${esc(m.title)}"` : ''}>${m ? esc(m.text) : ''}</td>`; };

/** now: when given, the grid opens at today (London): the earlier days fold into one button (`past` = true shows them) and today always has its heading,
 *  even with nothing on it. When every matching row is in the past (the Released filter on a quiet day) nothing is folded. */
/** all (2026-12-29): the same rows before the impact filter (country and status filters applied). With it, a day the filter empties says so: "Tuesday 29 Dec:
 *  Nothing today matches these filters" did not say whether the feed held nothing or four lower-tier releases were hidden, and 31 Dec did not appear at all. */
export function gridHtml(rows, { drill = false, moves = null, now = null, past = false, later = true, all = null, impacts = null } = {}) {
  const shown = new Set(rows.map(r => r.key)), hiddenBy = new Map();
  for (const r of all ?? []) if (!shown.has(r.key)) { const k = dayKey(r.ms); hiddenBy.set(k, [...(hiddenBy.get(k) ?? []), r]); }
  const tierWord = impacts?.size ? [...impacts].join('- or ') + '-impact' : 'matching';
  const hiddenMsg = k => { const h = hiddenBy.get(k) ?? []; return h.length ? `No ${esc(tierWord)} release; ${h.length} lower-tier one${h.length === 1 ? ' is' : 's are'} hidden by the impact filter (${esc(h.slice(0, 3).map(r => `${r.country} ${r.event}`).join(', '))}${h.length > 3 ? ', …' : ''}). <button type="button" class="btn" style="padding:2px 8px" data-eco-showall title="Switch every impact tier on">Show them</button>` : null; };
  // a day that shows some rows also says what the filter hides on it (2026-12-30: today showed one release and did not mention seven others)
  const plusMsg = k => { const h = hiddenBy.get(k) ?? []; if (!h.length || !today || k < today) return ''; const next = k === today ? h.filter(r => r.ms >= now) : h, ls = (next.length ? next : h);
    return `<tr><td colspan="${cols}" class="muted" data-eco-plus>+${h.length} lower-tier ${k === today ? 'today' : 'that day'}, hidden by the impact filter${next.length && next.length < h.length ? `, ${next.length} still to come` : ''}: ${esc(ls.slice(0, 4).map(r => `${new Date(r.ms).toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' })} ${r.country} ${r.event}`).join(', '))}${ls.length > 4 ? ', …' : ''}. <button type="button" class="btn" style="padding:2px 8px" data-eco-showall title="Switch every impact tier on">Show them</button></td></tr>`; };
  if (!rows.length) { const n = [...hiddenBy.values()].reduce((s, a) => s + a.length, 0); return n ? `<p class="muted">No ${esc(tierWord)} release in the window; ${n} lower-tier one${n === 1 ? ' is' : 's are'} hidden by the impact filter. <button type="button" class="btn" style="padding:2px 8px" data-eco-showall>Show them</button></p>` : '<p class="muted">No release matches these filters.</p>'; }
  const cols = moves ? 11 : 10, today = now == null ? null : dayKey(now), head = (ms, extra = '') => `<tr class="eco-day${extra ? ' eco-today' : ''}"><th colspan="${cols}" scope="rowgroup"><span class="eco-dayin">${esc(dayLondon(ms))}${extra}</span></th></tr>`;
  const old = today ? rows.filter(r => dayKey(r.ms) < today) : [], fold = old.length > 0 && old.length < rows.length;
  // the reason, once a day, on what is still to come (js/terminal/releasePlain.js)
  const says = sayOnce(rows.filter(r => r.impact !== 'low' && (now == null || r.ms >= now)), dayKey);
  const lead = r => (/non-?farm|payroll/i.test(`${r.label ?? ''} ${r.event ?? ''}`) ? 1 : 0), anyOut = rows.some(r => (past || !fold || dayKey(r.ms) >= today) && (r.actual || r.held));
  let day = null, lastShown = null, seen = !fold; const out = [], usual = new Set();
  if (fold) out.push(`<tr class="eco-past"><td colspan="${cols}"><div class="filters"><button type="button" data-eco-past aria-expanded="${past}">${past ? 'Hide' : 'Show'} earlier days (${old.length} since ${esc(dayLondon(old[0].ms))})</button></div></td></tr>`);
  // today's heading carries the count the impact filter hides (site map 2.17, 30 Dec 2026: "7 lower-rated releases hidden" said where the eye lands first)
  const todayExtra = () => { const h = hiddenBy.get(today) ?? [], n = rows.filter(r => dayKey(r.ms) === today).length; return ` · today${h.length ? ` <span class="eco-hid">${n} shown · ${h.length} lower-rated release${h.length === 1 ? '' : 's'} hidden</span>${n ? ` <button type="button" class="btn eco-hidb" data-eco-showall title="Switch every impact tier on">show ${h.length === 1 ? 'it' : 'them'}</button>` : ''}` : n ? ` <span class="eco-hid">${n} release${n === 1 ? '' : 's'}, nothing hidden</span>` : ''}`; };
  const todayHead = () => { seen = true; out.push(head(now, todayExtra())); };
  // a day from today on that holds only filtered-out rows gets its heading and a line saying how many are hidden (placeholders, in time order with the rows)
  const haveDay = new Set(rows.map(r => dayKey(r.ms)));
  const gaps = today ? [...hiddenBy.entries()].filter(([k]) => k > today && !haveDay.has(k)).map(([k, h]) => ({ gap: k, ms: h[0].ms })) : [];
  const emptyToday = () => out.push(`<tr><td colspan="${cols}" class="muted">${hiddenMsg(today) ?? (all ? 'No release on the calendar today: the feed holds none for this date.' : 'Nothing today matches these filters.')}</td></tr>`);
  // 2026-12-29: the list ran to April by default (4,600 px). Past two weeks it folds into one button; nothing is dropped.
  const farKey = today ? dayKey(now + 14 * 864e5) : null, far = farKey ? rows.filter(r => dayKey(r.ms) > farKey) : [];
  for (const r of [...rows, ...gaps].sort((a, b) => a.ms - b.ms || (a.country === b.country ? lead(b) - lead(a) : 0))) {
    const k = r.gap ?? dayKey(r.ms);
    if (!later && farKey && k > farKey) continue;
    if (fold && k < today && !past) continue;
    if (!seen && k >= today) { todayHead(); if (k > today) emptyToday(); day = today; }
    if (k !== day) { if (day && lastShown === day) out.push(plusMsg(day)); day = k; out.push(head(r.ms, k === today ? todayExtra() : '')); }
    if (r.gap) { out.push(`<tr><td colspan="${cols}" class="muted">${hiddenMsg(k)}</td></tr>`); continue; }
    // three US figures at 13:30 share one move: said once, under the most watched of them, whichever of the three it was measured on
    const hk = `${r.ms}|${r.country}`, same = usual.has(hk), h1 = same ? null : r.home?.pair ? r.home : rows.find(x => x.ms === r.ms && x.country === r.country && x.home?.pair)?.home; if (h1) usual.add(hk);
    out.push(rowHtml(h1 ? { ...r, home: h1 } : r, { drill, moves, same, say: says.get(r.key) ?? '' })); lastShown = k;
  }
  if (day && lastShown === day) out.push(plusMsg(day));
  if (far.length) { const hi = far.filter(r => r.impact === 'high').length; out.push(`<tr class="eco-past"><td colspan="${cols}"><div class="filters"><button type="button" data-eco-later aria-expanded="${later}">${later ? 'Hide' : 'Show'} the days after ${esc(dayLondon(now + 14 * 864e5))} (${far.length} releases and decisions, ${hi} high impact, to ${esc(dayLondon(far.at(-1).ms))})</button></div></td></tr>`); }
  // every matching row is before today: today still gets its heading and its reason
  if (!seen && today && !fold && rows.every(r => dayKey(r.ms) < today)) { todayHead(); emptyToday(); }
  return `<div class="scroll fxp-box eco-box">${anyOut ? '' : '<style>.eco-nr thead th:nth-child(6),.eco-nr thead th:nth-child(8),.eco-nr thead th:nth-child(9),.eco-nr thead th:nth-child(10),.eco-nr .eco-r>td:nth-child(6),.eco-nr .eco-r>td:nth-child(8),.eco-nr .eco-r>td:nth-child(9),.eco-nr .eco-r>td:nth-child(10){display:none}</style>'}<table class="eco-t${anyOut ? '' : ' eco-nr'}"><thead><tr><th class="n">London</th><th>Ctry</th><th>Event</th><th>Impact</th><th class="n" title="The consensus on the calendar's own list (ForexFactory, or Nasdaq where that is the only one). A headline on the News tab may quote a different poll. "No forecast yet": no free source gives one this far ahead">Cons.</th><th class="n">Actual</th><th class="n">Prev.</th><th class="n">Revised</th><th class="n" title="actual minus consensus, in the release's own units">Surprise</th><th class="n" title="the core surprise z: the surprise against the spread of this release's earlier surprises; + = a stronger economy than expected">z</th>${moves ? '<th title="Upcoming high-impact rows: the 1-day move options imply (one standard deviation, and the median that goes with it) against the median and 80th percentile of the 4-hour move after past releases (n). The ratio divides median by median.">Implied vs past move</th>' : ''}</tr></thead><tbody>${out.join('')}</tbody></table></div>`;
}

export function filtersHtml(data, f) {
  const cs = data?.countries ?? [];
  const btn = (attr, v, label, on) => `<button type="button" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="eco-frow"><div class="filters" role="group" aria-label="Released or upcoming">${[['all', 'All'], ['released', 'Released'], ['upcoming', 'Upcoming']].map(([v, l]) => btn('data-eco-st', v, l, f.status === v)).join('')}</div>
<div class="filters" role="group" aria-label="Impact">${IMPACTS.map(i => btn('data-eco-imp', i, i, f.impacts.has(i))).join('')}</div>
<div class="filters" role="group" aria-label="Country">${btn('data-eco-ctry', '*', 'Any country', !f.countries.size)}${cs.map(c => btn('data-eco-ctry', c, c, f.countries.has(c))).join('')}</div>${f.linked ? `<span class="muted eco-lk" style="font-size:12px">Showing ${esc(f.linked.legs.join(' and '))}: the two currencies of the linked market, ${esc(f.linked.name)}. Press Any country for every release.</span>` : ''}</div>`;
}

const dmy = s => (s ? new Date(`${s}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
/** The one calendar (the core envelope) as this card reads it: { ok, rows, countries, counts, note }. A failed answer keeps its error. */
export function fromCore(env) {
  const rows = env?.data?.rows; if (!Array.isArray(rows)) return { ok: false, error: env?.error ?? 'no calendar' };
  const hol = rows.filter(r => r.kind === 'holiday').map(r => ({ ms: r.ms, country: r.country, event: r.event }));
  const R = rows.filter(r => r.kind !== 'holiday').map(r => ({ ...r, impact: r.impact ?? 'low', ...(env.data.homeMoves ? { home: homeOf(env.data.homeMoves, r.key) } : {}) })), c = env.data.coverage ?? {}, far = Object.entries(c.countries ?? {}).filter(([, x]) => x.confirmedTo).map(([k, x]) => `${k} to ${x.confirmedTo.slice(8)}/${x.confirmedTo.slice(5, 7)}`).join(', ');
  return { ok: R.length > 0, rows: R, holidays: hol, countries: [...new Set(R.map(r => r.country))].sort(), twoWeeks: c.twoWeeks ?? null, at: env.builtAt, asOfText: env.builtAt ? timeLondon(Date.parse(env.builtAt)) : null,
    counts: { released: R.filter(r => r.status === 'released').length, upcoming: R.filter(r => r.status === 'upcoming').length, held: R.filter(r => r.held).length, expected: R.filter(r => r.certainty === 'expected').length },
    note: `One calendar for the whole site: releases from ${dmy(c.from)} to ${dmy(c.to)}${c.decisionsTo ? `, and rate decisions as far as the banks have published them (to ${dmy(c.decisionsTo)})` : ''}. Impact is ForexFactory's own rating, unchanged, so US jobless claims read low when it rates them low. China is listed for context and never rated above medium. Consensus comes with each week's own file: no free source gives it further ahead, so later rows say no forecast yet. Published top releases reach ${far || 'this week only'}; a row marked expected has its date worked out from its own past dates. A star beside a previous value: the two calendar lists disagree on it (hover for the other). Surprise = actual minus consensus; z is the core surprise z (+ = a stronger economy than expected). A row held back is shown but not scored. Description, not a forecast.` };
}

/**
 * Which markets are shut or close early today and over the next seven days (2026-12-29, the holiday-week line a trader needs before the releases): the exchange
 * closures the site holds (js/marketCalendars.js: the US, UK, German and euro-area days) and the bank holidays the calendar feed itself lists by country.
 * Nothing in the window prints nothing.
 */
const HOME_TZ = { NZ: 'Pacific/Auckland', AU: 'Australia/Sydney', JP: 'Asia/Tokyo', CN: 'Asia/Shanghai', GB: LONDON, CH: 'Europe/Zurich', EU: 'Europe/Berlin', DE: 'Europe/Berlin', FR: 'Europe/Paris', IT: 'Europe/Rome', ES: 'Europe/Madrid', US: 'America/New_York', CA: 'America/Toronto' };
/** The day a bank holiday falls on at home. The feed stamps it at that country's morning, so New Zealand's 1 January is 31 December in London (2026-12-30: the line was a day early for NZ and AU). */
export const holidayDay = h => new Date(h.ms).toLocaleDateString('en-CA', { timeZone: HOME_TZ[h.country] ?? LONDON });
/** Whose holiday: the feed files one country's day under the whole euro area ("German Bank Holiday"). */
export const holidayWho = h => (/^EU$/.test(h.country) ? ({ german: 'DE', french: 'FR', italian: 'IT', spanish: 'ES' }[(/^(German|French|Italian|Spanish)\b/i.exec(h.event ?? '')?.[1] ?? '').toLowerCase()] ?? 'EU') : h.country);
export function shutHtml(data, now) {
  const today = dayKey(now), to = dayKey(now + 7 * 864e5), byDay = new Map(), add = (d, t) => byDay.set(d, [...(byDay.get(d) ?? []), t]);
  for (const c of closuresBetween(today, to)) add(c.date, `${c.market} ${/^early/.test(c.kind) ? c.kind : 'closed'}`);
  const bank = new Map();
  for (const h of data?.holidays ?? []) { const d = holidayDay(h); if (d >= today && d <= to) bank.set(d, [...new Set([...(bank.get(d) ?? []), holidayWho(h)])]); }
  for (const [d, cs] of bank) add(d, `bank holiday in ${cs.join(', ')}`);
  if (!byDay.size) return '';
  const lab = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const all = [...byDay.entries()].sort(), one = ([d, v]) => `<span${d === today ? ' style="color:var(--gold)"' : ''}>${esc(d === today ? 'today' : lab(d))}: ${esc(v.map(t => (/^bank holiday in/.test(t) && t.split(',').length > 4 ? `bank holiday in ${t.split(',').length} countries` : t)).join('; '))}</span>`;
  return `<p class="muted eco-shut" title="${esc(all.map(([d, v]) => `${d === today ? 'today' : lab(d)}: ${v.join('; ')}`).join(' · '))}" style="font-size:12px;margin:2px 0 8px"><b>Shut or closing early:</b> ${all.slice(0, 2).map(one).join(' · ')}${all.length > 2 ? ` · and ${all.length - 2} more ${all.length > 3 ? 'days' : 'day'} to ${esc(lab(to))}` : ''}${byDay.has(today) ? '' : ' · nothing shut today'}. <span title="Exchange days are the site's own list (US, UK, German and euro-area markets); bank holidays are the ones the calendar feed lists, each on that country's own date. A country with no entry may still be shut.">ⓘ</span></p>`;
}

/** The line the tab opens on: the next release that matters for the countries shown, and which way it usually pushes. */
export function nextHtml(rows, f, now, card = false) {
  const s = nextSay(filterEco(rows, { ...f, status: 'all', impacts: null }), now, ms => `${dayKey(ms) === dayKey(now) ? 'today' : new Date(ms).toLocaleDateString('en-GB', { timeZone: LONDON, weekday: 'long', day: 'numeric', month: 'short' })} at ${timeLondon(ms)}`);
  // 31 Dec 2026: the linked pair's filter (the owner's own choice, kept) hid the site's next big release, so a sooner one for another currency is named with the way out;
  // a day that holds only minor releases says so
  const N = f.linked ? nextSay(filterEco(rows, { ...f, countries: new Set(), status: 'all', impacts: null }), now, ms => dayLondon(ms)) : null, oth = N && (!s || N.days < s.days) ? ` <span>Sooner, for another currency: ${esc(N.head.replace(/^Next to matter: /, ''))}</span>` : '';
  const td = rows.filter(r => r.status !== 'released' && r.ms > now && dayKey(r.ms) === dayKey(now) && !r.numberless && !/^(auction|fiscal|holiday)$/.test(r.kind ?? '')), min = td.length && !td.some(r => r.impact === 'high') ? ` <span>Left today, all minor: ${esc(td.slice(0, 2).map(r => `${plainName(r)} at ${timeLondon(r.ms)}`).join(', '))}${td.length > 2 ? ` and ${td.length - 2} more` : ''}.</span>` : '';
  const all = f.linked ? ' <button type="button" class="btn eco-allb" data-eco-ctry="*">Show every currency</button>' : '';
  return s || oth || min ? `<p class="lnk-say eco-next">${esc(!s ? '' : f.linked ? s.head.replace(/^Next to matter:/, `Next to matter for ${f.linked.legs.join(' and ')}:`) : s.head)}${s?.why ? ` <span>${esc(s.why)}</span>` : ''}${s?.maybe ? ` <span>${esc(s.maybe)}</span>` : ''}${s?.big && !card ? ` <b>${esc(s.big)}</b>` : ''}${oth}${min}${all}</p><style>.eco-allb{padding:3px 10px;font-size:12px;margin-left:4px}.eco-next{margin:4px 0 10px;font-size:16px;line-height:1.5;color:var(--tx)}.eco-next span{color:var(--tx2)}.eco-say{display:block;margin-top:3px;max-width:84ch;font-size:12.5px;line-height:1.45;color:var(--tx2);white-space:normal}@media(max-width:700px){.eco-t .eco-say,.eco-t .hm,.eco-t .hm-one{max-width:none!important;width:auto!important;min-width:0!important}}</style>` : '';
}

export function cardHtml(data, f, { drill = false, moves = null, now = null, past = false, later = true } = {}) {
  if (!data?.ok) return `<div class="card" data-surface="panel.cal.ecogrid"><div class="ch"><span class="lbl">Economic calendar</span></div>${globalThis.loadFail?.html('The calendar', data, { inline: true }) ?? '<p class="muted">The calendar could not load.</p>'}</div>`;
  const rows = filterEco(data.rows, f), c = data.counts ?? {};
  const src = Object.entries(data.sources ?? {}).map(([k, v]) => `<span class="chip" title="${esc(v?.label ?? k)}">${esc(k)} ${esc(v?.at ? new Date(v.at).toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' }) : v?.asOf ?? '–')}</span>`).join(' ');
  return `<div class="card eco-card" data-surface="panel.cal.ecogrid"><div class="ch"><span class="lbl">Economic calendar</span> <span class="chip" title="Dates, consensus and what past releases did. It never says which way a release will go">description, not a forecast</span><span class="r muted">${c.released ?? 0} released · ${c.upcoming ?? 0} upcoming${c.expected ? ` · ${c.expected} expected dates` : ''}${c.held ? ` · ${c.held} held back` : ''} · times London${data.asOfText ? ` · read ${esc(data.asOfText)}` : ''} <button type="button" class="btn" style="padding:3px 8px;margin-left:6px" onclick="globalThis.setCalView?.('list')" title="The same events as a list by day, each date marked confirmed or expected, with debt auctions and fiscal dates">day-by-day list ›</button></span></div>
${now != null ? (seen => (big => nextHtml(data.rows, f, now, !!big) + big + weekStripHtml(seen, now))(nextBigHtml(seen, now)))(filterEco(data.rows, { ...f, status: 'all', impacts: null })) + twoWeeksHtml(data.twoWeeks) + shutHtml(data, now) : ''}${filtersHtml(data, f)}${gridHtml(rows, { drill, moves, now: f.status === 'released' ? null : now, past, later, all: filterEco(data.rows, { ...f, impacts: null }), impacts: f.impacts })}
<p class="muted fxp-foot">${esc(data.note ?? '')} <span class="eco-src">${src}</span></p></div>`;
}

/** The calendar's countries behind each of the eight currencies (the euro's are the area and its members on the calendar). */
export const CCY_COUNTRIES = { USD: ['US'], EUR: ['EU', 'DE', 'FR', 'IT', 'ES'], GBP: ['GB'], JPY: ['JP'], AUD: ['AU'], NZD: ['NZ'], CAD: ['CA'], CHF: ['CH'] };
const LS = 'deskEcoFilters';
export const defaultFilters = () => ({ status: 'all', impacts: new Set(['high', 'medium']), countries: new Set() });
const loadF = () => { const f = defaultFilters(); try { const j = JSON.parse(localStorage.getItem(LS) ?? 'null'); if (j) { f.status = j.status ?? f.status; f.impacts = new Set(j.impacts ?? [...f.impacts]); f.countries = new Set(j.countries ?? []); } } catch { /* fine */ } return f; };
const saveF = f => { try { localStorage.setItem(LS, JSON.stringify({ status: f.status, impacts: [...f.impacts], countries: [...(f.linked ? f.own ?? [] : f.countries)] })); } catch { /* fine */ } };

// the nowcast the page holds, so this drill and the day list's drill say the same about a release (2026-12-29: the grid's left the nowcast gap out)
const nowcastHeld = () => { try { const n = typeof E !== 'undefined' ? E?.nowcast : null; return n?.ok ? n : null; } catch { return null; } };
/** Draw into `host`; filters are kept per browser. `drillOn()` says whether the release drill (a preview surface) may open. */
export function mountEcoGrid(host, { drillOn = () => false } = {}) {
  let data = null, moves = null, past = false, later = false; const f = loadF();   // past is not kept: the calendar opens at today every time
  // the status filter is written on the body: the Released view carries the live-surprises panel under the grid (#cal-released, desk-terminal.html enrichCal)
  const draw = () => { host.innerHTML = cardHtml(data, f, { drill: drillOn(), moves, now: Date.now(), past, later }); if (typeof document !== 'undefined' && document.body) document.body.dataset.ecost = f.status; };
  const toggle = (set, v) => { if (set.has(v)) set.delete(v); else set.add(v); };
  // THE LINKED MARKET (approved change 5, 2026-12-30): a pair pressed on Today or Currencies is the market the walk is on, so the calendar opens on its two
  // currencies' releases and says so beside the filter. It is not saved as the reader's own filter, and any press on a country, or Any country, takes over.
  let lkWas = null;
  // A linked market that is not a pair (gold, an index), or no linked market, has no two currencies: a filter the link set is then taken off again.
  const adopt = () => {
    const n = linkedMarket(); if (n === lkWas) return false; lkWas = n;
    const legs = n ? ccyLegs(n) : [];
    if (legs.length !== 2) { if (!f.linked) return false; f.linked = null; f.countries = new Set(f.own ?? []); return true; }
    if (!f.linked) f.own = [...f.countries];
    f.countries = new Set(legs.flatMap(c => CCY_COUNTRIES[c] ?? [])); f.linked = { name: `${legs[0]}/${legs[1]}`, legs }; return true;
  };
  const follow = () => { if (adopt() && data) draw(); };
  try { followLinked(follow); globalThis.deskSelection?.subscribe?.(follow); } catch { /* no shared selection on this page */ }
  async function openDrill(tr) {
    const next = tr.nextElementSibling;
    if (next?.classList.contains('eco-drill')) { next.remove(); return; }
    const r = data?.rows?.find(x => x.key === tr.dataset.key); if (!r) return;
    const m = await import('./calendarDrillsView.js');
    const d = document.createElement('tr'); d.className = 'eco-drill'; d.setAttribute('data-noexport', '');
    const ev = { country: r.country, event: r.event, ms: r.ms, impact: r.impact, estimate: r.estimate, prev: r.prev, actual: r.actual };
    d.innerHTML = `<td colspan="${moves ? 11 : 10}"><div class="cd-det">${m.drillHtml(ev, nowcastHeld())}<div class="cd-sec cd-hist"><div class="cd-l muted">Loading the past prints…</div></div></div></td>`;
    tr.after(d);
    try { const res = await fetch(`/api/release-history?country=${encodeURIComponent(r.country)}&event=${encodeURIComponent(r.aka?.[0] ?? r.event)}&n=12`, { credentials: 'same-origin' }); const h = res.ok ? await res.json() : null; const el = d.querySelector('.cd-hist'); if (el) el.innerHTML = m.historyHtml(h); } catch { /* the drill already says what it has */ }
  }
  host.addEventListener('click', e => {
    if (e.target.closest?.('details.hm')) return;
    { const sh = e.target.closest?.('.eco-shut'); if (sh) { sh.classList.toggle('eco-shut-open'); return; } }
    const st = e.target.closest?.('[data-eco-st]'), im = e.target.closest?.('[data-eco-imp]'), ct = e.target.closest?.('[data-eco-ctry]');
    if (e.target.closest?.('[data-eco-past]')) { past = !past; draw(); host.querySelector('[data-eco-past]')?.focus({ preventScroll: true }); return; }
    if (e.target.closest?.('[data-eco-later]')) { later = !later; draw(); host.querySelector('[data-eco-later]')?.focus({ preventScroll: true }); return; }
    if (e.target.closest?.('[data-eco-showall]')) { f.impacts = new Set(IMPACTS); saveF(f); draw(); return; }
    const rp = e.target.closest?.('[data-eco-replay]'); if (rp) { globalThis.deskEventReplay?.open?.(rp.dataset.ecoReplay, null, rp); return; }
    if (st) f.status = st.dataset.ecoSt;
    else if (im) toggle(f.impacts, im.dataset.ecoImp);
    else if (ct) { f.linked = null; if (ct.dataset.ecoCtry === '*') f.countries.clear(); else toggle(f.countries, ct.dataset.ecoCtry); }
    else { const tr = e.target.closest?.('tr.eco-click'); if (tr && drillOn()) openDrill(tr); return; }
    saveF(f); draw();
  });
  host.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.closest?.('button, details.hm')) return; const tr = e.target.closest?.('tr.eco-click'); if (tr && drillOn()) openDrill(tr); });
  return { set(d) { data = d; adopt(); draw(); }, setMoves(m) { moves = m && m.size ? m : null; if (data) draw(); } };
}
