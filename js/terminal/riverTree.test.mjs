// Tests for js/terminal/riverTree.js: the branching-timeline view of the Multiverse cloud.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, explainPath, explainWords, explainBranch, branchWords, pickBranch } from './riverTree.js';

const mkPaths = (groups, slots = 20, split = 6) =>
  groups.flatMap(({ n, drift }) => Array.from({ length: n }, (_, j) =>
    ({ pts: Array.from({ length: slots }, (_, s) => 100 + (s < split ? s * 0.001 : s * 0.001 + (s - split) * drift) + j * 1e-6) })));

test('§1 every path ends in exactly one leaf, and leaves sum to n', () => {
  const paths = mkPaths([{ n: 40, drift: 0.02 }, { n: 60, drift: -0.02 }]);
  const t = buildTree(paths, { scale: 1 });
  assert.equal(t.n, 100);
  assert.equal(t.leaves, 100, 'leaf weights must account for every path exactly once');
  const root = t.branches[0];
  assert.equal(root.s0, 0);
  assert.equal(root.w, 100, 'the trunk holds every future');
  assert.equal(root.depth, 0);
});

test('§2 a cloud that genuinely parts company forks; one that does not, does not', () => {
  const forked = buildTree(mkPaths([{ n: 50, drift: 0.03 }, { n: 50, drift: -0.03 }]), { scale: 1 });
  assert.ok(forked.branches.length > 1, 'two opposite drifts must fork');
  assert.ok(forked.depth >= 1);
  const together = buildTree(Array.from({ length: 60 }, (_, j) =>
    ({ pts: Array.from({ length: 20 }, (_, s) => 100 + s * 0.001 + j * 1e-7) })), { scale: 1 });
  assert.equal(together.branches.length, 1, 'futures that stay together stay one trunk');
  assert.equal(together.branches[0].leaf, true);
});

test('§3 the fork happens at the slot the futures separate, not before', () => {
  const t = buildTree(mkPaths([{ n: 50, drift: 0.03 }, { n: 50, drift: -0.03 }], 20, 8), { scale: 1 });
  const cut = t.branches[0].s1;
  assert.ok(cut >= 8, `fork at ${cut} must not precede the separation at slot 8`);
  const kids = t.branches.filter(b => b.parent === 0);
  assert.equal(kids.length, 2);
  assert.equal(kids[0].s0, cut, 'a child starts where its parent stopped');
  assert.equal(kids[0].w + kids[1].w, 100, 'a fork splits the futures, it does not create or lose any');
});

test('§4 thickness is share of futures, and a branch never outweighs its parent', () => {
  const t = buildTree(mkPaths([{ n: 80, drift: 0.03 }, { n: 20, drift: -0.03 }]), { scale: 1 });
  for (const b of t.branches) {
    assert.ok(b.share > 0 && b.share <= 1);
    assert.ok(Math.abs(b.share - b.w / t.n) < 1e-12);
    if (b.parent >= 0) assert.ok(b.w <= t.branches[b.parent].w, 'a branch cannot hold more futures than its trunk');
  }
});

test('§5 degenerate input does not throw', () => {
  for (const bad of [null, undefined, [], [{}], [{ pts: [] }]]) {
    const t = buildTree(bad);
    assert.equal(t.branches.length, 0);
    assert.equal(t.n, 0);
  }
});

test('§6 explainPath decomposes the kernel weight into its six parts and multiplies back', () => {
  const K = { bw_volmom: 0.35, bw_range: 0.5, bw_rv: 0.6, rv_eps: 0.05, tag_miss: 0.45, wd_miss: 0.7, half_life_years: 4 };
  const today = { volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2 };
  const same = explainPath({ date: '2024-01-02', volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2, ageYears: 0 }, today, K);
  assert.equal(same.parts.length, 6);
  assert.ok(Math.abs(same.weight - 1) < 1e-12, 'an identical day matches today exactly');
  const off = explainPath({ date: '2019-06-03', volmom: 2.0, range: 0.5, rv: 0.3, tag: 0, wd: 5, ageYears: 8 }, today, K);
  assert.ok(off.weight < same.weight);
  assert.ok(Math.abs(off.weight - off.parts.reduce((t, p) => t * p.v, 1)) < 1e-12, 'the parts must multiply back to the weight');
  assert.equal(off.parts[0], off.worst, 'parts are sorted worst-first so the headline reason is parts[0]');
  assert.ok(off.worst.v <= off.best.v);
  assert.equal(explainPath(null, today, K), null);
});

test('§7 explainWords names the thing that held a thread back, and marks the chosen one', () => {
  const K = { bw_volmom: 0.35, bw_range: 0.5, bw_rv: 0.6, rv_eps: 0.05, tag_miss: 0.45, wd_miss: 0.7, half_life_years: 4 };
  const e = explainPath({ date: '2019-06-03', volmom: 4.0, range: 0.5, rv: 0.3, tag: 1, wd: 2, ageYears: 1 },
    { volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2 }, K);
  const w = explainWords(e);
  assert.match(w, /2019-06-03/);
  assert.match(w, /volatility momentum/, 'the worst-matching feature is named');
  assert.match(explainWords(e, true), /THE LINE/);
  assert.equal(explainWords(null), '');
});

test('§8 pickBranch finds the branch under the pointer and nothing when far away', () => {
  const t = buildTree(mkPaths([{ n: 50, drift: 0.03 }, { n: 50, drift: -0.03 }]), { scale: 1 });
  const map = (s, y) => ({ x: s * 10, y: (y - 100) * 1000 });
  const b = t.branches[1] ?? t.branches[0];
  const s = b.s0, p = map(s, b.y[0]);
  assert.ok(pickBranch(t, map, p.x, p.y), 'a point on a branch picks a branch');
  assert.equal(pickBranch(t, map, 1e6, 1e6), null, 'a point far away picks nothing');
});

test('§9 every child joins its parent: yJoin is the parent\'s value at the fork', () => {
  const paths = [...Array(50)].map((_, j) => ({ pts: [...Array(20)].map((_, s) => 100 + (s < 6 ? 0 : (s - 6) * (j < 25 ? 0.03 : -0.03)) + j * 1e-6) }));
  const t = buildTree(paths, { scale: 1 });
  for (const b of t.branches) {
    if (b.parent < 0) { assert.equal(b.yJoin, b.y[0], 'the trunk joins itself'); continue; }
    const p = t.branches[b.parent];
    assert.equal(b.yJoin, p.y[p.y.length - 1], 'a branch must start where its parent ended');
    assert.equal(b.s0, p.s1, 'and at the slot its parent ended');
  }
});

// §10 explainBranch: a branch is explained by the days on it, and by the kernel numbers the engine itself used
test('§10 explainBranch reads the branch\'s own days, and branchWords says how many futures take it', () => {
  const K = { bwVolmom: 0.35, bwRange: 0.5, bwRv: 0.6, rvEps: 0.05, tagMiss: 0.45, wdMiss: 0.7, halfLifeYears: 4 };
  const today = { volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2 };
  // 24 futures: half drift up, half down, so the cloud forks; the up half is recent and matches today, the down half is old and does not
  const paths = Array.from({ length: 24 }, (_, i) => {
    const up = i < 12, pts = [];
    for (let s = 0; s < 40; s++) pts.push(100 + (up ? 1 : -1) * s * 0.05 + (i % 3) * 0.01);
    return { pts, date: `20${up ? 24 : 16}-0${1 + (i % 9)}-01`, mirror: false,
      volmom: up ? 1.0 : 3.0, range: 0.5, rv: 0.3, tag: 1, wd: up ? 2 : 5, ageYears: up ? 0.5 : 9 };
  });
  const tree = buildTree(paths, { scale: 1, splitSd: 0.3, minLeaf: 4, maxDepth: 4, minAbs: 0.01 });
  assert.ok(tree.branches.length >= 3, 'the cloud forks');
  const root = tree.branches[0];
  assert.equal(explainBranch(tree, root, paths, today, K).n, 24, 'the trunk holds every future');
  const kids = tree.branches.filter(b => b.parent === 0);
  assert.equal(kids.length, 2);
  const ups = kids.map(b => explainBranch(tree, b, paths, today, K));
  const recent = ups.find(x => x.best.date.startsWith('2024')), old = ups.find(x => x.best.date.startsWith('2016'));
  assert.ok(recent && old, 'each side is explained by its own days');
  assert.ok(recent.best.weight > old.best.weight * 10, 'the side that matches today is worth far more weight');
  assert.equal(old.holdBack.id, 'volmom', 'the old, high-vol side is held back by volatility momentum');
  assert.ok(Math.abs(recent.share + old.share - 1) < 1e-9, 'the two children share today\'s futures between them');
  assert.ok(!recent.carriesLine && explainBranch(tree, kids[0], paths, today, K, paths[0].date).carriesLine === (kids[0].ids.includes(0)),
    'the gold line is marked only on the branch that holds its date');
  const w = branchWords(recent, s => `${String(Math.floor(s / 4)).padStart(2, '0')}:00`);
  assert.match(w, /% of today's futures take this branch/);
  assert.match(branchWords(explainBranch(tree, root, paths, today, K)), /THE TRUNK/);
  assert.equal(branchWords(null), '');
  assert.equal(explainBranch(tree, root, [], today, K), null);
});

// §11 the prices: a branch says where it goes, not just which sessions it holds (owner, 2026-12-13)
test('§11 explainBranch prices the bough from now to 22:00, over the whole chain back to the gate', () => {
  const K = { bwVolmom: 0.35, bwRange: 0.5, bwRv: 0.6, rvEps: 0.05, tagMiss: 0.45, wdMiss: 0.7, halfLifeYears: 4 };
  const today = { volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2 };
  const paths = Array.from({ length: 24 }, (_, i) => {
    const up = i < 12, pts = [];
    for (let s = 0; s < 40; s++) pts.push(100 + (up ? 1 : -1) * s * 0.05 + ((i % 3) - 1) * 0.01);   // offset centred on zero, so the two sides are exact mirrors
    return { pts, date: `20${up ? 24 : 16}-0${1 + (i % 9)}-01`, mirror: false,
      volmom: up ? 1.0 : 3.0, range: 0.5, rv: 0.3, tag: 1, wd: up ? 2 : 5, ageYears: up ? 0.5 : 9 };
  });
  const tree = buildTree(paths, { scale: 1, splitSd: 0.3, minLeaf: 4, maxDepth: 4, minAbs: 0.01 });
  const kids = tree.branches.filter(b => b.parent === 0);
  const PRICE = 100;
  const xs = kids.map(b => explainBranch(tree, b, paths, today, K, null, PRICE));
  const up = xs.find(x => x.move > 0), dn = xs.find(x => x.move < 0);
  assert.ok(up && dn, 'one side ends above the price now, the other below');
  assert.ok(Math.abs(up.move + dn.move) < 0.02, 'the two sides are mirror images, so their moves cancel');
  assert.ok(Math.abs(up.end - (PRICE + up.move)) < 1e-9, 'move is end minus the price now');
  // the spine runs the whole day, not just the branch's own slots, so hi/lo cover the trunk too
  assert.equal(up.spine.filter(v => Number.isFinite(v)).length, 40, 'the spine reaches back to the gate');
  assert.ok(up.lo <= PRICE + 0.02 && up.hi >= up.end - 1e-9, 'hi/lo bracket the whole run, including the trunk at the price now');
  const w = branchWords(up, s => `${String(Math.floor(s / 4)).padStart(2, '0')}:00`, v => v.toFixed(2));
  assert.match(w, /Follow it and today ends at \d+\.\d\d up \d+\.\d\d \(\+\d+\.\d\d%\) from 100\.00 now/);
  assert.match(w, /after running between \d+\.\d\d and \d+\.\d\d on the way/);
  assert.match(w, /mirror runs the same distance the other way/, 'the symmetry is stated, not hidden');
  assert.match(branchWords(dn, s => `${s}`, v => v.toFixed(2)), /ends at \d+\.\d\d down /);
  // no price given: the words still work, they just say nothing about price moves
  const noP = explainBranch(tree, kids[0], paths, today, K);
  assert.ok(Number.isNaN(noP.move) && Number.isFinite(noP.end));
  assert.ok(!/from .* now/.test(branchWords(noP)), 'without a price it does not invent one');
});
