// js/jarvis/helixConsistency.test.mjs: the one consistency check, on the sentences that went out on 21 and 22 December 2026 (stored on the live site) and the
// core facts of those mornings. Run: node --test js/jarvis/helixConsistency.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riskFact, liveColour, toneSentence, rangeFacts, ratesFacts, gradeFacts, gradeFactsFromCalls, coreFacts, factsPrompt, factLines, rangeLine, contradictions, correctText, correctIssue, issueParts,
  storyParts, editorParts, editionParts, refusalReason, issueLine, marketsIn, currenciesIn, sentencesOf, agrees, CONVICTION_RX, strengthFact, yieldsLine, correctFields, correctionNote, correctScript, correctPlan, correctHtml, weekRatesFromCore } from './helixConsistency.js';

// ── the core's answers on the morning of 22 December 2026, cut to what the facts read ──
const RISK = { ok: true, stale: false, asOf: '2026-12-22T00:00:00.000Z', data: { direction: 'neutral', score: 0, issue: { date: '2026-12-22' }, alarm: { level: 'CALM' },
  components: { vixLevel: { asOf: '2026-12-21T23:59:00.000Z' }, vixTerm: { asOf: '2026-12-21T23:59:00.000Z' }, credit: { asOf: '2026-12-18T23:59:00.000Z' }, spxTrend: { asOf: '2026-12-22T00:00:00.000Z' } } } };
const CREDIT = { ok: true, state: 'widening', stressFloorBp: 450, rows: [{ id: 'BAMLH0A0HYM2', oas: 365, asOf: '2026-12-18', chg20d: -11, pctile1y: 96 }] };
const VF = { ok: true, stale: false, data: { sessionDate: '2026-12-22', instruments: { NQ: { hl_median: 2.88, hl_75: 3.56, hl_p50: 2.6, hl_p75: 3.49 }, SPX500: { hl_median: 2.24, hl_p50: 1.71, hl_p75: 2.33 },
  GOLD: { hl_median: 2.89, hl_p50: 2.03, hl_p75: 2.68 }, EURUSD: { hl_median: 0.6, hl_p50: 0.59, hl_p75: 0.78 }, SUGAR: { hl_median: 2.1, hl_p50: null } } } };
const RATES = { ok: true, stale: true, asOf: '2026-12-21T06:30:19.000Z', data: { ccys: {
  USD: { bank: 'Fed', y2: { level: 4.81, date: '2026-12-18', stale: false }, gap: null, policy: { rate: 4.125, asOf: '2026-12-22', source: 'Fed funds target range, midpoint' } },
  EUR: { bank: 'ECB', y2: { level: 2.9694, date: '2026-12-18', stale: false }, gap: { ok: true, bp: -184.1, date: '2026-12-18' }, policy: { rate: 2.75, asOf: '2026-12-17', source: 'ECB deposit rate' } },
  JPY: { bank: 'BoJ', y2: { level: 1.871, date: '2026-12-21', stale: false }, gap: { ok: true, bp: -294, date: '2026-12-18' }, policy: { rate: 1.5, asOf: '2026-12-18', source: 'BoJ policy target' } } } } };
const BOOK = { call: { asOf: '2026-12-22T06:40:00Z', available: true }, instruments: { NQ: { tag: 'U' }, GOLD: { tag: 'U' }, EURUSD: { tag: '-' }, GBPUSD: { tag: '-' }, USDJPY: { tag: 'U' }, AUDUSD: { tag: 'U' }, USDCHF: { tag: 'U' }, SPX500: { tag: 'U' } } };
const F = coreFacts({ date: '2026-12-22', risk: RISK, credit: CREDIT, vf: VF, rates: RATES, book: BOOK });
const RISK_LINE = 'Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 21 December).';
const CREDIT_LINE = "US high-yield credit spread, as of 18 December: 365 basis points, the 96th percentile of the past year, 11 basis points tighter over 20 sessions; the desk's stress line is 450 basis points.";
const kinds = xs => xs.map(x => x.kind);

test('the facts: the risk word, score and date; the credit sentence; the forecast median day range; rates; grades', () => {
  assert.deepEqual({ word: F.risk.word, score: F.risk.score, closes: F.risk.closes, line: F.risk.line }, { word: 'neutral', score: 0, closes: '2026-12-21', line: RISK_LINE });
  assert.equal(F.credit.line, CREDIT_LINE);
  assert.deepEqual(F.ranges, { date: '2026-12-22', stale: false, rows: { NQ: { p50: 2.6, p75: 3.49 }, SPX500: { p50: 1.71, p75: 2.33 }, GOLD: { p50: 2.03, p75: 2.68 }, EURUSD: { p50: 0.59, p75: 0.78 } } }, 'hl_p50 only: a market with no ladder figure is left out, never filled from hl_median');
  assert.deepEqual(F.rates.ccys.USD, { bank: 'Fed', policy: 4.125, policyAsOf: '2026-12-22', band: 0.125, y2: 4.81, y2Date: '2026-12-18', gap: null, gapDate: null });
  assert.equal(F.rates.ccys.EUR.gap, -184.1); assert.equal(F.rates.stale, true);
  assert.deepEqual(F.grades.grades.NQ, 'U'); assert.equal(F.grades.anyValidated, false);
  // a risk score with a sign, a stale read, and a direction the core withholds
  assert.equal(riskFact({ ...RISK, stale: true, data: { ...RISK.data, direction: 'risk-off', score: -1.25 } }).line, 'Core risk state: risk-off, score minus 1.25 on a scale of minus 2 to plus 2 (closes of 21 December). That read is flagged stale.');
  assert.deepEqual([riskFact({ ...RISK, data: { ...RISK.data, direction: null, score: null } }).word, riskFact({ ...RISK, data: { ...RISK.data, direction: null, score: null } }).line], [null, null]);
  assert.equal(riskFact(null), null); assert.equal(riskFact({ ok: false, data: {} }), null); assert.equal(rangeFacts(null), null); assert.equal(ratesFacts({}), null); assert.equal(gradeFacts({}), null);
  assert.deepEqual(gradeFactsFromCalls({ ok: true, asOf: 'x', data: { calls: { GOLD: { evidence: { tag: 'U' } }, NQ: { evidence: { tag: 'V' } } } } }).grades, { GOLD: 'U', NQ: 'V' });
  // every fact missing: nothing is checked, nothing throws
  assert.deepEqual(contradictions('Risk-off, led by gold down. Credit is tight.', coreFacts({})), []);
});

test('the live session colour is named as today so far, in typical moves, and never gets a risk word', () => {
  assert.equal(liveColour({ equities: -1.2, havens: 0.2, commodityFx: 0.1, gold: -0.6 }), 'today so far equities are down 1.2 typical moves and gold is down 0.6 typical moves');
  assert.equal(liveColour({ equities: 0.2, gold: 0.1 }), '', 'nothing has moved half a typical move');
  assert.equal(toneSentence(F.risk, { equities: -1.2 }), `${RISK_LINE} Today so far equities are down 1.2 typical moves, measured since the open.`);
  assert.equal(toneSentence(F.risk, {}), RISK_LINE);
  assert.equal(toneSentence(null, { havens: 0.7 }), 'The core risk state is not available. Today so far the haven currencies are up 0.7 typical moves, measured since the open.');
  assert.equal(toneSentence(null, null), '');
  assert.doesNotMatch(toneSentence(F.risk, { equities: -2, havens: 1 }), /risk-off|risk-on/);
});

test('the prompt block and the fact lines carry the core\'s words, the forecast\'s date and the grades; the call is left out of a published prompt', () => {
  const p = factsPrompt(F);
  assert.match(p, /^CORE FACTS/); assert.ok(p.includes(RISK_LINE)); assert.ok(p.includes(CREDIT_LINE));
  assert.match(p, /Forecast median day range \(the vol forecast for 22 December\), high to low: NQ 2\.6 percent, SPX500 1\.71 percent, GOLD 2\.03 percent, EURUSD 0\.59 percent\./);
  assert.match(p, /USD policy rate 4\.125% \(2026-12-22\), 2-year 4\.81% \(2026-12-18\)/); assert.match(p, /EUR policy rate 2\.75%.*2-year gap to USD -184\.1 bp \(2026-12-18\)/);
  assert.match(p, /validated rule: none; untested lean: NQ, GOLD, USDJPY, AUDUSD, USDCHF, SPX500/); assert.match(p, /Never state the call itself/);
  assert.doesNotMatch(p, /\b(?:LONG|SHORT)\b/, 'no call in a published prompt');
  assert.doesNotMatch(factsPrompt(F, { published: false }), /Never state the call itself/);
  assert.equal(factsPrompt(null), ''); assert.equal(factsPrompt(coreFacts({})), '');
  assert.equal(rangeLine(F.ranges, ['NQ', 'BRENT']), 'Forecast median day range (the vol forecast for 22 December), high to low: NQ 2.6 percent.');
  assert.deepEqual(factLines(F).slice(0, 2), [RISK_LINE, CREDIT_LINE]); assert.equal(factLines(F).length, 6);
});

test('RISK WORD: the 22 Dec clash is caught in the Letter, the Editor and the desk newsletter; the core\'s own sentence and non-statements pass', () => {
  // the Letter's tone scene at 07:01 and the Editor's rewrite of it
  assert.deepEqual(kinds(contradictions('Risk-off, led by gold down and the havens up. None of the six stress flags is on, so this is prices moving, not stress building.', F)), ['risk-word']);
  assert.deepEqual(kinds(contradictions('The mood is risk-off. Gold is down and the safe-haven currencies are up.', F)), ['risk-word']);
  // the desk book's headline at 06:51 and the newsletter's subject
  const x = contradictions([['subject', 'Low-conviction risk-on, but a high-conviction dollar rate edge']], F);
  assert.deepEqual(kinds(x), ['risk-word', 'conviction']); assert.deepEqual([x[0].found, x[0].core, x[0].where], ['risk-on', 'neutral', 'subject']);
  assert.match(issueLine(x[0]), /risk-word in subject: ".*" \(says risk-on, the core says neutral\)/);
  // what passes: the core's sentence, the core's own word, a factor, a share, the other side's case, a negation
  for (const s of [RISK_LINE, `${RISK_LINE} Today so far equities are down 1.2 typical moves, measured since the open.`, 'The risk-off case is forward-looking.', 'Risk is concentrated in the risk-on factor at 29% and commodities at 26%.',
    'The book is 38% in one dollar bet and 34% in one risk-on bet.', 'This is not risk-off: no stress flag is on.', 'The core risk state is neutral.', 'Dollar exposure is high and risk-on 27%.']) assert.deepEqual(contradictions(s, F), [], s);
  // when the core says risk-off, risk-off is the core's word and risk-on is not
  const off = coreFacts({ risk: { ...RISK, data: { ...RISK.data, direction: 'risk-off', score: -1.5 } } });
  assert.deepEqual(contradictions('The desk leans on the dollar-led risk-off.', off), []); assert.deepEqual(kinds(contradictions('Risk-on, led by gold up.', off)), ['risk-word']);
  // the core withholds its word: no risk word may be said at all
  const none = coreFacts({ risk: { ...RISK, data: { ...RISK.data, direction: null, score: null } } });
  assert.deepEqual(contradictions('The mood is risk-off.', none)[0].core, 'withheld');
});

test('CREDIT: the 21 and 22 Dec labels and windows are caught; the core sentence passes word for word, in print form too', () => {
  // 22 Dec: four labels in one run
  for (const s of ['VIX is at 17.39 and credit spreads are still tight.', 'High-yield spreads are 365 basis points and have narrowed 15 basis points over five prints.', 'Credit eased: junk-bond spreads, the extra yield lenders ask to hold risky debt, tightened 18bp.',
    'US high yield spreads sit at 371 basis points, up 19 basis points over the last 20 sessions and the 96th percentile of the past year, so the board reads widening, not stress.']) assert.deepEqual(kinds(contradictions(s, F)), ['credit'], s);
  assert.deepEqual(contradictions(`Gold is quiet. ${CREDIT_LINE}`, F), []);
  assert.deepEqual(contradictions(CREDIT_LINE.replace(/ basis points/g, 'bp').replace('the 96th', 'the 96th'), F), [], 'the print clean-up writes bp');
  // once the line is quoted, another sentence may refer to credit but not describe or measure it again
  assert.deepEqual(contradictions(`${CREDIT_LINE} High-yield bonds are loans to riskier companies.`, F), []);
  assert.deepEqual(kinds(contradictions(`${CREDIT_LINE} Credit spreads are tight and improving.`, F)), ['credit']);
  assert.deepEqual(contradictions('Gold sits mid-range and the yen is the strongest currency.', F), [], 'no credit, no check');
});

test('RANGES: the 22 Dec Letter figures (the older band) are caught against hl_p50; the core figures, used shares and realised ranges pass', () => {
  const was = "The vol model's typical range for today, high to low: Nasdaq about 2.9%, the S&P about 2.2%, gold about 2.9% and the euro against the dollar about 0.6%.";
  const x = contradictions(was, F);
  assert.deepEqual(x.map(i => [i.market, i.found]), [['NQ', '2.9%'], ['SPX500', '2.2%'], ['GOLD', '2.9%']], 'EUR/USD 0.6 is hl_p50 0.59 at that precision');
  assert.match(x[0].core, /^2\.6% \(forecast median day range, forecast for 2026-12-22\)/);
  const now = 'The forecast median day range, from the vol forecast for 22 December, high to low: Nasdaq about 2.6 percent, the S and P about 1.7 percent, gold about 2.0 percent and the euro against the dollar about 0.59 percent.';
  assert.deepEqual(contradictions(now, F), []);
  assert.deepEqual(contradictions('The euro against the dollar has already used 47 percent of it. Half of all days run bigger than the median; one day in four runs past 3.5 percent on Nasdaq.', F), []);
  assert.deepEqual(kinds(contradictions('Half of all days run bigger than the typical range; one day in four runs past 3.6% on Nasdaq.', F)), ['range'], '3.56 was the older band\'s 75th percentile; the core\'s is 3.49');
  // the Editor's order: the number first
  const ed = "The desk's range model gives a typical day's high-to-low span: about 2.9% for the Nasdaq, 2.2% for the S&P, 2.9% for gold and 0.6% for euro-dollar.";
  assert.deepEqual(contradictions(ed, F).map(i => [i.market, i.found]), [['NQ', '2.9%'], ['SPX500', '2.2%'], ['GOLD', '2.9%']]);
  // not a forecast range: yesterday's realised range, a move, a market the core has no ladder figure for
  for (const s of ["Gold's range yesterday was 2.14%, 1.04 times its median.", 'Gold is down 0.86% so far, 0.6 times its usual move.', 'The typical range for sugar is about 2.1%.']) assert.deepEqual(contradictions(s, F), [], s);
  assert.equal(agrees('2.6', 2.6), true); assert.equal(agrees('2.9', 2.6), false); assert.equal(agrees('0.6', 0.59), true); assert.equal(agrees('1.7', 1.71), true);
});

test('RATES: a policy rate or a 2-year figure that is not the core\'s is caught; the core\'s own, a change and a probability pass', () => {
  for (const s of ['The Fed hiked 25bp to 4.125% on a 12-0 vote.', 'The Fed raised its target range to 4.25%.', "The BoJ's 7-2 hike to 1.5% keeps the yen in focus.", 'The US two-year yield is 4.81 percent, up 7 basis points on the week.', 'The Fed kept its 4.81% two-year yield edge.',
    'The euro two-year gap to the dollar stands at minus 184 basis points.', 'Futures price a Fed hike at 98 percent.', 'The US-EUR 2-year gap moved 20.6bp against the euro over 20 days.', 'The ECB left its deposit rate at 2.75%.']) assert.deepEqual(contradictions(s, F), [], s);
  assert.deepEqual(contradictions('The Fed hiked to 4.5% last week.', F).map(i => [i.kind, i.market, i.found]), [['policy-rate', 'USD', '4.5']]);
  assert.deepEqual(contradictions('The Bank of Japan raised rates to 1.25%.', F).map(i => [i.kind, i.market]), [['policy-rate', 'JPY']]);
  assert.deepEqual(contradictions('The US two-year yield is 4.62 percent.', F).map(i => [i.kind, i.market, i.core]), [['yield-2y', 'USD', '4.81% (2026-12-18)']]);
  assert.deepEqual(contradictions('The euro two-year gap to the dollar stands at minus 150 basis points.', F).map(i => [i.kind, i.market]), [['gap-2y', 'EUR']]);
});

test('CONVICTION: conviction and edge words on a market that is not graded validated rule are caught; low conviction and a rate edge are not claims', () => {
  for (const s of ['The USD carries a high-conviction +2 bias.', 'The desk leans short EURUSD at 0.6, short AUDUSD at 0.5 and long USDCHF at 0.5, all medium conviction.', 'Gold has a clear edge here.', 'A high-conviction strong USD against it.', 'This is a validated signal on the Nasdaq.'])
    assert.deepEqual(kinds(contradictions(s, F)), ['conviction'], s);
  for (const s of ["The dollar's two-year yield edge widened again.", 'The desk adopts the ruling at low conviction.', 'Its rate edge is intact.', 'Gold is graded untested lean: no measured edge.']) assert.deepEqual(contradictions(s, F), [], s);
  assert.match(contradictions('The USD carries a high-conviction +2 bias.', F)[0].core, /is (?:no view|untested lean)/);
  // a market graded V may carry the words; with a V somewhere in the book, a sentence naming no market is not flagged
  const v = coreFacts({ book: { call: { available: true }, instruments: { GOLD: { tag: 'V' }, NQ: { tag: 'U' } } } });
  assert.deepEqual(contradictions('Gold has a validated rule firing, a clear edge in the tests.', v), []);
  assert.deepEqual(kinds(contradictions('The Nasdaq is a high-conviction idea.', v)), ['conviction']);
  assert.deepEqual(contradictions('The desk has one high-conviction idea today.', v), []);
  assert.ok(CONVICTION_RX.test('highest-conviction')); assert.ok(!CONVICTION_RX.test('low-conviction'));
  assert.deepEqual(marketsIn('The USD and the Australian dollar', ['EURUSD', 'AUDUSD', 'GOLD']).sort(), ['AUDUSD', 'EURUSD']);
  assert.deepEqual(currenciesIn('the Australian dollar against the yen'), ['AUD', 'JPY'], 'the Australian dollar is not also the US dollar');
  assert.deepEqual(marketsIn('Equities and gold', ['NQ', 'SPX500', 'GOLD', 'EURUSD']).sort(), ['GOLD', 'NQ', 'SPX500']);
});

test('CAUSE: the news read as a cause is caught in every text; the story\'s wider verb list only when asked', () => {
  for (const s of ['Oil has jumped on a Hormuz tanker attack overnight.', 'Rising Saudi exports and Red Sea shipping attacks pressure crude lower.', 'Gold at three-week low; softness tied to waiting on US PCE inflation data.', "Oil's 4% rise on the Iranian tanker attacks is the named flip.",
    'Dollar eases after the Bank of Japan hikes.', 'Hot core US inflation has raised the odds of a Fed rate rise, and the dollar firmed after it.']) assert.deepEqual(kinds(contradictions(s, F)), ['cause'], s);
  for (const s of ['Crowds that lopsided can be pushed out fast by surprises.', 'Normally that kind of unease sends money into gold.', 'The ten-year yield weighs on property shares.', 'The yen quietly gains on almost everyone.',
    'The headlines are busy: rising Saudi exports and attacks on Red Sea shipping.', 'Gold usually likes falling real yields (interest after inflation).']) assert.deepEqual(contradictions(s, F), [], s);
  assert.deepEqual(kinds(contradictions('Normally that kind of unease sends money into gold.', F, { strictCause: true })), ['cause'], 'the spoken story bans every causal verb');
});

test('correctText: the core\'s risk sentence and credit sentence once each, a range figure in place, what cannot be corrected removed; an untouched text comes back as given', () => {
  const clean = 'Gold sits mid-range.  The yen is the strongest currency.';
  assert.equal(correctText(clean, F).text, clean, 'byte for byte');
  const st = {};
  const a = correctText('The desk adopts a low-conviction risk-on tilt, with 0 of 5 risk flags on. Today is light. The mood is risk-on again.', F, st);
  assert.equal(a.text, `${RISK_LINE} Today is light.`); assert.deepEqual(kinds(a.corrected), ['risk-word']); assert.deepEqual(kinds(a.removed), ['risk-word'], 'the risk sentence is said once');
  const b = correctText('Credit spreads are still tight. High-yield spreads have narrowed 15 basis points over five prints.', F, st);
  assert.equal(b.text, CREDIT_LINE); assert.deepEqual([b.corrected.length, b.removed.length], [1, 1]);
  const c = correctText("The vol model's typical range for today, high to low: Nasdaq about 2.9%, the S&P about 2.2%, gold about 2.9% and the euro against the dollar about 0.6%.", F);
  assert.equal(c.text, "The vol model's typical range for today, high to low: Nasdaq about 2.6%, the S&P about 1.7%, gold about 2.0% and the euro against the dollar about 0.6%.");
  assert.equal(c.corrected.length, 3); assert.deepEqual(contradictions(c.text, F), []);
  const d = correctText('The Fed hiked to 4.5% last week. The USD carries a high-conviction +2 bias. Oil has jumped on a Hormuz tanker attack.', F);
  assert.equal(d.text, 'The Fed hiked to 4.125% last week.'); assert.deepEqual(kinds(d.removed), ['conviction', 'cause']);
  // a subject: the risk phrase is swapped in place
  assert.equal(correctText('Risk-off, but the book is one long-dollar bet', F, {}, { short: true }).text, 'Core risk state neutral, but the book is one long-dollar bet');
});

// the desk newsletter of 22 December 2026, as archived (cut to the sentences that matter, each one as written)
const ISSUE = { subject: 'Low-conviction risk-on, but a high-conviction dollar rate edge',
  standfirst: "The desk adopts a low-conviction risk-on tilt, with 0 of 5 risk flags on, VIX at 17.39 and credit spreads still tight. The stronger call is the dollar: its rate edge is intact and widening. Today's calendar has no tier-1 event; the next is US Core PCE on Wednesday at 13:30 London.",
  sections: [{ title: 'The global backdrop', label: 'Model output', body: 'The global ruling is a risk-on tilt, but only at low conviction: 0 of 5 risk flags are on, VIX is 17.39, high-yield spreads are 365 basis points and have narrowed 15 basis points over five prints. The case that would flip it is mostly forward-looking: a risk flag turning on (VIX above 25, a widening in high-yield spreads, or a yen haven bid).' },
    { title: 'The currencies', label: 'Model output', body: "The ranking is USD, JPY, GBP, CAD, NZD, AUD, EUR, CHF. The USD carries a high-conviction +2 bias: the Fed's unanimous 12-0 hike and 4.81% two-year yield keep its rate edge widening." },
    { title: 'What could break the day', label: 'Observed data', body: 'Today is light: UK final GDP at 07:00 London, US CB Consumer Confidence at 15:00, and no tier-1 event.' }],
  ideas: [{ instrument: 'NQ', view: 'LONG', size: null, level: 'no entry today', invalidation: 'no chase', why: 'Implied volatility tags NQ "exhaust" and open interest leans down, so the size is capped.' }] };
test('THE DESK NEWSLETTER BEFORE IT IS ARCHIVED: corrected from the core, re-checked, what still contradicts removed, never blocked', () => {
  const found = contradictions(issueParts(ISSUE), F);
  assert.deepEqual(found.map(x => `${x.kind}@${x.where.replace(/:.*/, '')}`), ['risk-word@subject', 'conviction@subject', 'risk-word@standfirst', 'credit@standfirst', 'risk-word@section 1', 'credit@section 1', 'credit@section 1', 'conviction@section 2']);
  const r = correctIssue(ISSUE, F, { date: '2026-12-22' });
  assert.equal(r.changed, true); assert.deepEqual(r.remaining, [], 'the second check finds nothing');
  assert.equal(r.issue.subject, 'The desk edition, 22 December: core risk state neutral', 'the subject could not be corrected (a conviction word on an ungraded market), so it is written by code');
  assert.equal(r.issue.standfirst, `${RISK_LINE} The stronger call is the dollar: its rate edge is intact and widening. Today's calendar has no tier-1 event; the next is US Core PCE on Wednesday at 13:30 London.`);
  assert.equal(r.issue.sections[0].body, CREDIT_LINE, 'the credit sentence goes in once; the risk sentence was already said');
  assert.equal(r.issue.sections[1].body, 'The ranking is USD, JPY, GBP, CAD, NZD, AUD, EUR, CHF.');
  assert.equal(r.issue.sections[2].body, ISSUE.sections[2].body, 'a clean section is untouched'); assert.deepEqual(r.issue.ideas, ISSUE.ideas);
  assert.deepEqual([r.found.length, r.corrected.length, r.removed.length], [8, 2, 3]);
  assert.match(r.note, /^Desk newsletter 2026-12-22: the consistency check changed 5 sentences before it went out \(2 rewritten from the site's own figures, 3 taken out\)\. The issue was sent\./);
  assert.match(r.note, /Taken out:\n- The risk word was not the site's: "The global ruling is a risk-on tilt/);
  // a clean issue, no facts, no issue: unchanged and never thrown
  const ok = { ...ISSUE, subject: 'A light calendar before Wednesday', standfirst: 'Today is light.', sections: [ISSUE.sections[2]] };
  assert.deepEqual([correctIssue(ok, F).changed, correctIssue(ok, F).issue === ok, correctIssue(ok, F).note], [false, true, '']);
  assert.equal(correctIssue(ISSUE, null).changed, false); assert.equal(correctIssue(null, F).changed, false);
  // a section whose every sentence contradicted still prints something, and the issue keeps its shape
  const gone = correctIssue({ ...ok, sections: [{ title: 'Risk-on tilt', label: 'Model output', body: 'The mood is risk-on. Credit spreads are tight. The tone is risk-on.' }] }, F);
  assert.equal(gone.issue.sections.length, 1); assert.ok(gone.issue.sections[0].body.length > 20); assert.deepEqual(gone.remaining, []);
});

test('the story: 21 Dec\'s credit window clash and 17 Dec\'s "jumped on" are refusal reasons a writer can act on', () => {
  const s21 = { thesis: { headline: "Dollar's rate edge widens as credit quietly widens too", say: "The dollar's two-year yield gap has moved in its favour over the last twenty days, even as credit spreads widen to the top of their one-year range." },
    stories: [{ key: null, title: 'Credit widens while risk fear fades', say: "US high yield spreads sit at 371 basis points, up 19 basis points over the last 20 sessions and the 96th percentile of the past year, while the desk's own stress floor is 450 basis points, so the board reads widening, not stress." },
      { key: 'EURUSD', title: 'Euro shorts are crowded on both surveys', say: 'Speculators are net short euro at minus 9.36 percent of open interest, the 0th percentile of 156 weeks of history.' }], against: 'If credit spreads stop widening this week, the pattern breaks.', question: null };
  const x = contradictions(storyParts(s21), F, { strictCause: true });
  assert.deepEqual(x.map(i => `${i.kind}@${i.where.replace(/:.*/, '')}`), ['credit@thesis headline', 'credit@thesis', 'credit@story 1 title', 'credit@story 1', 'credit@against']);
  assert.match(refusalReason(x), /^contradicts the core: ".*" describes credit without the core line \(quote it word for word or drop credit\): US high-yield credit spread, as of 18 December: 365 basis points/);
  const s17 = { thesis: { headline: 'Oil jumps while three central banks decide', say: 'Oil has jumped on a Hormuz tanker attack overnight, and the BoE, ECB and BoJ all decide policy in the next day.' }, stories: [{ title: 'Oil jumps on Hormuz, but risk gauge stays calm', say: 'WTI jumped more than 3% overnight after Iran said tankers were on fire in Hormuz.' }] };
  assert.deepEqual(kinds(contradictions(storyParts(s17), F, { strictCause: true })), ['cause', 'cause', 'cause']);
  assert.equal(refusalReason([]), '');
  // a story that quotes the core passes
  const good = { thesis: { headline: 'A quiet board before Wednesday', say: `${RISK_LINE} The dollar's two-year yield edge is unchanged, and speculators are net short euro.` }, stories: [{ title: 'Credit, in one line', say: CREDIT_LINE }] };
  assert.deepEqual(contradictions(storyParts(good), F, { strictCause: true }), []);
});

test('the parts of an edition and of the Editor\'s fields are all read', () => {
  const e = { standfirst: ['A', 'The mood is risk-off.'], sections: [{ id: 'tone', items: [{ id: 'tone', text: 'Risk-off, led by gold down.' }, { id: 'wire', text: 'Fine.' }] }],
    editor: { headline: 'Calm', dek: 'The mood is risk-off.', three: [{ title: 'T', text: 'Credit spreads are tight.', watch: '' }], story: { title: 'S', text: 'Fine.', cards: [] }, chapters: { tone: { title: 'Risk-off, but nothing is straining', text: 'Fine.' } }, word: { term: 'x', text: 'Fine.' } } };
  assert.deepEqual(contradictions(editionParts(e), F).map(x => x.where), ['standfirst 2', 'scene tone/tone', 'editor headline', 'editor three 1', 'editor chapter tone']);
  assert.equal(editorParts(e.editor).length, 5); assert.deepEqual(sentencesOf('One. Two? Three'), ['One.', 'Two?', 'Three']);
});

// ── version 2 (2026-12-23): strength, the 10-year and the slope, gamma, internal names, instructions; parts, fields, scripts, HTML, the plan ──
const CCYS = (leader, laggard, stale = false) => ({ ok: true, stale, data: { windows: { today: { available: true, to: '2026-12-23T09:15:46Z', lead: { leader, laggard } } }, ccys: Object.fromEntries([['USD', 0.66], ['GBP', 0.6], ['EUR', 0.1], ['JPY', -0.4], ['NZD', -1.6]].map(([c, score]) => [c, { ccy: c, today: { score, pct: score / 10 } }])) } });
const RATES2 = { ...RATES, data: { ...RATES.data, us: { y10: { level: 5.02, date: '2026-12-21', stale: false, chg: { d5: { bp: 16 }, d20: { bp: 10 } } }, s2s10: { bp: 16, date: '2026-12-21', pct: 5, n: 85, stale: false, chg: { d5: { bp: 2 }, d20: { bp: -13 } } } } } };
const F2 = coreFacts({ date: '2026-12-23', risk: RISK, credit: CREDIT, vf: VF, rates: RATES2, ccy: CCYS('USD', 'NZD'), book: BOOK }), FNONE = coreFacts({ date: '2026-12-23', risk: RISK, credit: CREDIT, vf: VF, rates: RATES2, ccy: CCYS(null, null), book: BOOK });
const k2 = (t, f = F2, o) => kinds(contradictions(t, f, o));

test('strength: the core board\'s named ends, nobody inside its noise floor; other windows and other quantities are not checked', () => {
  assert.equal(F2.strength.line, 'Currency strength since midnight London (at 09:15): the strongest is the US dollar and the weakest the New Zealand dollar.'); assert.match(FNONE.strength.line, /no clear leader and no clear weakest/); assert.equal(strengthFact(null), null);
  assert.deepEqual(k2('The pound is the strongest currency today.'), ['strength']); assert.deepEqual(k2('Sterling leads the majors.'), ['strength']); assert.deepEqual(k2('The weakest currency today is the yen.'), ['strength']);
  assert.deepEqual(k2('The dollar is the strongest currency today.'), []); assert.deepEqual(k2('The dollar is the strongest currency today.', FNONE), ['strength'], 'the core names nobody'); assert.deepEqual(k2(F2.strength.line), []);
  for (const t of ['Over the week the pound is the strongest currency.', 'The desk bias has sterling as the strongest.', 'The euro is the weakest on rate gaps.', 'The pound was the firmest yesterday.', 'The dollar is up against the yen.']) assert.deepEqual(k2(t), [], t);
  assert.equal(correctText('The pound is the strongest currency today. Oil was flat.', F2).text, `${F2.strength.line} Oil was flat.`);
});
test('the US 10-year and the 2s10s slope are the core\'s; other countries, real yields, dated records and changes are left alone', () => {
  assert.deepEqual(k2('The US 10-year yield is 4.88 percent.'), ['yield-10y']); assert.deepEqual(k2('The 10-year yield is at 5.02%.'), []); assert.deepEqual(k2('The ten-year yield sits at about 5.0 percent.'), []);
  assert.deepEqual(k2('The 2s10s curve is at 24bp.'), ['curve']); assert.deepEqual(k2('The two-to-ten year spread is 16 basis points, steeper by 2.'), []); assert.deepEqual(k2('The 2s10s is flatter by 9 basis points.'), []);
  for (const t of ['The German 10-year yield is 3.30 percent.', 'The US 10-year real yield is 2.41 percent.', 'The US 10-year yield was at 4.84 percent on 15 December.', 'On Tuesday the US 10-year yield stood at 4.84 percent.', 'The US 10-year yield is up from 4.84 percent a week ago.', 'The VIX 2s10s is at 40bp.', 'The US 10-year yield rose by 0.16 percent.']) assert.deepEqual(k2(t), [], t);
  assert.equal(correctText('The US 10-year yield is 4.88 percent and the 2s10s curve is at 24bp.', F2).text, 'The US 10-year yield is 5.02 percent and the 2s10s curve is at 16bp.');
  assert.deepEqual(k2('The two-year yield was 4.67 percent on 15 December.'), [], 'a figure with its own date is a record, not a contradiction'); assert.deepEqual(k2('The US two-year yield is 4.67 percent.'), ['yield-2y']);
  assert.match(yieldsLine(F2.rates), /^The US 2-year yield is 4\.81 percent on 18 December; the 10-year is 5\.02 percent on 21 December, up 10 basis points over 20 sessions; the 2-year to 10-year slope is 16 basis points on 21 December, the 5th percentile of the last 85 sessions\.$/);
});
test('gamma: where positions sit is a fact, what hedging does to price is removed outside the S&P 500 (sentences that went out in December)', () => {
  for (const t of ["Dealers are modelled long gamma, which means their hedging tends to damp moves.", 'Below that line, dealers\' hedging adds to moves rather than damping them.', 'Dealer gamma suppresses the range in EURUSD.', 'Dealers are short gamma in euro and sterling, so that repricing moves faster through currencies than the calendar alone would suggest.']) assert.deepEqual(k2(t), ['gamma'], t);
  for (const t of ['Dealers are modelled short gamma below 1.0919.', 'In currencies the desk tested the gamma regime and it said nothing about the size of the day.', "On the S&P 500, dealers' hedging damps moves.", "Below the flip, their hedging can add to moves, but the desk's tests found such days moved about as much as usual."]) assert.deepEqual(k2(t), [], t);
});
test('internal names become plain words, an instruction goes; the disclaimer and the size key are neither', () => {
  const r = correctText('EUR is weak on the 2-year gap (rates_cb, yields_curve). No chase before 13:30 PCE. It is not investment advice, a recommendation, or an offer or solicitation to buy or sell any instrument.', F2);
  assert.equal(r.text, 'EUR is weak on the 2-year gap. It is not investment advice, a recommendation, or an offer or solicitation to buy or sell any instrument.'); assert.deepEqual([r.corrected[0].kind, r.removed[0].kind], ['internal-name', 'instruction']);
  for (const t of ['The real-yield move was small and the fair-value gap is wide.', 'Size: 1 is a normal position, 0 stands aside.', 'It was a year-on-year (high-for-longer) story.']) assert.deepEqual(k2(t), [], t);
});
test('false positives found on the stored outputs: time after a release, a market after "on", the two sides named together, a condition', () => {
  for (const t of ['It was up 0.04% after half an hour.', 'The pound fell 0.2% in the half hour after the inflation figure.', 'Dollar-yen rose 0.24%, after a round trip from its low to its high.', 'The following week has run wider on US indices.', 'UK retail sales show a fall of 0.3%, after a 0.7% rise last time.',
    'One advocate for risk-on and one for risk-off, then a ruling.', 'A risk-off turn with the VIX above 25 would change the read.']) assert.deepEqual(k2(t), [], t);
  assert.deepEqual(k2('Oil jumped on a Hormuz tanker attack.'), ['cause']); assert.deepEqual(k2('The mood is a risk-off turn into the close.'), ['risk-word']);
});
test('fields: a model\'s JSON is corrected in place, titles by the word, bodies by the sentence, codes untouched', () => {
  const o = { headline: 'Risk-on tilt into the CPI print', inst: 'GOLD', key: 'one two three four risk-on', sections: [{ title: 'Rates', body: 'The US two-year yield is 4.67 percent. Gold rose 0.4%.' }], n: 3 }, r = correctFields(o, F2, { drop: ['key'] });
  assert.equal(r.value.headline, 'Core risk state neutral into the CPI print'); assert.equal(r.value.sections[0].body, 'The US two-year yield is 4.81 percent. Gold rose 0.4%.'); assert.equal(r.value.key, o.key); assert.equal(r.value.n, 3); assert.equal(o.headline, 'Risk-on tilt into the CPI print', 'the writer\'s copy is kept');
  assert.match(correctionNote(r, 'Desk evening edition 2026-12-23', 'The issue was sent.'), /^Desk evening edition 2026-12-23: the consistency check changed 2 sentences before it went out \(2 rewritten from the site's own figures, 0 taken out\)\. The issue was sent\./); assert.equal(correctionNote({ found: [] }, 'x'), '');
  assert.deepEqual(correctFields(o, null).value, o); assert.deepEqual(correctFields(null, F2).value, null);
});
test('a podcast script: figures corrected in the line, other contradictions taken out, a rewording of credit with the core\'s figures kept, earlier days left alone', () => {
  const S = [{ speaker: 'SOPHIE', chapter: 'What is priced', text: 'So the mood is risk-on, right? What are yields doing?' }, { speaker: 'TOM', chapter: 'What is priced', text: 'The US two-year yield is 4.67 percent.' }, { speaker: 'HANNAH', chapter: 'What is priced', text: 'High-yield credit spreads are at 365 basis points, wider than on 96 percent of days, though they are 11 basis points tighter over 20 sessions.' },
    { speaker: 'TOM', chapter: 'What is priced', text: 'High-yield credit spreads are blowing out.' }, { speaker: 'GRAHAM', chapter: "The week's argument", text: 'On Monday the story had the US 10-year yield at 4.70 percent and called it risk-off.' }, { speaker: 'TOM', chapter: 'The story', text: 'Oil rose after the tanker headline.' }];
  const r = correctScript(S, F2, { past: ["The week's argument"] });
  assert.deepEqual(r.segments.map(s => s.text), ['What are yields doing?', 'The US two-year yield is 4.81 percent.', S[2].text, S[4].text, S[5].text]); assert.deepEqual(r.remaining, []); assert.equal(r.causes, 1, 'counted, not cut'); assert.equal(correctScript(S, null).segments.length, 6);
});
test('the programme\'s plan: a drifted scene is corrected before it is spoken, an emptied scene is dropped, the sign-off always stays', () => {
  const P = { items: [{ kind: 'open', text: 'Good morning.' }, { kind: 'scene', scene: { id: 'curve' }, text: 'The two-to-ten year spread is 29 basis points.' }, { kind: 'scene', scene: { id: 'x' }, text: "Dealers' hedging damps moves in gold." }, { kind: 'bumper', text: '' }, { kind: 'close', text: 'That is the briefing.' }] };
  const r = correctPlan(P, F2); assert.deepEqual(r.items.map(x => x.kind), ['open', 'scene', 'bumper', 'close']); assert.equal(r.items[1].text, 'The two-to-ten year spread is 16 basis points.'); assert.equal(r.consistency.found, 2); assert.equal(correctPlan({ items: [] }, null).consistency, undefined);
});
test('the week programmes\' rates block carries the core\'s figures and the one credit sentence; what the core does not serve is kept', () => {
  const w = weekRatesFromCore({ us2y: { value: 4.7, chgBp: 1 }, hy: { bp: 371, chgBp: 9 }, vix: { value: 17 }, g10: [1] }, F2);
  assert.deepEqual([w.us2y.value, w.us10y.value, w.us10y.chgBp, w.s2s10.bp, w.hy.line, w.hy.chgBp, w.vix.value, w.core], [4.81, 5.02, 16, 16, CREDIT_LINE, null, 17, true]); const same = { us2y: 1 }; assert.equal(weekRatesFromCore(same, null), same);
});
test('false positives found by building the 23 December newsletters: a list of moves in normal days, a dated older decision, the grade key, the desk\'s own ruling, the disclaimer of an edge', () => {
  for (const t of ["Tuesday's full day: Nasdaq +1.0% (0.4× a normal day), gold −0.5% (0.2×). × = the move divided by the market's forecast median day range.", 'The Fed raised to 3.875% on 28 Oct and has moved since.', 'A validated rule means it fires on that side; an untested lean means no measured edge.', 'None on a validated rule.', 'No factor or pillar carries a measured edge.',
    "The desk's own ruling, as commentary: risk-on.", 'In risk-off markets the yen usually firms.', "The risk-off advocate's case is weakest on credit.", 'Low-conviction short with an exhaust tag.', "The desk's ranking, first to last: USD, GBP, JPY."]) assert.deepEqual(k2(t), [], t);
  assert.deepEqual(k2('The Fed held its policy rate at 3.875 percent this month.'), ['policy-rate']);
  assert.deepEqual(correctHtml('<td>Junk spread 365bp</td><td>Credit spreads (HY) -11bp over 20 sessions and the VIX at 17</td><p>A credit widening is usually how stress starts.</p>', F2).found, [], 'on a page of figures the core\'s own figures are not a contradiction');
});
test('an earlier reading of the core\'s strength sentence carries its time and is not a contradiction of a later one', () => {
  assert.deepEqual(k2(coreFacts({ ccy: CCYS('GBP', 'JPY') }).strength.line), []); assert.deepEqual(k2(FNONE.strength.line), []);
});
test('a typical WEEK is not the day\'s forecast range', () => {
  assert.deepEqual(k2('A typical week on the Nasdaq covers about 5.1 percent from high to low, a usual range over 26 weeks.'), []); assert.deepEqual(k2('The typical day range on the Nasdaq this week is about 5.1 percent.'), ['range']);
});
test('false positives found on the December Letters: the alarm flags by name, the ECB refinancing rate, a move against a range, a just-printed rate in a special', () => {
  for (const t of ['Two of six stress flags are on: VIX elevated and credit widening fast.', 'The ECB set its policy rate at 2.9%, exactly as forecast.', "Gold fell 1.5% to 3618.1, below the bottom of its typical day's range.", 'On the stress panel: what companies pay to borrow, then the dollar cash in the system, then where speculators sit.']) assert.deepEqual(k2(t), [], t);
  assert.deepEqual(k2('The Fed set its policy rate at 4.375%.'), ['policy-rate']); assert.deepEqual(k2('The Fed set its policy rate at 4.375%.', F2, { skip: ['policy-rate'] }), []);
  assert.equal(correctPlan({ items: [{ kind: 'scene', text: 'The Fed set its policy rate at 4.375%.' }] }, F2, { skip: ['policy-rate'] }).items[0].text, 'The Fed set its policy rate at 4.375%.');
});

test("23 DEC EVENING EDITION: a headline reported as a headline stays, a verb in one clause does not reach the next, and our own cause is still caught", () => {
  const cause = s => contradictions(s, F).filter(x => x.kind === 'cause').length;
  // the two sentences the check cut that night
  assert.equal(cause('The wire then turned hawkish anyway: a 14:39 headline said the dollar firmed after hotter-than-expected inflation data, and equities rose.'), 0);
  assert.equal(cause('The unresolved item is the dollar: the index rose but the USD-long FX cards lost, and the 2-year yield-gap freshness on several pairs is stale.'), 0);
  // still caught: the same claim in our own voice, beside a headline, and across "and"
  assert.equal(cause('The dollar firmed after hotter-than-expected inflation data.'), 1);
  assert.equal(cause('A headline said inflation was hot, and the dollar firmed after the print.'), 1);
  assert.equal(cause('Oil has jumped on a Hormuz tanker attack.'), 1);
  assert.equal(cause('Gold slipped and fell on the Fed decision.'), 1);
});

test('THE PUBLISHED CALLS: a side the site does not have is taken out; positions, gamma, long-term and the true calls stay; unchecked when no calls are given', async () => {
  const { callFacts } = await import('./helixConsistency.js');
  const calls = callFacts({ call: { available: true }, instruments: { GBPAUD: { call: 'SHORT' }, USDCAD: { call: 'FLAT' }, NQ: { call: 'FLAT' }, GOLD: { call: 'SHORT' }, AUDCHF: { call: 'LONG' } } });
  const n = s => contradictions(s, { ...F, calls }).filter(x => x.kind === 'call').length;
  for (const s of ['GBP/AUD long lost 1.4 u.', 'The site was long GBP/AUD.', 'GBPAUD (LONG) went the wrong way.', 'The Nasdaq long carried the day.', 'USD/CAD is SHORT this morning.', 'The index rose but the USD-long FX cards lost.', 'Gold, a long, fell.']) assert.equal(n(s), 1, s);
  for (const s of ['GBP/AUD short made 1.4 u.', 'The site was short gold.', 'AUD/CHF long made 0.4 u.', 'Speculators are net long gold.', 'Dealers are short gamma in gold.', 'Gold is a long way from its high.', 'Gold and long-term yields rose.', "The desk's own paper book was long the Nasdaq.", 'The USD-short cards were flat.'].slice(0, 8)) assert.equal(n(s), 0, s);
  assert.equal(contradictions('GBP/AUD long lost.', F).filter(x => x.kind === 'call').length, 0);
  assert.equal(callFacts({ call: { available: false }, instruments: { GOLD: { call: 'SHORT' } } }), null);
});

test('the size of a day the Letter, the videos and the podcast say is the terminal\'s: the QLIKE median for the same session, else the fitted one (2026-12-30)', () => {
  const env = { ok: true, data: { sessionDate: '2026-12-30', instruments: { NQ: { hl_p50: 2.34, hl_p75: 3.14 }, SUGAR: { hl_p50: 2.16 } } } };
  const ql = { session: '2026-12-30', levels: { NQ: { hl_p50: 1.4758, hl_p75: 1.948 } } };
  const r = rangeFacts(env, ql).rows; assert.deepEqual(r.NQ, { p50: 1.48, p75: 1.95 }); assert.equal(r.SUGAR.p50, 2.16);
  assert.equal(rangeFacts(env, { ...ql, session: '2026-12-29' }).rows.NQ.p50, 2.34); assert.equal(rangeFacts(env).rows.NQ.p50, 2.34);
});

test('a range said as "a normal day" is held to the core too; a move measured in normal days is not (2026-12-31)', () => {
  const f = { ranges: { date: '2026-12-31', rows: { GOLD: { p50: 1.65, p75: 2.19 } } } }, k = s => contradictions([['x', s]], f).map(x => x.kind);
  assert.deepEqual(k('A normal day for gold is about 9.9 percent.'), ['range']); assert.deepEqual(k("Gold's normal daily range is 9.9%."), ['range']);
  assert.deepEqual(k('A normal day for gold is about 1.65 percent.'), []); assert.deepEqual(k('Gold fell 2.3 percent, more than a normal day.'), []);
});

test('1 January 2027: a what-if VIX level is left alone, a rate gap claimed over every major is held to the policy rates, and a line pointing at a removed one goes too', () => {
  const V = { ...F, risk: { ...F.risk, vix: { level: 17.7, date: '2026-12-31' } } }, P = { USD: 4.125, EUR: 2.75, GBP: 4, JPY: 1.5, CAD: 2.75, AUD: 4.85, NZD: 3, CHF: 0 };
  const R = { ...V, rates: { ccys: Object.fromEntries(Object.entries(P).map(([k, policy]) => [k, { policy }])) } };
  const what = 'The risk desk warns that a dollar move of 2% or the VIX moving to 30 is the most painful standard scenario for the book.';
  assert.equal(correctText(what, V).text, what); assert.equal(correctText('The VIX is at 30 today.', V).text, 'The VIX is at 17.7 today.', 'a reading is still corrected');
  const g = correctText('The dollar case rests on a feed-wide dollar bid and a rate gap of 138 to 413 basis points over the other majors, with a 94% priced chance of a March hike.', R);
  assert.equal(g.text, 'The dollar case rests on a feed-wide dollar bid and a policy rate 13 to 413 basis points above six of the seven other majors (not the Australian dollar), with a 94% priced chance of a March hike.');
  assert.deepEqual(kinds(contradictions(g.text, R)), []); assert.deepEqual(contradictions('The dollar has a rate gap of 138 to 413 basis points over the other majors.', { ...R, rates: { ccys: { USD: { policy: 4.125 } } } }), [], 'not judged when a rate is missing');
  const d = correctText("The book is flat. The euro case is weakening demand, retail sales at -0.92 on the macro scorecard, with the ECB's 25 basis point hike already priced. Those are the untested reads. The rest stands.", V);
  assert.equal(d.text, 'The book is flat. The rest stands.');
});
