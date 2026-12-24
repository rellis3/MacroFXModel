// EXPLORATORY, descriptive: does Fed net liquidity move WITH the markets it is said to drive, often enough and reliably enough to be a link on the chain (js/macroChain.js)?
//   node scripts/fed-liquidity-chain-link/screen.mjs <drill-series.json> <folder of FRED csvs>
// Same window only. It says nothing about the next move: that was tested 2026-10-21 (net-liquidity-tailwind-spx / -nq, underpowered) and 2026-09-25 (cog-replication G1, null).
//
// FIXED BEFORE THE RUN (2026-12-24)
//   Variable    net liquidity = WALCL - WTREGEN - RRPONTSYD in $bn (js/netLiquidity.js), Wednesdays. RRP on the Wednesday, or the last print up to 5 days before.
//   Window      four weeks, Wednesday to Wednesday, both ends the same dates (20 sessions, the chain's window). Last print up to 5 days before a missing Wednesday.
//   Moved       net liquidity by $50bn or more (about 1% of it); each market by the chain's own floor.
//   Direction   liquidity up: S&P, Nasdaq, bitcoin and gold up; dollar, junk spread, VIX and repo funding down.
//   Main sample the years every other link was screened on (the drill bundle, from December 2020). Second sample: the longest FRED history before it, for the five FRED holds.
//   A LINK PASSES only if all three hold in the main sample:
//     1. both ends moved in at least 20% of windows   2. it went the textbook way in at least 60% of those
//     3. that rate beats a shift placebo (liquidity slid against the market by 13+ weeks, wrapped), Holm-corrected over the eight, at 5%
//   and the second sample, where there is one, must also be above 50%.
// CORRECTED AFTER THE CODE AUDIT (same day, results seen): Treasury cash is now WDTGAL, the Wednesday level. The first run used WTREGEN, a WEEK AVERAGE, against a Wednesday balance sheet.
//   No link's pass or fail changed. TGA=WTREGEN reruns the first version. Controls now carry the same eight-way correction, and the second sample is five series, not six.
//   Control     the same code on links the chain already trusts (junk credit -> S&P, 2-year -> dollar, dollar -> bitcoin). If those do not come out well, the screen is broken or too weak.
import fs from 'node:fs';
import { CHAIN_NODES } from '../../js/macroChain.js';
import { netLiquidityBn, netLiqUnitWarnings } from '../../js/netLiquidity.js';
const [, , drillFile, dir] = process.argv, d = JSON.parse(fs.readFileSync(drillFile, 'utf8'));
const csv = id => { const m = new Map(); for (const l of fs.readFileSync(`${dir}/${id}.csv`, 'utf8').trim().split(/\r?\n/).slice(1)) { const [a, b] = l.split(','); if (b && b !== '.') m.set(a, +b); } return m; };
const col = k => new Map(d.dates.map((x, i) => [x, d.series[k]?.[i]]).filter(p => p[1] != null).map(([a, b]) => [a, +b]));
const back = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const at = (m, iso) => { for (let k = 0; k <= 5; k++) { const v = m.get(back(iso, k)); if (Number.isFinite(v)) return v; } return null; };
const W = csv('WALCL'), T = csv(process.env.TGA ?? 'WDTGAL'), R = csv('RRPONTSYD'); const warn = netLiqUnitWarnings({ walcl: [...W.values()], tga: [...T.values()], rrp: [...R.values()] }); if (warn.length) throw new Error(warn.join('; '));
const weeks = [...W.keys()].filter(x => x >= '2003-01-01').sort(), NL = new Map(weeks.map(w => [w, netLiquidityBn(W.get(w), T.get(w), at(R, w) ?? (w < '2013-09-01' ? 0 : NaN))]).filter(p => Number.isFinite(p[1])));
const sofr = csv('SOFR'), iorb = csv('IORB'), fund = new Map([...sofr].map(([k, v]) => [k, v - at(iorb, k)]).filter(([k]) => at(iorb, k) != null));
const NODE = { ...CHAIN_NODES, nl: { unit: 'pt', floor: 50 } };
const chg = (m, k, w) => { const a = at(m, back(w, 28)), b = at(m, w); if (a == null || b == null) return null; const u = NODE[k].unit; return u === 'pct' ? (b / a - 1) * 100 : u === 'bp' ? (b - a) * 100 : b - a; };
const FROM = d.dates.find(x => x) ?? '2020-12-24', main = weeks.filter(w => back(w, 28) >= FROM), old = weeks.filter(w => w < FROM);
function rate(x, y, fx, fy, s) { let n = 0, j = 0, h = 0; for (let i = 0; i < x.length; i++) { if (x[i] == null || y[i] == null) continue; n++; if (Math.abs(x[i]) < fx || Math.abs(y[i]) < fy) continue; j++; if (Math.sign(x[i]) * Math.sign(y[i]) === s) h++; } return { n, j, judged: j / n, held: h / j }; }
const corr = (x, y) => { const p = x.map((v, i) => [v, y[i]]).filter(q => q[0] != null && q[1] != null), n = p.length, mx = p.reduce((a, q) => a + q[0], 0) / n, my = p.reduce((a, q) => a + q[1], 0) / n; let a = 0, b = 0, c = 0; for (const q of p) { a += (q[0] - mx) * (q[1] - my); b += (q[0] - mx) ** 2; c += (q[1] - my) ** 2; } return a / Math.sqrt(b * c); };
function run(from, to, s, A, B, wk, placebo = true) {
  const pairs = wk.map(w => [chg(A, from, w), chg(B, to, w), w]).filter(p => p[0] != null && p[1] != null), x = pairs.map(p => p[0]), y = pairs.map(p => p[1]); if (x.length < 100) return null;
  const fx = NODE[from].floor, fy = NODE[to].floor, r = rate(x, y, fx, fy, s), out = { link: `${from}-${to}`, first: pairs[0][2], last: pairs.at(-1)[2], ...r, corr: corr(x, y) };
  if (placebo) { const h = []; for (let k = 13; k <= x.length - 13; k++) { const q = rate(x.map((_, i) => x[(i + k) % x.length]), y, fx, fy, s); if (q.j >= 10) h.push(q.held); } h.sort((a, b) => a - b); out.placeboMean = h.reduce((a, b) => a + b, 0) / h.length; out.placebo95 = h[Math.floor(h.length * .95)]; out.p = (1 + h.filter(v => v >= r.held).length) / (1 + h.length); }
  return out;
}
const TO = { spx: 1, nq: 1, btc: 1, gold: 1, dxy: -1, hy: -1, vix: -1, funding: -1 }, S = k => (k === 'funding' ? fund : col(k === 'real' ? 'tips' : k));
const LONG = { spx: 'SP500', nq: 'NASDAQ100', btc: 'CBBTCUSD', dxy: 'DTWEXBGS', vix: 'VIXCLS' };
const res = Object.entries(TO).map(([k, s]) => ({ ...run('nl', k, s, NL, S(k), main), before: LONG[k] ? run('nl', k, s, NL, csv(LONG[k]), old, false) : null }));
const by = [...res].sort((a, b) => a.p - b.p); let run0 = 0; by.forEach((r, i) => { run0 = Math.max(run0, Math.min(1, r.p * (by.length - i))); r.holm = run0; });
for (const r of res) r.pass = { judged: r.judged >= .2, held: r.held >= .6, placebo: r.holm < .05, before: r.before ? r.before.held > .5 : null }, r.link_ok = r.pass.judged && r.pass.held && r.pass.placebo && r.pass.before !== false;
const control = [['hy', 'spx', -1], ['us2y', 'dxy', 1], ['dxy', 'btc', -1]].map(([a, b, s]) => run(a, b, s, S(a), S(b), main)).map(r => ({ ...r, holm: Math.min(1, r.p * res.length) }));
const pc = v => (v == null ? '-' : `${Math.round(v * 100)}%`);
for (const r of [...res, ...control]) console.log(r.link.padEnd(12), r.first, r.last, `n ${r.n} judged ${pc(r.judged)} (${r.j}) held ${pc(r.held)} placebo ${pc(r.placeboMean)} / 95th ${pc(r.placebo95)} p ${r.p.toFixed(3)}${r.holm != null ? ` holm ${r.holm.toFixed(3)}` : ''} r ${r.corr.toFixed(2)}`, r.before ? `| before ${r.before.first}: judged ${pc(r.before.judged)} held ${pc(r.before.held)} r ${r.before.corr.toFixed(2)}` : '', r.link_ok != null ? (r.link_ok ? 'PASS' : 'no') : 'control');
fs.writeFileSync(new URL('../../analysis/output/fed-liquidity-chain-link/results.json', import.meta.url), JSON.stringify({ study: 'fed-liquidity-chain-link', status: 'EXPLORATORY', run: '2026-12-24', deterministic: true, tga: process.env.TGA ?? 'WDTGAL', links: res, control }, null, 1));
