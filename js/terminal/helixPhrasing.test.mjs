// js/terminal/helixPhrasing.test.mjs: the Helix phrasing voice (js/terminal/speech/phrasing.js; owner, 28 Nov 2026: "x ran, y ran, z ran ... talking human to human"). Verbs that follow
// the size of the move, size words that respect their band, the exact multiple once per scene, deterministic picks, and list grammar that groups a family moving together.
// Run: node --test js/terminal/helixPhrasing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { voice, seedOf, bandOf, VERBS, sizeWords, moversSay, groupOf, groupRuns, perfectToPast, VERB_WORDS } from './speech/phrasing.js';

const verbOf = t => t.split(' ')[t.startsWith('has ') || t.startsWith('is ') ? 1 : 0];

test('move verbs follow the direction AND the size: no "surged" for a small move, no "edged" for twice the usual', () => {
  assert.deepEqual([0.1, 0.5, 1.0, 2.0, 3.0].map(bandOf), ['flat', 'small', 'normal', 'big', 'huge']); assert.equal(bandOf(null), 'normal');
  const big = new Set(['surged', 'soared', 'tumbled', 'plunged', 'sank', 'jumped']), small = new Set(['edged', 'crept', 'inched', 'slipped', 'eased', 'dipped']);
  for (let i = 0; i < 40; i++) {
    const v = voice('2026-11-27', 'test', i);
    const s = v.move('up', 0.6, '0.3 percent'), b = v.move('down', 3.2, '3.6 percent'), n = v.move('up', 2.1, '0.4 percent');
    assert.ok(!big.has(verbOf(s)), s); assert.ok(small.has(verbOf(s)), s);
    assert.ok(['tumbled', 'plunged', 'sank'].includes(verbOf(b)), b);
    assert.ok(!small.has(verbOf(n)), `twice the usual is never edged: ${n}`);
  }
  assert.match(voice('x').move('down', 0.1, '0.05 percent'), /^(was little changed|barely moved|held steady), down 0\.05 percent$/);
  assert.match(voice('x').move('up', 1.0, '1.2 percent', { tense: 'perfect' }), /^has (risen|climbed|gained) 1\.2 percent$/);
  for (const d of ['up', 'down']) for (const b of ['small', 'normal', 'big', 'huge']) for (const [past] of VERBS[d][b]) assert.ok(VERB_WORDS.includes(past('X').split(' ')[0]), past('X'));
});

test('consecutive mentions in a scene get different verbs; the same day and scene always the same words', () => {
  const run = () => { const v = voice('2026-11-27', 'wkheat'); return [3.1, 2.8, 4.7, 2.6, 3.3].map(x => v.move('up', x, '1 percent')); };
  const a = run(); assert.deepEqual(run(), a, 'deterministic');
  assert.equal(new Set(a.slice(0, 3).map(verbOf)).size, 3, `three huge moves, three verbs: ${a.join(' | ')}`);
  for (let i = 1; i < a.length; i++) assert.notEqual(verbOf(a[i]), verbOf(a[i - 1]), a.join(' | '));
  assert.notDeepEqual(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'].map(d => voice(d, 'wkheat').move('up', 3, 'p')).filter((x, i, s) => s.indexOf(x) === i).length, 1, 'another day may pick other words');
  assert.equal(seedOf('a', 'b'), seedOf('a', 'b')); assert.notEqual(seedOf('a', 'b'), seedOf('b', 'a'));
});

test('size words respect their band and say the exact multiple once per scene', () => {
  assert.ok(sizeWords(0.5, 'day').every(s => /half/.test(s)), sizeWords(0.5, 'day').join(' | '));
  assert.ok(sizeWords(1.0, 'day').some(s => /usual size|typical-sized|normal day/.test(s)));
  assert.ok(sizeWords(2.0, 'day').every(s => /twice|double/.test(s)));
  assert.ok(sizeWords(5.5, 'week').every(s => /more than five normal weeks' worth/.test(s)), sizeWords(5.5, 'week').join(' | '));
  assert.ok(sizeWords(3.9, 'week').every(s => /nearly four/.test(s)));
  assert.ok(sizeWords(12, 'day').every(s => !/\d/.test(s) || /\b12\b/.test(s)), 'ten and over: the rounded number the old words said');
  for (const x of [0.2, 0.5, 0.8, 1, 1.3, 1.6, 2, 2.4, 3, 4.6, 8]) for (const u of ['day', 'week', 'half hour', 'move']) for (const s of sizeWords(x, u)) {
    assert.doesNotMatch(s, /times its usual/, s); assert.doesNotMatch(s, /\d\.\d/, `no new decimals: ${s}`);
  }
  const v = voice('d', 's');
  assert.equal(v.size(4.7, 'day', '4.7 times its usual day'), '4.7 times its usual day');
  assert.match(v.size(4.1, 'day', '4.1 times its usual day'), /about four normal days' worth$/, 'the second size is said in words');
});

test('list grammar: a family moving together is one sentence, the rest with openers; every percent is said', () => {
  const items = [{ key: 'US30', name: 'the Dow', dir: 1, p: '4.6 percent', x: 5.52, exact: '5.5 times its usual weekly move' }, { key: 'US2000', name: 'the Russell', dir: 1, p: '5.1 percent', x: 4.15 },
    { key: 'SPX500', name: 'the S and P', dir: 1, p: '4.1 percent', x: 3.86 }, { key: 'USDCAD', name: 'Dollar Loonie', dir: -1, p: '0.67 percent', x: 1.2 }];
  const t = moversSay(items, voice('2026-11-27', 'wkcandles'), { unit: 'week' }).join(' ');
  assert.match(t, /^US stocks had a huge week: the Dow \w+ 4\.6 percent, 5\.5 times its usual weekly move, while the Russell \w+ 5\.1 percent and the S and P \w+ 4\.1 percent, each roughly four normal weeks' worth\./, t);
  assert.match(t, /(By contrast|On the other side), Dollar Loonie \w+ 0\.67 percent, /);
  assert.equal((t.match(/times its usual/g) ?? []).length, 1);
  assert.equal(groupOf('NQ'), 'US stocks'); assert.equal(groupOf('GOLD'), 'metals'); assert.equal(groupOf('EURUSD'), 'currencies'); assert.equal(groupOf('XYZ'), null);
  assert.deepEqual(groupRuns([{ key: 'GOLD', dir: 1 }, { key: 'NQ', dir: 1 }, { key: 'SILVER', dir: 1 }]).map(r => r.items.map(i => i.key)), [['GOLD', 'SILVER'], ['NQ']]);
  assert.equal(perfectToPast('Gold has jumped 2.4 percent, and silver has fallen 1 percent; copper is little changed.'), 'Gold jumped 2.4 percent, and silver fell 1 percent; copper closed little changed.');
});
