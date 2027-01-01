// js/classMotion.test.mjs: node js/classMotion.test.mjs. Every moving class scene exists, and its sentence starts match the class's recording
// (when they don't, the player silently falls back to the whiteboard).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lab = new URL('../theory-lab/', import.meta.url), read = f => fs.readFileSync(new URL(f, lab), 'utf8');
const src = read('assets/motion-scenes.js'), table = Object.fromEntries([...src.slice(src.lastIndexOf('M.cues({')).matchAll(/'([a-z0-9-]+)': (\[[^\]]*\])/g)].map(m => [m[1], JSON.parse(m[2])]));
const drawn = new Set([...(src + read('assets/motion.js')).matchAll(/(?:M\.add\(|SCENES\[)'([a-z0-9-]+)'/g)].map(m => m[1]));
const used = [];
for (const f of fs.readdirSync(new URL('class/', lab)).filter(f => f.endsWith('.json') && !f.endsWith('.timing.json') && f !== 'index.json')) {
  const c = JSON.parse(read('class/' + f)); if (!c.scenes?.some(s => s.motion)) continue;
  const steps = JSON.parse(read('class/' + f.replace('.json', '.timing.json'))).steps; let at = 0;
  for (const s of c.scenes) {
    const told = steps.slice(at, at + s.steps.length); at += s.steps.length; if (!s.motion) continue;
    used.push(s.motion); assert.ok(drawn.has(s.motion), `${f}: no moving picture called ${s.motion}`);
    assert.ok(s.steps.some(x => x.do?.length), `${f}: ${s.motion} needs its whiteboard as the fallback`);
    const want = table[s.motion]; if (!want) continue;
    const starts = told.flatMap(x => x.sents.map(y => y[0] - told[0].start));
    assert.equal(starts.length, want.length, `${f}: ${s.motion} sentence count`); starts.forEach((x, i) => assert.ok(Math.abs(x - want[i]) < .05, `${f}: ${s.motion} sentence ${i + 1} at ${x}, cue ${want[i]}`));
  }
}
assert.deepEqual(Object.keys(table).filter(n => !used.includes(n)), [], 'scenes no class uses'); assert.ok(used.length >= 52, `${used.length} used`);
console.log(`${used.length} moving scenes match their recordings`);
