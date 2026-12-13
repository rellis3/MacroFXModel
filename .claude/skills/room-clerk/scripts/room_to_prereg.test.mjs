// node .claude/skills/room-clerk/scripts/room_to_prereg.test.mjs
// The room clerk's builders on a fixture room (no network): the three input shapes, the draft's header and eight sections, the
// register row and where it lands, the CLI's exit codes. Plain node assert.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normaliseRoom, buildPrereg, registerRow, insertRegisterRow, slugify, stemOf, preregPath, isSlug, cellsOf, numbersInRoom, horizonDays, powerFor, claimQuestion, TODO } from './room_to_prereg.mjs';

const SCRIPT = fileURLToPath(new URL('./room_to_prereg.mjs', import.meta.url));
const ID = 'room-2026-11-14-abcd12';

// ── fixture: a raw case with a room block, two rounds, two Head reviews ──────────────────────────────────────────
const brief = { title: 'GEX distance and next-day NQ range', kind: 'test', hypothesis: 'When NQ closes far from zero gamma, the next day\'s range is wider than the range lines expect.',
  restated: 'Distance to the zero-gamma strike at the close as a condition on tomorrow\'s realised range.', mechanism: 'Dealers short gamma hedge with the move, so far from zero gamma the hedging amplifies range.',
  question: 'Does the close-to-zero-gamma distance predict next-day NQ range beyond the range lines?',
  target: { series: 'nq_range_hl', unknownSeries: '', label: 'NQ next-day high-low range', note: '' },
  variables: [{ name: 'Zero-gamma distance', construction: 'close minus zero-gamma strike, in points', components: ['nq_close', 'gex_zero_gamma'], unknownComponents: [], transform: 'divide by the day\'s sigma', role: 'leader' },
    { name: 'Range line width', construction: 'the desk\'s 75% range band', components: ['nq_range75'], unknownComponents: ['nq_range95_missing'], transform: '', role: 'control' }],
  missing: [{ what: 'intraday GEX by strike before 2023', suggestedSource: 'CBOE open-interest files' }], assumptions: ['the zero-gamma strike is known at the close'], searchTerms: ['gamma', 'range'] };
const dataCheck = { applicable: true, allHave: false, quickTestReady: false, target: { id: 'nq_range_hl', have: true, label: 'NQ HL range' },
  variables: [{ name: 'Zero-gamma distance', role: 'leader', components: [{ id: 'nq_close', have: true, label: 'NQ close' }, { id: 'gex_zero_gamma', have: false, label: null }], unknown: [], derived: true },
    { name: 'Range line width', role: 'control', components: [{ id: 'nq_range75', have: true, label: 'NQ 75% band' }], unknown: ['nq_range95_missing'], derived: false }],
  unknown: ['nq_range95_missing'], derivedLeaders: ['Zero-gamma distance'], notes: ['series not in the catalogue: nq_range95_missing', 'Zero-gamma distance must be built from its parts first'] };
const plan = { title: 'Zero-gamma distance vs next-day NQ range', variable: 'distance from the close to the zero-gamma strike, in day-sigmas', condition: 'in the top decile of its own last 6 months',
  universe: 'NQ, ES', horizons: '1, 5 and 20 sessions', benchmark: 'the desk range lines (75% band) on the same days', placebo: 'the same distance measured against a random strike', feeds: ['CBOE GEX', 'OANDA M1'],
  killIf: 'the top-decile range is not wider than the band in both halves', builds: ['quant-zg-distance', 'flow-dealer-hedge'] };
const fixture = { id: ID, title: brief.title, question: `${brief.title}\nIn one line: ${brief.hypothesis}`, origin: 'owner', date: '2026-11-14', createdAt: '2026-11-14T10:00:00.000Z', updatedAt: '2026-11-15T09:00:00.000Z', status: 'open',
  rounds: [
    { n: 1, at: '2026-11-14T10:05:00.000Z', owner: null, answers: {
      quant: { headline: 'Build the distance in sigmas; n = 240 sessions since 2023 is thin', reply: 'With about 240 sessions the top decile is 24 days. We found nothing yet because nothing has run.', proposals: ['quant-zg-distance'] },
      macro: { headline: 'Condition on the vol regime too', reply: 'Range is mostly vol level; control it first.', proposals: [] },
      flow: { headline: 'Dealer hedging is the mechanism', reply: 'Short gamma far from zero amplifies moves.', proposals: ['flow-dealer-hedge'] } } },
    { n: 2, at: '2026-11-14T11:00:00.000Z', owner: 'Can we use the range lines as the benchmark?', answers: {
      quant: { headline: 'Yes, the 75% band is the right benchmark', reply: 'Compare realised range to the band on the same days.', proposals: [] },
      flow: { headline: 'Keep ES as the second instrument', reply: 'ES has a deeper book; if it fails there the mechanism is wrong.', proposals: [] } } } ],
  reviews: [
    { n: 1, at: '2026-11-14T10:30:00.000Z', afterRound: 1, headline: 'A fair idea with a thin sample', agree: ['the distance in sigmas is the variable'], disagree: [], alreadyKnown: [], questionsForOwner: [], nextStep: 'quick-test', nextStepWhy: 'see if anything shows', plan: { title: 'first look', variable: 'distance', condition: '', universe: 'NQ', horizons: '1', benchmark: 'unconditional range', placebo: '', feeds: [], killIf: '', builds: [] } },
    { n: 2, at: '2026-11-14T11:30:00.000Z', afterRound: 2, headline: 'Register it: the variable, condition and benchmark are fixed', agree: ['the 75% band is the benchmark', 'ES is the second instrument'],
      disagree: [{ issue: 'whether the vol regime must be controlled first', positions: { quant: 'no, the band already carries vol', macro: 'yes' }, side: 'macro', why: 'the band is a forecast, not the realised vol level' }],
      alreadyKnown: [{ ref: 'gex-range', says: 'GEX level vs range is about +0.15 after return controls' }], questionsForOwner: ['Is the zero-gamma strike stored at the close or at 16:00?'],
      nextStep: 'preregister', nextStepWhy: 'a pass would change what the range page says on far-from-zero-gamma days; a null closes the distance variant of gex-range', plan } ],
  room: { v: 1, brief, dataCheck, ownerText: 'Does distance to zero gamma matter for tomorrow\'s range?', shape: 'regime',
    onFile: [{ id: 'gex-range', verdict: 'validated', claim: 'Dealer gamma level predicts next-day range (controlled +0.15)', use: 'range page' }, { id: 'zero-gamma-distance', verdict: 'underpowered', claim: 'Distance to zero gamma vs NQ range, 2024 only', use: '' }],
    library: { ids: ['p1'], papers: [{ id: 'p1', title: 'Dealer gamma and intraday volatility', year: 2021 }] }, reading: null, suggested: [], guests: ['skeptic'], benched: [], fromCard: 'gex#Q3',
    power: { n: 1200, from: '2021-11-01', to: '2026-08-21', held: ['nq_close', 'nq_range75'], missing: ['gex_zero_gamma'], rows: [{ h: 1, nEff: 1200, mde: 0.08, nTail: 120, mdeTail: 0.26 }, { h: 5, nEff: 240, mde: 0.18, nTail: 24, mdeTail: 0.57 }, { h: 20, nEff: 60, mde: 0.36, nTail: 6, mdeTail: 1.14 }],
      text: 'Power clerk (code, no model): 2 of 3 series held; the shortest is nq_range75 with 1,200 daily points. These are ceilings on what a test could see, not results.' },
    talk: [{ id: 't1-1', who: 'skeptic', at: '2026-11-14T10:40:00.000Z', pass: false, replyTo: 'quant', text: 'Twenty-four top-decile days cannot tell a 0.2 sigma effect from noise.' }, { id: 't2-1', who: 'macro', at: '2026-11-14T10:41:00.000Z', pass: true, replyTo: '', text: '' }] } };

/** The room view (GET /api/research-room?id=) built the way js/researchRoom.js timeline() lays it out. */
function viewOf(c) {
  const r = c.room, tl = [{ key: 'q', at: c.createdAt, who: 'owner', kind: 'owner', text: r.ownerText }, { key: 'brief', at: c.createdAt, who: 'translator', kind: 'brief', brief: r.brief, dataCheck: r.dataCheck },
    { key: 'onfile', at: c.createdAt, who: 'onfile', kind: 'onfile', entries: r.onFile }, { key: 'library', at: c.createdAt, who: 'librarian', kind: 'library', papers: r.library.papers }];
  for (const rd of c.rounds) {
    tl.push({ key: `r${rd.n}-s`, at: rd.at, who: 'system', kind: 'system', text: `Round ${rd.n}` });
    for (const [lens, a] of Object.entries(rd.answers)) tl.push({ key: `r${rd.n}-${lens}`, at: rd.at, who: lens, kind: 'answer', round: rd.n, headline: a.headline, text: a.reply, questions: [], proposals: [] });
    for (const rv of c.reviews.filter(x => x.afterRound === rd.n)) tl.push({ key: `h${rv.n}`, at: rv.at, who: 'head', kind: 'head', headline: rv.headline, agree: rv.agree, disagree: rv.disagree.map(d => d.issue), nextStep: rv.nextStep, nextStepWhy: rv.nextStepWhy, plan: rv.plan });
  }
  for (const t of r.talk) tl.push({ key: t.id, at: t.at, who: t.who, kind: 'talk', text: t.pass ? '' : t.text, pass: t.pass, replyTo: t.replyTo, error: null });
  return { ok: true, label: 'proposals and reviews, not results', id: c.id, title: c.title, status: c.status, question: c.question, room: r, timeline: tl, stages: [], seats: [], waiting: {}, job: null, plan: null };
}
/** One row of GET /api/research-shared/rooms, as server.js builds it. */
const sharedOf = c => { const rv = c.reviews.at(-1); return { id: c.id, title: c.title, status: c.status, updatedAt: c.updatedAt, isRoom: true, question: c.question, rounds: c.rounds.length,
  head: { headline: rv.headline, nextStep: rv.nextStep, why: rv.nextStepWhy, plan: rv.plan }, remarks: c.room.talk.filter(t => !t.pass).map(t => ({ who: t.who, text: t.text })) }; };

const OPTS = { branch: 'claude/test-branch', date: '2026-12-13' };
const section = (text, n) => { const m = text.split(/^## /m).find(s => s.startsWith(`${n}. `)); assert.ok(m, `section ${n} present`); return m; };

// ── naming ──────────────────────────────────────────────────────────────────────────────────────────────────────
assert.equal(slugify('Zero-gamma distance vs next-day NQ range'), 'zero-gamma-distance-next-day-nq');
assert.equal(slugify('Does the GEX distance predict range?'), 'gex-distance-predict-range');
assert.ok(isSlug('zero-gamma-distance') && !isSlug('Zero_Gamma') && !isSlug('a--b'));
assert.equal(stemOf('zero-gamma-distance'), 'ZERO_GAMMA_DISTANCE');
assert.equal(preregPath('zero-gamma-distance'), 'forge/ZERO_GAMMA_DISTANCE_PREREG.md');
assert.equal(horizonDays('5 sessions'), 5); assert.equal(horizonDays('1 week'), 5); assert.equal(horizonDays('1 month'), 21); assert.equal(horizonDays('next day'), null);

// ── the raw case ────────────────────────────────────────────────────────────────────────────────────────────────
const room = normaliseRoom(fixture);
assert.equal(room.source, 'case'); assert.equal(room.rounds.length, 2); assert.equal(room.reviews.length, 2); assert.equal(room.talk.length, 1, 'passes are dropped');
assert.equal(room.reviews[1].plan.horizons, '1, 5 and 20 sessions'); assert.equal(room.reviews[1].disagree[0].side, 'macro'); assert.equal(room.fromCard, 'gex#Q3'); assert.ok(room.power);
assert.equal(claimQuestion(room), brief.question);
assert.deepEqual(cellsOf(room.reviews[1].plan).horizons, ['1', '5', '20 sessions']);
assert.equal(cellsOf(room.reviews[1].plan).scored, 3);
assert.ok(cellsOf(room.reviews[1].plan).note.includes('3 horizons × 1 condition = 3 scored cells') && cellsOf(room.reviews[1].plan).note.includes('2 instruments'));
assert.ok(numbersInRoom(room).some(x => x.n === 240 && x.who === 'Quant'), 'n = 240 found in the quant reply');
assert.equal(powerFor(room.power, '5 sessions').nEff, 240); assert.equal(powerFor(room.power, '20 sessions').mdeTail, 1.14); assert.equal(powerFor(room.power, '7d'), null);

const d = buildPrereg(room, OPTS);
assert.equal(d.slug, 'zero-gamma-distance-next-day-nq'); assert.equal(d.path, 'forge/ZERO_GAMMA_DISTANCE_NEXT_DAY_NQ_PREREG.md');
const T = d.text;
assert.ok(T.startsWith(`# ${d.slug} — ${brief.question}`), 'title: slug and the claim as a question');
assert.ok(T.includes('**Pre-registered 2026-12-13, before any outcome was computed.**'));
for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) section(T, n);
// header block
assert.ok(T.includes(`| ID / ledger id | \`${d.slug}\` |`));
assert.ok(T.includes(`| Room | research.html#room=${ID} (room \`${ID}\`, Head review 2 after round 2, opened from agenda card \`gex#Q3\`) |`), 'the room row points back at the room');
assert.ok(T.includes('| Branch | `claude/test-branch` |') && T.includes(`| Register row | \`plans/RESEARCH_REGISTER.md\` → \`${d.slug}\` |`));
assert.ok(T.includes('| Seed | `20261213`'));
assert.ok(/\| Data \| instruments NQ, ES; bar type <TODO>; window <TODO> → 2026-08-21 \(lockbox cut/.test(T), 'data row: universe, lockbox cut');
assert.ok(T.includes('feeds: CBOE GEX, OANDA M1') && T.includes('catalogue series: nq_close, gex_zero_gamma (missing), nq_range75'));
assert.ok(T.includes(`| Scripts / outputs | \`scripts/${d.slug}/\` → \`analysis/output/${d.slug}/\` |`));
// §1 claim
const s1 = section(T, 1);
assert.ok(s1.includes(`research room \`${ID}\``) && s1.includes('2 rounds, Head review after round 2'));
assert.ok(s1.includes(`In the brief's words: "${brief.hypothesis}"`) && s1.includes(`Mechanism offered: ${brief.mechanism}`) && s1.includes('The Head\'s reading: Register it'));
// §2 why not settled: on-file entries, the Head's alreadyKnown / agree / disagree, the evidence_map command
const s2 = section(T, 2);
assert.ok(s2.includes('- `gex-range` [validated]: Dealer gamma level predicts next-day range (controlled +0.15). Why this is a different question: <TODO>'));
assert.ok(s2.includes('- `zero-gamma-distance` [underpowered]:'));
assert.ok(s2.includes('- gex-range: GEX level vs range is about +0.15 after return controls'));
assert.ok(s2.includes('- the 75% band is the benchmark') && s2.includes('- whether the vol regime must be controlled first (sided with Macro): the band is a forecast'));
assert.ok(s2.includes('evidence_map.mjs zero gamma distance next'));
// §3 definitions from the plan and the brief's variables
const s3 = section(T, 3);
assert.ok(s3.includes('build: distance from the close to the zero-gamma strike, in day-sigmas. Condition: in the top decile of its own last 6 months.'));
assert.ok(s3.includes('Horizon family from the plan: 1, 5 and 20 sessions') && s3.includes('- **Instruments** — NQ, ES;'));
assert.ok(s3.includes('benchmark: the desk range lines (75% band) on the same days. Placebo: the same distance measured against a random strike.'));
assert.ok(s3.includes('- **Data feeds** — CBOE GEX, OANDA M1') && s3.includes('- **Builds on proposals** — quant-zg-distance, flow-dealer-hedge'));
assert.ok(s3.includes('| Zero-gamma distance | leader | close minus zero-gamma strike, in points; divide by the day\'s sigma | `nq_close` have, `gex_zero_gamma` MISSING |'));
assert.ok(s3.includes('| Range line width | control |') && s3.includes('`nq_range95_missing` not in catalogue'));
assert.ok(s3.includes('Target (predicted): NQ next-day high-low range (`nq_range_hl`, have)'));
assert.ok(s3.includes('- intraday GEX by strike before 2023 (suggested source: CBOE open-interest files)') && s3.includes('- the zero-gamma strike is known at the close'));
assert.ok(s3.includes('2026-08-21'), 'sample ends at the lockbox cut');
// §4 hypotheses: the question from the plan, the gate with the kill condition, the mirror as TODO
const s4 = section(T, 4);
assert.ok(s4.includes('| a | Does distance from the close to the zero-gamma strike, in day-sigmas, when in the top decile of its own last 6 months, beat the desk range lines (75% band) on the same days over 1, 5 and 20 sessions? | **<TODO>**'));
assert.ok(s4.includes('| b | the same at horizon 5 |') && s4.includes('| c | the same at horizon 20 sessions |'));
assert.ok(s4.includes('**THE GATE** — <TODO>') && s4.includes('The Head\'s kill condition: the top-decile range is not wider than the band in both halves'));
assert.ok(s4.includes('**THE MIRROR** — <TODO>') && s4.includes('is a control, not the mirror'));
// §5 power: one row per cell, the power clerk's n and ceiling pre-filled, the counts given in the room
const s5 = section(T, 5);
assert.ok(s5.includes('| 1 · in the top decile of its own last 6 months | <TODO> (power clerk: ~120 on a 10% extreme, before de-clustering) | <TODO> | <TODO> | <TODO> (power clerk ceiling: 0.26 sd) | <TODO> | POWERED / UNDERPOWERED |'));
assert.ok(s5.includes('| 5 · in the top decile') && s5.includes('~24 on a 10% extreme') && s5.includes('ceiling: 0.57 sd'));
assert.ok(s5.includes('- Quant: 240 sessions —'), 'the count a researcher gave is listed');
assert.ok(s5.includes('Power clerk (code, when the room opened): Power clerk (code, no model): 2 of 3 series held'));
// §6 multiplicity: the cell count and the corrections
const s6 = section(T, 6);
assert.ok(s6.includes('3 horizons × 1 condition = 3 scored cells; 2 instruments reported separately (6 cells if each instrument is scored on its own)'));
assert.ok(s6.includes('Holm at α = 0.05') && s6.includes('per instrument (NQ, ES): Benjamini–Hochberg at q = 0.10') && s6.includes('|t| ≥ 3'));
assert.ok(!s6.includes('one scored cell: no correction needed'));
// §7 not tested: the Head's disagree and the skeptic's remark
const s7 = section(T, 7);
assert.ok(s7.includes('- Not settled here: whether the vol regime must be controlled first (the band is a forecast, not the realised vol level)'));
assert.ok(s7.includes('- The skeptic\'s remark, left open: Twenty-four top-decile days cannot tell a 0.2 sigma effect from noise.'));
// §8 what each verdict changes: the Head's why, then TODOs
const s8 = section(T, 8);
assert.ok(s8.includes('The Head on why this is worth running: a pass would change what the range page says'));
assert.ok(s8.includes(`- **Pass** → ledger entry \`${d.slug}\` (validated)`) && s8.includes('- **Null** →') && s8.includes('Missing data named in the brief: intraday GEX by strike before 2023'));
// house rules: nothing stated as a result; result wording copied from the room is flagged; TODOs remain for the session
assert.ok(T.includes('Nothing here is a result'));
assert.ok(!/\b(VALIDATED|NULL)\b/.test(T.replace(/POWERED \/ UNDERPOWERED/g, '')), 'no verdict word stated as an outcome');
assert.ok((T.match(/<TODO>/g) ?? []).length >= 20, 'the draft leaves the judgement calls to the session');
assert.ok(d.notes.some(n => n.includes('questions for the owner')), 'the Head\'s open question is carried as a clerk note');
assert.ok(!d.notes.some(n => n.includes('not preregister')), 'nextStep preregister raises no note');
assert.ok(T.includes('## RESULTS — run <TODO>') && T.includes('## Amendments'), 'the results and amendments placeholders are there');
// a chosen slug and a bad slug
assert.equal(buildPrereg(room, { ...OPTS, slug: 'zg-distance' }).path, 'forge/ZG_DISTANCE_PREREG.md');
assert.throws(() => buildPrereg(room, { ...OPTS, slug: 'ZG Distance' }), /lower-kebab/);
// a room with no Head review yet
const noHead = buildPrereg(normaliseRoom({ ...fixture, reviews: [] }), OPTS);
assert.ok(noHead.notes.some(n => n.includes('has not reviewed this room')) && noHead.text.includes('no Head review yet'));
// a room whose Head said quick-test, not preregister
const earlier = buildPrereg(normaliseRoom({ ...fixture, reviews: fixture.reviews.slice(0, 1) }), OPTS);
assert.ok(earlier.notes.some(n => n.includes('"quick-test", not preregister or architect')));
assert.ok(earlier.text.includes('one scored cell: no correction needed'), 'one horizon, no condition: one cell');
// result wording in the room is flagged, never repeated as a result
const loud = buildPrereg(normaliseRoom({ ...fixture, reviews: [{ ...fixture.reviews[1], headline: 'We found the test shows an edge' }] }), OPTS);
assert.ok(loud.text.includes('result wording in the room: "We found"'));

// ── the room view (timeline) ────────────────────────────────────────────────────────────────────────────────────
const view = normaliseRoom(viewOf(fixture));
assert.equal(view.source, 'view'); assert.equal(view.rounds.length, 2); assert.equal(view.reviews.length, 2); assert.equal(view.reviews[1].afterRound, 2);
assert.equal(view.reviews[1].plan.benchmark, plan.benchmark); assert.equal(view.reviews[1].disagree[0].issue, 'whether the vol regime must be controlled first'); assert.equal(view.reviews[1].disagree[0].why, '');
assert.equal(view.brief.hypothesis, brief.hypothesis); assert.equal(view.onFile.length, 2); assert.equal(view.talk.length, 1); assert.ok(view.power, 'the room block comes with the view');
assert.ok(view.gaps.some(g => g.includes('issue titles only')));
const dv = buildPrereg(view, OPTS);
assert.equal(dv.slug, d.slug);
assert.ok(dv.text.includes('- Not settled here: whether the vol regime must be controlled first') && dv.text.includes('| Zero-gamma distance | leader |'));
assert.ok(dv.text.includes('2 rounds, Head review after round 2'));

// ── one row of the shared list ──────────────────────────────────────────────────────────────────────────────────
const shared = normaliseRoom(sharedOf(fixture));
assert.equal(shared.source, 'shared'); assert.equal(shared.rounds.length, 2); assert.equal(shared.reviews.length, 1); assert.equal(shared.reviews[0].plan.universe, 'NQ, ES');
assert.equal(shared.reviews[0].nextStepWhy, fixture.reviews[1].nextStepWhy); assert.equal(shared.brief, null); assert.equal(shared.onFile.length, 0); assert.equal(shared.talk.length, 1);
assert.ok(shared.gaps.some(g => g.includes('/api/research-shared/rooms')) && shared.gaps.some(g => g.includes('--from-json')));
const ds = buildPrereg(shared, OPTS);
assert.equal(ds.slug, d.slug, 'the slug comes from the plan title, so it is the same from every source');
assert.ok(ds.text.includes('<TODO> nearest Evidence Book entries (the room carried no on-file list)'));
assert.ok(ds.text.includes('The skeptic\'s remark, left open') && ds.text.includes('build: distance from the close to the zero-gamma strike'));
assert.ok(ds.text.includes(`# ${d.slug} — ${plan.title} ${TODO}`), 'no brief and no question mark: the plan title with a TODO');
assert.ok(ds.text.includes('(phrase the claim as a question)'));
assert.throws(() => normaliseRoom({ id: 'x', foo: 1 }), /unknown room shape/);
assert.throws(() => normaliseRoom({ rounds: [], reviews: [] }), /no id/);

// ── the register row and where it lands ─────────────────────────────────────────────────────────────────────────
const row = registerRow(room, { slug: d.slug, ...OPTS });
assert.equal(row, `| ${d.slug} | ${brief.question} | CLAIMED | claude/test-branch | 2026-12-13 | \`forge/ZERO_GAMMA_DISTANCE_NEXT_DAY_NQ_PREREG.md\` (draft) | — | — | write the prereg from the room clerk draft (room ${ID}) |`);
assert.equal(row.split('|').length, 11, 'nine cells');
const piped = registerRow(normaliseRoom({ ...fixture, room: { ...fixture.room, brief: { ...brief, question: 'a | b?' } } }), { slug: 'x-y', ...OPTS });
assert.ok(piped.includes('| a / b? |'), 'no pipe inside a cell');
const REG = ['# Research register', '', '## Active', '', '| ID | Question | Status | Branch | Updated | Prereg | Results | Ledger | Next |', '|---|---|---|---|---|---|---|---|---|',
  '| first | q | BANKED | main | 2026-12-01 | — | — | — | — |', '| second | q | RUNNING | main | 2026-12-02 | — | — | — | — |', '', '## Done', '', '| ID | Question | Status | Branch | Updated | Prereg | Results | Ledger | Next |', '|---|---|---|---|---|---|---|---|---|', '| old | q | BANKED | main | 2026-11-01 | — | — | — | — |', ''].join('\n');
const out = insertRegisterRow(REG, row, d.slug).split('\n');
assert.equal(out[8], row, 'the new row is the last row of the Active table'); assert.equal(out[9], ''); assert.equal(out[10], '## Done'); assert.equal(out.length, REG.split('\n').length + 1);
assert.throws(() => insertRegisterRow(out.join('\n'), row, d.slug), /already has a row/);
assert.throws(() => insertRegisterRow('# nothing\n', row, d.slug), /no "## Active"/);

// ── the CLI: --from-json, --dry-run, the file is written once (exit 2 the second time), --register appends the row ─
const tmp = mkdtempSync(join(tmpdir(), 'room-clerk-'));
mkdirSync(join(tmp, 'plans')); writeFileSync(join(tmp, 'plans/RESEARCH_REGISTER.md'), REG);
const fx = join(tmp, 'room.json'); writeFileSync(fx, JSON.stringify(viewOf(fixture)));
const run = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: 'utf8' });
const usage = run(); assert.equal(usage.status, 1); assert.ok(usage.stderr.includes('usage:'));
const dry = run('--from-json', fx, '--root', tmp, '--branch', 'claude/test-branch', '--date', '2026-12-13', '--dry-run');
assert.equal(dry.status, 0, dry.stderr); assert.ok(dry.stdout.includes('## 6. Multiplicity') && dry.stdout.includes(`--- register row ---\n${row}`));
assert.ok(!existsSync(join(tmp, 'forge')), 'dry run writes nothing');
const first = run('--from-json', fx, '--root', tmp, '--branch', 'claude/test-branch', '--date', '2026-12-13', '--register');
assert.equal(first.status, 0, first.stderr);
assert.ok(first.stdout.includes('wrote ') && first.stdout.includes('3 scored cells') && first.stdout.includes('appended CLAIMED row'));
assert.ok(existsSync(join(tmp, 'forge/ZERO_GAMMA_DISTANCE_NEXT_DAY_NQ_PREREG.md')));
assert.equal(readFileSync(join(tmp, 'forge/ZERO_GAMMA_DISTANCE_NEXT_DAY_NQ_PREREG.md'), 'utf8'), dv.text);
assert.ok(readFileSync(join(tmp, 'plans/RESEARCH_REGISTER.md'), 'utf8').split('\n')[8] === row);
const second = run('--from-json', fx, '--root', tmp, '--branch', 'claude/test-branch', '--date', '2026-12-13');
assert.equal(second.status, 2, 'an existing prereg is never overwritten'); assert.ok(second.stderr.includes('exists: not overwritten'));
const dup = run('--from-json', fx, '--root', tmp, '--branch', 'claude/test-branch', '--date', '2026-12-13', '--out', 'forge/OTHER_PREREG.md', '--register');
assert.equal(dup.status, 3, 'a second register row for the same slug is refused'); assert.ok(dup.stderr.includes('already has a row'));
const noToken = spawnSync(process.execPath, [SCRIPT, ID, '--root', tmp], { encoding: 'utf8', env: { ...process.env, RESEARCH_READ_TOKEN: '', ROE_PUSH_TOKEN: '' } });
assert.equal(noToken.status, 1); assert.ok(noToken.stderr.includes('No token') && noToken.stderr.includes('--from-json'));

console.log('room_to_prereg: all tests passed');
