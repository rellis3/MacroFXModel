// Ask the desk as an agent (js/deskAskAgent.js): the loop with a fake model, the tool helpers and the server wiring. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOOLS, CORE_DATASETS, MAX_STEPS, MAX_CALLS_PER_STEP, runAskAgent, parseReply, buildSystem, coreView, atPath, summariseBars,
  searchEvidence, searchRegister, pickHeadlines, asText, stepLabel } from './deskAskAgent.js';

const rd = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
/** A fake model that plays back replies in order and records the prompts it was sent. */
const fakeModel = replies => { const sent = []; let i = 0; const fn = async a => { sent.push(a); const r = replies[Math.min(i++, replies.length - 1)]; return { text: typeof r === 'string' ? r : JSON.stringify(r), model: 'fake-1' }; }; fn.sent = sent; return fn; };

test('parseReply: tolerates fences and words around the JSON; null when there is none', () => {
  assert.deepEqual(parseReply('```json\n{"answer":"hi"}\n```'), { answer: 'hi' });
  assert.deepEqual(parseReply('Sure. {"calls":[{"tool":"news","args":{}}]} done'), { calls: [{ tool: 'news', args: {} }] });
  assert.equal(parseReply('no json here'), null);
  assert.equal(parseReply(''), null);
});

test('loop: a tool round then an answer; the tool result reaches the next prompt', async () => {
  const model = fakeModel([{ calls: [{ tool: 'prices', args: { instrument: 'EURUSD' } }] }, { answer: 'EUR/USD is at 1.1000.', sources: ['prices EURUSD'] }]);
  const seen = [];
  const r = await runAskAgent({ q: 'Where is EURUSD?', base: 'book', callModel: model, tools: { prices: async a => { seen.push(a); return { last: 1.1 }; } }, today: '2026-12-08' });
  assert.equal(r.ok, true); assert.equal(r.answer, 'EUR/USD is at 1.1000.'); assert.deepEqual(r.sources, ['prices EURUSD']);
  assert.equal(r.rounds, 2); assert.equal(r.model, 'fake-1');
  assert.deepEqual(seen, [{ instrument: 'EURUSD' }]);
  assert.deepEqual(r.steps.map(s => [s.tool, s.ok]), [['prices', true]]);
  assert.match(model.sent[1].prompt, /"last":1\.1/);
  assert.match(model.sent[0].prompt, /QUESTION: Where is EURUSD\?/);
});

test('loop: unknown tools, repeats and thrown errors are reported back, never thrown', async () => {
  const model = fakeModel([
    { calls: [{ tool: 'nope', args: {} }, { tool: 'news', args: { hours: 2 } }, { tool: 'evidence', args: { query: 'x' } }] },
    { calls: [{ tool: 'news', args: { hours: 2 } }] },
    { answer: 'done' },
  ]);
  const r = await runAskAgent({ q: 'q', base: '', callModel: model, tools: { news: async () => ['h'], evidence: async () => { throw new Error('boom'); } } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.steps.map(s => [s.tool, s.ok]), [['nope', false], ['news', true], ['evidence', false], ['news', false]]);
  assert.match(model.sent[1].prompt, /unknown tool "nope"/); assert.match(model.sent[1].prompt, /error: boom/);
  assert.match(model.sent[2].prompt, /already called/);
});

test('loop: at most MAX_CALLS_PER_STEP calls a round, and the last round must answer', async () => {
  const many = r => ({ calls: Array.from({ length: 6 }, (_, i) => ({ tool: 'news', args: { hours: r * 10 + i } })) });
  const model = fakeModel([many(1), many(2), many(3)]);
  let n = 0;
  const r = await runAskAgent({ q: 'q', base: '', callModel: model, tools: { news: async () => { n++; return []; } }, maxSteps: 2 });
  assert.equal(r.ok, false); assert.match(r.error, /did not return an answer/);
  assert.equal(n, 2 * MAX_CALLS_PER_STEP);
  assert.equal(model.sent.length, 3);
  assert.match(model.sent[2].prompt, /No more tool calls/);
});

test('loop: a reply that is not JSON gets one format note, then can still answer', async () => {
  const model = fakeModel(['I think so', { answer: 'ok' }]);
  const r = await runAskAgent({ q: 'q', base: '', callModel: model, tools: {} });
  assert.equal(r.ok, true); assert.equal(r.answer, 'ok');
  assert.match(model.sent[1].prompt, /not valid JSON/);
});

test('loop: the question and base sit before the cache mark, the transcript after it', async () => {
  const model = fakeModel([{ answer: 'a' }]);
  await runAskAgent({ q: 'Q1', base: 'BASE', callModel: model, tools: {}, cacheMark: '<<C>>' });
  const p = model.sent[0].prompt, i = p.indexOf('<<C>>');
  assert.ok(i > p.indexOf('BASE') && i < p.indexOf('No tool calls yet'));
});

test('system prompt: lists only the tools given, keeps the no-advice rule, names every core dataset', () => {
  const s = buildSystem({ tools: ['core', 'prices'], today: '2026-12-08' });
  assert.match(s, /- core /); assert.match(s, /- prices /); assert.doesNotMatch(s, /- web /);
  assert.match(s, /no advice to buy or sell/i);
  for (const k of Object.keys(CORE_DATASETS)) assert.ok(s.includes(`  ${k}:`), k);
  assert.ok(MAX_STEPS >= 3);
});

test('helpers: atPath, coreView cut and drill, asText', () => {
  assert.equal(atPath({ a: { b: [5, 6] } }, 'a.b.1'), 6);
  assert.equal(atPath({ a: 1 }, 'x.y'), undefined);
  const big = { ok: true, asOf: '2026-12-08', data: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`K${i}`, 'x'.repeat(300)])) };
  const v = coreView(big);
  assert.equal(v.asOf, '2026-12-08'); assert.ok(v.keys.includes('K0')); assert.match(v.data, /cut/);
  assert.equal(coreView(big, 'K3').data, 'x'.repeat(300));
  assert.equal(coreView(big, 'nope').ok, false);
  assert.ok(asText('y'.repeat(10000), 100).length < 200);
});

test('summariseBars: last, changes, range, recent closes', () => {
  const bars = [{ time: 0, open: 1, high: 1.2, low: 0.9, close: 1.1 }, { time: 86400, open: 1.1, high: 1.3, low: 1.0, close: 1.21 }];
  const s = summariseBars(bars, { instrument: 'EURUSD', granularity: 'D' });
  assert.equal(s.last, 1.21); assert.equal(s.windowHigh, 1.3); assert.equal(s.windowLow, 0.9);
  assert.equal(s.changeLastBarPct, 10); assert.equal(s.changeWindowPct, 21);
  assert.equal(s.recentCloses.length, 2);
  assert.equal(summariseBars([], { instrument: 'X' }).ok, false);
});

test('search: evidence, register rows and headlines', () => {
  const ev = [{ id: 'cot-fade', domain: 'flow', verdict: 'null', claim: 'COT extremes fade', result: 'NULL', use: 'no' }, { id: 'carry', domain: 'macro', verdict: 'supported', claim: 'carry pays', result: 'ok', use: 'yes' }];
  assert.deepEqual(searchEvidence(ev, 'cot extremes').map(e => e.id), ['cot-fade']);
  assert.deepEqual(searchEvidence(ev, ''), []);
  const md = '| ID | Question | Status |\n|---|---|---|\n| gold-night | gold night range breakout | ACTIVE | main | 2026-12-08 | p | r |\n| swing | swing book | BANKED | main | 2026-12-06 | p | r |';
  const rows = searchRegister(md, 'gold breakout');
  assert.equal(rows.length, 1); assert.equal(rows[0].id, 'gold-night'); assert.equal(rows[0].status, 'ACTIVE');
  const now = Date.UTC(2026, 11, 8, 12);
  const wire = [{ ms: now - 3600e3, source: 'R', title: 'Oil jumps on supply fears', read: { tier: 1, impact: 'high' } }, { ms: now - 50 * 3600e3, source: 'R', title: 'Oil old', read: {} }, { ms: now - 600e3, source: 'B', title: 'ECB speaker', read: {} }];
  assert.deepEqual(pickHeadlines(wire, { hours: 24, nowMs: now }).map(h => h.title), ['ECB speaker', 'Oil jumps on supply fears']);
  assert.deepEqual(pickHeadlines(wire, { hours: 24, query: 'oil', nowMs: now }).map(h => h.title), ['Oil jumps on supply fears']);
});

test('stepLabel: short labels for the page', () => {
  assert.equal(stepLabel({ tool: 'prices', args: { instrument: 'EURUSD', granularity: 'H1' }, ok: true }), 'prices EURUSD H1');
  assert.equal(stepLabel({ tool: 'core', args: { dataset: 'cot' }, ok: false }), 'core cot (failed)');
});

test('catalogue: every tool has args and what; web is described as off-platform', () => {
  for (const [k, t] of Object.entries(TOOLS)) { assert.ok(t.args && t.what, k); }
  assert.match(TOOLS.web.what, /web/);
});

test('server wiring: /api/desk-ask runs the agent, offers web only behind the askWeb switch, and every core dataset has a store', () => {
  const s = rd('../server.js');
  const i = s.indexOf('async function _deskAskRun('), body = s.slice(i, i + 9000);
  assert.ok(i > 0);
  assert.match(body, /runAskAgent\(/);
  assert.match(body, /task: 'desk-ask'/);
  assert.match(body, /readToggle\('askWeb'\)/);
  for (const k of Object.keys(CORE_DATASETS)) assert.ok(s.includes(`app.get('/api/core/${k}', _coreStoreRoute(`), `core route for ${k}`);
});

test('model router: server tools go on the Anthropic body only, and joinText keeps every text block', async () => {
  const { buildRequest, readResponse, TASK_CLASS } = await import('./modelRouter.js');
  const ws = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }];
  const a = buildRequest({ provider: 'anthropic', model: 'm', prompt: 'p', serverTools: ws });
  assert.deepEqual(a.body.tools, ws);
  assert.equal(buildRequest({ provider: 'anthropic', model: 'm', prompt: 'p' }).body.tools, undefined, 'no server tools: body unchanged');
  assert.throws(() => buildRequest({ provider: 'deepseek', model: 'm', prompt: 'p', serverTools: ws }), /cannot run server tools/);
  const data = { content: [{ type: 'text', text: 'A ' }, { type: 'server_tool_use' }, { type: 'web_search_tool_result', content: [] }, { type: 'text', text: 'B' }], usage: { server_tool_use: { web_search_requests: 2 } } };
  assert.equal(readResponse('anthropic', data).text, 'A ', 'default: first text block, as before');
  const j = readResponse('anthropic', data, { joinText: true });
  assert.equal(j.text, 'A B'); assert.equal(j.webSearches, 2);
  assert.ok(TASK_CLASS['desk-ask'] && TASK_CLASS['desk-ask-web']);
  assert.equal(TASK_CLASS['desk-ask-web'].defaultProvider, 'anthropic');
});

test('specialists: address parsing, lanes that exist, persona prompt, speech text', async () => {
  const { SPECIALISTS, pickSpecialist, forSpeech, buildSystem, CORE_DATASETS } = await import('./deskAskAgent.js');
  assert.deepEqual(pickSpecialist('ask rates what is the fed pricing?'), { who: 'rates', q: 'what is the fed pricing?' });
  assert.deepEqual(pickSpecialist('Rates, why is the curve steeper?'), { who: 'rates', q: 'why is the curve steeper?' });
  assert.deepEqual(pickSpecialist('Ask the flow desk where specs are crowded'), { who: 'flow', q: 'where specs are crowded' });
  assert.deepEqual(pickSpecialist('Ask Mark what is going on'), { who: 'markets', q: 'what is going on' });
  assert.equal(pickSpecialist('rates are rising, why').who, 'helix', 'a sentence about rates is not an address');
  assert.equal(pickSpecialist('what is gold doing').who, 'helix');
  assert.deepEqual(pickSpecialist('why?', 'vol'), { who: 'vol', q: 'why?' });
  assert.equal(pickSpecialist('why?', 'nobody').who, 'helix');
  const roles = fs.readdirSync(new URL('../desk/roles/', import.meta.url)).map(f => f.replace(/\.md$/, ''));
  for (const [id, sp] of Object.entries(SPECIALISTS)) {
    for (const a of sp.analysts ?? []) assert.ok(roles.includes(a), `${id}: role ${a}`);
    for (const d of sp.datasets ?? []) assert.ok(CORE_DATASETS[d], `${id}: dataset ${d}`);
  }
  const s = buildSystem({ tools: ['core'], who: 'rates' });
  assert.match(s, /You are Rates/); assert.match(s, /Rates here\./); assert.match(s, /  cb-pricing:/); assert.doesNotMatch(s, /  cot:/);
  assert.match(buildSystem({ tools: ['core'] }), /You are Helix/);
  assert.equal(forSpeech('**EUR/USD** fell 0.5% on a 12bp move (2.1σ), see https://x.y/z'), 'EUR USD fell 0.5 percent on a 12 basis points move (2.1 sigma), see');
});

test('server wiring: the phone route is token-gated (fails closed) and shares the one ask function', () => {
  const s = rd('../server.js');
  const i = s.indexOf("app.post('/api/helix/phone-ask'"), body = s.slice(i, i + 1500);
  assert.ok(i > 0);
  assert.match(body, /_ROE\.tokenOk\(req\.get\('authorization'\), process\.env\.HELIX_PHONE_TOKEN\)/);
  assert.match(body, /_deskAskRun\(/);
  const j = s.indexOf("app.post('/api/desk-ask'");
  assert.match(s.slice(j, j + 400), /_ownerOnly[\s\S]*_deskAskRun\(req\.body\?\.q, req\.body\?\.who\)/);
});
