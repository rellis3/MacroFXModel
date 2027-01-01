// ONE REASON PER CURRENCY ON EVERY PAGE (owner, 31 Dec 2026: "make all pages say the same thing and not contradict").
// It was "fixed" four times by correcting sentences, and came back each time the market moved, because nothing compared the pages. This does: the same made-up market day goes to
// the writers behind Today, Currencies, Pair, Rates and Economy, thousands of times over, and any two answers that disagree about a currency fail the push.
// Not covered here: panels that do not name a reason for a currency, the desk run's own commentary, and headlines quoted as headlines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { why } from './worldStoryCore.js';
import { plainWhy, oneLine } from './todayPlain.js';
import { ccyStory, ccyStoryHtml, ratesMeaning, dataMeaning, EIGHT } from './linkStoryCore.js';
import { pairStory, storyHtml } from './pairStoryCore.js';
import { wordOf } from './fxMorningCore.js';
import { brief, pairFit } from './todayPlain.js';
import { newsSay } from './tabsPlain.js';
import { displayFacts, turnOf, plainParts, ruledOutLinks } from './todayPlain.js';
import { chainStory, linkSay } from './chainPlain.js';
import * as CW from '../core/ccyWhy.js';
import { whyFacts, factsPrompt, factLines } from '../jarvis/helixConsistency.js';

const now = Date.parse('2026-12-31T11:00:00Z');
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const PAIRS = [['EUR', 'USD'], ['GBP', 'USD'], ['USD', 'JPY'], ['USD', 'CHF'], ['USD', 'CAD'], ['AUD', 'USD'], ['NZD', 'USD'], ['EUR', 'GBP']];
const text = h => h.replace(/ ?<span class="sure[^>]*>[^<]*<\/span>/g, '').replace(/<span class="fxm-bg">/g, ' ').replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** One made-up day: every currency's move, its yields over a week and a month, today's bond futures, its data count, shares, oil, copper and the mood. */
export function day(seed) {
  const r = rng(seed), n = (a, b) => a + r() * (b - a), each = f => Object.fromEntries(EIGHT.map(c => [c, f(c)]));
  const prints = each(() => { const beat = Math.floor(n(0, 5)), miss = Math.floor(n(0, 5)); return { n: beat + miss + Math.floor(n(0, 3)), beat, miss, net: beat - miss }; });
  const ccys = each(c => { const chg = { d5: { bp: n(-15, 15) }, d20: { bp: n(-30, 30) } }, ageBd = r() < 0.2 ? 9 : 1; return c === 'USD' ? { y2: { ageBd: 1, chg } } : { gap: { ok: r() > 0.1, bp: n(-200, 200), date: '2026-12-30', ageBd, chg } }; });
  const releases = EIGHT.filter(() => r() < 0.4).map(c => ({ ccy: c, event: 'CPI y/y', ms: now - n(1, 60) * 36e5, beat: r() < 0.5 ? 'above' : 'below', zPit: n(-2.5, 2.5), actual: '1', estimate: '2', tier: 1 }));
  const today = each(() => n(-3, 3));
  // the day's paths, 15 minutes apart: each currency gets to where its score says by its own route; shares, oil, copper and yields follow one currency's route about half the time
  const T = Array.from({ length: 45 }, (_, k) => now - (44 - k) * 9e5), route = (net, like = null) => { const a = Math.floor(n(0, 36)), b = a + 3 + Math.floor(n(0, 44 - a - 3)), w = Array.from(T, () => n(-1, 1) * 0.04 * (Math.abs(net) + 0.2)); return T.map((_, k) => (like ? net * like[k] : net * Math.min(1, Math.max(0, (k - a) / (b - a)))) + (k && k < 44 ? w[k] : 0)); };
  const V = each(c => route(today[c] / 6)), unit = c => V[c].map(x => x / (V[c].at(-1) || 1)), mkt = (chg, c) => { const p = route(chg, r() < 0.5 ? unit(c) : null); return { chgPct: chg, pathT: T, path: p.map(x => 100 * (1 + x / 100)) }; };
  const FX = Object.fromEntries(EIGHT.flatMap((a, x) => EIGHT.slice(x + 1).map(b => [a + b, V[a].map((v, k) => 100 * Math.exp((v - V[b][k]) / 100))])).map(([k, p]) => [k, { chgPct: p.at(-1) - 100, nowU: (p.at(-1) - 100) * 2, path: p, pathT: T }]));
  const bnd = (s, c) => { const bp = n(-8, 8); return [s, { bp, at: now, pathT: T, path: route(bp, r() < 0.5 ? unit(c) : null) }]; };
  return { now, today, dollar: today.USD, week: each(() => n(-3, 3)), h4: each(() => n(-3, 3)), prints, rr: { data: { ccys } }, sz: { data: { releases } },
    bonds: { ok: true, today: Object.fromEntries(['ZT', 'ZN', 'FGBS', 'FGBL', 'R'].filter(() => r() < 0.8).map(s => bnd(s, { Z: 'USD', F: 'EUR', R: 'GBP' }[s[0]]))) }, risk: { data: { direction: ['risk-on', 'risk-off', 'mixed'][Math.floor(n(0, 3))] } },
    live: { markets: { SPX500: mkt(n(-1.5, 1.5), 'AUD'), BRENT: mkt(n(-5, 5), 'CAD'), WTI: { chgPct: n(-5, 5) }, COPPER: mkt(n(-4, 4), 'AUD'), ...FX, ...Object.fromEntries(PAIRS.map(([a, b]) => [a + b, FX[a + b] ?? { chgPct: 100 * (1 / (1 + FX[b + a].chgPct / 100) - 1), nowU: -FX[b + a].nowU, pathT: T, path: FX[b + a].path.map(x => 1e4 / x) }])) } }, news: [], cal: [] };
}
const YIELD_UP = /\b(yields|interest rates) (?:have |are )?(?:risen|gained|up)\b/, YIELD_DN = /\b(yields|interest rates) (?:have |are )?(?:fallen|lost ground|slipped|down)\b/;
/** The part of the sentence that gives the reason, and the part that says what stands against it. */
const split = t => { const m = /(?:even though|That goes against)([\s\S]*)$/.exec(t); return { because: m ? t.slice(0, m.index) : t, against: m?.[1] ?? '' }; };

const DAYS = 1500;
test('a thing the clock or the other currencies rule out is never the reason, for any currency; US yields are only ever the dollar\'s', () => {
  const seen = { out: 0, kept: 0 };
  for (let k = 1; k <= DAYS; k++) { const i = day(k); for (const c of EIGHT) { const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }), t = plainWhy(w), b = / because ([^.]*)\./.exec(t)?.[1] ?? '';
    for (const f of displayFacts(w)) { const said = { bonds: /yields are (up|down)/, shares: /shares are/, oil: /oil, which Canada/, oilimp: /Japan buys/, metals: /copper is/ }[f.k]; if (!said || !w.dir || /flat today/.test(t)) continue; if (f.fit === false) { seen.out++; assert.doesNotMatch(b, said, `day ${k} ${c}: ${t}`); } else if (f.side === w.dir) seen.kept++; }
    if (c !== 'USD') assert.doesNotMatch(b, /US yields/, `day ${k} ${c}: ${t}`); } }
  assert.ok(seen.out > 500 && seen.kept > 200, JSON.stringify(seen));
});
test("News gives every strong or weak currency the core's own reason, cut from its sentence", () => {
  let n = 0;
  for (let k = 1; k <= DAYS; k += 5) { const i = day(k); i.news = [{ title: 'Oil prices rise on supply fears', ms: now - 36e5, read: { tier: 1 } }]; const t = newsSay(i)?.rows.find(r => r.k === 'Currencies')?.text; if (!t) continue; n++;
    const S = Object.entries(i.today).sort((a, b) => b[1] - a[1]); for (const [c, v] of S) if (Math.abs(v) >= 0.95) { const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }); assert.ok(t.includes(oneLine(w)), `day ${k} ${c}: ${t}`); } }
  assert.ok(n > 100);
});
test('the core, and so Helix, the podcast and the letters, gives the sentence the pages print', () => {
  for (let k = 1; k <= DAYS; k += 10) {
    const i = day(k), rows = CW.build(i), F = { why: whyFacts({ ok: true, data: { at: new Date(now).toISOString(), rows } }) }, P = factsPrompt(F), L = factLines(F);
    for (const c of EIGHT) { const t = plainWhy(why(c, { ...i, today: i.today[c], week: i.week[c], now })); assert.equal(rows[c].text, t); assert.ok(P.includes(t), `the writers' block leaves out ${c}`); assert.ok(L.includes(t)); }
  }
  assert.equal(CW.answer('EUR', { today: {}, week: {} }), null); assert.equal(whyFacts({ ok: true, stale: true, data: { rows: { USD: { text: 'x' } } } }), null);
});
test("the pair's \"how it fits\" line never denies the reason on its own currency cards, or gives one they rule out", () => {
  let n = 0;
  for (let k = 1; k <= DAYS; k++) {
    const i = day(k);
    for (const [b, q] of PAIRS) {
      const s = pairStory({ ...i, inst: b + q, name: `${b}/${q}`, legs: [b, q] }), t = pairFit(s); if (!t) continue; n++;
      const own = Object.fromEntries([b, q].map(c => { const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }); return [c, { w, t: plainWhy(w) }]; }));
      const m = s.dir ?? 0, W = own[m > 0 ? b : q], Lo = own[m > 0 ? q : b];
      if (m && ((W.w.dir > 0 && / because /.test(W.t)) || (Lo.w.dir < 0 && / because /.test(Lo.t))) && !/Yields pull both ways today/.test(t)) assert.doesNotMatch(t, /no clear reason in the data|Something else is in charge/, `day ${k} ${b}/${q}: ${t} | ${W.t} | ${Lo.t}`);
      if (own.USD && /US yields are (up|down) today, but that has not/.test(own.USD.t)) assert.doesNotMatch(t.replace(/ US yields are (up|down) today, but the dollar has not followed.*$/, ''), new RegExp('US yields'), `day ${k} ${b}/${q}: ${t} | ${own.USD.t}`);
    }
  }
  assert.ok(n > 1000);
});
test("Today's Rates line and the dollar's own sentence agree on whether US yields are behind the dollar", () => {
  for (let k = 1; k <= DAYS; k++) {
    const i = day(k), ccys = EIGHT.map(c => ({ ccy: c, score: i.today[c] })).sort((a, b) => b.score - a.score), r = brief({ ok: true, ccys, pairs: [] }, i).find(x => x.k === 'Rates')?.text ?? '', t = plainWhy(why('USD', { ...i, today: i.today.USD, week: i.week.USD, now }));
    if (/something else is in charge of it/.test(r)) assert.doesNotMatch(split(t).because.split('Against it')[0], / because [^.]*US yields are (up|down) today/, `day ${k}: ${r} | ${t}`);
    if (/, and the dollar is (up|down)\./.test(r)) assert.match(t, / because [^.]*US yields are (up|down) today/, `day ${k}: ${r} | ${t}`);
  }
});
test('Currencies and Pair print Today\'s own sentence for a currency, word for word', () => {
  for (let k = 1; k <= DAYS; k += 10) {
    const i = day(k), T = Object.fromEntries(EIGHT.map(c => [c, plainWhy(why(c, { ...i, today: i.today[c], week: i.week[c], now }))]));
    for (const c of EIGHT) assert.ok(text(ccyStoryHtml(ccyStory(c, i))).includes(T[c]), `day ${k}: Currencies tells ${c} another way than Today: ${T[c]}`);
    for (const [b, q] of PAIRS) { const t = text(storyHtml(pairStory({ ...i, inst: b + q, name: `${b}/${q}`, legs: [b, q] })).replace(/<\/?details[^>]*>/g, ''));   /* the full sentences sit behind the rope's "in full sentences" press since 2027-01-01 */ for (const c of [b, q]) assert.ok(t.includes(T[c]), `day ${k}: the ${b}/${q} page tells ${c} another way than Today: ${T[c]}`); }
  }
});
test('Rates never says yields fit a move Today blames on something else, or the reverse', () => {
  for (let k = 1; k <= DAYS; k++) {
    const i = day(k), m = ratesMeaning(i);
    for (const [side, xs] of [['agree', m.agree], ['against', m.against]]) for (const { ccy: c } of xs) {
      const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }), t = plainWhy(w), s = split(t), fit = w.dir > 0 ? YIELD_UP : YIELD_DN;
      if (side === 'agree') assert.doesNotMatch(t, /no clear reason in the data/, `day ${k} ${c}: Rates says yields fit the move, Today says no reason: ${t}`);
      else assert.ok(!(/ because /.test(s.because) && fit.test(s.because.split(/Behind it|Against it/)[0])), `day ${k} ${c}: Rates says yields point the other way, Today gives them as the reason: ${t}`);
    }
  }
});
test('Economy never says the data fits a move Today calls unexplained, or the reverse', () => {
  for (let k = 1; k <= DAYS; k++) {
    const i = day(k), m = dataMeaning(i, EIGHT.map(c => ({ ccy: c, ...i.prints[c] })));
    for (const { ccy: c } of m.agree) { const t = plainWhy(why(c, { ...i, today: i.today[c], week: i.week[c], now })); assert.doesNotMatch(t, /no clear reason in the data/, `day ${k} ${c}: Economy says the data fits, Today says no reason: ${t}`); }
    for (const { ccy: c } of m.against) { const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }), t = plainWhy(w), good = w.dir > 0 ? /data releases? beat|last data beat/ : /data releases? missed|last data missed/; assert.ok(!good.test(split(t).because), `day ${k} ${c}: Economy says the data points the other way, Today gives it as the reason: ${t}`); }
  }
});
test('the made-up days are a real test: they reach every kind of answer', () => {
  const seen = { bonds: 0, because: 0, partly: 0, trigger: 0, none: 0, flat: 0 };
  for (let k = 1; k <= DAYS; k++) { const i = day(k); for (const c of EIGHT) { const t = plainWhy(why(c, { ...i, today: i.today[c], week: i.week[c], now })); if (/partly because/.test(t)) seen.partly++; else if (/ because /.test(t)) seen.because++; if (/against US ones today|US yields are (up|down)/.test(t)) seen.bonds++; if (/no clear trigger/.test(t)) seen.trigger++; if (/no clear reason/.test(t)) seen.none++; if (/flat today/.test(t)) seen.flat++; } }
  for (const [k, v] of Object.entries(seen)) assert.ok(v > 50, `only ${v} days reach "${k}"`);
});
test('the badge, the sentence and the printed figure use one rule: the same number on screen never carries two words', () => {
  const by = {};
  for (let v = -3; v <= 3; v += 0.0137) {
    const w = wordOf(v), shown = v.toFixed(1), s = plainWhy(why('EUR', { today: v, week: 2, now }));
    (by[shown] ??= new Set()).add(w); assert.ok(s.includes(w === 'flat' ? 'flat today' : `${w} today`), `${shown}: badge ${w}, sentence "${s}"`);
  }
  for (const [k, ws] of Object.entries(by)) assert.equal(ws.size, 1, `${k} is called ${[...ws].join(' and ')}`);
});
test("Chain never credits a link that the currency's own sentence rules out", () => {
  const L = [['us2y-dxy', 'us2y', 'dxy', 'USD', 'bonds'], ['copper-audusd', 'copper', 'audusd', 'AUD', 'metals'], ['oil-usdcad', 'oil', 'usdcad', 'CAD', 'oil']]; let n = 0;
  for (let k = 1; k <= DAYS; k += 3) { const i = day(k), out = ruledOutLinks(i); for (const [id, a, b, c, f] of L) { const w = why(c, { ...i, today: i.today[c], week: i.week[c], now }), x = displayFacts(w).find(q => q.k === f), off = !!(x?.side && x.side === w.dir && x.fit === false); assert.equal(out.includes(id), off);
    const s = linkSay({ id, verdict: 'holding', a: { key: a, dir: 'up' }, b: { key: b, dir: 'up' } }, { apart: out }); assert.equal(/not given as the (?:proven )?reason/.test(s.how), off); if (off) n++; } }
  assert.ok(n > 50);
});
test('the News oil story does not credit oil with a currency move the core rules out', () => {
  let n = 0;
  for (let k = 1; k <= DAYS; k++) { const i = day(k); i.news = [{ title: 'Oil prices rise on supply fears', ms: now - 36e5, read: { tier: 1 } }]; const r = newsSay(i)?.rows.find(x => x.k === 'Oil'); if (!r) continue;
    const up = /^Oil is up/.test(r.text), w = why('CAD', { ...i, today: i.today.CAD, week: i.week?.CAD, now }), off = w && Math.abs(i.today.CAD) >= 0.45 && (i.today.CAD > 0) === up && w.fitOf?.oil === false;
    assert.equal(/Canadian dollar[^.]*not closely with oil/.test(r.text), !!off, r.text); if (off) n++; }
  assert.ok(n > 0, 'no made-up day exercised it');
});
test('Currencies quotes the same headline as Today when there are many to choose from', () => {
  const t = ['US Dollar rises early Thursday', 'US Dollar extends rally', 'US Dollar jumps to new peak', 'US Dollar gains amid Fed bets and Iran risks']; let n = 0;
  for (let k = 1; k <= 400; k++) { const i = day(k); i.news = t.map((title, j) => ({ title, ms: now - (j + 1) * 6e5, read: { tier: 2 } })); const a = plainWhy(why('USD', { ...i, today: i.today.USD, week: i.week.USD, now })), b = plainWhy(ccyStory('USD', i)); assert.equal(b, a); if (/headline/.test(a)) n++; }
  assert.ok(n > 0);
});
