// js/terminal/snapshotBlocks.test.mjs: a 60-day record is read through a route that refuses more than 31 days (js/deskSnapshotStore.js), by the shared reader, the risk lights and the
// time machine, and a block that fails is shown as an error. node --test js/terminal/snapshotBlocks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { blocksOf, readSnapshots, BLOCK_DAYS } from './snapshotBlocks.js';
import { loadPoints, resetCache, mountRiskStrip } from './flagStrip.js';
import { model } from '../riskFlagStripCore.js';
import { createSnapshotService } from '../deskSnapshotStore.js';
import { mountAsof } from './asofClock.js';
import { makePage, makeWin, memStore, El } from './feelFakeDom.fixtures.mjs';

const DAY = 86400e3, T0 = Date.parse('2026-11-14T00:00:00Z'), END = T0 + 60 * DAY;
const flags = i => ({ vix_level: [i % 200 < 50 ? 1 : 0, 18], vix_term: [0, 0.9], hy_speed: [0, -20], jpy_bid: [0, 0.4], evz_stress: [0, null], stock_bond_corr: [0, 0.02] });
/** The route's own rule and thinning, over a point every 30 minutes for 60 days. */
function route({ failFrom = null } = {}) {
  const log = { urls: [], open: 0, most: 0 };
  const fetchJson = async url => {
    log.urls.push(url); log.most = Math.max(log.most, ++log.open); await new Promise(r => setImmediate(r)); log.open--;
    const q = new URL(url, 'http://x').searchParams, from = Date.parse(q.get('from')), to = Date.parse(q.get('to'));
    if (to - from > 31 * DAY) return { ok: false, error: 'at most 31 days at a time' };
    if (failFrom != null && from >= failFrom) return { ok: false, error: 'the store did not answer' };
    const step = Math.max(30, Number(q.get('step')) || 0) * 60e3, points = [];
    for (let t = Math.ceil(from / step) * step; t <= to && t < END; t += step) points.push({ ts: t, d: { risk: { flags: flags((t - T0) / 1800e3) }, stress: { overall: 'calm' }, strength: { h: {} } } });
    return { ok: true, stepMin: step / 60e3, points };
  };
  return { log, fetchJson };
}

test('the block size is inside the limit the real store enforces', async () => {
  const svc = createSnapshotService({ kvGet: async () => null, kvKeys: async () => [], kvPut: async () => {}, now: () => END, log: {} });
  assert.equal((await svc.readCore({ from: T0, to: END })).ok, false, 'the store refuses 60 days: this is why blocks are needed');
  for (const b of blocksOf(T0, END)) assert.equal((await svc.readCore({ from: b.from, to: b.to })).ok, true);
  assert.ok(BLOCK_DAYS <= 31);
});

test('60 days: every block is asked for, one at a time, and the joined points have no hole and no repeat', async () => {
  const { log, fetchJson } = route(), r = await readSnapshots(fetchJson, { fields: 'risk', step: 60, from: T0, to: END });
  assert.equal(log.urls.length, 2); assert.equal(log.most, 1, 'never two blocks at once');
  assert.equal(r.points.length, 60 * 24); assert.ok(r.points.every((p, i) => i === 0 || p.ts - r.points[i - 1].ts === 3600e3)); assert.equal(r.stepMin, 60);
  await assert.rejects(readSnapshots(route({ failFrom: T0 + 30 * DAY }).fetchJson, { fields: 'risk', from: T0, to: END }), /2026-12-14 to 2027-01-13 did not load: the store did not answer/);
  await assert.rejects(readSnapshots(async () => null, { fields: 'risk', from: T0, to: END }), /no answer/);
});

test('risk lights: a 60-day record draws, hourly, with few axis labels; a failure is written on the card', async () => {
  resetCache(); const pts = await loadPoints({ fetchJson: route().fetchJson, now: () => END }), m = model(pts);
  assert.equal(m.ok, true); assert.equal(pts.length, 60 * 24); assert.equal(m.spacingMin, 60); assert.match(m.depth, /about one every 60 minutes, so a shorter episode can be missed/); assert.ok(m.ticks.length <= 10);
  resetCache();
  const doc = makePage(), ov = doc.getElementById('overview'); let html = ''; ov.insertAdjacentHTML = (_, h) => { html += h; };
  mountRiskStrip({ doc, win: makeWin(doc, {}), fetchJson: route({ failFrom: T0 }).fetchJson }); for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
  assert.match(html, /Risk flags over time.*could not be read.*the store did not answer/s); resetCache();
});

const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };
function clock({ t = null, failFrom = null, runs = [] } = {}) {
  const doc = makePage(); for (const id of ['asofbtn', 'asofchip']) { const b = new El('button'); b.attrs.id = id; doc.body.appendChild(b); }
  const { log, fetchJson } = route({ failFrom }), J = o => new Response(JSON.stringify(o));
  const real = async u => {
    if (u.startsWith('/api/desk-snapshots/index')) return J({ ok: true, coreDays: ['2026-11-14'], fullDays: ['2026-11-14'] });
    if (u.startsWith('/api/desk-run/index')) return J({ ok: true, days: runs });
    if (u.startsWith('/api/desk-run')) { const d = new URL(u, 'http://x').searchParams.get('date'); return J({ ok: true, date: d, finishedAt: runs.find(r => r.date === d)?.finishedAt }); }
    return J(await fetchJson(u));
  };
  const A = { t, requested: t != null, holding: t != null, active: false, realFetch: real, activate(f, x) { A.answer = f; A.t = x; A.active = true; A.holding = false; }, abandon(w) { A.failed = w; }, deactivate() {} };
  const ls = memStore(); ls.setItem('deskAsofDock', '1');
  const win = makeWin(doc, { __deskAsof: A, fetch: real, localStorage: ls, sessionStorage: memStore(), setTimeout: () => 0, clearTimeout() {}, location: { href: 'https://x/', assign() {} } });
  mountAsof({ doc, win, now: () => END }); return { doc, win, A, log, real };
}

test('time machine: a 60-day record gives a slider and an honest coverage line; a failed block says so and never "nothing is held"', async () => {
  const s = clock(); await settle(); s.win.deskAsof.open(); await settle();
  const cv = s.win.deskAsof.state().coverage; assert.equal(cv.firstCore, T0); assert.ok(cv.lastCore > END - 2 * 3600e3); assert.equal(cv.gaps.length, 0);
  assert.match(s.doc.getElementById('asofpop').innerHTML, /asof-scrub/); assert.equal(s.log.most, 1);
  const f = clock({ failFrom: T0 + 30 * DAY }); await settle(); f.win.deskAsof.open(); await settle();
  const said = f.doc.getElementById('ad-cov').textContent + f.doc.getElementById('asof-cov').textContent;
  assert.match(said, /could not be read .*the store did not answer/); assert.doesNotMatch(said, /No snapshots are held|No records yet/);
});

test('time machine: a book that finished later is not shown; the previous finished book is, and the index hides the late one', async () => {
  const runs = [{ date: '2026-12-22', finishedAt: '2026-12-22T06:52:00Z' }, { date: '2026-12-23', finishedAt: '2026-12-23T08:13:00Z' }], ask = async (s, p) => (await s.A.answer(p, s.real)).json();
  const early = clock({ t: Date.parse('2026-12-23T08:05:00Z'), runs }); await settle();
  assert.equal((await ask(early, '/api/desk-run')).date, '2026-12-22'); assert.equal((await ask(early, '/api/desk-run?date=2026-12-23')).noRecord, true);
  assert.deepEqual((await ask(early, '/api/desk-run/index')).days.map(d => d.date), ['2026-12-22']);
  const later = clock({ t: Date.parse('2026-12-23T08:20:00Z'), runs }); await settle();
  assert.equal((await ask(later, '/api/desk-run')).date, '2026-12-23'); assert.equal((await ask(later, '/api/desk-run?date=2026-12-22')).date, '2026-12-22', 'a page that asks for the previous book gets it');
});

test('the chart reads the walls of the as-of day', () => {
  const src = fs.readFileSync(new URL('./kchartView.js', import.meta.url), 'utf8');
  assert.match(src, /clockNow = \(\) => \(win\.__deskAsof\?\.active/); assert.equal((src.match(/Date\.now\(\)/g) ?? []).length, 1, 'only clockNow reads the wall clock');
});
