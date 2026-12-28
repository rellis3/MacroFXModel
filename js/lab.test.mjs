// The Analyst's Lab: every answer re-derived from the CSVs here, on code that shares nothing with education/tools/build_lab.py.   node js/lab.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const T = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theory-lab');
let bad = 0;
const ok = (n, c, e = '') => { if (!c) { bad++; console.log(`  ✗ FAIL ${n} ${e}`); } };
const csv = n => fs.readFileSync(path.join(T, 'lab', n + '.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
const ser = n => csv(n).filter(r => r[1] !== '').map(r => [r[0], +r[1]]);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const corr = (a, b) => { const p = mean(a), q = mean(b); return a.reduce((s, x, i) => s + (x - p) * (b[i] - q), 0) / ((a.length - 1) * sd(a) * sd(b)); };
const Y = Math.sqrt(252), A = {};
const e = ser('eurusd'), r = e.map((x, i) => (i ? Math.log(x[1] / e[i - 1][1]) : null));
A[1] = { n: csv('eurusd').filter(x => x[0].startsWith('2024') && x[1] !== '').length };
const pct = i => e[i][1] / e[i - 1][1] - 1;
let b = 1; for (let i = 2; i < e.length; i++) if (Math.abs(pct(i)) > Math.abs(pct(b))) b = i;
A[2] = { pct: pct(b) * 100, date: e[b][0] };
A[3] = { vol: sd(r.filter((_, i) => e[i][0].startsWith('2022'))) * Y * 100 };
const y = ser('us10y'), last = yr => y.filter(x => x[0].startsWith(yr)).at(-1)[1];
A[4] = { bp: (last('2022') - last('2021')) * 100 };
let pk = [0, '']; for (let i = 20; i < e.length; i++) { const v = sd(r.slice(i - 19, i + 1)) * Y * 100; if (v > pk[0]) pk = [v, e[i][0]]; }
A[5] = { peak: pk[0], date: pk[1] };
const ym = new Map(y), J = ser('usdjpy').filter(x => x[0] >= '2022' && x[0] < '2024' && ym.has(x[0])).map(x => [x[1], ym.get(x[0])]);
A[6] = { lev: corr(J.map(x => x[0]), J.map(x => x[1])), chg: corr(J.slice(1).map((x, i) => Math.log(x[0] / J[i][0])), J.slice(1).map((x, i) => x[1] - J[i][1])) };
const w = csv('yen_positions').filter(x => x[0] <= '2024-07-02').slice(-156).map(x => x[1] - x[2]);
A[7] = { z: (w.at(-1) - mean(w)) / sd(w) };
const rule = L => { const o = []; for (let i = L + 1; i < e.length; i++) o.push([e[i][0], Math.sign(e[i - 1][1] - e[i - 1 - L][1]), r[i]]); return o; };
const R = rule(20);
A[8] = { bp: mean(R.map(x => x[1] * x[2])) * 1e4 };
const net = R.map((x, i) => x[1] * x[2] - (i ? Math.abs(x[1] - R[i - 1][1]) : 0) * 0.00005);
A[9] = { net: mean(net) * 1e4, t: mean(net) / (sd(net) / Math.sqrt(net.length)) };
const sharpe = a => mean(a) / sd(a) * Y;
const split = L => { const q = rule(L).map(x => [x[0], x[1] * x[2]]); return [sharpe(q.filter(x => x[0] < '2015').map(x => x[1])), sharpe(q.filter(x => x[0] >= '2015').map(x => x[1]))]; };
const tab = [5, 10, 20, 60, 120, 250].map(L => [L, ...split(L)]).sort((p, q) => q[1] - p[1]);
A[10] = { best: tab[0][0], later: tab[0][2] };

const g = vm.createContext({}); vm.runInContext('var window = globalThis;', g);
for (const f of ['lab-key.js', 'lab.js']) vm.runInContext(fs.readFileSync(path.join(T, 'assets', f), 'utf8'), g);
const X = g.TL_LAB || [];
ok('ten exercises', X.length === 10);
ok('all three levels', new Set(X.map(x => x.level)).size === 3);
for (const x of X) {
  for (const f of x.fields) {
    const got = A[x.id][f.k];
    ok(`exercise ${x.id} ${f.k}`, f.d ? got === f.d : Math.abs(got - f.v) <= Math.max(f.tol / 4, 1e-6), `here ${got}, key ${f.d ?? f.v}`);
    for (const n of f.near || []) ok(`exercise ${x.id} ${f.k}: a known wrong answer never overlaps the right one`, Math.abs(n.v - f.v) > n.tol + f.tol, `${n.v} vs ${f.v}`);
  }
  ok(`exercise ${x.id}: its lesson exists`, fs.existsSync(path.join(T, 'lessons', x.lesson + '.html')), x.lesson);
  for (const f of x.files) ok(`exercise ${x.id}: ${f}.csv exists`, fs.existsSync(path.join(T, 'lab', f + '.csv')));
}
console.log(bad ? `\n${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
