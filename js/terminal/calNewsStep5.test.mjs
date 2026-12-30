// Calendar & News, step 5 of the site map (30 Dec 2026): the calendar's today heading says what the impact filter hides, the decisions line carries a chip per bank,
// the News tab draws no direction (owner, 29 and 30 Dec 2026), Top stories is the open lead, and a story opens to ten headlines at most.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gridHtml } from './ecoGridView.js';
import { panelHtml, nextDecisions } from './decisionCardView.js';
import * as NV from './newsView.js';
import { PANELS } from './foldedPanels.js';

const NOW = Date.UTC(2026, 11, 30, 10, 0), row = (key, h, impact) => ({ key, ms: NOW + h * 3600e3, country: 'US', event: key, impact, status: 'upcoming', kind: 'release' });

test('calendar grid: today heading counts the rows shown and the lower-rated ones the filter hides, with a button', () => {
  const all = [row('A', 1, 'high'), row('B', 2, 'low'), row('C', 3, 'low'), row('D', 30, 'high')];
  const h = gridHtml(all.filter(r => r.impact === 'high'), { now: NOW, all, impacts: new Set(['high']) });
  assert.match(h, /· today <span class="eco-hid">1 shown · 2 lower-rated releases hidden<\/span> <button[^>]*data-eco-showall/);
  assert.match(gridHtml(all, { now: NOW, all, impacts: new Set(['high', 'low']) }), /3 releases, nothing hidden/);
});

test('decisions: with none in ten days, one chip per bank with its date, the days to go and what is priced where held; each opens Rates', () => {
  const nx = nextDecisions([{ kind: 'decision', ccy: 'USD', ms: NOW + 28 * 864e5, key: 'f' }, { kind: 'decision', ccy: 'JPY', ms: NOW + 23 * 864e5, key: 'j' }], NOW, 8).map(n => ({ ...n, priced: n.key === 'j' ? 'priced to hold' : null }));
  const h = panelHtml({ upcoming: [], decided: [] }, NOW, { next: nx });
  assert.match(h, /<b>BoJ<\/b>[^]*in 23 days[^]*priced to hold/); assert.match(h, /<b>Fed<\/b>[^]*in 28 days/); assert.match(h, /data-dc-rates/); assert.match(h, /no pricing line/);
});

test('news: no arrow, no moved-with mark, Top stories open, a story capped at ten', () => {
  const mk = i => ({ id: 's' + i, title: 'Cuba strike update ' + i, ms: NOW - i * 60e3, tier: 1, source: 'X', touches: ['OIL'], read: { tier: 1, impact: { OIL: 1 } }, pairs: [{ inst: 'WTI', dir: 1 }], react: { m5: { label: 'with', units: 1 } } });
  const xs = Array.from({ length: 14 }, (_, i) => mk(i));
  const row = NV.rowHtml(xs[0], { now: NOW }); assert.doesNotMatch(row, /[\u2191\u2193]|moved with/); assert.match(row, /data-nt-pair="WTI"/);
  const top = NV.topStripHtml(xs, NOW); assert.match(top, /class="nt-top nt-lead"/); assert.doesNotMatch(top, /^<details/); assert.equal(top.split('class="nt-topi"').length - 1, 6);
  assert.equal(NV.STORY_CAP, 10); assert.match(NV.filtersHtml({}), /no direction shown/);
});

test('the Access list carries this step: surprises merged, two panels arrived, sending settings moved', () => {
  for (const s of ['panel.cal.surprisestrip', 'panel.ana.fans', 'tab.charts', 'tab.news']) assert.ok(PANELS.some(p => p.surface === s && p.date === '2026-12-30'), s);
});
