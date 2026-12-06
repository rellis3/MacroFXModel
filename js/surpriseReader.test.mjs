// Tests for js/surpriseReader.js.   node js/surpriseReader.test.mjs
import assert from 'node:assert/strict';
import { parseValue, releaseKey, dueReleases, nameSimilarity, matchActual, historyFor, surprise, playbookRead, readRelease, surpriseMessage, addToLog, pruneSent, plausibleActual, recheckLog } from './surpriseReader.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const T0 = Date.parse('2026-11-06T13:30:00Z');
const nfp = { country: 'US', event: 'Non-Farm Employment Change', impact: 'high', ms: T0, estimate: '110K', prev: '85K', actual: null };

t('values: percent, K/M suffixes, nbsp and junk', () => {
  assert.deepEqual(parseValue('0.3%'), { v: 0.3, unit: '%' });
  assert.deepEqual(parseValue('-12.5K'), { v: -12500, unit: 'K' });
  assert.equal(parseValue('1.2M').v, 1.2e6);
  assert.equal(parseValue('&nbsp;'), null); assert.equal(parseValue('0-2-7'), null); assert.equal(parseValue(null), null);
  assert.equal(parseValue('1,234.5').v, 1234.5); assert.equal(parseValue(3.75).v, 3.75);
});
t('due: high impact, numeric, inside the window, not yet sent', () => {
  const evs = [nfp, { ...nfp, event: 'FOMC Member Waller Speaks' }, { ...nfp, impact: 'medium', event: 'X' }, { ...nfp, event: 'CPI m/m', ms: T0 + 3600e3 }];
  assert.deepEqual(dueReleases(evs, T0 + 60e3).map(e => e.event), ['Non-Farm Employment Change']);
  assert.equal(dueReleases(evs, T0 - 60e3).length, 1, 'two minutes before counts');
  assert.equal(dueReleases(evs, T0 + 31 * 60e3).length, 1, 'still watched after 30 minutes: the free feed posts actuals 25-30 minutes late');
  assert.equal(dueReleases(evs, T0 + 241 * 60e3).length, 0, 'gone three hours after the last of them');
  assert.equal(dueReleases(evs, T0 + 60e3, { [releaseKey(nfp)]: 1 }).length, 0, 'sent once only');
});
t('the Nasdaq row is matched by country, time and name', () => {
  const rows = [{ ms: T0, country: 'United States', event: 'Nonfarm Payrolls', released: true, raw: { actual: '172K' } },
    { ms: T0, country: 'United States', event: 'Non-Farm Employment Change', released: true, raw: { actual: '57K', consensus: '110K' } },
    { ms: T0, country: 'Canada', event: 'Employment Change', released: true, raw: { actual: '20K' } },
    { ms: T0, country: 'United States', event: 'Unemployment Rate', released: false, raw: { actual: '' } }];
  assert.equal(matchActual(nfp, rows).raw.actual, '57K');
  assert.equal(matchActual({ ...nfp, event: 'Unemployment Rate' }, rows), null, 'not printed yet');
  assert.equal(matchActual({ ...nfp, ms: T0 + 3600e3 }, rows), null, 'a different time');
  assert.ok(nameSimilarity('CPI m/m', 'CPI (MoM)') >= 0.5);
});
t('history: same release, before this print, as surprises', () => {
  const store = [{ country: 'US', event: 'Non-Farm Employment Change', ms: 1, estimate: '100K', actual: '150K' }, { country: 'US', event: 'Non-Farm Employment Change', ms: 2, estimate: '100K', actual: '90K' },
    { country: 'US', event: 'Non-Farm Employment Change', ms: T0, estimate: '1', actual: '2' }, { country: 'CA', event: 'Non-Farm Employment Change', ms: 3, estimate: '1', actual: '2' }];
  assert.deepEqual(historyFor(store, nfp, { before: T0 }), [50000, -10000]);
});
t('the surprise in its own units and as a z against its own history', () => {
  const s = surprise({ actual: '57K', estimate: '110K', history: [40e3, -30e3, 60e3, -50e3, 20e3, -40e3, 10e3] });
  assert.equal(s.ok, true); assert.equal(s.diff, -53000); assert.equal(s.diffText, '-53K'); assert.equal(s.direction, 'below');
  assert.ok(s.z < -1 && s.z > -2, `z ${s.z}`); assert.equal(s.size, 'clear'); assert.equal(s.n, 7);
  const few = surprise({ actual: '0.4%', estimate: '0.3%', history: [0.1] });
  assert.equal(few.z, null); assert.equal(few.diffText, '+0.1pp'); assert.equal(few.direction, 'above');
  assert.equal(surprise({ actual: null, estimate: '1' }).ok, false);
  assert.equal(surprise({ actual: '3.75%', estimate: '3.75%' }).direction, 'in line');
});
const studyRows = Array.from({ length: 8 }, (_, i) => ({ family: 'NFP', t: `2025-0${i + 1}-05T12:30:00Z`, surprise: i % 2 ? -50 : 50,
  M: { eurusd: { m30: i % 2 ? 0.3 : -0.3, m240: i % 2 ? 0.2 : -0.25, t_peak: 20, retain: 0.6 }, zt: { m30: i % 2 ? 0.1 : -0.1, m240: 0.05, t_peak: 30, retain: 0.8 } } }));
t('the playbook read picks this side of the surprise', () => {
  const r = readRelease({ ...nfp }, { raw: { actual: '57K', consensus: '110K' } }, { studyRows, now: T0 + 40e3 });
  assert.equal(r.family, 'NFP'); assert.equal(r.source, 'nasdaq'); assert.equal(r.lagSec, 40);
  assert.equal(r.playbook.side, 'cold'); assert.equal(r.playbook.markets[0].id, 'eurusd');
  assert.equal(r.playbook.markets[0].after.m30, 0.3); assert.equal(r.playbook.markets[0].kept, 0.6);
  assert.equal(playbookRead(null, 'above'), null);
  const msg = surpriseMessage(r);
  assert.match(msg, /Non-Farm Employment Change/); assert.match(msg, /-53K/); assert.match(msg, /after cold prints \(n 4\) \+0\.3% at 30 min/); assert.match(msg, /not a forecast/);
  const noPb = surpriseMessage(readRelease({ country: 'AU', event: 'Employment Change', ms: T0, estimate: '20K', actual: '35K' }, null, { now: T0 }));
  assert.match(noPb, /No playbook history/); assert.match(noPb, /<b>\+15K<\/b> above consensus/);
});
t('the log is one row per release, newest first; old sent keys are pruned', () => {
  const a = { key: 'a', ms: 1 }, b = { key: 'b', ms: 2 };
  assert.deepEqual(addToLog(addToLog([], a), b).map(x => x.key), ['b', 'a']);
  assert.equal(addToLog([a, b], { key: 'a', ms: 1, x: 1 }).length, 2);
  assert.deepEqual(Object.keys(pruneSent({ old: 0, fresh: T0 }, T0 + 864e5)), ['fresh']);
});
// Real Nasdaq rows, 6-25 Nov 2026 (the old matcher read U6 unemployment as the headline rate, Common CPI as CPI m/m, core as headline, and
// found no row for payrolls or the BoE decision)
t('matchActual on real same-time rows: headline over core/U6, m/m vs y/y by consensus, vendor names', () => {
  const T = Date.parse('2026-11-06T13:30:00Z'), US = 'United States', CA = 'Canada', GB = 'United Kingdom', AU = 'Australia';
  const row = (country, event, actual, consensus, previous, ms = T) => ({ ms, country, event, released: true, raw: { actual, consensus, previous } });
  const jobs = [row(US, 'Average Hourly Earnings', '0.4%', '0.3%', '0.3%'), row(US, 'Average Hourly Earnings (YoY)', '3.1%', '2.9%', '3.2%'), row(US, 'Nonfarm Payrolls', '165K', '65K', '60K'),
    row(US, 'Private Nonfarm Payrolls', '159K', '64K', '78K'), row(US, 'U6 Unemployment Rate', '7.9%', ' ', '7.6%'), row(US, 'Unemployment Rate', '4.1%', '4.2%', '4.2%')];
  const m = (country, event, estimate, prev, rows, ms = T) => matchActual({ country, event, ms, estimate, prev }, rows)?.raw.actual ?? null;
  assert.equal(m('US', 'Unemployment Rate', '4.2%', '4.2%', jobs), '4.1%');
  assert.equal(m('US', 'Non-Farm Employment Change', '65K', '29K', jobs), '165K');
  assert.equal(m('US', 'Average Hourly Earnings m/m', '0.3%', '0.1%', jobs), '0.4%');
  const cpi = [row(CA, 'Common CPI', '2.5%', '2.5%', '2.4%'), row(CA, 'Core CPI', '0.4%', '0.2%', '0.0%'), row(CA, 'CPI', '3.1%', '3.2%', '3.1%'), row(CA, 'CPI', '0.2%', '0.3%', '0.1%'),
    row(CA, 'Median CPI', '2.0%', '2.0%', '2.0%'), row(CA, 'Trimmed CPI', '1.8%', '1.9%', '1.9%')];
  assert.equal(m('CA', 'CPI m/m', '0.3%', '0.1%', cpi), '0.2%');
  assert.equal(m('CA', 'Trimmed CPI y/y', '1.9%', '1.8%', cpi), '1.8%');
  assert.equal(m('CA', 'Median CPI y/y', '2.0%', '1.9%', cpi), '2.0%');
  const uk = [row(GB, 'Core CPI', '2.8%', '2.8%', '2.8%'), row(GB, 'CPI', '3.6%', '3.6%', '3.5%'), row(GB, 'CPI', '0.5%', '0.5%', '0.4%'), row(GB, 'BoE Interest Rate Decision', '4.00%', '4.00%', '3.75%')];
  assert.equal(m('GB', 'CPI y/y', '3.6%', '3.5%', uk), '3.6%');
  assert.equal(m('GB', 'Official Bank Rate', '4.00%', '3.75%', uk), '4.00%');
  const au = [row(AU, 'Trimmed Mean CPI', '3.8%', '3.6%', '3.6%'), row(AU, 'Monthly CPI Indicator', '4.90%', '4.70%', '4.30%')];
  assert.equal(m('AU', 'CPI y/y', '4.7%', '4.3%', au), '4.90%');
  assert.equal(m('AU', 'CPI m/m', '0.4%', '0.8%', au), null, 'no m/m row on the feed: nothing, not the y/y');
});
t('plausibility and the held-back surprise', () => {
  assert.equal(plausibleActual({ estimate: '0.3%', prev: '0.1%' }, '2.5%'), false);
  assert.equal(plausibleActual({ estimate: '65K', prev: '29K' }, '4.1%'), false, 'units differ');
  assert.equal(plausibleActual({ estimate: '4.2%', prev: '4.2%' }, '4.1%'), true);
  const hist = [0.1, -0.1, 0, 0.1, -0.2, 0.1, 0, -0.1, 0.2, 0, -0.1, 0.1];
  const s = surprise({ actual: '7.9%', estimate: '4.2%', history: hist });
  assert.equal(s.ok, false); assert.equal(s.heldBack, true); assert.match(s.why, /held back/);
  assert.equal(surprise({ actual: '4.5%', estimate: '4.2%', history: hist }).ok, true, 'a big but possible surprise still counts');
  const store = hist.map((x, i) => ({ country: 'US', event: 'Unemployment Rate', ms: i + 1, estimate: '4.0%', actual: `${(4 + x).toFixed(1)}%` }));
  const log = recheckLog([{ country: 'US', event: 'Unemployment Rate', ms: 100, actual: '7.9%', estimate: '4.2%', prev: '4.2%', surprise: { ok: true, diffText: '+3.7pp', z: 4.4 } },
    { country: 'US', event: 'Unemployment Rate', ms: 101, actual: '4.1%', estimate: '4.2%', prev: '4.2%', surprise: { ok: true } }], store);
  assert.equal(log[0].rejected, true); assert.equal(log[0].surprise.ok, false); assert.equal(log[1].rejected, undefined);
});
t('plausibleActual: a level series is held to a quarter of its reference or 1pp (US U6 7.9% vs 4.2% headline)', () => {
  assert.equal(plausibleActual({ estimate: '4.2%', prev: '4.2%' }, '7.9%'), false);
  assert.equal(plausibleActual({ estimate: '4.2%', prev: '4.1%' }, '4.5%'), true);
  assert.equal(plausibleActual({ estimate: '3.0%', prev: '2.9%' }, '3.9%'), true, 'a genuine large y/y CPI miss still passes');
  assert.equal(plausibleActual({ estimate: '0.3%', prev: '0.2%' }, '0.9%'), true, 'm/m keeps the wide band');
});
console.log(`surpriseReader: ${n} tests passed`);

// 2026-12-06: a plausible read that disagrees with the store's settled print is held back (Canada 16 Nov, Trimmed CPI y/y read 3.1%, settled 1.8%)
{
  const { recheckLog, settledActual } = await import('./surpriseReader.js');
  const assert2 = (await import('node:assert/strict')).default;
  const ms = Date.parse('2026-11-16T13:30:00Z');
  const hist = Array.from({ length: 8 }, (_, i) => ({ country: 'CA', event: 'Trimmed CPI y/y', ms: ms - (i + 1) * 30 * 864e5, actual: `${2 + (i % 3) / 10}%`, estimate: '2.0%' }));
  const store = [...hist, { country: 'CA', event: 'Trimmed CPI y/y', ms, actual: '1.8%', estimate: '1.9%' }];
  const row = { country: 'CA', event: 'Trimmed CPI y/y', ms, actual: '3.1%', estimate: '1.9%', prev: '1.8%', surprise: { ok: true, z: 7.13, diffText: '+1.2pp' } };
  const [out] = recheckLog([row], store);
  assert2.equal(out.rejected, true); assert2.match(out.surprise.why, /store has 1\.8% for this release/);
  const good = { ...row, actual: '1.8%' }; assert2.equal(recheckLog([good], store)[0].rejected, undefined);
  assert2.equal(settledActual(store, { ...row, ms: ms + 10 * 60e3 }), null);
  console.log('recheck vs settled print: ok');
}
