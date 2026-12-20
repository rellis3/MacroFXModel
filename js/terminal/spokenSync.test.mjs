import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceEnvelope, levelAt, rippleLevel, findMentions, mentionAt, markName, buildCues } from './spokenSync.js';
import { spokenAliases, spokenName } from './jarvisNames.js';
import { pulseTrain } from './helixLogo.js';

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const entry = k => ({ key: k, names: spokenAliases(k) });

test('voiceEnvelope: silence is 0, a loud passage is near 1, and it follows the clip in time', () => {
  const sr = 8000, x = new Float32Array(sr * 2);                       // 1 s of silence, then 1 s of tone
  for (let i = sr; i < 2 * sr; i++) x[i] = 0.5 * Math.sin(i / 5);
  const env = voiceEnvelope(x, sr, 50);
  assert.equal(env.length, 100);
  assert.ok(levelAt(env, 50, 0.5) < 0.02, 'silent half');
  assert.ok(levelAt(env, 50, 1.6) > 0.9, 'voiced half');
  assert.equal(levelAt(env, 50, -1), 0); assert.equal(levelAt(env, 50, 9), 0);
  for (const v of env) assert.ok(v >= 0 && v <= 1);
});
test('voiceEnvelope: an empty or all-silent clip gives zeros, never NaN', () => {
  assert.equal(voiceEnvelope(new Float32Array(0), 8000).length, 0);
  assert.equal(voiceEnvelope(null, 8000).length, 0);
  const env = voiceEnvelope(new Float32Array(4000), 8000, 50);
  assert.ok([...env].every(v => v === 0));
});
test('rippleLevel stays inside 0..1', () => { for (let t = 0; t < 5000; t += 7) { const v = rippleLevel(t); assert.ok(v > 0.2 && v < 0.9); } });

test('findMentions: markets are found in the order they are said, as fractions of the line', () => {
  const text = `The biggest moves: ${spokenName('GOLD')} up 2.1 percent, ${spokenName('NQ')} down 1.4 percent and ${spokenName('EURUSD')} up 0.6 percent.`;
  const m = findMentions(text, ['EURUSD', 'NQ', 'GOLD'].map(entry));
  assert.deepEqual(m.map(x => x.key), ['GOLD', 'NQ', 'EURUSD']);
  assert.equal(m[2].name, 'euro against the dollar');
  for (const x of m) { assert.ok(x.from >= 0 && x.to <= 1 && x.from < x.to); assert.equal(text.slice(Math.round(x.from * text.length), Math.round(x.to * text.length)), x.name); }
});
test('findMentions: the longer name wins, and "dollar" alone is not found inside a named dollar', () => {
  const text = 'The Australian dollar led, the dollar lagged, and the euro against the dollar was flat.';
  const m = findMentions(text, ['USD', 'AUD', 'EUR', 'EURUSD'].map(entry));
  assert.deepEqual(m.map(x => x.key), ['AUD', 'USD', 'EURUSD']);
  assert.deepEqual(findMentions('The Canadian dollar fell.', [entry('USD')]), []);
});
test('findMentions: whole words only, any case, display names and plain labels too', () => {
  assert.deepEqual(findMentions('Golden week in Japan.', [entry('GOLD')]), []);
  assert.deepEqual(findMentions('GOLD rose. The S and P fell.', [entry('GOLD'), entry('S&P 500')]).map(x => x.key), ['GOLD', 'S&P 500']);
  assert.deepEqual(findMentions('High yield spreads widened.', [{ key: 'row3', names: spokenAliases('High yield') }]).map(x => x.key), ['row3']);
  assert.deepEqual(findMentions('', [entry('GOLD')]), []); assert.deepEqual(findMentions('gold', null), []);
});
test('mentionAt: a name lights as it is said, holds briefly, and hands over to the next', () => {
  const m = [{ key: 'A', name: 'a', from: 0.2, to: 0.25 }, { key: 'B', name: 'b', from: 0.3, to: 0.35 }, { key: 'C', name: 'c', from: 0.8, to: 0.85 }];
  assert.equal(mentionAt(m, 0.1), null);
  assert.equal(mentionAt(m, 0.19).key, 'A');                           // a touch early
  assert.equal(mentionAt(m, 0.29).key, 'B');                           // the next one takes over
  assert.equal(mentionAt(m, 0.46).key, 'B');                           // held after its name
  assert.equal(mentionAt(m, 0.6), null);                               // then released
  assert.equal(mentionAt(m, 0.9).key, 'C'); assert.equal(mentionAt(m, 1), null);
  assert.equal(mentionAt([], 0.5), null); assert.equal(mentionAt(m, NaN), null);
});
test('markName: marks the named words, escapes the rest, and leaves a chunk without the name alone', () => {
  assert.equal(markName('Gold <up> 2%', 'gold', esc), '<b class="hot">Gold</b> &lt;up&gt; 2%');
  assert.equal(markName('Nasdaq down', 'gold', esc), 'Nasdaq down');
  assert.equal(markName('a & b', null, esc), 'a &amp; b');
});
test('buildCues: things said the same way are one target, with every key and row to light', () => {
  const items = [{ label: 'NQ', key: 'NQ' }, { label: 'Growth stocks (Nasdaq)', key: 'nq' }, { label: 'Nasdaq', row: 'r1' }, { label: 'EUR', row: 'r2' }, { label: 'EUR/USD', key: 'eurusd' }, { label: 'EURUSD', key: 'EURUSD' }, { label: 'Fear gauge (VIX)', key: 'vix' }];
  const { mentions, targets } = buildCues('Nasdaq fell, the VIX rose, the euro gained and the euro against the dollar is flat.', items);
  assert.equal(mentions.length, 4);
  const [nq, vix, eur, eurusd] = mentions.map(m => targets.get(m.key));
  assert.deepEqual([...nq.keys].sort(), ['NQ', 'nq']); assert.deepEqual(nq.rows, ['r1']);
  assert.deepEqual([...vix.keys], ['vix']);
  assert.deepEqual(eur.rows, ['r2']); assert.equal(eur.keys.size, 0);
  assert.deepEqual([...eurusd.keys].sort(), ['EURUSD', 'eurusd']);
  assert.deepEqual(buildCues('Nothing named here.', items).mentions, []);
  assert.deepEqual(buildCues('gold', null).mentions, []);
});
test('pulseTrain: a pulse made at the centre is read further out as it ages, and fades off the end', () => {
  const t = pulseTrain(10); assert.equal(t.peak(), 0);
  t.push(1); assert.equal(t.at(0), 1); assert.equal(t.at(1), 0);
  for (let i = 0; i < 9; i++) t.push(0);
  assert.equal(t.at(0), 0); assert.equal(t.at(1), 1); assert.equal(t.peak(), 1);
  t.push(0); assert.equal(t.peak(), 0);
  t.push(7); assert.equal(t.at(-3), 1); t.push(NaN); assert.equal(t.at(0), 0);      // clamped, never NaN
});
