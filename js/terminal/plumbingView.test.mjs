// node js/terminal/plumbingView.test.mjs: the plumbing read's terminal board (layout only; numbers come from js/fundingRead.js)
import assert from 'node:assert/strict';
import { plumbingTone, plumbingChainHtml, PLUMBING_CSS } from './plumbingView.js';

assert.equal(plumbingTone('tight'), 'dn'); assert.equal(plumbingTone('firm'), 'gold'); assert.equal(plumbingTone('adding'), 'up');
assert.equal(plumbingTone('at the floor'), ''); assert.equal(plumbingTone('used on calendar dates'), ''); assert.equal(plumbingTone(undefined), '');
const pl = { asOf: '2026-12-18', comparedWith: '2026-12-11', changed: ['through'], evidence: 'Description only.', steps: [
  { id: 'amount', n: 1, question: 'How much cash is there?', state: 'flat', prev: 'flat', changed: false, text: 'Bank reserves $3.00tn.', teach: 'The Fed creates reserves.' },
  { id: 'through', n: 3, question: 'Is the cash getting through?', state: 'at the floor', prev: 'firm', changed: true, text: 'SOFR minus IORB +2bp <b>', teach: 'Creating cash is not the same as it reaching the market.' },
] };
const h = plumbingChainHtml(pl);
assert.match(h, /is the cash reaching where it is needed/);
assert.match(h, /Changed this week: Getting through\./);
assert.match(h, /was firm a week ago/);
assert.match(h, /Why it matters/);
assert.match(h, /&lt;b&gt;/, 'text is escaped');
assert.equal((h.match(/class="pl-seg"/g) ?? []).length, 2);
assert.equal((h.match(/pl-arrow/g) ?? []).length, 1, 'arrows only between segments');
assert.doesNotMatch(h + PLUMBING_CSS, /#[0-9a-f]{3,6}\b/i, 'theme tokens only');
assert.match(plumbingChainHtml(null), /not built yet/);
assert.match(plumbingChainHtml({ ...pl, changed: [] }), /No step has changed/);
console.log('plumbingView: all passed');
