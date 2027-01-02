// js/terminal/calendarDrillsView.js: the CALENDAR DRILLS on the Calendar tab (the rules are calendarDrillsCore.js). Two cards above the calendar (earnings ahead, recent release scorecards) and, on every
// release row, a small "drill" button that opens: what this release has done to each market in the past (size; direction as the coin flip it is) and, for the matching US rows, the nowcast
// gap with its evidence grade. Everything comes from routes and data the terminal already holds; no consensus feed is added. The owner's private call on a release is never shown to a desk login.
//
// The calendar rows are drawn by calendar() in desk-terminal.html and redrawn whole on a refresh, so a MutationObserver puts the buttons back; the two cards live in #cal-drills, a sibling
// of the Calendar section that this file shows and hides with the tab.
//
// A PREVIEW feature (registry id panel.cal.drills): js/terminal/terminalFeel.js only loads this file when the session may see that surface.
import { earningsByDay, recentScorecards, scorecardLines, nowcastGap, similarReleases, rowSignature } from './calendarDrillsCore.js';
import { chipFor } from './corrEvidence.js';

export const REFRESH_MS = 10 * 60_000;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const getJson = async (win, url) => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : null; } catch { return null; } };
const defaultEvents = () => { try { return typeof D !== 'undefined' && D && Array.isArray(D.ev) ? D.ev : []; } catch { return []; } };
const squash = t => String(t ?? '').replace(/\s+/g, ' ').trim();
// a cell's own text: its first child node (a text node, or <b>US</b>), not what the drill button adds after it
const ownText = cell => { const first = cell?.childNodes?.[0]; if (first) return squash(first.textContent); return squash(cell?.text) || squash(cell?.kids?.[0]?.textContent); };
const cellsOf = tr => [...(tr?.children ?? tr?.kids ?? [])].filter(c => c.tag ? /^t[dh]$/.test(c.tag) : /^T[DH]$/.test(c.tagName ?? ''));

/** One earnings line (panel review, 1 Jan 2027: "reported" and "ahead" were two empty panels). later = the two weeks after the next eight days; reported = results of the last 40 hours. */
export function earningsCardHtml(rows, now, { read = true, later = [], reported = null } = {}) {
  const days = earningsByDay(rows, { now }), next = days.length ? [] : earningsByDay(later, { now, days: 21, perDay: 4 }).slice(0, 3), rep = reported == null ? '' : reported.length ? '' : ' · no big company has reported in the last 40 hours';
  if (!days.length) return `<div class="ch"><span class="lbl">Earnings</span><span class="r muted">${read ? `no big company reports in the next seven days${rep}` : 'the earnings schedule could not be read, so this is not "none"'}</span></div>${next.length ? `<div class="cd-l">First after that: ${next.map(d => `<b>${esc(d.label)}</b> ${d.items.map(i => esc(i.name || i.symbol)).join(', ')}${d.total > d.items.length ? ` and ${d.total - d.items.length} more` : ''}`).join(' \u00b7 ')}</div>` : ''}`;
  return `<div class="ch"><span class="lbl">Earnings ahead</span><span class="r muted">the big companies this week; a schedule, not a forecast</span></div>${days.map(d => `<div class="cd-day"><b class="mono">${esc(d.label)}</b><span class="cd-chips">${d.items.map(i => `<span class="chip${i.tracked ? ' gold' : ''}" title="${esc(`${i.name}${i.capB ? ` · about $${i.capB}bn` : ''}${i.when ? ` · ${i.when}` : ''}`)}">${esc(i.symbol)}<small class="muted"> ${i.when === 'before the open' ? 'am' : i.when === 'after the close' ? 'pm' : ''}</small></span>`).join('')}${d.total > d.items.length ? `<span class="muted"> +${d.total - d.items.length} more</span>` : ''}</span></div>`).join('')}`;
}
const whenOf = ms => (Number.isFinite(+ms) ? new Date(+ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export function scorecardsCardHtml(cards, { owner = false } = {}) {
  const rs = recentScorecards(cards, 6);
  if (!rs.length) return '<div class="ch"><span class="lbl">Recent releases</span></div><p class="muted">No release scorecard yet: one is written 30 to 60 minutes after each high-impact print.</p>';
  return `<div class="ch"><span class="lbl">Recent releases</span><span class="r muted">how big each market moved in the 30 minutes after, against a normal half-hour: size, not direction</span></div>${rs.map(c => {
    const l = scorecardLines(c, { owner, rowOf: globalThis.deskCalRow, policyOf: globalThis.deskPolicyRate, measuredOf: globalThis.deskReactionAt });
    return `<div class="cd-sc"><div class="cd-h"><span class="mono muted">${esc(whenOf(c.ms))}</span> ${esc(l.head)}</div>${l.lines.map(x => `<div class="cd-l">${esc(x)}</div>`).join('') || '<div class="cd-l muted">no market reaction measured</div>'}${l.call ? `<div class="cd-l muted">${esc(l.call)}</div>` : ''}</div>`;
  }).join('')}`;
}
const sgn = v => (v == null || !Number.isFinite(+v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v)}`);
/** A surprise in the units its own actual is printed in: −98000 beside "132K" reads −98K. */
export function inUnits(v, like) {
  if (v == null || !Number.isFinite(+v)) return '–';
  const u = String(like ?? '').trim().match(/([KMBT%])$/i)?.[1]?.toUpperCase(), d = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[u];
  return d ? `${sgn(+(v / d).toFixed(2))}${u}` : sgn(v);
}
const dayWord = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
/** A strip of the surprises' z, oldest to newest: up for above forecast, down for below, height = how big against that release's own typical surprise (capped at 3). Neutral colour: which way it went is not a signal. */
export function zStripSvg(rows) {
  const zs = [...rows].reverse().map(r => r.z).filter(z => z != null && Number.isFinite(z));
  if (zs.length < 2) return '';
  const W = Math.max(120, zs.length * 22), H = 46, mid = H / 2, bw = 14;
  const dated = [...rows].reverse().filter(r => r.z != null && Number.isFinite(r.z));
  const bars = zs.map((z, i) => { const h = Math.min(3, Math.abs(z)) / 3 * (mid - 3), x = 6 + i * 22; return `<rect x="${x}" y="${(z >= 0 ? mid - h : mid).toFixed(1)}" width="${bw}" height="${Math.max(1.5, h).toFixed(1)}" rx="2" fill="var(--pur2)" opacity="${(0.45 + Math.min(1, Math.abs(z) / 3) * 0.55).toFixed(2)}"><title>${esc(dated[i]?.date ? dayWord(dated[i].date) : '')} ${esc(sgn(z))}σ</title></rect>`; }).join('');
  return `<svg class="cd-z" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Surprise size of the last ${zs.length} prints, oldest to newest"><line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line2)" stroke-dasharray="3 3"/>${bars}</svg><div class="cd-l muted" style="font-size:11px">Each bar is one print, ${esc(dated[0]?.date ? dayWord(dated[0].date) : 'oldest')} on the left to ${esc(dated.at(-1)?.date ? dayWord(dated.at(-1).date) : 'newest')} on the right: up = above forecast, down = below, full height = 3σ or more.</div>`;
}
/** The "past prints" drawer for one release (js/releaseHistory.js -> /api/release-history). Always says what it is missing; never a lean. */
export function historyHtml(h) {
  const head = '<div class="cd-h">Past prints of this release <span class="chip" title="A bigger surprise widens the next 30 minutes (validated, FX and gold); not the whole session (null). Which way the next one lands is not predictable from the series.">size, not direction</span></div>';
  if (!h || h.ok === false || !h.found || !Array.isArray(h.rows) || !h.rows.length) return `${head}<div class="cd-l muted">${esc(h?.note ?? 'No past prints of this release are held yet, so there is nothing to show.')}</div>`;
  const sm = h.summary ?? {};
  const line = `${h.printed} prints held since ${esc(dayWord(h.first))}${h.matched === 'normalised' ? ' (matched by title without its period tag)' : ''}. ${sm.withForecast ? `Against the forecast: ${sm.above} above, ${sm.inline} in line, ${sm.below} below. ` : 'No forecast is stored for these prints. '}${sm.medianAbsZ != null ? `A typical surprise is ${esc(sm.medianAbsZ)}σ of this release's own surprises, the largest ${sm.maxAbsZ > 20 ? `over 20σ (${esc(sm.maxAbsZ)}σ: one print from the 2020 shutdown months or a similar break, far outside the scale)` : `${esc(sm.maxAbsZ)}σ`}.` : esc(sm.zNote ?? '')}`;
  const gapMark = r => (r.gapBefore ? ` <span class="muted" title="${esc(`No print held from ${r.gapBefore.since} to here (about ${r.gapBefore.missing} missing): the row below is not the previous release`)}">· gap</span>` : '');
  const rows = h.rows.map(r => `<tr><td class="mono">${esc(dayWord(r.date))}${gapMark(r)}</td><td class="n mono">${esc(r.forecast ?? '–')}</td><td class="n mono">${esc(r.actual)}</td><td class="n mono muted">${esc(r.previous ?? '–')}</td><td class="n mono">${r.beat ? `${r.beat === 'above' ? '▲' : r.beat === 'below' ? '▼' : '='} ${esc(inUnits(r.surprise, r.actual))}` : '–'}</td><td class="n mono">${r.z != null ? `${esc(sgn(r.z))}σ` : '–'}</td><td class="n mono muted">${r.revised != null ? esc(r.revised) : r.revision ? esc(`${r.revision.was ?? '?'} → ${r.revision.now ?? '?'}`) : '–'}</td></tr>`).join('');
  const zNote = h.rows.some(r => r.z != null) ? '<div class="cd-l muted">"vs its own history" is the surprise against the usual surprise of this release (its median), in units of its typical spread, so an in-line print can read a little above or below zero when the release usually beats or misses.</div>' : '';
  const miss = Array.isArray(h.missing) && h.missing.length ? `<div class="cd-l muted">Not available: ${h.missing.map(esc).join('; ')}.</div>` : '';
  const ev = h.evidence ? `<div class="cd-l" style="margin-top:6px">${chipFor(h.evidence.id, '')} <span class="muted">${esc(h.evidence.say)}</span></div>` : '';
  return `${head}<div class="cd-l">${line}</div>${zStripSvg(h.rows)}<table class="cd-t"><thead><tr><th>Date</th><th>Forecast</th><th>Actual</th><th>Previous</th><th>Surprise</th><th>vs its own history</th><th>Revised</th></tr></thead><tbody>${rows}</tbody></table>${zNote}${miss}${ev}`;
}
export function drillHtml(event, nowcast) {
  const g = nowcastGap(event, nowcast), s = similarReleases(event);
  const gap = g ? `<div class="cd-sec"><div class="cd-h">Nowcast gap <span class="chip" title="${esc(g.evidence.say)}">${g.evidence.grade === 'null' ? 'context only: tested, no edge' : 'context'}</span></div><div class="cd-l">${esc(g.words)}</div></div>` : '';
  const sim = s ? `<div class="cd-sec"><div class="cd-h">What this release has done before <span class="chip" title="Past sizes, measured not tested: the Event Response Book (event-impact-map) is a description of past moves, unverified by the 2026-10-31 code audit (should read CONTEXT). It never says direction">size, not direction</span></div><div class="cd-l">${esc(s.words)}</div>
<table class="cd-t"><thead><tr><th>Market</th><th>30-min move vs normal</th><th>Prints</th><th>Next day up</th></tr></thead><tbody>${s.rows.map(r => `<tr><td class="mono">${esc(r.inst)}</td><td class="n mono">${esc(r.spike)}×</td><td class="n mono">${esc(r.n)}</td><td class="n mono muted">${esc(r.upPct)}%</td></tr>`).join('')}</tbody></table></div>` : '';
  return gap + sim || '<div class="cd-l muted">Nothing held about this release beyond the calendar line: the Event Response Book has no entry for it (a release that never moved markets much has none).</div>';
}

export function mountCalendarDrills({ doc = document, win = window, getEvents = defaultEvents, now = () => Date.now(), owner = !win.deskIsViewer?.() } = {}) {
  const root = doc.getElementById('cal'), host = doc.getElementById('cal-drills');
  if (!root || !host || host.dataset.cdMounted) return null;
  host.dataset.cdMounted = '1';
  let data = { earn: null, cards: null, nowcast: null }, open = false, timer = null, scheduled = false;
  // the scorecards score the same releases as "Live surprises" above, against a normal half-hour: one line here, open on a click, and it stays open across a refresh (2026-12-29)
  const drawTop = () => {
    const was = !!host.querySelector?.('details.cd-fold')?.open, last = recentScorecards(data.cards?.scorecards, 6)[0], head = last ? scorecardLines(last, { owner, rowOf: globalThis.deskCalRow, policyOf: globalThis.deskPolicyRate, measuredOf: globalThis.deskReactionAt }).head : null;
    host.innerHTML = `<details class="pfold cd-fold" data-k="recent"${was ? ' open' : ''}><summary><h2>Recent releases, sized</h2><span class="lbl">same releases, another view: each market against a normal half-hour${head ? ` · newest ${esc(whenOf(last.ms))}: ${esc(head)}` : ''}</span></summary><div class="card cd-card" data-surface="panel.cal.drills">${scorecardsCardHtml(data.cards?.scorecards, { owner })}</div></details><div class="card cd-card" data-surface="panel.cal.drills">${earningsCardHtml(data.earn?.rows, now(), { read: !!data.earn, later: data.earn?.later ?? [], reported: data.rep?.items ?? null })}</div>`;
  };
  // put a drill button in the event cell of each row and tie the row to its event by time, country and name
  function decorate() {
    scheduled = false;
    const events = getEvents().filter(e => !/holiday/i.test(e.impact ?? '')), used = new Map(), bySig = new Map();
    for (const e of events) { const s = rowSignature(e), k = `${s.time}|${s.country}|${s.event}`; if (!bySig.has(k)) bySig.set(k, []); bySig.get(k).push(e); }   // each event's text worked out once, not once a row
    for (const tr of root.querySelectorAll('tbody tr')) {
      if (tr.querySelector('.cd-btn')) continue;
      const cells = cellsOf(tr); if (cells.length < 3) continue;
      const sig = { time: ownText(cells[0]), country: ownText(cells[1]), event: ownText(cells[2]) };
      const k = `${sig.time}|${sig.country}|${sig.event}`, matches = bySig.get(k) ?? [], nth = used.get(k) ?? 0; used.set(k, nth + 1);
      const ev = matches[Math.min(nth, matches.length - 1)]; if (!ev) continue;
      const idx = events.indexOf(ev);
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'cd-btn'; b.setAttribute('data-cd', String(idx)); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', `What is known about ${sig.event}`); b.title = 'What this release has done before, and the nowcast gap where there is one'; b.textContent = '▸';
      // beside the event's name, above the home-currency line when the row has one (homeMoveView.js, 2026-12-30)
      const hm = cells[2].querySelector?.('.hm, .hm-one'); if (hm) cells[2].insertBefore(b, hm); else cells[2].appendChild(b);
    }
  }
  const schedule = () => { if (open && !scheduled) { scheduled = true; (win.requestAnimationFrame ?? (f => win.setTimeout(f, 50)))(decorate); } };
  const obs = win.MutationObserver ? new win.MutationObserver(schedule) : null; obs?.observe?.(root, { childList: true, subtree: true });
  root.addEventListener('click', e => {
    const b = e.target.closest?.('.cd-btn'); if (!b) return;
    const cell = b.closest('td'), det = cell.querySelector('.cd-det');
    if (det) { det.remove(); b.setAttribute('aria-expanded', 'false'); b.textContent = '▸'; return; }
    const ev = getEvents().filter(x => !/holiday/i.test(x.impact ?? ''))[+b.dataset.cd]; if (!ev) return;
    const d = doc.createElement('div'); d.className = 'cd-det'; d.setAttribute('data-noexport', ''); d.innerHTML = drillHtml(ev, data.nowcast);
    cell.appendChild(d); b.setAttribute('aria-expanded', 'true'); b.textContent = '▾';
    // the past prints of this release: fetched on click (one small route), never with the page
    const hist = doc.createElement('div'); hist.className = 'cd-sec cd-hist'; hist.innerHTML = '<div class="cd-h">Past prints of this release</div><div class="cd-l muted">Loading the past prints…</div>'; d.appendChild(hist);
    if (ev.country && ev.event) getJson(win, `/api/release-history?country=${encodeURIComponent(ev.country)}&event=${encodeURIComponent(squash(ev.event))}&n=12`).then(h => { if (hist.isConnected !== false) hist.innerHTML = historyHtml(h); });
    else hist.innerHTML = historyHtml(null);
  });
  async function load() {
    const [earn, rep, cards, nowcast] = await Promise.all([getJson(win, '/api/earnings-ahead'), getJson(win, '/api/earnings-reported'), getJson(win, '/api/release-calls?days=30'), getJson(win, '/api/nowcast')]);
    data = { earn: earn?.ok ? earn : data.earn, rep: rep?.ok ? rep : data.rep, cards: cards?.ok ? cards : data.cards, nowcast: nowcast?.ok ? nowcast : data.nowcast };
    if (open) drawTop();
  }
  function enter() { if (open) return; open = true; host.hidden = false; drawTop(); load(); decorate(); timer = win.setInterval(() => { if (!doc.hidden) load(); }, REFRESH_MS); }
  function leave() { open = false; host.hidden = true; if (timer) win.clearInterval(timer); timer = null; }
  const tabBtns = [...doc.querySelectorAll('#tabs [data-t]')], onTab = e => { const b = e.currentTarget ?? e.target; if (b.dataset.t === 'cal') win.setTimeout(enter, 0); else leave(); };
  for (const b of tabBtns) b.addEventListener('click', onTab);
  host.hidden = true;
  if (doc.querySelector('#tabs [data-t="cal"]')?.getAttribute('aria-selected') === 'true') enter();
  return { enter, leave, decorate, destroy() { leave(); obs?.disconnect?.(); for (const b of tabBtns) b.removeEventListener('click', onTab); host.innerHTML = ''; delete host.dataset.cdMounted; } };
}
