import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DESK_FEEDS, DESK_SKILLS, expandFeeds, findAsOf, toMs, isEmptyPayload, slimPayload, packEntry, buildDeskPack,
  packForSkill, packSummary, upsertIndex, indexRow, shouldBuild, londonDate, allInstruments, instrumentLegs, groupOf,
  DESK_SUBSETS, DESK_CCYS, DESK_EXTRA_CCYS, packFresh,
} from './deskPack.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const NOW = Date.parse('2026-11-03T06:45:00Z');
const feed = (over = {}) => ({ id: 'x', skill: 'rates_cb', path: 'x', maxAgeH: 24, ...over });

t('every feed names a known skill, and every skill has a feed', () => {
  const ids = new Set(DESK_SKILLS.map(s => s.id));
  const all = expandFeeds();
  for (const f of all) assert.ok(ids.has(f.skill), `${f.id} -> unknown skill ${f.skill}`);
  for (const s of DESK_SKILLS) assert.ok(all.some(f => f.skill === s.id), `${s.id} has no feed`);
});

t('skills run in the owner\'s order: global, then currency, then asset, then evidence', () => {
  const rank = { global: 0, currency: 1, asset: 2, evidence: 3 };
  const layers = DESK_SKILLS.map(s => rank[s.layer]);
  assert.deepEqual(layers, [...layers].sort((a, b) => a - b));
});

t('the universe is every instrument the vol forecast covers, each in exactly one group', () => {
  const src = fs.readFileSync(path.join(root, 'js/volForecastScheduler.js'), 'utf8');
  const block = src.slice(src.indexOf('export const INSTRUMENTS = ['), src.indexOf('];', src.indexOf('export const INSTRUMENTS = [')));
  const names = [...block.matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);
  assert.ok(names.length >= 51, String(names.length));
  for (const x of ['GBPNZD', 'AUDNZD', 'AUDCHF', 'NZDCHF', 'CADCHF', 'CHFJPY', 'EURNOK', 'EURSEK', 'USDNOK', 'USDSEK']) assert.equal(groupOf(x), 'fx_crosses', x);
  assert.deepEqual([...allInstruments()].sort(), [...names].sort(), 'js/deskPack.js DESK_UNIVERSE has drifted from the vol forecast\'s INSTRUMENTS');
  assert.equal(new Set(allInstruments()).size, allInstruments().length);
});

t('instrumentLegs: FX = base and quote; indices = home currency; commodities and crypto = USD; every leg is one of the 8 or NOK/SEK', () => {
  assert.deepEqual(instrumentLegs('EURJPY'), ['EUR', 'JPY']);
  assert.deepEqual(instrumentLegs('DE30'), ['EUR']);
  assert.deepEqual(instrumentLegs('UK100'), ['GBP']);
  assert.deepEqual(instrumentLegs('WHEAT'), ['USD']);
  assert.deepEqual(instrumentLegs('BTCUSD'), ['USD']);
  assert.equal(instrumentLegs('XYZ'), null);
  assert.deepEqual(instrumentLegs('EURNOK'), ['EUR', 'NOK']);
  assert.deepEqual(instrumentLegs('USDSEK'), ['USD', 'SEK']);
  for (const i of allInstruments()) for (const c of instrumentLegs(i)) assert.ok(DESK_CCYS.includes(c) || DESK_EXTRA_CCYS.includes(c), `${i} -> ${c}`);
  assert.ok(!DESK_EXTRA_CCYS.some(c => DESK_CCYS.includes(c)), 'NOK/SEK are traded, not debated');
  assert.equal(groupOf('GBPJPY'), 'fx_crosses');
});

t('expandFeeds: swing-map and TDE only for the instruments those routes serve, ids unique', () => {
  const all = expandFeeds();
  assert.equal(all.filter(f => f.id.startsWith('swing-map:')).length, DESK_SUBSETS.swingMap.length);
  for (const x of [...DESK_SUBSETS.swingMap, ...DESK_SUBSETS.tde]) assert.ok(allInstruments().includes(x), x);
  const srv = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const sm = srv.slice(srv.indexOf('const SWING_MAP_INSTRUMENTS = {'), srv.indexOf('};', srv.indexOf('const SWING_MAP_INSTRUMENTS = {')));
  assert.deepEqual([...sm.matchAll(/(\w+): \{ oanda/g)].map(m => m[1]).sort(), [...DESK_SUBSETS.swingMap].sort(), 'swingMap subset drifted from SWING_MAP_INSTRUMENTS');
  assert.ok(all.some(f => f.path === 'trade-decision/state/eurusd'));
  assert.ok(!all.some(f => f.path === 'trade-decision/state/gold'));
  assert.equal(new Set(all.map(f => f.id)).size, all.length);
});

t('every fixed feed path is a route server.js actually serves (catches a typo before it becomes a permanent gap)', () => {
  const src = ['server.js', 'js/dailyReadRoutes.js', 'js/surfaceLabRoutes.js', 'js/eventOddsRoutes.js'].map(p => fs.readFileSync(path.join(root, p), 'utf8')).join('\n');
  const banks = /app\.get\(`\/api\/\$\{key\}\/latest`/.test(src);
  for (const f of DESK_FEEDS) {
    const p = f.path.replace(/\?.*$/, '');
    if (/^(fomc|ecb|boe|boj|boc|rba|rbnz|snb|beigebook)\/latest$/.test(p) && banks) continue;
    assert.ok(src.includes(`'/api/${p}'`) || src.includes(`\`/api/${p}\``), `no route for /api/${p}`);
  }
  assert.ok(!DESK_FEEDS.some(f => f.path.startsWith('desk-pack')), 'the pack must never fetch itself');
  assert.ok(!DESK_FEEDS.some(f => f.id === 'cot'), '/api/cot hits CFTC on every call; use cot-state');
});

t('toMs: ISO strings, ms and seconds; rejects non-dates', () => {
  assert.equal(toMs('2026-11-02'), Date.parse('2026-11-02'));
  assert.equal(toMs('2026-10'), Date.parse('2026-10-01'));
  assert.equal(toMs(1_700_000_000), 1_700_000_000_000);
  assert.equal(toMs(1_700_000_000_000), 1_700_000_000_000);
  assert.equal(toMs('Tue 03:30'), null);
  assert.equal(toMs(true), null);
  assert.equal(toMs(-5), null);
});

t('findAsOf: top level first, then the newest one level down, future dates ignored', () => {
  assert.equal(findAsOf({ asOf: '2026-11-02T20:00:00Z', x: { updatedAt: '2026-11-03' } }, NOW).key, 'asOf');
  const nested = findAsOf({ EURUSD: { date: '2026-10-30' }, GBPUSD: { date: '2026-11-02' } }, NOW);
  assert.equal(nested.key, 'GBPUSD.date');
  assert.equal(findAsOf({ date: '2026-12-25' }, NOW), null, 'a far-future date is a calendar entry, not an as-of');
  assert.equal(findAsOf([{ date: '2026-10-01' }, { date: '2026-11-01' }], NOW).ms, Date.parse('2026-11-01'));
  assert.equal(findAsOf({ value: 3 }, NOW), null);
});

t('isEmptyPayload: null, {}, [], ok:false and all-empty fields are gaps; real content is not', () => {
  for (const v of [null, {}, [], { ok: false, error: 'no data' }, { ok: true, rows: [], meta: {} }, '']) assert.ok(isEmptyPayload(v), JSON.stringify(v));
  assert.ok(isEmptyPayload({ available: false, reason: 'thin data' }), 'yield-context with nothing to say is a gap, not ok');
  const yc = DESK_FEEDS.filter(f => f.path.startsWith('yield-context'));
  assert.ok(yc.length >= 1 && yc.every(f => /\?symbol=[A-Z]{3}_[A-Z]{3}$/.test(f.path)), 'yield-context always gets a pair (with none it answered "no yield spread for ")');
  assert.equal(new Set(yc.map(f => f.id)).size, yc.length);
  for (const v of [{ ok: true, value: 0 }, [1], { rows: [1] }, { flag: false }]) assert.ok(!isEmptyPayload(v), JSON.stringify(v));
});

t('slimPayload: keeps the most recent items (or the first for calendars) and records every cut', () => {
  const series = Array.from({ length: 100 }, (_, i) => i);
  const { data, truncated } = slimPayload({ s: series, note: 'x'.repeat(5000) }, { maxArray: 10 });
  assert.deepEqual(data.s, series.slice(-10));
  assert.ok(data.note.length < 4100);
  assert.deepEqual(truncated.map(c => c.path).sort(), ['note', 's']);
  assert.deepEqual(slimPayload({ s: series }, { maxArray: 10, keep: 'first' }).data.s, series.slice(0, 10));
});

t('packEntry: ok, stale, empty, error, timeout', () => {
  const fresh = packEntry(feed(), { json: { asOf: '2026-11-03T05:00:00Z', v: 1 }, httpStatus: 200, ms: 12 }, NOW);
  assert.equal(fresh.status, 'ok'); assert.equal(fresh.ageH, 1.8);
  assert.equal(packEntry(feed(), { json: { asOf: '2026-10-20', v: 1 }, httpStatus: 200 }, NOW).status, 'stale');
  assert.equal(packEntry(feed({ maxAgeH: null }), { json: { asOf: '2026-01-01', v: 1 }, httpStatus: 200 }, NOW).status, 'ok', 'maxAgeH null = freshness not judged');
  const undated = packEntry(feed(), { json: { v: 1 }, httpStatus: 200 }, NOW);
  assert.equal(undated.status, 'ok'); assert.equal(undated.asOf, null);
  const empty = packEntry(feed(), { json: { ok: false, error: 'odds not loaded' }, httpStatus: 200 }, NOW);
  assert.equal(empty.status, 'empty'); assert.equal(empty.error, 'odds not loaded');
  assert.equal(packEntry(feed(), { json: { ok: false, reason: 'no_oanda_key', message: 'needs Oanda' }, httpStatus: 200 }, NOW).error, 'needs Oanda');
  assert.equal(packEntry(feed(), { json: { error: 'boom' }, httpStatus: 500 }, NOW).status, 'error');
  assert.equal(packEntry(feed(), { error: 'ECONNREFUSED' }, NOW).status, 'error');
  assert.equal(packEntry(feed(), { timedOut: true }, NOW).status, 'timeout');
});

t('packEntry: a payload too big even after the second cut keeps only its shape', () => {
  const huge = { blob: Object.fromEntries(Array.from({ length: 4000 }, (_, i) => [`k${i}`, 'v'.repeat(100)])) };
  const e = packEntry(feed(), { json: huge, httpStatus: 200 }, NOW, { maxBytes: 50_000 });
  assert.equal(e.status, 'oversize'); assert.equal(e.data, null); assert.equal(e.shape.type, 'object');
  assert.notEqual(packEntry(feed({ maxBytes: 2_000_000 }), { json: huge, httpStatus: 200 }, NOW).status, 'oversize', 'a feed can carry its own size allowance');
});

t('buildDeskPack: grouped by skill in layer order, health counts and gaps add up', () => {
  const feeds = expandFeeds();
  const results = feeds.map((f, i) => ({ feed: f, result: i % 10 === 0 ? { error: 'down' } : { json: { asOf: '2026-11-03T06:00:00Z', v: i }, httpStatus: 200, ms: 5 } }));
  const pack = buildDeskPack(results, { now: NOW, startedAt: NOW - 9000, trigger: 'schedule' });
  assert.equal(pack.date, '2026-11-03');
  assert.equal(pack.buildMs, 9000);
  assert.deepEqual(Object.keys(pack.skills), DESK_SKILLS.map(s => s.id));
  assert.equal(pack.health.total, feeds.length);
  assert.equal(pack.health.error, Math.ceil(feeds.length / 10));
  assert.equal(pack.health.gaps.length, pack.health.total - pack.health.ok);
  const one = packForSkill(pack, 'rates_cb');
  assert.equal(one.layer, 'currency'); assert.ok(one.feeds['fed-path']);
  assert.equal(packForSkill(pack, 'nope'), null);
  const sum = packSummary(pack);
  assert.equal(Object.keys(sum.feeds).length, feeds.length);
  assert.ok(!('data' in sum.feeds['fed-path']));
});

t('index: one row per day, replaced on rebuild, newest last, capped', () => {
  const pack = buildDeskPack([], { now: NOW });
  let idx = upsertIndex([], indexRow(pack, 100));
  idx = upsertIndex(idx, { ...indexRow(pack, 200) });
  assert.equal(idx.length, 1); assert.equal(idx[0].storedBytes, 200);
  idx = upsertIndex(idx, { date: '2026-11-02' });
  assert.deepEqual(idx.map(r => r.date), ['2026-11-02', '2026-11-03']);
  assert.equal(upsertIndex(idx, { date: '2026-11-04' }, 2).length, 2);
});

t('shouldBuild: London weekdays from 06:40, once a day, across the clock change', () => {
  assert.equal(shouldBuild(Date.parse('2026-11-03T06:39:00Z'), null), false);        // GMT in November
  assert.equal(shouldBuild(Date.parse('2026-11-03T06:40:00Z'), null), true);
  assert.equal(shouldBuild(Date.parse('2026-11-03T09:00:00Z'), '2026-11-03'), false);
  assert.equal(shouldBuild(Date.parse('2026-11-07T09:00:00Z'), null), false);         // Saturday
  assert.equal(shouldBuild(Date.parse('2026-07-01T05:45:00Z'), null), true);          // 06:45 BST
  assert.equal(shouldBuild(Date.parse('2026-07-01T05:30:00Z'), null), false);         // 06:30 BST
  assert.equal(londonDate(Date.parse('2026-07-01T23:30:00Z')), '2026-07-02');
});

t('packFresh: rebuild a pack that is old, from another day, or from an older feed list', () => {
  const now = Date.parse('2026-11-03T13:00:00Z');
  const mk = at => buildDeskPack(expandFeeds().map(f => ({ feed: f, result: { json: { asOf: '2026-11-03T06:00:00Z', v: 1 }, httpStatus: 200 } })), { now: at });
  assert.equal(packFresh(mk(now - 30 * 60_000), now).fresh, true);
  assert.match(packFresh(mk(Date.parse('2026-11-03T04:46:00Z')), now).reason, /minutes old/);
  assert.match(packFresh(mk(Date.parse('2026-11-02T12:50:00Z')), now).reason, /pack is for 2026-11-02/);
  const p = mk(now); const [skill] = Object.keys(p.skills); const [id] = Object.keys(p.skills[skill].feeds); delete p.skills[skill].feeds[id];
  assert.match(packFresh(p, now).reason, /feed list changed/);
  assert.equal(packFresh(null, now).fresh, false);
});

console.log(`deskPack: ${n} tests passed`);

// daily-read was 'oversize' (240 KB, default cap 150 KB) so the vol analyst saw a gap: the pack now hands over the newest 10 scored days
{
  const { dailyReadSlice, packEntry, DESK_FEEDS } = await import('./deskPack.js').then(m => ({ dailyReadSlice: m.dailyReadSlice, packEntry: m.packEntry, DESK_FEEDS: m.DESK_FEEDS ?? m.FEEDS }));
  const days = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, { tags: 'x'.repeat(8000) }]));
  const s = dailyReadSlice({ days, tags: { a: 1 }, tally: { b: 2 } });
  if (Object.keys(s.days).length !== 10 || s.daysTotal !== 40 || s.tags.a !== 1) throw new Error('dailyReadSlice keeps tags and the newest 10 days');
  if (Object.keys(s.days).at(-1) !== '2026-10-40') throw new Error('keeps the newest');
  console.log('deskPack: daily-read slice ok');
}

// One COT scale (owner 2026-12-03): the cot-extremes feed reaches the analyst without the retired raw contract-count percentile
{
  const { cotOneScale, packEntry, DESK_FEEDS } = await import('./deskPack.js');
  const body = { ok: true, reportDate: '2026-11-24', instruments: [{ sym: 'ES', specPct: 95, specZ: 1.6, commPct: 5, commZ: -1.6, specSharePct: 94, specShareZ: 1.58, commSharePct: 6, specShare: 17.2, reportDate: '2026-11-24' }] };
  const s = cotOneScale(body);
  const r = s.instruments[0];
  if ('specPct' in r || 'specZ' in r || 'commPct' in r || 'commZ' in r) throw new Error('cotOneScale drops the raw contract-count fields');
  if (r.specSharePct !== 94 || r.specShareZ !== 1.58 || r.commSharePct !== 6 || r.specShare !== 17.2) throw new Error('cotOneScale keeps the share-of-OI fields');
  if (!/share of open interest/i.test(s.scale)) throw new Error('cotOneScale says which scale it is');
  if (body.instruments[0].specPct !== 95) throw new Error('cotOneScale does not mutate its input');
  const f = DESK_FEEDS.find(x => x.id === 'cot-extremes');
  if (f?.trim !== cotOneScale) throw new Error('the cot-extremes desk feed is trimmed to one scale');
  const e = packEntry(f, { json: body, httpStatus: 200, ms: 5 }, Date.parse('2026-11-30T07:00:00Z'));
  if (e.data.instruments[0].specPct !== undefined || e.data.instruments[0].specSharePct !== 94) throw new Error('packEntry applies the one-scale trim');
  console.log('deskPack: cot-extremes one scale ok');
}
// CORE BRAIN (2026-12-03): cb-expectations and fed-path carry the core central-bank pricing store's numbers under the same keys and shapes
{
  const { cbxWithCore, fedPathWithCore, packEntry, DESK_FEEDS } = await import('./deskPack.js');
  const core = { ok: true, dataset: 'cb-pricing', asOf: '2026-12-03T06:30:20.000Z', data: { banks: {
    USD: { status: 'priced', policy: 3.875, source: { label: '30-day fed funds (ZQ, CBOT)', asOf: '2026-12-03T06:30:20Z' }, m3: { bp: 47, date: '2027-01-27', w1Bp: 5.5 }, m6: { bp: 84.7, date: '2027-06-09', w1Bp: 12.8 }, m12: { bp: 87.5, date: '2027-10-27', w1Bp: null },
      meetings: [{ date: '2026-12-09', rate: 4.16, stepBp: 28.5, cumBp: 28.5, prob: 1.14, w1Bp: 3.8 }, { date: '2027-01-27', rate: 4.345, stepBp: 18.5, cumBp: 47, prob: 0.74, w1Bp: 5.5 }] },
    EUR: { status: 'priced', policy: 2.5, source: { label: '3M ESTR' }, m3: { bp: 37.2, date: '2027-02-04', w1Bp: 2.1 }, m6: { bp: 0, date: null, w1Bp: 0, noMeeting: true }, m12: { bp: 63.4, date: '2027-10-28', w1Bp: 6.2 },
      meetings: [{ date: '2026-12-17', rate: 2.733, stepBp: 23.3, cumBp: 23.3, prob: 0.93 }] } } } };
  const cbx = { ok: true, asOf: '2026-12-03T06:30:20Z', policy: { USD: { rate: 3.875 } }, banks: {
    USD: { source: 'ZQ', kind: '1m', against: 'policy rate', policy: 3.875, rungs: [{ month: '202703', rate: 4.425 }], m3: { month: '202703', local: 'ZQH7', rate: 4.425, bp: 55, steps: 2.2, weekBp: 5 }, m6: { bp: 82 }, m12: { bp: 84, weekBp: 18 } },
    EUR: { source: 'ST3', kind: '3m', policy: 2.5, m3: { bp: 21 }, m6: { bp: 40 }, m12: { bp: 59 }, path: { bank: 'ECB', meetings: [{ date: '2026-12-17', stepBp: 23.2, probMove: 0.93, direction: 'hike' }] } },
    GBP: { source: 'SO3', kind: '3m', policy: 4, m3: { bp: 29 }, m6: { bp: 61 }, m12: { bp: 89 } } } };
  const s = cbxWithCore(cbx, core);
  assert.deepEqual(s.banks.USD.m3, { month: '202701', date: '2027-01-27', local: null, rate: 4.345, bp: 47, steps: 1.9, weekBp: 5.5 });
  assert.equal(s.banks.USD.m12.weekBp, null, 'no core week change -> null');
  assert.equal(s.banks.EUR.m6.bp, 0); assert.equal(s.banks.EUR.m6.date, null);
  assert.deepEqual(s.banks.EUR.path.meetings, [{ date: '2026-12-17', stepBp: 23.3, cumBp: 23.3, rate: 2.733, probMove: 0.93, direction: 'hike' }]);
  assert.equal(s.banks.GBP.m3, null, 'a bank the core does not price: null, never the contract read');
  assert.deepEqual(s.banks.USD.rungs, cbx.banks.USD.rungs, 'the raw futures rungs are kept'); assert.equal(s.asOf, cbx.asOf); assert.equal(s.core.ok, true);
  assert.equal(cbx.banks.USD.m3.bp, 55, 'no mutation');
  const down = cbxWithCore(cbx, null);
  assert.equal(down.banks.USD.m3, null); assert.equal(down.core.ok, false);
  const fp = { ok: true, asOf: '2026-11-30', windows: [{ ref: '2026-12-16', hike: 98 }], zq: { asOf: '2026-12-01T21:45:00Z', meetings: [{ meeting: '2026-12-09', rAfter: 4.157 }] } };
  const f = fedPathWithCore(fp, core);
  assert.equal(f.zq.asOf, '2026-12-03T06:30:20Z'); assert.deepEqual(f.zq.meetings.map(m => [m.meeting, m.rAfter, m.moveBp]), [['2026-12-09', 4.16, 28.5], ['2027-01-27', 4.345, 18.5]]);
  assert.deepEqual(f.windows, fp.windows, 'the Atlanta Fed windows are kept');
  assert.equal(fedPathWithCore(fp, null).zq, null, 'the core down: no zq, never the second pull');
  for (const [id, fn] of [['cb-expectations', cbxWithCore], ['fed-path', fedPathWithCore]]) {
    const feed = DESK_FEEDS.find(x => x.id === id);
    assert.equal(feed.join, 'core/cb-pricing'); assert.equal(feed.trim, fn);
  }
  const e = packEntry(DESK_FEEDS.find(x => x.id === 'cb-expectations'), { json: cbx, join: core, httpStatus: 200, ms: 5 }, Date.parse('2026-12-03T07:00:00Z'));
  assert.equal(e.data.banks.USD.m3.bp, 47, 'packEntry hands the joined core to the trim');
  console.log('deskPack: core cb-pricing joins ok');
}
