// Parity: js/volLineEngine.js rebuilds the research base engine's touch rows (be1_base_engine.py, touch qlike) from the raw
// minutes of the fixture sessions (scripts/vol-term-structure/be2_fixture.py). Every row, every feature, both probabilities.
//   node js/volLineEngine.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { touchRows, cpRows, profileFrom, dayShares, minuteReturns, prob, prob3, VLE } from './volLineEngine.js';

const FIX = JSON.parse(readFileSync(new URL('./volLineEngine.fixture.json', import.meta.url), 'utf8'));
const PAR = JSON.parse(readFileSync(new URL('./volLineEngineParams.json', import.meta.url), 'utf8'));
const close = (a, b, tol, what) => {
  if (a == null || b == null) { assert.equal(a == null, b == null, `${what}: ${a} vs ${b}`); return; }
  assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);
};

let nRows = 0, nDays = 0, nWhich = 0;
for (const [inst, days] of Object.entries(FIX.instruments)) {
  const P = PAR.instruments[inst];
  assert.ok(P, `params for ${inst}`);
  for (const d of days) {
    const day = { open: d.open, sig: d.sig, widths: d.widths, releases: d.releases, profile: d.profile, high: d.high, low: d.low, close: d.close, r: d.r };
    const { rows } = touchRows(day, P);
    const got = rows.filter(x => x.y >= 0);
    const want = d.rows;
    const keyOf = x => `${x.m}|${x.key}|${x.side}`;
    const gk = got.map(keyOf).sort(), wk = want.map(keyOf).sort();
    assert.deepEqual(gk, wk, `${inst} ${d.date}: touch rows differ`);
    const byKey = new Map(got.map(x => [keyOf(x), x]));
    for (const w of want) {
      const g = byKey.get(keyOf(w)), tag = `${inst} ${d.date} ${keyOf(w)}`;
      assert.equal(g.y, w.y, `${tag} outcome`);
      for (const c of P.columns) close(g.f[c], w.f[c], 1e-5, `${tag} ${c}`);
      close(g.p, w.p, 1e-6, `${tag} p`);
      close(g.p_old, w.p_old, 1e-6, `${tag} p_old`);
      if ('y240' in w) {
        assert.equal(g.y240, w.y240, `${tag} which-way outcome`);
        close(g.thr, w.thr, 1e-6, `${tag} through level`); close(g.rej, w.rej, 1e-6, `${tag} rejected level`);
        if (w.pw?.[0] != null) for (let k = 0; k < 3; k++) close(g.pw[k], w.pw[k], 1e-6, `${tag} which-way odds ${k}`);
        nWhich++;
      }
      nRows++;
    }
    // the minute returns from bars: every present minute after the first matches the research grid
    const { r } = minuteReturns([], d.close);
    let first = true;
    for (let i = 0; i < VLE.NMIN; i++) {
      if (!d.present[i]) continue;
      if (first) { first = false; continue; }
      close(r[i], d.r[i], 1e-4, `${inst} ${d.date} r[${i}]`);
    }
    nDays++;
  }
}
// return touches (book section 53, be9_freeze.py): price back at a Close / Proj line from outside, their own frozen fit
let nRet = 0;
for (const [inst, days] of Object.entries(FIX.instruments)) {
  const P = PAR.instruments[inst].ret;
  assert.ok(P, `return-touch params for ${inst}`);
  for (const d of days) {
    const day = { open: d.open, sig: d.sig, widths: d.widths, releases: d.releases, profile: d.profile, high: d.high, low: d.low, close: d.close, r: d.r };
    const rk = x => `${x.m}|${x.key}|${x.side}`;
    const got = touchRows(day, P, undefined, { ret: true }).rows.filter(x => x.y >= 0 && x.p != null);
    assert.deepEqual(got.map(rk).sort(), d.rows_ret.map(rk).sort(), `${inst} ${d.date}: return touches differ`);
    const by = new Map(got.map(x => [rk(x), x]));
    for (const w of d.rows_ret) {
      const g = by.get(rk(w)), tag = `${inst} ${d.date} return ${rk(w)}`;
      assert.equal(g.y, w.y, `${tag} outcome`); assert.equal(g.n, w.n, `${tag} count`);
      close((g.level / d.open - 1) * 100, w.lv, 1e-3, `${tag} level`);
      for (const c of P.columns) close(g.f[c], w.f[c], 1e-5, `${tag} ${c}`);
      close(g.p, w.p, 1e-6, `${tag} p`); close(g.p_old, w.p_old, 1e-6, `${tag} p_old`);
      // through / rejected by the way price travels (section 54, be10_freeze.py): the targets' distances, the odds, the outcome.
      // The research stores levels as a percent of the open to 4 decimals, so the same rounding goes in before comparing;
      // the engine's own distances must be exactly those of its own unrounded levels.
      const r4 = v => Math.round((v / d.open - 1) * 1e6) / 1e4, ld = (a, b, scale) => Math.log(Math.max(Math.abs(a - b) / scale, 0.01));
      const ldr = { ld_out: ld(r4(g.rej), r4(g.level), d.sig * 100), ld_in: ld(r4(g.thr), r4(g.level), d.sig * 100) };
      close(g.f.ld_out, ld(g.rej, g.level, d.sig * d.open), 1e-9, `${tag} own ld_out`); close(g.f.ld_in, ld(g.thr, g.level, d.sig * d.open), 1e-9, `${tag} own ld_in`);
      close(ldr.ld_out, w.ld_out, 1e-5, `${tag} ld_out`); close(ldr.ld_in, w.ld_in, 1e-5, `${tag} ld_in`);
      assert.equal(g.y240, w.w, `${tag} through / rejected / neither`);
      prob3(P.which, { ...g.f, ...ldr }).forEach((v, k) => close(v, w.pw[k], 1e-5, `${tag} pw${k}`));
      prob3(P.which, g.f).forEach((v, k) => close(g.pw[k], v, 1e-12, `${tag} live pw${k}`));
      assert.ok((g.thr - g.level) * -g.side > 0 && (g.rej - g.level) * g.side > 0, `${tag}: through lies ahead, rejected behind`);
      nRet++;
    }
    // known when the touch bar closes: cutting the day at the touch minute gives the same odds
    const last = d.rows_ret[d.rows_ret.length - 1];
    if (last) { const c = touchRows(day, P, last.m, { ret: true }).rows.find(x => rk(x) === rk(last)); close(c.p, last.p, 1e-6, `${inst} ${d.date}: odds at the touch`); assert.equal(c.y, -1, 'outcome not known at the touch'); }
  }
}
assert.ok(nRet > 0, 'the fixture carries return touches');
console.log(`volLineEngine: ${nRet} return touches match the research engine`);
// the profile helpers
const sh = dayShares([0.1, 0.2, 0, 0.1].map(x => x / 100), [true, true, false, true]);
close(sh[1], 0.04 / 0.06, 1e-12, 'dayShares');
assert.equal(dayShares([0, 0, 0, 0.1], [false, false, false, true]), null, 'under half the bars: skipped');
assert.equal(profileFrom(Array(119).fill([1])), null, 'fewer than 120 sessions: no profile');
close(profileFrom([...Array(130).fill([1]), null, ...Array(130).fill([3])])[0], (121 * 1 + 130 * 3) / 251, 1e-9, 'profile: last 252 sessions, nulls skipped');
assert.equal(prob({ columns: ['a'], mean: [0], scale: [1], weight: [1], coef: [1], intercept: 0 }, { a: null }), null, 'missing feature: no forecast');
assert.ok(nWhich > 0, 'the fixture carries the which-way rows');
console.log(`volLineEngine: ${nRows} touch rows on ${nDays} sessions match the research engine (${nWhich} with which-way odds and outcomes)`);

// The 2-hour checkpoint engine (book section 45): cpRows rebuilds the research BE1 checkpoint rows (scripts/vol-term-structure/
// be7_cp_fixture.py) from the raw minutes, the Vol Forecast widths and the vol distribution's gap marks.
const CPF = JSON.parse(readFileSync(new URL('./volLineEngine.cpFixture.json', import.meta.url), 'utf8'));
let nCp = 0;
for (const [inst, days] of Object.entries(CPF.instruments)) {
  const P = PAR.instruments[inst]?.cp;
  assert.ok(P, `checkpoint params for ${inst}`);
  for (const d of days) {
    const day = { open: d.open, sig: d.sig, cw: d.cw, releases: d.releases, profile: d.profile, high: d.high, low: d.low, close: d.close, r: d.r, G: d.G };
    const got = cpRows(day, P).rows.filter(x => x.y >= 0 && x.p != null && x.p_old != null);
    assert.deepEqual(got.map(x => x.m), d.rows.map(x => x.m), `${inst} ${d.date}: checkpoint minutes differ`);
    got.forEach((g, i) => {
      const w = d.rows[i], tag = `${inst} ${d.date} cp ${w.m}`;
      assert.equal(g.side, w.side, `${tag} side`);
      assert.equal(g.y, w.y, `${tag} outcome`);
      for (const c of Object.keys(w.f)) close(g.f[c], w.f[c], 1e-5, `${tag} ${c}`);
      close(g.p, w.p, 1e-6, `${tag} p`);
      close(g.p_old, w.p_old, 1e-6, `${tag} p_old`);
      nCp++;
    });
  }
}
assert.ok(nCp > 0, 'the checkpoint fixture carries rows');
// known only when bar m-1 has closed: nothing at 07:00 before 06:59 is in
assert.equal(cpRows({ ...Object.values(CPF.instruments)[0][0], cw: Object.values(CPF.instruments)[0][0].cw }, null, 418).rows.length, 0, 'no checkpoint before its inputs exist');
console.log(`volLineEngine: ${nCp} checkpoint rows match the research checkpoint engine`);
