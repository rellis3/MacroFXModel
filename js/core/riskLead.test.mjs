// node --test js/core/riskLead.test.mjs: the one risk lead for a screen (js/core/riskLead.js): the core risk state, its components beneath it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactRisk, riskLead, leadChip, inputsText } from './riskLead.js';
import { coreStore } from './riskState.js';

const NOW = Date.parse('2026-12-22T15:00:00Z');
const bias = { date: '2026-12-22', issuedAt: '2026-12-22T05:31:00Z', live: false, version: 'v1', risk: { score: -0.12, coverage: 1, drivers: [
  { key: 'vixLevel', label: 'VIX level', d: -0.2, contrib: -0.05, w: 0.25, asOf: '2026-12-21T23:59:00.000Z', reading: 'VIX 16.2, 48th percentile of 1y' },
  { key: 'vixTerm', label: 'VIX curve', d: 0.4, contrib: 0.1, w: 0.25, asOf: '2026-12-21T23:59:00.000Z', reading: '0.89' },
  { key: 'credit', label: 'Credit', d: -0.4, contrib: -0.1, w: 0.25, asOf: '2026-12-21T23:59:00.000Z', reading: 'HY OAS 3.10% +6bp in 20d' },
  { key: 'spxTrend', label: 'S&P trend', d: -0.28, contrib: -0.07, w: 0.25, asOf: '2026-12-21T22:00:00.000Z', reading: '-0.8% in 20d' }] } };
const flags = { ok: true, level: 'CALM', active: 0, available: 6, flags: [{ key: 'vix_level', label: 'VIX elevated', on: false, value: 16.2, asOf: '2026-12-21' }, { key: 'hy', label: 'Credit widening fast', on: false, asOf: '2026-12-21' }] };
const env = coreStore({ bias, flags }, NOW);
const ws = { ok: true, overall: 'watch', tiles: [{ id: 'credit', label: 'Credit', level: 'watch', detail: 'x' }, { id: 'basis', label: 'Cross-currency basis', level: 'watch', detail: 'y' }, { id: 'risk', label: 'Risk flags', level: 'ok' }] };
const tape = { score: 0.11, label: 'mixed', legs: { equities: -1.15, havens: -0.06, commodityFx: 0.57 }, equity: { u: -1.15, word: 'down', n: 4, of: 4 } };

test('compactRisk: the core word, R, the issue and the closes behind it; nothing recomputed', () => {
  const r = compactRisk(env);
  assert.equal(r.direction, env.data.direction); assert.equal(r.direction, 'neutral'); assert.equal(r.score, -0.12);
  assert.equal(r.issue.date, '2026-12-22'); assert.equal(r.issue.live, false); assert.equal(r.closesAsOf, '2026-12-21T23:59:00.000Z');
  assert.equal(r.alarm.level, 'CALM'); assert.equal(r.components.length, 4);
  assert.equal(compactRisk(null), null); assert.equal(compactRisk({ ok: false }), null);
  assert.match(inputsText(r), /05:31 issue of 22 Dec, on daily closes to 21 Dec, not live prices/);
  assert.match(inputsText({ ...r, issue: { live: true } }), /live read/);
});
test('the lead: the core word leads, the others are its named, dated components with their OWN words', () => {
  const L = riskLead({ risk: env, flags, ws, tape, deskWord: { word: 'Risk-on', conviction: 'low' } });
  assert.equal(L.ok, true); assert.equal(L.key, 'neutral'); assert.equal(L.word, 'Neutral'); assert.equal(L.scoreText, 'R \u22120.12');
  assert.deepEqual(L.components.map(c => c.id), ['flags', 'world', 'equity']);
  const [f, w, e] = L.components;
  assert.match(f.name, /^daily stress flags \(closes of 21 Dec\)$/); assert.equal(f.word, 'calm'); assert.match(f.detail, /0 of 6 on/); assert.match(f.detail, /calm means no alarm, not risk-on/);
  assert.equal(w.name, 'world stress tiles (3 areas)'); assert.equal(w.word, 'watch'); assert.match(w.detail, /0 red, 2 amber, 1 green; not green: Credit, Cross-currency basis/);
  assert.equal(e.name, 'equity leg today'); assert.equal(e.word, 'down'); assert.match(e.detail, /\u22121\.15u/);
  assert.deepEqual(L.desk, { word: 'Risk-on', conviction: 'low' }, 'the desk word is carried apart, as commentary');
});
test('core neutral while a component is not: said in one line, with existing words only', () => {
  const L = riskLead({ risk: env, flags, ws, tape });
  assert.equal(L.note, 'core risk neutral; equities \u22121.15u today; world stress at watch');
  // nothing to say when the components sit with the lead
  assert.equal(riskLead({ risk: env, flags, ws: { ok: true, overall: 'calm', tiles: [{ label: 'x', level: 'ok' }] }, tape: { equity: { u: 0.1, word: 'flat' } } }).note, '');
  // the core and the equity leg pointing opposite ways is said too
  const on = { ...compactRisk(env), direction: 'risk-on', score: 0.6 };
  assert.match(riskLead({ risk: on, tape }).note, /^core risk risk-on; equities \u22121\.15u today$/);
  // the equity word falls back to the tape's own +-0.25u band when the payload has only the legs
  const legsOnly = riskLead({ risk: env, tape: { legs: { equities: -0.3 } } });
  assert.equal(legsOnly.components.find(c => c.id === 'equity').word, 'down');
  assert.equal(legsOnly.components[0].id, 'flags', 'with no flags feed passed, the core\'s own alarm tier is the flags component');
});
test('no core: no other risk word stands in for it; the chip and the tile then agree on that', () => {
  const L = riskLead({ risk: null, flags, ws, tape });
  assert.equal(L.ok, false); assert.equal(L.word, null); assert.match(L.missing, /not available/);
  assert.equal(leadChip(L).text, 'risk \u2013'); assert.match(leadChip(L).title, /No other risk word is shown/);
});
test('the header chip prints the SAME word as the lead, with the equity leg beside it and the composite named in the tooltip only', () => {
  const L = riskLead({ risk: env, flags, ws, tape }), c = leadChip(L, tape);
  assert.equal(c.text, 'risk: neutral R \u22120.12 \u00b7 equities today \u22121.15u');   // 2026-12-29: the leg says it is today's, apart from R (daily closes)
  assert.ok(c.text.includes(L.key)); assert.ok(!/mixed/.test(c.text), 'the composite label is not the risk word');
  assert.match(c.title, /live price tape's composite is a different measure.*reads mixed at .*not the risk word/);
  assert.equal(leadChip(riskLead({ risk: { ...compactRisk(env), direction: 'risk-off', score: -0.9 }, tape }), tape).cls, 'dn');
});
