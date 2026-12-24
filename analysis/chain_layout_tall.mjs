// The Helix Letter's placements of the chain chips (4 columns for a phone; COLS=6 ROWS=6 for a wide page): the same scorer as js/chainLayout.js, simulated annealing with free slots. Seeded.
//   node analysis/chain_layout_tall.mjs            -> prints the best found for CHAIN_LAYOUT_TALL (or CHAIN_LAYOUT_PAGE) in js/macroChain.js
import { CHAIN_LINKS, CHAIN_NODES } from '../js/macroChain.js';
import { layoutScore } from '../js/chainLayout.js';
const COLS = Number(process.env.COLS ?? 4), ROWS = Number(process.env.ROWS ?? 10), keys = Object.keys(CHAIN_NODES), links = CHAIN_LINKS.map(l => l.id.split('-'));
const cost = pos => { const s = layoutScore(pos, links); return 10 * s.cross + 8 * s.hidden + 0.6 * s.len; };
const rng = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
let best = null;
for (let rs = 0; rs < Number(process.env.RESTARTS ?? 12); rs++) {
  const r = rng(Number(process.env.SEED ?? 700) + rs), cells = Array.from({ length: COLS * ROWS }, (_, i) => keys[i] ?? null);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const posOf = () => Object.fromEntries(cells.map((k, i) => [k, [i % COLS, Math.floor(i / COLS)]]).filter(([k]) => k));
  let cur = cost(posOf()); const N = Number(process.env.STEPS ?? 25000);
  for (let i = 0; i < N; i++) {
    const T = 12 * (1 - i / N) + 0.05, a = Math.floor(r() * cells.length), b = Math.floor(r() * cells.length); if (a === b || (!cells[a] && !cells[b])) continue;
    [cells[a], cells[b]] = [cells[b], cells[a]]; const c = cost(posOf());
    if (c <= cur || r() < Math.exp((cur - c) / T)) cur = c; else [cells[a], cells[b]] = [cells[b], cells[a]];
  }
  if (!best || cur < best.c) { best = { c: cur, pos: posOf() }; }
}
console.log(JSON.stringify(layoutScore(best.pos, links)), keys.length, 'chips');
const g = Array.from({ length: ROWS }, () => Array(COLS).fill('.')); for (const [k, [c, r]] of Object.entries(best.pos)) g[r][c] = k; console.log(g.map(x => x.map(y => y.padEnd(9)).join('')).join('\n')); console.log(JSON.stringify(best.pos));
