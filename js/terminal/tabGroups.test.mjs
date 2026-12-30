// node --test js/terminal/tabGroups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GROUPS, VIEW_LABEL, groupOf, pillsFor, visibleGroups, pageOf, tabOf, viewOf } from './tabGroupsCore.js';
import { SUB_IDS as MACRO_SUBS } from './macroSubtabs.js';
import { OV_SUBS, CALLS_SUB } from './overviewSubtabs.js';

const html = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
const nav = html.slice(html.indexOf('id="tabs"'), html.indexOf('</nav>', html.indexOf('id="tabs"')));
const tabs = [...nav.matchAll(/<button[^>]*data-t="([\w-]+)"/g)].map(m => m[1]);

test('every tab button in the page has a page in the nav, every page is a real tab, and no page is listed twice (nothing lost, nothing invented)', () => {
  assert.ok(tabs.length >= 20, 'found the tab buttons');
  const seen = GROUPS.flatMap(g => g.tabs);
  assert.equal(new Set(seen).size, seen.length, 'a page is in two groups');
  for (const t of tabs) assert.ok(seen.some(p => tabOf(p) === t), `tab "${t}" is in no nav group, so it would vanish from the navigation`);
  for (const p of seen) assert.ok(tabs.includes(tabOf(p)), `group lists "${p}", whose tab is not a tab button`);
});
// 2026-12-30: the order along the bar changed (site map, approved change 1: "Yes to all six"); the eight tabs and what sits under each are the 27 Dec ones.
test('eight tabs and a quiet More: the layout the owner approved on 2026-12-27', () => {
  assert.deepEqual(GROUPS.filter(g => !g.quiet).map(g => g.label), ['Today', 'Currencies', 'Markets', 'Rates', 'Macro', 'Calendar & News', 'Options', 'Record']);
  assert.deepEqual(GROUPS.filter(g => g.quiet).map(g => g.tabs), [['workspace', 'media', 'infomap', 'datastatus']]);
  assert.deepEqual(GROUPS.find(g => g.id === 'today').tabs, ['overview', 'changed', 'today', 'read']);      // Chain and Trader's read fold into Today
  assert.ok(['corr', 'insight'].every(t => groupOf(t) === 'markets'));
  assert.equal(groupOf('oireplay'), 'opts');
});
test('views: every Macro section is one page, split between Macro and Rates; the calls are one Overview section under Record; each view has a label', () => {
  const macro = GROUPS.flatMap(g => g.tabs).filter(p => tabOf(p) === 'macro').map(viewOf);
  assert.deepEqual([...macro].sort(), [...MACRO_SUBS].sort(), 'each Macro section is reachable, once');
  assert.deepEqual(GROUPS.find(g => g.id === 'rates').tabs, ['macro@policy', 'macro@rates']);
  assert.equal(GROUPS.find(g => g.id === 'record').tabs[0], `overview@${CALLS_SUB}`);
  assert.ok(OV_SUBS.some(s => s.id === CALLS_SUB));
  for (const p of GROUPS.flatMap(g => g.tabs).filter(viewOf)) assert.ok(VIEW_LABEL[p], `${p} has a pill label`);
});
test('the nav follows the open view: pageOf and groupOf', () => {
  assert.equal(pageOf('macro', 'policy'), 'macro@policy'); assert.equal(groupOf('macro@policy'), 'rates'); assert.equal(groupOf('macro@credit'), 'macro');
  // 2026-12-30: Rates now sits before Macro in the bar, so the first listed section of the Macro tab is Rates & central banks (also the section the tab itself opens on first)
  assert.equal(pageOf('macro', null), 'macro@policy', 'the Macro tab before a section is known');
  assert.equal(pageOf('overview', 'currencies'), 'overview'); assert.equal(groupOf(pageOf('overview', 'currencies')), 'today');
  assert.equal(pageOf('overview', CALLS_SUB), `overview@${CALLS_SUB}`); assert.equal(groupOf(pageOf('overview', CALLS_SUB)), 'record');
  assert.equal(groupOf('pair'), 'markets'); assert.equal(groupOf('today'), 'today');       // the tab called today is the Chain
  assert.equal(groupOf('nope'), null); assert.equal(pageOf('nope'), null);
});
test('visibility under access rules: a tab switched off takes its views with it; one view can be off alone', () => {
  // 2026-12-30 (site map step 2): Pair is the first pill of Markets
  assert.deepEqual(pillsFor('markets', new Set(['deep', 'kchart', 'river'])), ['pair', 'monitor', 'assets', 'world', 'corr', 'insight']);
  assert.ok(!visibleGroups(new Set(['workspace', 'infomap', 'media', 'datastatus'])).some(g => g.id === 'tools'));
  assert.ok(!visibleGroups(new Set(['macro'])).some(g => g.id === 'macro' || g.id === 'rates'));
  assert.deepEqual(pillsFor('record', new Set([`overview@${CALLS_SUB}`])), ['charts', 'ana', 'replay']);
  assert.deepEqual(pillsFor('today', new Set([`overview@${CALLS_SUB}`])), ['overview', 'changed', 'today', 'read']);
  assert.ok(visibleGroups().length === GROUPS.length);
});
