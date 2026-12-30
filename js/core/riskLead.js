// js/core/riskLead.js: CORE BRAIN, shared. THE ONE RISK LEAD for a screen (owner, 2026-12-22: "I don't want the same site showing contradictory
// info"). At one moment the desk terminal's Overview showed four risk words: the desk run's LLM "Regime: RISK-ON", "Risk state: CALM" (the daily
// stress flags on yesterday's closes), "World stress: WATCH" and a header tape "mixed"; the core's own risk number R (js/core/riskState.js, the
// declared core answer) was not on the page. This file is the reading rule every screen uses, and it adds NO maths:
//   the LEAD        the core risk state: its word (risk-on | neutral | risk-off), R, the issue it came from and the closes behind it
//   its COMPONENTS  shown beneath it, each named for what it is and dated: the daily stress flags (the core's alarm tier), the world stress tiles,
//                   the equity leg of the live price tape today. Each keeps its OWN existing word and thresholds; none is re-scored or blended.
//   the DESK WORD   the desk run's regime word is commentary: it is carried separately and labelled as the desk's word.
// When the core is neutral while a component is not, or the core and the equity leg point opposite ways, the lead says so in one line
// ("core risk neutral; equities -1.2u today"). No new composite, no new thresholds: the equity leg's up/down word is the tape's own +-0.25u band
// (js/marketLive.js TAPE_BAND), the flags' level and the tiles' overall are their own.
// Pure: no fetch, no clock. Read by the server (compactRisk on /api/market-live) and by the page (js/terminal/flowCore.js, liveLayer.js).
// Tested in js/core/riskLead.test.mjs.

const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}` : '\u2013');
// a close stamped exactly at midnight is the END of the day before (a daily bar's close): it is that day's close, so a minute is taken off before the date is read
const day = iso => { const s = String(iso ?? ''), t = Date.parse(s); return Number.isFinite(t) ? new Date(s.includes('T') ? t - 60_000 : t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: s.includes('T') ? 'Europe/London' : 'UTC' }) : null; };
const dmy = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : null; };
const hhmm = iso => { const t = Date.parse(String(iso ?? '')); return Number.isFinite(t) ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : null; };

// THE WORD IS THE ENGINE'S: this file never writes a risk state word of its own (js/core/stateWords.test.mjs: a state word is assigned in one place). The
// label is the core's `direction` with a capital; which side it is on is read off the word the core handed over, so a renamed word still prints as given.
const isOn = k => /-on$/.test(String(k ?? '')), isOff = k => /-off$/.test(String(k ?? ''));
export const wordOf = k => (k ? String(k)[0].toUpperCase() + String(k).slice(1) : null);
export const clsOf = k => (isOn(k) ? 'up' : isOff(k) ? 'dn' : 'fl');

/** The core risk-state envelope cut to what a screen needs (travels on /api/market-live .risk). null when there is no envelope. */
export function compactRisk(env) {
  const d = env?.data; if (!env || !d) return null;
  const comps = Object.entries(d.components ?? {}).map(([key, c]) => ({ key, label: c.label ?? key, d: fin(c.d) ? c.d : null, contrib: fin(c.contrib) ? c.contrib : null, asOf: c.asOf ?? null, reading: c.reading ?? null, missing: c.missing ?? null }));
  const closes = comps.map(c => c.asOf).filter(Boolean).sort().at(-1) ?? null;
  return { ok: !!env.ok && d.direction != null, dataset: env.dataset ?? 'risk-state', version: env.version ?? null, direction: d.direction ?? null, score: fin(d.score) ? d.score : null, scale: d.scale ?? null,
    strength: d.strength ?? null, neutralWhy: d.neutralWhy ?? null, withheld: d.withheld ?? null, coverage: fin(d.coverage) ? d.coverage : null,
    issue: d.issue ? { date: d.issue.date ?? null, issuedAt: d.issue.issuedAt ?? null, live: !!d.issue.live } : null, closesAsOf: closes, asOf: env.asOf ?? null, builtAt: env.builtAt ?? null,
    stale: !!env.stale, staleWhy: env.staleWhy ?? null, components: comps,
    alarm: d.alarm ? { level: d.alarm.level ?? null, active: d.alarm.active ?? null, available: d.alarm.available ?? null, asOf: (d.alarm.flags ?? []).map(f => f.asOf).filter(Boolean).sort().at(-1) ?? null,
      on: (d.alarm.flags ?? []).filter(f => f.on === true).map(f => f.label) } : null };
}

/** "05:30 issue of 22 Dec, on closes to 21 Dec" (or the live-read wording): what R was built from and when. */
export function inputsText(r) {
  if (!r) return '';
  const cl = day(r.closesAsOf);
  const issue = r.issue?.live ? 'live read (no stored issue today)' : r.issue?.issuedAt ? `${hhmm(r.issue.issuedAt)} issue of ${dmy(String(r.issue.date ?? '') || new Date(Date.parse(r.issue.issuedAt)).toISOString())}` : r.issue?.date ? `issue of ${dmy(r.issue.date)}` : '';
  return [issue, cl ? `daily closes to ${cl}, not live prices` : ''].filter(Boolean).join(', on ');
}

// the alarm tier's own level, in lower case as the flags print it (CALM / CAUTION / RISK_OFF: the level's name, not a state decided here)
const alarmWord = l => String(l ?? '').replace(/_/g, '-').toLowerCase();
const eqText = e => (e && fin(e.u) ? `equities ${sg(e.u)}u today` : '');

/**
 * The lead and its components. in: { risk: compactRisk() or the envelope, flags: /api/risk-flags (optional: the core's alarm tier is used when absent),
 * ws: /api/world-stress, tape: /api/market-live .tape, deskWord: { word, conviction } the desk run's regime word (commentary) }.
 * -> { ok, word, key, cls, score, scoreText, inputs, why, stale, components: [{ id, name, word, level ok|watch|stress|null, detail, date }], note, desk }
 */
export function riskLead({ risk = null, flags = null, ws = null, tape = null, deskWord = null } = {}) {
  const r = risk?.data ? compactRisk(risk) : risk;
  const key = r?.direction ?? null, comps = [];
  const al = flags?.ok !== false && flags?.level ? { level: flags.level, active: flags.active, available: flags.available, total: flags.total ?? (flags.flags ?? []).length, asOf: (flags.flags ?? []).map(f => f.asOf).filter(Boolean).sort().at(-1) ?? null, on: (flags.flags ?? []).filter(f => f.on === true).map(f => f.label) } : r?.alarm ?? null;
  if (al?.level) comps.push({ id: 'flags', name: `daily stress flags${al.asOf ? ` (closes of ${day(al.asOf) ?? dmy(al.asOf)})` : ''}`, word: alarmWord(al.level), level: al.level === 'RISK_OFF' ? 'stress' : al.level === 'CAUTION' ? 'watch' : 'ok',
    detail: `${al.active ?? 0} of ${al.available ?? 0} on${al.total > al.available ? ` (${al.total - al.available} of ${al.total} could not be read)` : ''}${al.on?.length ? `: ${al.on.join(', ')}` : ''}; one-sided alarms, so calm means no alarm, not risk-on`, date: al.asOf ?? null });
  if (ws?.ok !== false && Array.isArray(ws?.tiles) && ws.tiles.length) {
    const n = ws.tiles.length, red = ws.tiles.filter(t => t.level === 'stress'), amb = ws.tiles.filter(t => t.level === 'watch');
    comps.push({ id: 'world', name: `world stress tiles (${n} areas)`, word: String(ws.overall ?? ''), level: ws.overall === 'stress' ? 'stress' : ws.overall === 'watch' ? 'watch' : 'ok',
      detail: `${red.length} red, ${amb.length} amber, ${n - red.length - amb.length} green${[...red, ...amb].length ? `; not green: ${[...red, ...amb].slice(0, 4).map(t => t.label).join(', ')}` : ''}`, date: ws.asOf ?? ws.builtAt ?? ws.fetchedAt ?? null });
  }
  const eq = tape?.equity ?? (fin(tape?.legs?.equities) ? { u: tape.legs.equities, word: tape.legs.equities > 0.25 ? 'up' : tape.legs.equities < -0.25 ? 'down' : 'flat' } : null);
  if (eq) comps.push({ id: 'equity', name: 'equity leg today', word: eq.word ?? '', level: null, detail: `${sg(eq.u)}u since 00:00 London, the mean of the equity indices the live layer prices (u = a typical day's move from the open); live`, date: null, u: eq.u });
  // the one line when a component is not saying what the lead says: existing words only, nothing re-scored
  const off = [];
  if (key) {
    if (eq && ((key === 'neutral' && eq.word !== 'flat') || (isOn(key) && eq.word === 'down') || (isOff(key) && eq.word === 'up'))) off.push(eqText(eq));
    const fl = comps.find(c => c.id === 'flags'), wd = comps.find(c => c.id === 'world');
    if (fl && fl.level !== 'ok' && !isOff(key)) off.push(`stress flags at ${fl.word}`);
    if (wd && wd.level !== 'ok' && !isOff(key)) off.push(`world stress at ${wd.word}`);
  }
  const note = key && off.length ? `core risk ${key}; ${off.join('; ')}` : '';
  return { ok: !!key, key, word: wordOf(key), cls: key ? clsOf(key) : '', score: r?.score ?? null, scoreText: fin(r?.score) ? `R ${sg(r.score)}` : '', scale: 'R runs -2 to +2; neutral inside +-0.3',
    inputs: inputsText(r), why: r?.withheld ?? r?.neutralWhy ?? null, stale: !!r?.stale, staleWhy: r?.staleWhy ?? null, components: comps, note,
    desk: deskWord?.word ? { word: deskWord.word, conviction: deskWord.conviction ?? null } : null,
    missing: key ? null : r?.withheld ? `withheld: ${r.withheld}` : 'the core risk state is not available' };
}

/** The header chip from the same lead: { text, cls, title }. The word is the core's; the equity leg of the live price tape sits beside it. */
export function leadChip(lead, tape = null) {
  if (!lead?.ok) return { text: 'risk \u2013', cls: '', title: `The core risk state is not available${lead?.missing ? ` (${lead.missing})` : ''}. No other risk word is shown in its place.` };
  const eq = lead.components.find(c => c.id === 'equity');
  // 2026-12-29: the chip printed "equities -0.16u" while its hover said the tape "reads mixed at +0.21u": two measures, one on the face and one hidden, with
  // opposite signs. The face says the leg is today's; the hover says which is which and why they can differ.
  const comp = tape?.label ? ` ${eq ? `The figure on the chip is the equity leg alone, today so far (${sg(eq.u)}u). ` : ''}The live price tape's composite is a different measure: equities with JPY/CHF and AUD/NZD added, in u; it reads ${tape.label} at ${sg(tape.score)}u and is not the risk word, so its sign can differ from the equity leg's.` : '';
  return { text: `risk: ${lead.key} ${lead.scoreText}${eq ? ` \u00b7 equities today ${sg(eq.u)}u` : ''}`, cls: lead.cls === 'fl' ? '' : lead.cls,
    title: `The site's one risk state: ${lead.key}, ${lead.scoreText} (${lead.scale}); ${lead.inputs}.${lead.note ? ` ${lead.note[0].toUpperCase()}${lead.note.slice(1)}.` : ''}${comp} A description of risk appetite, not a call. Click for the daily stress flags behind it.` };
}
