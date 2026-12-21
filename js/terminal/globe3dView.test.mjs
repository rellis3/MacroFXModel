import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { themePalette, hitAt } from './globe3dView.js';
import { SURFACES } from './tabRegistry.js';

test('the terminal\'s globe draws in the same theme tokens the HUD reads, so the two match', () => {
  const asked = [], pal = themePalette((n, d) => { asked.push(n); return `tok-${n}`; });
  assert.deepEqual(pal, { up: 'tok-up', dn: 'tok-dn', gold: 'tok-gold', blue: 'tok-blue2', tx: 'tok-tx', tx2: 'tok-tx2', cy: 'tok-teal' });
  const hud = fs.readFileSync(new URL('./jarvisView.js', import.meta.url), 'utf8');
  for (const n of ['up', 'dn', 'gold', 'blue2', 'tx', 'tx2', 'teal']) assert.ok(hud.includes(`tok('${n}'`), `the HUD reads --${n} too`);
  assert.deepEqual(themePalette((n, d) => d).blue, 'dodgerblue', 'a token the page cannot read falls back, never undefined');
});
test('a click picks the nearest target within reach, and nothing when none is near', () => {
  const hits = [['mg:layer:credit', 100, 20], ['mg:b:US', 300, 200], ['mg:b:CA', 310, 190]];
  assert.equal(hitAt(hits, 104, 22), 'mg:layer:credit'); assert.equal(hitAt(hits, 308, 192), 'mg:b:CA'); assert.equal(hitAt(hits, 301, 201), 'mg:b:US');
  assert.equal(hitAt(hits, 500, 500), null); assert.equal(hitAt([], 1, 1), null); assert.equal(hitAt(null, 1, 1), null);
});
test('it is a registered preview surface, and it hosts the globe rather than copying it', () => {
  const s = SURFACES.find(x => x.id === 'widget.globe3d'); assert.ok(s && s.hidden === 'preview' && s.kind === 'widget');
  const src = fs.readFileSync(new URL('./globe3dView.js', import.meta.url), 'utf8');
  assert.match(src, /setupMoneyGlobe/); assert.match(src, /glStandalone/); assert.doesNotMatch(src, /THREE\.(Mesh|Points|Scene)/, 'no drawing of its own');
});
