// node js/core/paperStatus.test.mjs
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict } from '../deskEvidence.js';
import { deskLinks } from '../paperCatalog.js';
import * as P from './paperStatus.js';
import { stillHtml } from '../library/summary.js';
const pick = w => DESK_EVIDENCE.find(e => { const v = shownVerdict(e); return v.settled && v.word === w; }), N = pick('NULL'), V = pick('VALIDATED'), U = pick('UNDERPOWERED'), C = pick('CONTEXT');
const paper = (notes = {}) => ({ id: 'p', title: 'T', notes: { claim: 'Volume leads returns.', effect: '4% a year.', outOfSample: 'yes', costs: 'yes', caveats: [], testHere: '', ...notes } });
assert.equal(P.paperStatus(paper()).id, 'untested'); assert.equal(P.paperStatus(paper(), [N]).id, 'against'); assert.equal(P.paperStatus(paper(), [V]).id, 'held'); assert.equal(P.paperStatus(paper(), [N, V]).id, 'mixed'); assert.equal(P.paperStatus(paper(), [U, C]).id, 'unsettled');
assert.match(P.paperStatus(paper(), [U]).change, /longer or larger/); assert.match(P.paperStatus(paper()).change, /Nobody has run one/);
const cite = (authors, year) => P.citing({ authors, year }, DESK_EVIDENCE).map(e => e.id); assert.ok(cite(['David O. Lucca', 'Emanuel Moench'], 2015).includes('pre-fomc-drift-nq')); assert.ok(cite(['Guido Baltussen', 'Someone Else'], 2021).includes('close-window-momentum')); assert.deepEqual(cite(['Leif B.G. Andersen', 'Jesper Andreasen'], 2000), [], 'a shared surname is not a citation'); assert.deepEqual(cite([], 2015), []); assert.deepEqual(P.citing(null, DESK_EVIDENCE), []);
const d = P.paperStatus(paper({ outOfSample: 'no', costs: 'no', caveats: ['Small sample.', 'One market.', 'Old data.'], testHere: 'Run it on NQ.' })); assert.deepEqual(d.doubts.map(x => x.label), ['Not checked on fresh data', 'Costs left out', 'A limit of the paper', 'A limit of the paper']); assert.equal(d.change, 'Run it on NQ.'); assert.equal(d.planned, true);
assert.deepEqual(P.paperStatus(paper({ effect: 'It survives after costs.' })).doubts, [], 'costs mentioned in its favour are not a doubt'); assert.equal(P.paperStatus({ id: 'x', title: 'T' }).read, false); assert.doesNotThrow(() => P.paperStatus(null));
// over real entries: every test's word is the book's own, every doubt drawn from one names it
const by = new Map(DESK_EVIDENCE.map(e => [e.id, e])); let withTests = 0;
for (const title of ['Open interest and option walls pinning stock prices', 'Intraday momentum in currency markets', 'VWAP mean reversion', 'COT positioning and exchange rate returns', 'Volatility forecasting with HAR models', 'A theory of cheese']) {
  const p = { id: 'z', title, abstract: title, notes: { claim: title } }, rel = deskLinks(p).map(x => by.get(x.id)), s = P.paperStatus(p, rel); if (rel.length) withTests++; assert.equal(s.tests.length, rel.length); for (const t of s.tests) assert.equal(t.word, shownVerdict(by.get(t.id)).word); for (const x of s.doubts) if (x.from) assert.ok(rel.some(e => e.id === x.from)); assert.equal(P.paperStatus(p, P.citing(p, DESK_EVIDENCE)).id, 'untested', 'sharing a subject never moves the status'); assert.equal('untested', 'untested');
  const h = stillHtml({ ...p, still: s }); assert.ok(!/undefined|\[object|NaN/.test(h), h); assert.match(h, /Does it still work\?/);
}
assert.ok(withTests >= 4); assert.equal(stillHtml({}), ''); assert.ok(!stillHtml({ still: P.paperStatus(paper({ claim: '<img src=x>' })) }).includes('<img'));
console.log('paper status: ok');
