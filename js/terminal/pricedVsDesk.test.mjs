// js/terminal/pricedVsDeskCore.js + pricedVsDeskView.js: "What's priced vs what the desk thinks" (Currencies tab, /api/priced-vs-desk).
// The pricing is cbPricingCore's on its own fixture (tests/fixtures/cb_pricing/2026-11-29_inputs.json); the desk runs are the production runs of 2026-11-27 and
// 2026-11-20, trimmed (tests/fixtures/priced_vs_desk/2026-11-29_runs.json).   node --test js/terminal/pricedVsDesk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPricing, stripFromExpectations, datesOf } from './cbPricingCore.js';
import { buildPricedVsDesk, deskCbViews, deskBias, gapText, weekOf, sentences, lineText, ALIASES, CCYS } from './pricedVsDeskCore.js';
import { panelHtml, ccyLineHtml } from './pricedVsDeskView.js';
import { FOMC_MEETINGS } from '../fomcCalendar.js';
import { ECB_MEETINGS } from '../ecbCalendar.js';
import { BOE_MEETINGS } from '../boeCalendar.js';
import { BOJ_MEETINGS } from '../bojCalendar.js';
import { SNB_MEETINGS } from '../snbCalendar.js';
import { BOC_MEETINGS } from '../bocCalendar.js';
import { RBA_MEETINGS } from '../rbaCalendar.js';
import { RBNZ_MEETINGS } from '../rbnzCalendar.js';
import { MEETINGS as STRIP_CAL } from '../cbMeetingPath.js';

const rd = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const CB = rd('../../tests/fixtures/cb_pricing/2026-11-29_inputs.json'), RUNS = rd('../../tests/fixtures/priced_vs_desk/2026-11-29_runs.json');
const NOW = Date.parse(CB.capturedAt);
const CALS = {
  USD: datesOf(FOMC_MEETINGS), EUR: datesOf([...ECB_MEETINGS, ...STRIP_CAL.EUR.dates]), GBP: datesOf(BOE_MEETINGS), JPY: datesOf([...BOJ_MEETINGS, ...STRIP_CAL.JPY.dates]),
  CHF: datesOf(SNB_MEETINGS), CAD: datesOf(BOC_MEETINGS), AUD: datesOf(RBA_MEETINGS), NZD: datesOf(RBNZ_MEETINGS),
};
const PRICING = buildPricing({ futures: stripFromExpectations(CB.cbx), boe: CB.boe, policy: CB.policy, calendars: CALS, now: NOW });
const B = buildPricedVsDesk({ pricing: PRICING, run: RUNS.run, prev: RUNS.prev, now: NOW });
const row = c => B.rows.find(r => r.ccy === c);
const allRunText = JSON.stringify(RUNS.run);

test('eight rows in G10 order, the desk read is the Head\'s book bias (single voice with callOfRecord / D.ccy)', () => {
  assert.equal(B.ok, true);
  assert.deepEqual(B.rows.map(r => r.ccy), CCYS);
  for (const r of B.rows) assert.equal(r.desk.bias, RUNS.run.head.book.currencies[r.ccy].bias, r.ccy);
  assert.equal(B.deskDate, '2026-11-27'); assert.equal(B.prevDate, '2026-11-20');
});

test('NZD has no pricing and says so in plain words; every priced bank carries a 12-month figure from cb-pricing', () => {
  const n = row('NZD');
  assert.equal(n.market.status, 'none');
  assert.match(n.gap.text, /^no market pricing for the RBNZ \(no rate futures or OIS feed held\); the desk is NZD −1 \(bearish\)/);
  assert.equal(n.gap.kind, 'no-pricing');
  for (const c of ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD']) {
    const b = PRICING.banks.find(x => x.ccy === c), r = row(c);
    assert.equal(r.market.status, 'priced', c);
    assert.equal(r.market.m12.bp, b.m12.bp, `${c} 12m is cb-pricing's own number`);
  }
});

test('the gap sentence follows the template from the two signs', () => {
  for (const r of B.rows.filter(x => x.market.status === 'priced')) {
    const bp = r.market.m12.bp, b = r.desk.bias;
    if (Math.abs(bp) < 10) { assert.equal(r.gap.kind, 'little', r.ccy); continue; }
    const way = bp > 0 ? 'hikes' : 'cuts';
    assert.ok(r.gap.text.startsWith(`market prices ${bp > 0 ? '+' : '−'}${Math.abs(Math.round(bp))}bp of ${r.bank} ${way} over 12m; the desk is ${r.ccy} `), r.gap.text);
    const kind = b === 0 ? 'flat' : Math.sign(b) === Math.sign(bp) ? 'with' : 'against';
    assert.equal(r.gap.kind, kind, r.ccy);
    if (kind === 'against') assert.match(r.gap.text, new RegExp(`the desk leans against the ${way} being delivered or sees them priced`));
  }
  // the owner's example, word for word
  const g = gapText({ ccy: 'GBP', bank: 'BoE', market: { status: 'priced', m12: { bp: 64 } }, desk: { bias: -1 }, views: [] });
  assert.equal(g.text, 'market prices +64bp of BoE hikes over 12m; the desk is GBP −1 (bearish): the desk leans against the hikes being delivered or sees them priced; no stated desk view on the BoE path');
  assert.equal(gapText({ ccy: 'CHF', bank: 'SNB', market: { status: 'priced', m12: { bp: -40 } }, desk: { bias: 1 }, views: [{}] }).text,
    'market prices −40bp of SNB cuts over 12m; the desk is CHF +1 (bullish): the desk leans against the cuts being delivered or sees them priced');
  assert.equal(gapText({ ccy: 'AUD', bank: 'RBA', market: { status: 'priced', m12: { bp: -47 } }, desk: { bias: -1 }, views: [{}] }).kind, 'with');
  assert.match(gapText({ ccy: 'CAD', bank: 'BoC', market: { status: 'priced', m12: { bp: 30 } }, desk: { bias: 0 }, views: [{}] }).text, /takes no side on the currency with the hikes priced$/);
  assert.match(gapText({ ccy: 'EUR', bank: 'ECB', market: { status: 'priced', m12: { bp: 4 } }, desk: { bias: -1 }, views: [] }).text, /^market prices little either way for the ECB \(\+4bp over 12m\).*does not come from a priced move in the ECB path; no stated desk view on the ECB path$/);
  assert.match(gapText({ ccy: 'EUR', bank: 'ECB', market: { status: 'priced', m12: { bp: 50 } }, desk: null, views: [] }).text, /the desk has no bias on EUR/);
});

test('a stated central-bank view is a QUOTE from the run with its source, never inferred; none -> "no stated desk view on the <bank> path"', () => {
  for (const r of B.rows) {
    for (const v of r.views) {
      assert.ok(allRunText.includes(JSON.stringify(v.text).slice(1, -1)), `${r.ccy} quote is in the run, whole: ${v.text}`);
      assert.ok(ALIASES[r.ccy].test(v.text), `${r.ccy} quote names the bank`);
      assert.match(v.source, /^(rates_cb analyst|Currency Manager's ruling|Head's book)/);
      assert.ok(!('read' in v), 'no hawkish / dovish label is put on a quote');
    }
    if (!r.views.length) assert.ok(r.gap.text.endsWith(`no stated desk view on the ${r.bank} path`), r.ccy);
  }
  // the BoE hike point from rates_cb is found and quoted with its evidence
  assert.ok(row('GBP').views.some(v => /BoE hiked to 4\.00%/.test(v.text) && /^rates_cb analyst, point \d+ \(evidence: boe\/latest/.test(v.source)));
  // the run says nothing about the BoJ's path (only "what would flip it", which is conditional and is not quoted)
  assert.equal(row('JPY').views.length, 0);
  assert.ok(!B.rows.some(r => r.views.some(v => /would flip it/.test(v.text))));
  // "fed-path" the feed name is not the Fed
  assert.ok(!ALIASES.USD.test('fed-path (as of 2026-11-24)'));
  assert.deepEqual(deskCbViews(null, 'USD'), []);
});

test('sentences: decimals and percentages do not split a sentence', () => {
  assert.deepEqual(sentences('BoE hiked to 4.00% on an 8-1 vote. The path is capped.'), ['BoE hiked to 4.00% on an 8-1 vote.', 'The path is capped.']);
});

test('the week: the pricing change beside whether the bias moved, a repricing the desk has not moved on is flagged', () => {
  const m = { m12: { bp: 50, w1Bp: -20 } };
  assert.equal(weekOf(m, { bias: -1 }, { bias: -1 }, { prevDate: '2026-11-20' }).flag, 'unmoved');
  assert.equal(weekOf(m, { bias: -1 }, { bias: -1 }, { prevDate: '2026-11-20' }).text, 'pricing −20bp in a week (12m); desk bias unchanged at −1 since 20 Nov');
  assert.equal(weekOf(m, { bias: -1 }, { bias: 0 }).flag, 'moved');
  assert.equal(weekOf({ m12: { bp: 50, w1Bp: 4 } }, { bias: -1 }, { bias: -1 }).flag, null);
  assert.match(weekOf(m, { bias: -1 }, null).text, /no desk run a week back held$/);
  assert.match(weekOf({ m12: { bp: 50 } }, { bias: 1 }, { bias: 1 }).text, /^no week-old pricing held/);
  // on the fixture: the bias of 2026-11-20 against 2026-11-27 (GBP 0 -> -1, AUD -1 both days)
  assert.equal(row('GBP').week.deskWas, 0); assert.equal(row('GBP').week.deskMoved, true);
  assert.equal(row('AUD').week.deskMoved, false);
});

test('relative to the Fed, and the one-line card version', () => {
  const usd = row('USD').market.m12.bp;
  assert.equal(row('USD').relUsdBp, null);
  assert.equal(row('GBP').relUsdBp, Math.round((row('GBP').market.m12.bp - usd) * 10) / 10);
  assert.equal(row('NZD').relUsdBp, null);
  assert.equal(lineText({ ccy: 'GBP', bank: 'BoE', market: { status: 'priced', m12: { bp: 64 } }, desk: { bias: -1 }, week: { pricingW1Bp: 12, flag: 'unmoved' } }), 'BoE +64bp/12m · desk −1 (leans against) · 1w +12bp, desk unmoved');
  assert.equal(lineText({ ccy: 'NZD', bank: 'RBNZ', market: { status: 'none' }, desk: { bias: -1 }, week: {} }), 'RBNZ: no pricing · desk −1');
});

test('no desk run: the market column still draws, the desk says no bias; no pricing payload: the run still draws', () => {
  const a = buildPricedVsDesk({ pricing: PRICING, run: null, now: NOW });
  assert.equal(a.ok, true); assert.equal(a.rows[0].desk, null); assert.match(a.rows[0].gap.text, /the desk has no bias on USD/);
  const b = buildPricedVsDesk({ pricing: null, run: RUNS.run, now: NOW });
  assert.equal(b.ok, true); assert.ok(b.rows.every(r => r.gap.kind === 'no-pricing'));
  assert.equal(deskBias({ head: { book: { currencies: {} } }, debate: { currency: { view: { currencies: { EUR: { bias: 1, why: 'x' } } } } } }, 'EUR').source, "Currency Manager's ruling (the book has no bias)");
});

test('the view: a compact panel and one line per card, nothing without a payload', () => {
  const h = panelHtml(B, { flag: {} });
  assert.match(h, /data-surface="panel\.ccy\.pricedvsdesk"/);
  assert.equal((h.match(/class="pvd-r"/g) ?? []).length, 8);
  assert.match(h, /What's priced vs what the desk thinks/);
  assert.ok(h.includes('no stated desk view on the BoJ path') || h.includes('No stated desk view on the BoJ path'));
  assert.ok(!/<script/i.test(h));
  assert.equal(panelHtml(null), ''); assert.equal(panelHtml({ ok: false }), '');
  assert.match(ccyLineHtml(B, 'GBP'), /^<div class="muted pvd-l"[^>]*>Priced vs desk: BoE /);
  assert.equal(ccyLineHtml(B, 'XXX'), '');
  const flagged = { ...B, rows: B.rows.map(r => (r.ccy === 'AUD' ? { ...r, week: { ...r.week, flag: 'unmoved' } } : r)) };
  assert.match(ccyLineHtml(flagged, 'AUD'), /repriced, desk unmoved/);
  assert.match(panelHtml(flagged), /1 repriced, desk unmoved/);
});
