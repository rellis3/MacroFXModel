// node js/jarvis/helixWeeklyEditorCore.test.mjs: the Weekly Editor's pack and guards (pure, no model).
import assert from 'node:assert/strict';
import { weeklyPack, applyWeekly, WEEKLY_SYSTEM, weeklyPrompt } from './helixWeeklyEditorCore.js';

const week = { ok: true, from: '2026-12-07', to: '2026-12-11', label: 'WEEK TO FRI 11 DEC',
  moves: [{ key: 'USDCAD', oc: 1.2, moveX: 2.1, hl: 1.6, rangeX: 1.4 }, { key: 'BRENT', oc: -6.3, moveX: 1.8, hl: 8.1, rangeX: 1.5 }], breadth: { n: 2, up: 1, dn: 1, flat: 0, wide: 2, narrow: 0 },
  days: [{ date: '2026-12-11', label: 'Fri 11 Dec', key: 'BRENT', oc: -5.4, x: 2.7, headline: 'Oil sinks' }],
  releases: [{ date: '2026-12-09', time: '19:00', ccy: 'USD', event: 'Federal Funds Rate', actual: '4.25%', forecast: '4.25%', previous: '4.00%', z: 0, react: [{ key: 'EURUSD', m30: 0.21, mClose: 0.4, x30: 1.8 }] }],
  cb: { decisions: [], priced: [], next: [] }, rates: { hy: { bp: 365, chgBp: 12 } }, cot: { reportDate: '2026-12-08', rows: [{ ccy: 'EUR', share: -12.5, chg: -1.1 }] }, chain: { broke: [], healed: [], stillBroken: [], days: [] }, score: null, next: [] };
const digest = { ok: true, week: { from: '2026-12-07', to: '2026-12-11', label: 'Mon 7 Dec to Fri 11 Dec' }, moves: [], reactions: [], chain: { days: [] }, next: [] };
const pack = weeklyPack(week, digest, { stories: [{ date: '2026-12-11', part: 'evening', headline: 'A Friday when news and prices disagreed', text: 'Brent fell 5.4%.' }] });

assert.equal(pack.scoreboard[0].market, 'US dollar / Can dollar', 'plain names, never trader nicknames');
assert.equal(pack.releases[0].reaction[0].vs_usual_half_hour, 1.8);
assert.equal(pack.days[0].day, 'Fri 11 Dec');
assert.ok(/NEVER SAY NEWS CAUSED/.test(WEEKLY_SYSTEM) && /NO HYPE/.test(WEEKLY_SYSTEM));
assert.ok(weeklyPrompt(pack).includes('"Fri 11 Dec"'));

const out = {
  headline: 'A week when the Fed did what it said and markets still moved',
  dek: 'Everyone expected the Fed to raise rates to 4.25%, and it did. Brent oil then fell 6.3% on the week anyway.',
  story: { title: 'Expected news, unexpected week', text: 'The Fed raised rates to 4.25%, as forecast. Brent exploded lower. The decision caused the dollar to fall. Brent fell 6.3% over the week, 1.8 times a usual week. Credit spreads widened 12bp to 365bp.' },
  puzzle: { title: 'Calm news, busy prices', text: 'The decision was exactly as forecast, yet the euro against the dollar moved 1.8 times its usual half hour straight after. It fell 9.9% somewhere.' },
  layers: [
    { title: 'The Fed', expected: 'A rise to 4.25%.', happened: 'A rise to 4.25%.', reaction: 'The euro rose 0.21% in the half hour after.', story_told: 'People said the message mattered more than the move.' },
    { title: 'Oil', expected: 'Talk of supply trouble.', happened: 'Brent fell 6.3% on the week.', reaction: 'A big week, 1.8 times usual.', story_told: 'Nobody has a tidy explanation.' },
  ],
  people: 'Speculators were net short the euro, at 12.5% of open interest. You should buy the euro now.',
  days: [{ day: 'Fri 11 Dec', text: 'Brent fell 5.4%, 2.7 times its usual day.' }, { day: 'Sat 12 Dec', text: 'not a day given' }],
  next: 'Next week brings more central banks.', signoff: 'Have a quiet weekend.',
};
const a = applyWeekly(out, pack);
assert.ok(a.ok, 'headline, story and two layers survive');
assert.ok(!/exploded/.test(a.fields.story.text), 'hype verb dropped');
assert.ok(!/caused/.test(a.fields.story.text), 'cause claim dropped');
assert.ok(/1\.8 times a usual week/.test(a.fields.story.text) && /365bp/.test(a.fields.story.text));
assert.ok(!/9\.9/.test(a.fields.puzzle.text), 'a number not in the pack is dropped');
assert.ok(!/buy the euro/.test(a.fields.people) && /12\.5%/.test(a.fields.people), 'trade call dropped, positioning kept');
assert.deepEqual(a.fields.days.map(x => x.day), ['Fri 11 Dec'], 'only the days given');
assert.equal(a.dropped.filter(x => x.why === 'hype word').length, 1);
assert.equal(a.dropped.filter(x => /cause claim/.test(x.why)).length, 1);
assert.equal(applyWeekly({ headline: 'H', story: { text: 'Brent fell 6.3%.' }, layers: [] }, pack).ok, false, 'too little survived');
console.log('helixWeeklyEditorCore: ok');
