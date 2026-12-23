// node js/whoMovesFirstCore.test.mjs — Who Moves First (js/whoMovesFirstCore.js): the web draws only what the grid passes.
import assert from 'node:assert/strict';
import { leadLagGrid } from './leadLag.js';
import * as W from './whoMovesFirstCore.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// a real grid from the desk's own function: six seeded markets, one built to follow another a day later
function realGrid() {
  let s = 11; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const n = 1500, ids = ['EURUSD', 'GBPUSD', 'EURGBP', 'GOLD', 'NQ', 'WTI'], rets = Object.fromEntries(ids.map(id => [id, []]));
  for (let t = 0; t < n; t++) {
    for (const id of ids) rets[id].push(gauss() * 0.006);
    if (t > 0) rets.GOLD[t] += 0.35 * rets.NQ[t - 1];   // NQ leads GOLD by one day, by construction
  }
  const series = {}, d0 = Date.parse('2019-01-01T00:00:00Z');
  for (const id of ids) {
    let px = 100; const closes = [{ date: new Date(d0).toISOString().slice(0, 10), value: px }];
    rets[id].forEach((r, t) => { px *= Math.exp(r); closes.push({ date: new Date(d0 + (t + 1) * 864e5).toISOString().slice(0, 10), value: px }); });
    series[id] = { label: id === 'EURUSD' ? 'EUR/USD' : id, closes };
  }
  return { ok: true, fetchedAt: '2026-12-22T08:00:00.000Z', source: 'test', errors: {}, ...leadLagGrid(series) };
}
const grid = realGrid(), gr = W.graph(grid);

check('fixture: the desk grid finds the built-in lead and rejects most pairs', () => {
  assert.equal(grid.tested, 30);
  assert.ok(grid.leads.some(x => x.lead === 'NQ' && x.follow === 'GOLD' && x.k === 1));
  assert.ok(grid.near.length > 0, 'the fixture needs failing pairs to prove they are not drawn');
});

check('only passing pairs become edges', () => {
  assert.equal(gr.passed, gr.edges.length);
  assert.deepEqual(gr.edges.map(e => e.id).sort(), [...grid.leadKeys].sort());
  assert.ok(gr.edges.length < grid.tested);
  for (const x of grid.near) assert.ok(!gr.edges.some(e => e.id === `${x.lead}>${x.follow}`), `${x.lead}>${x.follow} failed the grid's test but was drawn`);
  // a pair slipped into leads without the grid's pass mark is not drawn; nor is one that only survived BH
  const forged = { ...grid, leads: [...grid.leads, { ...grid.near[0], isLead: false, survivedBH: true }, { ...grid.near[1], isLead: undefined }, { lead: 'NQ', follow: 'NOPE', k: 1, r: 0.2, isLead: true }, { lead: 'NQ', follow: 'NQ', k: 1, r: 0.2, isLead: true }, null] };
  assert.deepEqual(W.graph(forged).edges.map(e => e.id), gr.edges.map(e => e.id));
  assert.equal(W.graph({ ...grid, leads: [...grid.leads, ...grid.leads] }).edges.length, gr.edges.length, 'duplicates are drawn once');
});

check('edges carry the grid\'s own numbers, unchanged', () => {
  for (const e of gr.edges) {
    const x = grid.leads.find(l => l.lead === e.from && l.follow === e.to);
    assert.equal(e.r, x.r); assert.equal(e.lag, x.k); assert.equal(e.n, x.n); assert.equal(e.p, x.p); assert.equal(e.sameDay, x.sameDay);
    assert.deepEqual(e.halves, x.halves);
    assert.equal(e.sign, Math.sign(x.r)); assert.equal(e.label, `${x.k}d`);
    assert.ok(e.width >= W.LAYOUT_DEFAULTS.minWidth && e.width <= W.LAYOUT_DEFAULTS.maxWidth);
  }
  const mk = r => W.graph({ ids: ['A', 'B'], leads: [{ lead: 'A', follow: 'B', k: 2, r, isLead: true }] }).edges[0];
  assert.ok(mk(0.2).width > mk(0.05).width, 'a larger |r| draws wider');
  assert.equal(mk(-0.2).width, mk(0.2).width); assert.equal(mk(-0.2).sign, -1);
  const blank = mk(null); assert.equal(blank.r, null); assert.equal(blank.sign, 0); assert.equal(blank.n, null);
});

check('an empty grid gives an empty graph without errors', () => {
  for (const g of [null, undefined, {}, { ids: [], leads: [] }, { ok: false, error: 'x' }, 'nope', 7]) {
    const e = W.graph(g);
    assert.deepEqual(e.nodes, []); assert.deepEqual(e.edges, []); assert.equal(e.passed, 0);
    assert.deepEqual(W.nodeSummary(e, 'EURUSD'), { node: null, leads: [], ledBy: [] });
  }
  // the likely live case: markets tested, nothing passes
  const none = W.graph({ ...grid, leads: [], leadKeys: [] });
  assert.equal(none.nodes.length, 6); assert.equal(none.edges.length, 0); assert.equal(none.passed, 0); assert.equal(none.tested, 30);
  assert.ok(none.nodes.every(n => n.leads === 0 && n.ledBy === 0));
});

check('node positions are deterministic, on the circle, and grouped by class', () => {
  const again = W.graph(JSON.parse(JSON.stringify(grid)));
  assert.deepEqual(again.nodes, gr.nodes); assert.deepEqual(again.edges, gr.edges);
  const { cx, cy, radius } = gr.layout;
  for (const n of gr.nodes) assert.ok(Math.abs(Math.hypot(n.x - cx, n.y - cy) - radius) < 0.02, `${n.id} is off the circle`);
  assert.equal(new Set(gr.nodes.map(n => `${n.x},${n.y}`)).size, gr.nodes.length, 'two markets share a spot');
  assert.ok(gr.nodes.every((n, i) => !i || n.angle > gr.nodes[i - 1].angle));
  const order = gr.nodes.map(n => n.cls), keys = W.CLASSES.map(c => c.key);
  assert.ok(order.every((c, i) => !i || keys.indexOf(c) >= keys.indexOf(order[i - 1])), 'classes are not contiguous');
  assert.equal(gr.nodes.find(n => n.id === 'EURUSD').label, 'EUR/USD');
  // the order of the grid's leads list does not move a node
  assert.deepEqual(W.graph({ ...grid, leads: [...grid.leads].reverse() }).nodes, gr.nodes);
  const moved = W.graph(grid, { cx: 100, cy: 100, radius: 50 });
  assert.ok(moved.nodes.every(n => Math.abs(Math.hypot(n.x - 100, n.y - 100) - 50) < 0.02));
});

check('classes', () => {
  const want = { EURUSD: 'fx-usd', USDJPY: 'fx-usd', EURGBP: 'fx-cross', CHFJPY: 'fx-cross', EURNOK: 'fx-nordic', USDSEK: 'fx-nordic', NQ: 'index', UK100: 'index', GOLD: 'metal', COPPER: 'metal', WTI: 'energy', NATGAS: 'energy', BTC: 'other', '': 'other' };
  for (const [id, c] of Object.entries(want)) assert.equal(W.classOf(id), c, id);
  assert.equal(W.classOf(null), 'other');
  assert.equal(gr.classes.reduce((s, c) => s + c.count, 0), gr.nodes.length);
});

check('nodeSummary lists who a market leads and who leads it', () => {
  const nq = W.nodeSummary(gr, 'NQ'), gold = W.nodeSummary(gr, 'GOLD');
  assert.ok(nq.leads.some(e => e.to === 'GOLD')); assert.ok(gold.ledBy.some(e => e.from === 'NQ'));
  for (const n of gr.nodes) {
    const s = W.nodeSummary(gr, n.id);
    assert.equal(s.leads.length, n.leads); assert.equal(s.ledBy.length, n.ledBy);
    assert.ok(s.leads.every(e => e.from === n.id) && s.ledBy.every(e => e.to === n.id));
  }
  assert.equal(gr.nodes.reduce((s, n) => s + n.leads, 0), gr.edges.length);
});

check('edge paths and lines', () => {
  for (const e of gr.edges) {
    const p = W.edgePath(gr, e);
    assert.match(p.d, /^M-?[\d.]+ -?[\d.]+ Q-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+$/);
    assert.ok(Number.isFinite(p.mid.x) && Number.isFinite(p.mid.y));
    assert.deepEqual(W.edgePath(gr, e), p);
  }
  const two = W.graph({ ids: ['A', 'B', 'C'], leads: [{ lead: 'A', follow: 'B', k: 1, r: 0.1, isLead: true }, { lead: 'B', follow: 'A', k: 3, r: -0.1, isLead: true }] });
  assert.ok(two.edges.every(e => e.mutual));
  assert.notEqual(W.edgePath(two, two.edges[0]).mid.x + W.edgePath(two, two.edges[0]).mid.y, W.edgePath(two, two.edges[1]).mid.x + W.edgePath(two, two.edges[1]).mid.y, 'a two-way pair should draw two separate curves');
  assert.equal(W.edgeLine(two, two.edges[0]), 'A today, B 1 day later, the same way (r +0.1)');
  assert.equal(W.edgeLine(two, two.edges[1]), 'B today, A 3 days later, the opposite way (r -0.1)');
  assert.equal(W.edgePath(two, { from: 'A', to: 'ZZ' }), null);
});

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`whoMovesFirstCore.test.mjs: ok (${gr.nodes.length} markets, ${gr.edges.length} of ${grid.tested} ordered pairs drawn)`);
