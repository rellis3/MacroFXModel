// node js/jarvis/helixStoryCore.test.mjs: the morning story's facts, check and cards (description only; every figure from the analysts' own text)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storyContext, contextFacts, contextPrompt, missingContext, creditFact, quotesLine, sameWords, dayWords, eventCause, movedOnEvent, factSection } from './helixStoryCore.js';
import { storyFacts, storyPrompt, checkStory, storyFor, storyHead, storyLead, storyLines, storyLineSafe, storyLineClaims, factUnits, lostFigures, STORY_SYSTEM } from './helixStoryCore.js';

const RUN = { date: '2026-12-07', analysts: {
  cot_positioning: { ok: true, report: { headline: 'The only crowded COT book is EURUSD shorts (92nd percentile, crowd starting to leave).', points: [{ claim: 'Speculators hold 118,400 contracts net short euro.', impact: { EUR: -1 } }] } },
  options_oi: { ok: true, report: { headline: 'Every FX book is in negative gamma; gold is a pin above its 3646 flip.', points: [{ claim: 'EUR/USD at 1.08278 is 1.17% below its 1.09565 switch point.', impact: { EUR: -1 } }] } },
  rates_cb: { ok: true, report: { headline: 'The Fed is priced to hike to ~4.30% by mid-December (98% window hike odds).', points: [] } },
  vol_iv: { ok: true, report: { headline: 'USDJPY options price far more movement than realised (iv/rv 1.47).', points: [] } },
  broken: { ok: false, report: null },
} };
const FACTS = storyFacts(RUN);
const GOOD = {
  thesis: { headline: 'The dollar story is in rates, not fear', say: 'Futures price a Fed hike at 98 percent while credit is calm. The pressure sits in rates, and in options books dealers are modelled short gamma on every currency but gold.' },
  stories: [
    { key: 'EURUSD', title: 'Euro shorts are crowded', figure: '92nd pct', figLabel: 'speculators short, percentile', say: 'Euro dollar sits 1.17 percent below the level where dealer hedging switches. Speculators are net short 118,400 contracts, the 92nd percentile of their own history, and the crowd has started to leave. Dealers are modelled short gamma there.' },
    { key: 'GOLD', title: 'Gold is pinned', figure: '3646', figLabel: 'gamma flip', say: 'Gold is the one market where dealers are long gamma. It sits above its 3646 flip, on the long gamma side, while every currency book sits on the short side.' },
    { key: 'USDJPY', title: 'Yen options price more', figure: '1.47×', figLabel: 'implied over realised', say: 'Dollar yen options price far more movement than the market has delivered, implied volatility at 1.47 times realised. That is the options market paying up for yen movement while every other book is calm.' },
  ],
  against: 'A Fed hike priced at 98 percent alongside a weaker dollar would show the rates story is not the driver.',
  question: 'Does the crowded euro short keep leaving into the Fed?',
};

test('the facts carry the analysts\' words, never their direction votes, and skip a failed analyst', () => {
  assert.match(FACTS, /## cot_positioning\nThe only crowded COT book/);
  assert.match(FACTS, /- Speculators hold 118,400 contracts/);
  assert.doesNotMatch(FACTS, /impact|EUR: -1|broken/);
  assert.match(storyPrompt(RUN), /^Date: 2026-12-07/);
});

test('a good story passes, trimmed to three stories', () => {
  const r = checkStory(GOOD, FACTS);
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.story.stories.length, 3);
  assert.equal(r.story.stories[0].key, 'EURUSD');
});

test('a direction or a trade word drops that story; in the thesis it sinks the piece', () => {
  for (const bad of ['Gold looks bullish above the flip.', 'Euro shorts are a setup to fade.', 'If it breaks 1.09565, the next level is 1.10.', 'Traders should buy the dip.', 'We expect the dollar to rise.', 'Dealers hold a buy position in charm.']) {
    const o = structuredClone(GOOD); o.stories[1].say = `${o.stories[1].say} ${bad}`;
    const r = checkStory(o, FACTS); assert.equal(r.ok, true, bad); assert.deepEqual(r.story.stories.map(s => s.key), ['EURUSD', 'USDJPY'], bad); assert.match(r.dropped[0], /^Gold is pinned: predicts or advises/);
    const t = structuredClone(GOOD); t.thesis.say = `${t.thesis.say} ${bad}`;
    const q = checkStory(t, FACTS); assert.equal(q.ok, false, bad); assert.match(q.reason, /predicts or advises/);
  }
  // the 7 Dec 2026 live draft: positioning shares are statistics, said with their holder
  for (const t of ['Retail traders are 64.8 percent long.', 'Speculators sit only at the 26th percentile long dollar in COT terms.', 'Retail positioning is the most one-sided in the file at 67.6 percent long gold.']) assert.equal(storyLineSafe(t), true, t);
  assert.equal(storyLineSafe('Dealers are short gamma there, so their hedging adds to moves.'), true);
  assert.equal(storyLineClaims('Dealers are short gamma there, so their hedging adds to moves.'), 'gamma effect', 'safe is not honest: the FX gamma effect is null');
  assert.equal(storyLineClaims('Dealers are modelled short gamma below 1.0919.'), null);
  assert.equal(storyLineSafe('Speculators are net short 118,400 contracts.'), true);
  for (const t of ['Go short the euro.', 'Shorts look good here.', 'We are long gold.']) assert.equal(storyLineSafe(t), false, t);
});

test('a figure the analysts never wrote drops its story; in the thesis it sinks the piece', () => {
  const o = structuredClone(GOOD); o.stories[2].say = o.stories[2].say.replace('1.47 times', '1.85 times');
  const r = checkStory(o, FACTS); assert.equal(r.ok, true); assert.equal(r.story.stories.length, 2); assert.match(r.dropped[0], /1\.85/);
  const t = structuredClone(GOOD); t.thesis.say = t.thesis.say.replace('98 percent', '97.5 percent');
  assert.match(checkStory(t, FACTS).reason, /figures not in the reports: 97\.5/);
});

test('a figure must sit in an analyst point about the same thing, not anywhere in the reports (validation 2026-12-12)', () => {
  // 1.17 is the euro's distance to its switch point; said about the Treasury curve it is attached to the wrong market and is dropped
  const o = structuredClone(GOOD); o.stories[2].say = `${o.stories[2].say} The Treasury curve steepened by 1.17 percent this week, the widest gap in a year.`;
  const r = checkStory(o, FACTS); assert.equal(r.ok, true); assert.deepEqual(r.story.stories.map(s => s.key), ['EURUSD', 'GOLD']); assert.match(r.dropped[0], /figures not in the reports: 1\.17/);
  // the same figure about the same thing passes
  assert.deepEqual(lostFigures('Euro dollar sits 1.17 percent below the switch point.', factUnits(FACTS)), []);
  assert.equal(factUnits(FACTS).length, 6, 'one unit per headline or claim, analyst headers excluded');
});

test('an untested cause or gamma effect sinks the thesis and drops a story (the 11 Dec 2026 headline and gamma line)', () => {
  for (const bad of ['Credit spreads, not CPI, are repricing the hawkish Fed.', 'The hawkish Fed hike pushed high yield spreads to a one-year high.', 'Funding stress is behind the risk-off tape.']) {
    const t = structuredClone(GOOD); t.thesis.say = `${t.thesis.say} ${bad}`;
    assert.match(checkStory(t, FACTS).reason, /asserts an untested cause/, bad);
  }
  const o = structuredClone(GOOD); o.stories[0].say = `${o.stories[0].say} Dealers are short gamma in euro and sterling, so that repricing moves faster through currencies.`;
  const r = checkStory(o, FACTS); assert.equal(r.ok, true); assert.deepEqual(r.story.stories.map(s => s.key), ['GOLD', 'USDJPY']); assert.match(r.dropped[0], /asserts an untested gamma effect/);
  // described together, not as a cause: allowed
  assert.equal(storyLineClaims('High yield spreads rose to a one-year high in the same window as the Fed hike.'), null);
  assert.match(STORY_SYSTEM, /Do not assert a cause/); assert.doesNotMatch(STORY_SYSTEM, /so their hedging adds to moves/);
});

test('missing or thin pieces are refused', () => {
  assert.equal(checkStory({}, FACTS).reason, 'no thesis');
  assert.match(checkStory({ ...GOOD, stories: GOOD.stories.slice(0, 1) }, FACTS).reason, /^fewer than two stories/);
  const long = structuredClone(GOOD); long.stories[1].say = `${long.stories[1].say} ${'and the book holds there '.repeat(28)}`;   // past STORY_MAX_WORDS (130)
  const r = checkStory(long, FACTS); assert.equal(r.ok, true); assert.deepEqual(r.story.stories.map(s => s.key), ['EURUSD', 'USDJPY'], 'the over-long story is dropped, the rest kept');
});

test('the stored story is used only on its own London day', () => {
  const st = { date: '2026-12-07', story: checkStory(GOOD, FACTS).story };
  assert.ok(storyFor(st, Date.parse('2026-12-07T07:00:00Z')));
  assert.equal(storyFor(st, Date.parse('2026-12-08T07:00:00Z')), null);
  assert.equal(storyFor({ date: '2026-12-07', story: { ...st.story, thesis: { headline: 'Buy gold', say: 'x' } } }, Date.parse('2026-12-07T07:00:00Z')), null);
});

test('the cards and the spoken lead', () => {
  const s = checkStory(GOOD, FACTS).story, lead = storyLead(s), lines = storyLines(s, lead);
  assert.equal(storyHead(s).headline, 'The dollar story is in rates, not fear');
  assert.match(storyHead(s).say, /^The story this morning\. Futures price/);
  assert.deepEqual(lead.map(x => x.key), ['EURUSD', 'GOLD', 'USDJPY']);
  assert.match(lines[0], /^Three things behind it\. First, euro shorts are crowded\. Euro dollar sits/);
  assert.match(lines[2], /^And third, yen options price more\. .* What would show this is the wrong story: a Fed hike/);
});

test('the weekly podcast argues the week\'s stories (its own chapter); a story line with a banned word is dropped, not voiced', async () => {
  const { buildFactPack, CHAPTERS, PLAN } = await import('./helixPodcastCore.js');
  const s = checkStory(GOOD, FACTS).story, SUN = Date.parse('2026-12-13T18:50:00Z');
  const p = buildFactPack({ kind: 'weekly', nowMs: SUN, raw: {}, stories: [{ date: '2026-12-07', story: s }, { date: '2026-12-08', story: { ...s, thesis: { headline: 'Gold is pinned all week', say: 'Speculators are net short and gold sits above the 3646 flip.' }, against: null } }] });
  const arg = p.facts.filter(f => f.seg === 'argument');
  assert.equal(CHAPTERS.argument, "The week's argument"); assert.ok(PLAN.weekly.includes('argument') && !PLAN.daily.includes('argument'));
  assert.match(arg[0].say, /^On Monday morning the desk's story was: The dollar story is in rates, not fear\. Futures price/);
  assert.match(arg[1].say, /^What would have shown Monday's story wrong: A Fed hike/);
  assert.equal(arg.length, 2, "Tuesday's story says 'short', which the podcast never voices: dropped and listed");
  assert.ok(p.missing.some(m => /arg-2026-12-08/.test(m)));
  assert.equal(buildFactPack({ kind: 'daily', nowMs: SUN, raw: {}, stories: [{ date: '2026-12-07', story: s }] }).facts.filter(f => f.seg === 'argument').length, 0);
});

// ── a number never travels alone (2026-12-18) ──
const CTX_IN = {
  funding: { plumbing: { steps: [
    { id: 'amount', text: 'Bank reserves $3.00tn, +$16bn over 4 weeks (flat). The reverse repo pot holds $0.5bn, used up since Jan 2026.' },
    { id: 'fed', text: "The Fed's Treasury bill holdings +$18bn over 4 weeks ($599bn held)." },
    { id: 'through', text: 'SOFR minus IORB +2bp on 17 Dec (mid-month tax and settlement date).' } ] },
    items: [{ id: 'basisTrade', stat: { value: -820, change: -40 } }] },
  credit: { state: 'widening', stressFloorBp: 450, rows: [{ id: 'BAMLH0A0HYM2', oas: 376, asOf: '2026-12-11', pctile1y: 100, chg20d: 31 }] },
  basis: { state: 'dollars dear', rows: [{ ccy: 'EUR', basis: 3 }, { ccy: 'JPY', basis: -35 }] },
};
test('storyContext builds one rule per topic, each with its figures', () => {
  const r = storyContext(CTX_IN);
  assert.deepEqual(r.map(x => x.id), ['funding', 'credit', 'positioning', 'currencies']);
  assert.match(r[0].note, /reserves \$3\.00tn/); assert.match(r[1].note, /376 basis points.*450/); assert.match(r[2].note, /grew by 40 billion/); assert.match(r[3].note, /most negative, the yen/);
  assert.deepEqual(storyContext({}), []);
  assert.deepEqual(storyContext({ basis: { state: 'normal', rows: [{ ccy: 'EUR', basis: 3 }] } }), [], 'no basis rule when the label is normal');
  assert.match(contextFacts(r), /## context/);
});
test('missingContext: the 18 Dec line fails, the same line with its context passes', () => {
  const r = storyContext(CTX_IN);
  assert.deepEqual(missingContext("The Fed's reverse repo buffer is nearly empty.", r).map(m => m.id), ['funding']);
  assert.equal(missingContext("The reverse repo pot is empty, as it has been all year, but reserves are flat and the Fed is adding through bill buying. Repo traded just above the floor, on mid-month tax dates.", r).length, 0);
  // credit (2026-12-22): the rule supplies the sentence; a line that raises credit carries it word for word or fails, however much context it writes itself
  assert.deepEqual(missingContext('What riskier companies pay to borrow is at its highest in a year.', r)[0].missing.length, 1);
  assert.match(missingContext('What riskier companies pay to borrow is at its highest in a year.', r)[0].missing[0], /^the core credit line, word for word: "US high-yield credit spread, as of 11 December: 376 basis points/);
  assert.equal(missingContext('High-yield spreads widened 31 basis points in a month, still below the 450 the desk calls stress.', r).length, 1, 'its own wording of the same facts is not the core line');
  assert.equal(missingContext(`Credit, in one line. ${CREDIT_LINE}`, r).length, 0);
  assert.equal(missingContext('US high-yield credit spread, as of 11 December: 376bp, the 100th percentile of the past year, 31bp wider over 20 sessions; the desk\'s stress line is 450bp.', r).length, 0, 'the print clean-up\'s bp form is the same words');
  assert.equal(missingContext('Credit widens while risk fear fades.', r).length, 1, 'a bare "credit widens" raises credit too');
  assert.equal(missingContext('Gold sits mid-range.', r).length, 0);
  // an older board with no percentile: the rule falls back to the two things that must be said
  const old = storyContext({ credit: { stressFloorBp: 450, rows: [{ id: 'BAMLH0A0HYM2', oas: 376, chg20d: 31 }] } });
  assert.equal(old[0].line, undefined); assert.equal(missingContext('High-yield spreads widened 31 basis points in a month, still below the 450 the desk calls stress.', old).length, 0);
});
const CREDIT_LINE = "US high-yield credit spread, as of 11 December: 376 basis points, the 100th percentile of the past year, 31 basis points wider over 20 sessions; the desk's stress line is 450 basis points.";
test('ONE CREDIT LINE: level, percentile with its window, change with its window, the date and the stress line; no label word', () => {
  const f = creditFact(CTX_IN.credit);
  assert.deepEqual(f, { oas: 376, pct: 100, pctWindow: 'the past year', chg: 31, chgWindow: '20 sessions', asOf: '2026-12-11', stressBp: 450, line: CREDIT_LINE });
  assert.doesNotMatch(f.line, /widening|tight\b|improving|calm/, 'the board\'s state word is not part of the line');
  assert.match(creditFact({ rows: [{ id: 'BAMLH0A0HYM2', oas: 365, asOf: '2026-12-18', pctile1y: 96, chg20d: -11 }] }).line, /365 basis points, the 96th percentile of the past year, 11 basis points tighter over 20 sessions; the desk's stress line is 450 basis points\.$/);
  assert.match(creditFact({ rows: [{ id: 'BAMLH0A0HYM2', oas: 365, pctile1y: 51, chg20d: 0 }] }).line, /^US high-yield credit spread: 365 basis points, the 51st percentile of the past year, unchanged over 20 sessions/);
  assert.equal(creditFact({ rows: [{ id: 'BAMLH0A0HYM2', oas: 365, chg20d: -11 }] }), null); assert.equal(creditFact(null), null);
  assert.equal(dayWords('2026-12-01'), '1 December'); assert.equal(dayWords('x'), '');
  assert.ok(quotesLine(`Before. ${CREDIT_LINE.toUpperCase()} After.`, CREDIT_LINE)); assert.ok(!quotesLine('US high-yield credit spread: 376 basis points.', CREDIT_LINE)); assert.ok(!quotesLine('anything', ''));
  assert.equal(sameWords('365 Basis Points, the 96th  percentile; 4.5 percent.'), '365bp the 96th percentile 4.5%');
  // the prompt asks for the sentence as written, and the rule's note is the sentence (so its figures are facts)
  const r = storyContext(CTX_IN), p = contextPrompt(r);
  assert.ok(p.includes(`EITHER do not mention it at all, OR include this sentence exactly as written, word for word`)); assert.ok(p.includes(`"${CREDIT_LINE}"`)); assert.ok(contextFacts(r).includes(CREDIT_LINE));
});
test('checkStory: a credit story passes only with the core line, and its figures are then facts', () => {
  const r = storyContext(CTX_IN), facts = storyFacts(RUN) + contextFacts(r);
  const gold = t => ({ key: 'GOLD', title: t, figure: '', figLabel: '', say: 'Gold is holding inside its range this morning while dealers are modelled long gamma above the flip, and the desk reads the day as quiet so far with nothing new.' });
  const thesis = { headline: 'A quiet morning across markets', say: 'Markets are quiet this morning. Gold holds its range and currencies drift, with nothing on the calendar to change that before the afternoon data.' };
  const own = { key: null, title: 'High yield spreads at a one-year high', figure: '', figLabel: '', say: 'US high yield spreads sit at 376 basis points, the highest in a year, up 31 basis points over 20 sessions, which is still below the 450 basis point level the desk calls stress this morning.' };
  const quoted = { key: null, title: 'What riskier companies pay to borrow', figure: '376bp', figLabel: 'US high-yield spread', say: `${CREDIT_LINE} Equities fell in the same window, and the desk reads the two as moving together rather than one behind the other.` };
  const a = checkStory({ thesis, stories: [gold('Gold holds'), gold('Gold again'), own] }, facts, r);
  assert.ok(a.ok); assert.equal(a.story.stories.length, 2); assert.ok(a.dropped.some(d => /missing context on high-yield or credit spreads .*the core credit line, word for word/.test(d)), a.dropped.join(' | '));
  const b = checkStory({ thesis, stories: [gold('Gold holds'), quoted, gold('Gold again')] }, facts, r);
  assert.ok(b.ok, b.reason); assert.deepEqual(b.story.stories.map(s => s.title), ['Gold holds', 'What riskier companies pay to borrow', 'Gold again']); assert.deepEqual(b.dropped, []);
});

// "<MOVED> ON <EVENT>" and "<MOVED> AFTER <EVENT>" (the 22 Dec review). Marked (stored): the sentence as it stands in a stored story, Letter edition, desk
// newsletter or /api/moved-why headline of 14 to 22 December 2026; the others are written to the same patterns.
const CAUSE_YES = [
  'Oil has jumped on a Hormuz tanker attack overnight, and the BoE, ECB and BoJ all decide policy in the next day.',                 // stored: story thesis, 17 Dec (accepted then)
  'Oil jumps on Hormuz, but risk gauge stays calm',                                                                                    // stored: story title, 17 Dec
  'WTI jumped more than 3% overnight after Iran said tankers were on fire in Hormuz, a tier-one wire item.',                           // stored: story, 17 Dec
  'Oil prices jump more than 3% on escalating Middle East attacks',                                                                    // stored: moved-why headline, 22 Dec
  'Rising Saudi exports and Red Sea shipping attacks pressure crude lower.',                                                           // stored: Letter wire scene, 22 Dec
  'Gold at three-week low; softness tied to waiting on US PCE inflation data.',                                                        // stored: Letter wire scene, 22 Dec
  "Oil's 4% rise on the Iranian tanker attacks is the named flip.",                                                                    // stored: desk newsletter, 18 Dec
  'The dollar is firm, credit spreads are at one-year highs and oil is up 4% on Iranian tanker attacks.',                              // stored: desk newsletter standfirst, 18 Dec
  'Dollar eases after the Bank of Japan hikes.',                                                                                       // stored: Letter editor, 18 Dec
  'Oil rose overnight after a tanker attack near Hormuz.',                                                                             // stored: Letter editor, 17 Dec
  'Hot core US inflation has raised the odds of a Fed rate rise, and the dollar firmed after it.',                                     // stored: Letter editor, 16 Dec
  'Stocks slide as AI sentiment falters again, Middle East attacks push up oil prices',                                                // stored: moved-why headline, 22 Dec (the old verb list)
  'Sterling slipped 0.3 percent on weak retail sales.', 'The yen strengthened after a hot Japanese CPI print.', 'Nasdaq is down 1.2 percent on AI worries.', 'The move was blamed on thin liquidity.',
];
const CAUSE_NO = [
  'WTI crude rose 3.33 percent on the session, about 0.9 times its typical daily move over the past year.',                            // the story of last resort's own wording
  'Printed around then, at 09:14: UKMTO says tanker hit off Iraq on Monday, Iraq says oil tanker struck by projectile.',               // stored: moved-why headline, 22 Dec
  'SOFR rose 3 basis points on 18 December, a mid-month tax and settlement date.',                                                     // stored: the funding context, 22 Dec
  'Gold is down 0.86% so far, 0.6 times its usual move.',                                                                              // stored: Letter, 22 Dec
  'The offshore dollar premium is narrowing on the cross-currency basis the same day.',                                                // stored: story thesis, 18 Dec
  'The yen quietly gains on almost everyone.',                                                                                         // stored: Letter editor, 22 Dec
  'The headlines are busy: rising Saudi exports and attacks on Red Sea shipping.',                                                     // stored: Letter editor, 22 Dec
  'Gold usually likes falling real yields (interest after inflation).',                                                                // stored: Letter editor, 16 Dec
  'Speculators are net short euro at minus 9.36 percent of open interest, crowded the same way on both surveys.',                      // stored: story, 21 Dec
  'The US curve itself bear-flattened 9 basis points, two-year up, ten-year down.',                                                    // stored: story, 21 Dec
  'High yield spreads rose to a one-year high in the same window as the Fed hike.',                                                    // the house wording for coincidence
  'The two-year yield is 4.81 percent, up 7 basis points on the week.', 'Nasdaq rose after a five-day slide.', 'Gold slipped after rising for three days.', 'The drop came straight after the print.', 'The euro fell 0.3 percent on the day while the yen gained.',
];
test('the causal check: "<moved> on <event>" and "<moved> after <event>" are causes; ordinary uses of on and after are not', () => {
  assert.ok(CAUSE_YES.length >= 12 && CAUSE_NO.length >= 12);
  for (const s of CAUSE_YES) assert.equal(storyLineClaims(s), 'cause', s);
  for (const s of CAUSE_NO) assert.equal(storyLineClaims(s), null, s);
  // the event form alone (what every Helix text is checked for; the story adds the verb list)
  assert.equal(eventCause('Oil has jumped on a Hormuz tanker attack.'), true); assert.equal(movedOnEvent('Oil has jumped on a Hormuz tanker attack.'), true);
  assert.equal(eventCause('Normally that kind of unease sends money into gold.'), false); assert.equal(storyLineClaims('Normally that kind of unease sends money into gold.'), 'cause');
  assert.equal(eventCause('Red Sea shipping attacks pressure crude lower.'), true); assert.equal(movedOnEvent('Red Sea shipping attacks pressure crude lower.'), false);
  assert.match(STORY_SYSTEM, /never "X fell on Y" or "X rose after Y" for an event Y/);
});
test('17 Dec 2026: the story that went out with "Oil has jumped on a Hormuz tanker attack" is now refused', () => {
  const obj = { thesis: { headline: 'Oil jumps while three central banks decide', say: 'Oil has jumped on a Hormuz tanker attack overnight, and the Bank of England, the ECB and the Bank of Japan all decide policy in the next day, with the dollar steady.' },
    stories: [GOOD.stories[0], GOOD.stories[1]] };
  const c = checkStory(obj, FACTS);
  assert.equal(c.ok, false); assert.match(c.reason, /asserts an untested cause: "Oil has jumped on a Hormuz tanker attack/);
});
test('the story prompt carries the core facts and the releases ahead, and their figures become facts', () => {
  const core = 'CORE FACTS (the site\'s own numbers and words; quote them, never restate them in your own figures or labels):\n- Risk: ... "Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 21 December)."';
  const releases = 'TIER-1 RELEASES IN THE NEXT 36 HOURS, ...\n- Core PCE Price Index m/m (USD), due Wednesday 23 December at 13:30 London: over 30 past PCE releases the typical move in the first 30 minutes was Gold 0.21 percent (30 releases).';
  const extraFacts = factSection('core', ['Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 21 December).']) + factSection('releases ahead', ['Gold 0.21 percent (30 releases)']);
  const p = storyPrompt(RUN, [], { core, releases, extraFacts });
  assert.ok(p.includes(core)); assert.ok(p.includes(releases)); assert.match(p, /## core\n- Core risk state: neutral/); assert.match(p, /Write the story as JSON\.$/);
  assert.ok(p.indexOf('## releases ahead') < p.indexOf('CORE FACTS'), 'the fact lines sit with the reports, the instructions after');
  assert.equal(storyPrompt(RUN, []), storyPrompt(RUN, [], {}), 'no extras: the prompt as before'); assert.equal(factSection('core', []), ''); assert.equal(factSection('core', [null, '']), '');
  // a figure quoted from the release study is accepted by the figure check when its line is in the facts
  const units = factUnits(storyFacts(RUN) + extraFacts);
  assert.deepEqual(lostFigures('Gold has typically moved 0.21 percent in the first half hour after the release.', units), []);
  assert.equal(lostFigures('Gold has typically moved 0.35 percent in the first half hour after the release.', units).length, 1);
});

test('checkStory drops a story that lacks its context and refuses a bare thesis', () => {
  const r = storyContext(CTX_IN);
  const facts = storyFacts(RUN) + contextFacts(r);
  const good = s => ({ key: 'GOLD', title: s, figure: '', figLabel: '', say: 'Gold is holding inside its range this morning while dealers are modelled long gamma above the flip, and the desk reads the day as quiet so far with nothing new.' });
  const bare = { key: null, title: 'Repo buffer empty', figure: '', figLabel: '', say: "The Fed's reverse repo buffer is nearly empty this morning, and overnight funding in the repo market is running at record volume across the system, which the desk notes as part of the plumbing picture today." };
  const obj = { thesis: { headline: 'A quiet morning across markets', say: 'Markets are quiet this morning. Gold holds its range and currencies drift, with nothing on the calendar to change that before the afternoon data.' },
    stories: [good('Gold holds'), good('Gold again'), bare] };
  const c = checkStory(obj, facts, r);
  assert.ok(c.ok, c.reason); assert.equal(c.story.stories.length, 2); assert.ok(c.dropped.some(d => /missing context on the reverse repo/.test(d)));
  const th = checkStory({ ...obj, thesis: { headline: 'The Fed buffer is empty', say: "The Fed's reverse repo buffer is nearly empty this morning, while gold holds its range and currencies drift with nothing on the calendar before the afternoon." } }, facts, r);
  assert.equal(th.ok, false); assert.match(th.reason, /thesis mentions the reverse repo/);
  assert.ok(checkStory(obj, facts).ok, 'no rules, no context check');
});

test('the story of last resort is a plain record of the largest moves and passes the stored-story re-check', async () => {
  const { fallbackStory, storyFor, storyLineSafe } = await import('./helixStoryCore.js');
  const mw = { unusual: 4, ranked: 47, movers: [
    { id: 'NQ', label: 'Nasdaq 100', group: 'index', unit: 'pct', move: -1.84, z: -1.23, peak: { fromHm: '14:15', toHm: '15:15', share: 0.31 },
      causes: [{ time: '14:09', text: 'Oil pushes higher on supply fears (Wire, tier 2)', noReact: false }, { time: '14:20', text: 'Fed officials signal another hike (Wire, tier 1)', noReact: false }] },
    { id: 'GOLD', label: 'Gold', group: 'metal', unit: 'pct', move: 0.9, z: 1.1, peak: null, causes: [] },
    { id: 'USD2y', label: 'US 2-year', group: 'yield', unit: 'bp', move: 6, z: 1.4, causes: [] },
  ] };
  const s = fallbackStory(mw);
  assert.equal(s.stories.length, 2);                      // the yield row is left to the rates line
  assert.equal(s.stories[0].key, 'NQ');
  assert.match(s.thesis.headline, /Nasdaq 100 fell 1\.84 percent/);
  assert.match(s.stories[0].say, /14:15 and 15:15 London, 31 percent/);
  assert.match(s.stories[0].say, /Fed officials signal another hike/);       // the causal-verb headline ("pushes") is skipped for the next clean one
  assert.doesNotMatch(s.stories[0].say, /pushes/);
  assert.match(s.stories[1].say, /Nothing on the calendar or the wire was matched/);
  for (const t of [s.thesis.headline, s.thesis.say, ...s.stories.flatMap(x => [x.title, x.say])]) assert.ok(storyLineSafe(t), t);
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  assert.ok(storyFor({ date: day, story: s }));
  assert.equal(fallbackStory({ movers: [] }), null);
});

test('a story an earlier draft passed is pooled, and the last draft may pass with one', async () => {
  const { checkStory } = await import('./helixStoryCore.js');
  const say = 'The dollar index is higher on the session and the two year yield is higher with it while the euro and the pound are both lower against it over the same hours of trading today.';
  const obj = { thesis: { headline: 'The dollar is higher on the session', say }, stories: [{ key: 'EURUSD', title: 'The euro is lower', say }] };
  assert.equal(checkStory(obj, '', []).ok, false);
  assert.equal(checkStory(obj, '', []).kept.length, 1);
  assert.equal(checkStory(obj, '', [], { extra: [{ key: 'GOLD', title: 'Gold is lower', say }] }).ok, true);
  assert.equal(checkStory(obj, '', [], { minStories: 1 }).ok, true);
});
