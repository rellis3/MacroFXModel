// node js/core/oracleLedger.test.mjs — the Oracle Ledger (js/core/oracleLedger.js) and its route (js/oracleLedgerRoutes.js).
// The test that matters: a call is counted right or wrong ONLY when the hand-written outcome opens with a bold **Right** or **Wrong**.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from './oracleLedger.js';
import { mountOracleLedger, buildOracleLedger, ORACLE_LEDGER_PATH } from '../oracleLedgerRoutes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const problems = [];
const check = async (name, fn) => { try { await fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// ── fixtures, one per format ──────────────────────────────────────────────────
const PODCAST = `# Podcast insights

### Speakers
| Tag | Who | Style |
|---|---|---|
| **BD** | Brent Donnelly, Spectra Markets; ex-bank FX market maker | Short-term FX |
| **AP** | Alfonso Peccarelli, founder of The Macro Compass | Long horizon |

## Episode Log
| not | a | calls | table |
|---|---|---|---|
| x | y | z | w |

## Calls to Score

| Date | Speaker | Call | Check by | Level at call | Outcome |
|---|---|---|---|---|---|
| ~2026-09-05 | BD | Buyback bigger, buy gold | 2026-09-10 | | |
| ~2026-09-05 | AP | Hot PCE, long end sells off | rolling | | **Right**: long end to 5.35% |
| ~2026-10-16 | BD | Spreads peaked at 168 | 2026-10-30 | OAT-Bund 168 peak | **Wrong** by 10-23: back at 171 |
| ~2026-10-09 | BD | Short QQQ, target 710-715 | ~2 weeks | QQQ ≈ 753 | **Profit taken**, per BD at the start of E01 |
| ~2026-10-09 | BD | EURUSD to 1.08-1.09 | rolling | | Changed his mind by E01, he was right to |
| 2026-10-23 | BD | No December hike if equities fall | Dec FOMC | | Open on E05: still priced. **Wrong** in spirit, **Changed by BD in E06** |
| ~2026-11-07 | AP / BD | USDJPY lower over 12 months | ~2027-11 | level not stated | |
| ~2026-11-07 | AP | 2027 equities two-humped | end 2027 |  | |
| ~2026-11-07 | AP | Macro implications close to zero | Dec FOMC | | **"Close to zero" overtaken by E06**: bonds sold off |

## Something after
| Date | Speaker | Call | Check by | Level at call | Outcome |
|---|---|---|---|---|---|
| 2026-01-01 | BD | must not be read | 2026-01-02 | | **Right** |
`;

const CROWN = `# Crown Watch

## Open candidates — noted, not run (check here first)
"The market is about to get narrower" → calls to score.

## 2026-12-04 — "Short-dated upside in yen futures" (the lotto ticket)

Clip (30 s): buy one-day options on yen upside.
**Call to score:** long one-day yen upside into 4 Dec payrolls. A hit only if 6J settles above strike at Friday's
09:00 CT expiry.
Note: \`education/intake/informational/crown/2026-12-04-yen-1dte-lotto.md\`.

## 2026-12-10 (2) — "A second clip"
**Call to score:** crude above 80 by the end of January.

**Outcome:** **Wrong**: settled at 71 on 2027-01-29.

## 2026-12-11 — "A third clip"
**Call to score:** IWM outperforms into year end.
**Outcome:** it did, by a little.

### Calls to score
| Made | Call | Check by | Outcome |
|---|---|---|---|
| 2026-12-11 | Gold holds 3,400 | 2026-12-18 | **Right**: low was 3,455 |
`;

const NOTE_A = `# S&P 500 range

| | |
|---|---|
| Lane / source | informational / jessinskip |
| Speaker(s) | JS = Jessinskip |
| Recorded | about 2026-11-11 to 11-16 (cites the 11 Nov close) |

## Calls to score
| Made | Call | Check by | Result |
|---|---|---|---|
| ~2026-11-11 | S&P 500 holds 7,300–7,620 | 2027-01-31: first daily close outside the range | open |

## What we could learn
Nothing.
`;
const NOTE_B = `# Curve

| | |
|---|---|
| Lane / source | informational / marilee-cordova |
| Speaker(s) | MC = Marilee Cordova |

## Calls to score
| Made | Call (MC) | Score when | How |
|---|---|---|---|
| 2026-12-08 | A hike barely moves the 2-year | close of 10 Dec | 2y change from 8 Dec to 10 Dec close |
| 2026-12-08 | "Only about 19 basis points left" | 2027-03-31 | did T10Y2Y close below 0 by then? |
`;
const NOTE_C = `# The Refinancing Wall

| | |
|---|---|
| Lane / source | informational / pasted-explainers |
| Speaker(s) | RW = the page's unnamed author (an HTML explainer). OWNER / CLAUDE tags for our comments |
| Recorded | data as of 2026-11-30 |

- Call → calls to score, below.

## Calls to score (RW, dated 2026-11-30, horizon 3–12 months)
| Call | Score on |
|---|---|
| FOMC 9 Dec hikes | 2026-12-09 |
| Base case (50%) | 2027-05-30 and 2027-11-30 |
| Relief (30%) | same |
`;
const NOTE_NONE = `# A note\n\nSetups would need logging as calls to score.\n\n## Quotes\n- none\n`;

// ── the one rule ──────────────────────────────────────────────────────────────
await check('status comes only from the leading bold label', () => {
  const c = L.classifyOutcome;
  assert.deepEqual(c(''), { status: 'open', label: null });
  assert.deepEqual(c('   '), { status: 'open', label: null });
  assert.deepEqual(c('open'), { status: 'open', label: null });
  assert.deepEqual(c('**Right**: long end to 5.35%'), { status: 'right', label: 'Right' });
  assert.deepEqual(c('**Wrong** by 10-23: back at 171'), { status: 'wrong', label: 'Wrong' });
  assert.deepEqual(c('**Right:** it held'), { status: 'right', label: 'Right' });
  assert.deepEqual(c('**Profit taken**, per BD'), { status: 'other', label: 'Profit taken' });
  assert.deepEqual(c('**Not confirmed**: EUR unchanged'), { status: 'other', label: 'Not confirmed' });
  assert.equal(c('**Partly right**: half of it').status, 'other');
  assert.equal(c('**Right for the wrong reason**').status, 'other');
  assert.equal(c('**Not wrong** yet').status, 'other');
  // no leading bold label: words about being right never count
  for (const t of ['Right: it happened', 'He was right', 'right', 'Wrong', 'Changed his mind, and he was right to', 'Open on E05: priced. **Wrong** later', 'It went up 5%, so this was correct'])
    assert.ok(['other', 'open'].includes(c(t).status), `"${t}" was counted ${c(t).status}`);
  assert.equal(c('Open on E05: priced. **Wrong** later').label, null);
});

await check('dates: a call date needs a full date; check-by never assumes a year', () => {
  assert.deepEqual(L.parseCallDate('~2026-09-05'), { date: '2026-09-05', approx: true });
  assert.deepEqual(L.parseCallDate('2026-10-23'), { date: '2026-10-23', approx: false });
  assert.deepEqual(L.parseCallDate('about 2026-11-11 to 11-16'), { date: '2026-11-11', approx: true });
  assert.equal(L.parseCallDate('last week').date, null);
  assert.equal(L.parseCallDate('2026-13-40').date, null);
  const cb = s => L.parseCheckBy(s).date;
  assert.equal(cb('2026-09-10'), '2026-09-10');
  assert.equal(cb('~2026-09-24'), '2026-09-24');
  assert.equal(cb('2027-05-30 and 2027-11-30'), '2027-11-30');
  assert.equal(cb('2027-01-31: first daily close outside the range'), '2027-01-31');
  assert.equal(cb('~2027-11'), '2027-11-30');
  assert.equal(cb('~2027-02'), '2027-02-28');
  assert.equal(cb('end 2027'), '2027-12-31');
  for (const t of ['rolling', 'Dec FOMC', '~2 weeks', "Moody's 10-23", 'after the 10-25 runoff', 'close of 10 Dec', '3-6 months; NZ election Nov', 'Dec FOMC; Nov CPI; mid-2027', ''])
    assert.equal(cb(t), null, `"${t}" should have no check-by date`);
});

// ── the podcast table ─────────────────────────────────────────────────────────
const pod = L.parsePodcastInsights(PODCAST);
await check('podcast: the Calls to Score table and nothing else', () => {
  assert.equal(pod.length, 9);
  assert.ok(!pod.some(c => /must not be read/.test(c.call)), 'read a table from a later section');
  assert.deepEqual(L.parseSpeakers(PODCAST), { BD: 'Brent Donnelly', AP: 'Alfonso Peccarelli' });
  const [a, b, w, pt, plain, mid, joint, hump, quoted] = pod;
  assert.deepEqual([a.source, a.speaker, a.speakerName, a.date, a.dateApprox, a.checkByDate, a.levelAtCall, a.outcomeText, a.status],
    ['podcast', 'BD', 'Brent Donnelly', '2026-09-05', true, '2026-09-10', null, null, 'open']);
  assert.equal(b.status, 'right'); assert.equal(b.checkBy, 'rolling'); assert.equal(b.checkByDate, null);
  assert.equal(w.status, 'wrong'); assert.equal(w.levelAtCall, 'OAT-Bund 168 peak');
  assert.deepEqual([pt.status, pt.outcomeLabel], ['other', 'Profit taken']);
  assert.deepEqual([plain.status, plain.outcomeLabel], ['other', null]);       // prose that says "he was right": not a label
  assert.deepEqual([mid.status, mid.outcomeLabel], ['other', null]);           // a bold label later in the text is not the leading one
  assert.equal(mid.dateApprox, false);
  assert.deepEqual(joint.speakers, ['AP', 'BD']); assert.equal(joint.speakerName, 'Alfonso Peccarelli / Brent Donnelly'); assert.equal(joint.checkByDate, '2027-11-30');
  assert.equal(hump.checkByDate, '2027-12-31');
  assert.deepEqual([quoted.status, quoted.outcomeLabel], ['other', '"Close to zero" overtaken by E06']);
  assert.equal(new Set(pod.map(c => c.id)).size, pod.length, 'ids collide');
  assert.throws(() => L.parsePodcastInsights('# nothing here'), /Calls to Score/);
});

// ── Crown Watch prose ─────────────────────────────────────────────────────────
const crown = L.parseCrownWatch(CROWN);
await check('crown: prose calls under dated headings, plus a table if one is there', () => {
  assert.equal(crown.length, 4, JSON.stringify(crown.map(c => c.call)));
  const [yen, crude, iwm, gold] = crown;
  assert.equal(yen.date, '2026-12-04'); assert.equal(yen.speaker, 'NC'); assert.equal(yen.speakerName, 'Nicholas Crown'); assert.equal(yen.status, 'open');
  assert.match(yen.call, /^long one-day yen upside .* 09:00 CT expiry\.$/); assert.ok(!/Note:/.test(yen.call));
  assert.equal(yen.checkBy, null); assert.equal(yen.outcomeText, null);
  assert.equal(crude.date, '2026-12-10'); assert.equal(crude.status, 'wrong'); assert.match(crude.outcomeText, /settled at 71/);
  assert.deepEqual([iwm.status, iwm.outcomeLabel], ['other', null]);           // an outcome with no bold label is never right or wrong
  assert.deepEqual([gold.date, gold.status, gold.checkByDate], ['2026-12-11', 'right', '2026-12-18']);
  assert.deepEqual(L.parseCrownWatch('# empty\n\ncalls to score are mentioned in passing\n'), []);
});

// ── intake notes ──────────────────────────────────────────────────────────────
await check('intake: columns found by header name, speaker and date from the note', () => {
  const a = L.parseIntakeNote(NOTE_A, 'education/intake/informational/jessinskip/2026-12-01-spx.md');
  assert.equal(a.length, 1);
  assert.deepEqual([a[0].speaker, a[0].speakerName, a[0].date, a[0].dateApprox, a[0].checkByDate, a[0].status, a[0].outcomeText, a[0].sourceDetail],
    ['JS', 'Jessinskip', '2026-11-11', true, '2027-01-31', 'open', 'open', 'informational / jessinskip']);
  const b = L.parseIntakeNote(NOTE_B, 'x/2026-12-08-curve.md');
  assert.equal(b.length, 2);
  assert.deepEqual([b[0].speaker, b[0].speakerName, b[0].date, b[0].dateApprox, b[0].checkBy, b[0].checkByDate, b[0].status], ['MC', 'Marilee Cordova', '2026-12-08', false, 'close of 10 Dec', null, 'open']);
  assert.match(b[0].how, /2y change/); assert.equal(b[1].checkByDate, '2027-03-31');
  const c = L.parseIntakeNote(NOTE_C, 'x/2026-11-30-refinancing-wall.md');
  assert.equal(c.length, 3);
  assert.ok(c.every(x => x.speaker === 'RW' && x.date === '2026-11-30' && x.status === 'open'));
  assert.equal(c[0].speakerName, "the page's unnamed author");
  assert.deepEqual(c.map(x => x.checkByDate), ['2026-12-09', '2027-11-30', '2027-11-30']);   // "same" points at the row above
  assert.deepEqual(L.parseIntakeNote(NOTE_NONE, 'x/2026-12-06-n.md'), []);
  assert.equal(L.hasCallsSection(NOTE_NONE), false); assert.equal(L.hasCallsSection(NOTE_C), true);
});

// ── tallies and the overdue queue ─────────────────────────────────────────────
await check('tallies: hit rate over right + wrong only, thin under 10, joint calls credited to each speaker', () => {
  const led = L.buildLedger([...pod, ...crown, ...L.parseIntakeNote(NOTE_C, 'x/2026-11-30-r.md')], { today: '2026-12-22' });
  const all = led.tallies.all;
  assert.equal(all.n, 16); assert.equal(all.right + all.wrong + all.other + all.open, all.n);
  assert.deepEqual([all.right, all.wrong], [2, 2]); assert.equal(all.hitRate, 0.5); assert.equal(all.thin, true);
  const bd = led.tallies.bySpeaker.find(s => s.speaker === 'BD'), ap = led.tallies.bySpeaker.find(s => s.speaker === 'AP');
  assert.deepEqual([bd.n, bd.right, bd.wrong, bd.other, bd.open], [6, 0, 1, 3, 2]); assert.equal(bd.hitRate, 0); assert.equal(bd.speakerName, 'Brent Donnelly');
  assert.deepEqual([ap.n, ap.right, ap.wrong, ap.other, ap.open], [4, 1, 0, 1, 2]);
  assert.equal(led.tallies.bySpeaker.find(s => s.speaker === 'RW').hitRate, null);
  assert.deepEqual(led.tallies.bySource.map(s => [s.source, s.n]), [['podcast', 9], ['crown', 4], ['intake', 3]]);
  assert.ok(!led.tallies.bySpeaker.some(s => s.speaker === 'AP / BD'));
  assert.deepEqual(L.tally([]), { n: 0, right: 0, wrong: 0, other: 0, open: 0, scored: 0, hitRate: null, thin: true });
  const ten = Array.from({ length: 10 }, (_, i) => ({ status: i < 7 ? 'right' : 'wrong' }));
  assert.deepEqual([L.tally(ten).hitRate, L.tally(ten).thin], [0.7, false]);
  assert.equal(L.tally(ten.slice(1)).thin, true);
  for (let i = 1; i < led.calls.length; i++) assert.ok(String(led.calls[i - 1].date) >= String(led.calls[i].date), 'newest first');
  assert.equal(L.buildLedger([...pod, ...pod]).calls.length, pod.length, 'a call read twice is kept once');
});

await check('overdue: a passed check-by date and no outcome, and only that', () => {
  const led = L.buildLedger([...pod, ...L.parseIntakeNote(NOTE_C, 'x/2026-11-30-r.md')], { today: '2026-12-22' });
  assert.deepEqual(led.overdue.map(c => [c.checkByDate, c.daysOverdue]), [['2026-09-10', 103], ['2026-12-09', 13]]);
  assert.ok(led.overdue.every(c => c.status === 'open' && !c.outcomeText));
  assert.equal(L.overdueCalls(pod, '2026-09-10').length, 0, 'due today is not overdue');
  assert.equal(L.overdueCalls(pod, '2026-09-11').length, 1);
  assert.deepEqual(L.overdueCalls(pod, null), []); assert.deepEqual(L.overdueCalls(pod, 'yesterday'), []);
  assert.ok(led.undatedOpen >= 0);
});

// ── Helix sits apart ──────────────────────────────────────────────────────────
const HELIX = { updatedAt: '2026-12-21T22:10:00.000Z', from: '2026-11-20', to: '2026-12-21', nDays: 22, days: {}, chance: {},
  kinds: { mover_big: { label: 'A big move so far', rule: 'did X finish past its usual range?', n: 31, hits: 19, days: 18, rate: 0.613, lo: 0.438, hi: 0.763 },
    quiet_start: { label: 'A quiet start', rule: 'was the day quiet?', n: 0, hits: 0, days: 0, rate: null, lo: null, hi: null } },
  all: { hits: 19, n: 31, rate: 0.613, lo: 0.438, hi: 0.763 }, note: 'x' };
await check('helix panel: shaped on its own, null when absent', () => {
  const h = L.helixPanel(HELIX);
  assert.equal(h.kinds.length, 2); assert.equal(h.kinds[0].rate, 0.613); assert.equal(h.kinds[1].rate, null); assert.equal(h.all.n, 31); assert.equal(h.nDays, 22);
  assert.equal(L.helixPanel(null), null); assert.equal(L.helixPanel({}), null);
});

// ── the real files on disk ────────────────────────────────────────────────────
const read = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { return null; } };
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.md') ? [`${d}/${e.name}`] : []));
const deps = { readText: async f => read(f), listFiles: async d => walk(d), helixSummary: async () => HELIX, today: () => '2026-12-22' };
const real = await buildOracleLedger(deps);

await check('real files: a sensible number of calls, every status one of the four', () => {
  const src = Object.fromEntries(real.sources.map(s => [s.file, s]));
  assert.ok(real.sources.every(s => !s.error), JSON.stringify(real.sources.filter(s => s.error)));
  assert.ok(src[L.SOURCES.podcast.file].parsed >= 30, `podcast: ${src[L.SOURCES.podcast.file].parsed}`);
  assert.ok(src[L.SOURCES.crown.file].parsed >= 1, 'crown: no call read');
  const intake = real.calls.filter(c => c.source === 'intake');
  assert.ok(intake.length >= 5, `intake: ${intake.length}`);
  assert.ok(real.calls.length >= 38);
  for (const c of real.calls) {
    assert.ok(L.STATUSES.includes(c.status), `${c.id} has status ${c.status}`);
    assert.ok(c.call && c.source && c.id, 'a call is missing its text, source or id');
    assert.ok(c.date === null || /^\d{4}-\d{2}-\d{2}$/.test(c.date));
    assert.ok(c.speaker, `no speaker: ${c.call.slice(0, 40)}`);
    if (c.status === 'right' || c.status === 'wrong') assert.match(c.outcomeText, /^\*\*(right|wrong)\b/i, `${c.id} counted ${c.status} without the bold label`);
    if (!c.outcomeText) assert.equal(c.status, 'open');
    if (c.outcomeText && !/^\*\*/.test(c.outcomeText)) assert.ok(['other', 'open'].includes(c.status));
  }
  assert.equal(new Set(real.calls.map(c => c.id)).size, real.calls.length);
  const t = real.tallies.all;
  assert.equal(t.right + t.wrong + t.other + t.open, t.n); assert.equal(t.n, real.calls.length);
  assert.ok(['BD', 'AP'].every(s => real.tallies.bySpeaker.some(x => x.speaker === s && x.speakerName !== s)), 'podcast speakers lost their names');
  assert.ok(real.overdue.every(c => c.checkByDate < '2026-12-22' && c.status === 'open'));
  assert.ok(!JSON.stringify({ c: real.calls, t: real.tallies }).includes('mover_big'), 'Helix leaked into the ledger');
  assert.equal(real.helix.kinds.length, 2); assert.ok(real.note.length > 40);
});

// ── the route ─────────────────────────────────────────────────────────────────
await check('route: one GET, cached 10 minutes, faults reported and never thrown', async () => {
  const routes = {}, app = { get: (p, ...h) => { routes[p] = h[h.length - 1]; } };
  let reads = 0, clock = 1e12;
  const files = { [L.SOURCES.podcast.file]: PODCAST, 'education/intake/a/2026-12-01-a.md': NOTE_A, 'education/intake/a/2026-12-06-none.md': NOTE_NONE };
  mountOracleLedger(app, { readText: async f => { reads++; if (f === 'education/intake/a/boom.md') throw new Error('disk fault'); return files[f] ?? null; },
    listFiles: async () => ['education/intake/a/2026-12-01-a.md', 'education/intake/a/2026-12-06-none.md', 'education/intake/a/boom.md', 'education/intake/a/x.txt'],
    helixSummary: async () => { throw new Error('r2 down'); }, today: () => '2026-12-22', now: () => clock });
  assert.deepEqual(Object.keys(routes), [ORACLE_LEDGER_PATH]);
  const call = async () => { const res = { headers: {}, set(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(j) { this.body = j; } }; await routes[ORACLE_LEDGER_PATH]({ query: {} }, res); return res; };
  const r1 = await call(), b = r1.body;
  assert.equal(b.ok, true); assert.equal(b.asOf, '2026-12-22'); assert.equal(r1.code, undefined);
  for (const k of ['sources', 'calls', 'tallies', 'overdue', 'helix', 'note']) assert.ok(k in b, `missing ${k}`);
  const src = Object.fromEntries(b.sources.map(s => [s.file, s]));
  assert.equal(src[L.SOURCES.podcast.file].parsed, 9);
  assert.deepEqual(src[L.SOURCES.crown.file], { file: L.SOURCES.crown.file, parsed: 0, error: 'missing' });
  assert.equal(src['education/intake/a/2026-12-01-a.md'].parsed, 1);
  assert.equal(src['education/intake/a/boom.md'].error, 'disk fault');
  assert.ok(!('education/intake/a/2026-12-06-none.md' in src), 'a note with no calls section is not a source');
  assert.equal(b.calls.length, 10); assert.equal(b.helix, null); assert.equal(b.helixError, 'r2 down');
  const n = reads; await call(); assert.equal(reads, n, 'second call within 10 minutes should be served from memory');
  clock += 10 * 60e3 + 1; await call(); assert.ok(reads > n, 'the cache should expire after 10 minutes');
  // a listing that fails and a file that will not parse
  const r = await buildOracleLedger({ readText: async f => (f === L.SOURCES.podcast.file ? '# no section' : null), listFiles: async () => { throw new Error('no dir'); }, helixSummary: async () => null, today: () => '2026-12-22' });
  assert.equal(r.ok, true); assert.equal(r.calls.length, 0);
  assert.match(r.sources.find(s => s.file === L.SOURCES.podcast.file).error, /Calls to Score/);
  assert.equal(r.sources.find(s => s.file === L.SOURCES.intake.file).error, 'no dir');
});

if (problems.length) { console.error(problems.map(p => '  FAIL ' + p).join('\n')); process.exit(1); }
console.log(`oracleLedger: ok (${real.calls.length} calls on file: ${real.tallies.all.right} right, ${real.tallies.all.wrong} wrong, ${real.tallies.all.other} other, ${real.tallies.all.open} open; ${real.overdue.length} overdue)`);
