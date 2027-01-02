// node js/yield2y.test.mjs — the 2y yield parsers (js/yield2y.js), on snippets of each source's real format (2026-11-16),
// and the 5-business-day change the bias engine's policy fallback reads.
import assert from 'node:assert/strict';
import { parseEcbCsv, parseIadbCsv, parseMofCsv, parseSnbRendoeid, parseValetJson, parseRbaF2, parseFredGraphCsv, yieldWeekChange, buildYield2yPayload, parseGlcSpotRows, pickGlcSpotSheet, fetchUk2y, storedSeries, SOURCES } from './yield2y.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('  ok ', name); };

await ok('ECB csvdata', () => {
  const t = 'KEY,FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE,TITLE\nYC.B.U2,B,U2,2026-11-11,3.0452493418,"Euro area, AAA"\nYC.B.U2,B,U2,2026-11-12,3.0751415729,"Euro area, AAA"\n';
  assert.deepEqual(parseEcbCsv(t), [{ date: '2026-11-11', value: 3.0452493418 }, { date: '2026-11-12', value: 3.0751415729 }]);
});
await ok('BoE IADB', () => assert.deepEqual(parseIadbCsv('DATE,IUDSNPY\n10 Nov 2026,4.8471\n11 Nov 2026,4.8852\n'), [{ date: '2026-11-10', value: 4.8471 }, { date: '2026-11-11', value: 4.8852 }]));
await ok('MoF jgbcme: header row, the 2Y column, "-" skipped, footer ignored', () => {
  const t = 'Interest Rate (November 2026),,,,(Unit : %)\nDate,1Y,2Y,3Y\n2026/11/2,1.671,1.88,1.982\n2026/11/4,1.676,-,1.997\n2026/11/13,1.663,1.882,1.983\n,,,\n"If you cannot download",,,\n';
  assert.deepEqual(parseMofCsv(t), [{ date: '2026-11-02', value: 1.88 }, { date: '2026-11-13', value: 1.882 }]);
});
await ok('SNB rendoeid: interpolated to 2 years between the issues either side', () => {
  const t = '"CubeId";"rendoeid"\n\n"Date";"d0";"d1";"Value"\n"2026-10-30";"A";"R1";"0.10"\n"2026-10-30";"A";"LZ";"1.5"\n"2026-10-30";"B";"R1";"0.30"\n"2026-10-30";"B";"LZ";"2.5"\n"2026-10-30";"C";"R1";"0.9"\n"2026-10-30";"C";"LZ";"10"\n"2026-10-29";"A";"R1";"0.1"\n"2026-10-29";"A";"LZ";"1.5"\n';
  assert.deepEqual(parseSnbRendoeid(t), [{ date: '2026-10-30', value: 0.2 }]);   // 10-29 has no issue beyond 2y: skipped
});
await ok('BoC Valet JSON', () => assert.deepEqual(parseValetJson({ observations: [{ d: '2026-11-12', 'BD.CDN.2YR.DQ.YLD': { v: '3.33' } }, { d: '2026-11-10', 'BD.CDN.2YR.DQ.YLD': { v: '3.25' } }] }),
  [{ date: '2026-11-10', value: 3.25 }, { date: '2026-11-12', value: 3.33 }]));
await ok('RBA F2: the FCMYGBAG2D column after the Series ID row', () => {
  const t = 'F2 CAPITAL MARKET YIELDS\nTitle,Australian Government 2 year bond,Australian Government 3 year bond\nSeries ID,FCMYGBAG2D,FCMYGBAG3D\n20-May-2013,,3.2\n10-Nov-2026,4.744,4.666\n11-Nov-2026,4.808,4.733\n\n';
  assert.deepEqual(parseRbaF2(t), [{ date: '2026-11-10', value: 4.744 }, { date: '2026-11-11', value: 4.808 }]);
});
await ok('FRED fredgraph.csv: blanks skipped', () => assert.deepEqual(parseFredGraphCsv('observation_date,DGS2\n2026-11-10,4.73\n2026-11-11,\n2026-11-12,4.86\n'), [{ date: '2026-11-10', value: 4.73 }, { date: '2026-11-12', value: 4.86 }]));
await ok('week change: last 5 business days before the issue date, in bp; too short or gappy -> a reason', () => {
  const pts = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13'].map((date, i) => ({ date, value: 4.5 + i * 0.02 }));
  const w = yieldWeekChange(pts, '2026-11-13');   // the 13th is the issue day: not used
  assert.equal(w.ok, true); assert.equal(w.date, '2026-11-12'); assert.equal(w.fromDate, '2026-11-05'); assert.equal(w.weekBp, 10);
  assert.match(yieldWeekChange(pts.slice(0, 4), '2026-12-01').why, /only 4/);
  assert.match(yieldWeekChange([...pts.slice(0, 2), ...pts.slice(4).map(p => ({ ...p, date: p.date.replace('-11-', '-12-') }))], '2027-01-01').why, /gap/);
});
await ok('payload: a failed currency keeps its last good points and carries the error; nothing invented', async () => {
  const fail = async () => { throw new Error('HTTP 403'); };
  const prev = { byCcy: { GBP: { ok: true, points: [{ date: '2026-11-11', value: 4.88 }], last: { date: '2026-11-11', value: 4.88 } } } };
  const p = await buildYield2yPayload(prev, { fetchImpl: fail, fredObs: fail, loadXlsx: fail, now: Date.parse('2026-11-16T05:00:00Z') });
  assert.equal(p.byCcy.GBP.ok, false); assert.equal(p.byCcy.GBP.points.length, 1); assert.match(p.byCcy.GBP.error, /403/);
  assert.equal(p.byCcy.NZD.ok, false); assert.deepEqual(p.byCcy.NZD.points, []); assert.equal(p.byCcy.NZD.last, null);
});
// UK 2y: BoE GLC nominal '4. spot curve' (layout read from latest-yield-curve-data.zip and glcnominalddata.zip, 2026-12-02)
const glcRowsFix = [[null, 'UK nominal spot curve'], [], ['Maturity'], ['years:', 0.5, 1, 1.5, 2, 2.5], ['Refresh', 'Refresh', 'Refresh', 'Refresh', 'Refresh', 'Refresh'],
  [46356, 4.33, 4.48, 4.6, 4.677298502695773, 4.75], [46357, 4.338672864333253, 4.484742600108583, 4.630023256087685, 4.7218820850994225, 4.777382479585006], [46358, null, null, null, '', null]];
await ok('BoE GLC spot curve: the 2 years column, Excel serial dates, blanks and the Refresh row skipped', () => {
  assert.deepEqual(parseGlcSpotRows(glcRowsFix), [{ date: '2026-11-30', value: 4.6773 }, { date: '2026-12-01', value: 4.7219 }]);
  assert.equal(pickGlcSpotSheet(['info', '1. fwds, short end', '2. fwd curve', '3. spot, short end', '4. spot curve']), '4. spot curve');
  assert.throws(() => parseGlcSpotRows([['years:', 0.5, 1]]), /no 2 years column/);
});
const fakeXlsx = rows => async () => ({ read: () => ({ SheetNames: ['4. spot curve'], Sheets: { '4. spot curve': {} } }), utils: { sheet_to_json: () => rows } });
const zipResp = (status, lm = 'Wed, 02 Dec 2026 11:31:14 GMT') => ({ status, ok: status === 200, headers: { get: k => (k === 'last-modified' ? lm : null) }, arrayBuffer: async () => { const b = Buffer.alloc(2000); b[0] = 0x50; b[1] = 0x4b; return b; } });
await ok('UK 2y fetch: first build backfills from the archive; a later 304 keeps the held points and reads no archive', async () => {
  const archRows = [['years:', 1, 2], ...['2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'].map((d, i) => [Date.parse(d) / 864e5 + 25569, 4.4, 4.6 + i / 100])];
  let archiveReads = 0;
  const u = await fetchUk2y({ fetchImpl: async () => zipResp(200), loadXlsx: async () => { const X = await fakeXlsx(archiveReads ? archRows : glcRowsFix)(); return X; }, readEntry: () => ({ data: Buffer.alloc(1) }),
    readRemoteEntry: async () => { archiveReads++; return { data: Buffer.alloc(1), bytesFetched: 1900000 }; }, now: Date.parse('2026-12-02T23:00:00Z'), from: '2026-08-04' });
  assert.equal(archiveReads, 1); assert.equal(u.points.length, 8); assert.equal(u.points.at(-1).date, '2026-12-01'); assert.equal(u.zipLastModified, 'Wed, 02 Dec 2026 11:31:14 GMT');
  let sentIms = null;
  const prev = { points: Array.from({ length: 40 }, (_, i) => ({ date: new Date(Date.parse('2026-10-01') + i * 864e5).toISOString().slice(0, 10), value: 4.5 })), zipLastModified: u.zipLastModified };
  const v = await fetchUk2y({ fetchImpl: async (_u, o) => { sentIms = o.headers['If-Modified-Since']; return zipResp(304); }, loadXlsx: fakeXlsx([]), readEntry: () => { throw new Error('no body on a 304'); },
    readRemoteEntry: async () => { throw new Error('archive must not be read'); }, now: Date.parse('2026-11-10T06:00:00Z'), from: '2026-07-01', prev });
  assert.equal(sentIms, u.zipLastModified); assert.equal(v.notModified, true); assert.equal(v.archive, null); assert.equal(v.points.length, 40);
});
await ok('payload: GBP points from the old 5y series (IUDSNPY) are never carried under the new 2y label', async () => {
  const fail = async () => { throw new Error('HTTP 500'); };
  const prev = { byCcy: { GBP: { ok: true, source: 'BoE IADB IUDSNPY', points: [{ date: '2026-11-27', value: 4.8496 }], last: { date: '2026-11-27', value: 4.8496 } } } };
  assert.equal(storedSeries('GBP', prev.byCcy.GBP), 'BOE:IUDSNPY');
  const p = await buildYield2yPayload(prev, { fetchImpl: fail, fredObs: fail, loadXlsx: fail, now: Date.parse('2026-12-03T05:30:00Z') });
  assert.equal(p.byCcy.GBP.ok, false); assert.deepEqual(p.byCcy.GBP.points, []); assert.equal(p.byCcy.GBP.replaced, 'BOE:IUDSNPY');
  assert.equal(p.byCcy.GBP.tenor, '2y'); assert.equal(p.byCcy.GBP.series, SOURCES.GBP.series);
  for (const c of Object.keys(SOURCES)) assert.equal(p.byCcy[c].tenor, '2y');
});
await ok('y2Series: the store points, older same-series history only before them, [] with no store (core brain readers, 2026-12-03)', async () => {
  const { y2Series } = await import('./yield2y.js');
  const store = { byCcy: { USD: { points: [{ date: '2026-11-03', value: 4.1 }, { date: '2026-11-02', value: 4.0 }] }, GBP: { points: [] } } };
  const older = [{ date: '2026-10-31', value: 3.9 }, { date: '2026-11-02', value: 9.9 }, { date: '2026-11-04', value: 9.9 }];
  assert.deepEqual(y2Series(store, 'USD', { older }), [{ date: '2026-10-31', value: 3.9 }, { date: '2026-11-02', value: 4.0 }, { date: '2026-11-03', value: 4.1 }]);
  assert.deepEqual(y2Series(store, 'GBP', { older }), []);   // no store points = nothing, never the older series
  assert.deepEqual(y2Series(null, 'USD', { older }), []);
  assert.deepEqual(y2Series(store, 'USD').length, 2);
});

// ── 2026-12-22: the same-evening US source, the EUR same-day proxy, the change-based estimate and the build slots ──────────────────
const { parseTreasuryCsv, parseBundesbankCsv, fetchUsd2y, fetchProxy2y, proxyBars, latestDueSlot, slotsOn, BUILD_SLOTS, PROXIES } = await import('./yield2y.js');
const fs = await import('node:fs');
const fixture = name => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const resp = (status, body) => ({ status, ok: status === 200, headers: { get: () => null }, text: async () => body });
const bizDays = (end, k) => { const out = []; for (let t = Date.parse(`${end}T00:00:00Z`); out.length < k; t -= 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); } return out; };
const ustCsv = (dates, f = i => 4 + i / 100) => 'Date,"1 Mo","2 Yr","3 Yr"\n' + dates.map((d, i) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}/${d.slice(0, 4)},4.3,${f(i).toFixed(2)},4.9`).reverse().join('\n') + '\n';

await ok('US Treasury par yield curve CSV (real rows fetched 2026-12-22 19:43 UTC): the 2 Yr column, month/day/year dates, newest first', () => {
  const pts = parseTreasuryCsv(fixture('y2_treasury_par_curve_2026-12-22.csv'));
  assert.equal(pts.length, 5); assert.deepEqual(pts.at(-1), { date: '2026-12-21', value: 4.86 }); assert.deepEqual(pts.at(-2), { date: '2026-12-18', value: 4.81 });
  assert.ok(pts.every((p, i) => i === 0 || p.date > pts[i - 1].date));
  assert.throws(() => parseTreasuryCsv('Date,"1 Mo"\n12/21/2026,4.31\n'), /no Date \/ 2 Yr header/);
  assert.deepEqual(parseTreasuryCsv(''), []);
});
await ok('Bundesbank BBSIS CSV (real file fetched 2026-12-22 19:52 UTC): dated rows only, "." days (weekends) skipped', () => {
  const pts = parseBundesbankCsv(fixture('y2_bundesbank_bbsis_2y_2026-12-22.csv'));
  assert.equal(pts.length, 9); assert.deepEqual(pts[0], { date: '2026-12-10', value: 3.03 }); assert.deepEqual(pts.at(-1), { date: '2026-12-22', value: 3.06 });
  assert.ok(!pts.some(p => ['2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20'].includes(p.date)));
  assert.throws(() => parseBundesbankCsv('unit,Prozent,\n'), /no dated rows/);
});
await ok('US 2y: the Treasury file alone when it is current; FRED only as the fallback or the filler; both failing throws', async () => {
  const now = Date.parse('2026-12-22T23:40:00Z'), days70 = bizDays('2026-12-22', 70);
  let fredCalls = 0; const fredObs = async () => { fredCalls++; return new Map([['2026-12-18', 9.99], ['2026-12-17', 4.5]]); };
  const a = await fetchUsd2y({ fetchImpl: async u => { assert.match(u, /home\.treasury\.gov.*daily-treasury-rates\.csv\/2026\//); return resp(200, ustCsv(days70)); }, fredObs, now });
  assert.equal(a.via, 'treasury'); assert.equal(fredCalls, 0); assert.equal(a.points.at(-1).date, '2026-12-22'); assert.equal(a.points.length, 70);
  const b = await fetchUsd2y({ fetchImpl: async () => resp(503, ''), fredObs, now });
  assert.equal(b.via, 'fred'); assert.match(b.treasuryError, /503/); assert.equal(b.points.at(-1).date, '2026-12-18');
  const c = await fetchUsd2y({ fetchImpl: async () => resp(200, ustCsv(bizDays('2026-12-18', 70))), fredObs: async () => new Map([['2026-12-18', 9.99], ['2026-12-21', 4.7]]), now: Date.parse('2026-12-29T06:00:00Z') });
  assert.equal(c.via, 'treasury+fred'); assert.equal(c.points.at(-1).date, '2026-12-21');                  // Treasury 11 days behind: FRED fills the newer date
  assert.equal(c.points.find(p => p.date === '2026-12-18').value, 4.69);                                   // and the Treasury's own value wins a shared date
  await assert.rejects(fetchUsd2y({ fetchImpl: async () => resp(500, ''), fredObs: async () => { throw new Error('FRED 429'); }, now }), /Treasury: .*500.*FRED: FRED 429/);
  const jan = []; await fetchUsd2y({ fetchImpl: async u => { jan.push(u.match(/csv\/(\d{4})\//)[1]); return resp(200, ustCsv(bizDays('2027-01-12', 5))); }, fredObs, now: Date.parse('2027-01-12T23:40:00Z') });
  assert.deepEqual(jan.sort(), ['2026', '2027']);                                                             // the window spans two yearly files in January
});
await ok('payload: USD says which source served; the EUR proxy is stored beside the official points, kept on a failure, never mixed in', async () => {
  const now = Date.parse('2026-12-22T23:40:00Z'), ecb = 'TIME_PERIOD,OBS_VALUE\n2026-12-18,2.9694\n2026-12-21,2.9809\n';
  const net = buba => async u => { if (/treasury\.gov/.test(u)) return resp(200, ustCsv(bizDays('2026-12-22', 70))); if (/ecb\.europa/.test(u)) return resp(200, ecb);
    if (/bundesbank/.test(u)) { assert.match(u, /startPeriod=2026-08-2[45]/); return buba ? resp(200, fixture('y2_bundesbank_bbsis_2y_2026-12-22.csv')) : resp(504, ''); } return resp(404, ''); };
  const p = await buildYield2yPayload(null, { fetchImpl: net(true), fredObs: async () => { throw new Error('not needed'); }, loadXlsx: async () => { throw new Error('x'); }, now });
  assert.equal(p.byCcy.USD.ok, true); assert.equal(p.byCcy.USD.via, 'treasury'); assert.match(p.byCcy.USD.source, /Treasury/); assert.equal(p.byCcy.USD.last.date, '2026-12-22');
  assert.equal(p.byCcy.EUR.last.date, '2026-12-21'); assert.equal(p.byCcy.EUR.points.length, 2);           // official only: the ECB's two prints
  assert.equal(p.byCcy.EUR.proxy.ok, true); assert.equal(p.byCcy.EUR.proxy.series, PROXIES.EUR.series); assert.deepEqual(p.byCcy.EUR.proxy.last, { date: '2026-12-22', value: 3.06 });
  assert.equal(p.byCcy.USD.proxy, undefined);
  const q = await buildYield2yPayload(p, { fetchImpl: net(false), fredObs: async () => { throw new Error('not needed'); }, loadXlsx: async () => { throw new Error('x'); }, now: now + 864e5 });
  assert.equal(q.byCcy.EUR.proxy.ok, false); assert.match(q.byCcy.EUR.proxy.error, /504/); assert.equal(q.byCcy.EUR.proxy.points.length, 9); assert.equal(q.byCcy.EUR.ok, true);
  const r = await buildYield2yPayload(p, { fetchImpl: async u => (/treasury\.gov/.test(u) ? resp(500, '') : net(true)(u)), fredObs: async () => new Map([['2026-12-21', 4.86]]), loadXlsx: async () => { throw new Error('x'); }, now });
  assert.equal(r.byCcy.USD.via, 'fred'); assert.match(r.byCcy.USD.source, /^FRED DGS2: the Treasury file failed/); assert.equal(r.byCcy.USD.last.date, '2026-12-22', 'an older backup answer never replaces a newer figure already held (1 Jan 2027)'); assert.equal(r.byCcy.USD.kept, 1); assert.match(r.byCcy.USD.source, /already held is kept$/);
});
await ok('change-based estimate: the proxy as bars gives the swing book\'s nowcastY2 the fitted change on the last official level, flagged, never the proxy level', async () => {
  const { nowcastY2 } = await import('./core/swingBook.js');
  const days = bizDays('2026-12-22', 81), bund = days.map((date, i) => ({ date, value: 3 + 0.05 * Math.sin(i * 1.7) + 0.03 * Math.cos(i * 0.6) }));
  const official = bund.slice(0, -1).map((p, i) => ({ date: p.date, value: 2.9 + 0.5 * (p.value - bund[0].value) }));   // official change = half the proxy change; a different level; a day behind
  const bars = proxyBars(bund);
  assert.equal(bars.length, 81); assert.ok(bars.every(b => b.c > 0 && b.c < 1 && b.complete === true)); assert.ok(bars[1].c !== bars[0].c);
  const n = nowcastY2(official, bars, '2026-12-23');
  assert.equal(n.est.length, 1); assert.equal(n.est[0].date, '2026-12-22'); assert.equal(n.est[0].est, true); assert.ok(n.r2 >= 0.99); assert.ok(Math.abs(-n.beta / 100 - 0.5) < 0.01);
  const want = official.at(-1).value + 0.5 * (bund.at(-1).value - bund.at(-2).value);
  assert.ok(Math.abs(n.est[0].value - want) < 2e-4, `${n.est[0].value} vs ${want}`);
  assert.ok(Math.abs(n.est[0].value - bund.at(-1).value) > 0.05);                                           // not the proxy's level
  assert.equal(nowcastY2(official, bars, '2026-12-22').est.length, 0);                                       // at that midnight the proxy day is not in yet: nothing estimated
  assert.match(nowcastY2(official, proxyBars(bund.slice(0, 30)), '2026-12-23').why, /only \d+ overlapping days|no bar after/);
});
await ok('build slots (London): 05:30, 18:30, 21:40, 23:40 on weekdays, 23:40 on Sunday, none on Saturday; a slot missed over midnight is still owed', () => {
  const lDate = ms => new Date(ms).toISOString().slice(0, 10), lMs = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);   // winter: London = UTC
  const due = iso => { const t = latestDueSlot(Date.parse(iso), lDate, lMs); return t == null ? null : new Date(t).toISOString().slice(0, 16); };
  assert.deepEqual(BUILD_SLOTS, [[5, 30], [18, 30], [21, 40], [23, 40]]);
  assert.deepEqual(slotsOn('2026-12-22'), BUILD_SLOTS); assert.deepEqual(slotsOn('2026-12-26'), []); assert.deepEqual(slotsOn('2026-12-27'), [[23, 40]]);
  assert.equal(due('2026-12-22T05:29:00Z'), '2026-12-21T23:40');   // Tuesday before the morning slot: Monday's late build is the one owed
  assert.equal(due('2026-12-22T05:30:00Z'), '2026-12-22T05:30');
  assert.equal(due('2026-12-22T21:39:00Z'), '2026-12-22T18:30'); assert.equal(due('2026-12-22T23:39:00Z'), '2026-12-22T21:40');
  assert.equal(due('2026-12-22T23:40:00Z'), '2026-12-22T23:40');   // after Tokyo's 23:30 UTC posting and the US close, before the 00:05 issue
  assert.equal(due('2026-12-23T00:05:00Z'), '2026-12-22T23:40');   // the swing book's issue time: last night's late build must be in
  assert.equal(due('2026-12-26T12:00:00Z'), '2026-12-25T23:40');   // Saturday: Friday's late build, nothing new
  assert.equal(due('2026-12-27T12:00:00Z'), null);                 // Sunday daytime: nothing owed
  assert.equal(due('2026-12-27T23:45:00Z'), '2026-12-27T23:40');   // Sunday late: for Monday's issue
  assert.equal(due('2026-12-28T00:05:00Z'), '2026-12-27T23:40');
  const bst = latestDueSlot(Date.parse('2026-07-07T22:45:00Z'), () => '2026-07-07', (d, h, m) => Date.parse(`${d}T${String(h - 1).padStart(2, '0')}:${m}:00Z`));   // summer: 23:40 London = 22:40 UTC
  assert.equal(new Date(bst).toISOString().slice(0, 16), '2026-07-07T22:40');
});
await ok('server wiring: the tick builds on the slot rule, the swing book\'s midnight issue catches up a missed late build before it reads the store, and passes the proxy as bars', () => {
  const src = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const tick = src.slice(src.indexOf('async function _y2Tick()'), src.indexOf("svcInterval('yield2y'"));
  assert.match(tick, /_y2DueSlot\(Date\.now\(\), _dpLondonDate, _bsLondonMs\)/); assert.match(tick, /Date\.parse\(cur\.generatedAt\) >= due && !_y2OwesRetry\(cur, Date\.now\(\)\)\) return/);
  assert.match(src, /function _ustMovedOn\(\) \{ _rates\.at = 0; _drillBundle\.at = 0;/);
  assert.match(src, /svcInterval\('yield2y', \(\) => _y2Tick\(\)/);                                           // the registered service, no new timer
  const mid = src.slice(src.indexOf('async function _swingBookMidnightTick()'), src.indexOf("svcInterval('swingBookMidnight'"));
  assert.ok(mid.indexOf('_y2Tick()') > 0 && mid.indexOf('_y2Tick()') < mid.indexOf('_sbBuild(date, now)'), 'the y2 catch-up runs before the issue is built');
  const hist = src.slice(src.indexOf('async function _sbHistory()'), src.indexOf('async function _sbBuild('));
  assert.match(hist, /bars\[sym\] = Y2\.proxyBars\(px\.points\)/); assert.match(hist, /filter\(s => s === sym\)\.length !== 1/);   // only a slot one currency alone uses
});
await ok('a US yield that came from the fallback owes another build an hour later; the Treasury\'s own does not', async () => {
  const { owesRetry } = await import('./yield2y.js'), now = Date.parse('2027-01-01T08:30:00Z'), at = (iso, USD) => ({ generatedAt: iso, byCcy: { USD } });
  assert.equal(owesRetry(at('2027-01-01T05:35:00Z', { ok: true, via: 'fred', treasuryError: 'HTTP 404' }), now), true);
  assert.equal(owesRetry(at('2027-01-01T08:00:00Z', { ok: true, via: 'fred', treasuryError: 'HTTP 404' }), now), false);   // tried half an hour ago
  assert.equal(owesRetry(at('2027-01-01T05:35:00Z', { ok: true, via: 'treasury+fred' }), now), false);
  assert.equal(owesRetry(null, now), false);
});
console.log(`yield2y: ${n} tests passed`);
