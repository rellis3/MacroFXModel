// Tests for js/terminal/riverTree.js: the branching-timeline view of the Multiverse cloud.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, explainPath, explainWords, explainBranch, branchWords, pickBranch, forkWalk, forkWords } from './riverTree.js';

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

// §12 the forks along the line: where the futures part company, both sides kept, and what separates them
// (owner, 2026-12-14: "every decisional point where price dissects, we explain why we chose the path we did")
test('§12 forkWalk follows the line through the tree and keeps the side it did not take', () => {
  const K = { bwVolmom: 0.35, bwRange: 0.5, bwRv: 0.6, rvEps: 0.05, tagMiss: 0.45, wdMiss: 0.7, halfLifeYears: 4 };
  const today = { volmom: 1.0, range: 0.5, rv: 0.3, tag: 1, wd: 2 };
  // 48 futures that fork twice: up/down at slot ~6, then the up half splits again later
  const paths = Array.from({ length: 48 }, (_, i) => {
    const up = i < 24, far = up && i < 12, pts = [];
    for (let s = 0; s < 40; s++) {
      const a = s < 6 ? 0 : (up ? 1 : -1) * (s - 6) * 0.05;
      const b = s < 20 || !up ? 0 : (far ? 1 : -1) * (s - 20) * 0.06;
      pts.push(100 + a + b + ((i % 3) - 1) * 0.004);
    }
    return { pts, date: `20${up ? 24 : 16}-0${1 + (i % 9)}-01`, mirror: false,
      volmom: up ? 1.0 : 3.0, range: 0.5, rv: 0.3, tag: 1, wd: up ? 2 : 5, ageYears: up ? 0.5 : 9 };
  });
  const tree = buildTree(paths, { scale: 1, splitSd: 0.3, minLeaf: 4, maxDepth: 5, minAbs: 0.01 });
  const line = paths[0].pts;                                   // a future on the far-up side: it must be followed through BOTH forks
  const fs = forkWalk(tree, line, today, K, 100);
  assert.ok(fs.length >= 2, `the line passes at least two forks (got ${fs.length})`);
  for (const f of fs) {
    assert.notEqual(f.tookIdx, f.otherIdx, 'the two sides are different branches');
    assert.equal(tree.branches[f.tookIdx].parent, tree.branches[f.otherIdx].parent, 'and they are siblings');
    assert.equal(f.slot, tree.branches[f.tookIdx].s0, 'the fork is where the children start');
    assert.ok(f.took.n >= 1 && f.other.n >= 1, 'both sides hold futures');
    // the side kept is the one the line actually runs inside: it must be nearer the line at its own slots
    const d = b => { let t = 0, n = 0; for (let s = b.s0; s <= b.s1; s++) { t += Math.abs(b.y[s - b.s0] - line[s]); n++; } return t / n; };
    assert.ok(d(tree.branches[f.tookIdx]) <= d(tree.branches[f.otherIdx]), 'the line is nearer the side the walk kept');
  }
  // each fork is further into the day than the last, and the chain never doubles back
  for (let i = 1; i < fs.length; i++) assert.ok(fs[i].slot > fs[i - 1].slot, 'the forks run forward through the day');
  // the first fork is up vs down, so the two sides end on opposite sides of the price now
  const f0 = fs[0];
  assert.ok((f0.took.end - 100) * (f0.other.end - 100) < 0, 'the first fork sends the two groups opposite ways');
  // the separating feature is the real one: the two groups differ in volmom, weekday and age by construction, not in range or rv
  assert.ok(['volmom', 'wd', 'age'].includes(f0.sep.id), `the separator is one of the features that really differ (got ${f0.sep.id})`);
  assert.ok(Math.abs(f0.sep.took - f0.sep.other) > 0.05, 'and the gap it reports is a real gap');
  assert.ok(f0.sep.took >= 0 && f0.sep.took <= 1 && f0.sep.other >= 0 && f0.sep.other <= 1, 'the means are multipliers in [0,1]');
  // words: both sides named, with counts, and the symmetry stated
  const w = forkWords(f0, s => `${String(Math.floor(s / 4)).padStart(2, '0')}:00`, v => v.toFixed(2), 48);
  assert.match(w, /stop agreeing/);
  assert.match(w, /\d+ of 48 \(\d+%\) carry on to \d+\.\d\d/);
  assert.match(w, /go the other way, to \d+\.\d\d/);
  assert.match(w, /Nothing picks a side here/, 'it never claims the engine chose at the fork');
  assert.match(w, /mirrors/, 'the symmetry is stated');
  assert.match(w, /that group's own average/, 'the two prices are named as means, not as a forecast');
  // a gap of five points is not a separation: the words must not dress one up as the reason
  const tiny = { took: { n: 10, share: 0.5, end: 101, move: 1 }, other: { n: 10, share: 0.5, end: 99, move: -1 },
    slot: 8, sep: { id: 'tag', label: 'calendar day', gap: 0.05, took: 0.85, other: 0.80 } };
  const tw = forkWords(tiny, s => `${s}`, v => v.toFixed(2), 20);
  assert.match(tw, /look alike to the kernel/, 'a 5-point gap is reported as "alike", not as the reason');
  assert.ok(!/What most separates/.test(tw), 'and no feature is named as the separator');
  assert.match(tw, /where they travelled, not what kind of days/);
  // when the line's side is WORSE on the feature named, say so rather than implying it is why the line is there
  const worse = { ...tiny, sep: { id: 'volmom', label: 'volatility momentum', gap: 0.2, took: 0.6, other: 0.8 } };
  const ww = forkWords(worse, s => `${s}`, v => v.toFixed(2), 20);
  assert.match(ww, /What most separates the two sets of days: volatility momentum/);
  assert.match(ww, /the line's side is the weaker of the two/, 'a feature the line scores worse on is not sold as its reason');
  const better = { ...tiny, sep: { id: 'age', label: 'how long ago', gap: 0.2, took: 0.8, other: 0.6 } };
  assert.ok(!/weaker of the two/.test(forkWords(better, s => `${s}`, v => v.toFixed(2), 20)));
  assert.equal(forkWords(null), '');
  assert.deepEqual(forkWalk(tree, [], today, K), [], 'no line, no forks');
  assert.deepEqual(forkWalk({ branches: [] }, line, today, K), []);
});
