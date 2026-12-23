// js/jarvis/helixCoreWiring.test.mjs: the server halves (the Letter, the spoken edit, the podcast) with a fake app, store and model: the facts reach the prompt, what comes
// back is corrected or left out, the owner is told once, and nothing is ever held back. No network, no model. Run: node --test js/jarvis/helixCoreWiring.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount as letter } from './helixLetter.js';
import { mount as spoken } from './helixSpoken.js';
import { mount as podcast } from './helixPodcast.js';

const facts = { v: 2, date: '2026-12-23', risk: { word: 'neutral', score: 0, closes: '2026-12-22', line: 'Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 22 December).' },
  credit: null, ranges: null, grades: null, rates: { ccys: { USD: { bank: 'Fed', policy: 4.125, policyAsOf: '2026-12-22', band: 0.125, y2: 4.85, y2Date: '2026-12-22' } }, us: { y10: 5.02, y10Date: '2026-12-21', slope: 16, slopeDate: '2026-12-21' } } };
const express = { json: () => (_q, _s, n) => n?.(), raw: () => (_q, _s, n) => n?.() };
function rig(mount, extra = {}) {
  const routes = {}, r2 = new Map(), notes = [], prompts = [], reg = m => (p, ...h) => { routes[`${m} ${p}`] = h.at(-1); };
  const app = { get: reg('GET'), post: reg('POST'), use() {} };
  const deps = { express, ownerOnly: (_q, _s, n) => n(), kv: { get: async () => null, put: async () => {} }, londonDate: () => '2026-12-23', r2: { configured: () => true, getJSON: async k => r2.get(k) ?? null, putJSON: async (k, v) => { r2.set(k, JSON.parse(JSON.stringify(v))); }, putBuffer: async () => {}, getBuffer: async () => null },
    coreFacts: async () => facts, consistencyNote: async t => { notes.push(t); }, selfJson: async () => { throw new Error('no feed in this test'); }, svcInterval() {}, svcTimeout() {}, parseModelJson: t => JSON.parse(t), ...extra };
  const call = async (key, { body = {}, query = {}, params = {} } = {}) => { let out = null; const res = { set() { return res; }, status() { return res; }, json(j) { out = j; return res; }, send() { return res; } }; await routes[key]({ body, query, params, headers: {}, get: () => '' }, res); return out; };
  return { deps, r2, notes, prompts, call, ready: mount(app, deps) };
}

test('the daily Letter is stored corrected, with the record on it and one line to the owner', async () => {
  const x = rig(letter, { kv: { get: async () => JSON.stringify({ mode: 'off' }), put: async () => {} } }); await x.ready;
  const item = (id, text) => ({ id, title: id, view: null, text, figure: null });
  const e = { v: 1, date: '2026-12-23', part: 'morning', title: 'T', standfirst: ['Good morning.', 'A risk-on morning across the board.'], lead: [], sections: [{ id: 'curve', name: 'The Curve', items: [item('curve', 'The two-to-ten year spread is 29 basis points. Gold is flat.')] }, { id: 'pos', name: 'Positioning', items: [item('g', "Dealers' hedging damps moves in gold.")] }], markets: [], story: null, builtAt: '2026-12-23T07:00:00Z' };
  const r = await x.call('POST /api/helix/letter', { body: e }); assert.equal(r.ok, true);
  const s = x.r2.get('helix/letter/2026-12-23-morning.json');
  assert.deepEqual(s.standfirst, ['Good morning.', facts.risk.line]); assert.deepEqual(s.sections.map(q => q.id), ['curve'], 'a chapter left with nothing to say goes'); assert.equal(s.sections[0].items[0].text, 'The two-to-ten year spread is 16 basis points. Gold is flat.');
  assert.deepEqual([s.consistency.found, s.consistency.corrected.length, s.consistency.removed.length, s.consistency.remaining.length], [3, 2, 1, 0]); assert.equal(x.notes.length, 1); assert.match(x.notes[0], /The issue was published\./);
});
test('the Letter\'s Editor: a refused edit is tried once more, then the owner is told; a good second try is kept quietly', async () => {
  const body = part => ({ date: '2026-12-23', part, standfirst: ['A day.'], sections: [{ id: 'a', name: 'A', items: [{ id: 'a', text: 'Gold rose.' }] }], markets: [] }), good = JSON.stringify({ headline: 'Gold rises', three: [{ title: 'Gold', text: 'Gold rose.', watch: 'More.' }, { title: 'Oil', text: 'Oil fell.', watch: 'More.' }] });
  const run = async replies => { const seen = [], x = rig(letter, { editorRetryMs: 1, coreFacts: async () => null, callModel: async a => { seen.push(a.prompt); const r = replies[seen.length - 1]; if (r instanceof Error) throw r; return { text: r }; } }); await x.ready; await x.call('POST /api/helix/letter', { body: body('evening') }); await new Promise(r => setTimeout(r, 60)); return { x, seen, ed: x.r2.get('helix/letter/edit/2026-12-23-evening.json') }; };
  const bad = await run([new Error('model down'), new Error('model down')]); assert.equal(bad.seen.length, 2, 'two tries, never more'); assert.equal(bad.x.notes.length, 1); assert.match(bad.x.notes[0], /2026-12-23-evening went out without its Editor, after two tries\. model down/);
  const ok = await run(['{"headline":"Gold rises"}', good]); assert.equal(ok.ed.ok, true); assert.match(ok.seen[1], /refused by the checks/); assert.equal(ok.x.notes.length, 0); const first = await run([good]); assert.equal(first.seen.length, 1);
});
test('the core out of reach: the Letter is stored as it came', async () => {
  const x = rig(letter, { coreFacts: async () => { throw new Error('down'); }, kv: { get: async () => JSON.stringify({ mode: 'off' }), put: async () => {} } }); await x.ready;
  const r = await x.call('POST /api/helix/letter', { body: { date: '2026-12-23', part: 'evening', standfirst: ['A risk-on day.'], sections: [{ id: 'a', name: 'A', items: [{ id: 'a', text: 'x y z.' }] }] } });
  assert.equal(r.ok, true); const s = x.r2.get('helix/letter/2026-12-23-evening.json'); assert.deepEqual(s.standfirst, ['A risk-on day.']); assert.equal(s.consistency.checked, false); assert.equal(x.notes.length, 0);
});
test('the spoken edit: the facts are in the prompt, and a line that contradicts the core keeps its written words', async () => {
  const seen = [], items = [{ kind: 'headline', title: 'H', text: 'Yields are the story this morning, with the two-year at 4.85 percent.' }, { kind: 'scene', title: 'Tone', text: 'Market tone. Equities are up 0.5 typical moves so far today.' }, { kind: 'scene', title: 'Gold', text: 'Gold is up 0.4 percent on the day so far.' }];
  const x = rig(spoken, { callModel: async a => { seen.push(a.prompt); return { text: JSON.stringify({ lines: [{ id: 0, say: "Yields are the story. The two-year is at 4.85 percent." }, { id: 1, say: "It's a risk-on morning. Equities are up 0.5 typical moves." }, { id: 2, say: "Gold's up 0.4 percent so far." }] }) }; } }); await x.ready;
  const r = await x.call('POST /api/helix/spoken', { body: { part: 'morning', items } });
  assert.equal(r.ok, true); assert.ok(seen[0].includes(facts.risk.line)); assert.deepEqual(r.lines.map(l => l.id), [0, 2]); assert.match(r.refused.find(q => q.id === 1).why, /contradicts the core/);
});
test('a podcast goes out with every feed down: the check runs on the script', async () => {
  const x = rig(podcast); await x.ready;
  const r = await x.call('POST /api/helix/podcast/script', { query: { kind: 'daily', model: '0' } }); assert.equal(r.ok, true); assert.ok(r.segments.length > 3); assert.equal(r.consistency.checked, true); assert.deepEqual(r.consistency.remaining, []);
});
