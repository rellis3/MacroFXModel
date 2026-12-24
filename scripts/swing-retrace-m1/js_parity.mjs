// Called by js_parity.py: runs js/core/swings.js on one market's raw bars (float64 columns t,h,l,c) and prints every swing.
import fs from 'node:fs'; import { newState, step, tradingDay, dailySigmas } from '../../js/core/swings.js';
const [,, file, out, sizes, mins] = process.argv, b = fs.readFileSync(file), a = new Float64Array(b.buffer, b.byteOffset, b.length / 8), n = a.length / 4, M = +mins;
const T = a.subarray(0, n), H = a.subarray(n, 2*n), L = a.subarray(2*n, 3*n), C = a.subarray(3*n), days = [], D = new Int32Array(n);
for (let i = 0, h0 = -1, d = 0; i < n; i++) { const h = Math.floor(T[i] / 3600); if (h !== h0) { h0 = h; d = tradingDay(T[i]); } D[i] = d; const q = days.at(-1); if (q && q.day === d) { q.n++; q.close = C[i]; } else days.push({ day: d, n: 1, close: C[i] }); }
const sig = dailySigmas(days), S = sizes.split(',').map(Number), st = S.map(newState), res = S.map(() => []); let depth = 0;
const run = bar => { const sg = sig.get(tradingDay(bar.t)); st.forEach((s, k) => { const w = step(s, bar, sg); if (w) res[k].push([w.at, w.price, w.side === 'high' ? 1 : -1, w.knownAt]); depth = Math.max(depth, s.chain.length); }); };
if (M === 1) for (let i = 0; i < n; i++) run({ t: T[i], h: H[i], l: L[i], c: C[i] });
else { let q = null; for (let i = 0; i < n; i++) { const k = T[i] - T[i] % (M*60); if (!q || q.t !== k) { if (q) run(q); q = { t: k, h: H[i], l: L[i], c: C[i] }; } else { q.h = Math.max(q.h, H[i]); q.l = Math.min(q.l, L[i]); q.c = C[i]; } } run(q); }
fs.writeFileSync(out, JSON.stringify({ res, sig: [...sig], depth }));
