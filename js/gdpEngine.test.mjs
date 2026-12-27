// Synthetic tests for gdpEngine.js. No network.
//   node js/gdpEngine.test.mjs
import { GDP_UNIVERSE, GDP_FROM_LEVEL, qoqFromLevel, toSeries, latestZScore, gdpScore } from './gdpEngine.js';

let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };

console.log('[toSeries]');
{
  const m = new Map([['2024-01-01', 0.5], ['2023-10-01', 0.3]]);
  ok('sorted ascending', toSeries(m)[0].date === '2023-10-01');
}

console.log('[gdpScore — steady growth reads neutral-to-positive, not accelerating]');
{
  // 20 quarters of a steady, unremarkable 0.4% QoQ print.
  const m = new Map();
  for (let i = 0; i < 20; i++) m.set(`q${String(i).padStart(2, '0')}`, 0.4);
  const r = gdpScore(m);
  ok('latestGrowth is 0.4', r.latestGrowth === 0.4);
  ok('flat/steady print -> z near 0 (nothing unusual vs its own history)', Math.abs(r.z) < 0.5, r.z);
  ok('no recession flag on positive growth', r.recessionFlag === false);
}

console.log('[gdpScore — acceleration reads positive]');
{
  // 19 quarters flat at 0.3%, then a clear step-up to 1.2%.
  const m = new Map();
  for (let i = 0; i < 19; i++) m.set(`q${String(i).padStart(2, '0')}`, 0.3);
  m.set('q19', 1.2);
  const r = gdpScore(m);
  ok('latest print is the step-up (1.2)', r.latestGrowth === 1.2);
  ok('z is strongly positive (unusual acceleration vs recent history)', r.z > 2, r.z);
  ok('score saturates toward +1', r.score > 0.8, r.score);
}

console.log('[gdpScore — two consecutive negative quarters flags technical recession]');
{
  const m = new Map();
  for (let i = 0; i < 18; i++) m.set(`q${String(i).padStart(2, '0')}`, 0.3);
  m.set('q18', -0.2);
  m.set('q19', -0.4);
  const r = gdpScore(m);
  ok('recessionFlag is true', r.recessionFlag === true);
  ok('z reads negative (contraction vs recent growth norm)', r.z < 0, r.z);
}
{
  // One negative quarter alone is NOT a technical recession.
  const m = new Map();
  for (let i = 0; i < 18; i++) m.set(`q${String(i).padStart(2, '0')}`, 0.3);
  m.set('q18', 0.5);
  m.set('q19', -0.2);
  const r = gdpScore(m);
  ok('single negative quarter -> recessionFlag stays false', r.recessionFlag === false);
}

console.log('[gdpScore — too little history]');
{
  const m = new Map([['q0', 0.4], ['q1', 0.3]]);
  const r = gdpScore(m);
  ok('short series -> null score, not a crash', r.score === null && r.recessionFlag === false);
  ok('still reports the latest raw value', r.latestGrowth === 0.3);
}

console.log('[gdpScore — rounds long floating-point tails (live report: 0.518254492928838%)]');
{
  const m = new Map();
  for (let i = 0; i < 8; i++) m.set(`q${String(i).padStart(2, '0')}`, 0.3);
  m.set('q08', 0.518254492928838);
  const r = gdpScore(m);
  ok('latestGrowth rounds to 2dp', r.latestGrowth === 0.52, r.latestGrowth);
}

console.log('[gdpScore — score field itself is rounded, not just latestGrowth (live report: +0.9560000000000001 etc. in the Macro Scorecard breakdown)]');
{
  // A mid-range, non-saturating z (0.55) still leaves a float tail after
  // /2.5 (0.55/2.5 -> 0.22000000000000003) — zToScore must round its own
  // output, not just rely on latestZScore's z already being rounded.
  const m = new Map();
  for (let i = 0; i < 19; i++) m.set(`q${String(i).padStart(2, '0')}`, i % 2 === 0 ? 1.05 : 0.95);
  m.set('q19', 1.03);
  const r = gdpScore(m);
  ok('score has no floating-point tail', r.score === +r.score.toFixed(2), r.score);
}

console.log('[GDP_UNIVERSE sanity]');
{
  ok('covers all 8 currencies', ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'].every(c => GDP_UNIVERSE[c]));
  ok('every series is the OECD Q657S family or a real-GDP level turned into the same q/q unit (genuinely comparable across currencies)', Object.entries(GDP_UNIVERSE).every(([c, s]) => /^NAEXKP01[A-Z]{2}Q657S$/.test(s) || GDP_FROM_LEVEL[c] === s));
  ok('the euro reads the euro area, not Germany (owner, 2026-12-27), from Eurostat\'s level', GDP_UNIVERSE.EUR === 'CLVMEURSCAB1GQEA19' && GDP_FROM_LEVEL.EUR === GDP_UNIVERSE.EUR && !/DE/.test(GDP_UNIVERSE.EUR));
  { const lvl = new Map([['2026-01-01', 2904642.5], ['2026-04-01', 2923738.4], ['2026-07-01', 2934990.9]]), q = qoqFromLevel(lvl);
    ok('euro area 2026 Q3 from the level: +0.38% on the quarter', Math.abs(q.get('2026-07-01') - 0.3849) < 0.001, q.get('2026-07-01')); }
  ok('USD reads BEA GDPC1 and converts the level to the same q/q unit', GDP_UNIVERSE.USD === 'GDPC1' && GDP_FROM_LEVEL.USD === 'GDPC1');
}

console.log('[qoqFromLevel — USD q/q from BEA GDPC1, same unit as the OECD Q657S series (validation 2026-12-11)]');
{
  // FRED GDPC1 (2026-12-12) and NAEXKP01USQ657S: the OECD copy still held the advance estimate for 2026 Q3 (0.832)
  const lvl = new Map([['2025-04-01', 23884.563], ['2025-07-01', 24112.966], ['2025-10-01', 24125.479], ['2026-01-01', 24274.383], ['2026-04-01', 24408.011], ['2026-07-01', 24665.201]]);
  const q = qoqFromLevel(lvl), oecd = { '2025-07-01': 0.956278747909711, '2025-10-01': 0.051893242830348, '2026-01-01': 0.617206398264192, '2026-04-01': 0.550489789997766 };
  ok('first quarter has no previous: no point', !q.has('2025-04-01'));
  ok('2025 Q3 to 2026 Q2 equal the OECD series to 3 dp', Object.entries(oecd).every(([d, v]) => Math.abs(q.get(d) - v) < 0.0015), JSON.stringify([...q]));
  ok('2026 Q3 is BEA second estimate 1.05% (not the stale 0.83%)', Math.abs(q.get('2026-07-01') - 1.054) < 0.001, q.get('2026-07-01'));
  const gap = qoqFromLevel(new Map([['2025-01-01', 100], ['2025-07-01', 102]]));
  ok('a missing quarter gives no point (no half-year change as a quarter)', gap.size === 0);
}

if (failures) { console.error(`\n${failures} FAILURE(S)`); process.exit(1); }
console.log('\nAll gdpEngine tests passed.');
