// Exploratory impact check (owner yes 2026-12-27): the range-line bot's confluence gate with and without fibs counted.
// Its own analyser, policy freeze and held-position exit, per market. node scripts/fib-gate-ab/run.mjs PAIR...  -> one JSON line per market.
import { recordsForPair, runHeldPosition } from '../../js/rangeLineAnalyser.js';
import { extractTouches, buildPolicy, pnlHeld, costForPair, DEFAULT_SLIP_PCT } from '../../js/perLineStrategy.js';
import { loadM1ForPairLocal } from '../../js/localM1Loader.js';
import { pipSize as pipSizeOf } from '../../js/instrumentRegistry.js';
const IDX = ['nq', 'spx500', 'de30', 'us30', 'us2000'];
const NOFIB = ['pivots', 'prior_hilo', 'volume_profile', 'swing_sr', 'round_number', 'vwap'];
const NEAR = process.argv.includes('--near');   // --near: every touch is the first whose bar opens on the near side, so no impossible fill and no lost later touch
for (const pair of process.argv.slice(2).filter(x => x !== '--near')) {
  const packed = await loadM1ForPairLocal(pair), ac = pair === 'gold' ? 'commodity' : IDX.includes(pair) ? 'index' : 'fx';
  let pip = 0; try { pip = pipSizeOf(pair) || 0; } catch {}
  const run = conf => extractTouches(recordsForPair(packed, ac, { sources: ['asia', 'monday'], boundaryHour: 'Europe/London', asiaHrs: 6, pip, nearSideOnly: NEAR, confluence: { enabled: true, ...conf } }), { conditions: [] });
  const A = run({ countFibs: true }), B = run({ sources: NOFIB, fib15: false });
  if (A.length !== B.length || A.some((t, i) => t.cell !== B[i].cell || t.date !== B[i].date)) throw new Error('touch lists differ ' + pair);
  const ds = A.map(t => t.date).sort(), split = ds[Math.floor(ds.length * .6)];
  // Fillable = the touch minute opened on the near side of the line. The analyser also counts a line price had ALREADY passed when the range became known,
  // and fills it at the line: a price nobody could get.
  const at = new Map(); for (let i = 0; i < packed.n; i++) at.set(packed.times[i], i);
  const real = t => { const i = at.get(t.fillTime); if (i == null) throw new Error('no touch bar'); return t.side === 'up' ? packed.opens[i] <= t.level * (1 + 1e-6) : packed.opens[i] >= t.level * (1 - 1e-6); };
  const cost = costForPair(pair, ac), slip = DEFAULT_SLIP_PCT[ac], policy = buildPolicy(A.filter(t => t.date < split), { minN: 50, marginPct: 0, costPct: cost, slipPct: slip });
  const rk = b => b === '3·multi' ? 2 : b === '2·single' ? 1 : 0;
  const book = (T, f) => { const c = runHeldPosition({ [pair]: T.filter(f) }, { policy, splitDate: split, costByPair: { [pair]: cost }, slipByPair: { [pair]: slip } })?.chand; return { n: c?.trades ?? 0, exp: c?.expectancy ?? 0, sh: c?.sharpe ?? null }; };
  const ix = new Map(A.map((t, i) => [t, i])), okA = t => rk(t.confluence) >= 2, okB = t => rk(B[ix.get(t)].confluence) >= 2;
  const oos = A.filter(t => t.date >= split && policy[t.cell] && policy[t.cell].decision !== 'skip');
  // The same again with the policy itself learned from fillable trades only (h2*), and priced as the live bot trades: the held-position exit learned and scored alike.
  const pol2 = buildPolicy(A.filter(t => t.date < split && real(t)), { minN: 50, marginPct: 0, costPct: cost, slipPct: slip }), pol3 = buildPolicy(A.filter(t => t.date < split && real(t)), { minN: 50, marginPct: 0, costPct: cost, slipPct: slip, pricer: (t, d, o) => pnlHeld(t, d, o) ?? 0 });
  const book2 = (p, f, m = 1) => { const c = runHeldPosition({ [pair]: A.filter(t => real(t) && f(t)) }, { policy: p, splitDate: split, costByPair: { [pair]: cost * m }, slipByPair: { [pair]: slip * m } })?.chand; return { cells: Object.values(p).filter(x => x.decision !== 'skip').length, n: c?.trades ?? 0, exp: c?.expectancy ?? 0, sh: c?.sharpe ?? null }; };
  console.log(JSON.stringify({ pair, from: ds[0], split, to: ds.at(-1), oos: oos.length, passFib: oos.filter(okA).length, passNoFib: oos.filter(okB).length, all: book(A, () => true), withFib: book(A, okA), noFib: book(A, okB), onlyFib: book(A, t => okA(t) && !okB(t)), fillable: +(oos.filter(real).length / oos.length).toFixed(3), hAll: book(A, real), hWithFib: book(A, t => real(t) && okA(t)), hNoFib: book(A, t => real(t) && okB(t)), hOnlyFib: book(A, t => real(t) && okA(t) && !okB(t)), h2: book2(pol2, () => true), h2WithFib: book2(pol2, okA), h2NoFib: book2(pol2, okB), h3: book2(pol3, () => true), h3WithFib: book2(pol3, okA), h3NoFib: book2(pol3, okB), h3Gross: book2(pol3, () => true, 0) }));
}
