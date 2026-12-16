import test from 'node:test'; import assert from 'node:assert/strict';
import { addBreaths, gapsOf, breathFor, wavOf, BREATH } from './voiceBreath.js';
const sr = 24000, tone = s => Float32Array.from({ length: Math.round(s * sr) }, (_, i) => 0.2 * Math.sin(i / 9)), hush = s => new Float32Array(Math.round(s * sr));
const join = (...p) => { const y = new Float32Array(p.reduce((a, x) => a + x.length, 0)); let k = 0; for (const x of p) { y.set(x, k); k += x.length; } return y; };
test('a comma gap is widened, more after a long phrase; a full stop and a consonant are left alone', () => {
  const x = join(hush(.2), tone(1), hush(.2), tone(6), hush(.2), tone(1), hush(.97), tone(1), hush(.08), tone(1), hush(.9)), g = gapsOf(addBreaths(x, sr), sr);
  assert.equal(g.length, 3);
  assert.ok(Math.abs(g[0].len - BREATH.short) < .03); assert.ok(Math.abs(g[1].len - BREATH.long) < .03); assert.ok(Math.abs(g[2].len - .97) < .03);
  assert.ok(breathFor(2) < breathFor(4));
});
test('no speech is lost: take the added silence away and the same samples are left', () => {
  const x = join(tone(2), hush(.2), tone(3)), y = addBreaths(x, sr); assert.ok(y.length > x.length);
  assert.deepEqual(y.filter(v => v !== 0), x.filter(v => v !== 0));
});
test('nothing to widen: the same clip back; the WAV header is right', () => {
  const x = join(tone(1), hush(1), tone(1)); assert.equal(addBreaths(x, sr), x);
  const v = new DataView(wavOf(x, sr)); assert.equal(v.getUint32(24, true), sr); assert.equal(v.getUint32(40, true), x.length * 2);
});
