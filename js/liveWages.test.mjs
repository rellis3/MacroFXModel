// Whole-economy wages from the calendar's prints (js/laborMarketEngine.js LIVE_WAGES, 2026-12-28). node --test js/liveWages.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_WAGES, liveWages, laborMarketScore } from './laborMarketEngine.js';
import { liveCpiSeries } from './cpiEngine.js';

const now = Date.UTC(2026, 11, 28), ms = (y, m, d) => Date.UTC(y, m - 1, d);
const gb = [5.3, 5.0, 4.6, 4.1, 3.9, 3.7, 3.6, 3.3].map((v, i) => ({ country: 'GB', event: i < 4 ? 'Average Earnings Index 3m/y' : 'Average Earnings Index +Bonus', ms: ms(2026, 5 + i, 15), actual: `${v}%` }));

test('the UK print under either of its calendar names is one whole-economy series, newest last, and is reported beside the score, not in it', () => {
  const s = liveCpiSeries([...gb, { country: 'GB', event: 'Average Earnings ex Bonus', ms: ms(2026, 12, 15), actual: '3.4%' }, { country: 'US', event: 'Average Earnings Index +Bonus', ms: ms(2026, 12, 15), actual: '9%' }], 'GBP', LIVE_WAGES.GBP);
  assert.deepEqual([...s].at(-1), ['2026-12-15', 3.3]); assert.equal(s.size, 8);
  const lw = liveWages(s, 'GBP', now);
  assert.match(lw.meta.source, /whole economy, total pay/); assert.equal(lw.meta.isIndex, false);
  const r = laborMarketScore({ wages: lw.obs }, { wages: lw.meta });
  assert.equal(r.dims.wageGrowth.latestYoyPct, 3.3); assert.equal(r.strength, null, 'wages alone give no labour strength');
});

test('too few prints, an old newest print, or a currency with no such release: the series it would replace stands', () => {
  assert.equal(liveCpiSeries(gb.slice(0, 5), 'GBP', LIVE_WAGES.GBP), null);
  const s = liveCpiSeries(gb, 'GBP', LIVE_WAGES.GBP);
  assert.equal(liveWages(s, 'GBP', Date.UTC(2027, 5, 1)), null, 'the newest print is over 100 days old');
  assert.equal(liveWages(s, 'NZD', now), null); assert.equal(liveWages(null, 'GBP', now), null);
  assert.equal(LIVE_WAGES.AUD.quarterly, true); assert.deepEqual(Object.keys(LIVE_WAGES), ['GBP', 'JPY', 'CAD', 'AUD']);
});
