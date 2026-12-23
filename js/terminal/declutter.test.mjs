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
import { fillStrengthSummaries, _sum } from './moreBoards.js';
import { fromCore, _reset as resetStrength } from './ccyStrengthRead.js';
import fs from 'node:fs';

// the terminal's one strength read (js/terminal/ccyStrengthRead.js, 2026-12-22): a window as the read hands it on. lead = who is named (the core's noise-floor rule).
const H = (scores, available = true, lead = undefined) => { const s = scores.map(([ccy, score]) => ({ ccy, score })).sort((a, b) => b.score - a.score);
  return { available, scores: s, words: 'the window', noise: { floor: 0.25, basis: 'constant' }, lead: lead ?? { leader: s[0]?.ccy ?? null, laggard: s.at(-1)?.ccy ?? null } }; };

test('the strength summary: the headline window (today) first, a leader named only past the noise floor, in typical moves, with the link to the one board', () => {
  assert.deepEqual(SUMMARY_ORDER, ['TODAY', '1D', '4H', '1W', '1H']);
  const p = { ok: true, horizons: { TODAY: H([['JPY', -0.84], ['USD', 1.23], ['EUR', 0.1]]), '1H': H([['GBP', 2], ['USD', -2]]) } };
  const h = summaryLineHtml(p);
  assert.match(h, /Today: strongest <b class="up">[^<]*USD \+1\.2×<\/b> · weakest <b class="dn">[^<]*JPY −0\.8×<\/b>/);
  assert.doesNotMatch(h, /σ/, 'the unit is typical moves (×), not sigma'); assert.match(h, /price, typical moves/);
  assert.match(h, /data-open-strength/);
  // inside the noise floor nobody is named
  const tight = summaryLineHtml({ ok: true, horizons: { TODAY: H([['USD', 0.31], ['EUR', 0.3], ['JPY', -0.9]], true, { leader: null, laggard: 'JPY' }) } });
  assert.match(tight, /no clear leader/); assert.match(tight, /weakest <b class="dn">[^<]*JPY/); assert.doesNotMatch(tight, /strongest <b/);
  // today has no reading yet (just after midnight London): the next window that reads, labelled
  const q = summaryLineHtml({ ok: true, horizons: { TODAY: H([], false), '1D': H([], false), '4H': H([['CAD', 0.5], ['AUD', -0.5]]) } });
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

test('the Assets tab: the one-line strength summary with the link, not a second live strip; one read serves every slot for 90 s', async () => {
  const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  const body = page.slice(page.indexOf('function assets() {'), page.indexOf('globalThis.assetFavRefresh'));
  assert.ok(body.length > 100 && !body.includes('data-lv-strip'), 'no live strength strip on Assets');
  assert.match(body, /<div data-cs-sum><\/div>/); assert.match(body, /globalThis\.ccyStrengthSummary\?\.\(\)/);
  // 2026-12-22 (one read): the live strip is gone from the page altogether; the one board's Today window is that read
  assert.equal((page.match(/data-lv-strip/g) ?? []).length, 0, 'no second strength strip anywhere on the terminal');
  assert.match(page.slice(page.indexOf('const ccyStrengthBoard'), page.indexOf('globalThis.openCcyStrength')), /data-surface="panel\.ccy\.strength"[\s\S]*id="csx"/);
  const slots = [{ innerHTML: '' }, { innerHTML: '' }], doc = { querySelectorAll: () => slots, querySelector: () => slots[0] };
  // the slots read the CORE dataset through the shared read (one answer for every reader)
  resetStrength();
  const core = { ok: true, asOf: '2026-12-22T12:00:00Z', data: { unit: 'typical moves', windows: { today: { available: true, pairs: 28, unitPct: 0.2, adjusted: true, noise: { floor: 0.25, basis: 'constant' }, lead: { leader: 'USD', laggard: 'JPY', gapTop: 1, gapBottom: 1 } } },
    ccys: { USD: { today: { score: 1, rank: 1 } }, EUR: { today: { score: 0, rank: 2 } }, JPY: { today: { score: -1, rank: 3 } } } } };
  assert.equal(fromCore(core).horizons.TODAY.scores[0].ccy, 'USD');
  let reads = 0; const getJson = async url => { reads++; assert.equal(url, '/api/core/ccy-strength'); return core; };
  await fillStrengthSummaries(getJson, doc, 1e6);
  for (const el of slots) { assert.match(el.innerHTML, /strongest/); assert.match(el.innerHTML, /data-open-strength>open the currency strength board →/); }
  slots[0].innerHTML = ''; await fillStrengthSummaries(getJson, doc, 1e6 + 30e3);
  assert.equal(reads, 1, 'a repaint within 90 s does not refetch'); assert.match(slots[0].innerHTML, /strongest/, 'the repainted slot gets the last line back');
  resetStrength();
  await fillStrengthSummaries(async () => { throw new Error('down'); }, doc, 1e6 + 120e3);
  assert.match(slots[1].innerHTML, /not available/); assert.ok(!_sum.busy);
});
