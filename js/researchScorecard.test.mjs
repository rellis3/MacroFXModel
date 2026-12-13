// Tests for js/researchScorecard.js.   node --test js/researchScorecard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './researchScorecard.js';

const review = (nextStep, { builds = [], peer = {}, afterRound = 1 } = {}) => ({ n: 1, at: '2026-12-01T10:00:00Z', afterRound, nextStep, plan: { builds }, peerReview: peer });
const round = (answers, n = 1) => ({ n, at: '2026-12-01T09:00:00Z', answers });
const cases = [
  { id: 'room-a', rounds: [round({ quant: { proposals: ['p1', 'p2'], model: 'deepseek-chat' }, macro: { proposals: ['p3'], model: 'deepseek-chat' } })],
    reviews: [review('preregister', { builds: ['p1'], peer: { quant: { errors: ['x'], overclaims: [], contradictions: [] }, macro: { errors: [], overclaims: ['y', 'z'], contradictions: [] } } })],
    room: { fromCard: 'gex#Q1', talk: [{ who: 'skeptic', text: 'hm' }, { who: 'owner', text: 'ok' }] } },
  { id: 'room-b', rounds: [round({ quant: { proposals: ['p4'], model: 'claude-sonnet-5' } })], reviews: [review('park', { peer: { quant: { errors: [], overclaims: [], contradictions: ['c'] } } })], room: { seatsModel: 'claude' } },
  { id: 'room-c', rounds: [round({ flow: { proposals: ['p5'] } })], reviews: [review('quick-test', { builds: ['p5'] })], room: {} },
  { id: 'room-d', rounds: [], reviews: [], room: {} },
];
const cards = [{ key: 'gex#Q1', rows: [{ id: 'gex-study', status: 'BANKED', verdict: 'null' }] }];
const rows = [{ id: 'gex-study', status: 'BANKED', question: 'q', next: 'closed', prereg: '' }, { id: 'b-study', status: 'BANKED', verdict: 'validated', question: 'from room-b', next: '', prereg: '' }, { id: 'c-study', status: 'RUNNING', question: 'q', next: 'room-c', prereg: '' }];

test('room outcome: the furthest stage and every verdict word in the links', () => {
  assert.deepEqual(S.roomOutcome([]), { stage: 'none', verdicts: [] });
  assert.deepEqual(S.roomOutcome([{ status: 'REGISTERED' }, { status: 'BANKED', verdict: 'null, validated' }]), { stage: 'banked', verdicts: ['null', 'validated'] });
  assert.deepEqual(S.roomOutcome([{ status: 'FORWARD' }, { status: 'CLAIMED' }]).stage, 'forward');
});

test('the Head: each next step with how far the register took the room; the seats: proposals, builds, peer-review flags, model split', () => {
  const sc = S.headScorecard(cases, { rows, cards });
  assert.equal(sc.rooms, 4); assert.equal(sc.reviewed, 3);
  assert.deepEqual(sc.head.byStep.preregister, { rooms: 1, reachedRegister: 1, results: 1, banked: 1, verdicts: { validated: 0, null: 1, underpowered: 0, context: 0 } });
  assert.deepEqual(sc.head.byStep.park.banked, 1); assert.equal(sc.head.byStep.park.verdicts.validated, 1);
  assert.deepEqual(sc.head.byStep['quick-test'], { rooms: 1, reachedRegister: 1, results: 0, banked: 0, verdicts: { validated: 0, null: 0, underpowered: 0, context: 0 } });
  assert.equal(sc.head.byStep.drop.rooms, 0);
  assert.deepEqual(sc.head.agreement, { parkedThenValidated: 1, pushedThenNull: 1 });
  assert.equal(sc.seats.quant.rooms, 2); assert.equal(sc.seats.quant.proposals, 3); assert.equal(sc.seats.quant.built, 1); assert.equal(sc.seats.quant.errors, 1); assert.equal(sc.seats.quant.contradictions, 1); assert.equal(sc.seats.quant.reviewed, 2);
  assert.equal(sc.seats.quant.builtBanked, 1); assert.equal(sc.seats.quant.verdicts.null, 1);
  assert.equal(sc.seats.macro.overclaims, 2); assert.equal(sc.seats.macro.built, 0);
  assert.equal(sc.seats.flow.built, 1); assert.equal(sc.seats.flow.builtBanked, 0, 'a running row is not banked');
  assert.equal(sc.seats.skeptic.rooms, 1, 'a guest who spoke counts as a seat'); assert.equal(sc.seats.owner, undefined);
  assert.deepEqual(Object.keys(sc.modelSplit).sort(), ['claude', 'deepseek']);
  assert.equal(sc.modelSplit.claude.contradictions, 1); assert.equal(sc.modelSplit.deepseek.reviewed, 2);
  assert.match(sc.label, /not a judgement/);
  const txt = S.scorecardText(sc);
  assert.match(txt, /Head said preregister: 1 rooms, 1 reached the register, 1 banked \(1 null\)/); assert.match(txt, /parked or dropped, later validated: 1/); assert.match(txt, /- quant: 2 rooms, 3 proposals, 1 built into a plan, peer review flagged 1 errors \/ 0 overclaims \/ 1 contradictions over 2 reviews; built-into rooms banked 1 \(1 null\)/);
  assert.equal(S.scorecardText(null), '(no scorecard)');
  assert.equal(S.headScorecard([], {}).reviewed, 0); assert.equal(S.headScorecard(null, {}).rooms, 0);
});
