// js/jarvis/helixPodcastCore.js: the pure half of the H.E.L.I.X. PODCAST, the audio-first programme (js/jarvis/helixPodcast.js serves it; jarvis_broadcast/podcast_build.py
// voices and mixes it on the laptop). No fetch, no clock, no Node APIs: tested in helixPodcastCore.test.mjs.
//
//   buildFactPack   every number the episode may say, each as a spoken sentence with its source and as-of (the FACT PACK)
//   templateDialogue  a two-voice script built from the fact pack alone (the fallback, and what the dry run speaks)
//   dialoguePrompt  the ONE model call's system + prompt (the model only rewrites the fact pack into dialogue)
//   factGate        pure code: every number in the dialogue must match a fact-pack number, no banned phrase (long/short/buy/sell/target/should...)
//   scriptFor       model -> gate -> one retry with the violations -> template; a model FAILURE goes straight to the template (paid-API rule: never loop)
//
// The programme is INFORMATIONAL and EDUCATIONAL: what happened in markets and why, the news and how markets reacted, what is due and what is priced, one idea explained
// properly, and how Helix's own descriptions scored. Never a trade call, never a forecast: forward-looking content is only scenarios (no probabilities) and the desk's tested
// base rates, each labelled with its Evidence Book grade (js/deskEvidence.js). The reasoning spine is the eight questions of The Macro Trading Floor as decoded in
// education/podcast_transcripts/HOW_THEY_THINK.md (story, weak link, data now, what is priced, price reaction, catalysts, horizon, what would change the picture);
// for us "expression" is how the market is pricing and positioned, never what to do. Their named patterns are offered as "a way traders think", untested here.
import { familyOf } from '../releasePlaybook.js';
import { evidenceWeek, weekSay } from '../evidenceWeek.js';
import { podcastDropIds } from '../terminal/helixFactCheckCore.js';
import { EVIDENCE_PLAIN } from '../deskEvidencePlain.js';

export const KINDS = { daily: 'Daily', weekly: 'Weekly', flash: 'Release flash',
  // the themed shows (owner 2026-12-08 picked them; scheduled 2026-12-12): their fact packs are built in js/jarvis/helixPodcastShows.js, not here
  profile: 'Market Profiles', howitworks: 'How It Works', teardown: 'Paper Teardown', lesson: 'Lesson companion', preview: 'Release preview', diary: 'Research diary' };
export const SHOW_KINDS = new Set(['profile', 'howitworks', 'teardown', 'lesson', 'preview', 'diary']);
export const PART_OF = { daily: 'podcast-daily', weekly: 'podcast-weekly', flash: 'podcast-flash', profile: 'podcast-profile', howitworks: 'podcast-howitworks', teardown: 'podcast-teardown',
  lesson: 'podcast-lesson', preview: 'podcast-preview', diary: 'podcast-diary' };
// THE CAST (owner, 9 Dec 2026: every podcast the way the gold episode was made). Four presenters, voiced by VibeVoice on the laptop (podcast_vv.py);
// each show has its own line-up, the same as SHOWS in helixPodcastPublic.js. HOST and ANALYST are the older two-voice names (the template still
// writes them); they become SOPHIE and TOM in every finished script.
export const CAST = { daily: ['SOPHIE', 'TOM'], weekly: ['SOPHIE', 'TOM', 'HANNAH', 'GRAHAM'], flash: ['SOPHIE', 'HANNAH', 'TOM'],
  profile: ['SOPHIE', 'TOM', 'HANNAH', 'GRAHAM'], howitworks: ['SOPHIE', 'TOM'], teardown: ['SOPHIE', 'TOM', 'GRAHAM'], lesson: ['SOPHIE', 'TOM'], preview: ['SOPHIE', 'HANNAH', 'TOM'], diary: ['SOPHIE', 'TOM', 'GRAHAM'] };
export const ROLES = {
  SOPHIE: 'the host: drives the story, reacts, asks "but why?" and "hang on, what does that mean?", and sums up in plain words',
  TOM: 'quant and mathematician: the numbers, base rates and what has or has not been tested; explains cause to effect, link by link',
  HANNAH: 'macro strategist: central banks, rates and policy, and how the day fits the wider economy',
  GRAHAM: 'sceptic and risk manager: pushes back, asks what would show the story wrong and where the weak link is',
};
export const LEGACY = { HOST: 'SOPHIE', ANALYST: 'TOM' };
export const SPEAKERS = ['HOST', 'ANALYST', 'SOPHIE', 'TOM', 'HANNAH', 'GRAHAM'];
export const seatOf = s => LEGACY[s] ?? s;
const castOf = kind => CAST[kind] ?? CAST.daily;
// an exemplar's speaker who is not in this show's cast is shown as its last member, so the prompt names only the cast
const inCast = (kind, n) => (castOf(kind).includes(n) ? n : castOf(kind).at(-1));
export const castLine = kind => `The cast, and the only speaker names you may use: ${castOf(kind).map(n => `${n} (${ROLES[n]})`).join('; ')}. Every one of them speaks, each from their own angle.`;
// the target length of each programme in spoken words (about 150 words a minute for two British voices at the default rate)
export const WORDS = { daily: [1200, 1500], weekly: [3000, 3700], flash: [300, 550],
  profile: [1900, 2400], howitworks: [1500, 2000], teardown: [1700, 2300], lesson: [1500, 2100], preview: [650, 950], diary: [1100, 1600] };      // a market profile 12-15 minutes (owner 2026-12-08)
export const CHAPTERS = {
  intro: 'Welcome', lookback: 'Last week we said…', argument: "The week's argument", story: 'The story', news: 'News and how markets reacted', priced: 'What is priced', upcoming: 'What is coming up',
  concept: 'The idea', scorecard: 'How did Helix do', research: 'What the desk learned', change: 'What would change the picture', release: 'The release', signoff: 'Sign-off',
  // the themed shows
  market: 'The market', numbers: 'By the numbers', mechanism: 'How it works', evidence: 'What our own tests say', paper: 'The paper', method: 'How they tested it',
  results: 'What they found', verdict: 'Does it hold up?', lesson: 'The lesson, talked through', recap: 'The one thing to remember', history: 'Last time, and the times before',
  diary: 'This week on the research board', next: 'What is next',
};
export const PLAN = {
  daily: ['intro', 'story', 'news', 'priced', 'upcoming', 'concept', 'scorecard', 'change', 'signoff'],
  weekly: ['intro', 'lookback', 'argument', 'story', 'news', 'priced', 'upcoming', 'concept', 'scorecard', 'research', 'change', 'signoff'],
  flash: ['intro', 'release', 'priced', 'upcoming', 'signoff'],
  profile: ['intro', 'market', 'numbers', 'priced', 'signoff'],
  howitworks: ['intro', 'mechanism', 'evidence', 'signoff'],
  teardown: ['intro', 'paper', 'method', 'results', 'verdict', 'signoff'],
  lesson: ['intro', 'lesson', 'evidence', 'recap', 'signoff'],
  preview: ['intro', 'upcoming', 'history', 'priced', 'signoff'],
  diary: ['intro', 'diary', 'next', 'signoff'],
};
export const SIGNOFF = 'Everything in this programme was description and education: not a forecast, not advice, and not a trade call.';

const fin = Number.isFinite;
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const r = (x, d) => (fin(x) ? +(+x).toFixed(d) : null);
// ONE London formatter for the whole module (Intl.DateTimeFormat holds native memory: never make one per call or per row)
const LON = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** { weekday, day, month, year, hm, date } in London at ms. */
export function london(ms) {
  const p = Object.fromEntries(LON.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const mo = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].indexOf(p.month) + 1;
  return { weekday: p.weekday, day: +p.day, month: p.month, year: +p.year, hm: `${p.hour}:${p.minute}`, date: `${p.year}-${String(mo).padStart(2, '0')}-${String(p.day).padStart(2, '0')}` };
}
const dayWords = ms => { const l = london(ms); return `${l.weekday} ${l.day} ${l.month}`; };
export const isoDayWords = iso => { const ms = Date.parse(`${String(iso).slice(0, 10)}T12:00:00Z`); return fin(ms) ? dayWords(ms) : null; };

// ── ear-friendly numbers ──
/** 0.4123 -> "0.41"; the spoken precision falls with size (a listener cannot hold 4.6137). */
export function earNum(x) {
  const a = Math.abs(+x); if (!fin(a)) return '';
  const d = a >= 100 ? 0 : a >= 10 ? 0 : a >= 1 ? 1 : 2;
  return String(+a.toFixed(d));
}
/** A rate level (a yield, a policy rate): two decimals at most, as rates are quoted (4.61, 3.875 -> 3.88). */
export const rateNum = x => (fin(+x) ? String(+(+x).toFixed(2)) : '');
const pctWords = x => `${earNum(x)} percent`;
const bpWords = x => { const n = earNum(x); return `${n} basis point${n === '1' ? '' : 's'}`; };
const upDown = x => (x > 0 ? 'up' : x < 0 ? 'down' : 'flat');
/** A chain move as macroChain prints it ("-1.9%", "+3bp", "+0.4 pt") -> "down 1.9 percent". */
export function sayMove(text) {
  const m = /^([+\-−]?)(\d+(?:\.\d+)?)\s*(%|bp| pt)?$/.exec(String(text ?? '').trim()); if (!m) return String(text ?? '');
  const sign = m[1] === '-' || m[1] === '−' ? -1 : m[1] === '+' ? 1 : 0, v = +m[2];
  if (v === 0) return 'flat';
  const unit = m[3] === '%' ? ` percent` : m[3] === 'bp' ? ` basis point${v === 1 ? '' : 's'}` : m[3] === ' pt' ? ` point${v === 1 ? '' : 's'}` : '';
  return `${sign < 0 ? 'down' : 'up'} ${earNum(v)}${unit}`;
}

// what a chain node is called out loud (js/macroChain.js CHAIN_NODES keys); anything else: its label without the bracket
export const SAY_LABEL = {
  oil: 'oil', bei: 'inflation expectations', us2y: 'the US two-year yield', us10y: 'the US ten-year yield', us30y: 'the US thirty-year yield', real: 'the US real yield',
  dxy: 'the dollar index', audusd: 'the Australian dollar', gold: 'gold', usdjpy: 'dollar-yen', nq: 'the Nasdaq', spx: 'the S&P 500', vix: 'the VIX', hy: 'high-yield credit spreads',
  copper: 'copper', usdcad: 'dollar-Canada', btc: 'bitcoin', eurusd: 'euro-dollar', gbpusd: 'sterling', funding: 'dollar funding costs', smh: 'chip stocks', xle: 'energy stocks',
  xlre: 'property stocks', move: 'bond-market volatility', ccc: 'the riskiest credit', emdollar: 'emerging-market currencies', emoas: 'emerging-market credit', crack: 'refining margins',
  giltgap: 'the gilt gap', bundgap: 'the Bund gap', jgbgap: 'the Japanese bond gap',
};
const nodeSay = s => SAY_LABEL[s?.key] ?? String(s?.label ?? '').replace(/\s*\(.*\)$/, '').toLowerCase();
const PAIR_SAY = { EURUSD: 'euro-dollar', GBPUSD: 'sterling', USDJPY: 'dollar-yen', AUDUSD: 'the Australian dollar', NZDUSD: 'the New Zealand dollar', USDCAD: 'dollar-Canada', USDCHF: 'dollar-Swiss franc', GOLD: 'gold', NQ: 'the Nasdaq', SPX500: 'the S&P 500', WTI: 'oil', COPPER: 'copper', BTC: 'bitcoin' };
const CCY_SAY = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the Swiss franc', CAD: 'the Canadian dollar', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CNY: 'the Chinese yuan' };
export const CCY_NAME = { USD: 'US', EUR: 'euro area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' };
/**
 * CORE BRAIN (2026-12-03): the core central-bank pricing store (/api/core/cb-pricing, js/core/cbPricing.js) in the shape the priced facts and the weekly
 * look-back read: { ok, asOf, core: true, banks: { CCY: { source, policy, asOf, m12: { bp, date }, path: { meetings: [{ date, stepBp, cumBp, rate, probMove,
 * direction }] } } } }. Every priced bank carries its meeting path (the old /api/cb-expectations solve had one for the ECB, BoE and BoJ only); the chance of
 * a move is |step| / 25bp, capped at 100%, as the old solve counted it. null when the core is down: the facts are then left out, never read from the old feed.
 */
export function cbFromCore(core) {
  const banks = core?.ok !== false ? core?.data?.banks : null;
  if (!banks || typeof banks !== 'object') return null;
  const out = {};
  for (const [c, b] of Object.entries(banks)) {
    if (b?.status !== 'priced') continue;
    const meetings = (b.meetings ?? []).filter(m => m && fin(m.stepBp)).map(m => ({ date: m.date, stepBp: m.stepBp, cumBp: m.cumBp ?? null, rate: m.rate ?? null,
      probMove: Math.round(Math.min(1, Math.abs(m.stepBp) / 25) * 100) / 100, direction: Math.abs(m.stepBp) < 2 ? 'none' : m.stepBp > 0 ? 'hike' : 'cut' }));
    out[c] = { source: b.source?.label ?? null, policy: fin(b.policy) ? b.policy : null, asOf: b.source?.asOf ?? null, m12: fin(b.m12?.bp) ? { bp: b.m12.bp, date: b.m12.date ?? null } : null, path: meetings.length ? { meetings } : null };
  }
  return { ok: true, asOf: core.asOf ?? null, core: true, banks: out };
}

export const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', CHF: 'the Swiss National Bank', CAD: 'the Bank of Canada', AUD: 'the Reserve Bank of Australia', NZD: 'the Reserve Bank of New Zealand' };
export const CTRY_CCY = { US: 'USD', EU: 'EUR', EZ: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CH: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CN: 'CNY', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR' };

// ── the glossary: every bit of jargon in plain English the first time it is said, with why it matters to a learner ──
// From education/podcast_transcripts/HOW_THEY_THINK.md section 4, plus the words this programme uses that the owner flagged (e.g. "top of the K").
export const GLOSSARY = {
  'basis point': { plain: 'one hundredth of a percentage point, so 25 basis points is a quarter of a percent', why: 'rates move in small steps, and basis points are how the market counts them' },
  'noise band': { plain: 'the size of move a market makes on an ordinary day just by chance', why: 'a move inside it is not news; only a move past it is worth explaining' },
  'priced in': { plain: 'already reflected in prices before the news arrives, because the market moved ahead of it', why: 'news the market expected barely moves it; only the surprise part does' },
  'real yield': { plain: 'the interest rate after expected inflation is taken off, read from inflation-protected government bonds', why: 'it is the true cost of money, and gold and growth stocks are especially sensitive to it' },
  'inflation expectations': { plain: 'what the bond market is pricing for average inflation over the next ten years, the gap between ordinary and inflation-protected bond yields', why: 'it tells you whether a shock like an oil move is feeding into how people think prices will go' },
  'positioning': { plain: 'how the market is already placed, which side the big speculators already hold', why: 'if everyone is already on one side, a surprise forces them to move, and that can make moves bigger' },
  'crowded': { plain: 'a position so many speculators share that there are few people left to join it, and many who would have to get out if it went wrong', why: 'crowding says who has to act if they are wrong; it does not say which way price goes' },
  'follow-through': { plain: 'whether other markets confirm a big move', why: 'a big stock move with no echo in currencies or bonds tends to be about positions being cut, not about the economy' },
  'transmission': { plain: 'how a move in one market passes into another, like oil into inflation expectations', why: 'when a usual link stops working, the market may have changed which story it is trading' },
  'the VIX': { plain: 'a measure of how much movement options traders are paying for in the S&P 500 over the next month, often called the fear gauge', why: 'it is the cleanest single read of how nervous the stock market is' },
  'implied volatility': { plain: 'the size of move that option prices are charging for, as opposed to the move that actually happened', why: 'it is the market telling you how much it thinks could happen, in its own money' },
  'consensus': { plain: 'the average forecast economists submit before a data release', why: 'markets react to the gap between the number and the consensus, not to the number itself' },
  'surprise': { plain: 'how far a data release came in from the consensus forecast, measured against how wrong forecasts usually are', why: 'it separates genuinely unexpected news from noise' },
  'front end': { plain: 'the short end of the yield curve, bonds of about two years or less', why: 'it moves most on what the central bank is expected to do next' },
  'rates path': { plain: 'the sequence of central-bank decisions that futures prices imply, meeting by meeting', why: 'it is the market putting money on what the central bank will do, and a release can shift it in minutes' },
  'CFTC report': { plain: 'the weekly Commitments of Traders report from the US futures regulator, showing what speculators hold', why: 'it is the one public, regular look at positioning, though it is a few days old when it comes out' },
  'top of the K': { plain: 'in a K-shaped economy, the upper arm: people who own assets and do well as prices rise, while the lower arm stays flat or falls', why: 'it explains how spending can stay strong while many households struggle' },
  'risk premium': { plain: 'the extra return investors demand for holding something risky rather than something safe', why: 'when fear rises it gets bigger, and prices of risky things fall to pay for it' },
  'geopolitical risk index': { plain: 'a count of how often major newspapers write about wars, terrorism and tensions between countries, built by two Federal Reserve economists', why: 'it turns a vague sense of world tension into a number you can compare over time' },
  'base rate': { plain: 'how often something has happened before in comparable situations', why: 'it is the honest starting point before any story about why this time is different' },
  'sigma': { plain: 'a market’s usual size of move, used as a ruler, so moves in different markets can be compared', why: 'a one-percent move is huge for a currency and ordinary for a tech stock; sigma puts them on one scale' },
  'VIX inversion': { plain: 'when fear priced for the next month is higher than fear priced for the next three months', why: 'normally the far future looks more uncertain than next month, so the flip says near-term stress is unusual' },
  'Evidence Book': { plain: 'the desk’s ledger of every relationship it has tested, with the verdict and the numbers', why: 'it is how the programme separates what has been measured from what is only a story' },
  // the term bank's first additions (2026-12-21): the terms a learner got lost on in the 21 Dec profile and the lesson re-voice. `match` finds the term in a fact or a lost quote.
  'rate futures': { plain: 'futures contracts that settle on what a central bank’s rate actually turns out to be, so their price shows the rate traders are putting money on', why: 'reading them turns a vague "will the central bank move?" into an amount the market has priced',
    match: /\bbasis points of (?:hiking|cutting)\b|\bfutures (?:price|have|imply|show)\b[^.]*\b(?:basis points|no change)\b|\bfed funds futures\b/i },
  'open interest': { plain: 'the total number of futures contracts still open in a market, every bet that has not been closed', why: 'it is the size of the whole pool, so one group’s net bet can be measured against it', match: /\bopen interest\b/i },
  'momentum': { plain: 'a rule that goes with the recent trend, on the idea that a move in progress tends to carry on for a while', why: 'it is one of the oldest ideas in markets, and one of the easiest to fool yourself with when testing on the past', match: /\bmomentum\b/i },
  'screen': { plain: 'a quick first test that many ideas go through at once; passing it only earns a proper test, it does not show the idea works', why: 'when you try many ideas, some pass by luck, so a pass has to be confirmed on data the test never saw', match: /\b(?:prop-)?screen(?:ed|ing)?\b|\bscreen pass\b/i },
  'out-of-sample': { plain: 'tested on data the method never saw while it was being built', why: 'a rule tuned on the past always looks good on that same past; only unseen data is a fair test', match: /\bout[- ]of[- ](?:sample|time)\b|\b(?:years|data|days) it never saw\b/i },
  'random walk': { plain: 'a make-believe market with the same usual size of moves but no pattern at all, every move a coin flip', why: 'it is the yardstick: if the real market does something about as often as the coin-flip market, there is nothing special there', match: /\brandom walk\b/i },
  'Evidence Book grade': { plain: 'every idea the desk tests ends with one of four grades: validated, tested and found nothing, too small a sample to settle it, or context, meaning a description of past cases rather than a prediction', why: 'the grade says how far a number can be trusted, so it travels with the number',
    match: /\bgraded\b|\bgrades?:? (?:VALIDATED|NULL|UNDERPOWERED|CONTEXT)\b|\b(?:VALIDATED|UNDERPOWERED|CONTEXT)\b/ },
};
// THE TERM BANK'S TEACHING LAYER (owner, 2026-12-21: a term a learner gets lost on is a chance to explain more, "in the lesson or an analogy"). For a glossary term:
// `like` is an everyday comparison and `ask` the question a learner in the cast asks, so the writer is handed a tested explanation instead of inventing one live.
// Grow it from the misses: R2 helix/podcast/terms_missed.json lists what learners got lost on that the bank does not cover yet (the Sunday review shows them).
export const TEACH = {
  'basis point': { like: 'if a rate goes from 4 percent to 4.25 percent, that is a rise of 25 basis points', ask: 'Why not just say a quarter of a percent?' },
  'rate futures': { like: 'think of a betting market on the next meeting: if the prices add up to most of a quarter-point rise, most of the money is on a rise and the rest on no change', ask: 'How can a futures price tell you what the central bank is going to do?' },
  'rates path': { like: 'a timetable the market has written for the central bank, meeting by meeting, and rewrites whenever new data lands' },
  'priced in': { like: 'a sale everyone already knew about: the shop is busy before it opens, so opening day itself changes little' },
  'crowded': { like: 'a packed cinema exit: it tells you how hard it would be to get out if the film turned bad, not whether it will', ask: 'So does crowded mean it is about to turn?' },
  'open interest': { like: 'two numbers answer two questions. How one-sided the speculators are compared with past reports says how unusual their lean is; their net bet as a share of open interest says how big it is. A lean can be unusual and still small', ask: 'So is that a big bet or not?' },
  'CFTC report': { like: 'a weekly photo of who is sitting on which side of the room, a few days old by the time you see it' },
  'momentum': { like: 'assuming a team on a winning streak keeps winning for a few more games', ask: 'What does a momentum system actually do?' },
  'screen': { like: 'a first-round interview: getting through it gets you to the real interview, not the job', ask: 'If it passed the screen, why does it not count?' },
  'out-of-sample': { like: 'marking a student on a new exam paper rather than the practice paper they revised from', ask: 'Why does it matter that the data was new?' },
  'random walk': { like: 'checking a "lucky" streak against how often streaks turn up when you just flip an ordinary coin', ask: 'Why compare a real market with a made-up one?' },
  'Evidence Book grade': { like: 'a school report with only four possible marks, and the mark is read out with every number' },
  'sigma': { like: 'comparing a sprinter and a marathon runner by how far each beat their own usual time, not by the raw minutes' },
  'noise band': { like: 'the usual wobble on a bathroom scale: a reading inside it says nothing about your weight' },
};
/** A glossary entry with its teaching layer: { term, plain, why, like?, ask? } (null for an unknown term). */
export function glossEntry(term) {
  const g = GLOSSARY[term]; if (!g) return null;
  const t = TEACH[term] ?? {};
  return { term, plain: g.plain, why: g.why, ...(t.like ? { like: t.like } : {}), ...(t.ask ? { ask: t.ask } : {}) };
}
/** The words of an entry the fact gate allows (its numbers may be said). */
export const glossAllow = g => [g?.plain, g?.why, g?.like].filter(Boolean).join(' ');
/** The bank terms a text uses: an entry's `match` when it has one, else the term itself (a leading "the" dropped), case ignored. */
export function termsIn(text) {
  const t = String(text ?? ''), lo = t.toLowerCase(), out = [];
  for (const [term, g] of Object.entries(GLOSSARY)) if (g.match ? g.match.test(t) : lo.includes(term.toLowerCase().replace(/^the /, ''))) out.push(term);
  return out;
}
/**
 * An Evidence Book entry said for the ear: its `plain` line when it has one, otherwise the claim with the research shorthand taken out (a leading brief label,
 * asides in brackets, "a/b/c" lists said as "a, b and c"). 21 Dec 2026: two of a learner's five lost terms were raw claim text read into the profile
 * ("decomposed US rate drivers (2y, real, breakeven, term premium, slope)...", "deflated 0.92 at 91 trials"). No trailing full stop.
 */
export function claimSay(e, max = 280) {
  const cut = s => { s = String(s).replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; const c = s.slice(0, max); const i = Math.max(c.lastIndexOf(', '), c.lastIndexOf('; ')); return (i > max * 0.5 ? c.slice(0, i) : c.replace(/\s+\S*$/, '')).trim(); };
  const plain = e?.plain ?? (e?.id ? EVIDENCE_PLAIN[e.id] : null);   // js/deskEvidencePlain.js: every entry's line for the ear
  if (plain) return cut(plain).replace(/[.;:,]+$/, '');
  let s = String(e?.claim ?? '');
  for (let i = 0; i < 3; i++) s = s.replace(/\s*\([^()]*\)/g, '');
  s = s.replace(/^(?:owner brief|brief|phase)\b[^:]{0,40}:\s*/i, '');
  s = s.replace(/\b[A-Za-z]+(?:\/[A-Za-z]+)+\b/g, m => { const p = m.split('/'); return `${p.slice(0, -1).join(', ')} and ${p.at(-1)}`; });
  return cut(s).replace(/[.;:,]+$/, '');
}

// the grades a base rate is read out with (js/deskEvidence.js verdicts)
export const GRADE_SAY = { validated: 'validated on this desk', null: 'tested here and found nothing', underpowered: 'tested here, but too small a sample to settle it', context: 'a description of past cases, not a prediction' };
const gradeLine = e => (e ? `Evidence Book grade: ${String(e.verdict).toUpperCase()}, ${GRADE_SAY[e.verdict] ?? 'graded'}` : null);

// the base rates a release segment may cite, each said in plain words; the grade is looked up live from the Evidence Book
export const BASE_RATES = {
  'pre-release-ranging': { families: ['NFP', 'CPI', 'FOMC', 'PCE'], say: 'On a big US release day, the morning into the print has tended to run about 10 percent narrower than an ordinary morning, measured against each market’s usual move. That is about size and timing only, never direction.' },
  'surprise-size': { families: null, say: 'A bigger surprise has not reliably meant a bigger day in any release family the desk tested. Release days are wider than ordinary days, but the size of the surprise did not scale it.' },
  'post-release-drift-pooled': { families: ['NFP', 'CPI', 'FOMC', 'PCE'], say: 'After a big US print, price has not reliably kept moving in the direction of the surprise at any horizon the desk tested.' },
};
// calendar rows that are people talking, not the release or decision itself
export const SPEECH_RE = /\b(speaks?|speech|testif(?:y|ies)|testimony|hearing|press conference|remarks|interview|minutes|appearance|participates|panel)\b/i;
// why each release family matters, for a learner
export const WHY_FAMILY = {
  NFP: 'the monthly count of US jobs, the main read on the labour market that the Fed watches',
  CPI: 'the consumer price index, the headline measure of inflation that central banks are judged against',
  PCE: 'the Fed’s own preferred measure of inflation',
  RETAIL: 'how much US shoppers spent, a direct read on consumer demand',
  FOMC: 'the Federal Reserve’s interest-rate decision, which sets the price of dollar money',
  ECB: 'the European Central Bank’s interest-rate decision for the euro area',
  BOE: 'the Bank of England’s interest-rate decision',
  BOJ: 'the Bank of Japan’s policy decision, which matters for the yen and for global bond yields',
  REFUNDING: 'the US Treasury telling the market how much it will borrow and in what maturities',
  UKFISCAL: 'the UK government’s budget, its tax and spending plans',
};

// the idea of the day / week: one concept explained properly, from the Evidence Book and the Theory Lab lessons. Rotates by date.
// `pattern` is a named reasoning pattern from HOW_THEY_THINK.md, offered as a way traders think, never as a tested signal.
export const CONCEPTS = [
  { id: 'vix-inversion', title: 'what a VIX inversion is', evidence: 'vix-inversion', lesson: 'vix-uncertainty-not-fear', terms: ['the VIX', 'VIX inversion'],
    lines: ['Option traders price fear for different horizons: the VIX covers the next month, and a sister index covers the next three months.',
      'Normally the three-month number is higher, because more can go wrong over a longer stretch. When the one-month number climbs above it, that is an inversion: near-term stress is unusual.',
      'The desk tested what follows: on the first day of an inversion, the following week has been wider than comparable weeks, in stocks, dollar-yen and gold. Inversions are usually brief.',
      'The key word is wider. It says the market tends to move more, not which way.'],
    pattern: { code: 'S', name: 'Read the options market', plain: 'option prices tell you what other people are paying to protect against, which is a second opinion on the story' } },
  { id: 'priced-in', title: 'what "priced in" really means', evidence: 'priced-in', lesson: 'event-trading-playbook', terms: ['priced in', 'consensus', 'surprise'],
    lines: ['Markets trade on expectations. By the time a number comes out, the forecast is already in the price.',
      'So the move after a release is driven by the surprise, the gap between the number and the consensus, not by whether the number is good or bad.',
      'And sometimes the news is clearly good and price still goes the other way. Traders read that as the news being already priced in, or as a sign the market has moved on to a different story.'],
    pattern: { code: 'A', name: 'Good news, bad price', plain: 'when the news is clearly good and price will not follow, the reaction is the information' } },
  { id: 'pre-release-ranging', title: 'why mornings go quiet before a big number', evidence: 'pre-release-ranging', lesson: 'event-trading-playbook', terms: ['sigma', 'base rate'],
    lines: ['On the morning of a big US release, many traders wait. Nobody wants to be caught on the wrong side of the number.',
      'The desk measured it: the morning into a top-tier US print has tended to run about 10 percent narrower than an ordinary morning, after adjusting for each market’s usual move.',
      'Then roughly half of the day’s range comes after the print. It is a fact about timing and size; it says nothing about direction.'],
    pattern: { code: 'Z', name: 'Can the market wait to find out?', plain: 'before a known event, the market often holds still because waiting is cheaper than guessing' } },
  { id: 'surprise-size', title: 'why a bigger surprise does not mean a bigger day', evidence: 'surprise-size', lesson: 'event-trading-playbook', terms: ['surprise', 'consensus'],
    lines: ['It sounds obvious that a bigger surprise should move markets more. The desk tested it within release days, family by family.',
      'Release days are wider than ordinary days. But inside those days, a bigger surprise was not reliably wider in any family tested.',
      'Part of the reason is that the market reacts to the whole picture: revisions, the details inside the release, and what was already priced.'],
    pattern: { code: 'F', name: 'Starting conditions matter more than the size of the news', plain: 'the same headline lands differently depending on what the market already believes and holds' } },
  { id: 'crowding', title: 'what crowded positioning means', evidence: 'positioning-into-release-direction', lesson: 'herding-narratives-bubbles', terms: ['positioning', 'crowded', 'CFTC report'],
    lines: ['Every week the US futures regulator publishes what speculators hold. When nearly all of them sit on one side, the trade is called crowded.',
      'Crowding does not tell you which way price goes next. It tells you who would have to act if they turn out to be wrong.',
      'The desk tested release days: price drifted slightly against a crowded book, by a small fraction of a day’s range. The desk treats that as a hypothesis still to confirm on other years, not as a lean.'],
    pattern: { code: 'W', name: 'Crowded and exposed', plain: 'a shock hurts most where positions are crowded, so traders watch which crowded positions are starting to move' } },
  { id: 'chain', title: 'reading the market as a chain of cause and effect', evidence: null, lesson: 'domino-chain-cross-asset', terms: ['transmission', 'noise band', 'follow-through'],
    lines: ['A good macro story is a chain: one market moves, and that move passes into the next, link by link.',
      'The desk checks each link every day. A link is holding when the second market followed the textbook way, and broken when it did not.',
      'A broken link is often the most interesting thing on the board, because it suggests the market is trading a different story.',
      'The chain explains what happened. None of its links is a tested forecasting signal on this desk.'],
    pattern: { code: 'M', name: 'When a correlation flips, the market has changed its story', plain: 'a usual relationship breaking is a clue about what the market cares about now' } },
  { id: 'real-yield', title: 'what a real yield is, and why gold cares', evidence: null, lesson: 'bond-pricing-ytm', terms: ['real yield', 'inflation expectations'],
    lines: ['A bond yield has two parts: what you expect inflation to be, and what you earn on top of it. The part on top is the real yield.',
      'Gold pays no interest. So when real yields rise, holding gold costs more in what you give up, and when they fall, it costs less.',
      'That is the textbook link. Like every link in the chain, it holds on some days and breaks on others, and the desk reports which.'],
    pattern: { code: 'AB', name: 'Relative strength in the asset that should have broken', plain: 'when an asset holds up against the force that should push it down, traders take note of what else is supporting it' } },
  { id: 'rates-path', title: 'how markets price the central bank', evidence: null, lesson: 'central-bank-policy', terms: ['rates path', 'basis point', 'front end'],
    lines: ['Futures contracts settle on what a central bank’s rate actually turns out to be. Their prices therefore show what the market expects, meeting by meeting.',
      'Reading them gives a rates path: how many basis points of moves are priced, and by when.',
      'When a data release lands, the first place you see it is often this path shifting, before currencies and stocks have finished reacting.'],
    pattern: { code: 'Q', name: 'Read the reaction function', plain: 'what matters is how the central bank actually responds to data, not what it says' } },
];
/** The concept for a date (rotates by day number; the weekly takes a different one from the daily of the same day). */
export function conceptFor(dateIso, kind = 'daily') {
  const n = Math.floor(Date.parse(`${String(dateIso).slice(0, 10)}T12:00:00Z`) / 864e5) || 0;
  return CONCEPTS[(n + (kind === 'weekly' ? 3 : 0)) % CONCEPTS.length];
}

// ── the banned-phrase lint (the gate) ──
// Each rule names itself. Curve words the programme needs (the long end, short-dated, the inflation target, the Fed's target range) are allowed.
// ── what listeners already know (owner, 2 Dec 2026: "we shouldn't need to unpack VIX each lesson") ──
// R2 helix/podcast/taught.json = { terms: { 'the VIX': '2026-12-02', ... } }: the day each term was last EXPLAINED in a published episode. A term explained in the
// last REEXPLAIN_DAYS is used freely (at most a few words of reminder); after that it is explained again for anyone new.
export const REEXPLAIN_DAYS = 21;
export const TAUGHT_KEY = 'helix/podcast/taught.json', TAUGHT_PENDING = 'helix/podcast/taught_pending/';
export const TERMS_MISSED_KEY = 'helix/podcast/terms_missed.json';   // lost terms the term bank does not cover yet (helixPodcast.js noteLostTerms)
/**
 * What a release flash is about, from its own fact pack (no model): the release and its time, what printed against expectations, and the lead market's first five minutes and half
 * hour. With no snapshot, the desk's reaction record for the same release; with neither, the release and the chapters. Whole sentences only, within 600 characters.
 */
export function flashDesc(pack) {
  const by = id => pack?.facts?.find(f => f.id === id)?.say ?? '', sents = s => String(s).split(/(?<=[a-z0-9%)])\. (?=[A-Z])/).map(x => x.replace(/\.?$/, '.'));
  const what = /release flash on (.+?), which printed at (\d\d:\d\d)/.exec(by('release-name')); if (!what) return '';
  const out = [`${what[1]}, out at ${what[2]} London time${pack.dayWords ? ` on ${pack.dayWords}` : ''}.`];
  if (by('snap-print')) out.push(by('snap-print').replace(/^Snb\b/, 'SNB'));
  else { const r = by('rx-0'), m = /^(.+?), on \w+ at (\d\d:\d\d) London time, (came in at .+)$/.exec(r); if (m && m[2] === what[2] && what[1].split(' and ').some(n => n === m[1])) out.push(`It ${m[3]}`, (sents(by('rx-0-m'))[0] ?? '').replace(/ against a usual first half hour of about [\d.]+ percent/g, '')); }
  const lead = pack.facts.find(f => /^snap-[A-Z0-9]+$/.test(f.id));
  if (lead) out.push(...sents(lead.say).slice(0, 2));
  if (by('snap-shared')) out.push(by('snap-shared'));
  out.push(out.length > 1 ? 'Then what is priced and what is coming up.' : 'What came out, what is priced and what is coming up.');
  let t = out.filter(Boolean); while (t.join(' ').length > 600 && t.length > 2) t.splice(-2, 1);
  return t.join(' ');
}
/** The episode id the laptop gives a podcast (podcast_core.episode_id): '2026-12-02-podcast-flash-2026-12-02-chf-07-30'. */
export const podEpisodeId = (kind, day, release = null) => `${day}-${PART_OF[kind] ?? `podcast-${kind}`}${release?.key ? `-${String(release.key).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()}` : ''}`.slice(0, 64);
const dayGap = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
/** Split a pack's glossary: { explain: [entries to define], known: [terms used freely] }. taught = { term: 'YYYY-MM-DD' }; today = London ISO date. */
export function splitGlossary(glossary, taught, today, days = REEXPLAIN_DAYS) {
  const t = taught && typeof taught === 'object' ? taught : {};
  const explain = [], known = [];
  for (const g of glossary ?? []) {
    const last = typeof t[g.term] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t[g.term]) ? t[g.term] : null;
    const gap = last ? dayGap(last, today) : null;
    if (gap != null && gap >= 0 && gap < days) known.push(g.term); else explain.push(g);
  }
  return { explain, known };
}
/** The taught map after an episode that explained `terms` on `day` is published. Returns a new object. */
export function markTaught(taught, terms, day) {
  const out = { ...(taught && typeof taught === 'object' ? taught : {}) };
  for (const term of terms ?? []) if (typeof term === 'string' && term) out[term] = day;
  return out;
}

export const BANNED = [
  ['long', /(?<!\b(?:as|how|so|too|no|for a|any)\s)\blong\b(?![- ](?:end|dated|term|run|time|way|bonds?|history|weekend|ago|before|after|enough|stretch|story|period|while|list|arm))/i],
  ['short', /(?<!\bin\s)\bshort\b(?![- ](?:end|dated|term|run|while|list|answer|version|story|period|of|stretch|arm|rates?))/i],
  ['buy', /\bbuy(?:s|ing)?\b/i],
  ['sell', /\bsell(?:s|ing)?\b(?![- ]?off)/i],
  ['target', /(?<!\b(?:inflation|policy|two percent|2 percent|2%)\s)\btargets?\b(?!\s(?:range|rate))/i],
  ['should', /\bshould\b/i],
  ['a forecast of price', /\b(?:will|is going to|are going to|is set to|are set to|is likely to|are likely to)\s+(?:rise|fall|rally|drop|climb|go up|go down|break|hit|reach|recover|bounce|extend)\b/i],
  ['we expect', /\b(?:we|i)\s+(?:expect|predict|think it will|reckon it will)\b/i],
  ['advice', /\b(?:recommend\w*|(?:my|our)\s+advice|we\s+advise|you\s+(?:could|might want to|may want to|ought to|need to))\b/i],
  ['trade mechanics', /\b(?:stop[- ]loss(?:es)?|take[- ]profit|entry (?:point|price|level)|position siz\w+|sizing|leverage up|go long|go short|get long|get short)\b/i],
];
/** The banned phrases in a text: [{ rule, match }]. */
export function lint(text) {
  const out = [];
  for (const [rule, re] of BANNED) { const m = re.exec(String(text ?? '')); if (m) out.push({ rule, match: m[0] }); }
  return out;
}

// ── numbers in speech ──
const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
// names and tenors that carry digits but are not claims
const NAME_RE = /\b(?:S&P\s?500|FTSE\s?100|DAX\s?40|Nasdaq\s?100|Russell\s?2000|G10|G7|G20|Nikkei\s?225|CAC\s?40|Euro\s?Stoxx\s?50|Stoxx\s?600)\b/gi;
const TENOR_RE = /\b(?:1|2|3|5|7|10|20|30)[- ]year\b|\b(?:1|3|6|12)[- ]month\b|\b30[- ]minute\b|\b(?:2|5|10|30)y\b/gi;
const TIME_RE = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g;
/** Every number a listener would hear: [{ raw, value, kind: 'digit' | 'word' | 'time', decimals }]. Small word numbers (ten and under) are ordinary speech and not returned. */
export function numbersIn(text) {
  let t = String(text ?? '').replace(NAME_RE, ' ').replace(TENOR_RE, ' ');
  const out = [];
  t = t.replace(TIME_RE, m => { out.push({ raw: m, value: m.padStart(5, '0'), kind: 'time', decimals: 0 }); return ' '; });
  for (const m of t.matchAll(/(?<![\w.])[-−+]?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:st|nd|rd|th)?(?![\w])/g)) {
    const v = +`${m[1].replace(/,/g, '')}${m[2] ?? ''}`; if (!fin(v)) continue;
    out.push({ raw: m[0], value: v, kind: 'digit', decimals: m[2] ? m[2].length - 1 : 0 });
  }
  // word numbers: runs of number words, "point" and digits after it
  const toks = t.toLowerCase().replace(/[.,;:!?()"]/g, ' | ').replace(/[^a-z|\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);      // punctuation ends a run
  let i = 0;
  while (i < toks.length) {
    if (!(toks[i] in UNITS) && !(toks[i] in TENS)) { i++; continue; }
    let total = 0, cur = 0, used = [], j = i, dec = '';
    for (; j < toks.length; j++) {
      const w = toks[j];
      if (w in UNITS) cur += UNITS[w];
      else if (w in TENS) cur += TENS[w];
      else if (w === 'hundred') cur = (cur || 1) * 100;
      else if (w in SCALES) { total += (cur || 1) * SCALES[w]; cur = 0; }
      else if (w === 'and' && used.length && (toks[j + 1] in UNITS || toks[j + 1] in TENS)) { /* "one hundred and five" */ }
      else if (w === 'point' && used.length && toks[j + 1] in UNITS) {
        j++; while (j < toks.length && toks[j] in UNITS && UNITS[toks[j]] < 10) { dec += String(UNITS[toks[j]]); j++; }
        break;
      } else break;
      used.push(w);
    }
    const v = +(`${total + cur}${dec ? `.${dec}` : ''}`);
    if (used.length && fin(v) && (v > 10 || dec)) out.push({ raw: [...used, ...(dec ? ['point', dec] : [])].join(' '), value: v, kind: 'word', decimals: dec.length });
    i = Math.max(j, i + 1);
  }
  return out;
}

/** The numbers a fact pack allows: { values: [abs numbers], times: Set('HH:MM') }. */
export function allowedFrom(pack) {
  const values = new Set(), times = new Set();
  const add = s => { for (const n of numbersIn(s)) { if (n.kind === 'time') times.add(n.value); else values.add(Math.abs(n.value)); } };
  for (const f of pack?.facts ?? []) add(f.say);
  for (const s of pack?.allow ?? []) add(s);
  return { values: [...values], times };
}
const roundTo = (v, d) => +(+v).toFixed(d);
/** Does a spoken number match one in the pack? Rounding to the spoken precision, to the nearest 5 (|v| >= 20) or 10 (|v| >= 100), and fraction <-> percent. */
export function matchNumber(n, allowed) {
  if (n.kind === 'time') return allowed.times.has(n.value);
  const x = Math.abs(n.value), d = n.decimals ?? 0;
  for (const v0 of allowed.values) {
    for (const v of v0 <= 1.5 && v0 > 0 ? [v0, v0 * 100] : [v0]) {
      if (Math.abs(x - roundTo(v, d)) < 1e-9) return true;
      if (d === 0 && v >= 20 && x % 5 === 0 && Math.abs(x - v) <= 2.5) return true;
      if (d === 0 && v >= 100 && x % 10 === 0 && Math.abs(x - v) <= 5) return true;
    }
  }
  return false;
}

/**
 * THE FACT GATE (pure code). segments = [{ speaker, text, chapter }]. Every number heard must match a fact-pack number; no line may carry a banned phrase;
 * both voices must speak; no line may be empty. Returns { ok, violations: [{ line, type: 'number' | 'phrase' | 'shape', token, rule? }] }.
 */
export function factGate(segments, pack) {
  const allowed = allowedFrom(pack), violations = [];
  const segs = Array.isArray(segments) ? segments : [];
  if (!segs.length) violations.push({ line: -1, type: 'shape', token: 'no lines' });
  const spk = new Set(segs.map(s => seatOf(s?.speaker)));
  if (segs.length && spk.size < 2) violations.push({ line: -1, type: 'shape', token: 'both voices must speak' });
  segs.forEach((s, i) => {
    if (!SPEAKERS.includes(s?.speaker)) violations.push({ line: i, type: 'shape', token: `unknown speaker ${String(s?.speaker).slice(0, 20)}` });
    if (!clip(s?.text, 10)) violations.push({ line: i, type: 'shape', token: 'empty line' });
    for (const n of numbersIn(s?.text)) if (!matchNumber(n, allowed)) violations.push({ line: i, type: 'number', token: n.raw });
    for (const l of lint(s?.text)) violations.push({ line: i, type: 'phrase', token: l.match, rule: l.rule });
  });
  return { ok: !violations.length, violations: violations.slice(0, 60) };
}

// ── the fact pack ──
const evidenceOf = (list, id) => (Array.isArray(list) ? list.find(e => e?.id === id) ?? null : null);
const usableTitle = t => { const s = clip(t, 160); return s && !lint(s).length && !/\b(forecast|outlook|predict\w*|expects?|expected to|price target|rebound|scope for)\b/i.test(s) && numbersIn(s).length <= 3 ? s : null; };
const median = a => { const s = a.filter(fin).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** The plumbing read, said: the five states in words, the step that changed, and that it is description. '' without the read (push skips an empty fact). */
const THROUGH_SAY = { flowing: 'cash is reaching the market freely', 'at the floor': "cash is getting through, with overnight borrowing right at the Fed's floor rate",
  firm: "cash is getting through less easily, with overnight borrowing a little above the Fed's floor rate", tight: "cash is not getting through easily: overnight borrowing is above the Fed's floor rate on ordinary days" };
const TAP_SAY = { unused: "nobody is using the Fed's emergency tap", 'used on calendar dates': "the Fed's emergency tap was used only around month-end and tax dates", 'used on an ordinary day': "the Fed's emergency tap was used on an ordinary day" };
const STEP_SAY = { amount: 'the amount of cash', fed: "the Fed's step", through: 'getting cash through', tap: 'the emergency tap', offshore: 'dollars abroad' };
export function plumbingSay(fr) {
  const pl = fr?.ok === false ? null : fr?.plumbing, st = id => pl?.steps?.find(x => x.id === id);
  const a = st('amount'), f = st('fed'), t = st('through'), tap = st('tap'), o = st('offshore');
  if (!a || !f || !t) return '';
  const parts = [`bank reserves are ${a.state}`, f.state === 'adding' ? 'the Fed is adding cash' : f.state === 'shrinking' ? 'the Fed is taking cash out' : 'the Fed is holding steady',
    THROUGH_SAY[t.state] ?? `getting cash through is ${t.state}`];
  if (tap) parts.push(TAP_SAY[tap.state] ?? `the Fed's emergency tap was ${tap.state}`);
  if (o) parts.push(`dollars abroad are ${o.state === 'normal' ? 'easy to get' : o.state}`);
  const ch = (pl.steps ?? []).filter(x => x.changed && x.prev).map(x => `${STEP_SAY[x.id] ?? x.id} went from ${x.prev} to ${x.state}`);
  return `In the dollar plumbing under every market, ${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}.${ch.length ? ` What changed this week: ${ch.join('; ')}.` : ''} This describes the pipes; it is not a warning or a forecast.`;
}
/** US high yield, said with its context: level, 20-day change, where it sits, and the desk's stress line. '' without the board. */
export function creditSay(cb) {
  const hy = (cb?.rows ?? []).find(r => r.id === 'BAMLH0A0HYM2'); if (!hy || !fin(hy.oas)) return '';
  const floor = fin(cb.stressFloorBp) ? cb.stressFloorBp : null, yrs = hy.pctile5yWindow?.years ?? 5;
  return `US high-yield credit spreads, the extra yield riskier companies pay over government bonds, are ${bpWords(hy.oas)}${fin(hy.chg20d) ? `, ${upDown(hy.chg20d)} ${bpWords(hy.chg20d)} over 20 days` : ''}${fin(hy.pctile5y) ? `, wider than on ${earNum(hy.pctile5y)} percent of days in the last ${earNum(yrs)} years` : ''}.${floor ? ` The desk's stress line is ${bpWords(floor)}, so this is ${hy.oas >= floor ? 'past it' : `${cb.state ?? 'moving'}, not stress`}.` : ''}`;
}

/**
 * The fact pack. inputs = { raw (helixPodcastData.gatherInputs().raw), tr (traderReadFrom), scorecard (helix/scores/_summary.json or null), evidence (DESK_EVIDENCE),
 * release (flash: { key, ccy, ms, name }) }. Returns { kind, builtAt, date, facts: [{ id, seg, say, src, asOf }], concept, glossary: [terms], plan, sources, missing }.
 * Every number the episode may say is inside a fact's `say`, a full spoken sentence; the template speaks these sentences and the model may only rephrase them.
 */
export function buildFactPack({ kind = 'daily', nowMs, raw = {}, tr = null, scorecard = null, evidence = [], release = null, lookback = null, weekRanges = null, disputed = null, snap = null, stories = null } = {}) {
  if (!KINDS[kind]) throw new Error(`unknown kind ${kind}`);
  const facts = [], sources = new Map(), missing = [];
  // FACT CHECK (optional, js/terminal/helixFactCheckCore.js): a number a second source disputes never enters the pack, so the fact gate keeps it off the air
  const drop = podcastDropIds(disputed);
  const L = london(nowMs);
  // a fact that would trip the lint (an Evidence Book note quoting a banned word, a headline) is dropped and listed, so the template always passes the gate
  // `data` (optional) is the fact's machine-readable form: what js/jarvis/helixPodcastLookback.js forwardItems() stores, so the next weekly can check it (never parsed from prose)
  const push = (seg, id, say, src, asOf, data = null) => { if (drop.has(id)) { missing.push(`${id}: dropped (a second source disputes the number)`); return; } let s = clip(say, 600); if (!s) return; s = s.charAt(0).toUpperCase() + s.slice(1); if (lint(s).length) { missing.push(`${id}: dropped (${lint(s).map(x => x.rule).join(', ')})`); return; } facts.push({ id, seg, say: s, src, asOf: asOf ?? null, ...(data ? { data } : {}) }); if (src) sources.set(src, asOf ?? null); };
  const weekly = kind === 'weekly', flash = kind === 'flash';

  push('intro', 'date', `It is ${L.weekday} ${L.day} ${L.month}.`, 'clock', L.date);
  // THE RELEASE SNAPSHOT (flash; js/jarvis/releaseSnapCore.js): the print against expectations, then each market's move after it, measured when the flash is made. First in the release chapter.
  if (flash && snap?.ok) {
    if (snap.printLine) push('release', 'snap-print', snap.printLine, '/api/helix/release-snapshot (surprise store)', snap.at);
    if (snap.pricedLine) push('release', 'snap-priced', snap.pricedLine, '/api/helix/release-snapshot (the morning pricing, core cb-pricing)', snap.at);
    if (snap.oddsLine) push('release', 'snap-odds', snap.oddsLine, '/api/helix/release-snapshot (prediction-market odds, Kalshi via /api/event-odds)', snap.at);
    if (snap.shared) push('release', 'snap-shared', snap.shared, '/api/helix/release-snapshot (surprise store)', snap.at);
    for (const k of (snap.order ?? []).slice(0, 4)) if (snap.lines?.[k]) push('release', `snap-${k}`, snap.lines[k], '/api/helix/release-snapshot (OANDA 5-minute bars)', snap.at);
  }

  // LAST WEEK WE SAID (weekly): the previous episode's forward items checked against what happened (js/jarvis/helixPodcastLookback.js lookbackFacts; already spoken sentences)
  if (weekly) for (const f of (Array.isArray(lookback?.facts) ? lookback.facts : []).slice(0, 12)) { push('lookback', f.id, f.say, f.src, f.asOf ?? null); if (f.speaker && facts.at(-1)?.id === f.id) facts.at(-1).speaker = f.speaker; }

  // THE WEEK'S ARGUMENT (weekly; owner 2026-12-07): each morning's story from the desk run (js/jarvis/helixStoryCore.js, GET /api/helix/story?date=), argued over. The videos told
  // each story once on its morning; the podcast puts them side by side and tests them, so the two never say the same thing. stories = [{ date, story }] oldest first.
  if (weekly) for (const d of (Array.isArray(stories) ? stories : []).slice(-5)) {
    const s = d?.story, wd = d?.date ? new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : null;
    if (!s?.thesis?.headline || !wd) continue;
    const ear = t => String(t ?? '').replace(/\bshort gamma\b/gi, 'negative gamma').replace(/\blong gamma\b/gi, 'positive gamma');      // the podcast never says long or short (its lint)
    push('argument', `arg-${d.date}`, `On ${wd} morning the desk's story was: ${s.thesis.headline}. ${ear(s.thesis.say)}`, '/api/helix/story (the desk run, that morning)', d.date);
    if (s.against) push('argument', `arg-${d.date}-against`, `What would have shown ${wd}'s story wrong: ${ear(s.against)}`, '/api/helix/story', d.date);
  }

  // THE STORY (questions 1-3, 5, 7): the Trader's Read on the chain
  const idea = weekly ? tr?.stories?.byWin?.[5] ?? tr?.idea : tr?.idea;
  const winWord = weekly ? 'over the week' : tr?.win === 'live' ? 'since the last close' : 'over the last session';
  if (!flash && idea?.steps?.length >= 2) {
    const chain = idea.steps.map(s => `${nodeSay(s)} ${sayMove(s.text)}`).join(', then ');
    push('story', 'chain', `The clearest chain on the desk ${winWord}: ${chain}.`, '/api/fredhistory + /api/ohlc (the macro chain, js/traderRead.js)', L.date);
    const a = idea.steps[0], b = idea.steps[1];
    push('story', 'link', idea.broken
      ? `That link is broken: ${nodeSay(a)} moved, but ${nodeSay(b)} went the other way from the textbook, so the market is not passing it on the usual way.`
      : `That link is holding: ${nodeSay(b)} followed ${nodeSay(a)} the textbook way.`, 'the macro chain', L.date,
      a?.key && b?.key ? { kind: 'chain_watch', link: `${a.key}-${b.key}`, from: a.key, to: b.key, state: idea.broken ? 'broken' : 'holding', window: weekly ? 5 : tr?.win ?? 1 } : null);
    const q3 = /(\d+) of (\d+) testable links/.exec(idea.q?.find(q => q.n === 3)?.body ?? '');
    if (q3) push('story', 'agree', `Across the whole chain, ${q3[1]} of ${q3[2]} testable links are holding ${winWord}.`, 'the macro chain', L.date);
    const w = idea.weakest;
    push('story', 'weak', w === 'broken' ? `The weak link is that broken one, ${nodeSay(a)} to ${nodeSay(b)}.`
      : w === 'untested' ? 'The weak link is one the desk has no tested evidence behind, only the textbook.' : 'Its weakest link is holding, but only just past its noise band, so it is the easiest to undo.', 'the macro chain', L.date);
    const other = weekly ? [['month', tr?.stories?.byWin?.[20]], ['day', tr?.stories?.byWin?.[1]]] : [['week', tr?.stories?.byWin?.[5]], ['month', tr?.stories?.byWin?.[20]]];
    for (const [nm, x] of other) if (x?.steps?.length >= 2 && x.storyId !== idea.storyId) push('story', `other-${nm}`, `Over the ${nm}, the clearest chain was different: ${nodeSay(x.steps[0])} ${sayMove(x.steps[0].text)} to ${nodeSay(x.steps[1])} ${sayMove(x.steps[1].text)}.`, 'the macro chain', L.date);
  } else if (!flash) missing.push('story: the chain had nothing past its noise band');
  if (!flash && tr?.ft?.lead && tr.ft.verdict !== 'none') {
    const lead = `${nodeSay(tr.ft.lead)} ${sayMove(tr.ft.lead.text)}`;
    const say = tr.ft.verdict === 'quiet' ? `Stocks were quiet: ${lead}, inside their usual range, so there was no big stock move to check.`
      : tr.ft.verdict === 'followed' ? `${lead}, and ${tr.ft.moved} of ${tr.ft.of} currency and bond markets moved with it past their noise bands: other markets confirmed it.`
      : tr.ft.verdict === 'partial' ? `${lead}, but only one currency or bond market followed past its noise band: half a macro story.`
      : `${lead}, and no currency or bond market moved past its noise band with it. A rule of thumb traders use, untested here, reads that as positions being cut rather than news about the economy.`;
    push('story', 'follow', say.charAt(0).toUpperCase() + say.slice(1), 'the macro chain (follow-through check)', L.date);
  }
  const opposed = (tr?.clocks?.rows ?? []).filter(x => x.state === 'opposed').slice(0, 3);
  if (!flash && opposed.length) push('change', 'clocks', `${opposed.map(x => `${nodeSay(x)} (${sayMove(x.short)} in the near term, ${sayMove(x.long)} over the month)`).join('; ')}: pushed one way in the near term and the other way over the month. Two clocks pulling apart like that usually means the market has not settled which story wins.`, 'the macro chain (two clocks)', L.date);
  if (!flash && idea) {
    const fl = /\(±([\d.]+)(%|bp)\)/.exec(idea.q?.find(q => q.n === 8)?.body ?? '');
    const a = idea.steps?.[0], b = idea.steps?.[1];
    if (a && b) {
      const band = fl ? ` of about ${fl[2] === '%' ? pctWords(+fl[1]) : bpWords(+fl[1])}` : '';
      push('change', 'invalid', `If ${nodeSay(a)} slips back inside its noise band${band}, the story is over. ${idea.broken ? `If ${nodeSay(b)} starts to follow, the link has repaired itself.` : `If ${nodeSay(b)} stops moving with it, the link has broken.`}`, 'the macro chain', L.date);
    }
    push('change', 'scenarios', `Three ways it can go, with no odds attached: it carries on; it fades as ${a ? nodeSay(a) : 'the first market'} slips back; or, often the likeliest and least reported, nothing much happens and the idea goes quiet.`, 'the macro chain (scenarios)', L.date);
  }

  // NEWS (question 5): the wire's top stories, geopolitics, central-bank speakers
  const news = Array.isArray(raw.news?.items) ? raw.news.items : [];
  const since = nowMs - (weekly ? 7 : 1.5) * 864e5;
  const picks = news.filter(x => fin(x?.ms) && x.ms >= since && (x.tier <= 2 || ['geopolitics', 'central bank', 'data'].includes(x.topic)))
    .sort((a, b) => (a.tier ?? 9) - (b.tier ?? 9) || b.ms - a.ms);
  const seenT = new Set(); let nNews = 0;
  for (const x of picks) {
    const t = usableTitle(x.title); if (!t || seenT.has(t.toLowerCase())) continue; seenT.add(t.toLowerCase());
    const touched = (x.touches ?? []).map(c => (c === 'EQUITIES' ? 'stocks' : CCY_SAY[c] ?? c)).map(s => s.trim()).filter(Boolean);
    push(flash ? 'release' : 'news', `news-${nNews}`, `${x.topic === 'geopolitics' ? 'On the geopolitical wire' : x.topic === 'central bank' ? 'On the central-bank beat' : 'On the news wire'}, ${x.source ?? 'a source'} ran: "${t}"${touched.length ? `, a story touching ${touched.slice(0, 3).join(', ')}` : ''}.`, '/api/desk-news', new Date(x.ms).toISOString());
    if (++nNews >= (weekly ? 8 : flash ? 2 : 5)) break;
  }
  if (!nNews && !flash) missing.push('news: no usable top-tier headline');
  const g = raw.gpr;
  if (!flash && g?.ok && fin(g.level)) push('news', 'gpr', `The geopolitical risk index stands at ${earNum(g.level)}${g.trend ? `, and its trend is ${g.trend}` : ''}${fin(g.z) ? `, ${Math.abs(g.z) < 0.5 ? 'close to its usual level' : g.z > 0 ? 'above its usual level' : 'below its usual level'}` : ''}, as of ${isoDayWords(g.asOfDate) ?? 'its last reading'}.`, '/api/gpr', g.asOfDate ?? null);

  // HOW MARKETS REACTED (question 5): release reactions, the first half hour against the usual move
  const rr = raw.rr?.ok !== false ? raw.rr : null;
  const allRx = [...(rr?.live ?? []), ...(rr?.recent ?? [])].filter(x => fin(x?.ms));
  const seenRx = new Set();
  const rxWindow = flash ? 2 * 3600e3 : weekly ? 7 * 864e5 : 1.5 * 864e5;
  const relHit = flash && release ? allRx.filter(x => Math.abs(x.ms - release.ms) <= 10 * 60e3 && (!release.ccy || x.ccy === release.ccy || CTRY_CCY[x.country] === release.ccy)) : null;
  const rxRows = (relHit ?? allRx.filter(x => nowMs - x.ms <= rxWindow && x.ms <= nowMs)).sort((a, b) => b.ms - a.ms);
  let nRx = 0;
  for (const x of rxRows) {
    const k = `${x.event}|${x.ms}`; if (seenRx.has(k)) continue; seenRx.add(k);
    // the log also keeps a family-level copy of a print (no currency, raw units, or a composite score such as "Canada jobs report 0.44 vs 0"): when the calendar row for the
    // same country and minute is there, the copy is skipped, so a print is read once in its own units (6 Dec 2026 weekly read payrolls twice and a composite as a release)
    if (!x.ccy && allRx.some(y => y !== x && y.ccy && y.country === x.country && Math.abs(y.ms - x.ms) <= 10 * 60e3)) continue;
    const s = x.surprise ?? {}, when = london(x.ms);
    const head = `${CCY_NAME[x.ccy] ?? x.country ?? ''} ${x.event}`.trim();
    const vs = s.actual != null && s.estimate != null ? `came in at ${s.actual} against a consensus of ${s.estimate}` : 'printed';
    // size "in line" = a gap inside the usual run of surprises: "slightly above forecasts", never "a in line surprise" (6 Dec 2026 weekly)
    const dir = s.direction === 'in line' ? ', in line with forecasts' : s.direction ? (s.size === 'in line' ? `, slightly ${s.direction} forecasts` : `, ${s.direction} forecasts${s.size ? `, a ${s.size} surprise` : ''}`) : '';
    push(flash ? 'release' : 'news', `rx-${nRx}`, `${head}, on ${when.weekday} at ${when.hm} London time, ${vs}${dir}.`, '/api/release-reactions', x.at ?? null);
    const mk = (x.markets ?? []).filter(m => fin(m.m30)).sort((a, b) => Math.abs(b.m30) / (fin(b.usual30) && b.usual30 > 0 ? b.usual30 : 1) - Math.abs(a.m30) / (fin(a.usual30) && a.usual30 > 0 ? a.usual30 : 1)).slice(0, flash ? 4 : 2);
    if (mk.length) push(flash ? 'release' : 'news', `rx-${nRx}-m`, `In the half hour after: ${mk.map(m => `${m.label} ${upDown(m.m30)} ${m.unit === 'bp' ? bpWords(m.m30) : pctWords(m.m30)}${fin(m.usual30) && m.usual30 > 0 ? ` against a usual first half hour of about ${m.unit === 'bp' ? bpWords(m.usual30) : pctWords(m.usual30)}` : ''}`).join('; ')}.`, '/api/release-reactions', x.at ?? null);
    if (++nRx >= (weekly ? 6 : flash ? 1 : 3)) break;
  }
  if (flash && !nRx && !(snap?.ok && snap.order?.length)) missing.push('release: no measured reaction for the release yet');
  const sumAll = /ALL: (\d+) releases[^.]*\. 30 min: moved as expected (\d+)% of (\d+), priced in (\d+)% of (\d+) clear surprises/.exec(String(rr?.summaryText ?? ''));
  if (sumAll && (weekly || flash)) push(flash ? 'release' : 'news', 'rx-summary', `Across the ${sumAll[1]} releases on the desk's record, the first half hour moved the way past surprises suggest ${sumAll[2]} percent of the time, and in ${sumAll[4]} percent of ${sumAll[5]} clear surprises the move looked already priced in.`, '/api/release-reactions (summary)', raw.rr?.lastRun?.at ?? null);

  // WHAT IS PRICED (question 4): rates paths, implied vol, positioning. The path-* and m12-* facts read the core pricing store (cbFromCore, 2026-12-03).
  const cbv = cbFromCore(raw.core), banks = cbv?.banks ?? {};
  if (!cbv) missing.push('priced: the core central-bank pricing store (/api/core/cb-pricing) did not answer');
  const want = flash && release?.ccy ? [release.ccy, ...(release.ccy === 'USD' ? [] : ['USD'])] : weekly ? ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'] : ['USD', 'EUR', 'GBP', 'JPY'];
  for (const c of want) {
    const b = banks[c]; if (!b) continue;
    const m0 = b.path?.meetings?.[0];
    if (m0 && fin(m0.stepBp) && fin(m0.probMove)) {
      // a step under 2bp is no move priced (every priced bank has a path since the core switch, so the Fed, the RBA and the SNB can be near zero): said as such
      const flat = m0.direction === 'none' || Math.abs(m0.stepBp) < 2;
      push('priced', `path-${c}`, flat ? `For ${BANK[c]}'s meeting on ${isoDayWords(m0.date)}, futures price almost no change, putting the chance of a move at roughly ${earNum(m0.probMove * 100)} percent.`
        : `For ${BANK[c]}'s meeting on ${isoDayWords(m0.date)}, futures price about ${bpWords(Math.abs(m0.stepBp))} of ${m0.direction === 'cut' ? 'cutting' : 'hiking'}, and put the chance of a move at roughly ${earNum(m0.probMove * 100)} percent.`, `/api/core/cb-pricing (${clip(b.source, 60)})`, b.asOf ?? cbv.asOf ?? null,
        { kind: 'cb_meeting', ccy: c, date: String(m0.date).slice(0, 10), pricedBp: r((m0.direction === 'cut' ? -1 : 1) * Math.abs(m0.stepBp), 1), probMove: r(m0.probMove, 3), policy: fin(b.policy) ? +b.policy : null });
    }
    if (fin(b.m12?.bp)) push('priced', `m12-${c}`, `Over the next twelve months, ${c === 'USD' ? 'US' : CCY_NAME[c]} rate futures price about ${bpWords(b.m12.bp)} of ${b.m12.bp < 0 ? 'cuts' : 'hikes'} from today's policy rate${fin(b.policy) ? ` of ${rateNum(b.policy)} percent` : ''}.`, `/api/core/cb-pricing (${clip(b.source, 60)})`, b.asOf ?? cbv.asOf ?? null);
  }
  const fw = raw.fed?.ok ? raw.fed.windows?.[0] : null;
  if (fw && fin(fw.hike) && fin(fw.cut) && (!flash || release?.ccy === 'USD')) push('priced', 'fed-window', `Options on US short-rate futures put about ${earNum(fw.hike)} percent on the Fed's rate being higher by ${isoDayWords(fw.ref)}, and about ${earNum(fw.cut)} percent on lower, from a current range of ${String(raw.fed.currentRange ?? '').replace(/bps/g, ' basis points').replace(' - ', ' to ')}.`, '/api/fed-path (Atlanta Fed market probability tracker)', raw.fed.asOf ?? null,
    { kind: 'cb_meeting', ccy: 'USD', date: String(fw.ref).slice(0, 10), probHike: r(fw.hike, 1), probCut: r(fw.cut, 1), policy: fin(banks.USD?.policy) ? +banks.USD.policy : null });
  const vixS = raw.fred?.vix, vixL = Array.isArray(vixS) ? vixS.at(-1) : null;
  if (vixL && fin(vixL.value) && !flash) push('priced', 'vix', `The VIX, the implied volatility of the S&P 500 over the next month, closed at ${earNum(vixL.value)} on ${isoDayWords(vixL.date)}.`, '/api/fredhistory (VIXCLS)', vixL.date);
  const mv = raw.extra?.series?.move, mvL = Array.isArray(mv) ? mv.at(-1) : null;
  if (mvL && fin(mvL.value) && weekly) push('priced', 'move', `The MOVE index, the same idea for US Treasury bonds, was ${earNum(mvL.value)} on ${isoDayWords(mvL.date)}.`, '/api/chain-extra (MOVE)', mvL.date);
  const us = (raw.g10?.rows ?? []).find(x => x.ccy === 'USD');
  if (us?.short && fin(us.short.value) && !flash) push('priced', 'us2y', `The US two-year yield is ${rateNum(us.short.value)} percent${fin(us.short.chg20bp) ? `, ${upDown(us.short.chg20bp)} ${bpWords(us.short.chg20bp)} over 20 days` : ''}; the ten-year is ${rateNum(us.long?.value)} percent${fin(us.long?.chg20bp) ? `, ${upDown(us.long.chg20bp)} ${bpWords(us.long.chg20bp)}` : ''}.`, `/api/g10-rates (${clip(us.src, 50)})`, us.short.date ?? null);
  const ry = (raw.real?.rows ?? []).find(x => x.id === 'US_REAL_10Y');
  if (ry && fin(ry.value) && !flash) push('priced', 'real10', `The US ten-year real yield is ${rateNum(ry.value)} percent${fin(ry.chg5dBp) ? `, ${upDown(ry.chg5dBp)} ${bpWords(ry.chg5dBp)} over five sessions` : ''}.`, `/api/real-yields (${clip(ry.source, 30)})`, ry.date ?? null);
  const cot = raw.cot?.ok !== false ? raw.cot : null;
  const crowded = Object.entries(cot?.instruments ?? {}).filter(([, v]) => v && v.crowd).slice(0, 4);
  if (crowded.length && !flash) push('priced', 'crowd', `In the latest CFTC report, for the week to ${isoDayWords(cot.reportDate)}, speculators are crowded in ${crowded.map(([k, v]) => `${PAIR_SAY[k] ?? k}, positioned for it to go ${v.crowd > 0 ? 'higher' : 'lower'}`).join('; ')}. That says who would have to act if they were wrong, not which way price goes.`, '/api/cot-state', cot.reportDate ?? null,
    { kind: 'crowding', markets: crowded.map(([k, v]) => ({ key: k, crowd: v.crowd > 0 ? 1 : -1 })) });
  else if (cot && !flash) push('priced', 'crowd', `Nothing is crowded in the latest CFTC report, for the week to ${isoDayWords(cot.reportDate)}.`, '/api/cot-state', cot.reportDate ?? null);
  // A NUMBER NEVER TRAVELS ALONE (2026-12-19): the dollar plumbing as the core reads it (five steps, /api/funding-read `plumbing`) and US high-yield credit with
  // the desk's stress line (/api/credit-board). Before this the podcast heard credit only through the chain's spreads and funding only as SOFR against IORB.
  if (!flash) push('priced', 'plumbing', plumbingSay(raw.funding), '/api/funding-read (the plumbing read, js/fundingRead.js)', raw.funding?.plumbing?.asOf ?? null);
  if (!flash) push('priced', 'credit', creditSay(raw.credit), '/api/credit-board (US high yield, the 450bp stress line)', raw.credit?.rows?.find(r => r.id === 'BAMLH0A0HYM2')?.asOf ?? null);

  // WHAT IS COMING UP (question 6): the calendar, why it matters, the usual first half hour, the tested base rates with grades
  const evs = (Array.isArray(raw.events) ? raw.events : raw.events?.events ?? []).map(e => ({ ...e, ms: fin(+e?.ms) ? +e.ms : Date.parse(String(e?.time ?? '').replace(' ', 'T') + 'Z') }))
    .filter(e => fin(e.ms) && e.ms > nowMs && e.ms <= nowMs + (weekly ? 7 : flash ? 1 : 1.6) * 864e5 && String(e.impact).toLowerCase() === 'high');
  const grouped = new Map();
  for (const e of evs.sort((a, b) => a.ms - b.ms)) { const k = `${e.country}|${e.ms}`; const x = grouped.get(k); if (x) x.rows.push(e); else grouped.set(k, { country: e.country, ms: e.ms, rows: [e] }); }
  const fams = new Set(); let nUp = 0;
  for (const gr of [...grouped.values()].slice(0, weekly ? 8 : 4)) {
    // a speech, testimony, press conference or minutes is not the decision: it takes no family, so it never gets the rate-decision note or the decision's usual move
    // (6 Dec 2026: "Hernandez de Cos Speaks is the European Central Bank's interest-rate decision")
    const famRow = gr.rows.find(e => !SPEECH_RE.test(String(e.event ?? '')) && familyOf(e.event, e.country)), main = famRow ?? gr.rows[0], when = london(gr.ms), fam = famRow ? familyOf(famRow.event, famRow.country) : null;
    const names = gr.rows.slice(0, 3).map(e => `${e.event}${e.estimate ? `, forecast ${e.estimate}` : ''}${e.prev ? `, last time ${e.prev}` : ''}`).join('; ');
    push('upcoming', `up-${nUp}`, `${when.weekday} ${when.day} ${when.month} at ${when.hm} London time: ${CCY_NAME[CTRY_CCY[gr.country]] ?? gr.country} ${names}.`, '/api/events (ForexFactory)', new Date(gr.ms).toISOString(),
      { kind: 'release_priced', country: gr.country, ccy: CTRY_CCY[gr.country] ?? null, ms: gr.ms, family: fam, rows: gr.rows.slice(0, 3).map(e => ({ event: clip(e.event, 80), forecast: e.estimate ? clip(e.estimate, 20) : null, prev: e.prev ? clip(e.prev, 20) : null })) });
    if (fam && WHY_FAMILY[fam] && !fams.has(fam)) {
      push('upcoming', `why-${fam}`, `Why it matters: ${main.event.replace(/\s*\(.*\)$/, '')} is ${WHY_FAMILY[fam]}.`, 'desk notes (js/jarvis/helixPodcastCore.js WHY_FAMILY)', null);
      const past = allRx.filter(x => x.family === fam);
      const byMk = {};
      for (const x of past) for (const m of x.markets ?? []) if (fin(m.m30)) (byMk[m.label] ??= { unit: m.unit, v: [] }).v.push(Math.abs(m.m30));
      const top = Object.entries(byMk).filter(([, o]) => o.v.length >= 3).map(([k, o]) => [k, o.unit, median(o.v), o.v.length]).sort((a, b) => b[3] - a[3]).slice(0, 2);
      if (top.length) push('upcoming', `usual-${fam}`, `On the desk's record of the last ${past.length} of these, the typical first half hour moved ${top.map(([k, u, v]) => `${k} about ${u === 'bp' ? bpWords(v) : pctWords(v)}, either way`).join(', and ')}. That is a description of past prints, a base rate, not a prediction.`, '/api/release-reactions (history by family)', null,
        { kind: 'release_reaction_base', family: fam, country: gr.country, ms: gr.ms, markets: top.map(([k, u, v, n]) => ({ market: k, unit: u, usualMove: r(v, 4), n })) });
      fams.add(fam);
    }
    nUp++;
  }
  // the usual WEEKLY range (weekly only): each market's median high-to-low week over the previous six months (js/jarvis/helixPodcastLookback.js weeklyRanges, point-in-time)
  const wr = weekly && Array.isArray(weekRanges) ? weekRanges.filter(x => x && fin(x.typicalRangePct) && x.typicalRangePct > 0).slice(0, 5) : [];
  if (wr.length) push('upcoming', 'week-ranges', `For size, not direction: over the last ${Math.min(...wr.map(x => x.weeks))} weeks, an ordinary week's high-to-low range has been about ${wr.map(x => `${pctWords(x.typicalRangePct)} for ${x.say}`).join(', ').replace(/, ([^,]+)$/, ', and $1')}. That is a description of past weeks, a base rate, not a prediction.`, '/api/ohlc (daily bars, median weekly range)', L.date,
    { kind: 'weekly_range', from: wr[0].from, to: wr[0].to, markets: wr.map(x => ({ market: x.key, say: x.say, typicalRangePct: x.typicalRangePct, weeks: x.weeks })) });
  if (!nUp && !flash) push('upcoming', 'none', `There is no high-impact release on the calendar ${weekly ? 'this coming week' : 'in the next day or so'}.`, '/api/events (ForexFactory)', L.date);
  const rates = [];
  for (const [id, b] of Object.entries(BASE_RATES)) {
    if (b.families && ![...fams].some(f => b.families.includes(f)) && !(flash && release?.ccy === 'USD')) continue;
    if (!b.families && !fams.size && !flash) continue;
    const e = evidenceOf(evidence, id); if (!e) continue;
    rates.push(id); push(flash ? 'release' : 'upcoming', `base-${id}`, `${b.say} ${gradeLine(e)}.`, `js/deskEvidence.js (${id}, ${e.date})`, e.date);
  }

  // THE IDEA (education): one concept, its evidence and grade, a Theory Lab lesson, and a way traders think about it
  let concept = null;
  if (!flash) {
    const c = conceptFor(L.date, kind), e = c.evidence ? evidenceOf(evidence, c.evidence) : null;
    concept = { id: c.id, title: c.title, lesson: c.lesson ? `theory-lab/lessons/${c.lesson}.html` : null, terms: c.terms, pattern: c.pattern ?? null, evidence: e ? { id: e.id, verdict: e.verdict, date: e.date } : null };
    push('concept', 'concept-title', `Today's idea: ${c.title}.`, 'desk notes', null);
    c.lines.forEach((l, i) => push('concept', `concept-${i}`, l, c.evidence ? `js/deskEvidence.js (${c.evidence})` : 'desk notes', e?.date ?? null));
    if (e) push('concept', 'concept-grade', `The desk tested the claim that ${claimSay(e, 280).replace(/^./, c => c.toLowerCase())}. ${gradeLine(e)}.`, `js/deskEvidence.js (${e.id})`, e.date);
    else push('concept', 'concept-grade', 'This one is explanation, not a tested result: there is no Evidence Book entry behind it.', 'js/deskEvidence.js', null);
    if (c.pattern) push('concept', 'concept-pattern', `There is a way traders think about this, which the hosts of The Macro Trading Floor call "${c.pattern.name}": ${c.pattern.plain}. It is a way of thinking, not a tested signal; none of their patterns is tested in the desk's Evidence Book.`, 'education/podcast_transcripts/HOW_THEY_THINK.md', null,
      { kind: 'pattern_watch', patternId: c.pattern.code, name: c.pattern.name, label: 'untested' });
    if (c.lesson) push('concept', 'concept-lesson', 'There is a Theory Lab lesson on this for anyone who wants to go deeper.', `theory-lab/lessons/${c.lesson}.html`, null);
  }

  // HOW DID HELIX DO: the scorecard, honestly, when there is one
  const sc = scorecard?.all;
  if (!flash && sc && sc.n > 0 && fin(sc.rate)) {
    push('scorecard', 'score-all', `Over ${scorecard.nDays ?? 'the'} scored days, what Helix described in the morning still described the day by the close ${sc.hits} times out of ${sc.n}, about ${earNum(sc.rate * 100)} percent${fin(sc.lo) && fin(sc.hi) ? `, with a plausible range of ${earNum(sc.lo * 100)} to ${earNum(sc.hi * 100)} percent` : ''}.`, 'R2 helix/scores/_summary.json', scorecard.to ?? null);
    const ks = Object.values(scorecard.kinds ?? {}).filter(k => k?.n >= 3 && fin(k.rate)).sort((a, b) => b.rate - a.rate);
    if (ks.length >= 2) push('scorecard', 'score-kinds', `The best kind of claim was "${ks[0].label}", right ${ks[0].hits} of ${ks[0].n}; the weakest was "${ks.at(-1).label}", right ${ks.at(-1).hits} of ${ks.at(-1).n}. This is calibration of descriptions, not a trading record.`, 'R2 helix/scores/_summary.json', scorecard.to ?? null);
  } else if (!flash) missing.push('scorecard: no scored days yet');

  // WHAT THE DESK LEARNED (weekly only, 2026-12-13): the studies banked in the Evidence Book in the last seven days, each with its own verdict word (js/evidenceWeek.js)
  if (weekly) {
    const w = evidenceWeek(evidence, { until: L.date, days: 7 });
    weekSay(w, { max: 4 }).forEach((line, i) => push('research', `ev-week-${i}`, line, w.n ? `js/deskEvidence.js (${w.entries.slice(0, 4).map(e => e.id).join(', ')})` : 'js/deskEvidence.js', w.to));
  }

  // FLASH: what printed
  if (flash && release) push('intro', 'release-name', `This is a release flash on ${CCY_NAME[release.ccy] ?? release.ccy ?? ''} ${clip(release.name, 80)}, which printed at ${london(release.ms).hm} London time.`.replace(/\s+/g, ' '), '/api/helix/special-due', new Date(release.ms).toISOString());

  push('signoff', 'signoff', SIGNOFF, 'house rule', null);
  const terms = new Set(['basis point', 'noise band', 'priced in', ...(concept?.terms ?? [])]);
  if (facts.some(f => /real yield/.test(f.say))) terms.add('real yield');
  if (facts.some(f => /VIX/.test(f.say))) terms.add('the VIX');
  if (facts.some(f => /CFTC/.test(f.say))) { terms.add('CFTC report'); terms.add('crowded'); }
  if (facts.some(f => /geopolitical risk index/.test(f.say))) terms.add('geopolitical risk index');
  if (facts.some(f => /consensus/.test(f.say))) terms.add('consensus');
  if (facts.some(f => /Evidence Book/.test(f.say))) terms.add('Evidence Book');
  for (const t of termsIn(facts.map(f => f.say).join(' '))) if (GLOSSARY[t].match) terms.add(t);   // the term bank's additions (2026-12-21)
  const glossary = [...terms].map(glossEntry).filter(Boolean);
  return { kind, title: KINDS[kind], builtAt: new Date(nowMs).toISOString(), date: L.date, dayWords: `${L.weekday} ${L.day} ${L.month}`, plan: PLAN[kind], facts, concept, glossary, baseRates: rates,
    release: release ? { key: release.key ?? null, ccy: release.ccy ?? null, name: clip(release.name, 80), at: fin(release.ms) ? new Date(release.ms).toISOString() : null } : null,
    sources: [...sources].map(([src, asOf]) => ({ src, asOf })), missing,
    allow: glossary.map(glossAllow) };
}

// ── the template dialogue (no model): the fact sentences, the glossary, and connective lines with no numbers in them ──
const ASK = {
  research: ['And what did the desk itself learn this week, from its own tests?'],
  story: ['So where do we start today?', 'Hang on, why does that matter?'],
  link: ['Hang on, why does that matter?', 'And what does that tell us?'],
  news: ['What was on the wire?', 'And how did markets actually take it?'],
  priced: ['So what does the market already believe?', 'And positioning? Who is already on which side?'],
  upcoming: ['What is coming up that could force the issue?', 'And what usually happens around it?'],
  lookback: ['Before the new week: last week we said a few things about the week ahead. Did they hold?'],
  concept: ['Time for the idea. What are we explaining today?'],
  scorecard: ['And the honest bit: how did Helix do?'],
  change: ['So what would change the picture?'],
  release: ['What printed, and how did markets take it?'],
};
const EXEMPLAR_REPLY = {
  link: 'Because price is the referee. When the cause moves and the effect does not follow, the market is telling you it is trading a different story.',
  news: 'The reaction matters more than the headline. A big story that moves nothing is often already priced in.',
  priced: 'This is the market putting money where its mouth is. It is what is priced, not what anyone thinks will happen.',
  upcoming: 'The calendar is where a story meets the data. These are the moments that can confirm it or break it.',
  change: 'Every story needs a line that would prove it wrong. Here is ours.',
};
/** A two-voice script from the fact pack alone. Returns [{ speaker, text, chapter }]. */
export function templateDialogue(pack) {
  const out = [], said = new Set();
  const say = (speaker, text, seg) => { const t = clip(text, 1200); if (t) out.push({ speaker, text: t, chapter: CHAPTERS[seg] ?? seg }); };
  const explain = (term, seg) => {
    const g = GLOSSARY[term]; if (!g || said.has(term)) return; said.add(term);
    const q = ['Quick one for anyone learning: what does "%s" mean?', 'Hang on, "%s". Explain that for me.', 'Before we go on, what is meant by "%s"?'][said.size % 3];
    say('HOST', q.replace('%s', term.replace(/^the /i, '')), seg);
    say('ANALYST', `It is ${g.plain}. Why it matters: ${g.why}.`, seg);
  };
  const by = seg => pack.facts.filter(f => f.seg === seg);
  const flash = pack.kind === 'flash';
  const date = pack.facts.find(f => f.id === 'date');
  say('HOST', `Welcome to the H.E.L.I.X. podcast, the ${pack.kind === 'weekly' ? 'weekly deep dive' : flash ? 'release flash' : SHOW_KINDS.has(pack.kind) ? KINDS[pack.kind] : 'daily briefing'} built for the ear. ${date?.say ?? ''}`, 'intro');
  const rel = pack.facts.find(f => f.id === 'release-name'); if (rel) say('HOST', rel.say, 'intro');
  say('ANALYST', flash ? 'A quick one: what printed, how markets took it, and what is priced now.'
    : `We will go through ${by('lookback').length ? 'what we said last week and whether it held, then ' : ''}what happened and why, the news and how markets actually reacted, what is coming up and what is priced, one idea explained properly, and how our own descriptions scored.`, 'intro');
  for (const seg of pack.plan) {
    if (seg === 'intro' || seg === 'signoff') continue;
    const fs = by(seg); if (!fs.length) continue;
    const asks = ASK[seg] ?? [], short = seg === 'lookback' && fs.some(f => f.id === 'lb-normally');      // nothing scorable yet: one short exchange
    if (asks[0] && !short) say('HOST', asks[0], seg);
    fs.forEach((f, i) => {
      // the analyst carries the mechanism, the host carries the narrative and pushes back; alternate within a segment
      const who = f.speaker ?? (seg === 'concept' ? (i % 3 === 2 ? 'HOST' : 'ANALYST') : (i % 2 === 0 ? 'ANALYST' : 'HOST'));
      say(who, f.say, seg);
      if (seg === 'story' && f.id === 'link') { say('HOST', asks[1] ?? 'And why?', seg); say('ANALYST', EXEMPLAR_REPLY.link, seg); explain('noise band', seg); }
      if (seg === 'priced' && i === 0) { explain('basis point', seg); explain('rates path', seg); say('ANALYST', EXEMPLAR_REPLY.priced, seg); }
      if (seg === 'priced' && f.id === 'vix') explain('the VIX', seg);
      if (seg === 'priced' && f.id === 'real10') explain('real yield', seg);
      if (seg === 'priced' && f.id === 'crowd') { explain('CFTC report', seg); explain('crowded', seg); }
      if (seg === 'news' && f.id === 'gpr') explain('geopolitical risk index', seg);
      if ((seg === 'news' || seg === 'release') && /^rx-\d+$/.test(f.id)) explain('consensus', seg);
      if ((seg === 'news' || seg === 'release') && /^rx-\d+-m$/.test(f.id) && !said.has('reaction')) { said.add('reaction'); say('HOST', asks[1] ?? 'And how did markets take it?', seg); say('ANALYST', EXEMPLAR_REPLY.news, seg); }
      if (seg === 'upcoming' && i === 0 && f.id !== 'none') { say('HOST', asks[1], seg); say('ANALYST', EXEMPLAR_REPLY.upcoming, seg); }
      if (seg === 'upcoming' && /^base-/.test(f.id)) explain('base rate', seg);
      if (seg === 'concept' && f.id === 'concept-title') for (const t of pack.concept?.terms ?? []) explain(t, seg);
      if (seg === 'concept' && f.id === 'concept-grade') explain('Evidence Book', seg);
    });
    if (seg === 'change') say('HOST', 'So the line to watch is clear, and none of it says which way anything goes next.', seg);
    if (seg === 'lookback' && !short) say('HOST', 'Misses count as much as hits. Saying them plainly is how you learn what a way of framing the week is actually worth.', seg);
  }
  say('HOST', `That is the H.E.L.I.X. podcast for ${pack.dayWords ?? 'today'}. ${SIGNOFF}`, 'signoff');
  say('ANALYST', 'Thanks for listening.', 'signoff');
  return out;
}

/** The chapters of a script: [{ title, index }] in order (index = the first line of the chapter). */
export function chaptersOf(segments) {
  const out = [];
  (segments ?? []).forEach((s, i) => { const t = s?.chapter || 'Episode'; if (!out.length || out.at(-1).title !== t) out.push({ title: t, index: i }); });
  return out;
}

// ── the ONE model call ──
// Paraphrased style exemplars (not quotes): the narrative voice and the "but why?" voice, a chain said link by link, jargon explained the first time.
export const STYLE_EXEMPLARS = [
  { speaker: 'HOST', text: 'So the data was good and the currency fell anyway. That is odd, isn’t it?' },
  { speaker: 'ANALYST', text: 'It is, and the oddness is the information. When clear news will not move price, traders read it as already priced in: the market had moved before the number arrived.' },
  { speaker: 'ANALYST', text: 'Take it link by link. Oil fell. That usually pulls inflation expectations down. Today they went up instead, so that link is broken.' },
  { speaker: 'HOST', text: 'Hang on. Before we go further, what is a basis point?' },
  { speaker: 'ANALYST', text: 'One hundredth of a percentage point. Rates move in small steps, and that is how the market counts them.' },
  { speaker: 'HOST', text: 'Is that something we have tested, or just a story?' },
  { speaker: 'ANALYST', text: 'It is a way traders think about it. The desk has not tested it, so treat it as a lens, not a signal.' },
  // the gold episode of 8 Dec 2026 (owner, 9 Dec: "the banter, the back and forth, the better quality scripts... the process I want all podcasts to follow"),
  // paraphrased and without its numbers: a hook, a learner's interruption, an everyday analogy, an explanation shared, and a short exchange of reactions
  { speaker: 'SOPHIE', text: 'Here’s the odd thing about today. The news was good, and the currency fell anyway.' },
  { speaker: 'TOM', text: 'Which is where we’re starting. Because it’s not the headline that matters, it’s what was already in the price. And this is the bit people skip, so let me do it properly.' },
  { speaker: 'SOPHIE', text: 'Sorry, already in the price means what, exactly?' },
  { speaker: 'TOM', text: 'Think of a sale everyone knew about for weeks. By the time the doors open, the queue has done the buying. The news arriving is the doors opening.' },
  { speaker: 'HANNAH', text: 'And the central bank knew that too. Which is why the words in the statement mattered more than the decision itself.' },
  { speaker: 'SOPHIE', text: 'Go on then. Which words?' },
  { speaker: 'TOM', text: 'To be fair, plenty of people read it the same way at the time.' },
  { speaker: 'HANNAH', text: 'To be fair, it still didn’t hold.' },
  { speaker: 'SOPHIE', text: 'Harsh.' },
  { speaker: 'HANNAH', text: 'Accurate, though.' },
];
// THE STORYTELLING BRIEF (owner, 9 Dec 2026): every episode is written the way the gold episode was: a conversation with a thread, not a briefing read in turns.
export const STORY_RULES = [
  'This is a conversation between presenters who know and like each other, not a briefing read out in turns. Write it the way a good radio show sounds.',
  'Open with a hook: one or two lines on the oddest or most interesting thing in today\'s facts, before the welcome. Then build the episode round a thread: pick the two or three facts that matter most and tell them as a story with a beginning, a turn and a point. Never walk through the markets one by one reading numbers ("And gold? Gold rose... The equities? The Nasdaq..."); mention the rest together in a sentence, and drop numbers that add nothing.',
  'Explain things the way you would to a clever friend over coffee: an everyday analogy (a savings account, prices in the shops, a queue at a sale), a "say you..." example, the mechanism said as plain cause and effect. General explanations of how markets and institutions work need no fact, but never add a number, date, name, quote or historical event that is not in the fact pack.',
  'Give each presenter a personality and let them talk to each other: one plays the learner and asks what the listener is thinking ("Sorry, X is what, exactly?", "Go on then."), one pushes back, one jokes now and then. Interruptions, a presenter finishing another\'s thought, gentle teasing, short reactions on their own line ("Harsh." "Accurate, though." "Wait, really?"). Roughly one line in four is a short reaction or question, not an explanation.',
  'Vary the rhythm: short lines and longer ones, no two lines in a row built the same way, no stock phrase said twice. Say grades and base rates in a sentence a person would say, still with the grade word.',
].join('\n');
export const SYSTEM_RULES = [
  'You write the script of H.E.L.I.X., an audio-first markets programme for a learner, presented by a small cast (named in the prompt with their roles). The host drives the narrative and pushes back ("but why?", "hang on, what does that mean?"); the others explain the mechanism, cause to effect, link by link, out loud, each from their own angle, and talk to each other, not only to the host. Presenters may use each other\'s first names now and then.',
  'British English. Written for the ear: short sentences, one idea per sentence, numbers rounded the way a person says them ("about 22 basis points", "roughly 88 percent"). Write numbers as digits.',
  'Use ONLY numbers that appear in the fact pack sentences. Never invent a number, date, time, event, name, quote or headline. If a fact is not in the pack, do not say it.',
  'Description and education only. Never give advice or a trade call. Never use the words long, short, buy, sell, target, should, recommend, sizing or leverage, never "we expect", "I expect" or "you could / need to" (curve words like "the long end" and "short-dated", and "inflation target", are allowed). Never say what price will do or what you expect. Forward-looking content only as scenarios with no odds, and the base rates the pack gives, always with their Evidence Book grade.',
  'Explain every piece of jargon in plain English the first time it appears, with a short "why this matters" for a learner, using the glossary given. A term the glossary does not cover (the name of a system, a test or a statistic) is said in plain words a newcomer would follow, or left out: never read out an internal name, a version label or a statistic\'s name as if the listener knows it. A desk test is told as what was asked and what was found, in one or two plain sentences, with its grade.',
  'Follow the reasoning spine of the eight questions: the story, what it rests on (the weak link), whether the data agrees now, what the market already prices and how it is positioned, how price reacted to news, what is on the calendar, the horizon, and what would change the picture. For us "expression" means how the market is pricing and positioned, never what to do.',
  'A named way of thinking from The Macro Trading Floor may be used only as "a way traders think about this", and you must say it is not a tested signal here.',
  'The chapter "Last week we said…" (weekly) checks what the previous episode said against what happened: say every miss as plainly as every hit, keep each outcome word (held, did not hold, not yet, could not check) as the fact gives it, and frame any trader pattern as one anecdote, not a test.',
  "The chapter \"The week's argument\" (weekly) takes each morning's story in turn: GRAHAM (or the host, when GRAHAM is not in the cast) argues against it using its \"what would have shown it wrong\" line and the week's facts; TOM or HANNAH defends it or concedes. Say plainly when a story did not survive the week. Never say what comes next.",
  STORY_RULES,
  // owner 2026-12-12, the same voice as the Letter and the programmes: humanise the analysis, never hype it
  'MAKE IT HUMAN: the warmth comes from people, stakes and how markets work, never from big verbs. Say who was on which side when the facts show it (speculators crowded into one bet, bond investors asking more to lend); what people expected against what happened; and, where true, one plain line on why a normal listener might care (petrol, mortgages, savings rates, holiday money). Size words follow the measured size against usual: no "exploded", "soared", "plunged", "crashed" or "skyrocketed". Timing is not proof: never say news caused or triggered a price move; say it "came straight after" or "the market took it as". Admit when nobody has a tidy explanation.',
  'Do not write a sign-off; the programme adds its own.',
  'Reply with JSON only: {"segments":[{"chapter":"<one of the chapter titles given>","speaker":"<one of the cast names given>","text":"..."}]}.',
].join('\n');
/** { system, prompt, maxTokens } for the dialogue call. violations: the gate's list from a first try (the one retry). */
export function dialoguePrompt(pack, violations = null) {
  const [lo, hi] = WORDS[pack.kind] ?? WORDS.daily;
  const chapters = pack.plan.filter(s => s !== 'signoff').map(s => CHAPTERS[s]);
  const facts = pack.facts.filter(f => f.seg !== 'signoff').map(f => ({ chapter: CHAPTERS[f.seg] ?? f.seg, say: f.say, src: f.src, asOf: f.asOf }));
  const prompt = [
    `Programme: the ${KINDS[pack.kind]} episode${pack.topic?.title ? ` on ${pack.topic.title}` : ''} for ${pack.dayWords}. Length: ${lo} to ${hi} spoken words in total.`,
    ...(Array.isArray(pack.brief) ? pack.brief : []),
    `Chapters, in this order (skip one only if it has no facts): ${chapters.join(' | ')}.`,
    castLine(pack.kind),
    'Style exemplars (the register, not content to copy):', ...STYLE_EXEMPLARS.map(e => `${inCast(pack.kind, seatOf(e.speaker))}: ${e.text}`),
    'Glossary (explain each the first time it is used):', ...pack.glossary.map(g => { const t = TEACH[g.term] ?? {}, like = g.like ?? t.like, ask = g.ask ?? t.ask; return `- ${g.term}: ${g.plain}. Why it matters: ${g.why}.${like ? ` Everyday comparison: ${like}.` : ''}${ask ? ` A learner might ask: "${ask}"` : ''}`; }),
    pack.glossary.length ? 'TEACHING MOMENTS: pick at most 3 glossary terms that matter most to this episode\'s story. For each, the host stops and asks what it means, in their own words, and another presenter answers with the plain meaning and the everyday comparison, then the story carries on. Explain every other term in one plain clause as it comes up, without stopping.' : '',
    // 21 Dec 2026: every term was "known", none was explained, and a new listener was lost on basis points. Known terms still get a few words of reminder, now required.
    pack.known?.length ? `ALREADY EXPLAINED in recent episodes, so no full explanation and no teaching moment, but a new listener may be here: the first time each is used, add a reminder of a few plain words ("the VIX, the fear gauge,", "basis points, hundredths of a percent,"). The terms and what they mean: ${pack.known.map(t => `${t}: ${GLOSSARY[t]?.plain ?? ''}`).join('; ')}.` : '',
    pack.concept ? `Today's idea: ${pack.concept.title}${pack.concept.pattern ? `; the way of thinking: "${pack.concept.pattern.name}"` : ''}.` : '',
    'FACT PACK (every number you may say is in these sentences):', JSON.stringify(facts),
    violations?.length ? `Your previous script failed the fact gate. Fix every one of these and change nothing else: ${JSON.stringify(violations.slice(0, 30))}` : '',
  ].filter(Boolean).join('\n');
  return { system: SYSTEM_RULES, prompt, maxTokens: pack.kind === 'weekly' ? 32000 : pack.kind === 'flash' || pack.kind === 'preview' ? 12000 : SHOW_KINDS.has(pack.kind) ? 24000 : 16000 };   // generous: billed per token used, and a cut-off reply means the template.
  // 13 Dec 2026: Opus's thinking counts against this cap; the weekly (3,000-3,700 words) hit 16,000 twice and went out on the template. 32,000 is the router's ceiling.
}

/** The model's reply as script lines. Accepts the JSON contract or "HOST: ..." lines. Returns [{ speaker, text, chapter }] (at most 400 lines). */
export function parseDialogue(reply, parseJson = null) {
  const text = typeof reply === 'string' ? reply : reply?.text ?? '';
  let j = null;
  if (reply && typeof reply === 'object' && Array.isArray(reply.segments)) j = reply;
  if (!j) { try { j = parseJson ? parseJson(text) : JSON.parse(String(text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { j = null; } }
  const norm = c => String(c ?? '').replace(/…|\.\.\./g, '').trim().toLowerCase();
  const known = new Map(Object.values(CHAPTERS).map(c => [norm(c), c]));
  let chapter = CHAPTERS.intro;
  const fix = (sp, t, ch) => { const speaker = String(sp ?? '').trim().toUpperCase(); if (ch && known.has(norm(ch))) chapter = known.get(norm(ch)); const tx = clip(t, 1200); return SPEAKERS.includes(speaker) && tx ? { speaker, text: tx, chapter } : null; };
  if (Array.isArray(j?.segments)) return j.segments.map(s => fix(s?.speaker, s?.text, s?.chapter)).filter(Boolean).slice(0, 400);
  return String(text).split(/\r?\n/).map(l => /^\s*\**(HOST|ANALYST|SOPHIE|TOM|HANNAH|GRAHAM)\**\s*:\s*(.+)$/i.exec(l)).filter(Boolean).map(m => fix(m[1], m[2])).filter(Boolean).slice(0, 400);
}
const withSignoff = (segs, pack) => [...segs.filter(s => s.chapter !== CHAPTERS.signoff), ...templateDialogue(pack).filter(s => s.chapter === CHAPTERS.signoff)];

/**
 * The REPAIR (owner, 29 Nov 2026: the model's weekly failed the gate on five words — "should", "we expect", "recommendation", "sizing" — and the whole conversational script
 * was thrown away for the template). Only removes, never writes: in each failing line, every sentence that itself fails (a banned phrase or a number not in the pack) is
 * dropped; a line left empty is dropped. Shape failures (a voice missing, a cut-off reply) are never repaired. Kept only when the repaired script passes the whole gate
 * and keeps at least 85% of its words with at most 14 sentences dropped. Returns { segs, gate, dropped } or null.
 */
export function repairScript(segs, pack, gate) {
  if (!gate || gate.ok || gate.violations.some(v => v.type === 'shape')) return null;
  const allowed = allowedFrom(pack), bad = new Set(gate.violations.map(v => v.line));
  const sentenceOk = t => !lint(t).length && numbersIn(t).every(n => matchNumber(n, allowed));
  let dropped = 0;
  const out = [];
  segs.forEach((s, i) => {
    if (!bad.has(i)) { out.push(s); return; }
    const parts = String(s.text).match(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g) ?? [String(s.text)];
    const keep = parts.filter(p => { const ok = sentenceOk(p); if (!ok && p.trim()) dropped++; return ok; }).join('').trim();
    if (clip(keep, 10) && /[a-z]{3}/i.test(keep)) out.push({ ...s, text: keep });
  });
  // judged on the model's own lines (the sign-off is the programme's): a real script of at least 12 lines, 85% of its words kept
  const own = a => a.filter(s => s.chapter !== CHAPTERS.signoff), before = wordCount(own(segs)), after = wordCount(own(out)), g = factGate(out, pack);
  if (!g.ok || dropped > 14 || own(segs).length < 12 || after < before * 0.85) return null;
  return { segs: out, gate: g, dropped };
}

// ── the CONVERSATION PASS (owner, 2 Dec 2026: "pass the podcast into an LLM to make it more human back and forward") ──
// A second model call rewrites a script that already passed the gate so it sounds like two presenters talking, not a briefing read in turns. It may only
// re-say what is there: the same fact gate runs on the result, every number in the original must still be heard, the chapters stay in order and the
// length stays within bounds. Anything else, or a call that throws (paid API: no retry), keeps the original script unchanged.
export const POLISH_RULES = [
  'You are the dialogue editor of H.E.L.I.X., a markets programme for learners with a small cast of presenters. You get a finished script that is accurate but sounds like a briefing read out in turns. Rewrite it so it sounds like presenters who know each other well, talking.',
  'Each presenter keeps their role (the cast is given with the chapter). The host is curious and quick, reacts, pushes back and sums up in plain words; the others explain, cause to effect, warmly and without lecturing, and pick up each other\'s points. Use only the cast names given; a point may pass to another presenter when it fits their role, and every presenter in the chapter keeps a share of it.',
  'How: use contractions (it\'s, that\'s, didn\'t, we\'ve). Start lines the way people do ("Right,", "Yeah,", "Well,", "OK, so", "And"). Let each line answer or pick up the words of the line before it. Break any explanation longer than about 45 words into an exchange: the other voice reacts, asks or finishes the thought. Add short reactions as their own lines ("Right.", "Huh.", "Wait, really?", "OK, that makes sense."), at most one every three or four lines. Vary sentence length. Turn read-out phrasing such as \'Yahoo ran: "headline", a story touching OIL\' into how a person mentions a news story.',
  'Reword freely: this is a rewrite, not a light edit. Say each point the way a person would say it out loud, not the way it is written. Drop read-aloud labels such as "Why it matters:", "On the geopolitical wire," or "That link is broken:" and say the point in a sentence instead ("and the reason that matters is..."). Avoid list-like sentences with colons. Let the voices share an explanation: one starts, the other finishes or adds the consequence. The host may say back what they heard in their own words before the analyst goes on.',
  'No repetition. Never read out a run of sentences built the same way ("the 2-year yield is down 6 basis points, the 10-year yield is down 6 basis points, the 30-year yield is down 6 basis points"). Group moves that are the same or close: "yields fell right along the curve, about 6 basis points at every maturity", or "the 2- and 10-year both fell 6 basis points, the 30-year a little less at 4". Lead with the one that stands out, then the rest together. Do not repeat a phrase the script has already used ("over the week", "past its noise band", "the clearest chain") more than once in a chapter; say it another way. A number said once does not need saying again.',
  'Humanise the stock phrases, never keep them word for word: "the clearest chain was different" → "the story was a different one"; "past its noise band" → "a bigger move than usual"; "13 of 19 testable links are holding" → "most of the links we track, 13 out of 19, are behaving"; "in line with forecasts" → "pretty much what people had pencilled in"; "a story touching OIL" → "one for the oil market"; "the market is not passing it on the usual way" → "the usual knock-on just isn\'t happening". Same facts, ordinary words.',
  'Keep every fact and every number exactly as written, in digits, with the same unit; never add, round differently, or move a number to a different claim (grouping identical moves into one sentence is fine). Add no new fact, number, date, time, event, name, quote or headline. Keep each Evidence Book grade and each outcome word (held, did not hold, not yet, could not check) as written.',
  'Never use the words long, short, buy, sell, target, should, recommend, sizing or leverage, never "we expect", "I expect" or "you could / need to" (curve words like "the long end" and "short-dated", and "inflation target", are allowed). Never say what price will do. Description and education only.',
  'Do not add definitions of terms that the script does not define; if a line explains a term the listeners already know (a basis point, the VIX), it may be cut down to a few words of reminder.',
  'No stage directions, no brackets, no sound effects, no laughter written out. Presenters may use each other\'s first names now and then. Keep the chapters in the same order with the same chapter titles. Keep the length within 10 percent of the original. Do not write a sign-off.',
  'Reply with JSON only: {"segments":[{"chapter":"<the chapter title>","speaker":"<one of the cast names given>","text":"..."}]}.',
].join('\n');
/** { system, prompt, maxTokens } for the conversation pass over ONE chapter (a whole script in one go came back nearly unchanged). prev: the line before it, for flow. */
export function polishPrompt(segs, pack, prev = null) {
  const own = segs.filter(s => s.chapter !== CHAPTERS.signoff).map(s => ({ speaker: seatOf(s.speaker), text: s.text }));
  const title = segs[0]?.chapter ?? '';
  return { system: POLISH_RULES, maxTokens: Math.min(8000, 1500 + wordCount(own) * 6),
    prompt: [`One chapter of the ${KINDS[pack.kind] ?? ''} episode: "${title}", ${wordCount(own)} words. Rewrite it as described; every line you write belongs to this chapter.`, castLine(pack.kind),
      prev ? `The line just before this chapter (for flow only, do not repeat it): ${prev.speaker}: ${prev.text}` : 'This chapter opens the episode.',
      JSON.stringify({ segments: own })].join('\n') };
}
/** Is the rewrite of a chapter acceptable against the original? { ok, why, gate }: the gate passes, every distinct number of the original is still heard, length 70-130%. */
export function polishCheck(orig, next, pack) {
  const own = a => a.filter(s => s.chapter !== CHAPTERS.signoff);
  const gate = factGate(next, pack);
  // a one-voice chapter is fine when the original was one voice too (the both-voices rule is for the whole script)
  const oneVoice = new Set(own(orig).map(x => seatOf(x.speaker))).size < 2;
  const v = gate.violations.filter(x => !(oneVoice && x.token === 'both voices must speak'));
  if (v.length) return { ok: false, why: 'fact gate', gate: { ok: false, violations: v } };
  const vals = a => own(a).flatMap(s => numbersIn(s.text).map(n => (n.kind === 'time' ? n.value : String(Math.abs(n.value)))));
  // each distinct number must still be heard at least once (grouping "6, 6 and 6 basis points" into one "6 basis points at every maturity" is the point)
  const have = new Set(vals(next));
  const lost = [...new Set(vals(orig))].filter(x => !have.has(x));
  if (lost.length) return { ok: false, why: `numbers dropped: ${lost.slice(0, 8).join(', ')}`, gate };
  const w0 = wordCount(own(orig)), w1 = wordCount(own(next));
  if (w1 < w0 * 0.7 || w1 > w0 * 1.3) return { ok: false, why: `length ${w1} words against ${w0}`, gate };
  return { ok: true, why: null, gate: { ok: true, violations: [] } };
}
/**
 * The conversation pass, chapter by chapter: { segs, gate, polished }. Each chapter is one call; a chapter whose rewrite fails a check keeps its own lines, the others
 * keep their rewrite. A call that THROWS stops the pass (paid API: no retry) and every chapter after it keeps its original. The whole result must pass the full
 * gate, or the original script comes back. Never throws.
 */
export async function polishScript(segs, gate, pack, { callModel, parseJson = null, label = null } = {}) {
  const keepAll = (why, chapters = []) => ({ segs, gate, polished: { used: false, why, chapters } });
  if (typeof callModel !== 'function') return keepAll('no model');
  const own = segs.filter(s => s.chapter !== CHAPTERS.signoff), sign = segs.filter(s => s.chapter === CHAPTERS.signoff);
  const groups = chaptersOf(own).map((c, i, a) => own.slice(c.index, a[i + 1]?.index ?? own.length));
  const out = [], report = [];
  let stopped = null;
  for (const g of groups) {
    const title = g[0].chapter;
    if (stopped || g.length < 2) { out.push(...g); report.push({ chapter: title, used: false, why: stopped ? 'stopped' : 'one line' }); continue; }
    const p = polishPrompt(g, pack, out.at(-1) ?? null);
    let reply;
    try { reply = await callModel({ task: 'helix-podcast', system: p.system, prompt: p.prompt, maxTokens: p.maxTokens, temperature: p.temperature, label: label ?? `helix-podcast-polish:${pack.kind}` }); }
    catch (e) { stopped = `model failed: ${clip(e?.message ?? e, 160)}`; out.push(...g); report.push({ chapter: title, used: false, why: stopped }); continue; }
    if (reply?.stop_reason === 'max_tokens') { out.push(...g); report.push({ chapter: title, used: false, why: 'reply cut off' }); continue; }
    const next = parseDialogue(reply?.text ?? reply, parseJson).map(x => ({ ...x, chapter: title }));
    const c = next.length ? polishCheck(g, next, pack) : { ok: false, why: 'no lines' };
    if (!c.ok) { out.push(...g); report.push({ chapter: title, used: false, why: c.why, violations: (c.gate?.violations ?? []).slice(0, 4) }); continue; }
    out.push(...next); report.push({ chapter: title, used: true, lines: [g.length, next.length] });
  }
  const used = report.filter(r => r.used).length;
  if (!used) return keepAll(stopped ?? 'no chapter passed', report);
  const final = [...out, ...sign], g2 = factGate(final, pack);
  if (!g2.ok) return keepAll('the joined script failed the gate', report);
  return { segs: final, gate: g2, polished: { used: true, chapters: report, chaptersRewritten: used, chaptersTotal: groups.length, linesBefore: segs.length, linesAfter: final.length } };
}

/**
 * The script: { segments, chapters, factPack, gate, model }. useModel false (or no callModel) gives the template. A model call that THROWS goes straight to the template
 * (no retry: the paid-API rule); a reply that fails the gate is retried ONCE with the violations listed, then the template. At most two calls, ever.
 */
// SPEAKABLE (owner 4 Dec 2026: "the man host keeps saying ML"): the voices spell out grunts such as "Mm." as letters, so they never reach the audio.
// A line that is only a grunt becomes "Right."; a grunt opening a sentence ("Mm, and ...") is dropped.
const GRUNT = '(?:m{2,}|hm+|hmm+|huh|uh+|um+|mhm+)';
export function speakable(segs) {
  return (segs ?? []).map(s => {
    const t0 = String(s?.text ?? '');
    const t = new RegExp('^\\s*' + GRUNT + '[.!?,]*\\s*$', 'i').test(t0) ? 'Right.' : t0.replace(new RegExp('(^|[.!?]\\s+)' + GRUNT + '[,.!]?\\s+(\\S)', 'gi'), (m, a, c) => a + c.toUpperCase());
    return t === t0 ? s : { ...s, text: t };
  });
}
export async function scriptFor(pack, { callModel = null, parseJson = null, useModel = true, label = null, polish = true, polishModel = null } = {}) {
  const template = () => { const segs = templateDialogue(pack); return { segs, gate: factGate(segs, pack) }; };
  const done0 = (segs, gate, model) => ({ segments: speakable(segs).map(s => ({ ...s, speaker: seatOf(s.speaker) })), chapters: chaptersOf(segs), factPack: pack, gate, model });
  // a gate-passing MODEL script gets the conversation pass (one more call); the template and a thrown model call do not
  const done = async (segs, gate, model) => {
    if (!polish || !model?.used || !gate?.ok || typeof callModel !== 'function') return done0(segs, gate, model);
    const p = await polishScript(segs, gate, pack, { callModel: polishModel ?? callModel, parseJson });
    return done0(p.segs, p.gate, { ...model, polished: p.polished });
  };
  if (!useModel || typeof callModel !== 'function') { const t = template(); return done(t.segs, t.gate, { used: false, tries: 0, fallback: 'template', reason: useModel ? 'no model available' : 'template asked for' }); }
  let violations = null, tries = 0, last = null;
  for (const attempt of [0, 1]) {
    if (attempt === 1 && !violations) break;
    const p = dialoguePrompt(pack, violations);
    let reply;
    tries++;
    try { reply = await callModel({ task: 'helix-podcast', system: p.system, prompt: p.prompt, maxTokens: p.maxTokens, label: label ?? `helix-podcast:${pack.kind}` }); }
    catch (e) { const t = template(); return done(t.segs, t.gate, { used: false, tries, fallback: 'template', reason: `model failed: ${clip(e?.message ?? e, 160)}`, provider: e?.provider ?? null }); }
    last = { provider: reply?.provider ?? null, model: reply?.model ?? null, usage: reply?.usage ?? null, truncated: reply?.stop_reason === 'max_tokens' };
    const segs = withSignoff(parseDialogue(reply?.text ?? reply, parseJson), pack);
    const gate = factGate(segs, pack);
    if (last.truncated) gate.violations.unshift({ line: -1, type: 'shape', token: 'the reply was cut off: write a shorter script' }), gate.ok = false;
    if (gate.ok) return done(segs, gate, { used: true, tries, fallback: null, ...last });
    const fixed = last.truncated ? null : repairScript(segs, pack, gate);
    if (fixed) return done(fixed.segs, fixed.gate, { used: true, tries, fallback: null, repaired: { sentencesDropped: fixed.dropped, violations: gate.violations.slice(0, 12) }, ...last });
    violations = gate.violations;
  }
  const t = template();
  return done(t.segs, t.gate, { used: false, tries, fallback: 'template', reason: 'the model script failed the fact gate twice', firstViolations: (violations ?? []).slice(0, 12), ...last });
}

/** Spoken words in a script (for the length check and the cost estimate). */
export const wordCount = segs => (segs ?? []).reduce((n, s) => n + String(s?.text ?? '').split(/\s+/).filter(Boolean).length, 0);
