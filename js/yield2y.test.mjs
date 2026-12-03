// node js/yield2y.test.mjs — the 2y yield parsers (js/yield2y.js), on snippets of each source's real format (2026-11-16),
// and the 5-business-day change the bias engine's policy fallback reads.
import assert from 'node:assert/strict';
import { parseEcbCsv, parseIadbCsv, parseMofCsv, parseSnbRendoeid, parseValetJson, parseRbaF2, parseFredGraphCsv, parseRbnzRows, yieldWeekChange, buildYield2yPayload, parseGlcSpotRows, pickGlcSpotSheet, fetchUk2y, storedSeries, SOURCES } from './yield2y.js';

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
await ok('RBNZ rows: the 2 year government bond column, Excel serial dates', () => {
  const rows = [['Series', 'Bank bill 90 days', 'Govt bond 1 year', 'Govt bond 2 year', 'Swap 2 year'], ['Unit', '%', '%', '%', '%'], ['Series Id', 'a', 'b', 'c', 'd'], [], [46336, 3.1, 3.2, 3.4, 3.6], [46337, 3.1, 3.2, 3.45, 3.6]];
  assert.deepEqual(parseRbnzRows(rows), [{ date: '2026-11-10', value: 3.4 }, { date: '2026-11-11', value: 3.45 }]);
});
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
console.log(`yield2y: ${n} tests passed`);
