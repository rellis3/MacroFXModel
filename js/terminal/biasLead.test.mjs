// js/terminal/biasLead.test.mjs: the view's words (direction and conviction, never a size), what would change it, and the one
// "Levels & trade plan" fold (closed by default, remembered per viewer, storage failures tolerated).
//   node --test js/terminal/biasLead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load = (store) => { const g = {}; g.globalThis = g; if (store !== undefined) g.localStorage = store; vm.runInNewContext(fs.readFileSync(new URL('./biasLead.js', import.meta.url), 'utf8'), g); return g.biasLead; };
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('it is a classic script: runs with no module system and no document', () => { assert.equal(typeof load().strengthText, 'function'); });

test('the view headline is the direction and its conviction, never a size', () => {
  const B = load();
  assert.equal(B.strengthText({ rating: 'LONG', conviction: 'medium', size: 0.4 }), 'long, medium conviction');
  assert.equal(B.strengthText({ rating: 'STRONG_SHORT', conviction: 'high', size: 1 }, { viewer: true }), 'strongly bearish, high conviction');
  assert.equal(B.strengthText({ rating: 'FLAT', conviction: 'low', size: 0 }), 'flat');
  assert.equal(B.strengthText(null), 'no view');
  assert.doesNotMatch(B.strengthText({ rating: 'SHORT', conviction: 'low', size: 0.4 }), /0\.4/);
});

test('what would change it: held first, then a named change, then the card\'s invalidation', () => {
  const B = load();
  const rows = B.changeRows({ rating: 'SHORT', held: { wanted: 'LONG', why: 'x' }, changedBecause: 'CPI beat by 0.4pp', invalidation: 'A close above 1.0950.' });
  assert.equal(rows.map(r => r.k).join(), 'held,changed,change');
  assert.match(rows[0].text, /wanted long but named no input that changed/);
  const h = B.changeHtml(rows);
  assert.match(h, /What would change it<\/span><span>A close above 1\.0950\./);
  assert.equal(B.changeHtml([]), '');
  assert.match(B.changeHtml(B.ccyChangeRows({ bias: 1, held: { wanted: -1 } }, 'A dovish Fed.')), /wanted a bearish bias[\s\S]*A dovish Fed\./);
  assert.equal(B.stabilityText({ held: [{ name: 'JPY' }, { name: 'USDJPY' }], changed: [{ name: 'GOLD' }] }), '2 views held from yesterday (no changed input named): JPY, USDJPY · 1 changed side with a named input: GOLD');
  assert.equal(B.stabilityText(null), '');
});

test('the fold: closed by default, remembered once opened, nothing when there is no body, and a broken storage reads closed', () => {
  const s = mem(), B = load(s);
  assert.equal(B.isOpen(), false);
  const closed = B.foldHtml('<p>plan</p>', { hint: 'entry, size' });
  assert.match(closed, /^<details class="tf" data-tradefold><summary><span class="tf-t">Levels &amp; trade plan<\/span><span class="tf-h">entry, size<\/span><\/summary><div class="tf-b"><p>plan<\/p><\/div><\/details>$/);
  B.setOpen(true); assert.equal(B.isOpen(), true); assert.match(B.foldHtml('<p>x</p>'), /data-tradefold open>/);
  assert.equal(B.foldHtml(''), '');
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }, B2 = load(bad);
  assert.equal(B2.isOpen(), false); assert.doesNotThrow(() => B2.setOpen(true));
});

test('the page loads it before its own script, and the trade marks are hidden while the fold is shut', () => {
  const html = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('js/terminal/biasLead.js') > 0 && html.indexOf('js/terminal/biasLead.js') < html.search(/<script>\r?\n/), 'in <head>, before the page script');
  assert.match(load().CSS, /html:not\(\.tf-open\) \.tf-trade/);
  // the Playbooks panel became the desk's views (2026-11-29) and then the kept bias system's strongest calls (2026-12-22); the old size wording is gone from its cards
  assert.match(html, /<h2>The calls, card by card<\/h2>/); assert.doesNotMatch(html, /<h2>Playbooks<\/h2>/); assert.doesNotMatch(html, /<h2>The desk's views<\/h2>/);
});
