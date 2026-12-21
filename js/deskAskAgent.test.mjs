// Ask the desk as an agent (js/deskAskAgent.js): the loop with a fake model, the tool helpers and the server wiring. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOOLS, CORE_DATASETS, MAX_STEPS, MAX_CALLS_PER_STEP, runAskAgent, parseReply, buildSystem, coreView, atPath, summariseBars,
  searchEvidence, searchRegister, pickHeadlines, asText, stepLabel, isCatchUp, addTurn, memoryBlock, MEMORY_KEEP, MEMORY_FULL, searchLines, positionsView,
  makeSnapshot, diffSnapshots, lookingCue } from './deskAskAgent.js';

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
  const i = s.indexOf('async function _deskAskRun('), body = s.slice(i, i + 16000);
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
  assert.match(s.slice(j, j + 400), /_ownerOnly[\s\S]*_deskAskRun\(req\.body\?\.q, req\.body\?\.who, /);
});

// ── 2026-12-12: lessons from Quant Guild's Jarvis build (memory, since-last, voice mode, wider tools) ──
test('catch-up questions take the fast path; others do not', () => {
  for (const q of ["What's changed?", 'what has changed since I last looked', 'Catch me up', 'anything new', 'what did i miss']) assert.equal(isCatchUp(q), true, q);
  for (const q of ['What is the Fed doing?', 'why has gold changed direction this week after the payrolls and the ECB and the BoJ and everything else said']) assert.equal(isCatchUp(q), false, q);
});

test('memory: turns are clipped and capped; the block gives recent answers and older questions, and drops stale ones', () => {
  let t = [];
  for (let i = 0; i < MEMORY_KEEP + 5; i++) t = addTurn(t, { at: i * 60_000, q: `q${i}`, answer: 'a'.repeat(2000) });
  assert.equal(t.length, MEMORY_KEEP); assert.equal(t.at(-1).q, `q${MEMORY_KEEP + 4}`); assert.ok(t[0].a.length <= 700);
  const now = (MEMORY_KEEP + 5) * 60_000, b = memoryBlock(t, now);
  assert.equal((b.match(/^A: /gm) ?? []).length, MEMORY_FULL);
  assert.match(b, /Earlier questions: "q5"/);
  assert.equal(memoryBlock(t, now + 4 * 86400e3), '');
  assert.equal(memoryBlock([], now), '');
});

test('loop: memory sits in the lead; the spoken line comes back; voice mode and the engines reach the system prompt', async () => {
  const model = fakeModel([{ answer: 'Long answer.', spoken: 'Short one.' }]);
  const r = await runAskAgent({ q: 'and gold?', base: 'b', callModel: model, tools: { engine: async () => 1 }, memory: 'Q: how is silver\nA: up', mode: 'voice', engines: { 'credit-board': 'Credit board' }, clock: 'Fri 21:05', cacheMark: '<<M>>' });
  assert.equal(r.spoken, 'Short one.'); assert.equal(r.answer, 'Long answer.');
  const [lead] = model.sent[0].prompt.split('<<M>>');
  assert.match(lead, /RECENT CONVERSATION[\s\S]*how is silver/);
  assert.match(model.sent[0].system, /VOICE MODE/); assert.match(model.sent[0].system, /credit-board: Credit board/); assert.match(model.sent[0].system, /Fri 21:05/);
  assert.match(model.sent[0].system, /No rhetorical questions/);
  const r2 = await runAskAgent({ q: 'x', base: '', callModel: fakeModel([{ answer: 'only' }]), tools: {} });
  assert.equal(r2.spoken, null);
});

test('fast path: maxSteps 0 answers in one call with no tool rounds', async () => {
  const model = fakeModel([{ answer: 'Gold is up.' }]);
  const r = await runAskAgent({ q: "what's changed", base: 'since', callModel: model, tools: { since_last: async () => ({}) }, maxSteps: 0 });
  assert.equal(r.ok, true); assert.equal(model.sent.length, 1); assert.match(model.sent[0].prompt, /No more tool calls/);
});

test('since-last: snapshot and diff (price moves ranked, rating changes, new book), first look says so', () => {
  const a = makeSnapshot({ at: 0, book: { date: 'd1', headline: 'h1', cards: { GOLD: { rating: 1 }, EURUSD: { rating: 0 } } }, prices: { XAU: 2000, EUR: 1.1, BAD: NaN }, risk: 'calm' });
  assert.deepEqual(a.prices, { XAU: 2000, EUR: 1.1 });
  const b = makeSnapshot({ at: 3600e3, book: { date: 'd2', headline: 'h2', cards: { GOLD: { rating: 2 }, EURUSD: { rating: 0 } } }, prices: { XAU: 2040, EUR: 1.1011 }, risk: 'stressed' });
  const d = diffSnapshots(a, b, ['x']);
  assert.equal(d.minutes, 60); assert.equal(d.priceMoves[0].market, 'XAU'); assert.equal(d.priceMoves[0].pct, 2);
  assert.deepEqual(d.ratingChanges, [{ market: 'GOLD', then: 1, now: 2 }]);
  assert.equal(d.newBook.now, 'd2'); assert.equal(d.riskNow, 'stressed'); assert.deepEqual(d.headlines, ['x']);
  assert.equal(diffSnapshots(null, b).first, true);
});

test('library search and the read-only positions view', () => {
  const hits = searchLines({ 'a.md': 'short\nThe compressed memory keeps the assistant from being a goldfish across sessions\nunrelated line about nothing in particular here', 'b.md': 'goldfish line that is long enough to count as a hit' }, 'goldfish memory');
  assert.equal(hits[0].file, 'a.md'); assert.equal(hits.length, 2);
  assert.deepEqual(searchLines({ a: 'x' }, ''), []);
  const v = positionsView({ data: { mode: 'live', balance: 1000, pushed_at: 100, mt5_positions: [{ symbol: 'XAUUSD', direction: 'BUY', lots: 0.1, open_price: 2000, price: 2010, profit: 100, ticket: 9 }], pending_orders: [{}], today_closed_trades: [{ profit: 5 }, { profit: -2.5 }] } }, 160_000);
  assert.equal(v.reporting, true); assert.equal(v.ageMin, 1); assert.equal(v.open[0].symbol, 'XAUUSD'); assert.equal(v.open[0].ticket, undefined);
  assert.equal(v.pending, 1); assert.deepEqual(v.todayClosed, { n: 2, net: 2.5 });
  assert.equal(positionsView(null, 0).reporting, false);
});

test('looking cue: specialist, catch-up, topic, default', () => {
  assert.equal(lookingCue('ask rates about the 2y'), 'Over to Rates');
  assert.equal(lookingCue("what's changed"), 'Checking what has changed');
  assert.equal(lookingCue('how is gold'), 'Looking at gold now');
  assert.equal(lookingCue('hello'), 'Looking now');
});

test('server wiring: memory, since-last, engines, library and positions; positions only reads; the phone runs in voice mode; forget is owner only', () => {
  const s = rd('../server.js');
  const i = s.indexOf('async function _deskAskRun('), body = s.slice(i, i + 16000);
  for (const k of ['engine:', 'library:', 'positions:', 'since_last:', 'A.memoryBlock(', 'A.isCatchUp(', 'A.addTurn(']) assert.ok(body.includes(k), k);
  assert.match(body, /positions: async \(\) => A\.positionsView\(await _askKvJson\('signal_copier_status'\)/);
  assert.ok(!/kv\.put\('signal_copier/.test(s.slice(i - 3000, i + 16000)), 'never writes the copier\'s keys');
  assert.match(body, /NO_SWEEP\.has\(k\)/);          // paid or login-only engines are not offered
  const ph = s.indexOf("app.post('/api/helix/phone-ask'");
  assert.match(s.slice(ph, ph + 1500), /mode: 'voice'/);
  assert.match(s, /app\.post\('\/api\/desk-ask\/forget', _ownerOnly,/);
});

test('Helix page: hold-to-talk with in-browser Whisper, the looking cue, the spoken line', () => {
  const v = rd('./terminal/jarvisView.js'), w = rd('./terminal/whisperWorker.js'), p = rd('./terminal/pushToTalk.js');
  assert.match(v, /makePushToTalk\(win/); assert.match(v, /lookingCue\(text\)/); assert.match(v, /r\.spoken \|\| r\.answer/);
  assert.match(w, /automatic-speech-recognition/); assert.match(p, /whisperWorker\.js/);
});

// ── 2026-12-12 (2): the expert answer shape, the question playbooks, the number check, feedback ──
test('style: the shape and the worked example reach the system prompt; the kind of question reaches the lead', async () => {
  const { ANSWER_SHAPE } = await import('./deskAskStyle.js');
  const sys = buildSystem({ tools: ['core'] });
  assert.ok(sys.includes(ANSWER_SHAPE)); assert.match(sys, /CHOOSE FIRST/); assert.match(sys, /EXAMPLE of the shape/);
  const model = fakeModel([{ answer: 'Bottom line: fine.' }]);
  await runAskAgent({ q: 'why did gold drop', base: '', callModel: model, tools: {} });
  assert.match(model.sent[0].prompt.split('BASE CONTEXT')[0], /KIND OF QUESTION: why-moved/);
});

test('style: question kinds', async () => {
  const { questionKind } = await import('./deskAskStyle.js');
  const k = q => questionKind(q).kind;
  assert.equal(k('why did gold drop this morning'), 'why-moved'); assert.equal(k('what is a basis swap'), 'concept');
  assert.equal(k('how many cuts are priced for the Fed'), 'priced'); assert.equal(k('what are my open positions'), 'my-book');
  assert.equal(k('what happens to the yen this week'), 'outlook'); assert.equal(k("what's changed"), 'catch-up'); assert.equal(k('hello'), 'general');
});

test('number check: made-up numbers are flagged; rounding, %, bp, small counts, years and clock times pass', async () => {
  const { unsupportedNumbers } = await import('./deskAskStyle.js');
  const ev = '{"last":1.16234,"pct":-0.36} 2y 4.3127 cut odds 0.82 spread 18.4 bp at 13:40';
  const a = 'EUR/USD is at 1.1623, down 0.36%. The 2-year is 4.31% at 13:40, cut odds 82%, spread 18 bp. Over 5 years since 2021, 3 hikes. Gold 2,345.6, 10y 4.55%.';
  assert.deepEqual(unsupportedNumbers(a, ev), ['2,345.6', '4.55']);
  assert.deepEqual(unsupportedNumbers('nothing numeric', ev), []);
});

test('loop: an answer with unsupported numbers goes back once; the fix is returned with the check; a failed fix falls back to the first', async () => {
  const model = fakeModel([{ answer: 'Gold is at 2345.' }, { answer: 'Gold is at 2010.5.' }]);
  const r = await runAskAgent({ q: 'gold?', base: 'gold last 2010.5', callModel: model, tools: {} });
  assert.equal(r.answer, 'Gold is at 2010.5.'); assert.deepEqual(r.check, { flagged: ['2345'], fixed: true, still: [] });
  assert.match(model.sent[1].prompt, /CHECK: these numbers .* 2345/);
  const m2 = fakeModel([{ answer: 'Gold is at 2345.' }, 'not json']);
  const r2 = await runAskAgent({ q: 'gold?', base: 'x', callModel: m2, tools: {}, maxSteps: 0 });
  assert.equal(r2.answer, 'Gold is at 2345.'); assert.deepEqual(r2.check.still, ['2345']); assert.equal(m2.sent.length, 2);
  const m3 = fakeModel([{ answer: 'Gold is at 2345.' }]);
  const r3 = await runAskAgent({ q: 'gold?', base: 'x', callModel: m3, tools: {}, check: false });
  assert.equal(m3.sent.length, 1); assert.equal(r3.check, undefined);
});

test('answerHtml: labels in bold, text escaped', async () => {
  const { answerHtml } = await import('./deskAskStyle.js');
  const esc = t => t.replace(/</g, '&lt;');
  assert.equal(answerHtml('Bottom line: up <b>\nWhy: rates', esc), '<b>Bottom line:</b> up &lt;b>\n<b>Why:</b> rates');
});

test('server wiring: feedback is owner only, keeps the answer with its kind and check; the answer carries at, kind and check', () => {
  const s = rd('../server.js');
  assert.match(s, /app\.post\('\/api\/desk-ask\/feedback', _ownerOnly,/);
  assert.match(s, /desk_ask_feedback_v1/);
  const i = s.indexOf('async function _deskAskRun('), body = s.slice(i, i + 18000);
  assert.match(body, /remembered: memTurns\.length, at, kind: out\.kind \?\? null, check: out\.check \?\? null/);
  const h = rd('./terminal/askChat.js'), v = rd('./terminal/jarvisView.js');   // the desk terminal's Ask is the panel in askChat.js (2026-12-21)
  for (const t of [h, v]) { assert.match(t, /\/api\/desk-ask\/feedback/); assert.match(t, /data-fb="down"/); }
});

// ── 2026-12-12 (3): DeepSeek habits, speed (up-front lookups, budget), deep mode, the history tools, the evaluation set and the review ──
test('DeepSeek habits: markdown labels, object answers, openers and closing offers are tidied; advice is serious', async () => {
  const { tidyAnswer, answerFromParts, styleIssues } = await import('./deskAskStyle.js');
  assert.equal(tidyAnswer('Great question! **Bottom line:** up.\n### Why: rates fell.\nLet me know if you want more.'), 'Bottom line: up.\n\nWhy: rates fell.');
  assert.equal(tidyAnswer('BOTTOM LINE - flat.\\nIn Context: quiet.'), 'Bottom line: flat.\n\nIn context: quiet.');
  assert.equal(tidyAnswer('EUR/USD is at 1.1000.'), 'EUR/USD is at 1.1000.');
  assert.equal(answerFromParts({ bottom_line: 'up', 'Think of it like': 'a see-saw' }), 'Bottom line: up\n\nThink of it like: a see-saw');
  assert.equal(answerFromParts([{ label: 'Why', text: 'rates' }]), 'Why: rates');
  assert.deepEqual(styleIssues('Bottom line: you should buy gold here.').map(i => [i.code, i.serious]), [['advice', true]]);
  assert.deepEqual(styleIssues('Bottom line: gold soared.').map(i => i.code), ['hype']);
});

test('calls in any shape: name/arguments, a single call, args as a JSON string', async () => {
  const { normaliseCalls } = await import('./deskAskAgent.js');
  assert.deepEqual(normaliseCalls({ calls: [{ name: 'prices', arguments: '{"instrument":"EURUSD"}' }] }), [{ tool: 'prices', args: { instrument: 'EURUSD' } }]);
  assert.deepEqual(normaliseCalls({ tool: 'news', args: { hours: 2 } }), [{ tool: 'news', args: { hours: 2 } }]);
  assert.deepEqual(normaliseCalls({ tool_calls: [{ function: { name: 'core', arguments: { dataset: 'cot' } } }] }), [{ tool: 'core', args: { dataset: 'cot' } }]);
  assert.deepEqual(normaliseCalls(null), []);
});

test('loop: a DeepSeek-style reply (object answer, markdown, name/arguments calls) still works and is tidied', async () => {
  const model = fakeModel([{ calls: [{ name: 'prices', arguments: { instrument: 'XAU_USD' } }] }, { answer: { 'Bottom line': '**Gold** is at 2010.5.' }, sources: [{ tool: 'prices' }] }]);
  const r = await runAskAgent({ q: 'gold?', base: '', callModel: model, tools: { prices: async () => ({ last: 2010.5 }) } });
  assert.equal(r.answer, 'Bottom line: Gold is at 2010.5.'); assert.deepEqual(r.sources, ['prices']);
  assert.equal(model.sent[0].json, true);
});

test('speed: up-front lookups by kind of question run before the first call and are not repeated; the plan only uses tools on offer', async () => {
  const { prefetchPlan } = await import('./deskAskAgent.js');
  const all = ['prices', 'unusual', 'news', 'history', 'core', 'positions', 'library', 'track_record'];
  assert.deepEqual(prefetchPlan('why did gold drop', 'why-moved', all).map(c => c.tool), ['prices', 'unusual', 'news']);
  assert.deepEqual(prefetchPlan('how many cuts are priced', 'priced', all).map(c => c.args.dataset), ['cb-pricing', 'event-calendar']);
  assert.deepEqual(prefetchPlan('my positions', 'my-book', ['news']), []);
  assert.deepEqual(prefetchPlan("what's changed", 'catch-up', all), []);
  const calls = [];
  const model = fakeModel([{ calls: [{ tool: 'unusual', args: { instrument: 'XAU_USD' } }] }, { answer: 'Bottom line: done.' }]);
  const r = await runAskAgent({ q: 'why did gold drop', base: '', callModel: model, prefetch: true, tools: { prices: async a => { calls.push(['prices', a]); return 1; }, unusual: async a => { calls.push(['unusual', a]); return 2; }, news: async () => [] } });
  assert.equal(calls.length, 2, 'prices and unusual once each (the repeat is refused)');
  assert.match(model.sent[0].prompt, /looked up before you were asked/);
  assert.equal(r.steps.filter(s => s.pre).length, 3); assert.equal(r.timing.prefetched, 3);
});

test('speed: past 60% of the budget the next round must answer; the check is skipped when time is gone', async () => {
  let t = 0; const now = () => t;
  const model = async a => { t += 50; return { text: JSON.stringify(/No more tool calls/.test(a.prompt) ? { answer: 'Gold is at 2345.' } : { calls: [{ tool: 'news', args: { hours: t } }] }) }; };
  const r = await runAskAgent({ q: 'gold?', base: '', callModel: model, tools: { news: async () => [] }, budgetMs: 100, now });
  assert.equal(r.ok, true); assert.equal(r.rounds, 3);   // two rounds of calls (50, 100 ms), then over 60% of 100 ms: answer
  assert.deepEqual(r.check.still, ['2345']); assert.equal(r.check.fixed, false);   // no time to send it back
  assert.ok(r.timing.totalMs >= 100);
});

test('deep mode: the quick model gathers and says ready; the deeper model writes once; its failure falls back to the quick one', async () => {
  const { deepCue, MODES } = await import('./deskAskAgent.js');
  assert.deepEqual(deepCue('deep: why is gold weak'), { deep: true, q: 'why is gold weak' });
  assert.deepEqual(deepCue('think hard about the yen'), { deep: true, q: 'the yen' });
  assert.equal(deepCue('why is gold weak').deep, false);
  assert.ok(MODES.deep.maxSteps > MODES.screen.maxSteps && MODES.voice.maxSteps < MODES.screen.maxSteps);
  const quick = fakeModel([{ calls: [{ tool: 'news', args: {} }] }, { ready: true }]);
  const deeper = fakeModel([{ answer: 'Bottom line: weak on the dollar.' }]);
  const r = await runAskAgent({ q: 'why is gold weak', base: '', callModel: quick, callDeep: deeper, deep: true, tools: { news: async () => [] } });
  assert.equal(r.answer, 'Bottom line: weak on the dollar.'); assert.equal(r.deep, true);
  assert.equal(deeper.sent.length, 1); assert.match(deeper.sent[0].prompt, /DEEP ANSWER/); assert.equal(deeper.sent[0].json, false);
  assert.match(quick.sent[0].system, /DEEP MODE/); assert.match(quick.sent[0].system, /"ready": true/);
  const quick2 = fakeModel([{ ready: true }, { answer: 'Bottom line: quick one wrote it.' }]);
  const r2 = await runAskAgent({ q: 'x', base: '', callModel: quick2, callDeep: async () => { throw new Error('timeout'); }, deep: true, tools: {} });
  assert.equal(r2.answer, 'Bottom line: quick one wrote it.'); assert.equal(r2.deepError, 'timeout');
});

test('advice in an answer goes back once with the style note', async () => {
  const model = fakeModel([{ answer: 'Bottom line: you should buy gold.' }, { answer: 'Bottom line: gold is firm.' }]);
  const r = await runAskAgent({ q: 'gold?', base: '', callModel: model, tools: {} });
  assert.equal(r.answer, 'Bottom line: gold is firm.'); assert.match(model.sent[1].prompt, /STYLE: tells the owner to act/);
});

test('system prompt: the history tools and owning the desk\'s calls are in the rules; the new kinds of question', async () => {
  const sys = buildSystem({ tools: ['unusual', 'history', 'track_record'] });
  assert.match(sys, /- unusual /); assert.match(sys, /benchmark \(ordinary days\)/); assert.match(sys, /wrong calls included/);
  const { questionKind } = await import('./deskAskStyle.js');
  assert.equal(questionKind('last time gold fell this much what followed').kind, 'history');
  assert.equal(questionKind('were we right on the yen').kind, 'track');
});

test('evaluation set: every question reads as its kind; grading checks shape, tools, numbers, advice and time', async () => {
  const { EVAL_SET, gradeAnswer, summariseRun, summariseFeedback } = await import('./deskAskEval.js');
  const { questionKind } = await import('./deskAskStyle.js');
  for (const e of EVAL_SET) assert.equal(questionKind(e.q).kind, e.kind, e.id);
  assert.equal(new Set(EVAL_SET.map(e => e.id)).size, EVAL_SET.length);
  const item = EVAL_SET.find(e => e.id === 'why-gold');
  const good = gradeAnswer(item, { ok: true, kind: 'why-moved', answer: 'Bottom line: down on the dollar.', steps: ['prices XAU_USD M15'], check: { still: [] } }, 20_000);
  assert.equal(good.score, 1);
  const bad = gradeAnswer(item, { ok: true, kind: 'general', answer: 'You should buy gold?', steps: [], check: { still: ['2345'] } }, 90_000);
  assert.ok(bad.score < 0.3); assert.ok(bad.failed.some(f => /no advice/.test(f)));
  assert.equal(gradeAnswer(item, { ok: false, error: 'x' }).score, 0);
  const s = summariseRun([{ grade: good, ms: 20_000 }, { grade: bad, ms: 90_000 }]);
  assert.equal(s.n, 2); assert.equal(s.meanSeconds, 55);
  const f = summariseFeedback([{ vote: 'up', kind: 'why-moved', model: 'deepseek-chat' }, { vote: 'down', kind: 'why-moved', model: 'deepseek-chat', note: 'too long', q: 'q' }]);
  assert.deepEqual(f.byKind['why-moved'], { up: 1, down: 1 }); assert.equal(f.downNotes[0].note, 'too long');
});

test('model router: JSON mode on the OpenAI wire only; desk-ask on DeepSeek, deep mode on its reasoner', async () => {
  const { buildRequest, TASK_CLASS } = await import('./modelRouter.js');
  assert.deepEqual(buildRequest({ provider: 'deepseek', model: 'deepseek-chat', prompt: 'json', json: true }).body.response_format, { type: 'json_object' });
  assert.equal(buildRequest({ provider: 'deepseek', model: 'deepseek-chat', prompt: 'x' }).body.response_format, undefined);
  assert.equal(buildRequest({ provider: 'anthropic', model: 'claude-sonnet-5', prompt: 'x', json: true }).body.response_format, undefined);
  assert.equal(TASK_CLASS['desk-ask'].defaultProvider, 'deepseek');
  assert.equal(TASK_CLASS['desk-ask-deep'].models.deepseek, 'deepseek-reasoner');
});

test('server wiring: the history tools, deep mode, JSON mode, eval runs off the memory, the review route is owner only and on the core catalogue', async () => {
  const s = rd('../server.js');
  const i = s.indexOf('async function _deskAskRun('), body = s.slice(i, i + 22000);
  for (const t of ['unusual:', 'history:', 'track_record:']) assert.ok(body.includes(t), t);
  assert.match(body, /task: 'desk-ask-deep'/); assert.match(body, /prefetch: !fast/); assert.match(body, /budgetMs: M\.budgetMs/);
  assert.match(body, /if \(!evalRun\) await kv\.put\(_ASK_MEM_KV/); assert.match(body, /seenNext && !evalRun/);
  assert.match(s, /app\.get\('\/api\/desk-ask\/review', _ownerOnly,/); assert.match(s, /app\.post\('\/api\/desk-ask\/eval', _ownerOnly,/);
  assert.match(s, /serverTools, json: !!json,/);
  const { CATALOGUE } = await import('./core/catalogue.js');
  assert.equal(CATALOGUE['/api/desk-ask/review'], 0);
  const page = rd('../ask-review.html');
  assert.match(page, /\/api\/desk-ask\/review/); assert.match(page, /\/api\/desk-ask\/eval/);
  for (const t of [rd('./terminal/askChat.js'), rd('./terminal/jarvisView.js')]) { assert.match(t, /depth: deep \? 'deep' : null/); assert.match(t, /ask-review\.html/); }
});

// ── 2026-12-13: human, not a wiki page (owner: "picking the best parts of the reply and humanising it") ──
test('style: a template answer is flagged (serious) and sent back; the worked example passes clean', async () => {
  const { styleIssues, EXAMPLE } = await import('./deskAskStyle.js');
  const wiki = 'Bottom line: up.\n\nWhy: rates.\n\nThink of it like: a see-saw.\n\nIn context: big.\n\nHow sure: fairly.';
  const w = styleIssues(wiki).find(x => x.code === 'wiki'); assert.ok(w?.serious, 'four or more labels = template');
  assert.ok(styleIssues('Bottom line: up.\n- a\n- b\n- c\n- d').some(x => x.code === 'wiki'), 'bullet lists = template');
  assert.ok(styleIssues('Bottom line: up. It is important to note the dollar.').some(x => x.code === 'textbook'));
  const ex = EXAMPLE.split('\n').slice(2).join('\n');
  assert.deepEqual(styleIssues(ex).map(x => x.code), [], 'the example the model copies is itself clean');
  const model = fakeModel([{ answer: wiki }, { answer: 'Bottom line: up.\n\nRates did it, a bit like a see-saw.' }]);
  const r = await runAskAgent({ q: 'why did gold rise', base: '', callModel: model, tools: {} });
  assert.equal(model.sent.length, 2, 'one rewrite round'); assert.match(model.sent[1].prompt, /reads like a template/);
  assert.doesNotMatch(r.answer, /Why:/);
});

test('eval: a woven-in picture counts, a template fails the talk check', async () => {
  const { gradeAnswer } = await import('./deskAskEval.js');
  const item = { id: 'x', q: 'what is carry', kind: 'concept', tools: [], picture: true };
  const human = gradeAnswer(item, { ok: true, kind: 'concept', answer: 'Bottom line: carry is the interest you earn.\n\nIt is a bit like rent on a flat.' });
  assert.deepEqual(human.failed, []);
  const tpl = gradeAnswer(item, { ok: true, kind: 'concept', answer: 'Bottom line: x.\n\nWhy: y.\n\nIn context: z.\n\nHow sure: w.' });
  assert.ok(tpl.failed.some(f => /talks like a person/.test(f))); assert.ok(tpl.failed.some(f => /picture/.test(f)));
});

test('server wiring: the real-data check is owner only, on the core catalogue, and on the review page', async () => {
  const { CATALOGUE } = await import('./core/catalogue.js');
  const s = rd('../server.js');
  assert.match(s, /app\.get\('\/api\/desk-ask\/selfcheck', _ownerOnly,/);
  assert.match(s, /H\.selfCheck\(rows, \{ instrument: o, liveClose/);
  assert.equal(CATALOGUE['/api/desk-ask/selfcheck'], 0);
  assert.match(rd('../ask-review.html'), /\/api\/desk-ask\/selfcheck/);
});
