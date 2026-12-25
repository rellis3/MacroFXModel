// js/deskPublic.test.mjs: the desk run's public book (the kept bias system's call, the desk's text as commentary), every way the first unattended
// run can degrade, and the proof that the scored object is unchanged (prereg A26).
//   node --test js/deskPublic.test.mjs
import test from 'node:test';
import { publishedWarnings } from './publishedBook.js';
import { plainNames } from './deskPlain.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keptRow, keptSnapshot, keptLine, keptSections, commentaryOf, publicCard, publicBook, publicRun, ownCards, ideasOnPublicCall, GRADE_WORD, PUBLIC_VERSION } from './deskPublic.js';
import { validateHeadBook, SCHEMA_PROMPTS } from './deskSchemas.js';
import { runDesk, runSummary } from './deskRun.js';
import { parseRole } from './deskRoles.js';
import { expandFeeds, buildDeskPack, allInstruments, DESK_CCYS } from './deskPack.js';
import { scoreDay, eligible } from './deskScore.js';
import { cardPlan } from './tradeWatch.js';
import { liveView } from './deskUpdate.js';
import { coreStore as biasCallStore, DESK_MARKETS } from './core/biasCall.js';

const ALL = allInstruments();
// a bias-call envelope as the core serves it: EURUSD a validated long, GOLD an untested short, NQ flat, USDJPY stale, BTCUSD not covered (NO VIEW)
const row = (m, call, o = {}) => ({ market: m, source: 'asset-bias', call, label: o.label ?? (call === 'LONG' ? 'LEAN BULLISH' : call === 'SHORT' ? 'LEAN BEARISH' : call === 'FLAT' ? 'NEUTRAL' : 'NO VIEW'), bias: null, strength: null,
  score: o.score ?? (call === 'LONG' ? 0.2 : call === 'SHORT' ? -0.2 : call === 'FLAT' ? 0.02 : null), evidence: o.evidence ?? { tag: call === 'LONG' || call === 'SHORT' ? 'U' : '-', text: call === 'LONG' || call === 'SHORT' ? 'Lean from untested inputs only: no measured edge.' : 'No view.' },
  topLayers: o.topLayers ?? [], changed: !!o.changed, stale: !!o.stale, staleWhy: o.staleWhy ?? null, why: o.why ?? 'w' });
const CALLS = Object.fromEntries(ALL.map(m => [m, row(m, 'FLAT')]));
Object.assign(CALLS, {
  EURUSD: row('EURUSD', 'LONG', { label: 'STRONG BULLISH', score: 1.1, evidence: { tag: 'V', text: 'Validated rule firing: 2y yield-gap shock, 53.1% out of sample (FX 2005-15; later years not confirmed). Not a trade signal.' }, topLayers: [{ name: 'Rates and policy', contribution: 1 }], changed: true }),
  GOLD: row('GOLD', 'SHORT'), NQ: row('NQ', 'FLAT'), USDJPY: row('USDJPY', 'SHORT', { stale: true, staleWhy: 'a validated vote was not cast: its data is 6 business days old' }),
  BTCUSD: row('BTCUSD', 'NO VIEW', { why: 'not covered by the bias system yet' }),
});
const ENV = { ok: true, dataset: 'bias-call', version: 'core-biascall-1', asOf: '2026-12-22T00:10:00Z', stale: false, data: { source: { dataset: 'asset-bias' }, calls: CALLS } };
const KEPT = keptSnapshot(ENV);

test('keptSnapshot: the kept rows the run stores; null when the bias system gave nothing', () => {
  assert.equal(Object.keys(KEPT.calls).length, ALL.length); assert.equal(KEPT.asOf, '2026-12-22T00:10:00Z');
  assert.deepEqual(Object.keys(KEPT.calls.EURUSD).sort(), ['bias', 'call', 'changed', 'evidence', 'label', 'score', 'stale', 'staleWhy', 'strength', 'topLayers', 'why']);
  for (const bad of [null, undefined, {}, { ok: true }, { ok: true, data: { calls: {} } }, { ok: false, data: { calls: CALLS } }, 'x']) assert.equal(keptSnapshot(bad), null);
  assert.equal(keptRow({ call: 'BANANA' }).call, 'NO VIEW', 'an unreadable call is NO VIEW, never a guess'); assert.equal(keptRow(null), null);
  // the real core store with no asset-bias answer: ok false, so no snapshot (the run then says the calls could not be read)
  assert.equal(keptSnapshot(biasCallStore(null, { now: 0 })), null);
  assert.deepEqual(Object.keys(biasCallStore(null, { now: 0 }).data.calls).sort(), [...DESK_MARKETS].sort());
});

test('the Head is given each call as one line: call, read, grade and sentence, layers, changed, stale', () => {
  assert.equal(keptLine(KEPT.calls.EURUSD), 'LONG; read STRONG BULLISH (score +1.1); evidence V (validated rule): Validated rule firing: 2y yield-gap shock, 53.1% out of sample (FX 2005-15; later years not confirmed). Not a trade signal.; top layers: Rates and policy +1; because w; CHANGED since the last snapshot');
  assert.match(keptLine(KEPT.calls.USDJPY), /^SHORT; read LEAN BEARISH .*; STALE: a validated vote was not cast/);
  assert.equal(keptLine(KEPT.calls.BTCUSD), 'NO VIEW: not covered by the bias system yet');
  assert.match(keptLine(null), /^CALL UNAVAILABLE/);
  const [[title, body]] = keptSections(KEPT, ['EURUSD', 'ZZZ']);
  assert.match(title, /FIXED: you explain them, you do not set them/); assert.match(body.calls.ZZZ, /CALL UNAVAILABLE/);
  assert.deepEqual(keptSections(null, ALL), []);
});

// ── the schema: new shape, old shape, missing fields, garbage ──
const base = inst => ({ headline: 'h', global: { tone: 'mixed', summary: 's' }, currencies: Object.fromEntries(DESK_CCYS.map(c => [c, { bias: 0, why: 'w' }])), instruments: inst, risks: ['r'], gaps: [] });
const NEW = Object.fromEntries(ALL.map(m => [m, { explains: `What is behind ${m}: rates_cb shows the 2y gap at 14bp. Second sentence.`, agrees: m !== 'GOLD', agreeWhy: 'cot_positioning: net long at the 80th percentile.', wouldChange: 'A US CPI print above 0.4% m/m.', timing: 'US CPI at 13:30 London.', dissent: { rating: m === 'GOLD' ? 'STRONG_LONG' : 'SHORT', conviction: 'high', size: 0.5 } }]));
const OLD = Object.fromEntries(ALL.map(m => [m, { rating: m === 'GOLD' ? 'STRONG_LONG' : 'SHORT', conviction: 'high', size: 0.5, why: 'The legs say so.', invalidation: 'Above 1.10.', plan: { zone: '', invalidation: '', timing: 'US CPI at 13:30 London.' } }]));

test('validateHeadBook, the explain shape: dissent becomes the stored rating / conviction / size, the commentary rides beside it', () => {
  const v = validateHeadBook(base(NEW)); assert.ok(v.ok, JSON.stringify(v.errors));
  const c = v.value.instruments.GOLD;
  assert.equal(c.rating, 'STRONG_LONG'); assert.equal(c.conviction, 'high'); assert.equal(c.size, 0.5);
  assert.equal(c.explains, NEW.GOLD.explains); assert.equal(c.agrees, false); assert.equal(c.wouldChange, 'A US CPI print above 0.4% m/m.'); assert.equal(c.timing, 'US CPI at 13:30 London.');
  assert.deepEqual(c.plan, { zone: '', invalidation: '', timing: 'US CPI at 13:30 London.' }, 'a sized dissent takes the timing as its plan timing, as the old shape did');
  assert.match(c.why, /^cot_positioning: net long/); assert.equal(c.invalidation, 'A US CPI print above 0.4% m/m.');
  // dissent written as just the rating, agrees written as a word
  const w = validateHeadBook(base(Object.fromEntries(ALL.map(m => [m, { explains: 'x', agrees: 'No', dissent: 'long' }]))));
  assert.ok(w.ok); assert.equal(w.value.instruments.EURUSD.rating, 'LONG'); assert.equal(w.value.instruments.EURUSD.agrees, false); assert.equal(w.value.instruments.EURUSD.conviction, 'low');
  assert.ok(SCHEMA_PROMPTS.head_explain.includes('"dissent"') && SCHEMA_PROMPTS.head_book.includes('"rating"') && !SCHEMA_PROMPTS.head_book.includes('dissent'), "the control's schema is unchanged");
});

test('validateHeadBook, the old shape still validates, to exactly the card it always made (its rating is the dissent)', () => {
  const v = validateHeadBook(base(OLD)); assert.ok(v.ok);
  assert.deepEqual(v.value.instruments.GOLD, { rating: 'STRONG_LONG', conviction: 'high', why: 'The legs say so.', invalidation: 'Above 1.10.', size: 0.5, plan: { zone: '', invalidation: '', timing: 'US CPI at 13:30 London.' } });
  assert.deepEqual(Object.keys(v.value).sort(), ['currencies', 'gaps', 'global', 'headline', 'instruments', 'risks']);
});

test('validateHeadBook is lenient on the commentary: missing fields never fail the book', () => {
  const bare = validateHeadBook(base(Object.fromEntries(ALL.map(m => [m, { dissent: { rating: 'FLAT' } }]))));
  assert.ok(bare.ok); assert.deepEqual(bare.value.instruments.EURUSD, { rating: 'FLAT', conviction: 'low', why: '', invalidation: '' });
  const mixed = validateHeadBook(base({ ...NEW, EURUSD: { dissent: { rating: 'LONG' }, explains: 42, agrees: 'perhaps', agreeWhy: null, wouldChange: ['x'], timing: null }, GBPUSD: 'junk', USDJPY: null, AUDUSD: [1, 2] }));
  assert.ok(mixed.ok); assert.equal(mixed.value.instruments.EURUSD.rating, 'LONG'); assert.ok(!('explains' in mixed.value.instruments.EURUSD) && !('agrees' in mixed.value.instruments.EURUSD));
  for (const m of ['GBPUSD', 'USDJPY', 'AUDUSD']) assert.equal(mixed.value.instruments[m].rating, 'REVIEW', `${m}: an unreadable entry is REVIEW, as before`);
});

test('validateHeadBook, garbage: fails as it always did, and hands back whatever commentary could be read', () => {
  for (const g of [null, 'text', [], 42]) assert.deepEqual(validateHeadBook(g), { ok: false, errors: ['reply is not a JSON object'] });
  assert.equal(validateHeadBook({ headline: 'h' }).ok, false);
  // commentary for every market but no dissent: the desk's own side is unreadable, so the book fails (eligibility unchanged), yet the commentary is salvaged
  const noDissent = validateHeadBook(base(Object.fromEntries(ALL.map(m => [m, { explains: 'Because of the 2y gap.', agrees: true, wouldChange: 'CPI.' }]))));
  assert.equal(noDissent.ok, false); assert.match(noDissent.errors[0], /more than half the instruments have no readable rating/);
  assert.equal(noDissent.salvage.headline, 'h'); assert.equal(Object.keys(noDissent.salvage.instruments).length, ALL.length); assert.equal(noDissent.salvage.instruments.GOLD.explains, 'Because of the 2y gap.');
  assert.ok(!('salvage' in validateHeadBook({ instruments: {} })), 'nothing readable, nothing salvaged');
});

// ── the public book ──
test('publicCard: the call is the kept row; rating is that call in the old words; no conviction, size or plan; commentary beneath', () => {
  const own = validateHeadBook(base(NEW)).value.instruments;
  const c = publicCard({ ...own.GOLD, levels: { open: 2000 } }, KEPT.calls.GOLD);
  assert.equal(c.call, 'SHORT'); assert.equal(c.rating, 'SHORT', "the desk's own STRONG_LONG is not on the card"); assert.equal(c.label, 'LEAN BEARISH'); assert.equal(c.grade, 'untested lean'); assert.equal(c.tag, 'U');
  assert.equal(c.agrees, false); assert.equal(c.commentary, true); assert.equal(c.why, plainNames(NEW.GOLD.explains)); assert.match(c.why, /the rates read/); assert.equal(c.invalidation, c.wouldChange); assert.deepEqual(c.levels, { open: 2000 });
  for (const k of ['conviction', 'size', 'plan', 'dissent', 'modelRating', 'held', 'sizeBeforeCap']) assert.ok(!(k in c), k);
  assert.doesNotMatch(JSON.stringify(c), /STRONG_LONG/);
  // uncovered: NO VIEW with the reason (rating FLAT); stale says so; validated carries the rule's sentence
  const nv = publicCard(own.BTCUSD, KEPT.calls.BTCUSD); assert.equal(nv.call, 'NO VIEW'); assert.equal(nv.rating, 'FLAT'); assert.equal(nv.callWhy, 'not covered by the bias system yet'); assert.equal(nv.grade, GRADE_WORD['-']);
  assert.equal(publicCard(own.USDJPY, KEPT.calls.USDJPY).stale, true); assert.match(publicCard(own.EURUSD, KEPT.calls.EURUSD).evidence.text, /53\.1% out of sample/);
  // no kept row at all: "call unavailable" (rating REVIEW), never the desk's rating
  const un = publicCard(own.GOLD, null); assert.equal(un.call, 'UNAVAILABLE'); assert.equal(un.rating, 'REVIEW'); assert.equal(un.label, 'call unavailable'); assert.equal(un.grade, null); assert.doesNotMatch(JSON.stringify(un), /STRONG_LONG|"size"/);
  // no commentary: the kept call alone
  const nc = publicCard({ rating: 'LONG', conviction: 'low', why: '', invalidation: '' }, KEPT.calls.GOLD); assert.equal(nc.commentary, false); assert.equal(nc.why, ''); assert.equal(nc.call, 'SHORT');
  assert.equal(publicCard(null, KEPT.calls.GOLD).commentary, false);
});

test('an old-shape card (a run before 2026-12-22): its why is the commentary, less the notes code appended; agree is read from the two directions', () => {
  const c = commentaryOf({ rating: 'SHORT', why: 'Rates favour the dollar. (The call stays SHORT from yesterday: no changed input was named; no new position today.)', invalidation: 'Above 1.10.' });
  assert.deepEqual(c, { explains: 'Rates favour the dollar.', agrees: null, agreeWhy: '', wouldChange: 'Above 1.10.', timing: '', shape: 'old' });
  assert.equal(commentaryOf({ rating: 'LONG', why: 'x. (Direction from the currency legs (EUR +1 - USD -1 = +2): LONG; the Head wrote SHORT.)' }).explains, 'x.');
  assert.equal(publicCard({ rating: 'STRONG_SHORT', why: 'Argues short.' }, KEPT.calls.EURUSD).agrees, false, 'the desk was short, the site is long');
  assert.equal(publicCard({ rating: 'SHORT', why: 'Argues short.' }, KEPT.calls.GOLD).agrees, true);
  assert.equal(publicCard({ rating: 'SHORT', why: 'Argues short.' }, null).agrees, null);
  assert.equal(commentaryOf({ rating: 'FLAT', why: '' }), null); assert.equal(commentaryOf(null), null);
});

test('publicBook: every market of the book and of the kept system; counts by grade; the desk\'s currency read labelled; its own exposure and stability left out', () => {
  const own = validateHeadBook(base(NEW)).value; own.exposure = { cap: 4, after: { USD: 3 } }; own.stability = { held: [{ name: 'GOLD' }] }; own.voice = { derived: 28 };
  const b = publicBook(own, KEPT);
  assert.deepEqual(Object.keys(b.instruments).sort(), [...ALL].sort());
  assert.equal(b.call.available, true); assert.deepEqual([b.call.long, b.call.short, b.call.validated, b.call.untested, b.call.noView], [1, 2, 1, 2, 1]); assert.equal(b.call.withCommentary, ALL.length);
  assert.equal(b.currencies.USD.label, 'desk commentary, untested'); assert.match(b.currenciesLabel, /not the call on any pair/);
  for (const k of ['exposure', 'stability', 'voice']) assert.ok(!(k in b), k);
  assert.equal(b.headline, 'H'); assert.ok(!b.risks.includes('R'), "the desk's own warnings are about its hidden book"); assert.deepEqual(b.risks, publishedWarnings(b.instruments));
  const none = publicBook(own, null); assert.equal(none.call.available, false); assert.ok(Object.values(none.instruments).every(c => c.call === 'UNAVAILABLE' && c.rating === 'REVIEW'));
});

// ── the run, with a fake model ──
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ROLE_DIR = path.join(root, 'desk', 'roles');
const roles = fs.readdirSync(ROLE_DIR).filter(f => f.endsWith('.md')).map(f => parseRole(fs.readFileSync(path.join(ROLE_DIR, f), 'utf8'), f));
const NOW = Date.parse('2026-12-22T06:50:00Z');
const pack = buildDeskPack(expandFeeds().map((f, i) => ({ feed: f, result: i % 7 === 0 ? { error: 'down' } : { json: { asOf: '2026-12-22T06:00:00Z', v: i }, httpStatus: 200 } })), { now: NOW });
const parseJson = txt => { try { return JSON.parse(txt); } catch { return null; } };
const CCY = { USD: 1, EUR: -1, GBP: 0, JPY: 2, AUD: -1, NZD: 0, CAD: 0, CHF: 0 };
function model(headReply) {
  const seen = [];
  return { seen, fn: async ({ system, prompt }) => {
    if (system.includes('You are the Head of Desk')) { seen.push({ system, prompt }); const r = typeof headReply === 'function' ? headReply(seen.length) : headReply; return { text: typeof r === 'string' ? r : JSON.stringify(r), usage: { in: 1, out: 1 } }; }
    return { text: JSON.stringify({ headline: 'an analyst says', points: [{ claim: 'c', evidence: 'e', impact: { USD: 1 } }], gaps: [], confidence: 'medium' }), usage: { in: 1, out: 1 } };
  } };
}
const book = inst => ({ headline: 'Dollar firm into CPI', global: { tone: 'risk_off', summary: 's' }, currencies: Object.fromEntries(DESK_CCYS.map(c => [c, { bias: CCY[c], why: 'w' }])), instruments: inst, risks: ['CPI at 13:30'], gaps: [] });
const go = (headReply, extra = {}) => { const m = model(headReply); return runDesk({ pack, roles, ledger: [], callModel: m.fn, parseJson, now: () => NOW, mode: 'quick', retryDelayMs: 0, kept: KEPT, ...extra }).then(run => ({ run, m })); };

test('runDesk: the Head is given the kept calls, the stored book stays its OWN, and code sets every public call from the kept system', async () => {
  const { run, m } = await go(book(NEW));
  assert.ok(run.head.ok); assert.equal(run.head.kept, KEPT);
  assert.match(m.seen[0].prompt, /## The site's call for each market/); assert.match(m.seen[0].prompt, /"GOLD":"SHORT; read LEAN BEARISH/); assert.match(m.seen[0].prompt, /Explain the site's call you were given for each market; the call is fixed\./);
  assert.doesNotMatch(m.seen[0].prompt, /Bias engine, per currency|Bias process, per market/);
  // the stored book: the Head's own side (non-G10 keep the dissent; G10 pairs are still derived from the currency biases, A24)
  assert.equal(run.head.book.instruments.GOLD.rating, 'STRONG_LONG'); assert.equal(run.head.book.instruments.GOLD.size, 0.5);
  assert.equal(run.head.book.instruments.EURUSD.rating, 'SHORT', 'EUR -1 against USD +1'); assert.equal(run.head.book.voice.derived, 28);
  assert.deepEqual(ownCards(run), run.head.book.instruments);
  // the public run: every call is the kept system's, set by code
  const pub = publicRun(run), P = pub.head.book.instruments;
  for (const n of ALL) { assert.equal(P[n].call, KEPT.calls[n].call, n); assert.equal(P[n].rating, P[n].call === 'NO VIEW' ? 'FLAT' : P[n].call, n); }
  assert.equal(P.GOLD.call, 'SHORT'); assert.equal(P.EURUSD.call, 'LONG'); assert.equal(P.EURUSD.grade, 'validated rule'); assert.equal(P.GOLD.explains, plainNames(NEW.GOLD.explains));
  assert.doesNotMatch(JSON.stringify(pub.head), /STRONG_LONG|"conviction":"high"|"size":0\.5|"dissent"|"kept"/, "nothing of the desk's own side is in the public run's head");
  assert.equal(pub.publicVersion, PUBLIC_VERSION); assert.equal(pub.head.ownOk, true);
  assert.equal(runSummary(pub).head.ratings.GOLD, 'SHORT'); assert.equal(runSummary(pub).publicVersion, PUBLIC_VERSION);
  assert.equal(run.head.book.instruments.GOLD.rating, 'STRONG_LONG', 'publicRun does not edit the stored run');
});

test('degradation 1: a model that answers in the OLD shape still makes a book; the cards show the kept call with its text as commentary', async () => {
  const { run } = await go(book(OLD)); assert.ok(run.head.ok);
  const P = publicRun(run).head.book.instruments;
  assert.equal(P.GOLD.call, 'SHORT'); assert.equal(P.GOLD.explains, 'The legs say so.'); assert.equal(P.GOLD.agrees, false, 'the desk was long'); assert.equal(P.GOLD.commentary, true);
});

test('degradation 2: the commentary fields are missing: the run does not fail; the card is the kept call with "no commentary today"', async () => {
  const { run } = await go(book(Object.fromEntries(ALL.map(m => [m, { dissent: { rating: 'LONG', conviction: 'low' } }])))); assert.ok(run.head.ok);
  const P = publicRun(run).head.book.instruments;
  assert.equal(P.GOLD.call, 'SHORT'); assert.equal(P.GOLD.commentary, false); assert.equal(P.GOLD.explains, ''); assert.equal(P.BTCUSD.call, 'NO VIEW');
});

test('degradation 3: the Head fails twice (no dissent): no own book and no scored day, as before, but the public book is the kept calls with the commentary it did write', async () => {
  const noDissent = book(Object.fromEntries(ALL.map(m => [m, { explains: `Why ${m}.`, agrees: true, wouldChange: 'CPI.' }])));
  const { run, m } = await go(noDissent);
  assert.equal(run.head.ok, false); assert.ok(m.seen.length > 2, 'the own book is asked twice, then the commentary in batches'); assert.match(m.seen[1].prompt, /give "dissent"/);
  assert.equal(run.head.book, null); assert.equal(eligible({ ...run, mode: 'full' }).ok, false, 'a failed Head is not a scored day');
  const pub = publicRun(run);
  assert.equal(pub.head.ok, true); assert.equal(pub.head.fallback, true); assert.equal(pub.head.ownOk, false);
  assert.equal(pub.head.book.headline, 'Dollar firm into CPI'); assert.equal(pub.head.book.instruments.GOLD.call, 'SHORT'); assert.equal(pub.head.book.instruments.GOLD.explains, 'Why GOLD.');
  assert.equal(Object.keys(pub.head.book.instruments).length, ALL.length, 'never an empty book');
});

test('degradation 4: the Head returns garbage twice: the public book is still every kept call, with "no commentary today"', async () => {
  const { run } = await go('I am sorry, I cannot produce JSON today.');
  assert.equal(run.head.ok, false);
  const pub = publicRun(run);
  assert.equal(pub.head.ok, true); assert.match(pub.head.book.headline, /^No desk commentary today: the desk's own run did not finish/);
  assert.equal(Object.keys(pub.head.book.instruments).length, ALL.length); assert.ok(Object.values(pub.head.book.instruments).every(c => c.commentary === false));
  assert.equal(pub.head.book.instruments.EURUSD.call, 'LONG'); assert.equal(pub.head.book.instruments.EURUSD.grade, 'validated rule');
});

test('degradation 5: the kept calls could not be read at run time: the Head is told so, the book is still written; the page takes the live calls for today\'s run, and "call unavailable" otherwise', async () => {
  const { run, m } = await go(book(NEW), { kept: null });
  assert.ok(run.head.ok); assert.ok(!('kept' in run.head)); assert.match(m.seen[0].prompt, /The site's calls could not be read this morning/); assert.doesNotMatch(m.seen[0].prompt, /## The site's call for each market/);
  const today = publicRun(run, { kept: KEPT, today: run.date }); assert.equal(today.head.book.instruments.GOLD.call, 'SHORT', 'the live kept calls stand in for a run of today');
  const later = publicRun(run, { kept: KEPT, today: '2026-12-23' }); assert.equal(later.head.book.instruments.GOLD.call, 'UNAVAILABLE', "another day's call is never borrowed");
  const none = publicRun(run); assert.equal(none.head.book.instruments.GOLD.rating, 'REVIEW'); assert.equal(none.head.book.instruments.GOLD.explains, plainNames(NEW.GOLD.explains), 'the commentary is still shown');
  assert.doesNotMatch(JSON.stringify(none.head), /STRONG_LONG/);
  // a failed Head AND no kept rows: nothing to show, said as it is (ok false), never the desk's rating
  const bad = await go('nope', { kept: null }); assert.equal(publicRun(bad.run).head.ok, false);
});

test('a stored run from before 2026-12-22 (old shape, no kept rows): today it reads the live calls; an older day reads "call unavailable"; publicRun never throws', () => {
  const old = { date: '2026-12-21', mode: 'full', finishedAt: '2026-12-21T06:58:00Z', head: { ok: true, book: { headline: 'h', global: { tone: 'mixed', summary: '' }, currencies: { USD: { bias: 1, why: 'w' } },
    instruments: { NQ: { rating: 'STRONG_SHORT', conviction: 'high', size: 1, why: 'Held short. (The call stays SHORT from yesterday: no changed input was named.)', held: { wanted: 'LONG' }, plan: { zone: '1-2' } } }, exposure: { cap: 4 }, stability: { held: [] } } },
    newsletter: { ok: true, issue: { subject: 's', standfirst: 'x', sections: [], ideas: [{ instrument: 'NQ', view: 'STRONG_SHORT', size: 1 }] } } };
  const a = publicRun(old, { kept: KEPT, today: '2026-12-21' });
  assert.equal(a.head.book.instruments.NQ.call, 'FLAT'); assert.equal(a.head.book.instruments.NQ.rating, 'FLAT'); assert.equal(a.head.book.instruments.NQ.explains, 'Held short.');
  assert.deepEqual(a.newsletter.issue.ideas, [], "an idea against the site's flat call is dropped");
  const b = publicRun(old, { kept: KEPT, today: '2026-12-22' }); assert.equal(b.head.book.instruments.NQ.call, 'UNAVAILABLE');
  for (const r of [a, b]) assert.doesNotMatch(JSON.stringify(r.head) + JSON.stringify(r.newsletter), /STRONG_SHORT|"held"|"plan"|"exposure"|"stability"/);
  for (const x of [null, undefined, {}, { head: null }, { head: {} }, { head: { ok: true } }, { head: { ok: true, book: {} } }]) assert.doesNotThrow(() => publicRun(x, { kept: KEPT, today: '2026-12-22' }));
});

test('the public run serves no rating of the desk run at all: not the asset desks\' own, not the single-prompt control\'s', () => {
  const run = { date: '2026-12-22', head: { ok: true, kept: KEPT, book: validateHeadBook(base(NEW)).value },
    debate: { global: { view: { tone: 'risk_off' } }, assets: { metals: { ok: true, view: { summary: 'Group note.', instruments: { GOLD: { rating: 'STRONG_SHORT', conviction: 'high', why: 'The asset desk note.', plan: { zone: '1-2' } } } } }, ags: { ok: false, view: null, errors: ['x'] } }, risk: {} },
    control: { ok: true, book: { instruments: { GOLD: { rating: 'STRONG_LONG', conviction: 'high', size: 1 } } }, attempts: [] } };
  const pub = publicRun(run);
  assert.deepEqual(pub.debate.assets.metals.view.instruments.GOLD, { why: 'The asset desk note.' }); assert.equal(pub.debate.assets.metals.view.summary, 'Group note.'); assert.equal(pub.debate.assets.ags.ok, false);
  assert.deepEqual(pub.control, { ok: true, errors: [], served: false });
  assert.doesNotMatch(JSON.stringify(pub), /STRONG_(LONG|SHORT)|"conviction":"high"/);
  assert.equal(run.control.book.instruments.GOLD.rating, 'STRONG_LONG', 'the stored run is not edited'); assert.equal(run.debate.assets.metals.view.instruments.GOLD.rating, 'STRONG_SHORT');
});

test('the newsletter\'s ideas are held to the public call', () => {
  const pub = publicBook(validateHeadBook(base(NEW)).value, KEPT);
  const r = ideasOnPublicCall([{ instrument: 'GOLD', view: 'STRONG_LONG', size: 0.85 }, { instrument: 'EURUSD', view: 'LONG', size: 1 }, { instrument: 'NQ', view: 'SHORT', size: 1 }, { instrument: 'BTCUSD', view: 'LONG', size: 1 }, { instrument: 'ZZZ', view: 'LONG' }], pub);
  assert.deepEqual(r.ideas.map(i => [i.instrument, i.view, i.size]), [['GOLD', 'SHORT', null], ['EURUSD', 'LONG', null]]);
  assert.equal(r.notes.length, 4); assert.match(r.notes[0], /GOLD: its view differed from the site's call and was set to SHORT/);
});

// ── THE FORWARD RECORD: a stored run in the new shape scores identically to the same run in the old shape ──
test('PROOF: the scored object is unchanged. The same desk side written in the explain shape and in the old shape gives the same stored cards and the same score', async () => {
  // yesterday's book, so the stability hold (A20/A24) runs on both; the factor and pillar anchors run on both too
  const yesterday = { date: '2026-12-21', book: { currencies: Object.fromEntries(DESK_CCYS.map(c => [c, { bias: CCY[c] }])), instruments: Object.fromEntries(ALL.map(m => [m, { rating: m === 'WTI' ? 'LONG' : m === 'GOLD' ? 'STRONG_LONG' : 'SHORT', size: 0.5 }])) } };
  const opts = { yesterday, changedFeeds: [], factors: { USD: 0.2 }, pillars: { USD: 0.05 }, exposureCap: 4, prices: async names => Object.fromEntries(names.map(n => [n, 100])) };
  const a = (await go(book(OLD), { ...opts, kept: null })).run, b = (await go(book(NEW), opts)).run;
  assert.ok(a.head.ok && b.head.ok);
  // the same levels on both (the fake pack has none), then score both on the same bars
  const L = { open: 100, up: { p50: 101, p75: 102, p90: 103 }, down: { p50: 99, p75: 98, p90: 97 } };
  const prep = r => { const x = structuredClone(r); x.mode = 'full'; x.finishedAt = '2026-12-22T06:58:00Z'; for (const c of Object.values(x.head.book.instruments)) c.levels = L; return x; };
  const A = prep(a), B = prep(b);
  // every field the forward record reads is identical card by card: the side, its strength, the conviction, the size after the cap, the built plan, the stability record
  const SCORED = ['rating', 'conviction', 'size', 'sizeBeforeCap', 'cappedBy', 'plan', 'modelRating', 'derived', 'held', 'levels', 'missing'];
  const pick = c => Object.fromEntries(SCORED.filter(k => k in c).map(k => [k, c[k]]));
  for (const n of ALL) assert.deepEqual(pick(B.head.book.instruments[n]), pick(A.head.book.instruments[n]), n);
  assert.deepEqual(B.head.book.currencies, A.head.book.currencies); assert.deepEqual(B.head.book.exposure, A.head.book.exposure);
  assert.deepEqual(B.head.book.stability, A.head.book.stability); assert.deepEqual(B.head.book.voice, A.head.book.voice);
  // the only differences on a stored card: the commentary fields are added, and the free-text why / invalidation (never scored) are worded from them
  const extra = new Set(ALL.flatMap(n => Object.keys(B.head.book.instruments[n]).filter(k => !(k in A.head.book.instruments[n]))));
  assert.deepEqual([...extra].sort(), ['agreeWhy', 'agrees', 'explains', 'timing', 'wouldChange']);
  // the score (js/deskScore.js scoreDay, the pre-registered test's row) on the same bars
  const bars = Object.fromEntries(ALL.map((n, i) => [n, Array.from({ length: 13 * 60 }, (_, k) => { const t = Date.parse('2026-12-22T08:00:00Z') / 1000 + k * 60, p = 100 + (i % 2 ? 1 : -1) * k / 600; return { time: t, open: p, high: p + 0.05, low: p - 0.05, close: p }; })]));
  const sa = scoreDay(A, bars, { B: 300 }), sb = scoreDay(B, bars, { B: 300 });
  assert.deepEqual(sb, sa, 'scoreDay gives the same row');
  assert.equal(sa.eligible, true); assert.ok(sa.scored > 30 && sa.S != null, 'a real score, not an empty one');
  assert.deepEqual(eligible(B), eligible(A));
  // the trade watcher's plan (js/tradeWatch.js cardPlan) and the session updates' live view (js/deskUpdate.js liveView) read the same cards
  for (const n of ALL) assert.deepEqual(cardPlan(B.head.book.instruments[n]), cardPlan(A.head.book.instruments[n]), `plan ${n}`);
  assert.deepEqual(liveView(B.head.book, {}), liveView(A.head.book, {}));
  // and adding the kept rows and the public view changes nothing in the stored run
  const before = JSON.stringify(B); publicRun(B, { kept: KEPT, today: B.date }); assert.equal(JSON.stringify(B), before);
});

test('the Head in parts (2026-12-23): one failed commentary batch costs only its own markets, never the book', async () => {
  const { headInParts, COMMENTARY_BATCH } = await import('./deskRun.js');
  const names = ALL, asked = [];
  const build = (output, extra, tail) => ({ system: output, prompt: tail });
  const ask = async ({ system, prompt, validate }) => {
    asked.push(system);
    if (system === 'head_own') { const v = validate({ headline: 'h', global: { tone: 'mixed', summary: 's' }, currencies: {}, instruments: Object.fromEntries(names.map(n => [n, { dissent: { rating: 'LONG', conviction: 'low', size: 0.5, why: 'short' } }])), risks: [], gaps: [] }); return { ok: v.ok, value: v.value, notes: v.notes, attempts: [{}] }; }
    if (prompt.includes(names[0] + ',')) return { ok: false, errors: ['cut off'], attempts: [{}, {}] };
    const mine = names.filter(n => new RegExp(`\\b${n}\\b`).test(prompt));
    const v = validate({ instruments: Object.fromEntries(mine.map(n => [n, { explains: `Why ${n}.`, agrees: false, wouldChange: 'CPI above 3%.', timing: '13:30' }])) });
    return { ok: v.ok, value: v.value, attempts: [{}] };
  };
  const r = await headInParts({ ask, call: {}, names, build });
  assert.equal(r.ok, true); assert.equal(asked.length, 1 + Math.ceil(names.length / COMMENTARY_BATCH));
  assert.equal(r.book.instruments[names[0]].rating, 'LONG'); assert.equal(r.book.instruments[names[0]].explains, undefined);
  const last = r.book.instruments[names.at(-1)];
  assert.equal(last.explains, `Why ${names.at(-1)}.`); assert.equal(last.rating, 'LONG'); assert.equal(last.plan.timing, '13:30');
  assert.match(r.notes.join(' '), /no commentary for 10 of/);
});

test('the public tone and summary are the core risk state (2026-12-23), and the stored run keeps the desk\'s own words', () => {
  const run = { ok: true, date: '2026-12-23', coreFacts: { risk: { word: 'neutral', line: 'Core risk state: neutral.' }, credit: { line: 'High yield at 357 basis points.' } },
    head: { ok: true, book: { ...book({ GOLD: { rating: 'LONG', conviction: 'low', why: 'w', explains: 'The desk holds a small LONG. Gold sits near its usual daily range.', agreeWhy: 'The desk is LONG on vol_iv.' } }), headline: 'Risk-on wins today.' }, kept: { asOf: null, calls: { GOLD: { call: 'FLAT', label: 'NEUTRAL', evidence: { tag: '-', text: 'No view.' }, topLayers: [] } } } } };
  const before = JSON.stringify(run), pub = publicRun(run).head.book;
  assert.equal(pub.global.tone, 'mixed'); assert.equal(pub.global.toneFrom, 'core risk state'); assert.equal(pub.global.summary, 'Core risk state: neutral. High yield at 357 basis points.');
  assert.doesNotMatch(pub.headline, /risk-on/i); assert.ok(pub.headline);
  assert.equal(pub.instruments.GOLD.explains, 'Gold sits near its usual daily range.'); assert.equal(pub.instruments.GOLD.agreeWhy, '');
  assert.equal(JSON.stringify(run), before, 'the stored run is untouched');
});
