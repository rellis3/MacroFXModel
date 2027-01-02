// node js/terminal/driversPicture.test.mjs
import assert from 'node:assert/strict';
import { driversHtml, yieldsLine, copperLine, CSS } from './driversPicture.js';
import { dayWords } from './shutDay.js';
const r = (id, z, o = {}) => ({ id, name: id, low: id, why: 'x usually y.', move: z, unit: 'pct', text: '+1.0%', level: null, z, date: '2026-12-31', old: false, est: false, dir: Math.sign(z), fits: [], cause: null, shock: false, month: null, note: null, ...o });
const env = { ok: true, data: { day: '2026-12-31', lead: 'Most unusual today against the past year: copper, 5.4 times its usual day.', shocks: { COPPER: [{ market: 'COPPER', date: '2026-12-31', move: 9.47, z: 5.4, unit: 'pct', cause: { title: 'x', short: 'a US import tax on copper' } }] }, moves: { COPPER: { unit: 'pct', d20: { all: 7.1, without: -2.2, n: 20, hit: ['2026-12-31'], rests: true } } },
  rows: [r('copper', 5.4, { shock: true, month: { all: 7.1, without: -2.2, n: 20, hit: ['2026-12-31'], rests: true }, cause: { title: 'Tariff <b>on</b> copper', src: 'FXStreet', ms: Date.parse('2026-12-31T05:07:00Z') }, fits: [{ k: 'AUD', name: 'the Aussie', says: 'strong', st: 'yes' }, { k: 'SPX500', name: 'US shares', says: '−1.1%', st: 'no' }] }),
    r('yields', 3.2, { move: 15, unit: 'bp', text: '+0.15 points', level: '2-year 4.98%, 10-year 5.21%', fits: [{ k: 'USD', name: 'the dollar', says: 'strong', st: 'yes', loose: true }, { k: 'JPY', name: 'the yen', says: 'flat', st: 'flat' }] }), r('oil', 1.6), r('dollar', 1.4), r('gold', 1), r('fear', 0.3, { old: true, date: '2026-12-30' })] } };
const t = driversHtml(env), [open, folded] = t.split('data-keep="drivers"');
assert.equal((open.match(/class="ddv-r/g) ?? []).length, 4, 'four rows open'); assert.equal((folded.match(/class="ddv-r/g) ?? []).length, 2); assert.match(open, /5\.4× a usual day/); assert.match(t, /&lt;b&gt;on/); assert.match(t, /FXStreet, 05:07/);
assert.match(open, /✓<\/i>.*?Aussie/); assert.match(open, /✕<\/i>.*?US shares/); assert.match(open, /○<\/i>.*?Yen/); assert.match(open, /strong, loosely/); assert.match(open, /Its month: \+7\.1% over 20 sessions, but −2\.2% without 31 Dec\./); assert.match(folded, /last figure, 30 Dec/); assert.match(folded, /not ranked/);
assert.match(dayWords(t, { open: false, date: '2026-12-31' }, Date.parse('2027-01-01T20:00:00Z')), /Most unusual on Thursday against the past year: copper/); assert.equal(driversHtml(null), ''); assert.equal(driversHtml({ ok: false }), '');
assert.equal(yieldsLine(env), 'US yields rose 0.15 points today: the 2-year to 4.98%, the 10-year to 5.21%. That is 3.2 times a usual day of the past year. Higher yields usually lift the dollar and weigh on gold and shares.');
assert.match(copperLine(env), /^Copper \+9\.5% on 31 Dec was a US import tax on copper\. Without that day its month is −2\.2%, not \+7\.1%\.$/); assert.equal(copperLine({ ok: true, data: { shocks: {} } }), '');
assert.doesNotMatch(CSS, /#[0-9a-f]{3,6}\b/i, 'theme tokens only'); assert.doesNotMatch(t, /\b(will|signals?|buy|sell)\b/);
console.log('driversPicture: ok');
