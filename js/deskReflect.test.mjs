// Tests for js/deskReflect.js.   node js/deskReflect.test.mjs
import assert from 'node:assert/strict';
import { reflectionSections, movers, memoryFeed, lessonThemes, lessonThemesText } from './deskReflect.js';
import { validateReflection } from './deskSchemas.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };

const run = { head: { ok: true, book: { global: { tone: 'risk_off' }, risks: ['NFP'], gaps: ['fed-path stale'], instruments: {
  EURUSD: { rating: 'SHORT', conviction: 'medium', size: 0.5, why: 'EUR weak' }, GOLD: { rating: 'SHORT', size: 1, why: 'USD firm' }, NQ: { rating: 'LONG', size: 1, why: 'x' } } } },
  debate: { global: { view: { tone: 'risk_off', conviction: 'medium', summary: 'Credit wider.' } }, currency: { view: { currencies: { USD: { bias: 1, why: 'Fed' } } } }, risk: { risk_conservative: { view: { warnings: ['Election'] } } } } };
const score = { eligible: true, S: 0.31, unweighted: 0.2, drift: -0.1, placebo: { mean: 0.01, p95: 0.4 }, control: { unweighted: 0.05 }, strong: { n: 0, mean: null }, plain: { n: 2, mean: 0.2 }, race: { resolved: 2, leanFirst: 1 },
  cards: { EURUSD: { dir: -1, R: 1.2, race: 1, size: 0.5 }, GOLD: { dir: -1, R: -0.4, race: -1, size: 1 }, NQ: { dir: 1, missing: 'no M1 bars in the window' } } };

t('the reviewer sees the score, every card with its result and the morning\'s rulings', () => {
  const s = Object.fromEntries(reflectionSections(run, score));
  assert.match(s['The score'], /Day score .*0\.31/); assert.match(s['The score'], /counts in the pre-registered test/);
  assert.match(s['Every live card, with its result'], /EURUSD: SHORT \(medium\) size 0\.5 · R 1\.2 u · lean-side p50 first/);
  assert.match(s['Every live card, with its result'], /NQ: LONG size 1 · not scored/);
  assert.equal(s["The morning's global ruling"].tone, 'risk_off');
  assert.deepEqual(s["The risk desk's warnings and the Head's risks"].warnings, ['Election']);
});

t('movers: the cards that made and lost the day, by size x R', () => {
  const m = movers(run, score);
  assert.equal(m.best[0].inst, 'EURUSD'); assert.equal(m.worst[0].inst, 'GOLD');
});

t('memory: newest first, labelled as anecdotes, lessons carried with their scope', () => {
  const ref = validateReflection({ headline: 'Short EUR worked, gold did not', lessons: [{ lesson: 'Check the real-yield chain before shorting gold on USD alone.', scope: 'asset', about: 'GOLD' }] }).value;
  const f = memoryFeed([{ date: '2026-11-04', score, reflection: ref, savedAt: 'a' }, { date: '2026-11-05', score: { S: -0.2 }, reflection: null, savedAt: 'b' }]);
  assert.match(f.label, /anecdotes.*not evidence/);
  assert.equal(f.days[0].date, '2026-11-05'); assert.equal(f.days[1].lessons[0], 'asset (GOLD): Check the real-yield chain before shorting gold on USD alone.');
  assert.equal(f.days[1].counts, true);
});

t('a reflection needs a headline and at least one lesson; at most five are kept', () => {
  assert.equal(validateReflection({ headline: 'x', lessons: [] }).ok, false);
  assert.equal(validateReflection({ lessons: [{ lesson: 'a' }] }).ok, false);
  assert.equal(validateReflection({ headline: 'x', lessons: Array.from({ length: 9 }, () => ({ lesson: 'a', scope: 'global' })) }).value.lessons.length, 5);
});


t('lesson themes: the same lesson on two days is a theme, one-offs are not, (scope, about) groups before word overlap', () => {
  const days = [
    { date: '2026-12-01', reflection: { lessons: [{ lesson: 'Gold cards sized 1 lost on NFP days; size gold at 0.5 into tier-1 US data.', scope: 'card', about: 'GOLD' }, { lesson: 'The 14:30 update helped once.', scope: 'process', about: '' }] } },
    { date: '2026-12-03', reflection: { lessons: [{ lesson: 'Gold was again sized 1 into US data and lost.', scope: 'card', about: 'gold' }, { lesson: 'STRONG conviction cards did no better than plain cards.', scope: 'conviction', about: '' }] } },
    { date: '2026-12-04', reflection: { lessons: [{ lesson: 'Plain cards matched STRONG conviction cards again; conviction did not add.', scope: 'conviction', about: '' }] } },
    { date: '2026-12-02', reflection: null },
  ];
  const th = lessonThemes(days);
  assert.deepEqual(th.map(x => [x.scope, x.about, x.count]), [['conviction', '', 2], ['card', 'gold', 2]], 'equal counts: the most recent first');
  assert.deepEqual(th[1].dates, ['2026-12-01', '2026-12-03']); assert.equal(th[0].latest, '2026-12-04'); assert.equal(th[1].lessons.length, 2);
  assert.deepEqual(lessonThemes(days, { min: 1 }).map(x => x.count), [2, 2, 1]);
  assert.deepEqual(lessonThemes([]), []); assert.deepEqual(lessonThemes(null), []);
  const txt = lessonThemesText(th, { days: 30 });
  assert.match(txt, /Not evidence, not tested/); assert.match(txt, /\[card · gold\] seen on 2 days \(2026-12-01, 2026-12-03\)/); assert.match(txt, /conviction did not add/);
  assert.match(lessonThemesText([], { days: 30 }), /no lesson recurred across the last 30/);
});

console.log(`deskReflect: ${n} tests passed`);
