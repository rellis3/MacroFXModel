// node js/core/laptopJobs.test.mjs: the laptop job report is judged as the owner needs it (2026-12-12).
import assert from 'node:assert/strict';
import { coreStore, jobQuality, QUALITY, KV_KEY } from './laptopJobs.js';

const now = Date.parse('2026-12-12T13:20:00Z');
const job = (name, o = {}) => ({ name, state: 'Ready', enabled: true, last: '2026-12-12T13:07:00Z', next: '2026-12-12T13:37:00Z', result: 0, gapH: 0.5, verdict: null, ...o });
const rep = (jobs, o = {}) => ({ version: 'laptop-jobs-1', at: '2026-12-12T13:16:21Z', host: 'LAPTOP', ibGateway: { port4002: true, process: true }, jobs, ...o });

// a healthy report passes
let c = coreStore(rep([job('MacroFX CogLegs refresh'), job('Jarvis Broadcast', { last: '2026-12-11T07:00:00Z', gapH: 72 })]), { now });
assert.equal(c.quality.status, 'pass'); assert.equal(c.data.counts.pass, 2); assert.equal(KV_KEY, 'laptop_jobs_v1');

// an IBKR data job that exits 2 fails the dataset and says why; two failing IBKR jobs name the gateway
c = coreStore(rep([job('MacroFX CogLegs refresh', { result: 2 }), job('MacroFX CB expectations 0730', { result: 2, last: '2026-12-11T07:30:00Z', gapH: 24,
  verdict: { ok: false, text: 'basis exit 2, skew exit 2, index chains exit 2' } })]), { now, writeTimes: { cog_legs_live_v1: Date.parse('2026-12-10T00:09:29Z') } });
assert.equal(c.quality.status, 'fail'); assert.match(c.quality.issues[0].why, /exit 2/);
assert.ok(c.quality.issues.some(x => x.key === 'ib-gateway' && /log it in again/.test(x.why)));
assert.ok(c.quality.issues.some(x => x.id === 'verdict' && /index chains exit 2/.test(x.why)));
assert.equal(c.data.jobs.find(j => j.name === 'MacroFX CogLegs refresh').feeds[0].lastWrite, '2026-12-10T00:09:29.000Z');

// a housekeeping job failing only warns; a Windows result code over 16 bits is shown in hex
c = coreStore(rep([job('MacroFX git daily sync', { result: 3221225786, gapH: 24 })]), { now });
assert.equal(c.quality.status, 'warn'); assert.match(c.quality.issues[0].why, /0xC000013A/);

// late: a daily data job that last ran 2 days ago fails on-time; a running job is not a failure
assert.equal(jobQuality(job('download ZQ data', { last: '2026-12-10T22:30:00Z', gapH: 24 }), now).status, 'fail');
assert.equal(jobQuality(job('MacroFX ReleaseReaction live', { result: 267009, state: 'Running', gapH: 1 / 12, last: '2026-12-12T13:15:00Z' }), now).status, 'pass');
// a one-off with a far-future placeholder date and no schedule is not judged; never run warns
assert.equal(jobQuality(job('OI one-off 0605', { last: '2094-03-29T18:34:47Z', gapH: null, result: 1 }), now).status, 'pass');
assert.equal(jobQuality(job('MacroFX FX expiries', { result: 267011 }), now).status, 'warn');

// silence: ~50 min warns, 2 h fails; no report fails, except just after a server restart
assert.equal(coreStore(rep([]), { now: now + 45 * 6e4 }).quality.status, 'warn');
assert.equal(coreStore(rep([]), { now: now + 2 * 3600e3 }).quality.status, 'fail');
assert.equal(coreStore(null, { now }).quality.status, 'fail');
assert.equal(coreStore(null, { now, uptimeMin: 5 }).quality.status, 'warn');
// a data job that exits 1 but wrote its store after it started only warns (the OI download's own compare)
assert.equal(jobQuality(job('Download OI data', { result: 1, last: '2026-12-12T06:25:00Z', gapH: 48 }), now, { oi_store: Date.parse('2026-12-12T07:01:00Z') }).status, 'warn');
assert.equal(jobQuality(job('Download OI data', { result: 1, last: '2026-12-12T06:25:00Z', gapH: 48 }), now, { oi_store: Date.parse('2026-12-11T07:01:00Z') }).status, 'fail');
// missed slot: the Saturday OI run never happened (Sunday evening), so it fails; a Mon-Fri job on Sunday whose last slot was Friday's passes
{ const sun = Date.parse('2026-12-13T19:00:00Z');
  const m = jobQuality(job('Download OI data', { result: 0, last: '2026-12-11T05:25:24Z', gapH: 48, prevSlot: '2026-12-12T05:25:24Z' }), sun);
  assert.equal(m.status, 'fail'); assert.match(m.issues[0].why, /missed its 2026-12-12 05:25 UTC run/);
  assert.equal(jobQuality(job('download ZQ data', { result: 0, last: '2026-12-11T22:30:51Z', gapH: 72, prevSlot: '2026-12-11T22:30:51Z' }), sun).status, 'pass');
  // a catch-up run after the slot clears it; a slot under an hour old is not yet missed
  assert.equal(jobQuality(job('Download OI data', { result: 0, last: '2026-12-12T09:10:00Z', gapH: 48, prevSlot: '2026-12-12T05:25:24Z' }), sun).status, 'pass');
  assert.equal(jobQuality(job('Download OI data', { result: 0, last: '2026-12-11T05:25:24Z', gapH: 48, prevSlot: '2026-12-13T18:30:00Z' }), sun).status, 'pass'); }
assert.ok(QUALITY.every(q => q.id && q.what));
console.log('core laptop-jobs: ok');
