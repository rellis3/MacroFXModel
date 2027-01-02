// js/terminal/recordBoardCore.js: THE ONE RECORDS TABLE (site map 2.21, step 8 of the build order; owner 2026-12-30: "Yes to all six, continue with the build order").
// Record answers one question: were the reads right, and which panels have earned trust? This is the pure half: it takes the answers the site ALREADY serves for each
// record it keeps of its own reads and lays them out as one row each: what it measures, since when, how many, the result, and its verdict word.
// NO NEW SCORING. Every number is printed as its own route gives it. A verdict word (VALIDATED, NULL, UNDERPOWERED, CONTEXT) is shown only when the route's own
// evidence line starts with that word (the Evidence Book's wording, carried by the core); it is never inferred from a number and never upgraded. A record with no
// verdict word says so in its own words ("too few to judge", "interim, not judged", "a description, not a signal").
// The view is recordBoardView.js. No DOM, no fetch.

import { sidedCalls, publishedExposure, CALL_LINE } from '../publishedBook.js';
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}` : '\u2013');
const pc = v => (fin(v) ? `${Math.round(v * 100)}%` : '\u2013');
const n1 = (n, w, p = `${w}s`) => `${Number(n).toLocaleString('en-GB')} ${n === 1 ? w : p}`;
/** "2026-12-30" or an ISO time -> "30 Dec" (the year is added when it is not this one). */
export function day(d, now = new Date()) {
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? `${d}T12:00:00Z` : String(d ?? '')); if (!Number.isFinite(t)) return '';
  const x = new Date(t), s = x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return x.getUTCFullYear() === now.getUTCFullYear() ? s : `${s} ${x.getUTCFullYear()}`;
}

/** Under this many cases a result is not printed: a figure from one morning reads as a finding (panel review, 2 Jan 2027: "+0.21 after costs" rested on one). */
export const FEW = 30;
export const WORDS = ['VALIDATED', 'NULL', 'UNDERPOWERED', 'CONTEXT'];
/** The verdict word an evidence line opens with, or null. "validated: passed its pre-set test" -> VALIDATED; "context only: ..." -> CONTEXT. Anything else has no word. */
export function wordOf(text) {
  const t = String(text ?? '').trim().toLowerCase();
  if (/^validated\b/.test(t)) return 'VALIDATED';
  if (/^null\b/.test(t)) return 'NULL';
  if (/^underpowered\b/.test(t)) return 'UNDERPOWERED';
  if (/^context\b/.test(t)) return 'CONTEXT';
  return null;
}
const WORD_SAYS = { VALIDATED: 'passed a rule written before the test', NULL: 'tested, nothing found', UNDERPOWERED: 'too little data to settle it', CONTEXT: 'a description, not something to act on' };

// ── one row per record. Each takes the route's own answer and returns null when there is nothing to print (so a refused or failed read leaves no empty row). ──

/** The calls every page shows (the kept bias system), frozen at 08:00 London and scored after costs. r = /api/core/bias-call/record. */
export function callsRow(r) {
  if (!r?.ok) return null;
  const m = r.mornings ?? {}, d = r.horizons?.day, f = r.horizons?.five, R = r.rules ?? {};
  const scored = Math.max(d?.mornings ?? 0, f?.mornings ?? 0);
  const res = scored && scored < FEW ? `${n1(scored, 'morning')} scored: too few to show a result` : scored ? [d?.mornings ? `same day ${sg(d.mean)} of a usual day's move a call` : '', f?.mornings ? `five sessions ${sg(f.mean)}` : ''].filter(Boolean).join(', ') + ', after costs' : 'nothing scored yet';
  const w = [d?.verdict?.word, f?.verdict?.word], state = w.includes('losing') ? 'losing after costs' : w.includes('bad') ? 'lost money after costs' : w.every(x => x === 'good') ? 'made money after costs' : w.includes('few') ? 'too few to judge' : w.includes('null') ? 'no useful edge' : 'no verdict yet';
  return { id: 'calls', kind: 'direction', name: 'The calls', tag: 'experimental, unproven', what: 'The site\u2019s long, short or no call on each market, written down at 08:00 London and marked after costs.',
    since: r.started ? day(r.started) : 'not started', count: `${n1(m.recorded ?? 0, 'morning')} kept, ${scored} scored${fin(R.few) ? ` (${R.few} needed for a word, ${R.full} for a verdict)` : ''}`,
    few: scored < FEW, result: res, word: null, state, short: `the calls: ${state}${fin(R.few) ? ` (${scored} of ${R.few} scored mornings)` : ''}`, go: 'hash:#overview/callrecord', goLabel: 'Are these calls any good?' };
}
/** The macro bias (js/core/macroBias.js): each morning's leans, frozen at 08:00 and marked by the calls record's own rules. r = /api/core/macro-bias/record. */
export function biasRow(r) {
  if (!r?.ok) return null;
  const m = r.mornings ?? {}, d = r.horizons?.day, f = r.horizons?.five, R = r.rules ?? {}, scored = Math.max(d?.mornings ?? 0, f?.mornings ?? 0), w = [d?.verdict?.word, f?.verdict?.word];
  const state = w.includes('losing') ? 'losing after costs' : w.includes('bad') ? 'lost money after costs' : w.every(x => x === 'good') ? 'made money after costs' : w.includes('few') ? 'too few to judge' : w.includes('null') ? 'no useful edge' : 'no verdict yet';
  return { id: 'macrobias', kind: 'direction', name: 'The macro bias', tag: 'a guide, not a signal', what: 'Which way the macro facts leaned for 13 markets, written down at 08:00 London and marked as if each lean had been followed, after costs.',
    since: r.started ? day(r.started) : 'starts 31 Dec', count: `${n1(m.recorded ?? 0, 'morning')} kept, ${scored} scored${fin(R.few) ? ` (${R.few} needed for a word, ${R.full} for a verdict)` : ''}`,
    few: scored < FEW, result: scored && scored < FEW ? `${n1(scored, 'morning')} scored: too few to show a result` : scored ? [d?.mornings ? `same day ${sg(d.mean)} of a usual day's move a lean` : '', f?.mornings ? `five sessions ${sg(f.mean)}` : ''].filter(Boolean).join(', ') + ', after costs' : 'nothing scored yet',
    word: null, state, short: `the macro bias: ${state}${fin(R.few) ? ` (${scored} of ${R.few} scored mornings)` : ''}`, go: 'hash:#overview/records', goLabel: 'The leans, lower on this page' };
}
/** The same engine's own trades, before costs: history, not part of the count. r = the same answer's `history`. */
export function engineRow(r) {
  const h = r?.history; if (!r?.ok || !h?.closed) return null;
  return { id: 'engine', kind: 'direction', name: 'The call engine\'s own trades', tag: 'experimental, unproven', what: 'One trade a market from the midnight price, held to the engine\'s own stop or time limit. Before costs, so not the record of the calls.',
    since: day(h.from), count: `${h.closed} closed, ${h.open ?? 0} still open (to ${day(h.to)})`, result: `${pc(h.winShare)} won, average ${sg(h.mean)} of a usual day's move, before costs`,
    word: null, state: 'history, not part of the count', short: `the engine's own trades average ${sg(h.mean)} of a usual day before costs`, go: 'hash:#overview/callrecord', goLabel: 'Are these calls any good?' };
}
/** The bigger-day signals. env = /api/core/range-pressure. Each rule keeps its own word; the row's word is the counted rules' when they all share it. */
export function sizeRow(env) {
  const d = env?.data, rows = d?.rows; if (!env?.ok || !Array.isArray(rows) || !rows.length) return null;
  const counted = rows.filter(x => x.counted), words = counted.map(x => wordOf(x.grade)), word = words.length && words.every(w => w && w === words[0]) ? words[0] : null;
  const rest = rows.filter(x => !x.counted), tally = WORDS.map(w => [w, rows.filter(x => wordOf(x.grade) === w).length]).filter(([, n]) => n);
  const other = rows.filter(x => !wordOf(x.grade)).length;
  return { id: 'size', kind: 'size', name: 'Bigger-day signals', tag: 'how big, never which way', what: 'Tested reasons for a day to run wider than its forecast range. Size only.',
    since: d.to ? `closes of ${day(d.to)}` : counted[0]?.closes ?? '', count: `${n1(counted.length, 'counted rule')}${rest.length ? `, ${rest.length} shown as background` : ''}`,
    result: `${d.on ?? counted.filter(x => x.on).length} of ${d.n ?? counted.length} on now`, word, state: word ? '' : 'mixed: see each rule',
    detail: [...tally.map(([w, n]) => `${n} ${w.toLowerCase()}`), other ? `${other} not established` : ''].filter(Boolean).join(', '),
    short: word ? `the bigger-day signals (${counted.length} rules, size only)` : 'the bigger-day signals: mixed', go: 'hash:#overview/sizesignals', goLabel: 'Bigger-day signals, on Today' };
}
/** Did the range lines hold? c = /api/markets-extra `coverage` (the last 60 sessions, ten markets pooled). A count against what each line promises: no verdict word is served. */
export function rangeRow(c) {
  c = c?.lines ?? c; const p = c?.pooled?.last, a = p?.hl75, b = p?.hl50; if (!a?.n || !fin(a.cov)) return null;   // the lines the site draws (core line-record); the older model's only until that has answered
  return { id: 'range', kind: 'size', name: 'The range lines', tag: 'how big, never which way', what: 'How often the day stayed inside the forecast range lines. A line that promises 75% should hold on three days in four.',
    since: `last ${c.sessions} sessions${c.asOf ? `, to ${day(c.asOf)}` : ''}`, count: `${n1(a.n, 'market-day')}, ${c.per?.length || 'ten'} markets`,
    result: `inside the 75% line on ${Math.round(a.cov)}% of days (75% promised)${b?.n && fin(b.cov) ? `, inside the 50% line on ${Math.round(b.cov)}% (50% promised)` : ''}`,
    word: null, state: 'a count, no verdict word', short: `the range lines held on ${Math.round(a.cov)}% of days against the 75% promised`, go: 'macro:panel.macro.rangecoverage', goLabel: 'Did the range lines hold?' };
}
/** One market on the lines the site draws: lines = core line-record data, market = the linked market's id. Until 2 Jan 2027 this row scored an older median line and said the opposite for
 *  EUR/USD (past it on 41% of days, against 60% on the line every page draws). */
export function volRow(lines, name = null, market = null) {
  const key = { XAUUSD: 'GOLD', NAS100: 'NQ', GOLD: 'GOLD' }[market] ?? market, p = (lines?.per ?? []).find(x => x.name === key)?.last, a = p?.hl50, b = p?.hl75; if (!a?.n || !fin(a.cov) || !fin(b?.cov)) return null; const noise = 196 * Math.sqrt(0.25 / a.n), off = Math.abs(a.cov - 50) > noise;
  return { id: 'vol', kind: 'size', name: `The range lines on ${name ?? market}`, tag: 'how big, never which way', what: 'The same lines, for the market you are on.',
    since: `last ${lines.sessions} sessions, to ${day(lines.asOf)}`, count: n1(a.n, 'day'), few: a.n < FEW, result: `ran past the median day on ${Math.round(100 - a.cov)}% of days (50% expected) and past the 75% line on ${Math.round(100 - b.cov)}% (25% expected)`,
    word: null, state: off ? (a.cov < 50 ? 'days have run wider than the lines' : 'days have run narrower than the lines') : 'within what luck gives', short: '', go: 'macro:panel.macro.rangecoverage', goLabel: 'Did the range lines hold?' };
}
/** The news read: did markets move the way a headline's read implied? r = /api/desk-news/record. */
export function newsRow(r) {
  const o = r?.overall?.m30, pl = r?.placebo?.m30; if (!r?.ok || !o?.n) return null;
  const same = fin(pl?.with) && Math.abs(o.withRate - pl.with) < 0.02;
  return { id: 'news', kind: 'direction', name: 'The news read', tag: 'headline arrows', what: 'Each headline\'s up or down read for a market, against that market\'s move in the 30 minutes after.',
    since: r.placebo?.from ? `chance measured ${day(r.placebo.from)} to ${day(r.placebo.to)}` : '', count: n1(o.n, 'market read'),
    result: `moved with the read ${pc(o.withRate)} of the time${fin(pl?.with) ? `; shuffled reads did ${pc(pl.with)}` : ''}`,
    word: null, state: r.label ?? 'a description, not a signal', short: fin(pl?.with) ? `the headline arrows were right ${pc(o.withRate)} of the time against ${pc(pl.with)} by chance${same ? ', the same' : ''}` : '', go: 'tab:news', goLabel: 'News' };
}
/** The hour after a line is touched. env = /api/core/line-touch. Its evidence is the vol research book's, not the Evidence Book's, so it carries no verdict word. */
export function touchRow(env) {
  const d = env?.data; if (!env?.ok || !d) return null;
  const ev = String(d.evidence ?? Object.values(d.markets ?? {})[0]?.evidence ?? '').trim(); if (!ev) return null;
  return { id: 'touch', kind: 'size', name: 'The hour after a line is touched', tag: 'how big, never which way', what: 'The chance that the hour after price touches a line is a big one, against the usual chance for that hour.',
    since: d.session ? `today, ${day(d.session)}` : '', count: n1(d.n ?? Object.keys(d.markets ?? {}).length, 'market') + ' touched so far today',
    result: 'its live record has not been read yet', word: wordOf(ev), state: ev.replace(/;.*$/, ''), short: '', go: 'tab:kchart', goLabel: 'Chart' };
}
/** Release moves: how far markets moved after a print, against what the past said. r = /api/release-reactions (its own summary line). */
export function releaseRow(r) {
  if (!r?.ok || !r.summaryText) return null;
  const line = String(r.summaryText).split(/\n/)[0], m = /^ALL:\s*([\d,]+) releases(?: \((\d+) live\))?\.\s*(.*)$/.exec(line); if (!m) return null;
  return { id: 'release', kind: 'release', name: 'Release moves', tag: 'after a print', what: 'Whether markets moved the way a data surprise implied, 30 minutes and 4 hours after an economic release.',
    since: '', count: `${m[1]} releases${m[2] ? `, ${m[2]} measured live` : ''}`, result: m[3].replace(/\.$/, ''),
    word: null, state: 'a description, no verdict word', short: '', go: 'tab:cal', goLabel: 'Calendar' };
}
/** The desk run's own paper side. rec = /api/desk-score/record `record` (owner only; the desk login is refused it and gets no row). */
export function deskRow(rec) {
  if (!rec || !fin(rec.eligibleDays)) return null;
  const ci = rec.S?.ci, span = ci && ci.lo <= 0 && ci.hi >= 0;
  return { id: 'desk', kind: 'direction', name: 'The desk run\'s own paper side', tag: 'not the calls', what: 'The morning desk run\'s own sized cards, scored 08:00 to 21:00 London. A different set of calls from the ones on the pages.',
    since: '', count: n1(rec.eligibleDays, 'counted day'), result: `mean day ${sg(rec.S?.mean)} u${ci ? `, likely ${sg(ci.lo)} to ${sg(ci.hi)}` : ''}${fin(rec.placebo?.meanOfDayMeans) ? `; chance alone gave ${sg(rec.placebo.meanOfDayMeans)}` : ''}`,
    word: null, state: span ? 'no measured skill yet' : 'interim, not judged', short: span ? 'the desk run\'s paper side shows no measured skill yet' : '', go: 'hash:#ana/desk', goLabel: 'The desk\'s record' };
}
/** The analyst scorecard. r = /api/analyst-scorecard. */
export function analystRow(r) {
  const a = Object.values(r?.analysts ?? {}); if (!r?.ok || !a.length) return null;
  const by = new Map(); for (const x of a) by.set(x.status ?? 'not judged', (by.get(x.status ?? 'not judged') ?? 0) + 1);
  const dec = a.reduce((s, x) => s + (x.decided ?? 0), 0), hits = a.reduce((s, x) => s + (x.hits ?? 0), 0);
  return { id: 'analysts', kind: 'direction', name: 'The desk\'s analysts', tag: 'not the calls', what: 'Each analyst\'s up or down reads for a currency or market, scored 08:00 to 21:00 London.',
    since: day(r.from), count: `${n1(r.days, 'scored day')}, ${n1(dec, 'decided read')} (to ${day(r.to)})`, result: `${dec ? pc(hits / dec) : '\u2013'} right across ${a.length} analysts; ${[...by].map(([k, n]) => `${n} ${k}`).join(', ')}`,
    word: null, state: 'interim, not judged', short: '', go: 'hash:#ana/desk', goLabel: 'Analyst scorecard' };
}
/** The Evidence Book's last 30 days: every study the site banked, by its verdict word. w = /api/evidence-week?days=30. Not one of the site's reads: it is the book the words come from. */
export function bookRow(w) {
  if (!w?.ok || !fin(w.n)) return null; const c = w.counts ?? {};
  return { id: 'book', kind: 'book', name: 'The Evidence Book, last 30 days', tag: 'every study, by its verdict', what: 'Every test the site banked, with the verdict written at the time. The four words on this page are the book\'s.',
    since: day(w.from), count: n1(w.n, 'study', 'studies'), result: [['validated', c.validated], ['null', c.null], ['underpowered', c.underpowered], ['context', c.context]].filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', '),
    word: null, state: 'the book itself', short: '', go: 'fold:evidence', goLabel: 'Evidence week, below' };
}
/** The reads with no record yet (owner, 30 Dec decision 6): they stay folded until each has one. wk = /api/desk-week answer, dfc = the day forecast answer. */
export function pendingLines({ wk = null, dfc = null } = {}) {
  const out = [];
  if (wk && !wk.ok) out.push('This week (the weekly strategist): no week view has been written, so there is nothing to score.');
  else if (wk?.ok) out.push('This week (the weekly strategist): written, never scored.');
  if (dfc) { const days = dfc.record?.days ?? 0; out.push(days ? `The day's shape: ${n1(days, 'day')} scored so far, too few for a word.` : 'The day\'s shape: nothing is scored yet.'); }
  return out;
}

/**
 * build(inputs) -> { ok, rows, lead, pending }. inputs: { calls, pressure, extra, vol, volName, news, touch, release, desk, analysts, book, wk, dfc, liveCalls, market }.
 * liveCalls = how many markets carry a long or short call now (the bias system's live count, the one Today's book prints); null when it is not known.
 */
export function build(inp = {}) {
  const rows = [biasRow(inp.bias), callsRow(inp.calls), engineRow(inp.calls), sizeRow(inp.pressure), rangeRow(inp.lines), volRow(inp.lines, inp.volName, inp.market), touchRow(inp.touch), releaseRow(inp.release), newsRow(inp.news), deskRow(inp.desk), analystRow(inp.analysts), bookRow(inp.book)].filter(Boolean);
  return { ok: rows.length > 0, rows, lead: leadOf(rows, inp), pending: pendingLines(inp) };
}
/** The plain answer above the table: which records have passed a test set in advance, which have not, and whether there is a call today. A summary of the rows, never a new score. */
export function leadOf(rows, { liveCalls = null } = {}) {
  const reads = rows.filter(r => r.kind !== 'book'), good = reads.filter(r => r.word === 'VALIDATED');
  const head = !reads.length ? 'The records did not answer.' : good.length
    ? `${good.length} of the ${reads.length} records here ${good.length === 1 ? 'has' : 'have'} passed a test set in advance: ${good.map(r => r.short || r.name.toLowerCase()).join('; ')}.`
    : `None of the ${reads.length} records here has passed a test set in advance yet.`;
  const not = reads.filter(r => r.word !== 'VALIDATED' && r.short).map(r => ({ key: r.id, text: r.short, tone: r.kind === 'direction' ? 'dn' : 'plain' }));
  const call = liveCalls == null ? null : liveCalls === 0 ? 'No market carries a call today.' : `Right now ${n1(liveCalls, 'market')} ${liveCalls === 1 ? 'carries' : 'carry'} a call: experimental, unproven. The morning book below was written earlier and can differ.`;
  const so = good.length && good.every(r => r.kind === 'size') ? 'So far the site has earned trust on how big a day may be, not on which way.' : good.length ? '' : 'Nothing here has earned trust yet: read every panel as a description.';
  // the one line on the page: what has been earned, and that a call has not
  const plain = `${good.length && good.every(r => r.kind === 'size') ? 'This site has earned trust on how big a day may be, not on which way.' : good.length ? `Passed a test set in advance: ${good.map(r => r.name.toLowerCase()).join(', ')}.` : 'Nothing here has passed a test set in advance yet.'} ${liveCalls == null ? 'No call has passed a test.' : liveCalls === 0 ? 'No market carries a call now.' : `${liveCalls === 1 ? 'The one call now is' : `The ${liveCalls} calls now are`} untested.`}`;
  return { head, so, not, call, plain, what: 'a summary of the records below, in their own words; no new score' };
}

const CHIP = { VALIDATED: 'rb-v', NULL: 'rb-n', UNDERPOWERED: 'rb-u', CONTEXT: 'rb-c' };
const verdictHtml = r => (r.word ? `<span class="rb-word ${CHIP[r.word]}" title="${E(WORD_SAYS[r.word])}">${E(r.word)}</span>${r.detail ? `<small>${E(r.detail)}</small>` : r.state ? `<small>${E(r.state)}</small>` : ''}` : `<span class="rb-word rb-none" title="No verdict word: this record has not been through a test set in advance, or has too few cases.">no verdict</span><small>${E(r.state)}</small>${r.detail ? `<small>${E(r.detail)}</small>` : ''}`);
const rowHtml = r => `<div class="rb-row ${r.word === 'VALIDATED' ? 'good' : r.few ? 'few' : ''}" role="row" id="rb-${E(r.id)}" data-rb-row="${E(r.id)}">
<div class="rb-c rb-name" role="cell"><b>${E(r.name)}</b><span class="chip${/experimental/.test(r.tag) ? ' gold' : ''}">${E(r.tag)}</span><small>${E(r.what)}</small></div>
<div class="rb-c" role="cell" data-l="Since"><span>${E(r.since || 'not stated')}</span></div>
<div class="rb-c" role="cell" data-l="How many"><span>${E(r.count || 'not stated')}</span></div>
<div class="rb-c rb-res" role="cell" data-l="Result"><span>${E(r.result)}</span></div>
<div class="rb-c rb-ver" role="cell" data-l="Verdict">${verdictHtml(r)}</div>
<div class="rb-c rb-go" role="cell"><button type="button" class="btn" data-rb-go="${E(r.go)}" title="Open: ${E(r.goLabel)}">${E(r.goLabel)} \u203a</button></div></div>`;

/** v = build(); undefined = still loading. `back` adds the hand-off row (Record is the last stop of the walk, so it points back to where the reads are made). */
export function html(v, { market = null } = {}) {
  const head = '<div class="ch rb-h"><h3>Were the reads right?</h3><span class="r muted">every record the site keeps of its own reads, each in its own words</span></div>';
  if (v === undefined) return `<div class="card rb">${head}<p class="muted">Loading the records\u2026</p></div>`;
  if (!v?.ok) return `<div class="card rb">${head}<p class="muted">The records did not answer. They are asked again while this page is open.</p></div>`;
  const L = v.lead;
  return `<div class="card rb">${head}
<p class="psh-ex rb-say">${E(L.plain)}</p>
<div class="rb-t" role="table" aria-label="The site's records, one row each"><div class="rb-row rb-hd" role="row"><div role="columnheader">Record</div><div role="columnheader">Since</div><div role="columnheader">How many</div><div role="columnheader">Result</div><div role="columnheader">Verdict</div><div role="columnheader"></div></div>
${v.rows.map(rowHtml).join('')}</div>
${v.pending.length ? `<p class="rb-pend"><span class="lbl">No record yet</span> ${v.pending.map(E).join(' ')} Both stay folded until they have one.</p>` : ''}
<p class="rb-foot muted">Validated means it passed a rule written before the test. Null means tested and nothing found. Underpowered means too little data to settle it. Context is a description, not something to act on. A row marked "no verdict" has not been through such a test: its numbers are a running count. Nothing here is a trade instruction.</p>
<div class="rb-hand" role="navigation" aria-label="Where the reads are made"><span class="lbl">Back to the walk</span><button type="button" class="btn" data-rb-go="group:today">Today: which currencies and pairs \u203a</button><button type="button" class="btn" data-rb-go="pair:${E(market ?? '')}">Pair${market ? `: ${E(market)}` : ''} \u203a</button><button type="button" class="btn" data-rb-go="tab:cal">Calendar: what is due \u203a</button></div></div>`;
}

/**
 * The calls now, one row each, with what each rests on. cards = the page's public cards; live = the live layer's markets; day = the weekday the prices are from when that is not today.
 * It says what kind of evidence stands behind each call and how the last session went against it. It never says a call is good.
 */
export function callsTableHtml({ cards = {}, live = {}, when = 'today', nice = n => n } = {}) {
  const rows = sidedCalls(cards).sort((a, b) => Math.abs(b[1].score ?? 0) - Math.abs(a[1].score ?? 0)), side = c => (c.call === 'LONG' ? 1 : -1); if (!rows.length) return '';
  const g = publishedExposure(cards).groups.find(x => x.n >= 2 && Math.abs(x.net) === x.n), lead = `${n1(rows.length, 'call')}.${g ? ` ${g.n === rows.length ? 'All' : g.n} of them ${g.n === rows.length ? 'are' : 'are'} one view: ${g.key} ${g.net > 0 ? 'higher' : 'lower'}.` : ''} ${rows.every(([, c]) => c.tag !== 'V') ? 'None rests on a rule that has passed a test.' : `${rows.filter(([, c]) => c.tag === 'V').length} rest on a rule that passed a test.`}`;
  const row = ([n, c]) => { const s = side(c), on = (c.topLayers ?? []).filter(l => fin(l?.contribution) && Math.sign(l.contribution) === s), m = live?.[n], v = m?.chgPct, near = fin(c.score) && Math.abs(c.score) - CALL_LINE < 0.05;
    return `<tr data-rb-card="${E(n)}" tabindex="0"><td><b>${E(nice(n))}</b></td><td>${s > 0 ? '\u25B2 higher' : '\u25BC lower'}<small>${c.tag === 'V' ? 'tested rule' : 'untested'}${c.watchOnly ? ', watch only' : ''}</small></td><td>${on.map(l => E(String(l.name).toLowerCase())).join(', ') || 'small inputs added up'}</td><td class="mono">${sg(c.score)}<small>${near ? `only just past ${CALL_LINE}` : `needs ${CALL_LINE}`}</small></td><td class="mono">${fin(v) ? `${sg(v, 1)}%<small>${Math.sign(v) === s ? 'went with it' : 'went against it'}</small>` : '\u2013'}</td></tr>`; };
  return `<div class="card rb-calls"><div class="ch"><h3>The calls now, and what each rests on</h3></div><p class="rb-say">${E(lead)}</p><div class="scroll"><table><thead><tr><th>Market</th><th>Call</th><th>Rests most on</th><th>Score</th><th>${E(when)}</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div><p class="muted rb-foot">One session going with a call proves nothing. Press a row for the full card.</p></div>`;
}

export const CSS = `@media (max-width:640px){.rb-calls thead{display:none}.rb-calls table,.rb-calls tbody{display:block}.rb-calls tr{display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;padding:9px 0;border-top:1px solid var(--line)}.rb-calls td{border:0;padding:0;white-space:normal}.rb-calls td:nth-child(3){grid-column:1/-1}}
.rb-calls{margin:0 0 14px}.rb-calls h3{margin:0;font-size:17px}.rb-calls td small{display:block;font-size:11.5px;color:var(--tx3)}.rb-calls tr[data-rb-card]{cursor:pointer}.rb-calls tbody tr:hover td{background:rgba(var(--goldrgb),.07)}
.rb{margin:0 0 14px}.rb .rb-h h3{margin:0;font-size:17px}
.rb-lead{margin:10px 0 12px;padding:11px 13px;border:1px solid rgba(var(--goldrgb),.45);border-radius:12px;background:rgba(var(--goldrgb),.06)}
.rb-say{margin:0;font-size:14.5px;line-height:1.45;color:var(--tx);max-width:110ch}.rb-say b{font-weight:600}
.rb-not{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:9px 0 0}.rb-not .lbl{font-size:10px;color:var(--gold)}
.rb-part{font-size:12.5px;line-height:1.35;color:var(--tx);padding:2px 9px;border-radius:999px;border:1px solid var(--line2);background:var(--bg2);overflow-wrap:anywhere;cursor:pointer}
.rb-part.dn{border-color:rgba(var(--goldrgb),.5)}
.rb-what{display:block;margin:8px 0 0;font-size:11px;color:var(--tx3)}
.rb-t{display:grid;gap:8px}
.rb-row{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,.9fr) minmax(0,1.2fr) minmax(0,2fr) minmax(0,1.15fr) minmax(0,1.35fr);gap:6px 14px;align-items:start;padding:9px 13px;border:1px solid var(--line);border-radius:12px;background:var(--bg1)}
.rb-row.few{opacity:.62}
.rb-row.good{border-color:rgba(var(--uprgb),.45)}
.rb-row.rb-hd{padding:0 13px;border:0;background:none;font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--tx3)}
.rb-c{min-width:0;font-size:12.5px;line-height:1.4;color:var(--tx2);overflow-wrap:anywhere}
.rb-name b{display:inline-block;margin-right:8px;font-size:14px;color:var(--tx)}.rb-name .chip{font-size:9.5px;white-space:normal}
.rb-c small{display:block;margin-top:3px;font-size:11.5px;color:var(--tx3);line-height:1.35}
.rb-res span{color:var(--tx)}
.rb-word{display:inline-block;font:700 10px var(--mono);letter-spacing:.08em;padding:2px 7px;border-radius:6px;border:1px solid var(--line2);background:var(--bg2);color:var(--tx2)}
.rb-word.rb-v{border-color:rgba(var(--uprgb),.6);color:var(--up)}.rb-word.rb-n{border-color:rgba(var(--dnrgb),.5);color:var(--dn)}.rb-word.rb-u{border-color:rgba(var(--goldrgb),.6);color:var(--gold)}.rb-word.rb-c{border-color:rgba(var(--purrgb),.6);color:var(--pur2)}
.rb-word.rb-none{text-transform:uppercase;color:var(--tx3)}
.rb-go{text-align:right}.rb-go .btn{font-size:11px;padding:4px 9px;white-space:normal;text-align:left}
.rb-row.rb-flash{box-shadow:0 0 0 2px rgba(var(--goldrgb),.6)}
.rb-pend{margin:12px 0 0;font-size:12.5px;color:var(--tx2)}.rb-pend .lbl{font-size:10px;margin-right:6px}
.rb-foot{margin:10px 0 0;font-size:11.5px;max-width:120ch}
.rb-hand{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:10px 0 0}.rb-hand .lbl{font-size:10px}.rb-hand .btn{font-size:11.5px;padding:4px 10px}
.rb-emptybar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;width:100%;margin:0 0 14px;padding:10px 14px;border:1px solid var(--line);border-radius:10px;background:var(--bg1);color:var(--tx2);font:inherit;font-size:13px;text-align:left;cursor:pointer}
.rb-emptybar b{font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--tx)}.rb-emptybar .rb-eb{margin-left:auto;font:600 10.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--pur2)}
.rb-studies{margin:0 0 14px}.rb-studies .rb-st-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:12.5px;color:var(--tx2)}
.rb-studies .rb-st-row:last-child{border-bottom:0}.rb-studies .rb-st-row b{color:var(--tx);font-size:13px}.rb-studies .rb-st-row .btn{margin-left:auto;font-size:11px;padding:3px 9px}
@media (max-width:1100px){.rb-row{grid-template-columns:minmax(0,1.6fr) minmax(0,1.4fr) minmax(0,1.1fr)}.rb-row.rb-hd{display:none}.rb-name{grid-column:1/-1}.rb-res{grid-column:1/3}.rb-go{grid-column:1/-1;text-align:left}
.rb-c[data-l]::before{content:attr(data-l);display:block;font:600 9.5px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--tx3);margin-bottom:2px}}
@media (max-width:700px){.rb-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr);padding:10px}.rb-res,.rb-ver{grid-column:1/-1}.rb-say{font-size:13.5px}.rb-part{border-radius:10px}.rb-emptybar .rb-eb{margin-left:0}.rb-hand{padding-bottom:4px}}`;

// ── the empty call panels as one line (site map 2.21; owner, 30 Dec decision 8: "empty panels shrink to one line") ──
/** The panels that only say "no call" when no market carries one. On Record > Calls and on Record > Analytics they fold to one bar; one press shows them, and the browser remembers. */
export const EMPTY_CALLS = { overview: ['panel.ov.playbooks', 'panel.ov.riskwarn', 'panel.ov.bookintel', 'panel.ov.exposure', 'panel.ov.booktape'], ana: ['panel.ana.risk', 'panel.ana.scenmap', 'panel.ana.web'], charts: ['panel.charts.bookflow'] };
export const EMPTY_LS = 'deskRecordEmpty:v1';
export const EMPTY_TITLE = { overview: 'The calls as a book', ana: 'The calls\' risk', charts: 'The site\'s calls by currency' };
const EMPTY_LIST = { overview: 'the strongest calls, what could go wrong, the calls as one book, what they add up to and the book against the tape', ana: 'factor risk, the scenario map and the correlation web', charts: 'the chart of the calls by currency' };
/** Should the panels of `where` be shut to one line? liveCalls: the live count (null = not known: never fold on a guess). stored: { [where]: 'open' }. */
export const emptyShut = (where, liveCalls, stored = {}) => liveCalls === 0 && stored?.[where] !== 'open';
export function emptyBarHtml(where, shut, { calls = 0 } = {}) {
  return `<button type="button" class="rb-emptybar" data-rb-empty="${E(where)}" aria-expanded="${!shut}"><b>${shut ? '\u25B8' : '\u25BE'} ${E(EMPTY_TITLE[where])}</b><span>${calls ? `None of the ${calls} calls is on a currency pair, so the chart has no currency view to show.` : `No market carries a call today, so ${E(EMPTY_LIST[where])} ${where === 'charts' ? 'has' : 'have'} nothing to show.`}</span><span class="rb-eb">${shut ? 'show the empty panels' : 'fold'}</span></button>`;
}

// ── studies and reference (site map 2.21: "Arriving ... keep, folded, under studies and reference") ──
/** The studies and records that are not a morning read. `here` ones are drawn in this fold; the others open where they are drawn today. */
export const STUDIES = [
  { id: 'evidence', title: 'Evidence week', says: 'What the Evidence Book banked in the last 7 and 30 days, validated first.', here: true, from: 'Markets, Insight', surface: 'panel.insight.evidence' },
  { id: 'skewhist', title: 'The SKEW index and the 2022 break', says: 'What the price of S&P crash protection has done since 2020, and what the test of it found.', here: true, from: 'Macro, Markets', surface: 'panel.macro.skewhist' },
  { id: 'season', title: 'Seasonality', says: 'How each market has moved by calendar month and weekday.', go: 'hash:#ana/market' },
  { id: 'rank', title: 'Currency ranking against what happened', says: 'The desk\'s morning order of the currencies against how they finished.', go: 'tab:charts' },
  { id: 'thesis', title: 'Morning thesis against the evening', says: 'What the morning said and what the day did. A description of the day.', here: true, from: 'Today, Changed', on: '2 Jan', surface: 'panel.changed.thesis' },
  { id: 'paper', title: 'Paper trades on the alerts', says: 'The running total of trading every alert by its own rules, after costs.', here: true, from: 'Today, Changed', on: '2 Jan', surface: 'panel.changed.paper' },
  { id: 'nulls', title: 'Memory in prices, and who leads whom', says: 'Two tests over years of data: does a market follow its own last move, and does one market lead another? Neither gave anything you can use.', here: true, from: 'Markets, Assets', on: '2 Jan', surface: 'tab.assets' },
  { id: 'trendbasket', title: 'The trend basket', says: 'Each currency against the dollar over a year, held as a rule, and how that has done.', here: true, from: 'Macro, Markets', on: '2 Jan', surface: 'panel.macro.trendbasket' },
  { id: 'replay', title: 'Replay', says: 'Any past day played back: the chart, the book then, the levels and the touches. It describes, it never predicts.', go: 'tab:replay' },
  { id: 'release', title: 'Release reactions and data surprises', says: 'Moved to the Calendar on 30 Dec, beside the releases they score.', go: 'tab:cal' },
];
export function studiesHtml(isOn = () => true) {
  return STUDIES.filter(s => !s.surface || isOn(s.surface)).map(s => (s.here
    ? `<details class="ct-acc mfold rb-here" data-rb-study="${E(s.id)}" data-surface="${E(s.surface)}"><summary><b>${E(s.title)}</b><span class="mf-pre">${E(s.says)} Arrived from ${E(s.from)} on ${E(s.on ?? '30 Dec')}.</span></summary><div class="ct-acc-body" data-rb-study-body="${E(s.id)}"><p class="muted">Opening\u2026</p></div></details>`
    : `<div class="rb-st-row"><b>${E(s.title)}</b><span>${E(s.says)}</span><button type="button" class="btn" data-rb-go="${E(s.go)}">open \u203a</button></div>`)).join('');
}
