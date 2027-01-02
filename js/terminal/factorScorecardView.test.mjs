// js/terminal/factorScorecardView.test.mjs: the factor scorecard heatmap on the Currencies tab, from a payload built by the core on fixtures.
//   node --test js/terminal/factorScorecardView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tableHtml } from './factorScorecardView.js';
import { buildScorecard, G10, FACTORS } from './factorScorecardCore.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const P = buildScorecard({
  policyRates: { USD: { rate: 3.875 }, EUR: { rate: 2.5 }, GBP: { rate: 4 }, JPY: { rate: 1.227 }, AUD: { rate: 4.85 }, NZD: { rate: 2.75 }, CAD: { rate: 2.5 }, CHF: { rate: 0 } },
  fairValueRows: G10.map((c, i) => ({ ccy: c, z: i / 4 - 1, devPct: i * 2 - 8, period: '2026-10' })),
  cot: { reportDate: '2026-11-17', instruments: { EURUSD: { sym: 'EUR', pct: 1 }, GBPUSD: { sym: 'GBP', pct: 37 }, AUDUSD: { sym: 'AUD', pct: 68 }, NZDUSD: { sym: 'NZD', pct: 20 }, USDJPY: { sym: 'JPY', pct: 26 }, USDCAD: { sym: 'CAD', pct: 51 }, USDCHF: { sym: 'CHF', pct: 91 } } },
  surprise: { USD: { score: 0.36 }, EUR: { score: 0.1 }, JPY: { score: -0.19 }, AUD: { score: -0.08 }, GBP: { score: 0.24 }, NZD: { score: 0.43 }, CHF: { score: -0.3 }, CAD: { score: 0.2 } },
  totRows: [{ ccy: 'NZD', ok: true, z: 0.9, index: 101, asOf: '2026-11-27' }, { ccy: 'CAD', ok: true, z: -1.4, index: 92, asOf: '2026-11-27' }, { ccy: 'NOK', ok: true, z: 1 }],
}, { evidence: DESK_EVIDENCE, now: '2026-11-29T12:00:00Z' });

test('one row per currency, every factor column, composite then the desk bias LAST', () => {
  const h = tableHtml(P, { USD: 1, EUR: -1, JPY: 0 });
  for (const c of G10) assert.match(h, new RegExp(`<th scope="row" class="fxf-ccy">${c}</th>`));
  const heads = [...h.matchAll(/<th(?: [^>]*)?>([A-Z][^<]*)<small>/g)].map(m => m[1]);
  assert.deepEqual(heads, [...FACTORS.map(f => f.label), 'Composite', 'Desk read']);
  assert.match(h, /descriptive/);
});

test('the chip: agrees / disagrees with the factors, gold only when it disagrees; no book call reads "no read"', () => {
  assert.ok(P.composite.USD.z > 0.25 && P.composite.JPY.z < -0.25 && Math.abs(P.composite.AUD.z) < 0.25, 'fixture: USD leans +, JPY -, AUD none');
  const h = tableHtml(P, { USD: 1, JPY: 1, AUD: -2, EUR: null, NZD: 0 }), row = c => h.split('<tr>').find(r => r.includes(`>${c}</th>`));
  assert.match(row('USD'), /chip ev-row ev-agrees" data-ev="agrees"/);
  assert.match(row('JPY'), /chip ev-row ev-disagrees gold" data-ev="disagrees"/);
  assert.match(row('AUD'), /data-ev="stands aside"/); assert.match(row('AUD'), /strongly bearish/);
  assert.match(row('NZD'), /data-ev="leans"/);
  assert.match(row('EUR'), /data-ev="no read"/); assert.match(row('EUR'), /no call/);
  assert.doesNotMatch(row('USD'), /gold/);
});

test('each column header carries its Evidence Book tag; risk beta says untested', () => {
  const h = tableHtml(P, {});
  assert.match(h, /fxf-ev fxf-ev-underpowered/); assert.match(h, /fxf-ev fxf-ev-null/); assert.match(h, />untested</);
  assert.match(h, /fx-factor-carry/); assert.match(h, /cot-crowding-p9/);
});

test('no rates or prices in the fixture: those cells are dashes, never zeros; an unusable payload draws nothing', () => {
  const h = tableHtml(P, {});
  assert.ok((h.match(/fxf-c fxf-na/g) ?? []).length >= 8 * 3, 'rates mom., price mom. and risk beta are empty');
  assert.equal(tableHtml(null), ''); assert.equal(tableHtml({ ok: false }), '');
});

test('the box scrolls inside itself (390px phones), heat from theme tokens only', () => {
  const css = fs.readFileSync(new URL('./factor-scorecard.css', import.meta.url), 'utf8');
  assert.match(css, /\.fxf-box\{[^}]*overflow-x:auto/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-fA-F]{3,6}\b/, 'no colour literals');
});

test('terms of trade: a column for AUD, NZD, CAD only (z vs own 3y), "untested"; the rest a dash that says why; composite n/7 vs n/6', () => {
  const h = tableHtml(P, {}), row = c => h.split('<tr>').find(r => r.includes(`>${c}</th>`));
  const th = h.split('<th').find(t => t.includes('>Terms of trade<small>'));
  assert.match(th, /own 3y history/); assert.match(th, />untested</); assert.match(th, /Coverage 2\/3 \(none for AUD\)/); assert.match(th, /In the composite\./);
  assert.match(row('NZD'), /title="NZD Terms of trade: commodity index 101\.0[^"]*">101<small>z \+0\.9</);
  assert.match(row('CAD'), /z −1\.4</);
  assert.match(row('EUR'), /fxf-nap" title="EUR Terms of trade: not a commodity currency">–</);
  assert.match(row('AUD'), /AUD Terms of trade: no terms-of-trade read/);
  assert.match(row('CAD'), /<small> \d\/7<\/small>/); assert.match(row('USD'), /<small> \d\/6<\/small>/);
  assert.match(h, />Composite<small>n\/of<\/small>/);
  assert.doesNotMatch(h, /not a column yet/);
});

// 2026-12-29 (site review): the cards follow the strength board and their record line; the factor scorecard is reference and closes the tab
test('desk-terminal.html places the board after the currency cards', () => {
  const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  const i = page.indexOf('data-ccy-grid'), j = page.indexOf('<div data-fxf></div>');
  assert.ok(i > 0 && j > i);
  assert.match(page, /<script type="module" src="js\/terminal\/factorScorecardView\.js"><\/script>/);
  assert.match(page, /fxFactorsFill\?\.\(\$\('ccy'\), D\.ccy\)/);
});
