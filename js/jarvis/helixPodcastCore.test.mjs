import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFactPack, templateDialogue, factGate, numbersIn, matchNumber, allowedFrom, lint, chaptersOf, parseDialogue, scriptFor, dialoguePrompt, sayMove, earNum,
  conceptFor, CONCEPTS, GLOSSARY, PLAN, CHAPTERS, SIGNOFF, PART_OF, wordCount, repairScript, polishScript, polishCheck, polishPrompt, POLISH_RULES, splitGlossary, markTaught, podEpisodeId, REEXPLAIN_DAYS,
  cbFromCore, CAST, seatOf,
} from './helixPodcastCore.js';
import { podcastVoices, podAuthOk, releaseFromQuery } from './helixPodcast.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { PARTS, validateEpisode, publishedText, podcastRss, validatePublished } from './helixBroadcastCore.js';
import { VIDEO_PARTS, podcastRows } from './helixMediaCore.js';

const NOW = Date.parse('2026-11-27T07:45:00Z');
const RAW = {
  news: { ok: true, items: [
    { title: 'Fed speaker says policy is well placed', ms: NOW - 3600e3, source: 'Fed', tier: 1, topic: 'central bank', touches: ['USD'] },
    { title: 'Traders buy the dip as stocks rally', ms: NOW - 3600e3, source: 'X', tier: 1, topic: 'other', touches: [] },          // banned word: never used
    { title: 'Ceasefire talks resume in the Gulf', ms: NOW - 7200e3, source: 'Reuters', tier: 3, topic: 'geopolitics', touches: ['EQUITIES'] },
  ] },
  gpr: { ok: true, level: 143.6, z: -0.38, trend: 'falling', asOfDate: '2026-11-23' },
  events: [
    { country: 'US', event: 'Nonfarm Payrolls', impact: 'high', ms: NOW + 20 * 3600e3, estimate: '150K', prev: '120K' },
    { country: 'US', event: 'Unemployment Rate', impact: 'high', ms: NOW + 20 * 3600e3, estimate: '4.2%', prev: '4.1%' },
    { country: 'JP', event: 'Bank Holiday', impact: 'holiday', ms: NOW + 3600e3 },
  ],
  rr: { ok: true, summaryText: 'ALL: 167 releases (6 live). 30 min: moved as expected 66% of 29, priced in 17% of 24 clear surprises; 4 h: as expected 65%.', live: [], recent: [
    { family: 'NFP', country: 'US', ccy: 'USD', event: 'Non-farm payrolls', ms: NOW - 20 * 3600e3, at: new Date(NOW - 20 * 3600e3).toISOString(), surprise: { direction: 'above', size: 'large', actual: '250K', estimate: '150K' },
      markets: [{ id: 'eurusd', label: 'EUR/USD', unit: '%', m30: -0.31, usual30: 0.18 }, { id: 'zt', label: 'US 2y note', unit: '%', m30: -0.09, usual30: 0.05 }] },
    ...[1, 2, 3].map(i => ({ family: 'NFP', country: 'US', ccy: 'USD', event: 'Non-farm payrolls', ms: NOW - i * 30 * 864e5, surprise: {}, markets: [{ id: 'eurusd', label: 'EUR/USD', unit: '%', m30: 0.2 + i / 100 }] })),
  ] },
  // the core central-bank pricing store (/api/core/cb-pricing; the podcast's priced facts read it since 2026-12-03)
  core: { ok: true, dataset: 'cb-pricing', asOf: '2026-11-27T06:30:00Z', data: { banks: {
    USD: { status: 'priced', source: { label: '30-day fed funds', asOf: '2026-11-27T06:30:00Z' }, policy: 3.875, m12: { bp: 70, date: '2027-10-27' }, meetings: [] },
    EUR: { status: 'priced', source: { label: '3M ESTR', asOf: '2026-11-27T06:30:00Z' }, policy: 2.5, m12: { bp: 52, date: '2027-10-28' }, meetings: [{ date: '2026-12-17', stepBp: 21.9, cumBp: 21.9, rate: 2.719, prob: 0.88 }] },
    NZD: { status: 'calendar-only', source: null, policy: 2.75, m12: null, meetings: [] },
  } } },
  fed: { ok: true, asOf: '2026-11-25', currentRange: '375bps - 400bps', windows: [{ ref: '2026-12-16', hike: 96.9, cut: 1.39 }] },
  cot: { ok: true, reportDate: '2026-11-17', instruments: { EURUSD: { crowd: -1, pct: 1 }, GOLD: { crowd: 0 } } },
  // the core rates-read and risk-state (2026-12-23), cut to what the pack reads
  rates: { ok: true, stale: false, data: { ccys: { USD: { bank: 'Fed', y2: { level: 4.61, date: '2026-11-25', stale: false, chg: { d20: { bp: -9 } } }, policy: { rate: 3.875, asOf: '2026-11-25', source: 'Fed funds target range, midpoint' } } }, us: { y10: { level: 4.85, date: '2026-11-25', stale: false, chg: { d20: { bp: -14 } } }, s2s10: { bp: 24, date: '2026-11-25', pct: 31, n: 85, stale: false, chg: {} } } } },
  risk: { ok: true, stale: false, data: { direction: 'neutral', score: 0.1, components: { vixLevel: { asOf: '2026-11-25T23:59:00Z' } } } },
  real: { ok: true, rows: [{ id: 'US_REAL_10Y', value: 2.73, chg5dBp: -15, source: 'FRED DFII10', date: '2026-11-25' }] },
  fred: { vix: [{ date: '2026-11-26', value: 26.36 }] },
  extra: { series: { move: [{ date: '2026-11-26', value: 104.2 }] } },
};
const TR = {
  win: 1,
  idea: { steps: [{ key: 'oil', label: 'Oil (WTI)', text: '-1.9%' }, { key: 'bei', label: 'Inflation expectations', text: '+3bp' }], broken: true, weakest: 'broken', storyId: 'oil-bei',
    q: [{ n: 3, body: '5 of 8 testable links across the whole chain are holding over 1 day.' }, { n: 8, body: 'If Oil (WTI) drifts back inside its noise band (±0.67%) the story is over.' }] },
  stories: { byWin: { 5: { steps: [{ key: 'us10y', text: '-22bp' }, { key: 'real', text: '-15bp' }], storyId: 'x' } } },
  ft: { verdict: 'partial', lead: { key: 'nq', label: 'Growth stocks (Nasdaq)', text: '+2.1%' }, moved: 1, of: 4 },
  clocks: { rows: [{ key: 'gold', label: 'Gold', state: 'opposed', short: '+2.4%', long: '-5.8%' }] },
};
const SCORE = { nDays: 3, to: '2026-11-26', all: { hits: 7, n: 10, rate: 0.7, lo: 0.4, hi: 0.89 }, kinds: { a: { label: 'A big move so far', n: 5, hits: 4, rate: 0.8 }, b: { label: 'A quiet start', n: 5, hits: 3, rate: 0.6 } } };
const pack = (kind = 'daily', extra = {}) => buildFactPack({ kind, nowMs: NOW, raw: RAW, tr: TR, scorecard: SCORE, evidence: DESK_EVIDENCE, ...extra });
const FLASH = { key: '2026-11-26|USD|13:30', ccy: 'USD', ms: NOW - 20 * 3600e3, name: 'Non-farm payrolls' };

test('the fact pack: every fact is a spoken sentence with a source, and the date leads', () => {
  const p = pack();
  assert.equal(p.kind, 'daily'); assert.deepEqual(p.plan, PLAN.daily);
  assert.equal(p.facts[0].id, 'date'); assert.match(p.facts[0].say, /Friday 27 November/);
  for (const f of p.facts) { assert.ok(f.say.length > 5, f.id); assert.ok(f.src, `${f.id} has a source`); assert.ok(f.seg in CHAPTERS, f.id); }
  const ids = p.facts.map(f => f.id);
  for (const id of ['chain', 'link', 'agree', 'follow', 'gpr', 'rx-0', 'rx-0-m', 'path-EUR', 'm12-USD', 'vix', 'us2y', 'risk', 'real10', 'crowd', 'up-0', 'why-NFP', 'usual-NFP', 'score-all', 'invalid', 'scenarios', 'signoff']) assert.ok(ids.includes(id), `missing ${id}`);
  assert.ok(!p.facts.some(f => /buy the dip/i.test(f.say)), 'a headline with a banned word is never in the pack');
  assert.match(p.facts.find(f => f.id === 'path-EUR').say, /about 22 basis points of hiking.*roughly 88 percent/);
  assert.match(p.facts.find(f => f.id === 'usual-NFP').say, /EUR\/USD about 0\.\d+ percent, either way.*base rate, not a prediction/);
  assert.ok(p.facts.some(f => /^base-/.test(f.id) && /Evidence Book grade: (VALIDATED|NULL|UNDERPOWERED|CONTEXT)/.test(f.say)), 'base rates carry their grade');
  assert.ok(p.glossary.some(g => g.term === 'basis point'));
  assert.ok(p.concept && CONCEPTS.some(c => c.id === p.concept.id));
});

test('the weekly reads the week story; the flash reads the release and what is priced for its currency', () => {
  const w = pack('weekly');
  assert.match(w.facts.find(f => f.id === 'chain').say, /over the week: the US ten-year yield down 22 basis points/);
  assert.ok(w.facts.some(f => f.id === 'move'), 'the weekly carries bond vol');
  const f = pack('flash', { release: FLASH });
  assert.deepEqual(f.plan, PLAN.flash);
  assert.match(f.facts.find(x => x.id === 'release-name').say, /release flash on US Non-farm payrolls/);
  assert.match(f.facts.find(x => x.id === 'rx-0').say, /came in at 250K against a consensus of 150K, above forecasts, a large surprise/);
  assert.ok(!f.facts.some(x => x.seg === 'concept' || x.seg === 'scorecard'), 'no idea or scorecard in a flash');
  assert.ok(f.facts.some(x => x.id === 'base-surprise-size'));
});

test('a missing feed leaves the pack whole, with the gap listed', () => {
  const p = buildFactPack({ kind: 'daily', nowMs: NOW, raw: {}, tr: null, scorecard: null, evidence: DESK_EVIDENCE });
  assert.ok(p.missing.some(m => /story/.test(m))); assert.ok(p.missing.some(m => /scorecard/.test(m)));
  assert.ok(p.facts.some(f => f.id === 'none'), 'says there is nothing on the calendar');
  assert.ok(factGate(templateDialogue(p), p).ok);
});

test('numbers as heard: digits, decimals, thousands, ordinals, clock times and number words; names and tenors are not claims', () => {
  const v = numbersIn('EUR/USD fell 0.31% at 13:30, the 2-year and the S&P 500 too, on the 28th; about forty-three basis points, one hundred and five, two point five, and three things');
  const by = k => v.filter(x => x.kind === k).map(x => x.value);
  assert.deepEqual(by('digit'), [0.31, 28]);
  assert.deepEqual(by('time'), ['13:30']);
  assert.deepEqual(by('word'), [43, 105, 2.5]);
  assert.deepEqual(numbersIn('1,250 jobs').map(x => x.value), [1250]);
});

test('matching: spoken rounding, nearest 5 or 10 for big numbers, fraction to percent; a stray number fails', () => {
  const a = { values: [21.9, 0.88, 143.6, 4.61, 0.31], times: new Set(['13:30']) };
  const ok = (raw, value, decimals = 0, kind = 'digit') => matchNumber({ raw, value, decimals, kind }, a);
  assert.ok(ok('22', 22)); assert.ok(ok('21.9', 21.9, 1)); assert.ok(ok('20', 20), 'about 20 for 21.9');
  assert.ok(ok('88', 88), '0.88 said as 88 percent'); assert.ok(ok('144', 144)); assert.ok(ok('140', 140)); assert.ok(ok('4.6', 4.6, 1)); assert.ok(ok('-0.3', -0.3, 1));
  assert.ok(!ok('23', 23)); assert.ok(!ok('4.7', 4.7, 1)); assert.ok(!ok('150', 150)); assert.ok(!ok('1.20', 1.2, 2));
  assert.ok(matchNumber({ kind: 'time', value: '13:30' }, a)); assert.ok(!matchNumber({ kind: 'time', value: '14:00' }, a));
});

test('the lint: trade words and forecasts are caught, curve words and the inflation target are not', () => {
  for (const bad of ['You could go long the euro', 'Traders should sell gold', 'a price target of 1.20', 'We expect the dollar to firm', 'The yen will rise', 'set a stop-loss', 'buying dollars', 'speculators are short']) assert.ok(lint(bad).length, bad);
  for (const fine of ['the long end of the curve sold off', 'short-dated bonds', 'the inflation target of two percent', "the Fed's target range", 'for a long time', 'in short, nothing moved', 'a sell-off in bonds', 'short-rate futures']) assert.deepEqual(lint(fine), [], fine);
});

test('the gate: the template passes for every kind; an invented number and a banned phrase fail with their lines', () => {
  for (const [k, ex] of [['daily', {}], ['weekly', {}], ['flash', { release: FLASH }]]) {
    const p = pack(k, ex), t = templateDialogue(p), g = factGate(t, p);
    assert.ok(g.ok, `${k}: ${JSON.stringify(g.violations)}`);
    assert.ok(t.some(s => s.speaker === 'HOST') && t.some(s => s.speaker === 'ANALYST'));
    assert.ok(t.at(-2).text.includes(SIGNOFF), `${k} ends with the description-only line`);
  }
  const p = pack();
  const g = factGate([{ speaker: 'HOST', text: 'Euro-dollar fell 0.31 percent.' }, { speaker: 'ANALYST', text: 'It is now at 1.0832 and traders should sell.' }], p);
  assert.equal(g.ok, false);
  assert.deepEqual(g.violations.map(v => [v.line, v.type, v.token]), [[1, 'number', '1.0832'], [1, 'phrase', 'sell'], [1, 'phrase', 'should']]);
  assert.equal(factGate([{ speaker: 'HOST', text: 'Hello.' }], p).violations[0].token, 'both voices must speak');
});

test('the template explains jargon once, voices the eight-question spine, and keeps the chapters in plan order', () => {
  const p = pack(), t = templateDialogue(p), ch = chaptersOf(t);
  assert.deepEqual(ch.map(c => c.title), ['Welcome', 'The story', 'News and how markets reacted', 'What is priced', 'What is coming up', 'The idea', 'How did Helix do', 'What would change the picture', 'Sign-off']);
  assert.equal(ch[0].index, 0); assert.ok(ch.every((c, i) => i === 0 || c.index > ch[i - 1].index));
  const bp = t.filter(s => s.text.includes(GLOSSARY['basis point'].plain));
  assert.equal(bp.length, 1, 'basis point explained once');
  assert.ok(t.some(s => /not a tested signal/.test(s.text)), 'a way of thinking is labelled as untested');
  assert.ok(wordCount(t) > 600);
});

test('concepts rotate by date, and the weekly takes a different one', () => {
  assert.notEqual(conceptFor('2026-11-27').id, conceptFor('2026-11-28').id);
  assert.notEqual(conceptFor('2026-11-29', 'weekly').id, conceptFor('2026-11-29').id);
  for (const c of CONCEPTS) for (const t of c.terms) assert.ok(GLOSSARY[t], `${c.id}: ${t} in the glossary`);
  for (const c of CONCEPTS) if (c.evidence) assert.ok(DESK_EVIDENCE.some(e => e.id === c.evidence), `${c.id}: evidence ${c.evidence} exists`);
});

test('dialogue parsing: the JSON contract, "HOST:" lines, unknown speakers dropped, chapters carried', () => {
  const j = parseDialogue(JSON.stringify({ segments: [{ chapter: 'The story', speaker: 'host', text: 'Hi.' }, { speaker: 'BOB', text: 'x' }, { speaker: 'ANALYST', text: 'Yes.' }] }));
  assert.deepEqual(j, [{ speaker: 'HOST', text: 'Hi.', chapter: 'The story' }, { speaker: 'ANALYST', text: 'Yes.', chapter: 'The story' }]);
  const l = parseDialogue('HOST: One.\n**ANALYST**: Two.\nnoise');
  assert.deepEqual(l.map(s => s.speaker), ['HOST', 'ANALYST']);
  assert.deepEqual(parseDialogue('not json'), []);
});

test('the prompt carries the rules, the exemplars, the glossary and the fact pack; the retry lists the violations', () => {
  const p = pack(), a = dialoguePrompt(p), b = dialoguePrompt(p, [{ line: 3, type: 'number', token: '1.0832' }]);
  assert.match(a.system, /Use ONLY numbers that appear in the fact pack/); assert.match(a.system, /British English/);
  assert.match(a.prompt, /Style exemplars/); assert.match(a.prompt, /FACT PACK/); assert.match(a.prompt, /basis point/);
  assert.ok(!/failed the fact gate/.test(a.prompt)); assert.match(b.prompt, /failed the fact gate.*1\.0832/);
});

const good = p => JSON.stringify({ segments: [{ chapter: 'The story', speaker: 'HOST', text: 'Oil fell 1.9 percent.' }, { chapter: 'The story', speaker: 'ANALYST', text: 'And inflation expectations rose 3 basis points.' }] });
test('scriptFor: a clean model script is used in one call, with the sign-off added', async () => {
  const p = pack(); let n = 0;
  const out = await scriptFor(p, { callModel: async a => { n++; assert.equal(a.task, 'helix-podcast'); return { text: good(p), provider: 'deepseek', model: 'deepseek-chat', usage: { in: 1, out: 1 } }; }, polish: false });
  assert.equal(n, 1); assert.equal(out.model.used, true); assert.equal(out.gate.ok, true);
  assert.equal(out.segments.at(-2).chapter, 'Sign-off'); assert.equal(out.chapters[0].title, 'The story');
});
test('scriptFor: a gate failure is retried ONCE with the violations, then the template', async () => {
  const p = pack(); const prompts = [];
  const bad = JSON.stringify({ segments: [{ speaker: 'HOST', text: 'Gold will rise to 2,900.' }, { speaker: 'ANALYST', text: 'Yes.' }] });
  const out = await scriptFor(p, { callModel: async a => { prompts.push(a.prompt); return { text: bad }; } });
  assert.equal(prompts.length, 2); assert.match(prompts[1], /failed the fact gate/);
  assert.equal(out.model.used, false); assert.equal(out.model.fallback, 'template'); assert.ok(out.gate.ok);
  const fixed = await scriptFor(p, { callModel: async a => (/failed the fact gate/.test(a.prompt) ? { text: good(p) } : { text: bad }) });
  assert.equal(fixed.model.used, true); assert.equal(fixed.model.tries, 2);
});
test('scriptFor: a long script failing on a few phrases is REPAIRED (the failing sentences dropped) and kept, in one call', async () => {
  const p = pack(); let n = 0;
  const filler = i => ({ chapter: 'The story', speaker: i % 2 ? 'ANALYST' : 'HOST', text: 'That is the part a learner needs to hear, said slowly and plainly, one idea at a time for the ear.' });
  const segs = [{ chapter: 'The story', speaker: 'HOST', text: 'Oil fell 1.9 percent. You should watch that closely.' }, ...Array.from({ length: 20 }, (_, i) => filler(i)),
    { chapter: 'The story', speaker: 'ANALYST', text: 'We expect more of the same.' }];
  const out = await scriptFor(p, { callModel: async () => { n++; return { text: JSON.stringify({ segments: segs }) }; }, polish: false });
  assert.equal(n, 1); assert.equal(out.model.used, true); assert.ok(out.gate.ok); assert.equal(out.model.repaired.sentencesDropped, 2);
  assert.equal(out.segments[0].text, 'Oil fell 1.9 percent.'); assert.ok(!out.segments.some(s => /should|We expect/.test(s.text)));
  assert.equal(repairScript(segs, p, { ok: false, violations: [{ line: -1, type: 'shape', token: 'both voices must speak' }] }), null);
});
const talk = JSON.stringify({ segments: [{ chapter: 'The story', speaker: 'HOST', text: 'Oil fell 1.9 percent.' }, { chapter: 'The story', speaker: 'ANALYST', text: 'Huh.' },
  { chapter: 'The story', speaker: 'ANALYST', text: 'Yeah, and inflation expectations rose 3 basis points.' }] });
test('conversation pass: a clean rewrite is used (second call), sign-off kept, recorded on the model', async () => {
  const p = pack(); const calls = [];
  const out = await scriptFor(p, { callModel: async a => { calls.push(a); return { text: calls.length === 1 ? good(p) : talk, provider: 'deepseek' }; } });
  assert.equal(calls.length, 2); assert.equal(calls[1].system, POLISH_RULES); assert.match(calls[1].prompt, /inflation expectations rose 3 basis points/);
  assert.equal(out.model.polished.used, true); assert.ok(out.gate.ok);
  assert.equal(out.segments[2].text, 'Yeah, and inflation expectations rose 3 basis points.'); assert.equal(out.segments.at(-2).chapter, 'Sign-off');
});
test('conversation pass: a dropped number, a banned word, a bad length or a thrown call keep the original (the reason is kept per chapter)', async () => {
  const p = pack();
  const base = await scriptFor(p, { callModel: async () => ({ text: good(p) }), polish: false });
  const seg = (sp, t, ch = 'The story') => ({ chapter: ch, speaker: sp, text: t });
  const run = async reply => polishScript(base.segments, base.gate, p, { callModel: async () => { if (reply instanceof Error) throw reply; return { text: JSON.stringify({ segments: reply }) }; } });
  const why = r => r.polished.chapters[0].why;
  let r = await run([seg('HOST', 'Oil fell quite a bit.'), seg('ANALYST', 'And inflation expectations rose 3 basis points.')]);
  assert.equal(r.polished.used, false); assert.match(why(r), /numbers dropped: 1\.9/); assert.equal(r.segs, base.segments);
  r = await run([seg('HOST', 'Oil fell 1.9 percent, so you should watch it.'), seg('ANALYST', 'And inflation expectations rose 3 basis points.')]);
  assert.equal(why(r), 'fact gate');
  r = await run([seg('HOST', 'Oil fell 1.9 percent.'), seg('ANALYST', 'And inflation expectations rose 3 basis points.', 'The idea')]);
  assert.equal(r.polished.used, true); assert.ok(r.segs.filter(s => s.chapter !== 'Sign-off').every(s => s.chapter === 'The story'), 'the chapter title is the original one, whatever the reply says');
  r = await run([seg('HOST', 'Oil fell 1.9 percent, and that is a move people noticed all across the desk this week, plainly and clearly.'), seg('ANALYST', 'And inflation expectations rose 3 basis points.')]);
  assert.match(why(r), /^length/);
  r = await run(new Error('DeepSeek 502'));
  assert.match(r.polished.why, /model failed: DeepSeek 502/); assert.equal(r.segs, base.segments);
  assert.equal(polishCheck(base.segments, base.segments, p).ok, true);
  assert.ok(!polishPrompt(base.segments, p).prompt.includes('Sign-off'));
});
test('conversation pass: chapter by chapter, a failing chapter keeps its lines, the others keep their rewrite; a thrown call stops the rest', async () => {
  const p = pack();
  const s = (ch, sp, t) => ({ chapter: ch, speaker: sp, text: t });
  const orig = [s('The story', 'HOST', 'Oil fell 1.9 percent.'), s('The story', 'ANALYST', 'And inflation expectations rose 3 basis points.'),
    s('The idea', 'HOST', 'Oil fell 1.9 percent again.'), s('The idea', 'ANALYST', 'And inflation expectations rose 3 basis points again.'),
    s('What would change the picture', 'HOST', 'Oil fell 1.9 percent once more.'), s('What would change the picture', 'ANALYST', 'And expectations rose 3 basis points.')];
  const gate0 = factGate(orig, p); assert.ok(gate0.ok);
  const replies = [
    [s('', 'HOST', "Oil's down 1.9 percent."), s('', 'ANALYST', 'Yeah, and inflation expectations rose 3 basis points.')],
    [s('', 'HOST', 'Oil fell a lot again.'), s('', 'ANALYST', 'And inflation expectations rose 3 basis points again.')],   // drops 1.9: kept as written
  ];
  let n = 0;
  const r = await polishScript(orig, gate0, p, { callModel: async () => { const i = n++; if (i === 2) throw new Error('DeepSeek 502'); return { text: JSON.stringify({ segments: replies[i] }) }; } });
  assert.equal(n, 3); assert.equal(r.polished.used, true); assert.equal(r.polished.chaptersRewritten, 1);
  assert.deepEqual(r.polished.chapters.map(c => c.used), [true, false, false]); assert.match(r.polished.chapters[2].why, /model failed/);
  assert.equal(r.segs[0].text, "Oil's down 1.9 percent."); assert.equal(r.segs[2].text, 'Oil fell 1.9 percent again.'); assert.equal(r.segs[4].text, 'Oil fell 1.9 percent once more.');
  assert.ok(r.gate.ok);
});
test('conversation pass: the template (model not used) is never sent for a rewrite', async () => {
  const p = pack(); let n = 0;
  const out = await scriptFor(p, { callModel: async () => { n++; throw new Error('down'); } });
  assert.equal(n, 1); assert.equal(out.model.polished, undefined);
});
test('scriptFor: a model FAILURE stops at once and uses the template (no retry: the paid-API rule)', async () => {
  const p = pack(); let n = 0;
  const out = await scriptFor(p, { callModel: async () => { n++; throw Object.assign(new Error('DeepSeek 502'), { provider: 'deepseek' }); } });
  assert.equal(n, 1); assert.equal(out.model.fallback, 'template'); assert.match(out.model.reason, /model failed: DeepSeek 502/); assert.ok(out.gate.ok);
  const none = await scriptFor(p, { useModel: false, callModel: async () => { throw new Error('never'); } });
  assert.equal(none.model.tries, 0);
});
test('scriptFor: a cut-off reply counts as a gate failure', async () => {
  const p = pack(); let n = 0;
  const out = await scriptFor(p, { callModel: async () => { n++; return { text: good(p), stop_reason: 'max_tokens' }; } });
  assert.equal(n, 2); assert.equal(out.model.fallback, 'template');
});

test('speech helpers', () => {
  assert.equal(sayMove('-1.9%'), 'down 1.9 percent'); assert.equal(sayMove('+3bp'), 'up 3 basis points'); assert.equal(sayMove('+1bp'), 'up 1 basis point'); assert.equal(sayMove('0%'), 'flat');
  assert.equal(earNum(21.94), '22'); assert.equal(earNum(0.314), '0.31'); assert.equal(earNum(-2.46), '2.5');
});

test('podcast parts: three new audio-only parts, kept out of the video lists, with their own feed titles and note text', () => {
  for (const p of Object.values(PART_OF)) assert.ok(PARTS[p], p);
  assert.ok(!VIDEO_PARTS.some(p => p.startsWith('podcast')));
  assert.equal(validatePublished({ videoId: 'abcdefghijk', title: 't', part: 'podcast-daily' }).ok, false, 'a podcast part is never a YouTube video');
  const v = validateEpisode({ id: '2026-11-27-podcast-daily', title: 'H.E.L.I.X. Daily · Fri 27 Nov', part: 'podcast-daily', seconds: 540 }, 5000);
  assert.ok(v.ok); assert.equal(v.ep.part, 'podcast-daily');
  const rss = podcastRss([{ ...v.ep, at: '2026-11-27T08:00:00Z' }], 'https://x/api/helix/podcast/k');
  assert.match(rss, /<title>Daily podcast · H\.E\.L\.I\.X\. Daily · Fri 27 Nov<\/title>/);
  assert.match(publishedText({ kind: 'podcast', part: 'podcast-weekly', title: 'W', url: 'https://x/feed.xml', seconds: 1300 }), /Weekly podcast is up[\s\S]*built for the ear/);
  assert.equal(podcastRows([{ id: 'abcdef1', part: 'podcast-flash', title: 'F', at: '2026-11-27T08:00:00Z' }], '/f')[0].part, 'podcast-flash');
});

test('voices: Edge by default (two distinct natural voices), ElevenLabs only with a key and both ids', () => {
  const e = podcastVoices({});
  assert.equal(e.provider, 'edge'); assert.notEqual(e.HOST.edge, e.ANALYST.edge); assert.match(e.HOST.edge, /^en-(GB|US)-/); assert.match(e.ANALYST.edge, /Ava|Libby|Emma/); assert.match(e.HOST.edgeFallback, /RyanNeural/); assert.match(e.ANALYST.edgeFallback, /LibbyNeural/);
  assert.equal(podcastVoices({ HELIX_POD_VOICE_HOST: 'en-GB-RyanNeural' }).HOST.edgeFallback, null, 'no fallback to the same voice');
  assert.equal(podcastVoices({ ELEVENLABS_API_KEY: 'k', HELIX_POD_ELEVEN_HOST: 'abcdefgh12' }).provider, 'edge');
  assert.equal(podcastVoices({ ELEVENLABS_API_KEY: 'k', HELIX_POD_ELEVEN_HOST: 'abcdefgh12', HELIX_POD_ELEVEN_ANALYST: 'zyxwvuts98' }).provider, 'eleven');
});
test('auth: a matching push token only; nothing configured means owner session only', () => {
  assert.equal(podAuthOk('secret-value-1234', {}), false);
  assert.equal(podAuthOk('', { HELIX_PODCAST_SECRET: 'secret-value-1234' }), false);
  assert.equal(podAuthOk('secret-value-1234', { HELIX_PODCAST_SECRET: 'secret-value-1234' }), true);
  assert.equal(podAuthOk('secret-value-1234', { KV_WRITE_SECRET: 'secret-value-1234' }), true);
  assert.equal(podAuthOk('wrong-value-12345', { HELIX_PODCAST_SECRET: 'secret-value-1234' }), false);
});
test('the flash release from the query', () => {
  assert.equal(releaseFromQuery({}), null);
  assert.deepEqual(releaseFromQuery({ releaseMs: '1795613400000', releaseKey: 'k', releaseCcy: 'USD', releaseName: 'CPI <b>' }), { key: 'k', ccy: 'USD', ms: 1795613400000, name: 'CPI  b ' });
});
test('conversation pass: grouping the same move said three times into one sentence passes; the rules ask for it', () => {
  const p = pack();
  const s = (sp, t) => ({ chapter: 'The story', speaker: sp, text: t });
  const orig = [s('HOST', 'What did oil do?'), s('ANALYST', 'Oil fell 1.9 percent. Brent fell 1.9 percent. WTI fell 1.9 percent. And inflation expectations rose 3 basis points.')];
  const next = [s('HOST', 'What did oil do?'), s('ANALYST', 'Oil fell 1.9 percent, Brent and WTI alike.'), s('HOST', 'And inflation expectations?'), s('ANALYST', 'Up 3 basis points.')];
  assert.equal(polishCheck(orig, next, p).ok, true);
  assert.match(POLISH_RULES, /No repetition/); assert.match(POLISH_RULES, /Humanise the stock phrases/);
});

test('taught terms: explained in the last 21 days = used freely, older or never = explained; the prompt says so', () => {
  const g = [{ term: 'the VIX', plain: 'x', why: 'y' }, { term: 'basis point', plain: 'x', why: 'y' }, { term: 'real yield', plain: 'x', why: 'y' }];
  const sp = splitGlossary(g, { 'the VIX': '2026-11-30', 'basis point': '2026-11-01', junk: 5 }, '2026-12-02');
  assert.deepEqual(sp.known, ['the VIX']); assert.deepEqual(sp.explain.map(x => x.term), ['basis point', 'real yield']);
  assert.equal(REEXPLAIN_DAYS, 21);
  assert.deepEqual(markTaught({ a: '2026-11-01' }, ['the VIX'], '2026-12-02'), { a: '2026-11-01', 'the VIX': '2026-12-02' });
  const p = pack(); const pr = dialoguePrompt({ ...p, known: ['the VIX'] }).prompt;
  assert.match(pr, /ALREADY EXPLAINED.*a new listener may be here.*the VIX: a measure/); assert.ok(!/ALREADY EXPLAINED/.test(dialoguePrompt(p).prompt));
  assert.equal(podEpisodeId('flash', '2026-12-02', { key: '2026-12-02|CHF|07:30' }), '2026-12-02-podcast-flash-2026-12-02-chf-07-30');
  assert.equal(podEpisodeId('weekly', '2026-12-06'), '2026-12-06-podcast-weekly');
});

test('CORE BRAIN (2026-12-03): the priced facts read the core pricing store; every priced bank has a path; the core down = no priced facts, said in missing', () => {
  const v = cbFromCore(RAW.core);
  assert.deepEqual(Object.keys(v.banks).sort(), ['EUR', 'USD'], 'calendar-only banks are left out');
  assert.deepEqual(v.banks.EUR.path.meetings[0], { date: '2026-12-17', stepBp: 21.9, cumBp: 21.9, rate: 2.719, probMove: 0.88, direction: 'hike' });
  assert.equal(v.banks.USD.path, null); assert.equal(v.banks.EUR.m12.bp, 52);
  assert.equal(cbFromCore({ ok: true, data: { banks: { USD: { status: 'priced', meetings: [{ date: '2026-12-09', stepBp: 31 }] } } } }).banks.USD.path.meetings[0].probMove, 1, 'capped at 100%');
  assert.equal(cbFromCore(null), null); assert.equal(cbFromCore({ ok: false, error: 'x' }), null);
  const p = pack();
  assert.match(p.facts.find(f => f.id === 'm12-USD').src, /^\/api\/core\/cb-pricing \(30-day fed funds\)$/);
  const down = buildFactPack({ kind: 'daily', nowMs: NOW, raw: { ...RAW, core: null }, tr: TR, scorecard: SCORE, evidence: DESK_EVIDENCE });
  assert.ok(!down.facts.some(f => /^(path|m12)-/.test(f.id)), 'no priced facts without the core (never the old feed)');
  assert.ok(down.missing.some(m => /core central-bank pricing store/.test(m)));
  const usd = { ...RAW, core: { ok: true, asOf: '2026-11-27T06:30:00Z', data: { banks: { USD: { ...RAW.core.data.banks.USD, meetings: [{ date: '2026-12-09', stepBp: 28.5, cumBp: 28.5, rate: 4.16, prob: 1.14 }] } } } } };
  const f = buildFactPack({ kind: 'daily', nowMs: NOW, raw: usd, tr: TR, scorecard: SCORE, evidence: DESK_EVIDENCE }).facts.find(x => x.id === 'path-USD');
  assert.match(f.say, /about 29 basis points of hiking.*roughly 100 percent/);
  assert.equal(f.data.probMove, 1);
  const say = (stepBp) => buildFactPack({ kind: 'daily', nowMs: NOW, raw: { ...RAW, core: { ok: true, data: { banks: { USD: { ...RAW.core.data.banks.USD, meetings: [{ date: '2026-12-09', stepBp }] } } } } }, tr: TR, scorecard: SCORE, evidence: DESK_EVIDENCE }).facts.find(x => x.id === 'path-USD');
  assert.match(say(-0.7).say, /futures price almost no change, putting the chance of a move at roughly 3 percent/);
  assert.match(say(-20).say, /about 20 basis points of cutting/); assert.equal(say(-20).data.pricedBp, -20);
});

test('speakable: grunts the voices would spell out ("Mm." heard as letters) never reach the audio', async () => {
  const { speakable } = await import('./helixPodcastCore.js');
  const out = speakable([{ speaker: 'HOST', text: 'Mm.' }, { speaker: 'HOST', text: 'Huh.' }, { speaker: 'HOST', text: 'Mm, and how did price react?' }, { speaker: 'ANALYST', text: 'Right. Hmm, so what next?' }, { speaker: 'ANALYST', text: 'The summer figure held.' }]);
  assert.deepEqual(out.map(x => x.text), ['Right.', 'Right.', 'And how did price react?', 'Right. So what next?', 'The summer figure held.']);
  assert.equal(out[0].speaker, 'HOST');
});

// owner, 9 Dec 2026: every podcast the way the gold episode was made: the four-host cast, a line-up per show
test('the cast: each show names its own line-up in the prompt, and finished scripts carry the names, never HOST/ANALYST', async () => {
  assert.deepEqual(CAST.flash, ['SOPHIE', 'HANNAH', 'TOM']); assert.deepEqual(CAST.weekly, ['SOPHIE', 'TOM', 'HANNAH', 'GRAHAM']);
  const pf = dialoguePrompt(pack('flash')).prompt, pw = dialoguePrompt(pack('weekly')).prompt;
  assert.match(pf, /The cast.*SOPHIE \(the host.*HANNAH \(macro strategist.*TOM \(quant/); assert.ok(!/GRAHAM \(/.test(pf));
  assert.match(pw, /GRAHAM \(sceptic/);
  assert.ok(!/"HOST"\|"ANALYST"/.test(dialoguePrompt(pack()).system));
  // a model script in the new names passes the gate; one voice alone does not
  const p = pack(), four = [{ chapter: 'The story', speaker: 'SOPHIE', text: 'Oil fell 1.9 percent.' }, { chapter: 'The story', speaker: 'HANNAH', text: 'And inflation expectations rose 3 basis points.' }];
  assert.equal(factGate(four, p).ok, true);
  assert.ok(factGate(four.map(s => ({ ...s, speaker: 'TOM' })), p).violations.some(v => v.token === 'both voices must speak'));
  assert.ok(factGate([{ ...four[0], speaker: 'HOST' }, { ...four[1], speaker: 'SOPHIE' }], p).violations.some(v => v.token === 'both voices must speak'));   // HOST is Sophie
  // parse "NAME: text" lines too
  assert.deepEqual(parseDialogue('GRAHAM: Oil fell 1.9 percent.\nTOM: Yes.').map(s => s.speaker), ['GRAHAM', 'TOM']);
  // the template (HOST/ANALYST) and a model script in the old names come out as SOPHIE and TOM
  const t = await scriptFor(p, { useModel: false });
  assert.ok(t.segments.every(s => ['SOPHIE', 'TOM'].includes(s.speaker)));
  const m = await scriptFor(p, { callModel: async () => ({ text: good(p) }), polish: false });
  assert.deepEqual([...new Set(m.segments.map(s => s.speaker))].sort(), ['SOPHIE', 'TOM']);
  assert.equal(seatOf('ANALYST'), 'TOM'); assert.equal(seatOf('HANNAH'), 'HANNAH');
});

test('flashDesc: what printed and how the lead market moved, from the pack; the reaction record or the bare release when there is no snapshot', async () => {
  const { flashDesc } = await import('./helixPodcastCore.js');
  const f = (id, say) => ({ id, seg: 'release', say }), name = f('release-name', 'This is a release flash on UK CPI y/y, which printed at 07:00 London time.'), dayWords = 'Wednesday 16 December';
  const a = flashDesc({ dayWords, facts: [name, f('snap-print', 'CPI on the year came in at 3.6 percent against 3.7 percent expected.'), f('snap-GBPUSD', 'In the first five minutes sterling dollar fell 0.07 percent. It was down 0.2 percent after half an hour. Now, 88 minutes on, it is down 0.28 percent.'), f('snap-shared', 'US data came out at the same minute.')] });
  assert.equal(a, 'UK CPI y/y, out at 07:00 London time on Wednesday 16 December. CPI on the year came in at 3.6 percent against 3.7 percent expected. In the first five minutes sterling dollar fell 0.07 percent. It was down 0.2 percent after half an hour. US data came out at the same minute. Then what is priced and what is coming up.');
  const rx = t => f('rx-0', `UK CPI y/y, on Wednesday at ${t} London time, came in at 3.6% against a consensus of 3.7%, below forecasts.`);
  assert.match(flashDesc({ dayWords, facts: [name, rx('07:00'), f('rx-0-m', 'In the half hour after: Gold up 0.09 percent against a usual first half hour of about 0.2 percent.')] }), /It came in at 3\.6% against a consensus of 3\.7%, below forecasts\. In the half hour after: Gold up 0\.09 percent\. Then/);
  assert.match(flashDesc({ dayWords, facts: [name, rx('09:30')] }), /December\. What came out, what is priced/, 'another release is never borrowed');
  assert.equal(flashDesc({ facts: [] }), '');
});

test('the podcast hears the plumbing read and credit with its stress line (2026-12-19), both pass the pack lint, none without the reads', async () => {
  const { plumbingSay, creditSay } = await import('./helixPodcastCore.js');
  const funding = { ok: true, plumbing: { asOf: '2026-12-18', steps: [{ id: 'amount', state: 'flat' }, { id: 'fed', state: 'adding' }, { id: 'through', state: 'at the floor', prev: 'firm', changed: true }, { id: 'tap', state: 'used on calendar dates' }, { id: 'offshore', state: 'dear' }] } };
  const credit = { state: 'widening', stressFloorBp: 450, rows: [{ id: 'BAMLH0A0HYM2', oas: 371, chg20d: 19, pctile1y: 97, pctile5y: 96, pctile5yWindow: { years: 3 }, asOf: '2026-12-17' }] };
  assert.match(plumbingSay(funding), /the Fed is adding cash/); assert.match(plumbingSay(funding), /getting cash through went from firm to at the floor/); assert.match(plumbingSay(funding), /not a warning or a forecast/);
  assert.equal(creditSay(credit), "US high-yield credit spread, as of 17 December: 371 basis points, the 97th percentile of the past year, 19 basis points wider over 20 sessions; the desk's stress line is 450 basis points.", 'the core sentence, word for word');
  assert.equal(plumbingSay(null), ''); assert.equal(plumbingSay({ ok: false, plumbing: funding.plumbing }), ''); assert.equal(creditSay({ rows: [] }), '');
  const pack = buildFactPack({ kind: 'daily', nowMs: Date.parse('2026-12-18T07:00:00Z'), raw: { funding, credit }, evidence: DESK_EVIDENCE });
  const ids = pack.facts.map(f => f.id);
  assert.ok(ids.includes('plumbing') && ids.includes('credit'), ids.join(','));
  const bare = buildFactPack({ kind: 'daily', nowMs: Date.parse('2026-12-18T07:00:00Z'), raw: {}, evidence: DESK_EVIDENCE });
  assert.ok(!bare.facts.some(f => f.id === 'plumbing' || f.id === 'credit'));
});
