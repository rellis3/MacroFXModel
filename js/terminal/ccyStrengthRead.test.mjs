// node --test js/terminal/ccyStrengthRead.test.mjs: the terminal's ONE read of currency strength (js/terminal/ccyStrengthRead.js) and the one board
// drawn from it (js/terminal/ccyStrengthView.js). Synthetic core envelopes in the shape of /api/core/ccy-strength (js/core/ccyStrength.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromCore, WINDOWS, KEYS, HEADLINE, UNIT, fmt, endsOf, describe, footer, firstAvailable, noticeOn, load, last, _reset } from './ccyStrengthRead.js';
import { boardHtml, geometry, summaryLineHtml } from './ccyStrengthView.js';
import { coreStore } from '../core/ccyStrength.js';

const CC = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const sc = vals => CC.map((ccy, i) => ({ ccy, score: vals[i] })).sort((a, b) => b.score - a.score).map((s, i) => ({ ...s, rank: i + 1 }));
const hz = (vals, extra = {}) => ({ available: true, from: '2026-12-22T00:00:00Z', to: '2026-12-22T14:00:00Z', pairs: 28, unitPct: 0.2, scores: sc(vals), leader: sc(vals)[0].ccy, laggard: sc(vals)[7].ccy, spread: 2, concentration: 0.2, ...extra });
const NOW = Date.parse('2026-12-22T14:02:00Z');
const strength = { ok: true, asOf: '2026-12-22T14:00:00Z', closed: false, anchored: false, horizons: {
  '1H': hz([0.31, 0.3, 0.1, -0.2, -0.1, 0, 0.19, -0.6], { unitPct: 0.03 }), '4H': hz([0.5, 0.2, 0.1, -0.4, -0.1, 0, 0.3, -0.6], { unitPct: 0.06 }),
  '1D': hz([1.1, -0.6, 0.4, -2.1, 0.9, 0.3, 0.6, -0.6], { unitPct: 0.13 }), '1W': hz([-1.5, -1, 0, 2, 1, 0.5, -0.5, -0.5], { unitPct: 0.3 }) } };
const anchored = { ok: true, profile: { basis: 'seasonal' }, windows: { TODAY: hz([1.4, 0.2, 0.3, -1.6, 0.1, 0, 0.2, -0.6], { label: 'since 00:00 London (today)', anchor: '2026-12-22T00:00:00.000Z', elapsedH: 14, varShare: 0.74, unitBasis: 'seasonal', unitPct: 0.11 }) } };
const env = coreStore(strength, NOW, { anchored });
const p = fromCore(env);

test('the windows: today is the headline, the rolling four are a switch on the same board', () => {
  assert.equal(HEADLINE, 'TODAY'); assert.deepEqual(KEYS, ['TODAY', '1H', '4H', '1D', '1W']); assert.equal(firstAvailable(p), 'TODAY');
  assert.deepEqual(WINDOWS.map(w => w.core), ['today', 'h1', 'h4', 'd1', 'w1']);
});
test('fromCore copies the core\'s scores (no maths), strongest first, with the adjustment, the noise floor and the named ends', () => {
  assert.equal(p.ok, true); assert.equal(p.source, '/api/core/ccy-strength'); assert.equal(p.unit, 'typical moves');
  const t = p.horizons.TODAY; assert.equal(t.available, true); assert.equal(t.scores[0].ccy, 'USD'); assert.equal(t.scores[0].score, env.data.ccys.USD.today.score);
  assert.equal(t.adjusted, true); assert.equal(p.horizons['1H'].adjusted, false); assert.match(p.horizons['1H'].adjustedNote, /not adjusted for time of day/);
  assert.deepEqual(t.noise, { floor: 0.25, basis: 'constant' });   // no 5-minute bars in this fixture: the stated constant
  assert.equal(fromCore(null).ok, false); assert.equal(fromCore({ ok: false, staleWhy: 'feed down' }).error, 'feed down');
  const half = fromCore({ ok: true, data: { windows: { today: { available: false, reason: 'the window opened under five minutes ago' } }, ccys: {} } });
  assert.equal(half.horizons.TODAY.available, false); assert.match(half.horizons.TODAY.reason, /five minutes/); assert.equal(firstAvailable(half), null);
});
test('a leader or laggard is named only past the noise floor', () => {
  const t = endsOf(p.horizons.TODAY); assert.equal(t.leader.ccy, 'USD'); assert.equal(t.laggard.ccy, 'JPY'); assert.equal(t.text, 'USD strongest, JPY weakest');
  // 1H: USD +0.31 and EUR +0.30 are 0.01 apart, inside the 0.25 floor: the flip that happened twice in 30 seconds is now "no clear leader"
  const h = endsOf(p.horizons['1H']); assert.equal(h.leader, null); assert.equal(h.laggard.ccy, 'NZD'); assert.equal(h.text, 'no clear leader; NZD weakest');
  assert.match(describe(p, '1H'), /^No clear leader over the last hour: USD \+0\.3× and EUR \+0\.3× are 0\.01 apart, inside the noise floor of 0\.25\./);
  assert.match(describe(p, 'TODAY'), /^Strongest over today, since 00:00 London: USD at \+1\.4×, 1\.10 clear of GBP\. Weakest: JPY at −1\.6×\./);
  assert.equal(describe(p, 'XX'), null);
});
test('the unit is typical moves, defined; never sigma', () => {
  assert.equal(UNIT.name, 'typical moves'); assert.equal(fmt(1.23), '+1.2×'); assert.equal(fmt(-0.04), '0.0×'); assert.equal(fmt(null), '–'); assert.equal(fmt(-2, 1, false), '−2.0');
  const f = footer(p, '1H');
  assert.match(f, /Unit: typical moves \(×\)/); assert.match(f, /median absolute move/); assert.match(f, /0\.67/); assert.match(f, /not adjusted for time of day/); assert.match(f, /noise floor/); assert.match(f, /a fixed 0\.25/);
  assert.match(footer(p, 'TODAY'), /adjusted for the time of day/);
  assert.equal(noticeOn(Date.parse('2026-12-23T12:00:00Z')), true); assert.equal(noticeOn(Date.parse('2027-01-05T12:00:00Z')), false);
});
test('the board: opens on today, one switch, the leader line by the rule, the definition in the footer, the unit notice in the first week', () => {
  const h = boardHtml(p, undefined, null, Date.parse('2026-12-23T09:00:00Z'));
  assert.match(h, /data-cswin>Today · since 00:00 London · adjusted for time of day/);
  assert.deepEqual([...h.matchAll(/data-cshz="([^"]+)" aria-pressed="(true|false)"/g)].map(m => `${m[1]}:${m[2]}`), ['TODAY:true', '1H:false', '4H:false', '1D:false', '1W:false']);
  assert.match(h, /data-cslead>USD strongest, JPY weakest</); assert.match(h, /data-csnotice><span class="chip gold">unit changed 2026-12-22<\/span> now typical moves/);
  assert.match(h, /data-csfoot>Unit: typical moves/); assert.doesNotMatch(h.replace(/was labelled σ/g, '').replace(/labelled σ until/g, ''), /σ/);
  assert.equal((h.match(/class="cs-row/g) ?? []).length, 8); assert.match(h, /cs-row cs-lead" data-ccy="USD"/); assert.match(h, /cs-row cs-lag" data-ccy="JPY"/);
  // the 1H window: labelled not adjusted, and nobody glows as leader inside the noise floor
  const h1 = boardHtml(p, '1H', null, Date.parse('2027-02-01T09:00:00Z'));
  assert.match(h1, /data-cswin>1H window · not adjusted for time of day/); assert.match(h1, /data-cslead>no clear leader; NZD weakest</);
  assert.doesNotMatch(h1, /cs-row cs-lead/); assert.doesNotMatch(h1, /data-csnotice/, 'the notice goes after the first week');
  assert.equal(geometry(p.horizons['1H']).rows.filter(r => r.lead).length, 0);
  assert.match(boardHtml({ ok: false, error: 'no bars' }), /No other strength read is shown in its place/);
  assert.match(summaryLineHtml(p), /Today: strongest <b class="up">[^<]*USD \+1\.4×<\/b> · weakest <b class="dn">[^<]*JPY −1\.6×<\/b>/);
});
test('load: one read of the CORE route, kept 45 s, so every reader on the page shows the same numbers', async () => {
  _reset();
  let n = 0; const getJson = async u => { n++; assert.equal(u, '/api/core/ccy-strength'); return env; };
  const a = await load(getJson), b = await load(getJson);
  assert.equal(n, 1); assert.equal(a, b); assert.equal(last(), a); assert.equal(a.horizons.TODAY.scores[0].ccy, 'USD');
  // a failed re-read keeps the last good answer; a failed first read says so in words
  assert.equal(await load(async () => { throw new Error('down'); }, { maxAgeMs: 0 }), a);
  _reset();
  assert.match((await load(async () => { throw new Error('down'); })).error, /not available right now \(down\)/);
});
