// node js/jarvis/helixEditorCore.test.mjs
import assert from 'node:assert/strict';
import { numbersIn, allowedNumbers, numberOk, guardText, tradeOk, editorPack, applyEditor, printClean, readingStats, EDITOR_SYSTEM, editorPrompt } from './helixEditorCore.js';

// numbers
assert.deepEqual(numbersIn('Gold rose 2.59% to 4,212.5; EUR/USD -0.15 at 07:00'), ['2.59', '4212.5', '-0.15', '07', '00']);
const allowed = allowedNumbers({ a: 2.594, b: 4212.5, c: -0.15, t: '07:00' });
assert.ok(numberOk('2.6', allowed), 'rounded to the precision written');
assert.ok(numberOk('2.59', allowed));
assert.ok(numberOk('4,212.5'.replace(',', ''), allowed));
assert.ok(numberOk('4212', allowed), 'a whole number of a pack value');
assert.ok(!numberOk('2.7', allowed), 'a new number fails');
assert.ok(!numberOk('37', allowed), 'an invented count fails');
assert.ok(numberOk('3', allowed), 'small counts are free');
assert.ok(numberOk('0.0259', allowed) && numberOk('259', allowed), 'a unit said two ways (bp and %)');
assert.ok(tradeOk('Below that line, they tend to sell into falls and buy into rises.'), 'a mechanism with they');

// the guards drop whole sentences
const g = guardText('Gold rose 2.6%. It may reach 4400 next. Buy the dip here. Dealers sell rallies near the strike.', allowed);
assert.equal(g.text, 'Gold rose 2.6%. Dealers sell rallies near the strike.');
assert.equal(g.dropped.length, 2);
assert.ok(tradeOk('Dealers sell rallies to stay hedged.'), 'a mechanism stays');
assert.ok(!tradeOk('This looks bullish for gold.'));
assert.ok(!tradeOk('You should buy gold.'));
assert.ok(!tradeOk('Go long euro-dollar into the print.'));
assert.ok(tradeOk('Gold had a sell-off after the print.'));

// the pack: only the edition's own fields, never a desk call
const e = {
  date: '2026-12-11', part: 'evening', standfirst: ['Good evening.', 'Gold leads.'], lead: ['Gold rose 2.6%.'],
  markets: [{ key: 'gold', name: 'Gold', oc: 2.594, usual: 0.9, x: 2.88 }, { key: 'eurusd', name: 'EUR/USD', oc: -0.15, usual: 0.3, x: -0.5 }],
  sections: [{ id: 'markets', name: 'Markets', items: [{ title: 'Gold', text: 'Gold rose 2.6%.', figure: { value: '2.6%', label: 'gold' } }] }],
  story: { headline: 'Gold runs', say: 'Real yields fell.', against: 'The dollar held.', question: 'Does gold hold above 4200?', stories: [] },
};
const prev = { id: '2026-12-11-morning', date: '2026-12-11', part: 'morning', question: 'Will CPI move rates?' };
const pack = editorPack(e, prev);
assert.equal(pack.board.up, 1); assert.equal(pack.board.down, 1);
assert.equal(pack.previous_question.question, 'Will CPI move rates?');
assert.ok(!JSON.stringify(pack).includes('"call"'));
assert.ok(editorPrompt(pack).includes('"edition"'));
assert.ok(EDITOR_SYSTEM.includes('NO TRADING ADVICE'));

// applyEditor: guarded fields, fallbacks, ok flag
const out = {
  headline: 'Gold has its biggest day in weeks.',
  dek: 'Gold rose 2.6%, almost three times a usual day. Buy gold now.',
  three: [
    { title: 'Gold ran', text: 'Gold rose 2.6%, about 2.9 times its usual day.', watch: 'A close back under 4200 would change the picture.' },
    { title: 'The euro was quiet', text: 'Euro-dollar moved 0.15%, half a usual day.', watch: 'Nothing changes until it moves.' },
    { title: 'Invented', text: 'Oil fell 7.7%.', watch: '' },
  ],
  followUp: { question: 'x', answer: 'CPI came and went; rates barely moved.' },
  word: { term: 'Real yield', text: 'The interest rate after inflation. When it falls, gold tends to look better.' },
  story: { title: 'Why gold ran', text: 'Real yields fell. The dollar held.' },
  chapters: [{ id: 'markets', title: 'The board', text: 'Gold rose 2.6%.' }, { id: 'nope', title: 'x', text: 'y' }],
  signoff: 'Same time tomorrow, if the markets allow it.',
};
const r = applyEditor(out, pack);
assert.ok(r.ok);
assert.equal(r.fields.headline, 'Gold has its biggest day in weeks');
assert.equal(r.fields.dek, 'Gold rose 2.6%, almost three times a usual day.', 'the trade sentence went');
assert.equal(r.fields.three.length, 2, 'the item with an invented number went');
assert.equal(r.fields.followUp.question, 'Will CPI move rates?', 'the follow-up quotes the real question, not the model');
assert.deepEqual(Object.keys(r.fields.chapters), ['markets'], 'only chapters that exist');
assert.ok(r.dropped.some(d => d.why.startsWith('number')));
assert.ok(r.dropped.some(d => d.why === 'trade wording'));
assert.ok(readingStats(r.fields).words > 10);
assert.ok(!applyEditor({}, pack).ok, 'an empty reply is not ok, and leaves no fields');
assert.deepEqual(applyEditor(null, pack).fields, {});

// the print clean-up
assert.equal(printClean('W T I fell 2 percent while the S and P 500 rose.'), 'WTI fell 2% while the S&P 500 rose.');
assert.equal(printClean('Starting with the markets. Gold rose.'), 'Gold rose.');
assert.equal(printClean('The U S dollar and the E C B.'), 'The US dollar and the ECB.');
assert.equal(printClean('Yields rose 12 basis points.'), 'Yields rose 12bp.');

// the story cards: only as a full set, in order
const e2 = { ...e, story: { ...e.story, stories: [{ title: 'A', text: 'Gold rose 2.6%.' }, { title: 'B', text: 'x' }] } };
const p2 = editorPack(e2, null);
assert.equal(applyEditor({ headline: 'H', three: out.three, story: { text: 'Gold rose.', cards: [{ title: 'a', text: 'Gold rose 2.6%.' }, { title: 'b', text: 'Quiet.' }] } }, p2).fields.story.cards.length, 2);
assert.equal(applyEditor({ headline: 'H', three: out.three, story: { text: 'Gold rose.', cards: [{ title: 'a', text: 'Gold rose 2.6%.' }] } }, p2).fields.story.cards.length, 0, 'a short set is not used');
assert.deepEqual(editorPack({ ...e, board: { up: 5, dn: 8, quiet: 37, n: 50 } }).board, { markets: 50, up: 5, down: 8, barely_moving: 37, over_twice_a_usual_day: 1 }, 'the programme\'s own count');
// watch levels and the chart: only a levels market and a number from the data; the chart only from the list
const e3 = { ...e, levels: { markets: [{ key: 'EURUSD', name: 'Euro-dollar', price: 1.0777, flip: 1.0827 }] }, charts: { series: { hy: { key: 'hy', name: 'HY', last: 3.65, min: 3, max: 3.65, rank: 100, chg20: 0.35, points: [['2026-10-01', 3]] } }, pick: 'hy' } };
const p3 = editorPack(e3, null);
const r3 = applyEditor({ headline: 'H', three: [
  { title: 'A', text: 'Gold rose 2.6% while the euro slipped.', watch: 'The euro back above 1.0827.', level: { market: 'EURUSD', price: 1.0827, side: 'above' } },
  { title: 'B', text: 'Gold rose 2.6%.', watch: 'x', level: { market: 'EURUSD', price: 1.2, side: 'above' } },
  { title: 'C', text: 'Gold rose 2.6%.', watch: 'x', level: { market: 'GOLD', price: 2.6, side: 'above' } }],
  chart: { key: 'hy', title: 'Credit', caption: 'The spread is at 3.65%, the top of its window.' } }, p3);
assert.deepEqual(r3.fields.three.map(t => t.level), [{ market: 'EURUSD', price: 1.0827, side: 'above' }, null, null]);
assert.equal(r3.dropped.filter(d => d.why.startsWith('watch level')).length, 2);
assert.equal(r3.fields.chart.key, 'hy');
assert.equal(applyEditor({ headline: 'H', three: out.three, chart: { key: 'nope', caption: 'x' } }, p3).fields.chart, undefined);
// the evening: no desk story, the Editor's story is still kept, with no cards
const pe = editorPack({ ...e, story: null });
const se = applyEditor({ headline: 'H', three: out.three, story: { title: 'The day', text: 'Gold rose 2.6%.', cards: [{ title: 'x', text: 'y' }] } }, pe).fields.story;
assert.equal(se.text, 'Gold rose 2.6%.'); assert.deepEqual(se.cards, []);
console.log('helixEditorCore: ok');

// A NUMBER NEVER TRAVELS ALONE in the Editor (2026-12-19): a field raising a ruled topic without its context is dropped whole; the headline and dek together
{
  const { contextGuard } = await import('./helixEditorCore.js');
  const rules = [{ id: 'funding', topic: 'funding', trigger: /reverse repo|safety buffer/i, needs: [['whether the Fed is adding', /adding|draining|bill/i]], note: 'n' }];
  const f = { headline: 'The safety buffer is nearly empty', dek: 'Money markets are tight', three: [{ title: 'Repo', text: 'The reverse repo is near zero.', watch: 'w' }, { title: 'Gold', text: 'Gold rose.', watch: 'w' }, { title: 'Repo 2', text: 'The reverse repo is near zero, but the Fed is adding through bill buying.', watch: 'w' }],
    chapters: { a: { title: 'x', text: 'The reverse repo is gone.' }, b: { title: 'y', text: 'Stocks rose.' } }, word: { term: 'repo', text: 'The reverse repo is a cushion.' } };
  const dropped = [];
  contextGuard(f, rules, dropped);
  assert.equal(f.headline, undefined); assert.equal(f.dek, undefined);
  assert.deepEqual(f.three.map(x => x.title), ['Gold', 'Repo 2']);
  assert.deepEqual(Object.keys(f.chapters), ['b']); assert.equal(f.word, undefined);
  assert.ok(dropped.every(d => /^missing context: funding needs whether the Fed is adding/.test(d.why)), JSON.stringify(dropped));
  const g = { headline: 'Calm day', three: [] }; contextGuard(g, [], []); assert.equal(g.headline, 'Calm day');      // no rules, nothing touched
}
// 2026-12-23: the level belongs to its item; a refused headline or a claimed part costs only itself; the last issue is followed up; a move across markets is one entry
{ const E = await import('./helixEditorCore.js'), P = E.editorPack({ ...e3, since: { from: '2026-12-23-morning', said: 'this morning', items: [{ title: 'A', watch: 'Core PCE at 13:30' }] }, unusual: [{ name: 'Gold', text: 'The widest range by this time of day in 20 trading days' }] });
  const item = (title, text, watch, level = null) => ({ title, text, watch, level }), base = { headline: 'Gold leads', dek: 'Quiet elsewhere.', three: [item('Kiwi slips', 'The New Zealand dollar fell.', 'Euro-dollar below 1.0827.', { market: 'EURUSD', price: 1.0827, side: 'below' }), item('Gold', 'Gold rose.', 'The next release.'), item('Oil', 'Oil fell.', 'Stocks data.')], since: [{ said: 'Watch core PCE at 13:30', happened: 'It came in as expected.' }] };
  const a = E.applyEditor(base, P); assert.equal(a.fields.three[0].level, null); assert.ok(!/1\.0827/.test(a.fields.three[0].watch), 'a euro level is not a kiwi story'); assert.equal(a.fields.since.said, 'this morning'); assert.equal(a.fields.since.items.length, 1); assert.equal(P.how_unusual[0].market, 'Gold'); assert.ok(Array.isArray(P.moves_grouped));
  assert.equal(E.applyEditor({ ...base, headline: 'Gold explodes higher' }, P).ok, false, 'no headline: the rewrite is asked for, nothing unchecked is published');
  const c = E.salvageClaims(E.applyEditor({ ...base, headline: 'Oil leads' }, P).fields, [{ quote: 'Oil leads' }, { quote: 'It came in as expected.' }]); assert.equal(c.ok, true); assert.equal(c.fields.headline, 'Kiwi slips'); assert.equal(c.fields.since, undefined, 'the follow-up is covered by the claims check too');
  const st = { title: 'Gold', text: 'Gold rose. Oil fell. Little else moved.', against: 'One market, not many. A quiet close in silver would show it.', cards: [] }, ag = E.applyEditor({ ...base, headline: 'Gold leads the day', story: st }, P); assert.equal(ag.fields.story.against, st.against, 'the case against is kept'); assert.equal(E.applyEditor({ ...base, story: { ...st, against: 'Time to buy gold.' } }, P).fields.story.against, null, 'and guarded like the rest');
  const sv = E.salvageClaims(ag.fields, [{ quote: 'One market, not many.' }]); assert.equal(sv.ok, true); assert.equal(sv.fields.story.against, null, 'the case against is all or nothing: a piece taken out takes the box');
  const half = 'This was a crash in disguise. Gold and palladium moved less than a usual day, which fits that reading.'; const hf = E.applyEditor({ ...base, story: { ...st, against: half } }, P); assert.equal(hf.fields.story.against, null); assert.ok(hf.fields.story.text, 'the story itself stays');
  { const e9 = { builtAt: '2026-12-24T21:00:54Z', released: [{ time: '03:44', event: 'Ueda Speaks', actual: null }, { time: '23:30', event: 'Tokyo Core CPI', forecast: '3.2%', actual: null }, { time: '13:30', event: 'Core PCE', actual: '0.2%' }] }; assert.deepEqual(E.laterToday(e9).map(c => c.event), ['Tokyo Core CPI']); assert.deepEqual(E.laterToday({ ...e9, builtAt: '2026-07-24T21:00:54Z' }).map(c => c.event), ['Tokyo Core CPI'], 'London time in summer too'); assert.deepEqual(E.laterToday({}), []); const pk = E.editorPack({ ...e3, ...e9 }); assert.equal(pk.still_to_come_tonight.length, 1); assert.equal(pk.released_today.length, 2); } assert.match(E.EDITOR_SYSTEM, /15\. THE CASE AGAINST/);
  assert.deepEqual(E.readingStats({ dek: 'Up 3.2%.', three: [{ text: 'Up 3.2%.' }], story: { text: 'Up 3.2%.' } }).repeated, ['3.2']); }
console.log('helixEditorCore context guard: ok');

// ── QUOTE THE CORE (2026-12-22): the core facts in the pack, and the consistency guard on the Editor's fields ──
await (async () => {
  const { coreFacts } = await import('./helixConsistency.js');
  const { editorPack: pack0, applyEditor: apply0, consistencyGuard, EDITOR_SYSTEM: SYS, EDITOR_VERSION: V } = await import('./helixEditorCore.js');
  const facts = coreFacts({ date: '2026-12-22',
    risk: { ok: true, stale: false, data: { direction: 'neutral', score: 0, issue: { date: '2026-12-22' }, components: { vixLevel: { asOf: '2026-12-21T23:59:00.000Z' } } } },
    credit: { stressFloorBp: 450, rows: [{ id: 'BAMLH0A0HYM2', oas: 365, asOf: '2026-12-18', chg20d: -11, pctile1y: 96 }] },
    vf: { ok: true, data: { sessionDate: '2026-12-22', instruments: { NQ: { hl_p50: 2.6, hl_p75: 3.49 }, GOLD: { hl_p50: 2.03, hl_p75: 2.68 } } } },
    book: { call: { available: true }, instruments: { NQ: { tag: 'U' }, GOLD: { tag: 'U' } } } });
  const e = { date: '2026-12-22', part: 'morning', sections: [{ id: 'tone', name: 'Market Tone', items: [{ title: 'Market tone', text: 'x' }] }, { id: 'ahead', name: 'The Outlook', items: [{ title: 'Ranges', text: 'Nasdaq about 2.6 percent, gold about 2.0 percent.' }] }], markets: [] };
  const pack = pack0(e, null, facts);
  assert.match(pack.core_facts, /^CORE FACTS/); assert.ok(pack.core_facts.includes('Core risk state: neutral')); assert.equal(pack0(e, null).core_facts, undefined, 'no facts, no block: the pack as before');
  assert.match(SYS, /8\. QUOTE THE CORE: core_facts holds the site's own words and figures/); assert.ok(V >= 5);
  const out = { headline: 'A hushed Asian morning: the yen firms, gold slips', dek: 'No stress gauges are flashing.',
    three: [{ title: 'The yen firms', text: 'The yen is the strongest currency today and sterling the weakest.', watch: 'Watch the yen.' }, { title: 'Gold slips', text: 'Gold has slipped to a three-week low.', watch: 'Watch gold.' }, { title: 'Oil', text: 'Oil rose overnight on a tanker attack near Hormuz.', watch: 'Watch oil.' }],
    chapters: [{ id: 'tone', title: 'Risk-off, but nothing is straining', text: 'The mood is risk-off. Gold is down and the safe-haven currencies are up.' },
      { id: 'ahead', title: "Today's ranges", text: 'The forecast median day range is about 2.6 for the Nasdaq and 2.0 for gold.' }],
    story: { title: 'Calm on the surface', text: 'It is Christmas week, and the board shows it.', cards: [] }, word: { term: 'spread', text: 'Credit spreads are still tight this week.' }, signoff: 'More tomorrow.' };
  const r = apply0(out, pack, { facts });
  assert.equal(r.ok, true); assert.equal(r.fields.three.length, 2, 'the "rose on a tanker attack" item is dropped');
  assert.deepEqual(Object.keys(r.fields.chapters), ['ahead'], 'the risk-off chapter is dropped; the page prints the programme\'s own tone scene for it');
  assert.equal(r.fields.word, undefined, 'credit described without the core sentence');
  assert.deepEqual(r.dropped.filter(d => /^contradicts the core/.test(d.why)).map(d => d.where).sort(), ['ch:tone', 'ch:tone.title', 'three2.text', 'word']);
  assert.match(r.dropped.find(d => d.where === 'ch:tone').why, /risk-word in ch:tone: ".*" \(says risk-off, the core says neutral\)/);
  // without facts the same reply passes through as before
  const plain = apply0(out, pack0(e, null), {});
  assert.equal(plain.fields.three.length, 3); assert.deepEqual(Object.keys(plain.fields.chapters).sort(), ['ahead', 'tone']);
  const f = { headline: 'Risk-off again', dek: 'x' }; const d = []; consistencyGuard(f, facts, d); assert.deepEqual(f, { dek: 'x' }, 'the headline goes, the dek stands on its own'); assert.equal(d.length, 1);
  consistencyGuard(f, null, d); assert.equal(d.length, 1);
})();

// ── THE WHOLE PASS (2026-12-23): one rewrite told what was wrong, then the offending sentences taken out, never a silent plain paper ──
await (async () => {
  const { editPass, salvageClaims, editorPack: P } = await import('./helixEditorCore.js');
  const pack = P({ date: '2026-12-23', part: 'evening', sections: [], markets: [] }), item = t => ({ title: t, text: `${t} did something today. It was an ordinary day for it.`, watch: 'Watch it.' });
  const good = { headline: 'Shares climb as oil slips', dek: 'A calm close.', three: [item('Shares'), item('Oil'), item('Gold')] };
  const high = q => ({ items: [{ severity: 'high', problem: 'unsupported', quote: q, why: 'not in the data' }] }), clean = { items: [] };
  const run = async (replies, checks) => { const prompts = []; let i = 0, c = 0; const p = await editPass({ pack, write: async x => { prompts.push(x); const r = replies[i++]; if (r instanceof Error) throw r; return { out: r, model: 'm' }; }, check: checks ? async () => checks[c++] : null }); return { p, prompts, calls: i, checks: c }; };
  let x = await run([good], [clean]); assert.equal(x.p.r.ok, true); assert.equal(x.calls, 1); assert.equal(x.p.repaired, null);
  x = await run([good, good], [high('Oil did something today.'), clean]); assert.equal(x.p.r.ok, true); assert.equal(x.p.repaired, 'rewritten'); assert.match(x.prompts[1], /held back by the checks[\s\S]*unsupported: "Oil did something today\."/);
  x = await run([good, good], [high('Oil did something today.'), high('Oil did something today.')]); assert.equal(x.p.r.ok, true); assert.equal(x.p.repaired, 'sentences taken out'); assert.doesNotMatch(JSON.stringify(x.p.r.fields), /Oil did something/); assert.equal(x.calls, 2, 'never a third call');
  x = await run([{ dek: 'x' }, { ...good, headline: '' }], [clean]); assert.equal(x.p.r.ok, false); assert.ok(x.p.withheld.length > 5, 'the reason is always given'); assert.equal(x.checks, 0, 'no paid check on an edit that already failed');
  x = await run([good, new Error('502')], [high('Oil did something today.')]); assert.equal(x.p.r.ok, true, 'a failed rewrite falls back to the first reply with the sentence out');
  await assert.rejects(run([new Error('down')], [clean]), /down/, 'the first call failing is not retried');
  assert.equal(salvageClaims(good, [{ quote: 'words that are nowhere in it' }]).ok, false, 'a claim that cannot be found cannot be shown to be gone');
})();
console.log('helixEditorCore edit pass: ok');
