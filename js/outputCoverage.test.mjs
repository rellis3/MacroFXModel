import assert from 'node:assert/strict';
import { extractRoutes, knownRoutes, region, topicOf, coverage, reportMd } from './outputCoverage.js';

// routes: '/api/x' strings, the desk pack's F('role', 'path'), and bare quoted names only when known; query strings dropped
const src = "fetch('/api/funding-board'); x(`/api/credit-board?x=1`); F('credit_funding', 'funding-read?spark=0', 4 * D); const k = ['cot-state', 'not-a-route'];";
assert.deepEqual(extractRoutes(src), ['credit-board', 'funding-board']);
assert.deepEqual(extractRoutes(src, { deskPack: true }), ['credit-board', 'funding-board', 'funding-read']);
const known = knownRoutes(`"/api/cot-state": 1,`, `'funding-read': E('/api/funding-read', 3)`);
assert.ok(known.has('cot-state') && known.has('funding-read'));
assert.deepEqual(extractRoutes(src, { known }), ['cot-state', 'credit-board', 'funding-board', 'funding-read']);   // the quoted 'funding-read?spark=0' counts: it is known
assert.equal(region('a START b END c', 'START', 'END'), 'START b END'); assert.equal(region('abc', 'X', 'Y'), '');

// topics
assert.equal(topicOf('funding-board'), 'funding'); assert.equal(topicOf('credit-board'), 'credit'); assert.equal(topicOf('cot-state'), 'positioning');
assert.equal(topicOf('xccy-basis'), 'currencies'); assert.equal(topicOf('zzz'), null);

// gaps: funding gauges without the funding read are bare; words on a ruled topic with neither the story nor a claims check are unguarded
const cov = coverage([
  { id: 'a', name: 'A', routes: ['funding-board'], writes: ['funding'] },
  { id: 'b', name: 'B', routes: ['funding-board', 'funding-read'], usesStory: true, writes: ['funding'] },
  { id: 'c', name: 'C', routes: ['funding-board'], claimsChecked: true, writes: [] },
], ['funding-read', 'credit-board']);
const [a, b, c] = cov.rows;
assert.deepEqual(a.bare.map(x => x.topic), ['funding']); assert.deepEqual(a.unguarded, ['funding']); assert.deepEqual(a.missing, ['credit']);
assert.deepEqual(b.bare, []); assert.deepEqual(b.unguarded, []);
assert.deepEqual(c.unguarded, []); assert.equal(c.bare.length, 1);
const md = reportMd(cov, { builtAt: 'T' });
assert.match(md, /Bare numbers \(funding\)/); assert.match(md, /Unguarded words \(funding\)/);
console.log('outputCoverage: ok');
