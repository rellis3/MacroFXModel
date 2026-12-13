// Research hub (js/researchHub.js): the repo-file parsers, the drop-box queue, the related reading and the map. Run: node --test js/researchHub.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as H from './researchHub.js';
import * as RRM from './researchRoom.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const AGENDA = `# Agenda: rough volatility (is it rough?)

Intro text.

## Cards, in rank order

### Q1. Is it rough on our series, or is that the proxy? — score 13/15

> Build the structure function of log daily realised variance.
> Then run the identical estimator on a simulated smooth process.

Some notes.

### Q2. Does a rough forecast beat HAR-800? — score 11/15, gated on Q1

> Fit and compare.

### Q3. Split-book mirror — score 14/15 — **RUN 2026-11-03: NULL** (\`gex-split-book\`)

> Done already.

### Q4. PCA loading stability — score 6/15 (Parked)
`;

test('an agenda: title, every card, its score, status and quoted text', () => {
  const a = H.parseAgenda(AGENDA, '/x/rough-volatility.md');
  assert.equal(a.theme, 'rough-volatility');
  assert.equal(a.title, 'rough volatility (is it rough?)');
  assert.deepEqual(a.cards.map(c => [c.n, c.score, c.status]), [[1, 13, 'open'], [2, 11, 'gated'], [3, 14, 'run'], [4, 6, 'parked']]);
  assert.equal(a.cards[0].title, 'Is it rough on our series, or is that the proxy?');
  assert.match(a.cards[0].text, /structure function .* smooth process/);
  assert.equal(a.cards[0].key, 'rough-volatility#Q1');
  assert.equal(a.cards[3].text, '');
});

test('every agenda in the repo parses to at least one card (the hub shows them)', () => {
  const dir = path.join(root, H.AGENDA_DIR);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) {
    const a = H.parseAgenda(fs.readFileSync(path.join(dir, f), 'utf8'), f);
    assert.ok(a.cards.length > 0, `${f}: no "### Q<n>. title — score s/15" cards found`);
    for (const c of a.cards) assert.ok(c.title && Number.isFinite(c.score), `${f} Q${c.n}: title and score`);
  }
});

test('the register and the intake ledger parse from the repo files', () => {
  const reg = H.parseRegister(fs.readFileSync(path.join(root, H.REGISTER_FILE), 'utf8'));
  assert.ok(reg.length > 10 && reg.every(r => r.id && r.status));
  assert.ok(reg.some(r => r.status === 'BANKED'));
  const md = '| Processed | Lane | Source | Title | URL | Note | Ideas carded | Method lessons |\n|---|---|---|---|---|---|---|---|\n| 2026-11-12 | technical | Quant Guild | Volatility is rough | https://youtu.be/x | [note](technical/quant-guild/a.md) | rough-volatility Q1-Q3 | #10, #11 |\n';
  const rows = H.parseIntakeIndex(md);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].lane, rows[0].title, rows[0].note, rows[0].ideas], ['technical', 'Volatility is rough', 'technical/quant-guild/a.md', 'rough-volatility Q1-Q3']);
  assert.deepEqual(rows[0].routes, []);
  const r2 = H.parseIntakeIndex('| 2026-11-30 | technical | qg | T | u | [note](a.md) | — | — | Test, Knowledge(vol) |');
  assert.deepEqual(r2[0].routes, ['Test', 'Knowledge(vol)']);
  assert.ok(Array.isArray(H.parseIntakeIndex(fs.readFileSync(path.join(root, H.INTAKE_INDEX), 'utf8'))));
  const les = H.methodLessonCounts('| 1 | a | DO WORSE | x | y | **PROPOSED**: z |\n| 2 | b | DON\'T DO | x | y | WATCH |\n');
  assert.deepEqual(les, { total: 2, proposed: 1 });
});

test('the drop box: links, text and pictures; junk refused; a repeated link refused; marking done', () => {
  const now = '2026-11-12T15:00:00.000Z';
  const v = H.normaliseDrop({ lane: 'cog', url: 'https://www.youtube.com/watch?v=abc', note: 'his GEX point' }, { now, id: 'in-1' });
  assert.ok(v.ok); assert.deepEqual([v.item.kind, v.item.lane, v.item.status], ['video', 'cog', 'queued']);
  assert.equal(H.normaliseDrop({ url: 'https://ssrn.com/abstract=123' }).item.kind, 'paper');
  assert.equal(H.normaliseDrop({ url: 'https://example.com/post' }).item.kind, 'link');
  assert.equal(H.normaliseDrop({ lane: 'nonsense', text: 'A Discord message long enough to keep.' }).item.lane, 'auto');
  assert.equal(H.normaliseDrop({ url: 'javascript:alert(1)' }).ok, false);
  assert.equal(H.normaliseDrop({ text: 'short' }).ok, false);
  assert.equal(H.normaliseDrop({ image: { id: '../etc' } }).ok, false);
  assert.equal(H.normaliseDrop({ image: { id: 'img-abc123-ff00aa', ext: 'png', name: 'chart.png' } }).item.kind, 'image');
  let q = { v: 1, items: [] };
  q = H.addDrop(q, v.item).queue;
  const again = H.addDrop(q, { ...v.item, id: 'in-2', url: 'https://www.youtube.com/watch?v=abc/' });
  assert.equal(again.ok, false); assert.match(again.error, /already in the queue/);
  const m = H.markItem(q, 'in-1', { status: 'done', note: 'note written', path: 'education/intake/cog/x.md', at: now });
  assert.ok(m.ok); assert.equal(m.queue.items[0].status, 'done'); assert.equal(m.queue.items[0].result.path, 'education/intake/cog/x.md');
  assert.equal(H.markItem(q, 'nope').ok, false);
  assert.equal(H.markItem(q, 'in-1', { status: 'eaten' }).ok, false);
});

test('related reading: the open cards and intake notes nearest a room, never a card already run', () => {
  const cards = H.parseAgenda(AGENDA, 'rough-volatility.md').cards.map(c => ({ ...c, agendaTitle: 'rough volatility' }));
  const intake = [{ title: 'Volatility is rough', source: 'Quant Guild', lane: 'technical', ideas: 'rough-volatility Q1', lessons: '' }, { title: 'Gold seasonality', source: 'Crown', lane: 'informational', ideas: '', lessons: '' }];
  const r = H.relatedReading('is realised volatility rough, structure function, smooth process', { cards, intake });
  assert.ok(r.cards.length >= 1 && r.cards.every(c => !/Split-book/.test(c.title)));
  assert.equal(r.intake[0].title, 'Volatility is rough');
  assert.ok(!r.intake.some(n => n.title === 'Gold seasonality'));
  assert.match(H.readingText(r), /research director has already set/);
  assert.deepEqual(H.relatedReading('', { cards, intake }), { cards: [], intake: [] });
});

test('a room carries the related reading: the timeline shows it and every prompt reads it', () => {
  const reading = { cards: [{ key: 'rough-volatility#Q1', title: 'Is it rough?', agenda: 'rough volatility', score: 13, text: 'structure function' }], intake: [] };
  const c = RRM.newRoom({ id: 'room-1', date: '2026-11-12', ownerText: 'Is volatility rough on our series?', reading });
  assert.deepEqual(c.room.reading, reading);
  assert.ok(RRM.timeline(c).some(m => m.kind === 'reading' && m.cards.length === 1));
  assert.match(RRM.roomText(c), /Is it rough\?/);
  assert.match(RRM.talkPrompt(c, 'quant'), /Is it rough\?/);
  const bare = RRM.newRoom({ id: 'room-2', date: '2026-11-12', ownerText: 'Something with nothing on the shelf', reading: { cards: [], intake: [] } });
  assert.equal(bare.room.reading, null);
  assert.ok(!RRM.timeline(bare).some(m => m.kind === 'reading'));
});

test('the map: six steps, live counts, and null (not 0) when a source could not be read', () => {
  const m = H.hubMap({
    rooms: [{ waiting: { on: 'you' }, status: 'open' }, { waiting: { on: 'team' }, status: 'open' }, { waiting: { on: 'closed' }, status: 'parked' }],
    agendas: [H.parseAgenda(AGENDA, 'rough-volatility.md')], register: [{ status: 'RUNNING' }, { status: 'BANKED' }, { status: 'REGISTERED' }],
    queue: { items: [{ status: 'queued' }, { status: 'done' }] }, evidence: [{ id: 'a', verdict: 'null', date: '2026-11-01', claim: 'x' }, { id: 'b', verdict: 'validated', date: '2026-11-10', claim: 'y' }],
  });
  assert.deepEqual(m.map(s => s.id), ['in', 'ask', 'talk', 'test', 'known', 'shelf']);
  const t = (step, label) => m.find(s => s.id === step).tiles.find(x => x.label === label);
  assert.equal(t('in', 'Waiting for the intake skill').value, 1);
  assert.equal(t('ask', "Director's open questions").value, 2);
  assert.equal(t('talk', 'Rooms waiting on you').value, 1);
  assert.equal(t('talk', 'Rooms working').value, 1);
  assert.equal(t('test', 'Studies claimed or running').value, 2);
  assert.equal(t('known', 'Evidence Book entries').value, 2);
  assert.equal(m.find(s => s.id === 'known').latest[0].id, 'b');
  assert.equal(t('shelf', 'Papers in the library').value, null);   // not read: null, never 0
  assert.equal(t('ask', 'Scanner questions').value, null);
  assert.ok(t('shelf', 'Papers in the library').lock);
  assert.ok(t('ask', 'New idea').link);
});

test('cards join the register: a Register: line, a backticked slug in the heading, and a row that cites "<theme> agenda Qn"; verdicts come from the Evidence Book', () => {
  const md = '# Agenda: gex\n\n### Q1. Split-book — score 14/15 — **RUN 2026-11-03: NULL** (`gex-split-book`)\n> q1\n\n### Q2. Dose — score 12/15\n> q2\n\nRegister: `gex-dose`, gex-dose-confirm\n\n### Q3. Fresh flips — score 10/15\n> q3\n\n### Q4. Parked one — score 8/15, parked until data\n> q4\n';
  const a = H.parseAgenda(md, 'gex-range.md');
  assert.deepEqual(a.cards.map(c => c.register), [['gex-split-book'], ['gex-dose', 'gex-dose-confirm'], [], []]);
  assert.equal(a.cards[1].text, 'q2', 'the Register line is not part of the quote');
  const rows = [
    { id: 'gex-split-book', status: 'BANKED', updated: '2026-11-03', ledger: 'gex-split-book', next: 'closed', question: 'q' },
    { id: 'gex-dose', status: 'RUNNING', updated: '2026-12-10', ledger: '', next: 'running', question: 'q' },
    { id: 'gex-dose-confirm', status: 'REGISTERED', updated: '2026-12-11', ledger: '', next: '', question: 'q' },
    { id: 'flips', status: 'EXPLORATORY', updated: '2026-12-01', ledger: '', next: 'done (gex-range agenda Q3)', question: 'is new short gamma different?', prereg: 'forge/FLIPS_PREREG.md' },
    { id: 'unrelated', status: 'BANKED', updated: '2026-12-01', ledger: 'x', next: 'Q9 of something else', question: 'q' },
  ];
  const ev = [{ id: 'gex-split-book', verdict: 'null', doc: 'forge/GEX_SPLIT_BOOK_PREREG.md' }, { id: 'flips-x', verdict: 'underpowered', doc: 'forge/FLIPS_PREREG.md' }];
  const cites = H.cardCitations(rows, ['gex-range']);
  assert.deepEqual([...cites.get('flips')], ['gex-range#Q3']); assert.equal(cites.has('unrelated'), false);
  const [j] = H.joinAgendas([a], rows, ev);
  assert.deepEqual(j.cards.map(c => [c.status, c.verdict]), [['banked', 'null'], ['running', null], ['explored', 'underpowered'], ['parked', null]]);
  assert.deepEqual(j.cards[1].rows.map(r => r.id), ['gex-dose', 'gex-dose-confirm']);
  assert.equal(j.cards[2].rows[0].verdict, 'underpowered', 'an exploratory row finds its verdict through the prereg doc');
  assert.equal(H.joinAgendas(null, rows, ev), null);
  const m = H.hubMap({ agendas: [j], register: rows });
  assert.equal(m.find(s => s.id === 'ask').tiles[0].value, 0, 'no card is still open');
  assert.match(m.find(s => s.id === 'ask').tiles[0].hint, /3 cards have a register row/);
  assert.equal(H.relatedReading('short gamma flips dose', { cards: j.cards }).cards.length, 0, 'answered cards are not offered as reading');
});

test('every register row that cites an agenda card names a card that exists, and every Register: slug names a row (the hub would otherwise mislead)', () => {
  const dir = path.join(root, H.AGENDA_DIR);
  const agendas = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(f => H.parseAgenda(fs.readFileSync(path.join(dir, f), 'utf8'), f));
  const rows = H.parseRegister(fs.readFileSync(path.join(root, H.REGISTER_FILE), 'utf8'));
  const keys = new Set(agendas.flatMap(a => a.cards.map(c => c.key))), ids = new Set(rows.map(r => r.id)), bad = [];
  for (const [rid, ks] of H.cardCitations(rows, agendas.map(a => a.theme))) for (const k of ks) if (!keys.has(k)) bad.push(`register row ${rid} cites ${k}, which is not a card`);
  for (const a of agendas) for (const c of a.cards) for (const s of c.register) if (!ids.has(s)) bad.push(`${c.key} names register row ${s}, which does not exist`);
  assert.deepEqual(bad, [], bad.join('\n'));
  const joined = H.joinAgendas(agendas, rows, []), answered = joined.flatMap(a => a.cards).filter(c => c.rows.length);
  assert.ok(answered.length >= 8, `at least the eight cards found on 2026-12-13 should join a row; got ${answered.length}`);
  assert.ok(answered.some(c => c.key === 'daily-bias#Q1' && c.rows.some(r => r.id === 'day-type-expansion')));
});

test('the register: every status parses, FORWARD rows carry a score date, the Done section is marked, RESULTS rows are kept', () => {
  const md = '## Active\n| ID | Question | Status | Branch | Updated | Prereg | Results | Ledger | Next |\n|---|---|---|---|---|---|---|---|---|\n| fw | q | FORWARD | main | 2026-12-09 | `forge/FW_PREREG.md` | — | — | waiting for data: score on/after 2027-06-02 |\n| fw2 | q | FORWARD | main | 2026-12-09 | — | — | — | judge each at 20 events or 2028-10-23; futility look ~Aug 2028 |\n| fw3 | q | FORWARD | main | 2026-12-09 | — | — | — | records daily, due 2027-01-15, R2 review 2027-11-12 |\n| rs | q | RESULTS | b | 2026-12-10 | p | r | — | bank it |\n| part | q | BANKED (partial) | b | 2026-12-10 | p | r | a, b | n |\n## Done\n| ID | Question | Status | Branch | Updated | Prereg | Results | Ledger | Next |\n|---|---|---|---|---|---|---|---|---|\n| old | q | BANKED | main | 2026-10-01 | p | r | old-id | closed |\n';
  const rows = H.parseRegister(md);
  assert.deepEqual(rows.map(r => [r.id, r.status, r.due, r.section]), [['fw', 'FORWARD', '2027-06-02', 'Active'], ['fw2', 'FORWARD', '2028-10-23', 'Active'], ['fw3', 'FORWARD', '2027-01-15', 'Active'], ['rs', 'RESULTS', null, 'Active'], ['part', 'BANKED', null, 'Active'], ['old', 'BANKED', null, 'Done']]);
  assert.equal(rows[0].prereg, 'forge/FW_PREREG.md'); assert.equal(rows[4].ledger, 'a, b');
  assert.equal(H.dueDate('nothing here'), null); assert.equal(H.dueDate('from 2026-11-12 the recorder runs'), null, 'a start date is not a score date');
  const v = H.withVerdicts(rows, [{ id: 'a', verdict: 'null' }, { id: 'b', verdict: 'validated' }, { id: 'old-id', verdict: 'context' }]);
  assert.equal(v[4].verdict, 'null, validated'); assert.equal(v[5].verdict, 'context'); assert.equal(v[0].verdict, null);
  const m = H.hubMap({ register: rows, today: '2027-01-20' });
  const fw = m.find(s => s.id === 'test').tiles.find(t => t.label === 'Forward records');
  assert.equal(fw.value, 3); assert.match(fw.hint, /1 due to score/); assert.equal(fw.warn, true);
  assert.equal(m.find(s => s.id === 'test').tiles[0].value, 1, 'RESULTS counts as live work');
  // The confirmation stage sits in Known: a validated result is not finished until it is re-tested on data it never saw.
  const ev = [{ id: 'a', verdict: 'validated', date: '2027-01-10', claim: 'x' }, { id: 'b', verdict: 'validated', date: '2026-01-10', claim: 'y' }];
  const con = H.hubMap({ register: rows, evidence: ev, today: '2027-01-20' }).find(s => s.id === 'known').tiles.find(t => t.label === 'Validated, re-tested forward');
  assert.equal(con.value, 0, 'neither has a forward record, so none is confirmed');
  assert.match(con.hint, /2 validated/); assert.match(con.hint, /2 with no forward record/); assert.equal(con.warn, true);
  const quiet = H.hubMap({ register: rows, today: '2027-01-20' }).find(s => s.id === 'known').tiles.find(t => t.label === 'Validated, re-tested forward');
  assert.equal(quiet.value, null, 'with no Evidence Book it says nothing rather than a silent zero');
});

test('Research QA summary: a mechanical outcome blocks only the verdict words it names, a heuristic one asks, an exempted one does neither', () => {
  const q = H.qaSummary(JSON.stringify({ at: '2026-12-13T10:00:00Z', verdictWord: 'null', outcomes: [
    { code: 'UNDERPOWERED', detail: 'x', kind: 'mechanical', blocks: ['validated', 'null'] }, { code: 'underpowered' },
    { code: 'MISSING_CONTROL', kind: 'heuristic', blocks: [] }] }));
  assert.deepEqual(q, { codes: ['UNDERPOWERED', 'MISSING_CONTROL'], at: '2026-12-13', verdict: 'null', blocksBanking: true, asks: ['MISSING_CONTROL'], exempt: [] });
  const asUnder = H.qaSummary({ verdictWord: 'underpowered', outcomes: [{ code: 'UNDERPOWERED', blocks: ['validated', 'null'] }] });
  assert.equal(asUnder.blocksBanking, false, 'banking it AS underpowered is what that verdict is for');
  const exempt = H.qaSummary({ verdictWord: 'null', outcomes: [{ code: 'MISALIGNED', blocks: [], exemption: 'owner rule: all data on purpose' }] });
  assert.deepEqual([exempt.blocksBanking, exempt.exempt, exempt.asks], [false, ['MISALIGNED'], []]);
  // a QA.json written before the authority split (no `blocks` per outcome) falls back to the code map, and blocks when the verdict word is unknown
  assert.equal(H.qaSummary({ outcomes: [{ code: 'MISALIGNED' }] }).blocksBanking, true);
  assert.equal(H.qaSummary({ verdictWord: 'context', outcomes: [{ code: 'WRONG_TEST' }] }).blocksBanking, false);
  assert.deepEqual(H.qaSummary({ outcomes: [] }), { codes: ['PASS'], at: '', verdict: null, blocksBanking: false, asks: [], exempt: [] });
  assert.equal(H.qaSummary('not json'), null); assert.equal(H.QA_FILE('x-y'), 'analysis/output/x-y/QA.json');
});

test('the theory desk on the hub: proposals cut to the Ask step, a tile with the count, never a result word added', () => {
  const rec = { week: '2026-W50', date: '2026-12-12', headline: 'Three questions from the repeated lessons', label: 'proposals to pre-register, not results',
    theories: [{ title: 'Gold size into tier-1 US data', variable: 'v', condition: 'c', horizons: '1-5 days', benchmark: 'b', placebo: 'p', priority: 'high', near: [{ kind: 'register', id: 'gold-nfp', status: 'BANKED', score: 0.6 }] }, { title: 'T2', variable: 'v2', benchmark: 'b2', placebo: 'p2', priority: 'odd' }] };
  const th = H.theoryForHub(rec);
  assert.equal(th.theories.length, 2); assert.deepEqual(th.theories[0].near, [{ kind: 'register', id: 'gold-nfp', status: 'BANKED' }]); assert.equal(th.theories[1].priority, 'medium'); assert.equal(th.theories[1].n, 2);
  assert.equal(H.theoryForHub(null), null); assert.equal(H.theoryForHub({ ok: false }), null);
  const tile = H.hubMap({ theory: th }).find(s => s.id === 'ask').tiles.find(t => t.label === 'Theory desk proposals');
  assert.equal(tile.value, 2); assert.match(tile.hint, /2026-W50 · 1 not near a banked study · proposals, not results/);
  assert.equal(H.hubMap({}).find(s => s.id === 'ask').tiles.find(t => t.label === 'Theory desk proposals').value, null);
});
