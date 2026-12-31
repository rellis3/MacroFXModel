// node js/terminal/decisionCard.test.mjs: the central-bank decision cards (decisionCardCore.js + decisionCardView.js)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDecisionCards, LEANS, NO_LEAN, RATE_ROW } from './decisionCardCore.js';
import { panelHtml, nextDecisions } from './decisionCardView.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const NOW = Date.parse('2026-12-09T21:00:00Z');
const catalysts = { ok: true, builtAt: '2026-12-09T20:00:00Z', data: {
  meetings: [
    { ccy: 'CHF', bank: 'SNB', date: '2026-12-10', stepBp: -0.4, probOf25: -0.02, priced: 'priced to hold (2% of a 25bp cut)', surprise: 'a 25bp cut would surprise by 24.6bp', holdSurpriseBp: 0.4, moveSurpriseBp: -24.6, w1Bp: -0.6 },
    { ccy: 'EUR', bank: 'ECB', date: '2026-12-17', stepBp: 23.1, probOf25: 0.92, priced: 'priced to hike (92% of 25bp)', surprise: 'a hold would surprise dovish by 23.1bp', holdSurpriseBp: -23.1, moveSurpriseBp: 1.9, w1Bp: 0.2 },
    { ccy: 'JPY', bank: 'BoJ', date: '2027-01-30', stepBp: 5, probOf25: 0.2 },
  ],
  events: [
    { at: '2026-12-10T08:30:00.000Z', date: '2026-12-10', ccy: 'CHF', kind: 'cb-decision', event: 'SNB Monetary Policy Assessment', consensus: null },
    { at: '2026-12-10T08:30:00.000Z', date: '2026-12-10', ccy: 'CHF', kind: 'cb-decision', event: 'SNB Policy Rate', consensus: '0.00%', prev: '0.00%' },
  ] } };
const moves = { ok: true, events: [{ ms: Date.parse('2026-12-10T08:30:00Z'), ccy: 'CHF', events: ['SNB Monetary Policy Assessment', 'SNB Policy Rate'], note: 'no release history held',
  markets: [{ label: 'USD/CHF', implied: { move: 0.888, tenor: '1w', premium: { ratio: 1.98, quietDayMove: 0.448 } }, realised: null }] },
  { ms: Date.parse('2026-12-11T10:00:00Z'), ccy: 'EUR', events: ['German CPI'], note: 'another release', markets: [{ label: 'EUR/USD', implied: { move: 0.4 } }] }] };   // must not land on the ECB card
const reactions = { live: [
  { ccy: 'USD', event: 'Federal Funds Rate', ms: Date.parse('2026-12-09T19:00:00Z'), surprise: { actual: '4.25%', estimate: '4.25%', size: 'in line' },
    markets: [{ label: 'EUR/USD', unit: '%', m30: -0.431, usual30: 0.128 }, { label: 'US 2y note', unit: '%', m30: null, usual30: 0.029 }] },
  { ccy: 'USD', event: 'Federal Funds Rate', ms: Date.parse('2026-12-09T19:00:00Z'), surprise: {}, markets: [] },        // a duplicate row: once only
  { ccy: 'USD', event: 'Core CPI m/m', ms: Date.parse('2026-12-09T13:30:00Z'), surprise: { actual: '0.3%' }, markets: [] },   // not a decision
  { ccy: 'CAD', event: 'Overnight Rate', ms: Date.parse('2026-12-07T14:45:00Z'), surprise: { actual: '2.75%' }, markets: [] },  // older than 36 hours
] };

test('upcoming: the next ten days of decisions, joined to the rate row, the options size and the lean', () => {
  const c = buildDecisionCards({ catalysts, moves, reactions, now: NOW });
  assert.deepEqual(c.upcoming.map(x => x.bank), ['SNB', 'ECB']);                 // BoJ is past the ten days
  const snb = c.upcoming[0];
  assert.equal(snb.event, 'SNB Policy Rate'); assert.equal(snb.consensus, '0.00%'); assert.equal(snb.ms, Date.parse('2026-12-10T08:30:00Z'));
  assert.equal(snb.priced.text, 'priced to hold (2% of a 25bp cut)'); assert.equal(snb.surprise.moveBp, -24.6);
  assert.equal(snb.size[0].implied, 0.888); assert.equal(snb.size[0].vsQuiet, 1.98);
  assert.equal(snb.lean, NO_LEAN);
  assert.equal(c.upcoming[1].consensus, null);                                    // ECB not on this week's calendar: no consensus yet
  assert.equal(c.upcoming[1].size.length, 0); assert.match(c.upcoming[1].sizeNote, /once the decision is on this week/);   // and no size borrowed from another release
});

test('decided: rate decisions of the last 36 hours, once each, with the first half hour against usual', () => {
  const c = buildDecisionCards({ catalysts, moves, reactions, now: NOW });
  assert.equal(c.decided.length, 1);
  const fed = c.decided[0];
  assert.equal(fed.bank, 'Fed'); assert.equal(fed.actual, '4.25%'); assert.equal(fed.consensus, '4.25%');
  assert.equal(fed.markets.length, 1); assert.ok(Math.abs(fed.markets[0].x - 0.431 / 0.128) < 1e-9);
  assert.equal(fed.lean, LEANS.USD);
});

test('every lean cites an Evidence Book entry with the verdict it claims', () => {
  for (const l of [...Object.values(LEANS), NO_LEAN]) {
    const e = DESK_EVIDENCE.find(x => x.id === l.id);
    assert.ok(e, `${l.id} is in the Evidence Book`); assert.equal(e.verdict, l.verdict, `${l.id} verdict`);
  }
});

test('the rate-row pattern takes the decision, not the statement, minutes or press conference', () => {
  for (const s of ['Federal Funds Rate', 'Official Cash Rate', 'SNB Policy Rate', 'Official Bank Rate', 'Overnight Rate', 'Main Refinancing Rate', 'BOJ Policy Rate']) assert.ok(RATE_ROW.test(s), s);
  for (const s of ['FOMC Statement', 'FOMC Press Conference', 'BOE Monetary Policy Summary', 'MPC Official Bank Rate Votes'.replace('Bank Rate', 'Votes')]) assert.ok(!RATE_ROW.test(s), s);
});

test('the panel draws both kinds, escapes text, and is empty with nothing to show', () => {
  const c = buildDecisionCards({ catalysts, moves, reactions, now: NOW }), h = panelHtml(c, NOW);
  assert.match(h, /data-surface="panel\.cal\.decisions"/); assert.match(h, /SNB/); assert.match(h, /decided/); assert.match(h, /TESTED LEAN/); assert.match(h, /±0\.89%/);
  assert.equal(panelHtml({ upcoming: [], decided: [] }, NOW), '');
  const nx = nextDecisions([{ kind: 'decision', ccy: 'USD', ms: NOW + 30 * 864e5 }, { kind: 'decision', ccy: 'JPY', ms: NOW + 20 * 864e5 }, { kind: 'decision', ccy: 'JPY', ms: NOW + 60 * 864e5 }, { kind: 'release', ccy: 'GBP', ms: NOW + 864e5 }], NOW);
  assert.deepEqual(nx.map(n => n.bank), ['BoJ', 'Fed']); assert.match(panelHtml({ upcoming: [], decided: [] }, NOW, { next: nx }), /No central-bank decision in the next 10 days; next: BoJ/);
  assert.match(panelHtml(null, NOW, { failed: true }), /could not be read/);
  const x = panelHtml({ upcoming: [{ ...c.upcoming[0], bank: '<b>x</b>' }], decided: [] }, NOW); assert.ok(!x.includes('<b>x</b>'));
});
{ const { bankPriced } = await import('./decisionCardView.js'), n = { ccy: 'GBP', ms: Date.parse('2027-02-04T12:00:00Z') };
  const A = (await import('node:assert/strict')).default; A.match(bankPriced({ data: { banks: { GBP: { meetings: [{ date: '2027-02-04', stepBp: 13.5, cumBp: 13.5 }] } } } }, n), /54% of a 25bp hike/); A.equal(bankPriced(null, n), null); }
