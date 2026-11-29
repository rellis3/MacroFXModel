// The 2026-11-29 declutter: the one-line currency strength summary, the retired EVZ light, the retired CVOL flags in the Info map.
//   node --test js/terminal/declutter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { summaryLineHtml, SUMMARY_ORDER } from './ccyStrengthView.js';
import { flagRetired, flagEnded } from '../riskFlagStripCore.js';
import { flagsHtml, flagRows } from './flagsView.js';
import { FAMILIES } from '../infoMap.js';
import { staleNote } from './staleChips.js';
import { promosFor } from './flowCore.js';

const H = (scores, available = true) => ({ available, scores: scores.map(([ccy, score]) => ({ ccy, score })) });

test('the strength summary: strongest and weakest on the first window that reads, with the link to the one board', () => {
  assert.deepEqual(SUMMARY_ORDER, ['1D', '4H', '1W', '1H']);
  const p = { ok: true, horizons: { '1D': H([['JPY', -0.84], ['USD', 1.23], ['EUR', 0.1]]), '1H': H([['GBP', 2]]) } };
  const h = summaryLineHtml(p);
  assert.match(h, /1D: strongest <b class="up">[^<]*USD \+1\.2σ<\/b> · weakest <b class="dn">[^<]*JPY −0\.8σ<\/b>/);
  assert.match(h, /data-open-strength/);
  const q = summaryLineHtml({ ok: true, horizons: { '1D': H([], false), '4H': H([['CAD', 0.5], ['AUD', -0.5]]) } });
  assert.match(q, /4H: strongest/);
  assert.match(summaryLineHtml(null), /not available/);
  assert.match(summaryLineHtml(null), /data-open-strength/, 'the link is there even with no data');
  assert.match(summaryLineHtml({ ok: false, error: 'bars <late>' }), /bars &lt;late&gt;/);
});

test('the EVZ light is retired from the boards with its one line; its ended note and the other lights stay', () => {
  assert.match(flagRetired('evz_stress'), /^retired: source ended 11 Mar 2025/);
  assert.ok(flagEnded('evz_stress'));
  assert.equal(flagRetired('vix_level'), null);
  const rf = { ok: true, flags: [{ key: 'vix_level', label: 'VIX elevated', on: true, value: 26 }, { key: 'evz_stress', label: 'FX implied vol stressed', on: null, value: null, detail: 'no percentile' }] };
  const h = flagsHtml(flagRows(rf));
  assert.ok(!h.includes('FX implied vol stressed'), 'the retired light has no card');
  assert.match(h, /data-retired>retired: source ended 11 Mar 2025/);
  assert.ok(h.includes('VIX elevated'));
});

test('the Info map marks the dead feeds retired (and the boards stop carrying a stale chip for them)', () => {
  for (const id of ['risk-state', 'vol-forecast-family', 'vix-complex-and-surface-lab']) {
    const f = FAMILIES.find(x => x.id === id);
    assert.equal(f.flag.kind, 'retired', id);
    assert.match(f.flag.text, /^retired: /);
    assert.equal(staleNote(id), null);
  }
  assert.match(FAMILIES.find(x => x.id === 'vix-complex-and-surface-lab').flag.text, /CME CVOL feed frozen since 21 Aug 2026/);
  assert.match(FAMILIES.find(x => x.id === 'risk-state').flag.text, /2025-03-11/);
});

test('the Overview strength line carries its own link, so no promo repeats it; nothing promotes the Insight pointer', () => {
  assert.equal(promosFor('strength').length, 0);
});
