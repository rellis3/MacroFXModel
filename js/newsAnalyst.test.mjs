// Tests for js/newsAnalyst.js.   node js/newsAnalyst.test.mjs
import assert from 'node:assert/strict';
import { namedKeys } from './newsImpact.js';
import { parseFeed, fromFinnhub, tagHeadline, mergeWire, validateRead, pick, pickWide, withDay, wireText, pricedLines } from './newsAnalyst.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
t('RSS and Atom, entities decoded', () => {
  const rss = '<rss><channel><item><title><![CDATA[Super Micro&#x2019;s stock &amp; AI]]></title><link>https://a</link><pubDate>Tue, 03 Nov 2026 21:13:00 GMT</pubDate></item></channel></rss>';
  const atom = '<feed><entry><title>Monetary policy decisions</title><link href="https://b"/><updated>2026-10-29T13:15:00Z</updated></entry></feed>';
  const a = parseFeed(rss, 'MW')[0], b = parseFeed(atom, 'ECB')[0];
  assert.equal(a.title, 'Super Micro’s stock & AI'); assert.equal(a.ms, Date.parse('2026-11-03T21:13:00Z')); assert.equal(b.link, 'https://b');
  assert.equal(fromFinnhub([{ headline: 'Dollar slips', datetime: 1793750000, url: 'u', source: 'Reuters' }])[0].source, 'Finnhub/Reuters');
});
t('tags: touches, topic and tier', () => {
  assert.deepEqual(tagHeadline({ title: 'Oil Edges Lower As U.S. Bombs Iran Before Election Day', source: 'Yahoo' }), { touches: ['USD', 'OIL'], topic: 'geopolitics', tier: 1 });
  assert.equal(tagHeadline({ title: 'Federal Reserve issues FOMC statement', source: 'Fed' }).tier, 1);
  const sup = tagHeadline({ title: 'Federal Reserve Board announces approval of application by a bank', source: 'Fed' });
  assert.equal(sup.tier, 2); assert.ok(sup.touches.includes('USD'));
  assert.equal(tagHeadline({ title: 'Minutes of the Court of Directors', source: 'BoE' }).tier, 2);
  assert.equal(tagHeadline({ title: '3 Dirt Cheap Dividend Stocks to Buy', source: 'Yahoo' }).tier, 3);
  assert.equal(tagHeadline({ title: 'Sterling today: Pound edges up as dollar eases, BoE hike in view', source: 'Investing.com' }).topic, 'central bank');
});
t('merge: near-duplicates across feeds dropped, old ones aged out, newest first', () => {
  const now = Date.parse('2026-11-03T22:00:00Z');
  const { wire, added } = mergeWire([{ id: 'old', title: 'Old story', ms: now - 130 * 3600e3, touches: [], tier: 3 }],
    [{ title: 'Dollar slips ahead of US midterm elections', ms: now - 3600e3, source: 'A' }, { title: 'Dollar slips ahead of the US midterm elections, euro gains', ms: now - 3000e3, source: 'B' }, { title: 'Gold rises', ms: now - 60e3, source: 'C' }], { now });
  assert.equal(wire.length, 2); assert.equal(wire[0].title, 'Gold rises'); assert.equal(added.length, 2);
  assert.deepEqual(wire[1].sources, ['A', 'B']); assert.equal(wire[0].firstSeen, now);
  // the same feed polled again adds nothing and does not repeat its name; a third outlet joins the sources
  const again = mergeWire(wire, [{ title: 'Gold rises', ms: now - 60e3, source: 'C' }, { title: 'Gold rises', ms: now - 50e3, source: 'D' }], { now: now + 120e3 });
  assert.equal(again.added.length, 0); assert.deepEqual(again.wire[0].sources, ['C', 'D']); assert.equal(again.wire[0].firstSeen, now);
  assert.deepEqual(wire[0].sources, ['C'], 'the stored wire is not mutated');
});
t('tags: the new official feeds', () => {
  assert.equal(tagHeadline({ title: 'Bank of Canada raises the policy rate by 25 basis points to 2½%', source: 'BoC' }).tier, 1);
  assert.deepEqual(tagHeadline({ title: 'Statement on Monetary Policy', source: 'BoJ' }), { touches: ['JPY'], topic: 'central bank', tier: 1 });
  const bea = tagHeadline({ title: 'GDP (Advance Estimate), 3rd Quarter 2026', source: 'BEA' });
  assert.deepEqual([bea.touches, bea.topic, bea.tier], [['USD'], 'data', 2]);
});
t('tags: a US figure is about the dollar and worth reading, however it is written; "us" the word is not', () => {
  for (const title of ['US CPI rises 0.3% in November', 'US November core PCE price index 3.4% y/y vs 3.4% expected', 'US retail sales -0.2% vs 0.1% expected', 'US unemployment rate ticks up to 4.6%', 'US Q3 GDP 2.1%', 'U.S. Durable Goods orders fall 1.1%', 'US consumer confidence 98.1 vs 99 expected']) {
    const g = tagHeadline({ title, source: 'ForexLive' }); assert.deepEqual([g.touches, g.topic, g.tier], [['USD'], 'data', 2], title); assert.ok(namedKeys(title).includes('USD'), title);
  }
  for (const title of ['Tell us what inflation costs you', 'JOIN US FOR THE INFLATION SHOW']) assert.deepEqual(tagHeadline({ title, source: 'Yahoo' }).touches, []);
  assert.deepEqual(namedKeys('Sterling today: Pound slips as dollar firms before U.S. inflation data'), ['USD', 'GBP']); assert.deepEqual(namedKeys('Canadian dollar steadies'), ['CAD']);
});
t('the first pass after a start does not call an old story new', () => {
  const now = Date.parse('2026-12-25T07:48:00Z'), old = { title: 'U.S. yields hover above 5%', ms: now - 18 * 3600e3, source: 'A' }, fresh = { title: 'ECB holds rates', ms: now - 5 * 60e3, source: 'A' };
  const by = o => Object.fromEntries(mergeWire([], [old, fresh], { now, ...o }).wire.map(h => [h.title, h]));
  assert.equal(by({ catchUp: true })[old.title].firstSeen, old.ms); assert.equal(by({ catchUp: true })[fresh.title].firstSeen, now); assert.equal(by({})[old.title].firstSeen, now);
});
t('the wide pick keeps every tier 1-2 headline and fills up with background ones', () => {
  const wire = Array.from({ length: 50 }, (_, i) => ({ id: `h${i}`, title: `${i}`, ms: 100 - i, tier: i >= 45 ? 1 : 3, touches: [] })), r = pickWide(wire, { tier: 3, limit: 10 });
  assert.equal(r.length, 10); assert.equal(r.filter(h => h.tier === 1).length, 5); assert.equal(r[0].id, 'h0'); assert.equal(r.at(-1).id, 'h49');
});
t('model read: indices back to ids, impacts signed, tiers kept in range', () => {
  const batch = [{ id: 'a', tier: 2 }, { id: 'b', tier: 1 }];
  const v = validateRead({ items: [{ i: 0, tier: 1, impact: { USD: -0.5, XYZ: 1, GOLD: 2, EUR: 0, JPY: 'x', OIL: -3.4 }, why: 'w' }, { i: 7 }] }, batch);
  assert.deepEqual(v.value.a, { tier: 1, impact: { USD: -1, GOLD: 2, OIL: -2 }, why: 'w', book: null });
  assert.equal(validateRead({ items: [] }, batch).ok, false);
});
t('pick and text', () => {
  const wire = [{ title: 'A', ms: 10, tier: 1, touches: ['USD'], source: 'S' }, { title: 'B', ms: 9, tier: 3, touches: ['EUR'], source: 'S', read: { tier: 2, impact: { EUR: 1 }, why: 'y' } }, { title: 'C', ms: 1, tier: 1, touches: [], source: 'S' }];
  assert.deepEqual(pick(wire, { sinceMs: 5 }).map(h => h.title), ['A', 'B']);
  assert.deepEqual(pick(wire, { ccy: 'EUR' }).map(h => h.title), ['B']);
  assert.match(wireText([wire[1]]), /B — y \(EUR\+\)/);
  assert.match(wireText([{ ...wire[1], read: { impact: { USD: -2, EUR: 1 }, why: 'y' } }]), /\(USD−− EUR\+\)/);
});
t('the reader is told which way each bank is priced, and nothing about a bank with no price', () => {
  const s = pricedLines({ USD: { bank: 'Fed', m12: { bp: 57.1 } }, AUD: { bank: 'RBA', m12: { bp: -44.9 } }, CHF: { bank: 'SNB', m12: { bp: 3 } }, NZD: { bank: 'RBNZ', m12: null } });
  assert.equal(s, 'Fed (USD): rate RISES expected, about 0.57 points\nRBA (AUD): rate CUTS expected, about 0.45 points\nSNB (CHF): little change expected');
  assert.equal(pricedLines(undefined), '');
});
t('a whole London day can be asked for on top of the newest hours', () => {
  const d = ms => new Date(ms).toISOString().slice(0, 10), w = [{ id: 'a', ms: Date.parse('2027-01-03T10:00:00Z'), tier: 3, touches: [] }, { id: 'b', ms: Date.parse('2026-12-31T07:13:00Z'), tier: 3, touches: [] }, { id: 'c', ms: Date.parse('2026-12-30T07:13:00Z'), tier: 3, touches: [] }];
  const got = withDay([w[0]], w, { day: '2026-12-31', londonDate: d }); assert.deepEqual(got.map(h => h.id), ['a', 'b']); assert.deepEqual(withDay([w[0]], w, {}).map(h => h.id), ['a']);
  assert.equal(mergeWire([{ id: 'old', title: 'Old story here', ms: Date.now() - 100 * 3600e3, source: 'A' }], []).wire.length, 1, 'four days old is still kept');
});
console.log(`newsAnalyst: ${n} tests passed`);
