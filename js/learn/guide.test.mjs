// js/learn/guide.test.mjs: node js/learn/guide.test.mjs
// Every dashboard page a learner can be given has a "How this works", and it reaches them (js/learn/guide.js, js/learnHub.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './guide.js';
import { ITEMS, isMainZone, switchable, assetsOf } from '../learnHub.js';
const { G, W } = globalThis.LEARN_GUIDE, root = new URL('../../', import.meta.url), read = f => { try { return fs.readFileSync(new URL('.' + f, root), 'utf8'); } catch { return null; } };
// The five games explain themselves on their first screen.
const OWN = ['ghost', 'prophet', 'tank', 'wall', 'thousand'];
let n = 0;
for (const [k, g] of Object.entries(G)) {
  assert.ok(g.what && g.tip && g.steps.length === 3 && g.words.length && g.words.every(w => W[w]), k); n++;
  assert.match(read(`/${k}.html`) ?? '', new RegExp(`guide\\.js" data-guide="${k}"`), `${k}.html does not load its guide`);
}
for (const i of ITEMS.filter(i => isMainZone(i) && switchable(i) && !OWN.includes(i.id))) {
  const k = i.href.replace(/^\/|\.html$/g, ''); assert.ok(G[k], `${i.id}: no guide for ${k}`);
  assert.ok(assetsOf(i.href, read).has('/js/learn/guide.js'), `${i.id}: a learner would not be served the guide`); n++;
}
console.log(`ok ${n} checks`);
