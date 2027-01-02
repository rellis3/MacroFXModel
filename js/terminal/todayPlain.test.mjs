import test from 'node:test'; import assert from 'node:assert/strict';
import { displayFacts, shutToday, brief, briefHtml, howItFits, moreHtml, plainLean, plainWhy, plainWhyHtml, whyShort, oneLine, reasonLabel, sureHtml } from './todayPlain.js';
const x = o => ({ ccy: 'JPY', move: 'Strong today, flat over the week', dir: 1, facts: [], head: null, text: 'Full text (29 Dec).', fit: '', next: '', ...o });
test('no fact on the side of the move is said as no clear reason, never filled in', () => {
  const t = plainWhy(x({ facts: [{ k: 'rates', side: -1, span: 'month' }, { k: 'mood', side: -1 }], head: { title: 'Yen gains as Japan warns of intervention', src: 'FXStreet', ms: 0 } }));
  assert.equal(t, 'The yen is strong today. One headline says: “Yen gains as Japan warns of intervention”. Our figures cannot prove the cause. Two things point the other way: its yields have lost ground against US ones over the past month and the market mood of recent weeks usually hurts it.'); assert.doesNotMatch(plainWhyHtml(x({ head: { title: '<b>x</b>' } })), /<b>x/);
});
test('a currency is where it is because of the facts on that side; partly, when another stands against it', () => {
  const f = [{ k: 'rates', side: 1, span: 'month' }, { k: 'bank', side: 0, prob: 0.84, date: '2027-01-27' }];
  assert.equal(plainWhy(x({ ccy: 'USD', move: 'Firm today and strong over the week', facts: f })), 'The dollar is firm today, with no clear trigger. The bigger picture points the same way: US yields have risen over the past month and markets expect the Fed to raise rates on 27 Jan.');   // a month's pull is not today's reason (2026-12-31)
  assert.equal(plainWhy(x({ ccy: 'USD', move: 'Firm today and strong over the week', facts: [{ k: 'bonds', side: 1 }, ...f] })), 'The dollar is firm today because US yields are up today. Behind it: US yields have risen over the past month and markets expect the Fed to raise rates on 27 Jan.');
  assert.match(plainWhy(x({ ccy: 'USD', facts: [{ k: 'bonds', side: 1 }, ...f, { k: 'data', side: -1 }] })), /partly because/); assert.match(plainWhy(x({ facts: [{ k: 'data', side: 1, today: true }] })), /because its last data beat forecasts/); assert.match(plainWhy(x({ dir: -1, move: 'Weak today, flat over the week', facts: [] })), /no clear reason/);
  assert.equal(plainWhy(x({ ccy: 'CAD', dir: 0, facts: [{ k: 'oil', side: -1 }] })), 'The Canadian dollar has barely moved. Oil, which Canada sells, is down today, but that has not hurt it.');
  assert.match(plainWhy(x({ dir: -1, move: 'Flat today, soft over the week', facts: [{ k: 'data', side: -1 }] })), /The yen is flat today and soft over the week, with no clear trigger for the week\. In the background, its last data missed/); assert.match(moreHtml(x({})), /<details.*Full text \(29 Dec\)/);
});
test("today's shares explain the yen and the Aussie where they moved the usual way, and the weeks-old mood steps aside", () => {
  assert.equal(plainWhy(x({ sp: -0.9, facts: [{ k: 'mood', side: -1 }] })), 'The yen is strong today partly because shares are falling, which usually helps it.');
  assert.match(plainWhy(x({ ccy: 'AUD', dir: -1, move: 'Weak today, flat over the week', sp: -0.9 })), /because shares are falling, which usually hurts it/); assert.match(plainWhy(x({ sp: -0.2 })), /no clear reason/);
});
test('how it fits: together, against, and nothing when nothing clear has moved', () => {
  const v = (JPY, AUD, USD) => ({ ok: true, ccys: Object.entries({ JPY, AUD, USD }).map(([ccy, score]) => ({ ccy, score })) }), i = (sp, bp, g) => ({ live: { markets: { SPX500: { chgPct: sp }, GOLD: { chgPct: g } } }, rr: { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d20: { bp } } } } } } } });
  assert.match(howItFits(v(2, -1, 0.8), i(-0.9, 11, -0.4)), /Working together: shares are down, the yen is up.*nervous.*Also together: US yields have risen.*Gold is down/); assert.match(howItFits(v(2, -1, -0.8), i(0.9, 11, 0.4)), /Against each other: shares are up, yet the yen is up too.*yet the dollar is down/);
  assert.equal(howItFits(v(0.1, 0, 0.1), i(0.1, 1, 0)), '');
});
test('a lean says who is favoured, from its votes', () => {
  assert.equal(plainLean({ id: 'USDJPY', lean: 'up', votes: [{ k: 'rates', side: 1 }, { k: 'mood', side: 1 }] }), 'Interest rates and the market mood favour the dollar.');
  assert.equal(plainLean({ id: 'AUDUSD', lean: 'up', votes: [{ k: 'metals', side: 1 }, { k: 'rates', side: -1 }] }), 'The copper price favours the Australian dollar, but interest rates favour the dollar.');
  assert.equal(plainLean({ id: 'GOLD', lean: 'down', votes: [{ k: 'dollar', side: -1 }] }), 'A stronger dollar weighs on it.'); assert.equal(plainLean({ id: 'GOLD', lean: 'none', votes: [] }), 'Nothing points clearly either way.'); assert.equal(plainLean({ id: 'GOLD' }), null);
});
test('the top answer: the ends, the clearest pair, the next release; a missing figure leaves its line out', () => {
  const now = Date.parse('2026-12-30T12:00:00Z'), v = { ok: true, ccys: [{ ccy: 'JPY', score: 2 }, { ccy: 'AUD', score: -1 }], pairs: [{ base: 'AUD', quote: 'JPY', dir: 'lower', usedPct: 137 }] };
  const b = brief(v, { now, live: { markets: { SPX500: { chgPct: -0.9 }, GOLD: { chgPct: -0.4 } } }, risk: { data: { components: { spxTrend: { ret20Pct: 1.5 } } } }, cal: [{ ms: now + 5 * 864e5, tier: 1, ccy: 'CHF', event: 'CPI m/m' }] });
  assert.deepEqual(b.map(r => r.k), ['Currencies', 'Markets', 'Working together', 'Next']); assert.match(b[0].text, /The yen is the strongest currency today and the Australian dollar the weakest\. The clearest pair is AUD\/JPY: lower today, and it has already had/); assert.match(b[1].text, /down 0\.9% today, against a month that has been good/); assert.match(b[3].text, /No big release until Monday 4 Jan/);
  assert.deepEqual(brief(null, { now }), []); assert.equal(briefHtml([], 'M'), 'M'); assert.doesNotMatch(briefHtml(b), /undefined|NaN|null/);
});
test('the pair: forces against each other, together, and a move nothing explains', async () => {
  const { pairFit } = await import('./todayPlain.js'), s = (votes, dir, sp = null) => ({ fx: true, base: 'USD', quote: 'JPY', dir, votes, legs: [{ ccy: 'USD', sp }, { ccy: 'JPY', sp }] });
  assert.equal(pairFit(s([{ k: 'rates', side: 1 }, { k: 'mood', side: 1 }], -1, -0.9)), 'Against each other: the past month’s move in interest rates favours the dollar, but falling shares favour the yen. Today the yen side is winning.');
  assert.match(pairFit(s([{ k: 'rates', side: 1 }, { k: 'data', side: 1 }], 1)), /Working together: the past month’s move in interest rates and the latest data favour the dollar, and the pair is moving that way/); assert.match(pairFit(s([{ k: 'rates', side: 1 }], -1)), /Something else is in charge/); assert.match(pairFit(s([], 1)), /no clear reason/);
});
test('a leader is named only where the strength board names one', () => {
  const v = { ok: true, ccys: [['JPY', 1], ['NZD', 0.6], ['USD', 0], ['GBP', -0.7], ['AUD', -1]].map(([ccy, score]) => ({ ccy, score })), pairs: [] }, one = ends => brief(v, { now: 1, ends })[0].text;
  assert.match(one({ leader: null, laggard: null }), /^The yen and the New Zealand dollar are the firmest today, though not clearly ahead; the Australian dollar and the pound are the softest, though not clearly behind\./);
  assert.match(one({ leader: { ccy: 'JPY' }, laggard: null }), /^The yen is the strongest currency today; the Australian dollar and/); assert.match(one({ leader: {}, laggard: {} }), /strongest currency today and the Australian dollar the weakest/);
});
test('Today carries the stories with their reasons, the strain in words, and a day that is not normal (31 Dec 2026)', () => {
  const now = Date.parse('2026-12-31T09:00:00Z'), b = brief(null, { now, story: [{ k: 'Copper', short: 'Copper is up 11.3% on news of a US import tax.' }, { k: 'Also moving', text: 'x' }], stress: { tiles: [{ id: 'risk', level: 'ok' }, { id: 'funding', level: 'stress', label: 'Dollar funding' }] }, shut: shutToday(now) }), g = k => b.find(r => r.k === k)?.text;
  assert.equal(g('The story'), 'Copper is up 11.3% on news of a US import tax.'); assert.match(g('Watch'), /borrow dollars overnight, which is common as a quarter or year ends\. It has not spread/); assert.match(g('Trading'), /German stock market is shut.*London stock market closes early \(12:30 London\)/);
  assert.equal(shutToday(Date.parse('2026-12-16T12:00:00Z')), '');
});
test('the first headline that gives a cause is quoted, and one about running to safety is checked against the yen and franc', () => {
  const x = { ccy: 'NZD', move: 'Weak today', dir: -1, facts: [], shape: null, heads: [{ title: 'Kiwi under pressure' }, { title: 'New Zealand Dollar falls as Iran fears fuel a flight to safety' }], havens: [-0.2, 0.01] };
  assert.match(plainWhy(x), /One headline puts it down to worry over Iran.*can only be part of it.*did not rise at the same time\./);
  assert.doesNotMatch(plainWhy({ ...x, havens: [0.4, 0.3] }), /only in part/);
});
test('a headline about a whole year is not quoted as the reason for today', () => {
  const x = { ccy: 'EUR', move: 'Weak today', dir: -1, facts: [], shape: null, heads: [{ title: 'Euro heads for worst year since 2015 amid hawkish Fed outlook' }] };
  assert.doesNotMatch(plainWhy(x), /headline/); assert.match(plainWhy({ ...x, heads: [...x.heads, { title: 'Euro hits 18-year low on hawkish Fed minutes' }] }), /One headline puts it down to the Fed’s minutes/);
});
test('New Year\'s Eve: what has already closed is said in the past, and tomorrow\'s closures are named', () => {
  const am = shutToday(Date.parse('2026-12-31T09:00:00Z')), pm = shutToday(Date.parse('2026-12-31T20:21:00Z'));
  assert.match(am, /London stock market closes early \(12:30 London\)/); assert.match(pm, /London stock market closed early \(12:30 London\)/);
  assert.match(pm, /Tomorrow the [^.]*US stock market[^.]* are shut\.$/); assert.match(shutToday(Date.parse('2027-01-15T12:00:00Z')), /^Monday 18 Jan the US stock market is shut\.$/);
});
test('two of today\'s movers that pull a flat currency opposite ways are said together', () => {
  assert.match(plainWhy(x({ ccy: 'JPY', dir: 1, move: 'Flat today, firm over the week', facts: [], sp: -0.9, oil: 4.9 })), /Shares are falling, which usually helps it, but oil is up today, and Japan buys its oil from abroad, which usually hurts it\. Neither has moved it much today\./);
});
test('a reason that is only possible is named in the short line, and still not called the cause', () => {
  const w = x({ ccy: 'USD', dir: 1, move: 'Strong today', facts: [{ k: 'bonds', side: 1, bp: 15 }], fitOf: { bonds: false }, offOf: { bonds: 'steps' }, shape: { broad: true, same: ['EUR'], s: [[0, 0]], since: 0, end: 1 } });
  assert.match(plainWhy(w), /that may be part of the reason/); assert.equal(whyShort(w), 'possibly helped by higher yields'); assert.doesNotMatch(plainWhy({ ...w, offOf: { bonds: 'hours' } }), /may be part/); assert.match(plainWhy({ ...w, offOf: { bonds: 'hours' } }), /different hours, so that is not the reason/);
});
test('the short reason names what the headline blames, adds the possible reason, and a currency that has not moved keeps its forces', async () => {
  const { reasonKeys } = await import('./todayPlain.js');
  const base = { ccy: 'NZD', dir: -1, move: 'Weak today, flat over the week', facts: [], fitOf: { shares: false }, offOf: { shares: 'steps' }, sp: -1.1, shape: { broad: true, same: [] }, heads: [{ title: 'New Zealand dollar falls as Iran fears spark flight to safety' }], havens: [0.3, 0.2], havenDay: [0.1, -0.4] };
  assert.equal(oneLine(base), 'The New Zealand dollar is weak today, with one headline putting it down to worry over Iran and people moving money to safety (not the whole story: the Swiss franc did not gain), and possibly hurt by falling shares.'); assert.deepEqual(reasonKeys(base), ['shares']);
  assert.match(plainWhy(base), /That can only be part of it: the Swiss franc, where money usually goes when people are nervous, did not rise today\./);
  const cad = { ccy: 'CAD', dir: 0, move: 'Little moved today', facts: [], fitOf: {}, offOf: {}, oil: 4.9, tariff: { up: true }, heads: [] };
  assert.match(oneLine(cad), /has barely moved.*tariffs on its goods usually hurt it too\.$/); assert.doesNotMatch(oneLine(cad), /no clear reason/); assert.deepEqual(reasonKeys(cad), []);
});

test('one jump is one reason: a month of US yields that is only today\'s move is not a second pull behind the dollar (1 Jan 2027)', () => {
  const usd = d20 => ({ ccy: 'USD', move: 'Strong today', dir: 1, heads: [], facts: [{ k: 'rates', side: 1, bp: d20, span: 'month' }, { k: 'bonds', side: 1, bp: 15 }], fitOf: {}, offOf: {} });
  const rates = d20 => displayFacts(usd(d20)).find(f => f.k === 'rates');
  assert.equal(rates(12).side, 0); assert.equal(rates(12).oneDay, true);
  assert.equal(rates(40).side, 1, 'a month that rose before today too still counts');
  const v = { ok: true, ccys: [{ ccy: 'USD', score: 2 }, { ccy: 'JPY', score: 0 }, { ccy: 'CHF', score: -1 }] }, i = d20 => ({ rr: { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d20: { bp: d20 } } } } } } }, live: { markets: {} } });
  assert.match(howItFits(v, i(40)), /risen this past month/);
});
test('each clear move says its biggest hour and how sure the reason is; a flat day says neither', () => {
  const H = Date.parse('2026-12-31T02:00:00Z'), base = { ccy: 'AUD', dir: 1, move: 'Strong today, flat over the week', fitOf: { metals: true }, offOf: {}, heads: [], facts: [{ k: 'metals', side: 1, tariff: true, text: 'x' }] };
  const hit = { ...base, hour: { from: H, to: H + 36e5, move: 0.2, by: [{ k: 'metals', move: 10.6 }], print: null, label: 'likely' } };
  assert.match(plainWhy(hit), /partly because copper is up.*biggest hour was 02:00 to 03:00 London, the same hour copper jumped 10\.6%/); assert.doesNotMatch(plainWhy(hit), /perhaps/); assert.equal(reasonLabel(hit), 'likely');
  const none = { ...base, facts: [], hour: { from: H, to: H + 36e5, move: 0.2, by: [], print: null, label: 'none' } }; assert.match(plainWhy(none), /Nothing we follow stood out in that hour/); assert.equal(reasonLabel(none), 'none'); assert.match(sureHtml(none), /not clear/);
  assert.equal(reasonLabel({ ...none, hour: { ...none.hour, print: { event: 'cpi y/y', ccy: 'AUD' }, label: 'known' } }), 'known'); assert.equal(reasonLabel({ ...none, dir: 0 }), ''); assert.equal(sureHtml({ ...none, move: 'Flat today, soft over the week' }), '');
});
