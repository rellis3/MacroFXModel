// node js/evidenceGalaxyCore.test.mjs
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict } from './deskEvidence.js';
import {
  layout, counts, search, coverage, statusOf, themeOf, themePlan, domainList, ageScale, oneLine, siblings, rngFrom,
  DOMAINS, STATUSES, STATUS_IDS, EMPTY_CELL, NO_INSTRUMENT, OTHER_THEME,
} from './evidenceGalaxyCore.js';

const BOOK = DESK_EVIDENCE, N = BOOK.length;
assert.ok(N > 500, 'the book loads');

// ── rng ───────────────────────────────────────────────────────────────────────
{
  const a = rngFrom('x'), b = rngFrom('x'), c = rngFrom('y');
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(v => v >= 0 && v < 1));
}

// ── status: the audit's reopened / unverified entries are never shown as settled ──────────────────────────────
{
  let unsettled = 0;
  for (const e of BOOK) {
    const s = statusOf(e), sv = shownVerdict(e);
    assert.ok(STATUS_IDS.includes(s.id), `${e.id}: status ${s.id}`);
    if (!sv.settled) { unsettled++; assert.equal(s.id, 'unconfirmed', `${e.id} was reopened and must not show its banked word`); assert.equal(s.settled, false); }
    else assert.equal(s.id, e.verdict, `${e.id} shows its banked verdict`);
  }
  assert.ok(unsettled > 0, 'the audit reopens some entries in the real book');
  // injected rule
  const fake = { id: 'a-b', verdict: 'validated' };
  assert.equal(statusOf(fake, () => ({ settled: false, note: 'banked VALIDATED; reopened' })).id, 'unconfirmed');
  assert.equal(statusOf(fake, () => ({ settled: true })).id, 'validated');
  assert.equal(statusOf({ id: 'q', verdict: 'brilliant' }, () => ({ settled: true })).id, 'unconfirmed', 'an unknown verdict word is not guessed');
  assert.equal(STATUSES.length, 5);
  assert.equal(new Set(STATUSES.map(s => s.colour)).size, 5, 'five distinct colours');
}

// ── themes ────────────────────────────────────────────────────────────────────
{
  assert.equal(themeOf({ id: 'ladder-touch-fade' }), 'ladder');
  assert.equal(themeOf({ id: 'G10_carry' }), 'g10');
  assert.equal(themeOf({ id: '2024-thing' }), OTHER_THEME);
  assert.equal(themeOf({}), OTHER_THEME);
  const plan = themePlan(BOOK);
  for (const d of domainList(BOOK)) {
    const themes = plan.byDomain[d];
    assert.ok(themes.length >= 1 && themes.length <= 15, `${d}: ${themes.length} themes`);
    assert.equal(themes.reduce((s, t) => s + t.count, 0), BOOK.filter(e => e.domain === d).length, `${d}: themes cover the domain`);
    assert.equal(new Set(themes.map(t => t.theme)).size, themes.length);
    for (const t of themes) if (t.theme !== OTHER_THEME) assert.ok(t.count >= 4, `${d}/${t.theme} is not a tiny theme`);
  }
  for (const e of BOOK) assert.ok(plan.byDomain[e.domain].some(t => t.theme === plan.themeFor(e)), `${e.id} has a theme in its domain`);
  assert.deepEqual(themePlan(BOOK).byDomain, themePlan([...BOOK].reverse()).byDomain, 'theme plan does not depend on book order');
}

// ── layout ────────────────────────────────────────────────────────────────────
const L = layout(BOOK);
{
  // deterministic
  assert.deepEqual(layout(BOOK), L, 'same book, same sky');
  assert.notDeepEqual(layout(BOOK, { seed: 'another' }).stars.map(s => s.x), L.stars.map(s => s.x), 'the seed matters');
  assert.deepEqual(layout(BOOK, { seed: 'another' }).domains, L.domains, 'the seed moves stars, not clusters');

  // every entry, exactly one finite position
  assert.equal(L.stars.length, N);
  assert.equal(new Set(L.stars.map(s => s.id)).size, new Set(BOOK.map(e => e.id)).size);
  L.stars.forEach((s, i) => {
    assert.equal(s.index, i); assert.equal(s.id, BOOK[i].id); assert.equal(s.domain, BOOK[i].domain);
    for (const k of ['x', 'y', 'z', 'age01', 'bright']) assert.ok(Number.isFinite(s[k]), `${s.id}.${k} finite`);
    assert.ok(s.age01 >= 0 && s.age01 <= 1); assert.ok(s.bright >= 0.44 && s.bright <= 1);
    assert.equal(s.status, statusOf(BOOK[i]).id);
  });
  // stars do not pile onto one point
  assert.ok(new Set(L.stars.map(s => `${s.x},${s.y},${s.z}`)).size > N * 0.99);

  // domains: one cluster each, none on top of another, every star inside its own
  assert.deepEqual(L.domains.map(d => d.domain), domainList(BOOK));
  assert.equal(L.domains.reduce((s, d) => s + d.count, 0), N);
  for (let i = 0; i < L.domains.length; i++) for (let j = i + 1; j < L.domains.length; j++) {
    const a = L.domains[i], b = L.domains[j], dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    assert.ok(dist > a.radius + b.radius + 5, `${a.domain} and ${b.domain} are apart (${dist.toFixed(1)} vs ${(a.radius + b.radius).toFixed(1)})`);
  }
  const dom = Object.fromEntries(L.domains.map(d => [d.domain, d]));
  for (const s of L.stars) {
    const d = dom[s.domain], r = Math.hypot(s.x - d.x, s.y - d.y, s.z - d.z);
    assert.ok(r <= d.radius + 0.01, `${s.id} is inside ${s.domain} (${r.toFixed(2)} > ${d.radius})`);
    for (const o of L.domains) if (o !== d) assert.ok(Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z) > o.radius, `${s.id} is not inside ${o.domain}`);
    assert.ok(Math.hypot(s.x, s.y, s.z) <= L.extent + 0.01);
  }

  // sub-clusters: every star belongs to one, counts add up
  assert.equal(L.clusters.reduce((s, c) => s + c.count, 0), N);
  const cl = Object.fromEntries(L.clusters.map(c => [`${c.domain}|${c.theme}`, c]));
  const seen = {};
  for (const s of L.stars) {
    const c = cl[`${s.domain}|${s.theme}`];
    assert.ok(c, `${s.id} has a sub-cluster`);
    assert.ok(Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z) <= c.radius + 0.01);
    seen[`${s.domain}|${s.theme}`] = (seen[`${s.domain}|${s.theme}`] ?? 0) + 1;
  }
  for (const c of L.clusters) assert.equal(seen[`${c.domain}|${c.theme}`], c.count);

  // age: older is further from the middle of its sub-cluster, and dimmer
  const newest = { id: 't-new', domain: 'price', verdict: 'null', date: '2026-12-01' }, oldest = { id: 't-old', domain: 'price', verdict: 'null', date: '2026-01-01' };
  const two = layout([newest, oldest]);
  const c2 = two.clusters[0], rr = s => Math.hypot(s.x - c2.x, s.y - c2.y, s.z - c2.z);
  assert.ok(rr(two.stars[1]) > rr(two.stars[0]), 'the older star is further out');
  assert.ok(two.stars[1].bright < two.stars[0].bright, 'and dimmer');
  assert.equal(two.stars[0].age01, 0); assert.equal(two.stars[1].age01, 1);
  assert.deepEqual(ageScale([newest])({ id: 'x' }), { age01: 0.5, days: null, dated: false });

  // a star's place inside its sub-cluster does not depend on its place in the book
  const rev = layout([...BOOK].reverse());
  const byId = Object.fromEntries(rev.stars.map(s => [s.id, s]));
  for (const s of L.stars.slice(0, 50)) assert.deepEqual([byId[s.id].x, byId[s.id].y, byId[s.id].z], [s.x, s.y, s.z]);

  // edge cases
  const empty = layout([]);
  assert.deepEqual([empty.stars, empty.domains, empty.clusters], [[], [], []]);
  const odd = layout([{ id: null }, { id: 'x-1', domain: 'brand-new', verdict: 'null' }]);
  assert.equal(odd.stars.length, 2);
  assert.ok(odd.stars.every(s => [s.x, s.y, s.z].every(Number.isFinite)));
  assert.deepEqual(odd.domains.map(d => d.domain), ['misc', 'brand-new']);
}

// ── counts ────────────────────────────────────────────────────────────────────
{
  const c = counts(BOOK);
  assert.equal(c.total, N);
  assert.equal(Object.values(c.byStatus).reduce((s, n) => s + n, 0), N);
  assert.equal(Object.values(c.byDomain).reduce((s, n) => s + n, 0), N);
  assert.equal(Object.values(c.banked).reduce((s, n) => s + n, 0), N);
  for (const d of c.domains) assert.equal(Object.values(c.cross[d]).reduce((s, n) => s + n, 0), c.byDomain[d]);
  for (const s of STATUS_IDS) assert.equal(c.domains.reduce((t, d) => t + c.cross[d][s], 0), c.byStatus[s]);
  assert.equal(c.byStatus.unconfirmed, BOOK.filter(e => !shownVerdict(e).settled).length);
  assert.equal(c.byStatus.validated, BOOK.filter(e => e.verdict === 'validated' && shownVerdict(e).settled).length);
  assert.ok(c.byStatus.validated < c.banked.validated, 'fewer validated shown than banked: the audit reopened some');
  for (const d of c.domains) assert.equal(c.byDomain[d], BOOK.filter(e => e.domain === d).length);
  assert.ok(c.domains.every(d => DOMAINS.includes(d)));
  assert.equal(counts([]).total, 0);
}

// ── search ────────────────────────────────────────────────────────────────────
{
  for (const e of [BOOK[0], BOOK[1], BOOK[Math.floor(N / 2)], BOOK[N - 1]]) {
    const hit = search(BOOK, e.id);
    assert.equal(hit[0].id, e.id, `exact id ${e.id} is the first hit`);
    assert.equal(hit[0].rank, 0);
    assert.equal(BOOK[hit[0].index], e);
  }
  assert.equal(search(BOOK, '  CLOCK-LINE-TRADE-COG ')[0].id, 'clock-line-trade-cog', 'case and spaces do not matter');
  const pre = search(BOOK, 'clock-line', { limit: 0 });
  assert.ok(pre.length >= 2 && pre.every(h => h.id.includes('clock-line') || /clock-line/i.test(BOOK[h.index].claim)));
  // instruments
  const nq = search(BOOK, 'nq', { limit: 0 });
  assert.ok(nq.some(h => (BOOK[h.index].instruments ?? []).includes('NQ')));
  // every word must match
  const both = search(BOOK, 'fade gold', { limit: 0 });
  for (const h of both) { const e = BOOK[h.index]; assert.ok(/fade/i.test(`${e.id} ${e.claim} ${(e.instruments ?? []).join(' ')}`) && /gold/i.test(`${e.id} ${e.claim} ${(e.instruments ?? []).join(' ')}`)); }
  // ranks are sorted, limit holds, nonsense finds nothing
  for (let i = 1; i < nq.length; i++) assert.ok(nq[i].rank >= nq[i - 1].rank);
  assert.equal(search(BOOK, 'e', { limit: 7 }).length, 7);
  assert.deepEqual(search(BOOK, 'zzqqxxnotathing'), []);
  assert.deepEqual(search(BOOK, '   '), []);
  assert.deepEqual(search([{ id: 'a' }, {}], 'a').map(h => h.index), [0], 'entries with missing fields do not throw');
}

// ── coverage ──────────────────────────────────────────────────────────────────
{
  const t = coverage(BOOK, { by: 'theme' });
  assert.deepEqual(t.cols, domainList(BOOK));
  assert.equal(t.cellSum, N, 'by theme every entry is in exactly one cell');
  assert.equal(t.rows.reduce((s, r) => s + r.total, 0), N);
  assert.equal(t.colTotals.reduce((s, n) => s + n, 0), N);
  t.cols.forEach((d, i) => assert.equal(t.colTotals[i], BOOK.filter(e => e.domain === d).length));
  const plan = themePlan(BOOK);
  for (const r of t.rows) for (const c of r.cells) assert.equal(c.count, BOOK.filter(e => e.domain === c.domain && plan.themeFor(e) === r.key).length);

  const g = coverage(BOOK, { by: 'instrument' });
  const expected = BOOK.reduce((s, e) => s + (new Set(e.instruments ?? []).size || 1), 0);
  assert.equal(g.cellSum, expected, 'by instrument an entry counts once per instrument it lists, once if it lists none');
  assert.equal(g.rows.reduce((s, r) => s + r.total, 0), expected);
  assert.equal(g.entries, N);
  const none = g.rows.find(r => r.key === NO_INSTRUMENT);
  assert.equal(none.total, BOOK.filter(e => !(e.instruments ?? []).length).length);
  assert.equal(g.rows.at(-1).key, NO_INSTRUMENT, 'the no-instrument row is last');
  const eur = g.rows.find(r => r.key === 'EURUSD');
  for (const c of eur.cells) assert.equal(c.count, BOOK.filter(e => e.domain === c.domain && (e.instruments ?? []).includes('EURUSD')).length);
  for (let i = 1; i < g.rows.length - 1; i++) assert.ok(g.rows[i].total <= g.rows[i - 1].total, 'rows are ordered by total');

  // an empty cell says "nothing banked here" and nothing more
  let empties = 0;
  for (const grid of [t, g]) for (const r of grid.rows) for (const c of r.cells) {
    assert.deepEqual(Object.keys(c).sort(), ['count', 'domain', 'label'], 'a cell carries a count and a label, no score or flag');
    if (c.count === 0) { empties++; assert.equal(c.label, EMPTY_CELL); } else assert.equal(c.label, String(c.count));
  }
  assert.equal(EMPTY_CELL, 'nothing banked here');
  assert.equal(empties, t.empty + g.empty);
  assert.ok(empties > 0);
  const tiny = coverage([{ id: 'a-1', domain: 'price', instruments: ['X', 'X', 'Y'] }, { id: 'b-1', domain: 'macro' }], { by: 'instrument' });
  assert.equal(tiny.cellSum, 3, 'a repeated instrument counts once');
  assert.deepEqual(tiny.rows.map(r => r.key).sort(), [NO_INSTRUMENT, 'X', 'Y'].sort());
}

// ── one line, siblings ────────────────────────────────────────────────────────
{
  assert.equal(oneLine(''), '–'); assert.equal(oneLine(null), '–');
  assert.equal(oneLine('short  claim'), 'short claim');
  const long = oneLine('a claim that runs well past the limit so the cut is tested on text this file owns '.repeat(3), 80);
  assert.ok(long.length <= 80 && long.endsWith('…'));
  // found by id, not by place: new entries are banked at the top of the book
  const iCog = BOOK.findIndex(e => e.id === 'clock-line-trade-cog'), iPick = BOOK.findIndex(e => e.id === 'clock-line-trade-pick');
  assert.ok(iCog >= 0 && iPick >= 0);
  const sib = siblings(BOOK, iCog);
  assert.ok(sib.includes(iPick), 'the two clock-line entries share a prereg');
  assert.ok(sib.every(i => i !== iCog && BOOK[i].doc === BOOK[iCog].doc));
  assert.deepEqual(siblings([{ id: 'a' }, { id: 'b' }], 0), []);
}

console.log(`evidenceGalaxyCore: ok (${N} entries, ${L.domains.length} domains, ${L.clusters.length} sub-clusters)`);
