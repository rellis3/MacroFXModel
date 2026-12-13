// js/terminal/broadcastProgrammes.test.mjs: the extra programmes (weekly recap, release special), the opening hook and the Friday sign-off (Helix wave 4 items 9 and 13).
// Run: node js/terminal/broadcastProgrammes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { planBroadcast, openerLine, signoffLine, dateWords, SIGNOFF_TEXT, HOOKS } from './broadcastCore.js';

const fri = new Date('2026-11-27T21:10:00Z'), thu = new Date('2026-11-26T19:30:00Z'), friAm = new Date('2026-11-27T07:05:00Z');

test('the briefing opener is unchanged without a headline figure; with one it opens on the number, rotated by date', () => {
  const d = dateWords(friAm);
  assert.equal(openerLine({ date: d, part: 'morning' }), 'Good morning. This is Helix, with the morning briefing for Friday the twenty-seventh of November.');
  const head = { figure: { value: '2.4×', label: 'vs usual' } };
  const o = openerLine({ date: d, part: 'morning', head, when: 'this morning' });
  assert.ok(o.startsWith('2.4 times usual') && o.endsWith('This is Helix, with the morning briefing for Friday the twenty-seventh of November.'), o);
  const forms = new Set([0, 1, 2].map(k => openerLine({ date: { ...d, doy: k }, part: 'morning', head, when: 'today' }).split('Good')[0]));
  assert.equal(forms.size, HOOKS.length, 'three hooks, chosen by the day of the year');
});

test('the sign-off knows Friday night and the extra programmes', () => {
  assert.equal(signoffLine({ date: dateWords(thu), part: 'evening' }), SIGNOFF_TEXT);
  assert.match(signoffLine({ date: dateWords(fri), part: 'evening' }), /Until Monday, and have a good weekend\.$/);
  assert.equal(signoffLine({ date: dateWords(friAm), part: 'morning' }), SIGNOFF_TEXT);
  assert.match(signoffLine({ date: dateWords(fri), part: 'evening', programme: 'weekly' }), /^That is the week\. Description, not advice\./);
  assert.match(signoffLine({ date: dateWords(friAm), part: 'afternoon', programme: 'special' }), /evening briefing has the rest of the day/);
  for (const p of ['briefing', 'weekly', 'special']) assert.match(signoffLine({ date: dateWords(fri), part: 'evening', programme: p }), /Description, not advice/, 'the one disclaimer is always said');
});

test('the week in review (its own planner, weekProgrammeCore.js) and the release special have their own title and words', () => {
  const W = planBroadcast({ now: fri }, { hooks: [], programme: 'weekly', mode: 'quick' });
  assert.equal(W.programme, 'weekly'); assert.equal(W.items[0].title, 'THE WEEK IN REVIEW');
  assert.match(W.items[0].text, /with the week in review\. The week's data is not in yet/, "no week block: a short programme that says so, never the day's live scenes");
  assert.match(W.items[W.items.length - 1].text, /^That is the week in review\./);
  const at = new Date('2026-12-04T14:10:00Z');
  const S = planBroadcast({ now: at }, { hooks: [], programme: 'special', mode: 'short', release: { name: 'Non-Farm Employment Change', ccy: 'USD', hm: '13:30' } });
  assert.equal(S.items[0].title, 'THE RELEASE SPECIAL');
  assert.equal(S.items[0].text, 'Good afternoon. This is Helix, with a release special on the US jobs report, out at 13:30 London time. For households, this is about jobs and pay.');
  assert.match(S.items[S.items.length - 1].text, /^That is the special\./);
  assert.equal(planBroadcast({ now: at }, { hooks: [], programme: 'nonsense' }).programme, 'briefing', 'an unknown programme is the briefing');
});

test('releaseSay: a special names its release the way a person would', async () => {
  const { releaseSay } = await import('./broadcastCore.js');
  assert.equal(releaseSay('Core CPI m/m and Core CPI y/y and CPI m/m and CPI y/y', 'USD'), 'the US inflation figures');
  assert.equal(releaseSay('Federal Funds Rate and FOMC Economic Projections and FOMC Statement', 'USD'), 'the Fed rate decision');
  assert.equal(releaseSay('SNB Policy Rate', 'CHF'), 'the Swiss National Bank rate decision');
  assert.equal(releaseSay('Employment Change and Unemployment Rate', 'CAD'), 'the Canada jobs figures');
  assert.equal(releaseSay('ISM Services PMI', 'USD'), 'US ISM Services PMI');
  assert.equal(releaseSay('', 'USD'), 'the big release');
});

test('THE SPECIAL (owner 2026-12-12, "how about the specials too"): its first fact is the hook before the greeting and is not said twice; the stakes follow; one screen line in a Short', async () => {
  const at = new Date('2026-12-10T13:50:00Z'), rel = { name: 'Core CPI m/m and CPI y/y', ccy: 'USD', hm: '13:30' };
  const hooks = [{ id: 'relsnap1', build: () => ({ title: 'The reaction', view: 'session', text: 'US inflation printed 0.4 percent against 0.3 percent expected. In the first five minutes, gold fell 0.6 percent, 3.1 times its usual.' }) }];
  for (const mode of ['short', 'quick']) {
    const S = planBroadcast({ now: at }, { hooks, have: new Set(['session']), programme: 'special', mode, release: rel }), all = S.items.map(x => x.text).filter(Boolean).join(' ');
    assert.match(S.items[0].text, /^US inflation printed 0\.4 percent against 0\.3 percent expected\. Good afternoon\. This is Helix, with a release special on the US inflation figures, out at 13:30 London time\./, mode);
    assert.match(S.items[0].text, /For households, this is the cost of living/, `${mode}: the stakes`);
    assert.equal((all.match(/printed 0\.4 percent/g) ?? []).length, 1, `${mode}: the hook is not said again`);
    assert.match(all, /On the chart, this market's five-minute candles around the release\./, `${mode}: the voice says what is on screen`);
    if (mode === 'short') assert.doesNotMatch(S.items[0].text, /Why it matters/, 'a Short keeps the stakes only'); else assert.match(S.items[0].text, /Why it matters: the consumer price index tracks/);
  }
});

test('TO WATCH TODAY (owner 2026-12-12, Grok on the morning): before the morning sign-off, the big releases with their times and the test of the story; never in the evening', async () => {
  const { watchLine } = await import('./broadcastCore.js');
  const events = [{ time: '13:30', ccy: 'USD', event: 'CPI m/m' }, { time: '13:30', ccy: 'USD', event: 'CPI y/y' }, { time: '14:45', ccy: 'CAD', event: 'BOC Rate Statement' }, { time: '09:00', ccy: 'EUR', event: 'German buba report' }];
  assert.equal(watchLine({ events }, { against: 'Repo volumes falling back while spreads keep widening.' }),
    "To watch today: the US inflation figures at 13:30 and the Bank of Canada rate decision at 14:45 London time. And the test of this morning's story: repo volumes falling back while spreads keep widening.");
  assert.equal(watchLine({ events: [] }, null), '');
  const am = planBroadcast({ now: new Date('2026-12-10T07:05:00Z'), events }, { hooks: [], mode: 'quick' }), close = am.items[am.items.length - 1].text;
  assert.match(close, /^To watch today: the US inflation figures at 13:30/); assert.match(close, /That is the briefing\. Description, not advice\./);
  const pm = planBroadcast({ now: new Date('2026-12-10T21:05:00Z'), events }, { hooks: [], mode: 'quick' });
  assert.doesNotMatch(pm.items[pm.items.length - 1].text, /To watch today/);
});

test('the release scenarios on air (owner 2026-12-13): the count each side, the caveat always, never a call', async () => {
  const { scenarioSay, cbRecordSay } = await import('./weekProgrammeCore.js');
  const sc = { family: 'CAJOBS', direction: { id: 'usdcad' }, cases: [{ case: 'hot', n: 16, up: 4, down: 12 }, { case: 'cold', n: 11, up: 10, down: 1 }] };
  const t = scenarioSay(sc, 0);
  assert.match(t, /stronger than forecast, .* fell in the first half hour twelve times out of (sixteen|16); after one weaker, .* rose in the first half hour ten times out of eleven\./);
  assert.match(t, /did not carry on to the close/); assert.doesNotMatch(t, /\b(buy|sell|long|short)\b/i);
  assert.equal(scenarioSay({ cases: [] }), ''); assert.equal(scenarioSay(null), '');
  assert.match(cbRecordSay({ bank: 'the Bank of England', record: { n: 60, above: 1, inline: 57, below: 2, first: '2015-02-05' } }), /matched the consensus (fifty-seven|57) times out of (sixty|60)/);
});
