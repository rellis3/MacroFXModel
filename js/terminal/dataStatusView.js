/**
 * The Desk Terminal's Data status tab (owner only; site review 2026-12-27, "there is no stopped-feeds page"): one place that says which data has
 * stopped, which is late, and whose fault it is. It adds no check of its own. It reads the three the site already runs and sorts their rows by WHO has
 * to act:
 *   /api/macro-engines-board   a release that stopped printing in the calendar store (the cell says "feed stopped")
 *   /api/core/quality          the core's own checks: a publisher with nothing newer, a series with no source, a failing laptop job, a failing dataset
 *   /api/data-health           every feed against its own cadence: stale, lagging, hand-written, retired, not timed
 * The buckets, in the order to read them:
 *   ended      the series ended at its source: it needs a replacement, not a retry
 *   publisher  the publisher has printed nothing newer: nothing to fix here, the panels that read it carry an old date
 *   ours       our own pull or job is behind or failing: this is the list to act on
 *   overdue    over 20 trading days behind: no holiday explains it (split from `late`, 2026-12-29)
 *   late       a few sessions behind, usually a holiday
 *   other      the core's remaining warnings (a thin market, an odd value): a read to be careful with, not a stopped feed
 *   byhand, retired, untimed   folded: written by hand, switched off on purpose, or reporting no time
 *
 * 2027-01-02 (panel review): the page opens on what not to trust today: each main series by the newest date INSIDE it, graded on its publisher's own calendar (/api/data-health `inside`,
 * js/core/publisherDates.js), with the pages it affects. "On time" under it only ever meant our copy was saved, and says so now. Stores no page reads are one fold.
 *
 * Pure HTML-string builders (no fetch, no clock) plus one mount(). Tested in js/terminal/dataStatusView.test.mjs. Context, never a signal.
 */
import { plainAge, sessionsBehind, boardClosed } from '../marketCalendars.js';
import { WHO } from '../core/publisherDates.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = v => { if (v == null || v === '') return ''; if (Number.isFinite(v)) return new Date(v).toISOString().slice(0, 10); const s = String(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
const FAMILY_WORDS = { labour: 'labour', cpi: 'inflation', ppi: 'producer prices', gdp: 'growth', pmi: 'PMI', retail: 'retail sales', trade: 'trade', confidence: 'confidence' };

export const BUCKETS = [
  { id: 'ended', label: 'Ended at the source', cls: 'dn', open: true, note: 'The series stopped printing. A retry will not bring it back: it needs a replacement series.' },
  { id: 'ours', label: 'Ours to fix', cls: 'dn', open: true, note: 'Our own pull or laptop job is behind or failing. This is the list to act on.' },
  { id: 'publisher', label: 'Waiting on the publisher', cls: 'gold', open: false, note: 'Not errors: a central bank or finance ministry has put out nothing newer, usually over a holiday. Panels that read these carry the old date and catch up by themselves.' },
  { id: 'overdue', label: 'Long overdue', cls: 'dn', open: false, note: 'More than 20 trading days, or two of its own periods, past its last print. No holiday explains that: the source may have changed or stopped.' },
  { id: 'late', label: 'Late, usually a holiday', cls: 'gold', open: false, note: 'A few sessions behind its usual cadence. It normally catches up on its own.' },
  { id: 'other', label: 'Other warnings from the core', cls: '', open: false, note: 'Not a stopped feed: a thin market, an odd value, or a read that inherits a warning from one above.' },
  { id: 'byhand', label: 'Written by hand', cls: '', open: false, note: 'Updated only when someone presses its button or exports a file. Old by design.' },
  { id: 'retired', label: 'Retired on purpose', cls: '', open: false, note: 'Switched off by decision. Listed so that nothing looks lost.' },
  { id: 'untimed', label: 'Reports no time', cls: '', open: false, note: 'The store does not say when it was last written, or has not been filled since the server restarted, so it cannot be graded.' },
];

/** The Bank of England's priced path comes from the same yield-curve archive as its gilt curve: when one is silent, so is the other. */
export const SAME_PUBLISHER = { 'cb-pricing: GBP': 'yield-2y: GBP' };

/** The same source under the feed-timing check's own name: { its label's start: the publisher's row }. */
const SAME_FEED = [[/^Bank of England OIS path/, 'yield-2y: GBP']];

// ── plain names (2026-12-29): the checks' own keys, publisher codes and scheduler numbers read like a log. The key stays in the hover. ──
const DATASET = { 'yield-2y': '2-year yield', oi: 'Options open interest', 'laptop-jobs': 'Laptop job', 'desk-weekly': 'The weekly strategist view', 'cb-pricing': 'Central-bank pricing', 'surprise-z': 'Release surprises', 'risk-state': 'Risk state input', 'macro-series': 'Macro series', 'econ-levels': 'Economy figure', 'econ-surprise': 'Economic surprises', cot: 'Futures positioning', 'policy-rates': 'Policy rate', 'rates-read': 'Rates overnight', 'state-horizon': 'State read', 'range-used': 'Range used' };
const PART = { hy: 'US high-yield spread', ig: 'US investment-grade spread', ca_short: 'Canada short-term rate', credit: 'credit spread', state: '' };
// what a reader sees go old when the dataset does
const TOUCHES = { 'yield-2y': 'the 2-year gaps on Rates, Currencies and the market pages', 'cb-pricing': 'the priced path on Rates and Currencies', oi: 'option levels on Options, the market pages and Helix Live', 'surprise-z': 'surprise scores on Macro and the Calendar', 'risk-state': 'the Risk state card and the header chip', 'econ-levels': 'the Economy boards', 'macro-series': 'Macro', 'desk-weekly': 'Record, Calls, This week' };
const JOB_TOUCHES = [[/OI data|oi data/, TOUCHES.oi], [/futures bars/i, 'OI Replay and the futures charts'], [/Podcast/i, 'the podcast page']];
export function plainName(name) {
  const s = String(name ?? '').replace(/\s*\((?:laptop pull;[^)]*|KV [^)]*)\)/g, ''), m = /^([a-z][a-z0-9-]*)(?:: (.+))?$/.exec(s);
  if (!m || !DATASET[m[1]]) return s;
  const p = m[2] == null ? '' : PART[m[2]] ?? m[2].replace(/_USD$/, '').replace(/[._]+/g, ' ');
  return `${DATASET[m[1]]}${p ? `: ${p}` : ''}`;
}
const touchesOf = r => { const ds = /^([a-z][a-z0-9-]*)/.exec(r.name ?? '')?.[1]; return ds === 'laptop-jobs' ? JOB_TOUCHES.find(([rx]) => rx.test(r.name))?.[1] ?? null : TOUCHES[ds] ?? null; };
const EXIT = { 267014: 'the task was stopped before it finished', 267009: 'the task was still running', 267011: 'the task has not run yet' };
export function plainWhy(why) {
  return String(why ?? '')
    .replace(/ (?:rendoeid|F2 FCMYGBAG2D|Valet BD\.CDN\.2YR\.DQ\.YLD|YC SR_2Y|GLC)(?= |$)/g, '').replace(/\bSNB \(Confed/, 'the Swiss National Bank (Confed').replace(/: BoE nominal/, ': the Bank of England nominal').replace(/: (RBA|BoC|ECB) (?=has|\()/, ': the $1 ')
    .replace(/\bexit (\d+)(?: \(0x[0-9A-F]+\))? at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) UTC/, (_, c, t) => (EXIT[c] ? `${EXIT[c]} (run of ${t} UTC, code ${c})` : `the run of ${t} UTC ended with an error (code ${c}); its log on the laptop says why`))
    .replace(/its own verdict: NOT OK - /, 'it ran and marked itself not good: ')
    .replace(/^the engine returned an error: /, '').replace(/ or run it now$/, 'or run it by hand')
    .replace(/Usually a holiday or a slow publisher\./, '').trim();
}
const LONG = 20;   // trading days: past this no holiday explains it
/** 'overdue' for a late row more than LONG trading days, or two of its own months, behind; else 'late'. */
const lateOr = (row, today) => { const n = sessionsBehind(row.last, today), mo = /(\d+(?:\.\d)?) months behind/.exec(row.why ?? '')?.[1]; return (n != null && n > LONG) || +mo >= 2 ? 'overdue' : 'late'; };

const DAY = 864e5, wkend = d => new Date(`${d}T12:00:00Z`).getUTCDay() % 6 === 0;
/** No session that day: a weekend, 25 December or 1 January. */
export const noSession = d => wkend(d) || !!boardClosed(d);
/** A warning that only says the market was shut: no minute bars on a day with no session, or a laptop pull that found no prices on one. Not a fault, so it is counted apart. */
export function shutOnly(ds, issue, today) {
  const why = String(issue?.why ?? ''), ran = /\bat (\d{4}-\d{2}-\d{2}) \d{2}:\d{2} UTC/.exec(why)?.[1] ?? null, prev = new Date(Date.parse(`${today}T12:00:00Z`) - DAY).toISOString().slice(0, 10), quiet = noSession(today) && (noSession(prev) || wkend(today));
  if (/^no minute bars today/.test(why)) return noSession(today);
  // the bars end at the last session's close and there has been none since: nothing has stopped
  const end = /\bbars end (\d{4}-\d{2}-\d{2})/.exec(why)?.[1]; if (end) { let d = end, open = false; for (let i = 0; i < 7 && d < today; i++) { d = new Date(Date.parse(`${d}T12:00:00Z`) + DAY).toISOString().slice(0, 10); if (!noSession(d)) open = true; } return !open && d >= today; }
  if (ds === 'laptop-jobs' && ran) return !!boardClosed(ran) || wkend(ran);
  return quiet && ((ds === 'laptop-jobs' && /its own verdict: (?!NOT OK)/.test(why)) || (ds === 'cb-expectations' && /no prices/.test(why))) && (!!boardClosed(today) || !!boardClosed(prev) || !!boardClosed(new Date(Date.parse(`${today}T12:00:00Z`) - 2 * DAY).toISOString().slice(0, 10)));
}
/** Which bucket a core quality issue belongs to. `ds` is the dataset or engine key. Returns null for a row another check already lists. */
export function bucketOfIssue(ds, issue) {
  const why = String(issue?.why ?? ''), id = String(issue?.id ?? '');
  // 2026-12-31 (owner: "why is the data showing 6 errors"): a job that wrote its stores and then marked itself down has left fresh data behind, so it is worth a look and nothing is missing.
  // A job that failed and wrote nothing is a 'fail' row of its own and still lands in ours
  if (ds === 'laptop-jobs') return /it wrote its stores after it started|its own verdict: NOT OK - capture fell short/i.test(why) ? 'other' : 'ours';
  if (/no week view yet/i.test(why)) return 'other';      // written once a week, on Sunday afternoon: nothing has failed
  if (/has published nothing newer/i.test(why)) return id === 'fresh' || ds !== 'rates-read' ? 'publisher' : null;   // rates-read repeats yield-2y's row
  if (/common-date/.test(id)) return null;                                                                          // the same fact as the row above it
  if (/^no .*(series|source)|no market pricing source/i.test(why)) return 'ended';
  if (/bars end \d{4}-\d{2}-\d{2}|has no bar/i.test(why)) return 'ended';                                        // the price feed itself stopped (OANDA's bond CFDs, 4 Dec 2026): a rebuild cannot bring it back
  if (id === 'inherited') return null;                                                                              // points at a row already listed
  if (/check the job|cached-after-failure|returned an error|input failed|older copy/i.test(why) || id === 'built' || id === 'errors') return 'ours';
  if (/lagging|slow publisher|months behind|sessions behind/i.test(why)) return 'late';
  return 'other';
}

/**
 * PURE. health = /api/data-health, quality = /api/core/quality, board = /api/macro-engines-board. Returns { buckets: { id: rows[] }, counts, fresh, total, checkedAt }.
 * A row is { name, last, why, source }. A feed that did not answer is named in `missing` and its rows are simply absent.
 */
export function dataStatus({ health = null, quality = null, board = null, today = londonToday() } = {}) {
  const b = Object.fromEntries(BUCKETS.map(x => [x.id, []])), missing = []; let shut = 0;
  const add = (id, row) => { const to = id === 'late' ? lateOr(row, today) : id; if (to && b[to]) b[to].push(row); };

  if (board?.ok && board.cells) {
    for (const [ccy, fams] of Object.entries(board.cells)) for (const [fam, c] of Object.entries(fams ?? {})) {
      const word = FAMILY_WORDS[fam] ?? fam;
      if (c?.stopped) add('ended', { name: `${ccy} ${word}: ${c.event ?? 'release'}`, last: day(c.ms), source: 'release calendar',
        why: `No print in the calendar store since ${day(c.ms) || 'an unknown date'}.${c.engine?.score != null ? ` The ${word} score does not come from it: it reads ${c.engine.score} from another ${word} series, whose newest month is ${day(c.engine.asOf) || '?'}.` : ' Nothing stands in for it.'}` });
      else if (c?.engine?.discontinued) add('ended', { name: `${ccy} ${word}`, last: day(c.engine.discontinued.since), source: 'macro engine', why: `Series ended${c.engine.discontinued.reason ? `: ${c.engine.discontinued.reason}` : ''}.` });
      else if (c?.stale) add('late', { name: `${ccy} ${word}: ${c.event ?? 'release'}`, last: day(c.ms), source: 'release calendar', why: `${c.ageDays} days since the last print, longer than a ${c.cadence ?? 'monthly'} release usually takes.` });
    }
  } else missing.push('the macro releases board');

  if (quality?.ok) {
    // one item (a dataset's key) is listed once, in its most serious bucket: the 2y yield whose publisher is silent is not also "late" and "ours"
    const RANK = ['ended', 'publisher', 'ours', 'late', 'other'];
    for (const g of ['datasets', 'engines']) for (const [k, v] of Object.entries(quality[g] ?? {})) {
      const top = {};
      const list = (v?.issues ?? []).filter(i => { const q = shutOnly(k, i, today); if (q) shut++; return !q; });
      for (const i of list) { const bk = bucketOfIssue(k, i), key = i.key ?? k; if (bk && (top[key] == null || RANK.indexOf(bk) < RANK.indexOf(top[key]))) top[key] = bk; }
      for (const i of list) {
      const label = i.key && i.key !== k ? `${k}: ${i.key}` : k, bk = bucketOfIssue(k, i);
      if (bk !== top[i.key ?? k]) continue;
      add(bk, { name: label, last: (/\((\d{4}-\d{2}-\d{2})\)|dated (\d{4}-\d{2}-\d{2})/.exec(i.why ?? '') ?? []).slice(1).find(Boolean) ?? '', why: i.why ?? '', source: g === 'engines' ? 'core engine check' : 'core dataset check', level: i.status });
    } }
  } else missing.push('the core quality check');

  let fresh = 0, total = 0;
  if (health?.rows) {
    total = health.rows.length;
    const where = { stale: 'ours', dead: 'ended', lagging: 'late', snapshot: 'byhand', retired: 'retired', unknown: 'untimed' };
    for (const r of health.rows) {
      if (r.state === 'fresh' || r.state === 'ok') { fresh++; continue; }
      const id = r.kind === 'retired' ? 'retired' : r.kind === 'manual' && r.state === 'unknown' ? 'byhand' : where[r.state] ?? 'other';
      add(id, { name: r.label ?? r.id, last: day(r.last), why: r.why ?? '', source: 'feed timing', id: r.id });
    }
  } else missing.push('the feed timing check');

  // a reading taken from the same publisher file as one already known to be silent waits on that publisher too: it is not ours to fix
  for (const [mine, theirs] of Object.entries(SAME_PUBLISHER)) {
    const i = b.ours.findIndex(r => r.name === mine), p = b.publisher.find(r => r.name === theirs);
    if (i >= 0 && p) b.publisher.push({ ...b.ours.splice(i, 1)[0], last: p.last, why: `Read from the same publisher files as ${theirs}, which has published nothing since ${p.last || 'its last print'}.` });
  }
  for (const [rx, theirs] of SAME_FEED) {
    const i = b.ours.findIndex(r => rx.test(r.name)), p = b.publisher.find(r => r.name === theirs);
    if (i >= 0 && p) b.publisher.push({ ...b.ours.splice(i, 1)[0], last: p.last, why: `The Bank of England's own files, which have published nothing since ${p.last || 'their last print'}.` });
  }
  for (const id of Object.keys(b)) b[id].sort((x, y) => (x.last || '9999').localeCompare(y.last || '9999') || x.name.localeCompare(y.name));
  // the page's own sum, so the tiles can be added up: every timed feed is on time, late, by hand, retired or untimed; the rest of the rows come from the other two checks
  const timed = Object.values(b).flat().filter(r => r.source === 'feed timing').length;
  return { feedRows: timed, otherRows: Object.values(b).flat().length - timed, gradable: total - b.byhand.filter(r => r.source === 'feed timing').length - b.retired.filter(r => r.source === 'feed timing').length - b.untimed.length, inside: health?.inside ?? null, shut, buckets: b, counts: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.length])), fresh, total, missing, checkedAt: quality?.checkedAt ?? null };
}

// a row's age is said in the site's one unit, trading days since the print (js/marketCalendars.js plainAge): the feeds' own phrases counted three ways
function londonToday() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); }
const rowHtml = r => `<div class="ds-row"><div class="ds-name" title="${esc(r.name)}">${esc(plainName(r.name))}${touchesOf(r) ? `<span class="ds-touch">touches ${esc(touchesOf(r))}</span>` : ''}</div><div class="ds-last">${r.last ? esc(r.last) : '<span class="muted">no date</span>'}</div><div class="ds-why" title="${esc(plainAge(r.why, r.last, londonToday()))}">${esc(plainWhy(plainAge(r.why, r.last, londonToday())))}<span class="ds-src"> · ${esc(r.source)}</span></div></div>`;

// one row per bot instead of one per store: its name is the label up to "bot" / "v2" / the store word
const botOf = n => /^(.+?\bbot(?: v\d)?|Fib Atlas(?: v\d)?|[\w-]+ v\d)\b/i.exec(plainName(n))?.[1] ?? null;
function retiredHtml(rows) {
  const by = new Map(); for (const r of rows) { const k = botOf(r.name) ?? r.name; by.set(k, [...(by.get(k) ?? []), r]); }
  return [...by.entries()].map(([k, rs]) => {
    if (rs.length === 1) return rowHtml({ ...rs[0], why: lateWrite(rs[0]) });
    const newest = rs.reduce((a, r) => ((r.last || '') > (a.last || '') ? r : a)), what = rs.map(r => plainName(r.name).slice(k.length).trim()).filter(Boolean);
    return rowHtml({ ...newest, name: `${k}: ${rs.length} stores (${what.join(', ')})`, why: lateWrite(newest) });
  }).join('');
}
/** A store written after the day its bot was switched off says so: the two dates do not fit, and this page cannot tell whether anything ran. */
export function lateWrite(r) {
  const off = [...String(r.why).matchAll(/(?:paused |owner, )(\d{4}-\d{2}-\d{2})/g)].map(m => m[1])[0];
  return off && r.last && r.last > off ? `${r.why.replace(/ Not failing\.$/, '')} That is after the date it was switched off, so something still wrote to the store; this page cannot say what. Worth a look.` : r.why;
}
/** Stores with nothing to grade: the ones with the same reason are one paragraph of names, not sixty identical rows. */
function untimedHtml(rows) {
  const by = new Map(); for (const r of rows) by.set(r.why, [...(by.get(r.why) ?? []), r]);
  return [...by.entries()].sort((a, c) => a[1].length - c[1].length).map(([why, rs]) => (rs.length < 4 ? rs.map(rowHtml).join('') : `<div class="ds-row ds-many"><div class="ds-name">${rs.length} stores</div><div class="ds-why">${esc(plainWhy(why))}<div class="ds-names">${rs.map(r => `<span title="${esc(r.name)}">${esc(plainName(r.name))}</span>`).join('')}</div></div></div>`)).join('');
}

const dayName = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }), dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const big = s => s.charAt(0).toUpperCase() + s.slice(1), whoOf = r => r.by ?? WHO[r.cal] ?? 'the publisher';
/** Why one series is old, in a few words. */
export const whyOld = r => (r.state === 'shut' ? `${big(whoOf(r))} has been shut. It has missed nothing.` : r.state === 'silent' ? `${big(whoOf(r))} has put out nothing newer for ${r.behind} working days.` : `One day behind${r.behind > 1 ? ` (${r.behind})` : ''}: it usually catches up.`.replace(/^One day behind \((\d+)\)/, '$1 days behind'));
/** THE LEAD: what a reader should not trust today, and which page it touches. inside = /api/data-health `inside`. */
export function trustHtml(inside) {
  if (!Array.isArray(inside) || !inside.length) return ''; const old = inside.filter(r => r.state === 'silent' || r.state === 'shut'), late = inside.filter(r => r.state === 'late'), ok = inside.filter(r => r.state === 'current'), mx = Math.max(10, ...inside.map(r => r.age ?? 0));
  const row = r => `<div class="ds-t"><div><b>${esc(r.name)}</b><small>${esc(r.touches)}</small></div><div><span class="ds-age" role="img" aria-label="${r.age} weekdays old"><i class="${r.state === 'silent' ? 'dn' : r.state === 'shut' ? 'gold' : ''}" style="width:${Math.min(100, r.age / mx * 100).toFixed(0)}%"></i></span><small>to <b>${esc(dm(r.date))}</b>, ${r.age} weekday${r.age === 1 ? '' : 's'} ago</small></div><div>${esc(whyOld(r))}${r.due ? `<small>Next one due ${esc(dayName(r.due))}.</small>` : ''}</div></div>`;
  return `<div class="card glow ds-trust"><div class="lbl">What not to trust today</div><p class="psh-ex">${old.length ? `${old.length} of the ${inside.length} main series ${old.length === 1 ? 'is' : 'are'} old. Do not set ${old.length === 1 ? 'it' : 'them'} beside a newer figure from another country.` : `All ${inside.length} main series are as new as their publishers allow.`}</p>${[...old, ...late].map(row).join('')}
${ok.length ? `<p class="ds-ok"><b>Up to date:</b> ${ok.map(r => `${esc(r.name)} <span class="muted">(${esc(dm(r.date))})</span>`).join(', ')}.</p>` : ''}<p class="muted" style="font-size:11.5px;margin:6px 0 0">Each is judged by the newest date inside it, on its own publisher's working days.</p></div>`;
}
/** The whole tab as HTML. `s` is dataStatus()'s result. */
export function dataStatusHtml(s) {
  const tile = (x, n) => `<a class="ds-tile ${x.cls}" href="#ds-${x.id}"><b>${n}</b><span>${esc(x.label)}</span></a>`;
  const lead = BUCKETS.filter(x => x.open);
  // a row the lead already carries (the same series, by the date inside it) is not listed a second time below
  const seen = new Set((s.inside ?? []).flatMap(r => r.covers ?? [])), two = (s.inside ?? []).length > 0, here = (r, id) => two && ['publisher', 'late', 'overdue', 'ours'].includes(id) && (/^yield-2y: /.test(r.name) || seen.has(r.id)), rowsOf = id => s.buckets[id].filter(r => !here(r, id)), n = id => rowsOf(id).length;
  const head = `${trustHtml(s.inside)}<div class="card${two ? '' : ' glow'}"${two ? ' style="margin-top:12px"' : ''}><div class="lbl">${two ? 'The machinery behind it' : 'Data status'}</div>
<p class="ds-lede">What has stopped, what is late, and who has to act.</p>
<div class="ds-tiles">${lead.map(x => tile(x, n(x.id))).join('')}<div class="ds-tile up"><b>${s.fresh}</b><span>of ${s.gradable ?? s.total} stores were saved on time. That is when our copy was made, not how new the figures are</span></div></div>
${s.shut ? `<p class="muted" style="font-size:12px">${s.shut} warnings left out: the markets were shut, so there was nothing to pull.</p>` : ''}
${s.total ? `<details class="tdy-n"><summary>How it adds up</summary><p class="muted" style="font-size:12px"> ${s.total} feeds are registered. ${s.fresh} are on time; the other ${s.feedRows} are listed below (${s.counts.retired} retired, ${s.counts.byhand} written by hand, ${s.counts.untimed} with no time to grade, ${s.gradable - s.fresh} late or stopped). A further ${s.otherRows} rows below come from the core's own checks and the release calendar, which look at values, not at feed times.</p></details>` : ''}
${s.missing.length ? `<p class="muted">Did not answer, so not shown below: ${esc(s.missing.join(', '))}.</p>` : ''}
${s.checkedAt ? `<p class="muted" style="font-size:11.5px">Core checked ${esc(String(s.checkedAt).slice(0, 16).replace('T', ' '))} UTC.</p>` : ''}</div>`;
  const sec = x => {
    const rows = rowsOf(x.id);
    const body = rows.length ? (x.id === 'retired' ? retiredHtml(rows) : x.id === 'untimed' ? untimedHtml(rows) : rows.map(rowHtml).join('')) : '<p class="muted">Nothing here.</p>';
    return `<details class="card ds-sec" id="ds-${x.id}"${x.open && rows.length ? ' open' : ''}><summary><span class="chip ${x.cls}">${rows.length}</span> <b>${esc(x.label)}</b><span class="ds-note">${esc(x.note)}</span></summary>${body}</details>`;
  };
  const QUIET = ['byhand', 'retired', 'untimed'], q = QUIET.reduce((a, id) => a + s.counts[id], 0);
  return `<style>${CSS}</style>${head}${BUCKETS.filter(x => !QUIET.includes(x.id) && (x.open || rowsOf(x.id).length)).map(sec).join('')}<details class="card ds-sec" id="ds-quiet"><summary><span class="chip">${q}</span> <b>Stores no page depends on</b><span class="ds-note">Written by hand, switched off on purpose, or with no time to grade. Nothing here is a fault.</span></summary>${BUCKETS.filter(x => QUIET.includes(x.id)).map(sec).join('')}</details>`;
}

const CSS = `.ds-t{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.9fr) minmax(0,1.3fr);gap:6px 18px;padding:10px 0;border-top:1px solid var(--line);font-size:13px;line-height:1.45}.ds-t small{display:block;font-size:12px;color:var(--tx2)}.ds-age{display:block;height:8px;border-radius:4px;background:var(--bg3);overflow:hidden;margin:5px 0 4px}.ds-age i{display:block;height:100%;background:var(--tx3)}.ds-age i.dn{background:var(--dn)}.ds-age i.gold{background:var(--gold)}.ds-ok{margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line);font-size:13px;line-height:1.55}
@media(max-width:640px){.ds-t{grid-template-columns:1fr}}
.ds-lede{margin:6px 0 12px;color:var(--tx2);max-width:70ch}
.ds-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:8px}
.ds-tile{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border:1px solid var(--line2);border-radius:12px;background:var(--bg2);text-decoration:none;color:var(--tx2)}
.ds-tile b{font:700 26px var(--mono);color:var(--tx)}.ds-tile span{font-size:12px}
.ds-tile.dn b{color:var(--dn)}.ds-tile.gold b{color:var(--gold)}.ds-tile.up b{color:var(--up)}
.ds-sec{margin-top:12px}.ds-sec summary{cursor:pointer;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ds-note{color:var(--tx2);font:400 12.5px var(--sans);letter-spacing:0;text-transform:none;flex-basis:100%}
.ds-row{display:grid;grid-template-columns:minmax(180px,1.1fr) 92px minmax(0,2.4fr);gap:10px;padding:8px 2px;border-top:1px solid var(--line2);font-size:12.5px;align-items:start}
.ds-sec summary+.ds-row{margin-top:10px}
.ds-name{font-weight:600;overflow-wrap:anywhere}.ds-last{font-family:var(--mono);color:var(--tx2)}.ds-why{color:var(--tx2);overflow-wrap:anywhere}.ds-src{opacity:.65}.ds-touch{display:block;font-weight:400;font-size:11.5px;color:var(--tx3)}
.ds-many{grid-template-columns:minmax(120px,.5fr) minmax(0,4fr)}.ds-names{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.ds-names span{border:1px solid var(--line2);border-radius:7px;padding:2px 7px;font-size:11.5px}
@media(max-width:640px){.ds-row{grid-template-columns:1fr}}`;

/**
 * ONE READ of the three checks for the whole page (2026-12-29: the header chip said "2 to fix" while this tab said "5 Ours to fix" a few minutes later. Each
 * had pulled the three checks itself, at its own moment, and the core check moves between pulls). Whoever reads, the chip on its five-minute clock or this
 * tab when it is opened, stores the result here and tells the other, so both always print the counts of the same read. Returns { status, quality, health, board, at, complete }.
 */
export async function readDataStatus({ getJson = u => fetch(u, { cache: 'no-store' }).then(r => r.json()).catch(() => ({ ok: false })), win = globalThis } = {}) {
  const [health, quality, board] = await Promise.all(['/api/data-health', '/api/core/quality', '/api/macro-engines-board'].map(getJson));
  const status = dataStatus({ health, quality, board });
  const rec = { status, quality, health, board, at: Date.now(), complete: status.missing.length === 0 };
  win.__dataStatusRead = rec;
  try { win.dispatchEvent?.(new win.CustomEvent('datastatus-read')); } catch { /* a test window without events */ }
  return rec;
}

const hhmm = ms => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)); } catch { return ''; } };
// Where the wire's headlines are sent (moved here from the News tab on 30 Dec 2026, site map 2.18: settings, not news). The two buttons open the same windows as before.
export const SENDING_HTML = '<div class="card ds-send" style="margin-top:12px"><div class="ch"><span class="lbl">Sending settings</span><span class="r muted">where the news wire and the bot\'s messages are sent · moved here from the News tab on 30 Dec 2026</span></div><p style="margin:6px 0 0"><button type="button" class="btn" data-ds-tgfeeds title="Turn each kind of Telegram message from the bot on or off">Telegram feeds</button> <button type="button" class="btn" data-ds-newsch title="Send the wire\'s headlines to a Telegram channel">Share channel</button></p></div>';
/** The owner's rebuild button for the correlations, moved here from the Correlations tab on 2 Jan 2027 (panel review): upkeep, not a market read. */
export const REBUILD_HTML = '<div class="card" style="margin-top:12px"><div class="ch"><span class="lbl">Correlations: rebuild</span><span class="r muted">moved here from the Correlations tab on 2 Jan 2027</span></div><p class="muted" style="margin:6px 0">The server rebuilds these every 6 hours from OANDA four-hour prices; the tab uses the last 780 daily closes, about three years. Press this only if the time on that tab is old.</p><button type="button" class="btn" data-ds-corr>Rebuild now</button> <span class="muted" data-ds-corrsay></span></div>';
const draw = (root, rec) => { root.innerHTML = dataStatusHtml(rec.status) + SENDING_HTML + (globalThis.deskIsViewer?.() ? '' : REBUILD_HTML) + `<p class="muted" style="font-size:11.5px;margin:8px 2px">Counted ${hhmm(rec.at)} London. The header's Data chip prints the counts of this same read.</p>`; };

/** Read the three checks and draw. Re-reads when the tab is opened again after five minutes; a newer read by the header chip redraws it too. */
export async function mount(root, { getJson, win = globalThis } = {}) {
  if (!root) return;
  if (!root.dataset.send) { root.dataset.send = '1'; root.addEventListener?.('click', e => { if (e.target.closest?.('[data-ds-tgfeeds]')) win.deskTelegram?.open?.(); else if (e.target.closest?.('[data-ds-newsch]')) win.deskNewsChannel?.();
    const b = e.target.closest?.('[data-ds-corr]'); if (!b) return; const out = root.querySelector('[data-ds-corrsay]'); b.disabled = true;
    fetch('/api/corr-history/rebuild', { method: 'POST' }).then(r => r.json()).then(x => { out.textContent = x.message ?? ''; }).catch(err => { out.textContent = err.message; }).finally(() => { b.disabled = false; }); }); }
  if (!root.dataset.listen) { root.dataset.listen = '1'; win.addEventListener?.('datastatus-read', () => { if (root.isConnected !== false && win.__dataStatusRead && root.dataset.at) draw(root, win.__dataStatusRead); }); }
  if (root.dataset.at && Date.now() - Number(root.dataset.at) < 5 * 60_000) return;
  root.dataset.at = String(Date.now());
  if (!root.innerHTML) root.innerHTML = '<div class="card"><p class="muted">Reading the health checks…</p></div>';
  draw(root, await readDataStatus(getJson ? { getJson, win } : { win }));
}
