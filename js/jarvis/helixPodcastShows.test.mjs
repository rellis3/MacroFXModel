// The themed podcast shows' fact packs (js/jarvis/helixPodcastShows.js): each pack builds from its real source, passes the fact gate with the template, carries its
// show brief into the prompt, and never lets private material or a banned word through. Run: node --test js/jarvis/helixPodcastShows.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as SH from './helixPodcastShows.js';
import { factGate, templateDialogue, dialoguePrompt, scriptFor, lint, KINDS, SHOW_KINDS, PART_OF, PLAN, CAST, WORDS, CHAPTERS } from './helixPodcastCore.js';
import { PARTS } from './helixBroadcastCore.js';
import { PUBLIC_PARTS, SHOWS } from './helixPodcastPublic.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const ROOT = new URL('../../', import.meta.url);
const J = rel => JSON.parse(readFileSync(new URL(rel, ROOT), 'utf8'));
const NOW = Date.parse('2026-12-14T19:30:00Z');
const gateOk = pack => { const g = factGate(templateDialogue(pack), pack); assert.ok(g.ok, JSON.stringify(g.violations.slice(0, 4))); };
const chaptersKnown = pack => { for (const s of pack.plan) assert.ok(CHAPTERS[s], `chapter ${s}`); for (const f of pack.facts) assert.ok(pack.plan.includes(f.seg), `fact ${f.id} in ${f.seg}`); };

test('every show kind is wired: label, part, plan, cast, length, and the part lists', () => {
  for (const k of SHOW_KINDS) {
    assert.ok(KINDS[k] && PART_OF[k] && PLAN[k] && CAST[k] && WORDS[k], k);
    assert.ok(PARTS[PART_OF[k]], `${PART_OF[k]} accepted on upload`);
    assert.ok(CAST[k].includes('TOM'), `${k}: the sign-off voice is in the cast`);
  }
  assert.ok(PUBLIC_PARTS.includes('podcast-preview') && SHOWS['podcast-preview']?.line);
  assert.ok(!PUBLIC_PARTS.includes('podcast-diary'), 'the research diary is never on the public feed');
});

test('LESSON: path order, usable classes, a pack that passes the gate', () => {
  const order = SH.pathOrder(readFileSync(new URL('theory-lab/assets/paths-data.js', ROOT), 'utf8'));
  assert.ok(order.length > 50 && order[0] === 'fx-market-basics');
  const files = readdirSync(new URL('theory-lab/class/', ROOT)).filter(f => f.endsWith('.json') && !f.endsWith('.timing.json')).map(f => f.slice(0, -5));
  const usable = files.filter(s => SH.lessonUsable(J(`theory-lab/class/${s}.json`)).ok);
  assert.ok(usable.length > 100, `${usable.length} usable classes`);
  const cls = J(`theory-lab/class/${usable[0]}.json`), pack = SH.lessonPack({ cls, evidence: DESK_EVIDENCE, nowMs: NOW });
  assert.equal(pack.kind, 'lesson'); assert.ok(pack.facts.filter(f => f.seg === 'lesson').length > 15);
  assert.match(pack.episodeTitle, /^Lesson companion: /);
  chaptersKnown(pack); gateOk(pack);
  assert.ok(pack.facts.every(f => !lint(f.say).length));
  assert.equal(SH.lessonUsable({ scenes: [{ steps: Array.from({ length: 20 }, () => ({ say: 'As C.OG said, ranges matter.' })) }] }).ok, false);
});

test('HOW IT WORKS: every topic links a class that exists, its own lines pass the lint, and the pack carries the brief', () => {
  for (const t of SH.HOW_TOPICS) {
    assert.ok(readdirSync(new URL('theory-lab/class/', ROOT)).includes(`${t.lesson}.json`), t.lesson);
    for (const l of t.lines) assert.deepEqual(lint(l), [], `${t.id}: ${l}`);
  }
  const t = SH.HOW_TOPICS[0], pack = SH.howPack({ topic: t, cls: J(`theory-lab/class/${t.lesson}.json`), evidence: DESK_EVIDENCE, nowMs: NOW });
  chaptersKnown(pack); gateOk(pack);
  const p = dialoguePrompt(pack).prompt;
  assert.match(p, /SHOW: How It Works/); assert.match(p, new RegExp(`episode on ${t.title.slice(0, 20)}`));
  // a worked example's made-up round amounts pass the gate; an invented precise number does not
  assert.ok(factGate([{ speaker: 'SOPHIE', text: 'Say you hold 100 shares.', chapter: 'How it works' }, { speaker: 'TOM', text: 'Then 1,000 dollars moves.', chapter: 'How it works' }], pack).ok);
  assert.equal(factGate([{ speaker: 'SOPHIE', text: 'It moved 37.4 percent.', chapter: 'How it works' }, { speaker: 'TOM', text: 'Right.', chapter: 'How it works' }], pack).ok, false);
});

test('TEARDOWN: paper order skips uploads, tutorials and private material; the pack says abstract-only and costs plainly', () => {
  const lib = [{ id: 'a', title: 'Momentum', notes: { claim: 'c' }, readFrom: 'abstract', citations: 900 }, { id: 'b', title: 'Carry', notes: { claim: 'c' }, readFrom: 'pdf', citations: 5 },
    { id: 'c', title: 'C.OG course notes', notes: { claim: 'c' }, readFrom: 'pdf' }, { id: 'd', title: 'QC', notes: { claim: 'c' }, readFrom: 'QuantConnect (tutorial text)' }, { id: 'e', title: 'No notes' }];
  assert.deepEqual(SH.paperOrder(lib), ['b', 'a']);
  const pack = SH.teardownPack({ paper: { id: 'doi:x', title: 'A paper', authors: ['A One', 'B Two', 'C Three', 'D Four'], year: 2020, citations: 1467, readFrom: 'abstract',
    notes: { claim: 'Policy shocks move a global factor.', method: 'ABSTRACT ONLY. A VAR with identified shocks.', effect: 'Not reported.', outOfSample: 'unclear', costs: 'no', data: { market: 'Global assets', period: 'not stated in the abstract' } } }, ourTests: [], nowMs: NOW });
  const say = pack.facts.map(f => f.say).join(' ');
  assert.match(say, /and others/); assert.match(say, /only read the abstract/); assert.match(say, /before costs/); assert.doesNotMatch(say, /not stated/);
  chaptersKnown(pack); gateOk(pack);
  assert.ok(factGate([{ speaker: 'GRAHAM', text: "I'd give it a 6 out of 10.", chapter: 'Does it hold up?' }, { speaker: 'SOPHIE', text: 'Harsh.', chapter: 'Does it hold up?' }], pack).ok, 'a score out of ten is allowed');
});

test('TEARDOWN: the description names the paper: authors, where it came from, its SSRN / arXiv / DOI number and a link, inside 600 characters (owner, 2026-12-31)', () => {
  const n = { claim: 'c' };
  const ss = SH.teardownDesc({ id: 'ssrn:3247865', title: 'Carry and time', authors: ['A One', 'B Two', 'C Three', 'D Four'], year: 2019, venue: 'Journal of Finance', ssrn: '3247865', doi: '10.1111/jofi.12345', notes: n });
  assert.equal(ss, 'Paper Teardown: "Carry and time" (2019). What it claims, how it was tested, and whether it holds up. Source: A One, B Two, C Three and others (2019), Journal of Finance. SSRN 3247865, DOI 10.1111/jofi.12345. https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3247865');
  assert.deepEqual(SH.paperSource({ doi: '10.2139/ssrn.1234567' }), { by: '', where: 'SSRN', ids: ['SSRN 1234567'], url: 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1234567', text: 'SSRN. SSRN 1234567. https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1234567' });
  assert.match(SH.teardownDesc({ title: 'T', arxiv: '2001.00001v2', authors: ['A One'], year: 2020 }), /Source: A One \(2020\), arXiv\. arXiv 2001\.00001v2\. https:\/\/arxiv\.org\/abs\/2001\.00001v2$/);
  assert.match(SH.teardownDesc({ title: 'T', doi: '10.1016/j.jfineco.2020.01.001', venue: 'Journal of Financial Economics' }), /Source: Journal of Financial Economics\. DOI 10\.1016\/j\.jfineco\.2020\.01\.001\. https:\/\/doi\.org\/10\.1016\/j\.jfineco\.2020\.01\.001$/);
  assert.match(SH.teardownDesc({ title: 'T', url: 'https://www.bis.org/publ/work1.pdf', authors: ['A One'] }), /Source: A One, bis\.org\. https:\/\/www\.bis\.org\/publ\/work1\.pdf$/);
  // no link held: the title, authors and venue still show, and nothing is made up; a link that is not https, or carries a login, is left out
  assert.match(SH.teardownDesc({ title: 'T', authors: ['A One'], year: 2001, venue: 'A book' }), /holds up\. Source: A One \(2001\), A book$/);
  assert.match(SH.teardownDesc({ title: 'T' }), /holds up\.$/);
  for (const url of ['http://example.com/p.pdf', 'https://user:pw@example.com/p', 'javascript:alert(1)', 'not a link']) assert.equal(SH.paperSource({ url }).url, null, url);
  assert.equal(SH.paperSource({ ssrn: '12', arxiv: '<script>', doi: 'x' }).text, '');
  const long = SH.teardownDesc({ title: 'Long title '.repeat(40), authors: ['Firstname Middlename Lastname-Hyphenated', 'Another Very Long Author Name Indeed', 'A Third Long Author Name Here'], year: 2020, venue: 'V'.repeat(200), ssrn: '3247865', doi: '10.1111/' + 'x'.repeat(100) });
  assert.ok(long.length <= 600, String(long.length)); assert.ok(long.endsWith('abstract_id=3247865'), 'the link is never the part cut');
  const pack = SH.teardownPack({ paper: { id: 'ssrn:1', title: 'A paper', ssrn: '3247865', notes: n }, ourTests: [], nowMs: NOW });
  assert.match(pack.desc, /SSRN 3247865/); assert.ok(!pack.facts.some(f => /https?:/.test(f.say)), 'the link is for the description, never read out');
});

test('PROFILE: measured facts with sample and random walk, from a real market-stats table', () => {
  const table = J('analysis/output/market-stats/web/EURUSD.json'), pack = SH.profilePack({ inst: 'EURUSD', table, nowMs: NOW });
  const nums = pack.facts.filter(f => f.seg === 'numbers').map(f => f.say);
  assert.ok(nums.length >= 6, nums.length);
  assert.ok(nums.filter(s => /random walk/.test(s)).length >= 4);
  assert.ok(nums.some(s => /CONTEXT/.test(s)));
  assert.match(pack.episodeTitle, /euro against the dollar/);
  chaptersKnown(pack); gateOk(pack);
  assert.deepEqual(SH.ccysOf('EURUSD'), ['EUR', 'USD']); assert.deepEqual(SH.ccysOf('NQ'), ['USD']);
  for (const m of SH.PROFILE_ORDER) assert.ok(SH.MARKET_SAY[m], m);
});

test('PREVIEW: tomorrow\'s big minute leads with its family row; no big release, no pack', () => {
  const ms = Date.parse('2026-12-15T13:30:00Z');
  const ev = [{ country: 'US', event: 'Unemployment Rate', impact: 'High', ms, estimate: '4.5%', prev: '4.6%' }, { country: 'US', event: 'Non-Farm Employment Change', impact: 'High', ms, estimate: '55K', prev: '64K' },
    { country: 'US', event: 'Fed Chair Powell Speaks', impact: 'High', ms: ms + 3 * 3600e3 }, { country: 'US', event: 'Crude Oil Inventories', impact: 'Medium', ms }];
  const g = SH.bigReleasesOn(ev, '2026-12-15');
  assert.equal(g.length, 1); assert.equal(g[0].family, 'NFP'); assert.equal(g[0].rows[0].event, 'Non-Farm Employment Change'); assert.equal(g[0].rows.length, 2);
  assert.deepEqual(SH.bigReleasesOn(ev, '2026-12-16'), []);
  assert.equal(SH.previewPack({ groups: [], nowMs: NOW }), null);
  const pack = SH.previewPack({ groups: g, history: { 'US|Non-Farm Employment Change': [{ date: '2026-11-06', ms: Date.parse('2026-11-06T13:30:00Z'), actual: '64K', forecast: '50K', beat: 'above' }] },
    oddsPre: ['The prediction markets put the middle of the range at 60K.'], evidence: DESK_EVIDENCE, nowMs: NOW });
  const say = pack.facts.map(f => f.say).join(' ');
  assert.match(say, /13:30 London time/); assert.match(say, /November 2026 it came in at 64K against a forecast of 50K/); assert.match(say, /context on this desk, not a tested signal/);
  chaptersKnown(pack); gateOk(pack);
});

test('DIARY: this week\'s cards only, the queue for what is next, nothing when the week was quiet', () => {
  const board = { cards: [
    { id: 'a', title: 'River stops', column: 'done', verdict: 'NULL', outcome: 'Stop-outs 16.2% vs 16.0%.', log: [['2026-12-12', 'Run and banked NULL.']] },
    { id: 'b', title: 'Old study', column: 'done', log: [['2026-11-01', 'Done.']] },
    { id: 'c', title: 'Gold forward', column: 'brief', log: [] }] };
  const d = SH.diaryCards(board, '2026-12-16');
  assert.deepEqual(d.recent.map(x => x.c.id), ['a']); assert.deepEqual(d.queue.map(c => c.id), ['c']);
  const pack = SH.diaryPack({ board, today: '2026-12-16', nowMs: NOW });
  assert.match(pack.facts.map(f => f.say).join(' '), /verdict NULL.*Stop-outs 16\.2% vs 16\.0%/s);
  chaptersKnown(pack); gateOk(pack);
  assert.equal(SH.diaryPack({ board: { cards: [board.cards[1]] }, today: '2026-12-16', nowMs: NOW }), null);
});

test('rotation: same day same item, then the first unused, then the one used longest ago', () => {
  const st = { byDate: { '2026-12-01': 'a', '2026-12-08': 'b' } };
  assert.equal(SH.pickNext(['a', 'b', 'c'], st, '2026-12-15'), 'c');
  assert.equal(SH.pickNext(['a', 'b'], st, '2026-12-15'), 'a');
  assert.equal(SH.pickNext(['a', 'b', 'c'], { byDate: { '2026-12-15': 'b' } }, '2026-12-15'), 'b');
  assert.deepEqual(SH.markPicked(st, '2026-12-15', 'c').byDate['2026-12-15'], 'c');
  assert.equal(SH.pickNext([], st, '2026-12-15'), null);
});

test('a show script: the model reply is gated like every podcast, and a model failure falls to the template (which the route refuses)', async () => {
  const t = SH.HOW_TOPICS[1], pack = SH.howPack({ topic: t, cls: J(`theory-lab/class/${t.lesson}.json`), evidence: DESK_EVIDENCE, nowMs: NOW });
  const reply = { text: JSON.stringify({ segments: [{ chapter: 'Welcome', speaker: 'SOPHIE', text: 'Today, why some days pin and others run.' }, { chapter: 'How it works', speaker: 'TOM', text: 'Gamma is how fast an option\'s hedge has to change as price moves.' }, { chapter: 'How it works', speaker: 'SOPHIE', text: 'Go on then.' }] }) };
  const ok = await scriptFor(pack, { callModel: async () => reply, polish: false });
  assert.equal(ok.model.used, true); assert.ok(ok.gate.ok);
  const bad = await scriptFor(pack, { callModel: async () => { throw new Error('down'); }, polish: false });
  assert.equal(bad.model.used, false);
});

test('the positioning sentence says the side, how extreme, the size, the trend and the test, never the words long or short (2026-12-21)', async () => {
  const { cotSay } = await import('./helixPodcastShows.js'), { lint } = await import('./helixPodcastCore.js');
  const nq = cotSay('the Nasdaq 100', { crowd: 1, trend: -1, pct: 95, share: 2, verdict: 'null' }, '2026-12-16');
  assert.match(nq, /positioned for the Nasdaq 100 to go higher, more one-sided than in 95 percent of past reports/);
  assert.match(nq, /about 2 percent of open interest/);
  assert.match(nq, /13 weeks has been down, so they are crowded against the trend/);
  assert.match(nq, /not a reversal signal/);
  assert.deepEqual(lint(nq), []);
  const g = cotSay('gold', { crowd: -1, trend: -1, pct: 4, share: -12.34, verdict: 'descriptive' }, '2026-12-16');
  assert.match(g, /to go lower, more one-sided than in 96 percent.*12\.3 percent.*crowded with the trend/);
  assert.ok(!/reversal/.test(g));
  assert.match(cotSay('gold', { crowd: 0 }, '2026-12-16'), /not at an extreme/);
});
