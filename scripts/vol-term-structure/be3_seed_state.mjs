// BE3 seed: roll js/volDistribution.js through the research history (be3_history, as volDistribution.test.mjs part 2
// does) and write the rolled state per market, for the server to load from R2 and roll forward live. Tool, not a study.
//   node scripts/vol-term-structure/be3_seed_state.mjs            -> engine/be3_history/seed_<I>.json (not committed)
//   node scripts/vol-term-structure/be3_seed_state.mjs --upload   -> also PUT to R2 vol-line-engine/dist/<I>.json
//                                                                   (run under `railway run` for the R2 credentials)
// Checks a dump -> JSON -> load round trip is bit-exact on a synthetic next session before writing.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VD, LEVELS, GAPS, SPEED_KEYS, VolDistState, dumpState, loadState } from '../../js/volDistribution.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const HIST = join(ROOT, 'analysis', 'output', 'vol-term-structure-surface', 'engine', 'be3_history');
const ARGN = process.argv.slice(2).filter(a => !a.startsWith('--'));
const NAMES = ARGN.length ? ARGN : ['GOLD', 'EURUSD', 'NQ', 'GBPUSD'];
const SERVER = { DOW: 'US30' };            // research name -> the live board's name (section 48 rollout)
const rows = (a, n = VD.NMIN) => Array.from({ length: a.length / n }, (_, i) => a.subarray(i * n, (i + 1) * n));
const maskOf = iv => { if (!iv || !iv.length) return null; const m = new Uint8Array(VD.NMIN); for (const [a, z] of iv) m.fill(1, a, z); return m; };
const upload = process.argv.includes('--upload');
let put = null;
if (upload) put = (await import('../../js/r2Store.js')).putJSON;

for (const name of NAMES) {
  const p = join(HIST, `${name}.json`);
  if (!existsSync(p)) { console.log(`${name}: no history, run be3_distribution_fixture.py`); continue; }
  const M = JSON.parse(readFileSync(p, 'utf8'));
  const b = readFileSync(join(HIST, `${name}.bin`)), bin = new Float64Array(b.buffer, b.byteOffset, b.length / 8);
  const R = rows(bin.subarray(0, M.n * VD.NMIN)), RT = rows(bin.subarray(M.n * VD.NMIN));
  const st = new VolDistState();
  st.seedRel(M.rel_seed);
  if (M.speed_seed) st.seedSpeed(M.speed_seed);
  for (let j = 0; j < M.n; j++) {
    const ctx = st.begin(M.dates[j]);
    const opts = { r: R[j], valid: M.valid[j], mask: maskOf(M.masks[String(j)]), skipRel: j < M.s_rel, skipPool: j < M.s_rel };
    if (j < M.d0) { opts.dmean = M.dmean[j]; if (j >= M.rt_from) opts.rt = RT[j - M.rt_from]; }
    st.end(ctx, opts);
  }
  const through = M.dates[M.n - 1];
  const snap = dumpState(st, { market: name, through, source: 'research be3_history rolled by js/volDistribution.js', at: new Date().toISOString() });
  const txt = JSON.stringify(snap);
  // round trip: the same synthetic next session through the live state and the reloaded one
  const st2 = loadState(JSON.parse(txt)), date = '2026-12-02', r = R[M.n - 1];
  const a = st.end(st.begin(date), { r, valid: true }), z = st2.end(st2.begin(date), { r, valid: true });
  let bad = 0;
  a.marks.forEach((v, i) => {
    const w = z.marks[i];
    for (const h of LEVELS) if (!Object.is(v.L[h], w.L[h]) || !Object.is(v.raw[h], w.raw[h])) bad++;
    for (const q of GAPS) if (!Object.is(v.G[q], w.G[q])) bad++;
    for (const k of SPEED_KEYS) if (v.VP && !(Object.is(v.VP[k], w.VP[k]) && Object.is(v.V[k], w.V[k]))) bad++;
  });
  if (bad) throw new Error(`${name}: round trip differs at ${bad} values`);
  writeFileSync(join(HIST, `seed_${name}.json`), txt);
  console.log(`${name}: state through ${through}, ${st.sessions.length} sessions, pool ${st.pool.length}, speed pool ${st.spdPool.length}, `
    + `${(txt.length / 1e6).toFixed(1)} MB, round trip exact`);
  if (upload) { const key = SERVER[name] ?? name; await put(`vol-line-engine/dist/${key}.json`, { ...snap, market: key }); console.log(`${name}: uploaded as ${key}`); }
}
