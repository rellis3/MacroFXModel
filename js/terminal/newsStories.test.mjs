// The wire grouped by story (site review 2026-12-29): js/terminal/newsStories.js and its drawing in js/terminal/newsView.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { groupStories, storyCountText } from './newsStories.js';
import { storyListHtml } from './newsView.js';

const t0 = Date.UTC(2026, 11, 28, 12, 0), mk = (title, m, extra = {}) => ({ title, ms: t0 + m * 60e3, source: 'Reuters', tier: 2, ...extra });
const CUBA = [mk('US strikes Cuba, oil jumps', 0), mk('Kremlin condemns strikes on Cuba', 30), mk('Dollar firms after Cuba strikes', 60), mk('Cuban president rejects US justification for strike', 75)];

test('headlines that name the same thing are one story: count, first print, latest headline, every headline kept', () => {
  const g = groupStories([...CUBA, mk('Gold slips as yields climb', 90), mk('Euro struggles near lows ahead of year-end', 20)]);
  const st = g.filter(e => e.story);
  assert.equal(st.length, 1);
  assert.equal(st[0].label, 'Cuba · strike'); assert.equal(st[0].count, 4);
  assert.equal(st[0].firstMs, t0); assert.equal(st[0].latest.title, 'Cuban president rejects US justification for strike');
  assert.equal(g.reduce((a, e) => a + e.items.length, 0), 6, 'nothing dropped');
  assert.deepEqual(g.map(e => e.latest.title)[0], 'Gold slips as yields climb', 'newest entry first, story or not');
  assert.equal(storyCountText(g), '6 headlines: 1 story (4 headlines) and 2 on their own');
});

test('the wire\'s everyday words never make a story, and a word written without a capital is not a name', () => {
  const g = groupStories([mk('Dollar rises as stocks fall', 0), mk('Dollar holds gains, stocks mixed', 10), mk('Stocks slip while dollar firms', 20), mk('Israel denies strikes near Beirut', 30), mk('Port workers call strikes over pay', 40), mk('Union strikes spread to rail', 50)]);
  assert.equal(g.filter(e => e.story).length, 0);
  assert.equal(storyCountText(g), '6 headlines');
});

test('a name with nothing travelling with it is not a story (a country in three unrelated headlines)', () => {
  const g = groupStories([mk("Chess: India's Venkatesh wins world rapid title", 0), mk("India's Yes Bank rises on stake talk", 10), mk('Monsoon rains flood roads across India', 20)]);
  assert.equal(g.filter(e => e.story).length, 0);
});

test('two runs of the same name more than the window apart are two stories; fewer than three headlines is no story', () => {
  const late = CUBA.slice(0, 3).map((h, i) => ({ ...h, ms: h.ms + 60 * 3600e3 + i }));
  assert.equal(groupStories([...CUBA.slice(0, 3), ...late]).filter(e => e.story).length, 2);
  assert.equal(groupStories(CUBA.slice(0, 2)).filter(e => e.story).length, 0);
  assert.deepEqual(groupStories([]), []); assert.deepEqual(groupStories(null), []);
});

test('storyListHtml: one card per story with its count and first print, the rest folded; a lone headline drawn as before', () => {
  const items = [...CUBA.slice(0, 3), mk('Gold slips as yields climb', 90)];
  const html = storyListHtml(items, { now: t0 + 120 * 60e3 });
  assert.equal((html.match(/class="nt-story"/g) ?? []).length, 1);
  assert.match(html, /<b>Cuba · strikes?<\/b> <span class="muted">3 headlines · first print 12:00 · latest 13:00<\/span>/);
  assert.match(html, /the other 2 headlines on this story/);
  assert.equal((html.match(/class="nt-row/g) ?? []).length, 4, 'every headline is still in the page');
  assert.match(storyListHtml(items, { now: t0, open: new Set(['Cuba']) }), /<details class="nt-story-more" open>/);
});
