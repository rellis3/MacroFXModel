#!/usr/bin/env node
// node scripts/vwap-return-ten-markets/run.mjs MARKET ...  : measure the named markets, one JSON each (run several at once, one process a market)
// node scripts/vwap-return-ten-markets/run.mjs --judge     : apply the registered verdict once all fourteen are measured
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as C from './core.mjs'; import { load } from './fetch.mjs';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../analysis/output/vwap-return-ten-markets'), file = k => path.join(OUT, `${k}.json`), day = s => new Date(s * 1000).toISOString().slice(0, 10), pc = v => (v == null ? '-' : (v * 100).toFixed(1)); fs.mkdirSync(OUT, { recursive: true });
if (process.argv[2] !== '--judge') { for (const k of process.argv.slice(2)) { const p = load(k); if (day(p.times[p.n - 1]) > '2026-08-21') throw new Error(`${k}: bars past the lockbox cut`); const m = C.measure(p); fs.writeFileSync(file(k), JSON.stringify({ market: k, bars: p.n, ...m, first: day(m.first), last: day(m.last) }, null, 1)); console.log(k, `real ${pc(m.rate)} control ${pc(m.control)} excess ${pc(m.q1.value)} [${pc(m.q1.lo)}, ${pc(m.q1.hi)}]`); } }
else {
  const read = ks => Object.fromEntries(ks.map(k => [k, JSON.parse(fs.readFileSync(file(k), 'utf8'))])), ten = read(C.TEN), four = read(C.FOUR), J = C.judge(ten);
  const recheck = Object.fromEntries(Object.entries(four).map(([k, m]) => [k, { rate: m.rate, control: m.control, excess: m.q1.value, lo: m.q1.lo, hi: m.q1.hi, keepsLine: m.q1.value >= C.BAR && m.q1.lo > 0 }]));
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ id: 'vwap-return-ten-markets', seed: C.SEED, copies: C.COPIES, B: C.B, block: C.BLOCK, bar: C.BAR, sample: { from: Object.values(ten).map(m => m.first).sort()[0], to: Object.values(ten).map(m => m.last).sort().at(-1) }, verdict: J.q1.verdict, verdictNy: J.q2.verdict, judged: J, markets: ten, recheck }, null, 1));
  console.log(`Q1 ${J.q1.verdict} (${J.q1.passes} of ${J.q1.of} pass)   Q2 ${J.q2.verdict} (${J.q2.passes} of ${J.q2.of})`); for (const k of C.TEN) { const m = ten[k], j = J.markets[k]; console.log(k.padEnd(8), `n ${m.n}`, `real ${pc(m.rate)} control ${pc(m.control)} excess ${pc(m.q1.value)} [${pc(m.q1.lo)}, ${pc(m.q1.hi)}] halves ${m.q1.halves.map(pc)} MDE ${pc(m.q1.mde)} ->`, j.q1.word, `| NY ${pc(m.ny)} vs ${pc(m.rest)}, gap less control ${pc(m.q2.value)} [${pc(m.q2.lo)}, ${pc(m.q2.hi)}] ->`, j.q2.word); }
  for (const [k, r] of Object.entries(recheck)) console.log(k.padEnd(8), `re-check: real ${pc(r.rate)} control ${pc(r.control)} excess ${pc(r.excess)} [${pc(r.lo)}, ${pc(r.hi)}]`, r.keepsLine ? 'line stays' : 'LINE GOES');
}
