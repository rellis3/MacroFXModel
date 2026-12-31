// js/learnClasses.test.mjs: node js/learnClasses.test.mjs. What a learner gets of the real classes in theory-lab/class/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classSet, learnerMay, classFile, keepSteps, learnerClass, learnerTiming, learnerIndex, minutesOf, scriptHash, cleanBlurb } from './learnClasses.js';
const dir = new URL('../theory-lab/class/', import.meta.url), json = f => { try { return JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')); } catch { return null; } };
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const ix = json('index.json'), ours = ix.classes.filter(c => learnerMay(c.slug));

t('three sets, and a learner may only have the Theory Lab one', () => {
  assert.equal(classSet('theta-decay'), 'theory'); assert.equal(classSet('action-edge-decay'), 'action'); assert.equal(classSet('institutional-x'), 'institutional'); assert.equal(classSet('cog-x'), 'cog');
  assert.equal(learnerMay('action-x', { institutional: true }), false); assert.equal(learnerMay('cog-x', { institutional: true }), false); assert.equal(learnerMay('institutional-x'), false); assert.equal(learnerMay('institutional-x', { institutional: true }), true);
  const l = learnerIndex(ix); assert.equal(l.classes.length, ours.length); assert.ok(l.classes.length > 100 && l.classes.length < ix.classes.length);
  assert.doesNotMatch(JSON.stringify(l), /"(?:lessons\/)?(?:action|institutional)-/); assert.doesNotMatch(JSON.stringify(l), /our (?:own )?(?:tests?|data|desk)/i);
});
t('only the four plain kinds of class file', () => {
  const p = '/theory-lab/class/';
  assert.deepEqual(classFile(p + 'index.json'), { kind: 'index' }); assert.deepEqual(classFile(p + 'theta-decay.json'), { kind: 'script', slug: 'theta-decay' });
  assert.deepEqual(classFile(p + 'theta-decay.timing.json'), { kind: 'timing', slug: 'theta-decay' }); assert.deepEqual(classFile(p + 'audio/theta-decay.m4a'), { kind: 'audio', slug: 'theta-decay' });
  for (const x of ['', 'audio/', 'audio/manifest.json', 'manifest.json', 'theta-decay.m4a', 'audio/theta-decay.json', '%61ction-x.json', '../class/x.json', 'a/b.json', 'X.json', 'x.json.bak', '/action-x.json']) assert.equal(classFile(p + x), null, x);
});
t('no learner class mentions what the desk tested, and each still has its lesson', () => {
  for (const { slug } of ours) {
    const c = json(slug + '.json'), l = learnerClass(c), text = JSON.stringify(l);
    assert.ok(!l.sources, slug); assert.ok(l.scenes.length >= 5 && keepSteps(c).filter(Boolean).length > 0.7 * keepSteps(c).length, `${slug} lost too much`);
    assert.doesNotMatch(text, /what our (?:own )?tests found|\b(?:this|our) (?:own )?desk\b|this (?:repo|project)\b|evidence ledger|our own tests?\b/i, slug);
    for (const s of l.scenes) s.steps.forEach((x, i) => { if (x.ask && i === s.steps.length - 1) assert.equal(c.scenes.find(y => y.steps.includes(x) || y.title === s.title)?.steps.at(-1).say, x.say, `${slug}: a question lost its answer`); });
  }
});
t('the timings match the cut script, and the jumps run forward over exactly the cut parts', () => {
  let timed = 0;
  for (const { slug } of ours) {
    const c = json(slug + '.json'), tm = json(slug + '.timing.json'), l = learnerTiming(c, tm); if (!l) continue; timed++;
    const cut = learnerClass(c); assert.equal(l.hash, scriptHash(cut), slug); assert.equal(l.steps.length, cut.scenes.flatMap(s => s.steps).length, slug);
    let at = 0; for (const [a, b] of l.skip) { assert.ok(a >= at && b > a && b <= tm.duration, `${slug} ${a} ${b}`); at = b; }
    const keep = keepSteps(c); tm.steps.forEach((s, i) => { const inside = l.skip.some(([a, b]) => s.start >= a && s.end <= b), hit = l.skip.some(([a, b]) => s.start < b - 1e-6 && s.end > a + 1e-6); assert.equal(inside, !keep[i], `${slug} step ${i}`); assert.equal(hit, !keep[i], `${slug} step ${i} clipped`); });
    assert.ok(minutesOf(l) >= 1 && minutesOf(l) <= Math.round(tm.duration / 60), slug);
  }
  assert.ok(timed > 100, `${timed} timed`);
  const c = json(ours[0].slug + '.json'); assert.equal(learnerTiming(c, { ...json(ours[0].slug + '.timing.json'), hash: 'old' }), null);
});
t('a description that loses its last part still reads', () => {
  assert.equal(cleanBlurb('Read a chain, follow a wall, GameStop in 2021, and what our tests found.'), 'Read a chain, follow a wall, and GameStop in 2021.');
  assert.equal(cleanBlurb('Why there is a spread, and what our data shows.'), 'Why there is a spread.'); assert.equal(cleanBlurb('One, two and three.'), 'One, two and three.');
});
console.log(`${n} passed`);
