// OVX range layer (js/ovxRangeLayer.js): maths against the study's frozen fit (fixture from
// scripts/cboe-vol-indices-range/freeze_ovx_layer.py), no lookahead, missing / stale OVX, off by default leaves the base
// byte-identical, non-oil instruments untouched.   node js/ovxRangeLayer.test.mjs
import { readFileSync } from 'node:fs';
import { OVX_LAYER, ovxFeatures, ovxLayer, ovxLayerRows, ovxLayerInstruments } from './ovxRangeLayer.js';
import { buildText, PARAMS } from './ladderV2Shadow.js';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const near = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const FX = JSON.parse(readFileSync(new URL('./ovxRangeLayer.fixture.json', import.meta.url), 'utf8'));

// ── params: the four shipped cells, the validated form each, provenance present ──
const want = { WTI_1d: 'Lin', WTI_5d: 'Ext', BRENT_1d: 'Lin', BRENT_5d: 'Lin' };
ok(JSON.stringify(Object.keys(OVX_LAYER.cells).sort()) === JSON.stringify(Object.keys(want).sort()), 'shipped cells');
for (const [k, f] of Object.entries(want)) {
  const c = OVX_LAYER.cells[k];
  ok(c?.form === f, `${k} form ${c?.form}`);
  ok(c?.study?.verdict === 'VALIDATED', `${k} study verdict`);
  ok(c?.fit_window?.[1] <= OVX_LAYER.lockbox, `${k} fit window ends by the lockbox`);
}
ok(OVX_LAYER.study === 'cboe-vol-indices-range' && OVX_LAYER.study_commit && OVX_LAYER.lockbox === '2026-08-21', 'provenance');
ok(JSON.stringify(ovxLayerInstruments().sort()) === '["BRENT","WTI"]', 'instruments');

// ── maths vs the Python fit, features computed here from raw Cboe closes ──
let rows = 0;
for (const r of FX.rows) {
  const c = OVX_LAYER.cells[r.cell];
  const f = ovxFeatures(FX.ovx, r.session);
  ok(!f.missing && near(f.lev, r.lev) && near(f.d1, r.d1) && near(f.d5, r.d5), `${r.cell} ${r.session} features ${JSON.stringify(f)}`);
  const L = ovxLayer(c.inst, r.sigma_base, FX.ovx, r.session, { on: true });
  const x = L?.cells?.[`${c.h}d`];
  ok(x && near(x.sigma_layer, r.sigma_layer), `${r.cell} ${r.session} sigma ${x?.sigma_layer} vs ${r.sigma_layer}`);
  for (const t of ['50', '75', '90']) ok(x && near(x.hl_layer[t], r.hl[t]), `${r.cell} ${r.session} hl p${t}`);
  rows++;
}
ok(rows >= 120, `fixture rows ${rows}`);

// ── no lookahead: a close dated on (or after) the session is never read ──
const r0 = FX.rows.find(r => r.cell === 'WTI_1d');
const base0 = ovxLayer('WTI', r0.sigma_base, FX.ovx, r0.session, { on: true });
const poisoned = [...FX.ovx, [r0.session, 999], ['2099-01-01', 1]];
const after = ovxLayer('WTI', r0.sigma_base, poisoned, r0.session, { on: true });
ok(JSON.stringify(base0) === JSON.stringify(after), 'same-day / future OVX close changes nothing');
ok(base0.ovx.asof < r0.session, 'asof strictly before the session');

// ── missing / stale / short OVX -> no layer, never a guess ──
const sb = r0.sigma_base;
ok(ovxLayer('WTI', sb, [], r0.session, { on: true })?.missing, 'empty OVX -> missing');
ok(ovxLayer('WTI', sb, null, r0.session, { on: true })?.missing, 'null OVX -> missing');
ok(ovxLayer('WTI', sb, FX.ovx.slice(0, 5), '2025-10-20', { on: true })?.missing, 'fewer than 6 closes -> missing');
const lastDate = FX.ovx[FX.ovx.length - 1][0];
const plus = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
ok(!ovxLayer('WTI', sb, FX.ovx, plus(lastDate, 3), { on: true })?.missing, '3-day-old close (weekend) is used');
const st = ovxLayer('WTI', sb, FX.ovx, plus(lastDate, 6), { on: true });
ok(st?.missing && /stale/.test(st.missing) && !st.cells, `6-day-old close -> stale, no cells (${st?.missing})`);
ok(ovxLayer('WTI', 0, FX.ovx, r0.session, { on: true })?.missing, 'no base sigma -> missing');
ok(ovxLayer('WTI', sb, [['2026-08-01', NaN], ['bad', 3]], r0.session, { on: true })?.missing, 'junk rows -> missing');
ok(/not applied/.test(ovxLayerRows('WTI', sb, [], r0.session, { on: true })[0] ?? ''), 'missing -> a "not applied" row, no numbers');

// ── off by default: nothing back, and the base paste is byte-identical ──
ok(ovxLayer('WTI', sb, FX.ovx, r0.session) === null, 'default (no opts) -> null');
ok(ovxLayer('WTI', sb, FX.ovx, r0.session, { on: 1 }) === null, 'only on === true switches it on');
ok(ovxLayerRows('BRENT', sb, FX.ovx, r0.session).length === 0, 'rows off -> []');
const sigmas = Object.fromEntries(Object.keys(PARAMS.instruments).map((s, i) => [s, { sigma: 0.8 + 0.01 * i, asof: '2026-08-20' }]));
const session = '2026-08-21';
for (const track of ['cfd', 'fut']) for (const kind of ['forecast', 'exhaustion']) {
  const plain = buildText(kind, track, sigmas, session);
  const offRows = Object.fromEntries(Object.keys(sigmas).map(s => [s, ovxLayerRows(s, sigmas[s].sigma, FX.ovx, session)]));
  ok(buildText(kind, track, sigmas, session, offRows) === plain, `${kind} ${track}: switch off -> byte-identical`);
  ok(buildText(kind, track, sigmas, session, {}) === plain, `${kind} ${track}: empty extra -> byte-identical`);
}
const onRows = Object.fromEntries(Object.keys(sigmas).map(s => [s, ovxLayerRows(s, sigmas[s].sigma, FX.ovx, session, { on: true })]));
const plain = buildText('forecast', 'cfd', sigmas, session);
const withOvx = buildText('forecast', 'cfd', sigmas, session, onRows);
const added = withOvx.split('\n').filter(l => !plain.split('\n').includes(l));
ok(added.length === onRows.WTI.length + onRows.BRENT.length && added.length >= 6, `on: only the WTI/BRENT OVX rows are added (${added.length})`);
ok(withOvx.split('\n').filter(l => !added.includes(l)).join('\n') === plain, 'on: removing the layer rows gives the base back exactly');

// ── non-oil instruments untouched ──
for (const s of Object.keys(PARAMS.instruments).filter(s => !['WTI', 'BRENT'].includes(s))) {
  ok(ovxLayer(s, 1, FX.ovx, session, { on: true }) === null && ovxLayerRows(s, 1, FX.ovx, session, { on: true }).length === 0, `${s} untouched`);
}

// ── direction-free: the layer scales HL only, symmetric, and moves with OVX rich vs the base ──
const lo = ovxLayer('WTI', 10, FX.ovx, session, { on: true }).cells['1d'].ratio;   // base sigma far above OVX/sqrt252 -> narrower
const hi = ovxLayer('WTI', 0.5, FX.ovx, session, { on: true }).cells['1d'].ratio;  // base far below -> wider
ok(hi > lo, 'OVX rich vs base -> wider range (positive level coefficient)');
ok(Object.keys(ovxLayer('WTI', sb, FX.ovx, r0.session, { on: true }).cells['1d'].hl_layer).join() === '50,75,90', 'HL lines only');

console.log(`ovxRangeLayer: ${n - bad}/${n} passed`);
if (bad) process.exit(1);
