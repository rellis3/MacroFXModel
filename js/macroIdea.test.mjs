// Tests for js/macroIdea.js.   node js/macroIdea.test.mjs
import { buildIdea } from './macroIdea.js';
import { evaluateChain, CHAIN_NODES } from './macroChain.js';
let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const f = k => CHAIN_NODES[k].floor;
// oil up hard, inflation pricing up, but the 10-year falls: oil-bei holds, bei-us10y breaks
const vals = { oil: { delta: f('oil') * 4, last: 1 }, bei: { delta: f('bei') * 3, last: 1 }, us10y: { delta: -f('us10y') * 3, last: 1 }, real: { delta: f('real') * 1.2, last: 1 } };
const links = evaluateChain(vals);
const idea = buildIdea({ links, events: [{ ms: 5, ccy: 'USD', event: 'CPI', impact: 'high' }, { ms: 9, ccy: 'EUR', event: 'PMI', impact: 'medium' }], rangePressure: { on: 2, n: 5 }, nowMs: 1 });
ok('with moving links an idea is built with eight questions in three groups', idea && idea.q.length === 8 && ['view', 'timing', 'trade'].every(g => idea.q.some(x => x.g === g)));
ok('a broken link is chosen as the story and named as the pattern', idea.broken && /did not follow/.test(idea.pattern));
ok('the chain has at least two markets and every step names a market', idea.steps.length >= 2 && idea.steps.every(s => s.label));
ok('the calendar question uses only high-impact releases', /CPI/.test(idea.q[5].body) && !/PMI/.test(idea.q[5].body));
ok('without the CFTC report it says positioning is not loaded', /not loaded/.test(idea.q[3].body));
const withCot = buildIdea({ links, crowding: [{ sym: 'EUR', state: 'crowded short' }, { sym: 'GBP', state: 'mid-range' }], cotDate: '2026-10-20' });
ok('with the CFTC report it names the crowded markets and the report date, and keeps to who must act', /EUR \(short\)/.test(withCot.q[3].body) && /2026-10-20/.test(withCot.q[3].body) && /not which way price goes/.test(withCot.q[3].body) && !/GBP/.test(withCot.q[3].body));
ok('it never gives a trade level or a direction forecast', !/\b(stop|target|buy|sell|short|long)\b|will (rise|fall)/i.test(idea.q.map(x => x.body).join(' ')));
ok('nothing judged means no idea', buildIdea({ links: evaluateChain({}) }) === null && buildIdea({}) === null);
ok('question zero filters by timeframe and says slow structural stories are not measured', idea.q0.n === 0 && /noise band/.test(idea.q0.body) && /not measured here/.test(idea.q0.body));
ok('there are at least three ways it could go and one is the steady state', idea.scenarios.length >= 3 && idea.scenarios.some(s => /Nothing happens/.test(s.name)));
ok('scenarios carry no probabilities or price targets', !/\d+\s*%|chance|likely|probab/i.test(idea.scenarios.map(s => s.what).join(' ')));
const loaded = buildIdea({ links, rangePressure: { on: 3, n: 5 } }), calm = buildIdea({ links, rangePressure: { on: 0, n: 5 } });
ok('a loaded spring is named only when the bigger-day signals are on, with the count', loaded.patterns.some(p => /loaded/.test(p.name) && /3 of 5/.test(p.why)) && !calm.patterns.some(p => /loaded/.test(p.name)));
// (review 2026-12-25) the Chain page ranks links by how unusual their quieter end is; the newsletter passes no rank and keeps its own rule
{ const r = id => Object.fromEntries(links.filter(l => l.verdict).map(l => [l.id, l.id === id ? 0.97 : 0.3])), held = links.find(l => l.verdict === 'holding' || l.verdict === 'held') ?? links.find(l => l.verdict && l.verdict !== 'broken' && l.verdict !== 'quiet');
  const hid = held?.id ?? 'oil-bei', p = buildIdea({ links, rank: r(hid), minRank: 0.9 });
  ok('ranked: the most unusual link is the story even when another link is broken', p?.storyId === hid && p.pctl === 97, `${p?.storyId} ${p?.pctl}`);
  ok('ranked: ordinary moves give no story', buildIdea({ links, rank: r('none'), minRank: 0.9 }) === null);
  ok('ranked: the filter question states the percentile, not a noise multiple', /at least 97%/.test(p.q0.body) && !/twice their noise/.test(p.q0.body));
  ok('every step carries the move it states', p.steps.every(s => Number.isFinite(s.delta)));
  ok('unranked: no percentile is claimed', idea.pctl === undefined && idea.storyId === buildIdea({ links }).storyId); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
