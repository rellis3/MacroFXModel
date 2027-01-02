import test from 'node:test'; import assert from 'node:assert/strict';
import { kindOf, releaseSay, sayOnce, nextSay } from './releasePlain.js';
const r = (country, event, o = {}) => ({ country, event, key: country + event, ms: 1000, impact: 'high', ...o });
test('each kind of release says which way it usually pushes its own currency, and the ones that work in reverse say so', () => {
  assert.match(releaseSay(r('US', 'CPI y/y')), /^Higher than expected usually helps the dollar: it pushes the Fed towards higher rates/); assert.match(releaseSay(r('DE', 'HICP m/m')), /the euro: it pushes the ECB/);
  assert.match(releaseSay(r('GB', 'Unemployment Rate')), /in reverse.*hurts the pound/); assert.match(releaseSay(r('US', 'Unemployment Claims')), /more claims/); assert.equal(kindOf(r('US', 'Average Hourly Earnings m/m')), 'wages');
  assert.equal(kindOf(r('AU', 'RBA Meeting Minutes')), 'minutes'); assert.equal(kindOf(r('CA', 'BoC Interest Rate Decision')), 'decision'); assert.match(releaseSay(r('CN', 'Manufacturing PMI')), /Australian dollar/);
});
test('no rule means no line, and the same reason is said once a day', () => {
  assert.equal(releaseSay(r('US', 'Something New')), ''); assert.equal(releaseSay(r('US', '10-Year Note Auction', { kind: 'auction' })), ''); assert.equal(releaseSay(r('SE', 'CPI y/y')), '');
  const m = sayOnce([r('US', 'CPI y/y'), r('US', 'Core CPI m/m'), r('US', 'CPI m/m', { ms: 9e8 })], ms => Math.floor(ms / 864e5)); assert.deepEqual([...m.keys()], ['USCPI y/y', 'USCPI m/m']);
});
test('the lead names the next high-impact release and no other', () => {
  const s = nextSay([r('US', 'CPI y/y', { ms: 500 }), r('GB', 'GDP m/m', { ms: 3000, impact: 'medium' }), r('US', 'Non-Farm Payrolls', { ms: 4000 }), r('US', 'Average Hourly Earnings m/m', { ms: 4000 })], 1000, () => 'Fri 13:30');
  assert.equal(s.head, 'Next to matter: US Non-Farm Payrolls, Fri 13:30, with 1 more at the same time.'); assert.match(s.why, /More jobs/); assert.equal(nextSay([], 1, String), null);
});
import { riverPlain, bookPlain } from './riverDraw.js';
test('the River says how much day is left and where days like this finished; the open trades say why they can differ from today\u2019s call', () => {
  const d = { ok: true, inst: 'EURUSD', date: '2026-12-30', k: 36, price: 1.05, close: [1.045, 1.048, 1.05, 1.052, 1.055] }, t = Date.parse('2026-12-30T09:00:00Z');
  assert.match(riverPlain(d, t), /^About 13 hours of the day left\. Days like this one usually finish within about 0\.19% of here: half of them between 1\.0480\d? and 1\.0520\d?/); assert.equal(riverPlain({ ok: true, close: [1] }), null);
  assert.match(bookPlain({ ok: true, total: 9, q: [-1, -0.5, 0, 0.5, 1] }), /^9 trades opened on earlier days are still held.*other way to today's call/); assert.doesNotMatch(riverPlain(d, t), /\b(buy|sell|target)\b/i);
});
test('releases out at one minute are one event, named after the US figure markets watch most', () => {
  const now = 0, D = 864e5, home = (pair, m, o) => ({ pair, ord30: o, all: { n: 40, m30: [m, m, m] } }), R = (country, event, ms, h) => ({ country, event, key: country + event, ms, impact: 'high', status: 'upcoming', ...(h ? { home: h } : {}) });
  const s = nextSay([R('CH', 'CPI m/m', D, home('USDCHF', 7, 4)), R('US', 'Unemployment Rate', 6 * D, home('EURUSD', 18, 5)), R('US', 'Nonfarm Payrolls', 6 * D), R('CA', 'Employment Change', 6 * D, home('USDCAD', 20, 5))], now, () => 'Friday');
  assert.match(s.big, /^The big one: the US jobs report, Friday\. It usually moves EUR\/USD about 0\.18%/); assert.match(s.big, /Canadian jobs figures come out at the same minute, so USD\/CAD gets both\./); assert.match(s.head, /^Next to matter: Swiss/); assert.ok(s.days === 1);
});
test('the River on a finished day opens with where the day ended, and measures from the 07:00 price by name (2 Jan 2027)', () => {
  const d = { ok: true, inst: 'EURUSD', date: '2026-12-31', lastSession: true, k: 28, done: 88, price: 1.05875, close: [1.05344, 1.05662, 1.05875, 1.06088, 1.06409], past: { C: [1.059, 1.05412] } };
  assert.match(riverPlain(d), /^Thursday finished at 1\.05412?, inside the nine-in-ten band, near its bottom: a fairly big day\. At the 07:00 price of 1\.05875/); assert.match(riverPlain({ ...d, past: { C: [1.05] } }), /below the nine-in-ten band/);
});
