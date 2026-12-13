// Confirmation stage (js/forwardRecord.js): which validated results have been re-tested on data they never saw.
// Run: node js/forwardRecord.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as F from './forwardRecord.js';
import { parseRegister } from './researchHub.js';
import { DESK_EVIDENCE } from './deskEvidence.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TODAY = '2026-12-13';

const ev = [
  { id: 'alpha-rule', verdict: 'validated', date: '2026-12-01', claim: 'A widens B on event days.' },
  { id: 'beta-rule', verdict: 'validated', date: '2026-06-01', claim: 'B leads C by two days.' },
  { id: 'gamma-rule', verdict: 'validated', date: '2026-09-01', claim: 'C pins to the level.' },
  { id: 'gamma-rule-forward', verdict: 'null', date: '2026-12-05', claim: 'Forward record for gamma-rule.' },
  { id: 'delta-rule', verdict: 'validated', date: '2026-05-01', claim: 'D holds its line.' },
  { id: 'eps-rule', verdict: 'null', date: '2026-07-01', claim: 'E does nothing.' },
  { id: 'line-system-forward-record', verdict: 'validated', date: '2026-12-09', claim: 'Forward only: the 8-line system scored on new sessions.' },
];
const rows = [
  { id: 'delta-rule-forward', status: 'FORWARD', question: 'Forward only: does delta-rule hold on new sessions?', due: '2027-03-01', ledger: '—' },
  { id: 'beta-forward-watch', status: 'FORWARD', question: 'Forward only (sessions from 2026-06): does beta-rule still lead?', due: '2026-12-01', ledger: 'beta-rule' },
  { id: 'alpha-rule-rerun', status: 'RE-RUN', question: 'alpha-rule re-run after the costs fix', due: null, ledger: 'alpha-rule' },
];

test('a validated result with no forward record is a gap; one in its first month is still open', () => {
  const s = F.confirmationStatus(ev, rows, { today: TODAY });
  const by = Object.fromEntries(s.map(x => [x.id, x]));
  assert.equal(by['alpha-rule'].state, 'open', 'banked 12 days ago: still in time to open the record');
  assert.equal(by['alpha-rule'].openBy, '2026-12-31');
  assert.equal(by['beta-rule'].state, 'due', 'its FORWARD row names it and the score date has arrived');
  assert.equal(by['gamma-rule'].state, 'confirmed', 'its forward record is banked in the Evidence Book');
  assert.equal(by['delta-rule'].state, 'waiting', 'the row exists, the data is still coming in');
  assert.ok(!by['eps-rule'], 'only validated results need confirming');
  assert.ok(!by['line-system-forward-record'], 'a forward record does not need a forward record of its own');
  // a RE-RUN row is not a forward record: the same sample re-scored is not new data
  assert.equal(F.forwardRowsFor('alpha-rule', rows).length, 0);
  assert.deepEqual(F.confirmationGaps(ev, rows, { today: TODAY }).map(g => g.id), ['alpha-rule']);
  const old = F.confirmationStatus([{ id: 'stale-rule', verdict: 'validated', date: '2026-01-01', claim: 'x' }], [], { today: TODAY });
  assert.equal(old[0].state, 'none'); assert.equal(old[0].age, 346);
});

test('the summary counts every stage and never reads as a tick', () => {
  const sum = F.confirmationSummary(ev, rows, { today: TODAY });
  assert.deepEqual({ validated: sum.validated, confirmed: sum.confirmed, due: sum.due, waiting: sum.waiting, gaps: sum.gaps }, { validated: 4, confirmed: 1, due: 1, waiting: 1, gaps: 1 });
  assert.match(sum.text, /4 validated · 1 confirmed forward · 1 waiting · 1 due to score · 1 with no forward record/);
  assert.equal(F.confirmationSummary([], []).text, 'no validated results');
});

test('the drafted row parses back as a FORWARD row with the score date the hub reads', () => {
  const row = F.forwardRow({ id: 'alpha-rule', verdict: 'validated', date: '2026-12-01', claim: 'A widens B on event days.' }, { today: TODAY, branch: 'claude/x' });
  const md = `| ID | Question | Status | Branch | Updated | Prereg | Results | Ledger | Next |\n|---|---|---|---|---|---|---|---|---|\n${row}\n`;
  const [parsed] = parseRegister(md);
  assert.equal(parsed.id, 'alpha-rule-forward');
  assert.equal(parsed.status, 'FORWARD');
  assert.equal(parsed.due, '2027-04-13', '120 days of new sessions, scored the day after');
  assert.match(parsed.question, /^Forward only \(sessions 2026-12-13 -> 2027-04-12\)/);
  assert.match(parsed.question, /the discovery sample is the control/);
  assert.match(parsed.prereg, /ALPHA_RULE_FORWARD_PREREG\.md/);
  const ask = F.forwardAsk({ id: 'alpha-rule', verdict: 'validated', date: '2026-12-01', claim: 'A widens B.' }, { today: TODAY });
  assert.match(ask, /does not yet say it WORKS/);
  assert.match(ask, /never "it works"/);
});

test('on the live Evidence Book and register: every validated result is placed, and the forward records are not double-counted', () => {
  const rowsLive = parseRegister(fs.readFileSync(path.join(root, 'plans/RESEARCH_REGISTER.md'), 'utf8'));
  const s = F.confirmationStatus(DESK_EVIDENCE, rowsLive, { today: TODAY });
  const validated = DESK_EVIDENCE.filter(e => e.verdict === 'validated' && e.id);
  assert.ok(s.length > 100 && s.length <= validated.length, `${s.length} placed of ${validated.length} validated`);
  for (const x of s) assert.ok(['confirmed', 'due', 'waiting', 'open', 'none'].includes(x.state), `${x.id}: ${x.state}`);
  assert.ok(s.every(x => !F.isForwardRecord({ id: x.id })), 'no forward record is asked to confirm itself');
  assert.ok(rowsLive.some(r => r.status === 'FORWARD'), 'the live register really does carry FORWARD rows');
});

test('a forward record is joined to its study only when the row says so', () => {
  const row = { id: 'line-system-forward-record', status: 'FORWARD', question: 'JORDAN_STEPS B+F: the 8-line system on new sessions', next: 'confirms: line-system-tick-3mkt, line-system-jordan · score on/after 2027-06-02', due: '2027-06-02' };
  assert.deepEqual(F.confirmsOf(row), ['line-system-tick-3mkt', 'line-system-jordan']);
  assert.deepEqual(F.confirmsOf({ question: 'nothing here' }), []);
  assert.equal(F.forwardRowsFor('line-system-tick-3mkt', [row]).length, 1, 'the marker joins a record registered under its own name');
  assert.equal(F.forwardRowsFor('some-other-study', [row]).length, 0);
  const rec = F.forwardRecords([row, { id: 'vix-signals-forward', status: 'FORWARD', question: 'x', next: 'y' }, { id: 'z', status: 'BANKED' }]);
  assert.deepEqual([rec.rows.length, rec.linked.length, rec.unlinked.length], [2, 1, 1]);
  // the drafted row carries the marker, so the next session's join works without reading the question
  assert.deepEqual(F.confirmsOf(parseRegister(`| a |\n|---|\n${F.forwardRow({ id: 'alpha-rule', verdict: 'validated', date: '2026-12-01', claim: 'x' }, { today: TODAY })}\n`)[0]), ['alpha-rule']);
});

test('the live register: the forward records that exist, and whether they name a study', () => {
  const rowsLive = parseRegister(fs.readFileSync(path.join(root, 'plans/RESEARCH_REGISTER.md'), 'utf8'));
  const rec = F.forwardRecords(rowsLive);
  assert.ok(rec.rows.length >= 10, `${rec.rows.length} FORWARD rows`);
  const sum = F.confirmationSummary(DESK_EVIDENCE, rowsLive, { today: TODAY });
  assert.equal(sum.records, rec.rows.length);
  assert.equal(sum.unlinked + rec.linked.length, rec.rows.length);
  // the count is said out loud either way: an unlinked record is work waiting, not an absence
  if (sum.unlinked) assert.match(sum.text, /name no study/);
});
