// node --test js/deskFactCheck.test.mjs: the desk's text against the numbers it was given. The failing sentences are the ones the desk published on 24 and 25 December 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkClause, checkText, checkBook, factsFor, currencyLine, clausesOf } from './deskFactCheck.js';
import { checkStatement, checkStatements, actionOf } from './statementCheck.js';
import { publicBook } from './deskPublic.js';
import { regimeFxForDesk } from './deskPack.js';

const z = v => ({ z: v });
const fxf = { rows: [
  { ccy: 'EUR', factors: { carry: z(-0.08), surprise: z(-0.77), priceMom: z(-0.98), ratesMom: z(0.02) }, composite: z(-0.02) },
  { ccy: 'GBP', factors: { carry: z(0.73), surprise: z(-0.29), priceMom: z(-0.2), ratesMom: z(-0.25) }, composite: z(0.3) },
  { ccy: 'NZD', factors: { carry: z(0.08), surprise: z(1.66), priceMom: z(-0.41) }, composite: z(0.59) },
  { ccy: 'CHF', factors: { carry: z(-1.85), surprise: z(0.92), priceMom: z(-0.89) }, composite: z(-0.19) },
  { ccy: 'AUD', factors: { carry: z(1.27), surprise: z(-0.83), ratesMom: z(-1.66) }, composite: z(0.01) },
] };
const pack = { skills: { macro_economy: { feeds: { 'macro-scorecard': { data: { ranked: [{ ccy: 'AUD', composite: -0.29 }, { ccy: 'EUR', composite: 0.05 }] } } } },
  yields_curve: { feeds: { 'global-yields': { data: { rows: [{ ccy: 'EUR', gapToUs: -183.3, gapChg20d: -19.2 }, { ccy: 'GBP', gapToUs: -32.7, gapChg20d: -30.2 }] } } } },
  rates_cb: { feeds: { 'policy-rates': { data: { spreadToUsdBp: { CHF: -412, JPY: -262 } } }, 'cb-expectations': { data: { banks: { USD: { m3: { bp: 41.3 }, m6: { bp: 59.3 }, m12: { bp: 62.8 } } } } } } } } };
const core = { credit: { oas: 355, pct: 92, pctWindow: 'the past year', chg: -22 }, rates: { ccys: { EUR: { bank: 'ECB', policy: 2.75, gap: -183.3, gapDate: '2026-12-23' } } } };
const facts = factsFor({ pack, fxf, core });
const kept = (score, ...l) => ({ score, topLayers: l.map(([name, contribution]) => ({ name, contribution })) });
const rule = (s, ctx = {}) => checkClause(s, { facts, ...ctx })?.rule ?? null;

test('a figure belongs to its currency', () => {
  assert.equal(rule('the positive carry and rates momentum are overruled: carry +0.73 is small against a price momentum of -0.98.', { ccy: 'EUR' }), 'wrong-market');
  assert.match(checkClause('carry +0.73 is small.', { facts, ccy: 'EUR' }).held, /-0\.08; \+0\.73 is the pound's/);
  assert.equal(rule('surprise composite +0.59 is overruled.', { ccy: 'NZD' }), 'wrong-market');
  assert.equal(rule("The pound's carry score is +0.73 against New Zealand's +0.08.", { market: 'GBPNZD' }), null);
  assert.equal(rule('Swiss carry at -1.85 is the weakest in the set.', { market: 'CADCHF' }), null);
  assert.equal(rule("The New Zealand surprise score is +1.66 and the Swiss +0.92, but Swiss carry at -1.85 is the most negative.", { market: 'NZDCHF' }), null);
  assert.equal(rule('A weak euro and the weakest macro scorecard at -0.29 leave Australia the weakest currency in the set.', { market: 'EURAUD' }), null, 'the owner comes later in the clause');
  assert.equal(rule('the euro two-year gap 30.2bp', { ccy: 'EUR' }), 'wrong-market');
  assert.equal(rule("The franc's 412bp policy gap is the widest in the set.", { market: 'USDCHF' }), null);
});
test('signs: carry against the dollar, a layer against its number, the lean against the score', () => {
  assert.equal(rule('carry overruled: carry -1.85 is dollar-negative but the haven bid is absent and price momentum -0.89 confirms the weaker side.', { ccy: 'CHF' }), 'wrong-sign');
  assert.equal(rule('carry -1.85 is dollar-positive.', { ccy: 'CHF' }), null);
  const nz = { market: 'NZDUSD', kept: kept(0.152, ['Risk and credit', 0.21], ['Macro and value', -0.101]) };
  assert.equal(rule("The site's untested lean is bullish for the dollar, on risk and credit and data surprises.", nz), 'wrong-side');
  assert.equal(rule("The site's untested lean is bullish for the dollar, on risk and credit.", { market: 'USDJPY', kept: kept(0.258) }), null);
  assert.equal(rule('The site sees only an untested bullish lean: calm risk conditions point up.', { market: 'GBPCHF', kept: kept(0.181) }), null);
  const gn = { market: 'GBPNZD', kept: kept(-0.247, ['Risk and credit', -0.158], ['Data surprises', -0.108]) };
  assert.equal(rule('A positive risk-and-credit contribution is offset by data surprises and macro and value.', gn), 'wrong-sign');
  assert.equal(rule('The site finds no side: risk and credit lean mildly toward the Australian dollar, while data surprises and macro and value lean against it.', { market: 'AUDUSD', kept: kept(0.131, ['Risk and credit', 0.21], ['Data surprises', -0.07]) }), null);
  assert.equal(rule('risk and credit lean slightly toward the dollar.', { market: 'USDCAD', kept: kept(-0.147, ['Risk and credit', -0.21]) }), 'wrong-sign');
});
test('units, credit, moves priced, causes and logic', () => {
  assert.equal(rule('A break of the 5.39-hour median range high would weaken the read.'), 'wrong-unit');
  assert.equal(rule('Expect a quiet 24-hour range.'), null);
  assert.equal(rule('The site reads the Nasdaq as rising because calm credit leans up.'), 'credit');
  assert.equal(checkClause('calm credit leans up', { facts: { ...facts, core: { credit: { pct: 20 } } } }), null);
  assert.equal(rule('the USD axis +0.68 with 2.8 hikes priced confirms it.', { ccy: 'USD' }), 'wrong-number');
  assert.equal(rule('2.5 hikes priced over the year.', { ccy: 'USD' }), null);
  assert.equal(rule('The change since the last snapshot reflects new positioning, not a new call.'), 'no-source');
  const g = { market: 'GOLD', kept: kept(-0.47) };
  assert.equal(rule('the dollar is firm, which argues against a clean downward call.', g), 'wrong-side');
  assert.equal(rule('the dollar is firm, which argues against gold.', g), null);
  assert.equal(rule('the same inputs left the desk with no side to hold.', g), 'no-source');
});
test('a failing clause goes, the rest stays; a text with nothing left becomes a data line', () => {
  const r = checkText('Data are weak; carry +0.73 is small. The trade balance is negative.', { ccy: 'EUR', facts });
  assert.equal(r.text, 'Data are weak. The trade balance is negative.'); assert.equal(r.failed.length, 1);
  assert.equal(checkText('Nothing wrong here; at all.', { facts }).text, 'Nothing wrong here; at all.', 'a clean text is returned as written');
  assert.equal(clausesOf('A; b. C.').length, 3);
  const own = { headline: 'h', global: {}, currencies: { EUR: { bias: -1, why: 'The positive carry +0.73 is small.' } }, instruments: { NQ: { rating: 'FLAT', explains: 'Calm credit leans up.' } } };
  const snap = { calls: { NQ: { call: 'LONG', label: 'LONG', score: 0.55, evidence: { tag: 'U', text: 'x' }, topLayers: [], why: 'risk and credit +0.585' } } };
  const b = publicBook(own, snap, { facts });
  assert.equal(b.currencies.EUR.why, currencyLine('EUR', facts)); assert.match(b.currencies.EUR.why, /^ECB policy rate 2\.75%; 2-year yield 183\.3bp below the US on 2026-12-23; factor composite -0\.02/);
  assert.equal(b.instruments.NQ.explains, 'The inputs behind the call: risk and credit +0.585.');
  assert.equal(publicBook(own, snap).currencies.EUR.why, 'The positive carry +0.73 is small.', 'with no facts held nothing is judged');
});
test('checkBook records what failed and finds a figure in none of the inputs', () => {
  const r = checkBook({ book: { currencies: { GBP: { why: 'Retail sales fell 7.77%. Carry +0.73.' } }, instruments: { GOLD: { wouldChange: 'A close above 4,321.5 would.' } } }, kept: null, facts, sources: JSON.stringify([fxf, pack]) });
  assert.deepEqual(r.record.failed.map(f => [f.where, f.rule]), [['GBP', 'no-source']], 'a what-if level is not looked up'); assert.equal(r.record.clauses, 3);
});
test('the 2-year gap is not handed to the desk as moves priced', () => {
  const j = regimeFxForDesk({ ok: true, policy: { gapBp: 71, movesPriced: 2.8, direction: 'hikes' } });
  assert.equal(j.policy.movesPriced, undefined); assert.equal(j.policy.gapBp, 71); assert.match(j.policy.note, /futures/);
});
test('a statement headline is held to the bank\'s own record', () => {
  const boc = 'Bank of Canada hikes to 2.75% and frames it as removing leftover stimulus rather than starting a tightening cycle, a modestly hawkish cut for the loonie.';
  assert.equal(actionOf(boc), 1);
  const r = checkStatement(boc, { bank: 'BoC', date: '2026-12-09', decision: { date: '2026-12-09', rate: 2.75, prev: 2.5 } });
  assert.match(r.headline, /^BoC raised its policy rate to 2\.75% from 2\.5% on 9 December 2026\./); assert.equal(r.failed.found, 'hawkish cut');
  const e = checkStatements([{ date: '2026-09-10', headline: 'ECB hiked 25bp and flagged inflation' }, { date: '2026-10-29', headline: "The ECB stopped cutting — a hold after the last meeting's 25bp cut" }], { bank: 'ECB' });
  assert.equal(e['2026-09-10'].failed, null); assert.match(e['2026-10-29'].failed.held, /before was a rise/); assert.match(e['2026-10-29'].headline, /^ECB statement of 29 October 2026\./, 'no decision on file: none is claimed');
  for (const ok of ['BoE holds at 4% but four of nine voted to hike again, keeping February live', 'Fed holds rates but three dissents want a hike — a hawkish hold', 'SNB holds at 0%, no hawkish hike here'])
    assert.equal(checkStatement(ok, { bank: 'X', prior: 1 }).failed, null, ok);
});
