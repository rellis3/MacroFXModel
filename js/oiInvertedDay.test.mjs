// js/oiInvertedDay.test.mjs: on the inverted futures (6J, 6C, 6S) the near-dated "day" level set and the per-expiry table name calls and puts in PAIR terms,
// as the primary book does. Until 2026-12-29 they kept the contract's labels: a USD/JPY "put wall" above the price was really USD/JPY calls.
//   node js/oiInvertedDay.test.mjs
import { buildOIEntry } from './oi.js';

let fails = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  → ' + e : ''}`); if (!c) fails++; };
const quiet = async fn => { const w = console.warn, l = console.log; console.warn = console.log = () => {}; try { return await fn(); } finally { console.warn = w; console.log = l; } };

/** A QuikStrike matrix (same shape as js/oiExpiryBasis.test.mjs): cols = [{ und, px, code, dte }]. */
const matrix = (cols, strikes, oi) => [...cols.flatMap((c, i) => (i ? [] : ['\t' + c.und])), ...cols.slice(1).map((c, i) => `${cols[i].px}\t${c.und}`), String(cols.at(-1).px),
  ...cols.map((c, i) => (i ? `${cols[i - 1].dte} DTE\t${c.code}` : `STRIKE\t${c.code}`)), `${cols.at(-1).dte} DTE`, '\t' + cols.map(() => 'C\tP').join('\t'),
  ...strikes.map(k => k + '\t' + cols.map((_, e) => oi(k, e).join('\t')).join('\t'))].join('\n');

// 6J strikes 0.00600 … 0.00636 (USD/JPY 166.7 … 157.2); the future at 0.00615 = 162.60, spot 162.70 → basis −0.10
const K = Array.from({ length: 19 }, (_, i) => +(0.0060 + i * 0.00002).toFixed(5));
const cols = [{ und: '6JH7', px: 0.00615, code: 'TJ5Z6', dte: 1 }, { und: '6JH7', px: 0.00615, code: 'JPUF7', dte: 10 }];
// day column: 6J PUTS at 0.00612 (= USD/JPY 163.4, above the price: they are USD/JPY calls) · 6J CALLS at 0.00620 (= 161.3, below the price: USD/JPY puts)
// monthly: big and near the money, so it is the primary expiry and the day column is the "day" set
const oi = (k, e) => (e === 0 ? (k === 0.00612 ? [0, 444] : k === 0.0062 ? [400, 0] : [0, 0]) : (k === 0.0061 ? [200, 5200] : k === 0.00622 ? [4800, 300] : [600, 600]));
const build = swapCP => quiet(() => buildOIEntry({ pair: 'USD/JPY', rawOI: matrix(cols, K, oi), spotRaw: 162.70, futuresRaw: 0.00615, manualFutures: true, skipLiveQuote: true, minOI: 1, swapCP }));

const { inst } = await build(undefined);
const d = inst.dayExpiry, pe = inst.perExpiry.find(e => e.dte === 1);
ok('the monthly is the primary book and the 1-day column is the day set', inst.dte === 10 && d?.dte === 1, `${inst.dte} / ${d?.dte}`);
ok('primary (already in pair terms): call wall above the price, put wall below', inst.callWall > inst.spot && inst.putWall < inst.spot, `${inst.callWall} / ${inst.putWall}`);
ok('day set: the 444 lots above the price are the CALL wall', d.callWall > inst.spot && Math.abs(d.callWall - (1 / 0.00612 - inst.basis)) < 1e-6 && d.callWalls[0].oi === 444, `${d.callWall}`);
ok('day set: the 400 lots below the price are the PUT wall', d.putWall < inst.spot && Math.abs(d.putWall - (1 / 0.0062 - inst.basis)) < 1e-6 && d.putWalls[0].oi === 400, `${d.putWall}`);
ok('per-expiry table: the same two walls, named the same way', pe.callWall === d.callWall && pe.putWall === d.putWall, JSON.stringify(pe));
ok('day max pain is not outside its two walls', d.maxPain >= d.putWall && d.maxPain <= d.callWall, `${d.maxPain}`);
const row = k => d.gexProfile.find(r => Math.abs(r.strike - (1 / k - inst.basis)) < 1e-6);
ok('day profile: the strike above the price is call gamma (net > 0), the one below put gamma (net < 0)', row(0.00612).netGex > 0 && row(0.0062).netGex < 0);

const off = (await build(false)).inst;   // the per-pair switch still turns the flip off, for the whole entry
ok('swapCP false: the day set and the per-expiry table keep the contract\'s labels, as the primary does', off.cpSwapped === false && off.dayExpiry.callWall < off.spot && off.dayExpiry.putWall > off.spot && off.perExpiry.find(e => e.dte === 1).putWall > off.spot);
ok('the day net-gamma sign follows the labels', Math.sign(off.dayExpiry.exposures.gex) === -Math.sign(d.exposures.gex) && d.exposures.gex !== 0);

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
