// Scores forge/SWING_BOOK_INDEX_INPUTS_PREREG.md: index calls (US500, NAS100, US30, US2000), mean sigma per trade, block bootstrap over 20-night blocks.
import fs from 'node:fs';
const T = JSON.parse(fs.readFileSync(new URL('./trades_2005_2009.json', import.meta.url))).filter(t => ['US500', 'NAS100', 'US30', 'US2000'].includes(t.asset));
let s = 20261206; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const nights = [...new Set(T.map(t => t.entryDate))].sort(), blk = new Map(nights.map((d, i) => [d, Math.floor(i / 20)]));
const blocks = []; for (const t of T) (blocks[blk.get(t.entryDate)] ??= []).push(t.pnlSigma);
const B = blocks.filter(Boolean), mean = v => v.reduce((a, x) => a + x, 0) / v.length, all = T.map(t => t.pnlSigma);
const boots = []; for (let k = 0; k < 10000; k++) { const v = []; for (let j = 0; j < B.length; j++) v.push(...B[Math.floor(rnd() * B.length)]); boots.push(mean(v)); }
boots.sort((a, b) => a - b);
const by = Object.fromEntries(['US500', 'NAS100', 'US30', 'US2000'].map(a => { const v = T.filter(t => t.asset === a).map(t => t.pnlSigma); return [a, v.length ? { n: v.length, mean: +mean(v).toFixed(3) } : { n: 0 }]; }));
const m = mean(all), lo = boots[249], hi = boots[9749];
const verdict = T.length < 300 ? 'UNDERPOWERED' : lo > 0 && by.US500.mean > 0 && by.NAS100.mean > 0 ? 'VALIDATED' : 'NULL';
const out = { n: T.length, meanSigma: +m.toFixed(3), ci95: [+lo.toFixed(3), +hi.toFixed(3)], byAsset: by, blocks: B.length, verdict };
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
