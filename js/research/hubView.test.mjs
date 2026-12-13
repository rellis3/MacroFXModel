// Research hub views (js/research/hubView.js). Run: node --test js/research/hubView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './hubView.js';
import { hubMap, parseAgenda } from '../researchHub.js';

test('the loop: five steps with arrows, the shelf below, unread sources shown as a dash, the library locked', () => {
  const h = V.loopHtml(hubMap({ rooms: [{ waiting: { on: 'you' }, status: 'open' }] }));
  for (const s of ['In', 'Ask', 'Talk', 'Test', 'Known', 'Shelf', 'Rooms waiting on you', 'Theory Lab', 'C.OG education', 'library.html', '🔒']) assert.ok(h.includes(s), s);
  assert.equal((h.match(/class="arr"/g) ?? []).length, 4);
  assert.match(h, /class="tv na"/);
  assert.match(h, /class="tile warn" href="#rooms"/);
});

test('agenda cards: open ones get a room button, run ones fold away, text escaped', () => {
  const a = parseAgenda('# Agenda: <b>x</b>\n### Q1. One <i> — score 12/15\n> do it\n### Q2. Two — score 9/15 — **RUN 2026-11-01: NULL**\n> done\n', 'x.md');
  const h = V.agendasHtml([a]);
  assert.ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && h.includes('One &lt;i&gt;'));
  assert.equal((h.match(/data-card=/g) ?? []).length, 1);
  assert.match(h, /1 run, answered or parked/);
  assert.match(V.agendasHtml(null), /Could not read/);
});

test('queue, ledger, register and verdict lists render and escape', () => {
  const q = V.queueHtml([{ id: '1', kind: 'video', status: 'queued', lane: 'cog', at: '2026-11-12T15:00:00Z', url: 'https://youtu.be/a"b', note: '<x>' }, { id: '2', kind: 'text', status: 'done', lane: 'auto', at: '2026-11-12T15:00:00Z', text: 'hello', result: { note: 'ok', path: 'p.md' } }], { cog: 'C.OG' });
  assert.ok(q.includes('🎬 video') && q.includes('C.OG') && q.includes('&lt;x&gt;') && q.includes('a&quot;b') && q.includes('<code>p.md</code>'));
  assert.match(V.queueHtml([]), /Nothing dropped/);
  assert.match(V.intakeHtml([]), /\/read-queue/);
  assert.match(V.intakeHtml(null), /Could not read/);
  assert.match(V.registerHtml([{ id: 'r', status: 'RUNNING', question: 'q', updated: '2026-11-12', next: 'n' }]), /running/);
  assert.match(V.latestHtml([{ id: 'e', verdict: 'null', date: '2026-11-01', claim: 'c' }]), /NULL/);
});

test('a card the register answered shows its row and verdict and no room button; forward records list under the live rows with their score date', () => {
  const a = { theme: 'x', title: 'x', cards: [{ key: 'x#Q1', n: 1, title: 'Answered', score: 12, status: 'banked', verdict: 'null', text: 't', rows: [{ id: 'the-study', status: 'BANKED', verdict: 'null', updated: '2026-12-01', next: 'closed' }] },
    { key: 'x#Q2', n: 2, title: 'Claimed', score: 9, status: 'claimed', verdict: null, text: 't', rows: [{ id: 'other', status: 'REGISTERED', verdict: null, updated: '2026-12-10', next: 'prereg written' }] }] };
  const h = V.agendasHtml([a]);
  assert.equal((h.match(/data-card=/g) ?? []).length, 0); assert.match(h, /the-study/); assert.match(h, /NULL/); assert.match(h, /2 run, answered or parked/); assert.match(h, /chip gold">claimed/);
  const r = V.registerHtml([{ id: 'live', status: 'RUNNING', question: 'q', updated: '2026-12-12', next: 'n', qa: { codes: ['UNDERPOWERED', 'MISSING_CONTROL'], at: '2026-12-12', blocksBanking: true, asks: ['MISSING_CONTROL'], exempt: [] } }],
    { forward: [{ id: 'fw-late', status: 'FORWARD', question: 'q', due: '2026-12-01' }, { id: 'fw-soon', status: 'FORWARD', question: 'q', due: '2027-06-02' }, { id: 'fw-none', status: 'FORWARD', question: 'q', due: null }], today: '2026-12-13' });
  assert.match(r, /chip bad">QA underpowered/, 'a mechanical outcome that blocks the bank is red');
  assert.match(r, /chip gold">QA control not found/, 'a keyword search asks a question: gold, not red');
  assert.match(r, /asks a question, does not block|blocks banking until answered/);
  const pass = V.registerHtml([{ id: 'p', status: 'RESULTS', question: 'q', updated: '', next: '', qa: { codes: ['PASS'], at: '2026-12-13', blocksBanking: false, asks: [], exempt: [] } }]);
  assert.match(pass, /QA no check fired/); assert.doesNotMatch(pass, /chip up">QA/, 'PASS is never a green tick');
  const exempt = V.registerHtml([{ id: 'e', status: 'RESULTS', question: 'q', updated: '', next: '', qa: { codes: ['MISALIGNED'], at: '2026-12-13', blocksBanking: false, asks: [], exempt: ['MISALIGNED'] } }]);
  assert.match(exempt, /chip nul">QA misaligned \(exempt\)/); assert.match(r, /3 forward records/); assert.match(r, /due to score 2026-12-01/); assert.match(r, /score by 2027-06-02/); assert.match(r, /no score date/);
  assert.match(r, /<details class="done" open>/, 'a due record opens the list');
  assert.doesNotMatch(V.registerHtml([{ id: 'live', status: 'RUNNING', question: 'q', updated: '', next: '' }]), /forward records/);
});

test('theory desk proposals render with benchmark, placebo, what they sit near and a room button; the room text is a proposal', () => {
  const theory = { week: '2026-W50', headline: 'h <b>', label: 'proposals to pre-register, not results', theories: [
    { n: 1, title: 'Gold into US data', variable: 'v', condition: 'c', horizons: '1-5', benchmark: 'b', placebo: 'p', data: null, power: 'n≈60', source: 'reflection 2026-12-01', whyNew: null, priority: 'high', near: [{ kind: 'evidence', id: 'gold-nfp', status: 'null' }] },
    { n: 2, title: 'T2', variable: 'v2', condition: null, horizons: null, benchmark: 'b2', placebo: 'p2', data: null, power: null, source: null, whyNew: null, priority: 'low', near: [] }] };
  const h = V.theoryHtml(theory);
  assert.match(h, /h &lt;b&gt;/); assert.equal((h.match(/data-theory=/g) ?? []).length, 2); assert.match(h, /near: banked <b>gold-nfp<\/b> \(null\)/); assert.match(h, /Placebo<\/b> p2/); assert.match(h, /chip gold">high/);
  assert.match(V.theoryHtml(null), /has not written yet/);
  const txt = V.theoryRoomText(theory.theories[1], theory);
  assert.match(txt, /^From the theory desk \(2026-W50\), proposal 2: T2\./); assert.match(txt, /Condition: \(not given\)/); assert.match(txt, /not a result\.$/);
});

test('the scorecard: the Head table, the seats table, the agreement line and the model split; empty states say why', () => {
  const V0 = { validated: 0, null: 0, underpowered: 0, context: 0 };
  const sc = { label: 'counts, not a judgement', rooms: 5, reviewed: 3, head: { byStep: { preregister: { rooms: 2, reachedRegister: 2, banked: 1, verdicts: { ...V0, null: 1 } }, park: { rooms: 1, reachedRegister: 1, banked: 1, verdicts: { ...V0, validated: 1 } }, drop: { rooms: 0, reachedRegister: 0, banked: 0, verdicts: V0 } }, agreement: { parkedThenValidated: 1, pushedThenNull: 1 } },
    seats: { quant: { rooms: 3, proposals: 5, built: 2, errors: 1, overclaims: 0, contradictions: 0, reviewed: 3, builtBanked: 1, verdicts: { ...V0, null: 1 } }, flow: { rooms: 0, proposals: 0, built: 0, errors: 0, overclaims: 0, contradictions: 0, reviewed: 0, builtBanked: 0, verdicts: V0 } },
    modelSplit: { deepseek: { reviewed: 2, errors: 1, overclaims: 0, contradictions: 0 }, claude: { reviewed: 1, errors: 0, overclaims: 0, contradictions: 0 } } };
  const h = V.scorecardHtml(sc);
  assert.match(h, /3 of 5 rooms have a Head verdict/); assert.match(h, /<td>preregister<\/td><td>2<\/td><td>2<\/td><td>1<\/td><td>1 null<\/td>/); assert.doesNotMatch(h, /<td>drop<\/td>/);
  assert.match(h, /<td>quant<\/td><td>3<\/td><td>5<\/td><td>2<\/td><td>1 \/ 0 \/ 0<small> over 3<\/small><\/td><td>1: 1 null<\/td>/); assert.doesNotMatch(h, /<td>flow<\/td>/);
  assert.match(h, /later banked validated: <b>1<\/b>/); assert.match(h, /deepseek 1 over 2 reviews · claude 0 over 1 reviews/);
  assert.match(V.scorecardHtml(null), /Could not read the rooms/); assert.match(V.scorecardHtml({ rooms: 2, reviewed: 0 }), /No room has a Head verdict yet \(2 rooms\)/);
});
