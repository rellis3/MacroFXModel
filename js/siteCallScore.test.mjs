// js/siteCallScore.test.mjs: the published calls against the day, and that no page shows the desk's own paper book in their place.   node js/siteCallScore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { siteCallScore, siteCallLine, equalCards } from './siteCallScore.js';
import { reviewPage } from './newsletterDesk.js';
import { morningVsDay } from './eveningDay.js';
import { renderEvening, dayMoves } from './newsletterEvening.js';
import { londonMs } from './deskScore.js';

const D = '2026-12-23', L = { open: 100, up: { p50: 101 }, down: { p50: 99 } }, H = { esc: s => String(s ?? '') };
const path = (a, b) => { const s = londonMs(D, 8) / 1000; return Array.from({ length: 780 }, (_, i) => { const p = a + (b - a) * i / 779; return { time: s + i * 60, open: p, high: p, low: p, close: p }; }); };
const bars = { GBPAUD: path(100, 98.6), GOLD: path(100, 100.3), NQ: path(100, 101.2), AUDCHF: path(100, 100.4) };
// the 23 December shape: the site SHORT GBP/AUD and FLAT the Nasdaq, the desk's own book LONG both
const card = call => ({ call, rating: call === 'NO VIEW' ? 'FLAT' : call, levels: L });
const pub = { date: D, finishedAt: `${D}T08:10:00Z`, head: { ok: true, book: { global: { tone: 'mixed', toneFrom: 'core risk state', summary: 'Core risk state: neutral.' }, call: { available: true, validated: 0, untested: 3, asOf: `${D}T08:07:00Z` },
  instruments: { GBPAUD: card('SHORT'), GOLD: card('SHORT'), AUDCHF: card('LONG'), NQ: card('FLAT'), BTCUSD: card('NO VIEW') } } } };
const own = { date: D, S: 0.18, scored: 2, live: 2, eligible: false, cards: { GBPAUD: { dir: 1, R: -1.4, size: 0.3, race: -1 }, NQ: { dir: 1, R: 1.2, size: 0.4, race: 1 } } };

test('only LONG and SHORT calls are marked, each with the same weight, on the call\'s own side', () => {
  const x = siteCallScore(pub, bars);
  assert.deepEqual(Object.keys(x.cards).sort(), ['AUDCHF', 'GBPAUD', 'GOLD']); assert.equal(x.cards.GBPAUD.dir, -1); assert.equal(x.cards.GBPAUD.R, 1.4); assert.equal(x.right, 2); assert.equal(x.scored, 3);
  assert.equal(x.S, 0.5); assert.equal(x.late, true); assert.equal(equalCards(pub).NQ.size, 0); assert.match(siteCallLine(x), /^2 of the site's 3 published calls finished on their side; the average was \+0\.50 u, .*3 untested leans/);
});
test('no published calls stored: null, so an older day prints as it did; a day with no call says so', () => {
  assert.equal(siteCallScore({ ...pub, head: { ok: true, book: { ...pub.head.book, call: { available: false } } } }, bars), null); assert.equal(siteCallScore(null, bars), null);
  const none = siteCallScore({ ...pub, head: { ok: true, book: { ...pub.head.book, instruments: { NQ: card('FLAT') } } } }, bars);
  assert.equal(none.live, 0); assert.match(siteCallLine(none), /carried no call/); assert.match(reviewPage({ score: { ...own, site: none } }, H).html, /No call to mark/);
});
test('the evening edition and "Yesterday, reviewed" show the published side, never the desk\'s own', () => {
  const site = siteCallScore(pub, bars), score = { ...own, site }, cards = equalCards(pub);
  const page = reviewPage({ score, reflection: { headline: 'long index cards carried it' }, movers: { best: [{ inst: 'NQ', R: 1.2 }], worst: [] } }, H).html;
  assert.match(page, /2 of 3 calls finished on their side/); assert.doesNotMatch(page, /Nasdaq|index cards|\+0\.18/);
  const mv = morningVsDay({ regime: { tone: 'risk_on', conviction: 'low', realised: 0.51, basket: 14, verdict: 'right' } }, score, H, { risk: pub.head.book.global });
  assert.match(mv, /Neutral, from the core risk state/); assert.match(mv, /takes no side, so there is nothing to mark/); assert.doesNotMatch(mv, /risk-on|was <b>right/i);
  const out = renderEvening({ date: D, issue: { subject: 'S', sections: [] }, score, reflection: { headline: 'long index cards carried it' }, movers: null, record: null, moves: dayMoves(bars, cards, D), cards, risk: pub.head.book.global }, H);
  assert.match(out.html, /GBP\/AUD <span[^>]*>· short/); assert.doesNotMatch(out.html, /Nasdaq <span[^>]*>· long|day score/); assert.doesNotMatch(out.text, /index cards/); assert.match(out.text, /The calls against the day: 2 of the site's 3/);
});
