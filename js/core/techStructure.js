// js/core/techStructure.js: a TECHNICAL ENGINE (js/core/technical.js holds the frame). Question: where is price in its swings, at every size at once?
// Reads bars. Swings come from the one swing function (js/core/swings.js), at sizes set from swings the owner drew by eye (2026-12-24, plans/TECHNICAL_ENGINE_PLAN.md).
// DESCRIPTION ONLY: agreement of swing direction across sizes, and fib depth inside a swing, have both been tested without a pass (EVIDENCE below).
import { SIZES, newState, step, openLeg } from './swings.js';

export const DATASET = 'tech-structure', VERSION = 'tech-structure-1';
export const WORDS = ['up', 'mixed', 'down'], HEAD = 1, KEEP = 6;      // HEAD: the size whose word stands for the market (1 = one normal day's move)
export const SIZE_NAMES = { 0.3: 'Small', 0.5: 'Half-day', 1: 'Day', 2: 'Two-day', 4: 'Four-day' };
const iso = t => new Date(t * 1000).toISOString(), r1 = v => Math.round(v * 10) / 10;

/** up = the last confirmed high and low are both higher than the ones before; down = both lower; else mixed. null until there are two of each. */
export function structureOf(swings) {
  const H = swings.filter(s => s.side === 'high').slice(-2), L = swings.filter(s => s.side === 'low').slice(-2);
  if (H.length < 2 || L.length < 2) return null;
  const h = Math.sign(H[1].price - H[0].price), l = Math.sign(L[1].price - L[0].price);
  return h > 0 && l > 0 ? 'up' : h < 0 && l < 0 ? 'down' : 'mixed';
}

function component(size, st, price, asOf) {
  const base = { id: `s${size}`, name: `${SIZE_NAMES[size] ?? size} swings (${size} of a normal day's move)`, size, window: 'the last two confirmed highs and lows at this size', source: 'js/core/swings.js on 1-minute bars' };
  const leg = openLeg(st.z, price), word = structureOf(st.done);
  if (!leg || !word) return { ...base, held: false, value: null, state: null, why: 'fewer than two confirmed highs and lows so far' };
  const last = side => st.done.filter(s => s.side === side).at(-1), hi = last('high'), lo = last('low');
  // the running leg has already gone past the last confirmed point: the word is about to be tested, and says so instead of changing early
  const passed = leg.dir === 'up' && leg.to > hi.price ? 'last high' : leg.dir === 'down' && leg.to < lo.price ? 'last low' : null;
  return { ...base, held: true, value: leg.givenBack == null ? null : r1(leg.givenBack * 100), unit: '% of the running leg given back', state: word, asOf,
    leg: { dir: leg.dir, from: leg.from, fromAt: iso(leg.fromAt), to: leg.to, toAt: iso(leg.toAt), confirmed: false }, passed,
    swings: st.done.slice(-4).map(s => ({ side: s.side, price: s.price, at: iso(s.at), knownAt: iso(s.knownAt) })) };
}

export const ENGINE = {
  id: DATASET, version: VERSION, kind: 'bars', stateVersion: 1, name: 'Swing structure',
  question: 'Where is price in its swings, from small to large, and is each size making higher or lower highs and lows?',
  words: WORDS, evidence: [
    { id: 'mtf-structure-swing', verdict: 'underpowered' }, { id: 'dbp-without-v1', verdict: 'null' },
    { id: 'swing-retrace-m1-state', verdict: 'null' }, { id: 'swing-retrace-m1-wick', verdict: 'null' }],
  falsifier: 'A size reads up while its last confirmed high or low is below the one before, or a confirmed swing later changes its price or time.',
  windows: { sizes: SIZES, sigma: 'sd of the last 20 completed New York days, known before the day starts' },
  init: () => Object.fromEntries(SIZES.map(z => [z, { z: newState(z), done: [] }])),
  /** One closed 1-minute bar { t, h, l, c } into this market's state (changed in place). */
  step(s, bar, { sigma }) { for (const z of SIZES) { const w = step(s[z].z, bar, sigma); if (w) { s[z].done.push({ side: w.side, price: w.price, at: w.at, knownAt: w.knownAt }); if (s[z].done.length > KEEP) s[z].done.shift(); } } },
  read(s, { price, asOf }) {
    const components = SIZES.map(z => component(z, s[z], price, asOf)), head = components.find(c => c.size === HEAD), held = components.filter(c => c.held);
    const say = c => `${(SIZE_NAMES[c.size] ?? c.size).toLowerCase()} ${c.state}`;
    return { state: head?.state ?? null, components, line: held.length ? `Swings, large to small: ${[...held].reverse().map(say).join(', ')}.${head?.held ? ` The day-size move is running ${head.leg.dir} from ${head.leg.from}, ${Math.round(head.value ?? 0)}% given back.${head.passed && head.state !== head.leg.dir ? ` It has already gone past the ${head.passed}, so the day read can change once this move is confirmed.` : ''}` : ''}` : null };
  },
  problems(s, { last }) { return Object.values(s).flatMap(x => x.done).filter(w => w.knownAt > last || w.at >= w.knownAt).length ? 'a swing is dated after the newest bar' : null; },
};
