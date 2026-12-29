// Credit & liquidity board: the shaping (creditLiquidityCore.js) and the HTML (terminal/creditLiquidityView.js).
//   node js/creditLiquidityCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCreditLiquidity, describe, csiWord, csiTone, creditQualityRecord, creditQualityFreshness } from './creditLiquidityCore.js';
import { latestObservationDate } from './releasePoller.js';
import { boardHtml } from './terminal/creditLiquidityView.js';
import { moreFixtures } from './terminal/moreBoards.fixtures.mjs';

const NOW = Date.parse('2026-11-13T12:00:00Z');
const F = () => moreFixtures.creditLiquidity(NOW);

test('the CSI is described on its own scale, and the tone follows the frozen 1 and 2 marks', () => {
  assert.equal(csiWord(-1.4), 'much easier than the past year');
  assert.equal(csiWord(0), 'about normal for the past year');
  assert.equal(csiWord(2.3), 'sharply stressed against the past year');
  assert.deepEqual([-1.2, 0, 1.4, 2.5].map(csiTone), ['up', 'flat', 'gold', 'dn']);
});

test('the payload carries the CSI, the Baa spread with its two percentiles, global liquidity and the gate z-scores, and no gate verdict', () => {
  const cl = buildCreditLiquidity({ ...F(), now: NOW });
  assert.equal(cl.ok, true);
  assert.equal(cl.csi.value, -0.89);
  assert.ok(cl.csi.series.length > 20 && cl.csi.series.length < 400, 'about weekly over three years');
  assert.ok(cl.spread.bp > 0 && cl.spread.pct5y >= 0 && cl.spread.pct20y >= 0);
  assert.equal(cl.spread.asOf, '2026-11-12', 'the Moody\'s 2-day point-in-time lag is undone for the label');
  assert.equal(cl.gateZ.curve, -1.69);
  const text = JSON.stringify(cl);
  assert.doesNotMatch(text, /BLOCKED|"gate1"|composite|exposure/, 'the gate\'s trade verdicts are not carried');
  assert.ok(cl.g4.asOf <= '2026-11-13', 'a future-stamped week end is capped at today');
});

test('the sentence is rule-built, names what it measured and never says forecast', () => {
  const s = describe(buildCreditLiquidity({ ...F(), now: NOW }));
  assert.match(s, /Credit Stress Index \(credit spreads plus the VIX\) is −0\.89: credit conditions are easier than the past year/);
  assert.match(s, /Baa over the 10-year Treasury is \d+bp/);
  assert.match(s, /global central-bank liquidity is falling/);
  assert.doesNotMatch(s, /forecast|will|signal|buy|sell|long|short/i);
});

test('when the ICE spreads are wide and the Moody\'s legs are easy, the disagreement comes first', () => {
  const cl = buildCreditLiquidity({ ...F(), now: NOW }), ice = p => ({ ok: true, rows: p.map((v, i) => ({ label: `r${i}`, pctile1y: v })) });
  const s = describe(cl, ice([96, 97, 93, 90, 91, 95]));
  assert.match(s, /^The credit measures disagree: 6 of 6 ICE spreads are in the widest quarter of their past year \(90 to 97 on a 0 to 100 scale\)/);
  assert.doesNotMatch(s, /credit conditions are easier/);
  assert.equal(describe(cl, ice([20, 30, 96, 40, 50, 10])), describe(cl), 'one wide spread is not a disagreement');
});

test('a reading carried by the VIX leg says so, with the credit-only part; the gate credit z is the HY spread, shown stress-positive', () => {
  const cl = buildCreditLiquidity({ ...F(), now: NOW });
  cl.csi = { ...cl.csi, value: 0.61, word: csiWord(0.61), components: { quality: -0.68, credit: -0.31, vix: 2.83 } };
  assert.match(describe(cl), /driven by the VIX leg; the credit legs alone are −0\.49/);
  cl.gateZ = { asOf: '2026-11-27', netliq: -0.03, curve: -1.68, credit: -3.4 };
  const html = boardHtml(cl, { E: { 'credit-board': { ok: true, rows: [{ label: 'US high yield', pctile1y: 100 }] } } });
  assert.match(html, /The VIX leg drives this reading/);
  assert.match(html, /Credit legs only/);
  assert.match(html, /US high yield\); the Moody's Baa measures here are not/);
  assert.match(html, /US high-yield spread \(ICE\)/); assert.match(html, /\+3\.40/);
  assert.doesNotMatch(html, /Credit \(Baa − Aaa\)|globalLiquidityEngine\.js|card above|board above/);
});

test('global liquidity: beta-implied currencies are labelled illustrative, apart from the measured blocks', () => {
  const html = boardHtml(buildCreditLiquidity({ ...F(), now: NOW }));
  assert.match(html, /Not data for these currencies: the global number × an assumed beta, untested, drawn grey/);
  assert.match(html, /CHF: illustrative, global impulse × an assumed beta/);
  assert.match(html, /USD(&#39;|')s central-bank liquidity impulse/);
  assert.doesNotMatch(html, /CHF(&#39;|')s central-bank liquidity/);
});

test('with no CSI it says so instead of drawing', () => {
  assert.equal(buildCreditLiquidity({ csi: { series: [] } }).ok, false);
  assert.match(boardHtml({ ok: false, error: 'the Credit Stress Index has no data yet' }), /no data yet.*stand on their own/);
});

test('the board: own surface, evidence chips, the gate verdict absent, owner links owner-only, no hard-coded colour', () => {
  const html = boardHtml(buildCreditLiquidity({ ...F(), now: NOW }));
  assert.match(html, /data-surface="panel\.macro\.creditliq"/);
  assert.match(html, /Credit Stress Index/);
  assert.match(html, /macro-confluence-baa-credit/);
  assert.doesNotMatch(html, /BLOCKED|go long|go short/);
  assert.doesNotMatch(html, /#[0-9a-f]{3,6}\b|rgb\(/i, 'tokens only');
  assert.match(html, /next-day corr/i);
  assert.match(html, /<svg/);
});

test('credit-quality record: latestDate is the Moody\'s observation date (the CSI row is stamped +2 days), and staleness is flagged at read time', () => {
  const now = Date.parse('2026-12-11T22:05:00Z');
  const rec = creditQualityRecord(0.42, '2026-12-10', now);
  assert.equal(rec.latestDate, '2026-12-08'); assert.equal(rec.pitStamp, '2026-12-10'); assert.equal(rec.quality, 0.42);
  assert.deepEqual(creditQualityFreshness(rec, now), { ageDays: 3, stale: false });
  const old = creditQualityFreshness(rec, Date.parse('2026-12-14T09:00:00Z'));
  assert.equal(old.stale, true); assert.match(old.staleWhy, /6 days old/);
  assert.equal(creditQualityFreshness(null, now).stale, true);
  // what the release poller reads must be the observation date only (the stamp would make a 3-day-old print look 1 day old)
  assert.equal(latestObservationDate({ latestDate: rec.latestDate }), '2026-12-08');
});
