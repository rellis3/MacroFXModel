// js/terminal/ecoGridView.js: the economic calendar grid (ECO style) at the top of the Calendar tab, from the one calendar
// (/api/core/event-calendar data.rows, js/core/eventCalendar.js). One filterable table: time (London), country, event, impact, consensus, actual, previous, revision, surprise and its z. Filters: country,
// impact, released / upcoming. A held-back row keeps its numbers, is greyed and says why; it is never scored. The surprise is drawn in a neutral colour
// (above / below consensus is not a call on the currency). Clicking a row opens the release drill (calendarDrillsView.js) when that preview is on.
import { filterEco, IMPACTS } from './ecoGridCore.js';
import { esc } from './fxPerfView.js';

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
export function rowHtml(r, { drill = false, moves = null } = {}) {
  const rev = r.revision ? `<span title="the previous print as first reported, and as this release now gives it">${esc(r.revision.was)} → ${esc(r.revision.now)}</span>` : '';
  const sur = r.held ? `<span class="chip" title="${esc(r.heldWhy)}">held back</span>${r.surpriseText ? ` <span class="muted mono">${esc(r.surpriseText)}</span>` : ''}`
    : r.surpriseText && r.actual ? `<b class="mono eco-s">${esc(r.surpriseText)}</b>` : r.noSurprise ? `<span class="muted" title="${esc(r.noSurprise)}">–</span>` : '';
  const z0 = r.held ? '' : fin(r.z) ? `<span class="mono eco-z${Math.abs(r.z) >= 2 ? ' eco-zbig' : ''}" title="The core surprise z, against ${r.zN} earlier surprises of this release; + = a stronger economy than expected">${zTxt(r.z)}</span>` : r.noZ ? `<span class="muted" title="${esc(r.noZ)}">n/a</span>` : '';
  const z = z0;
  const st = r.status === 'awaiting' ? ' <span class="chip" title="the time has passed and no feed carries the actual yet">awaiting</span>' : r.certainty === 'expected' ? ` <span class="chip" title="${esc(r.note)}">expected, ±${esc(r.marginDays)}d</span>` : r.timeTentative ? ` <span class="chip" title="${esc(r.note)}">time not set</span>` : '';
  return `<tr class="eco-r${r.held ? ' eco-held' : ''}${r.status === 'upcoming' ? ' eco-up' : ''}${drill ? ' eco-click' : ''}" data-key="${esc(r.key)}"${drill ? ' tabindex="0" title="Open the release drill"' : ''}>
<td class="n" title="${esc(r.sourceLabel ?? r.source ?? '')}">${r.certainty === 'expected' ? '~' : ''}${timeLondon(r.ms)}</td><td><b>${esc(r.country)}</b></td><td class="eco-ev">${esc(r.event)}${st}</td><td>${r.impact ? `<span class="chip ${IMP_CHIP[r.impact] ?? ''}">${esc(r.impact)}</span>` : ''}</td>
<td class="n">${esc(r.estimate ?? '')}</td><td class="n"><b>${esc(r.actual ?? '')}</b></td><td class="n muted">${esc(r.prev ?? '')}</td><td class="n muted">${rev}</td><td class="n">${sur}</td><td class="n">${z}</td>${moves ? movesTd(r, moves) : ''}</tr>`;
}

const movesTd = (r, moves) => { const m = r.status === 'upcoming' && r.impact === 'high' ? moves.get(r.key) : null; return `<td class="eco-mv muted" style="font-size:11px;white-space:nowrap"${m?.title ? ` title="${esc(m.title)}"` : ''}>${m ? esc(m.text) : ''}</td>`; };

/** now: when given, the grid opens at today (London): the earlier days fold into one button (`past` = true shows them) and today always has its heading,
 *  even with nothing on it. When every matching row is in the past (the Released filter on a quiet day) nothing is folded. */
export function gridHtml(rows, { drill = false, moves = null, now = null, past = false } = {}) {
  if (!rows.length) return '<p class="muted">No release matches these filters.</p>';
  const cols = moves ? 11 : 10, today = now == null ? null : dayKey(now), head = (ms, extra = '') => `<tr class="eco-day${extra ? ' eco-today' : ''}"><th colspan="${cols}" scope="rowgroup">${esc(dayLondon(ms))}${extra}</th></tr>`;
  const old = today ? rows.filter(r => dayKey(r.ms) < today) : [], fold = old.length > 0 && old.length < rows.length;
  let day = null, seen = !fold; const out = [];
  if (fold) out.push(`<tr class="eco-past"><td colspan="${cols}"><div class="filters"><button type="button" data-eco-past aria-expanded="${past}">${past ? 'Hide' : 'Show'} earlier days (${old.length} since ${esc(dayLondon(old[0].ms))})</button></div></td></tr>`);
  const todayHead = () => { seen = true; out.push(head(now, ' · today')); };
  for (const r of rows) {
    const k = dayKey(r.ms);
    if (fold && k < today && !past) continue;
    if (!seen && k >= today) { todayHead(); if (k > today) out.push(`<tr><td colspan="${cols}" class="muted">Nothing today matches these filters.</td></tr>`); day = today; }
    if (k !== day) { day = k; out.push(head(r.ms, k === today ? ' · today' : '')); }
    out.push(rowHtml(r, { drill, moves }));
  }
  return `<div class="scroll fxp-box eco-box"><table class="eco-t"><thead><tr><th class="n">London</th><th>Ctry</th><th>Event</th><th>Impact</th><th class="n">Cons.</th><th class="n">Actual</th><th class="n">Prev.</th><th class="n">Revised</th><th class="n" title="actual minus consensus, in the release's own units">Surprise</th><th class="n" title="the core surprise z: the surprise against the spread of this release's earlier surprises; + = a stronger economy than expected">z</th>${moves ? '<th title="upcoming high-impact rows: the options-implied 1-day move against the median and 80th percentile of the session move after past releases (n), /api/event-moves">Implied vs past move</th>' : ''}</tr></thead><tbody>${out.join('')}</tbody></table></div>`;
}

export function filtersHtml(data, f) {
  const cs = data?.countries ?? [];
  const btn = (attr, v, label, on) => `<button type="button" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="filters" role="group" aria-label="Released or upcoming">${[['all', 'All'], ['released', 'Released'], ['upcoming', 'Upcoming']].map(([v, l]) => btn('data-eco-st', v, l, f.status === v)).join('')}</div>
<div class="filters" role="group" aria-label="Impact">${IMPACTS.map(i => btn('data-eco-imp', i, i, f.impacts.has(i))).join('')}</div>
<div class="filters" role="group" aria-label="Country">${btn('data-eco-ctry', '*', 'Any country', !f.countries.size)}${cs.map(c => btn('data-eco-ctry', c, c, f.countries.has(c))).join('')}</div>`;
}

/** The one calendar (the core envelope) as this card reads it: { ok, rows, countries, counts, note }. A failed answer keeps its error. */
export function fromCore(env) {
  const rows = env?.data?.rows; if (!Array.isArray(rows)) return { ok: false, error: env?.error ?? 'no calendar' };
  const R = rows.filter(r => r.kind !== 'holiday').map(r => ({ ...r, impact: r.impact ?? 'low' })), c = env.data.coverage ?? {}, far = Object.entries(c.countries ?? {}).filter(([, x]) => x.confirmedTo).map(([k, x]) => `${k} to ${x.confirmedTo.slice(8)}/${x.confirmedTo.slice(5, 7)}`).join(', ');
  return { ok: R.length > 0, rows: R, countries: [...new Set(R.map(r => r.country))].sort(), at: env.builtAt, asOfText: env.builtAt ? timeLondon(Date.parse(env.builtAt)) : null,
    counts: { released: R.filter(r => r.status === 'released').length, upcoming: R.filter(r => r.status === 'upcoming').length, held: R.filter(r => r.held).length, expected: R.filter(r => r.certainty === 'expected').length },
    note: `One calendar for the whole site: ${c.from ?? ''} to ${c.to ?? ''}. Published top releases reach ${far || 'this week only'}; a row marked expected has its date worked out from its own past dates. Surprise = actual minus consensus; z is the core surprise z (+ = a stronger economy than expected). A row held back is shown but not scored. Description, not a forecast.` };
}

export function cardHtml(data, f, { drill = false, moves = null, now = null, past = false } = {}) {
  if (!data?.ok) return `<div class="card" data-surface="panel.cal.ecogrid"><div class="ch"><span class="lbl">Economic calendar</span></div>${globalThis.loadFail?.html('The calendar', data, { inline: true }) ?? '<p class="muted">The calendar could not load.</p>'}</div>`;
  const rows = filterEco(data.rows, f), c = data.counts ?? {};
  const src = Object.entries(data.sources ?? {}).map(([k, v]) => `<span class="chip" title="${esc(v?.label ?? k)}">${esc(k)} ${esc(v?.at ? new Date(v.at).toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' }) : v?.asOf ?? '–')}</span>`).join(' ');
  return `<div class="card eco-card" data-surface="panel.cal.ecogrid"><div class="ch"><span class="lbl">Economic calendar</span><span class="r muted">${c.released ?? 0} released · ${c.upcoming ?? 0} upcoming${c.expected ? ` · ${c.expected} expected dates` : ''}${c.held ? ` · ${c.held} held back` : ''} · times London${data.asOfText ? ` · read ${esc(data.asOfText)}` : ''} <button type="button" class="btn" style="padding:3px 8px;margin-left:6px" onclick="globalThis.setCalView?.('list')" title="The same events as a list by day, each date marked confirmed or expected, with debt auctions and fiscal dates">day-by-day list ›</button></span></div>
${filtersHtml(data, f)}${gridHtml(rows, { drill, moves, now: f.status === 'released' ? null : now, past })}
<p class="muted fxp-foot">${esc(data.note ?? '')} <span class="eco-src">${src}</span></p></div>`;
}

const LS = 'deskEcoFilters';
export const defaultFilters = () => ({ status: 'all', impacts: new Set(['high', 'medium']), countries: new Set() });
const loadF = () => { const f = defaultFilters(); try { const j = JSON.parse(localStorage.getItem(LS) ?? 'null'); if (j) { f.status = j.status ?? f.status; f.impacts = new Set(j.impacts ?? [...f.impacts]); f.countries = new Set(j.countries ?? []); } } catch { /* fine */ } return f; };
const saveF = f => { try { localStorage.setItem(LS, JSON.stringify({ status: f.status, impacts: [...f.impacts], countries: [...f.countries] })); } catch { /* fine */ } };

/** Draw into `host`; filters are kept per browser. `drillOn()` says whether the release drill (a preview surface) may open. */
export function mountEcoGrid(host, { drillOn = () => false } = {}) {
  let data = null, moves = null, past = false; const f = loadF();   // past is not kept: the calendar opens at today every time
  const draw = () => { host.innerHTML = cardHtml(data, f, { drill: drillOn(), moves, now: Date.now(), past }); };
  const toggle = (set, v) => { if (set.has(v)) set.delete(v); else set.add(v); };
  async function openDrill(tr) {
    const next = tr.nextElementSibling;
    if (next?.classList.contains('eco-drill')) { next.remove(); return; }
    const r = data?.rows?.find(x => x.key === tr.dataset.key); if (!r) return;
    const m = await import('./calendarDrillsView.js');
    const d = document.createElement('tr'); d.className = 'eco-drill'; d.setAttribute('data-noexport', '');
    const ev = { country: r.country, event: r.event, ms: r.ms, impact: r.impact, estimate: r.estimate, prev: r.prev, actual: r.actual };
    d.innerHTML = `<td colspan="${moves ? 11 : 10}"><div class="cd-det">${m.drillHtml(ev, null)}<div class="cd-sec cd-hist"><div class="cd-l muted">Loading the past prints…</div></div></div></td>`;
    tr.after(d);
    try { const res = await fetch(`/api/release-history?country=${encodeURIComponent(r.country)}&event=${encodeURIComponent(r.event)}&n=12`, { credentials: 'same-origin' }); const h = res.ok ? await res.json() : null; const el = d.querySelector('.cd-hist'); if (el) el.innerHTML = m.historyHtml(h); } catch { /* the drill already says what it has */ }
  }
  host.addEventListener('click', e => {
    const st = e.target.closest?.('[data-eco-st]'), im = e.target.closest?.('[data-eco-imp]'), ct = e.target.closest?.('[data-eco-ctry]');
    if (e.target.closest?.('[data-eco-past]')) { past = !past; draw(); host.querySelector('[data-eco-past]')?.focus({ preventScroll: true }); return; }
    if (st) f.status = st.dataset.ecoSt;
    else if (im) toggle(f.impacts, im.dataset.ecoImp);
    else if (ct) { if (ct.dataset.ecoCtry === '*') f.countries.clear(); else toggle(f.countries, ct.dataset.ecoCtry); }
    else { const tr = e.target.closest?.('tr.eco-click'); if (tr && drillOn()) openDrill(tr); return; }
    saveF(f); draw();
  });
  host.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const tr = e.target.closest?.('tr.eco-click'); if (tr && drillOn()) openDrill(tr); });
  return { set(d) { data = d; draw(); }, setMoves(m) { moves = m && m.size ? m : null; if (data) draw(); } };
}
