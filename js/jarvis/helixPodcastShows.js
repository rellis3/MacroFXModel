// js/jarvis/helixPodcastShows.js: the FACT PACKS of the H.E.L.I.X. podcast's themed shows (owner, 2026-12-12: "build the schedule and the missing weekly shows with
// scripts written by the same Opus model and voiced by the Modal voices"). Pure: the server (js/jarvis/helixPodcast.js) reads the sources and hands them in.
//
//   profile     Market Profiles (Mondays)      one market: what it is, measured base rates from the market-stats study beside the random walk, what is priced
//   howitworks  How It Works (Tuesdays)        one market mechanism from the ground up, with the matching Theory Lab class and the desk's own tests
//   diary       Research diary (Wednesdays)    the week on the research board; PRIVATE feed only (it draws on C.OG material and research numbers)
//   teardown    Paper Teardown (Thursdays)     one paper from the library: claim, method, result, and whether it holds up, with the desk's own tests
//   lesson      Lesson companion (Saturdays)   one Theory Lab class talked through, in learning-path order
//   preview     Release preview (evenings)     the night before a big release: what is due, how the last few came in, what is priced; skipped when none is due
//
// Each pack has the shape js/jarvis/helixPodcastCore.js scriptFor() takes (facts, plan, glossary, allow), plus `brief` (the show's own rules, added to the
// prompt), `topic` ({ id, title }: what this episode is about) and `episodeTitle`/`desc` for the player. The same fact gate runs on every script: every
// number heard must be in a fact. A show is published only from a model script (the route refuses the template: reading a lesson out is not a show).
import { lint, GLOSSARY, glossEntry, glossAllow, termsIn, claimSay, GRADE_SAY, london, cbFromCore, earNum, rateNum, WHY_FAMILY, SPEECH_RE, SIGNOFF, BASE_RATES, PLAN, KINDS, BANK, CCY_NAME, CTRY_CCY, isoDayWords } from './helixPodcastCore.js';
import { familyOf } from '../releasePlaybook.js';
import { casesFor, idsFor, CAVEAT as SCEN_CAVEAT } from '../core/releaseScenarios.js';
import { bookFor, bookLines } from '../core/releaseBook.js';

const fin = Number.isFinite;
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const pct = x => `${earNum(x)} percent`;
const lower1 = s => String(s ?? '').replace(/^./, c => c.toLowerCase());
const noDot = s => String(s ?? '').trim().replace(/[.;:,]+$/, '');
const gradeLine = e => (e ? `Evidence Book grade: ${String(e.verdict).toUpperCase()}, ${GRADE_SAY[e.verdict] ?? 'graded'}` : null);
// material that is never public (C.OG's paid Discord and the people in it): a source that names them is skipped
export const PRIVATE_RE = /\b(?:C\.?\s?OG|Colez|Jordan|Husky|Discord)\b/i;

/** The pack builder's working state: push(seg, id, say, src, asOf) keeps a fact that passes the lint, else lists it in missing. */
function packer() {
  const facts = [], missing = [], sources = new Map();
  const push = (seg, id, say, src, asOf = null) => {
    let s = clip(say, 700); if (!s || !/[a-z]{3}/i.test(s)) return false;
    s = s.charAt(0).toUpperCase() + s.slice(1);
    const l = lint(s); if (l.length) { missing.push(`${id}: dropped (${l.map(x => x.rule).join(', ')})`); return false; }
    facts.push({ id, seg, say: s, src, asOf: asOf ?? null }); if (src) sources.set(src, asOf ?? null); return true;
  };
  return { facts, missing, sources, push };
}
/** The pack, finished: the date first, the sign-off last, the glossary from the terms the facts use. */
function finish(kind, nowMs, p, { brief = [], topic = null, episodeTitle = null, desc = null, extraTerms = [], allow = [] } = {}) {
  const L = london(nowMs);
  p.facts.unshift({ id: 'date', seg: 'intro', say: `It is ${L.weekday} ${L.day} ${L.month}.`, src: 'clock', asOf: L.date });
  p.facts.push({ id: 'signoff', seg: 'signoff', say: SIGNOFF, src: 'house rule', asOf: null });
  const text = p.facts.map(f => f.say).join(' ');
  // a chapter on what is priced explains basis points and the rates path (the template does, so their numbers must be allowed)
  const terms = new Set([...extraTerms, ...(PLAN[kind].includes('priced') ? ['basis point', 'rates path'] : [])].filter(t => GLOSSARY[t]));
  for (const t of termsIn(text)) terms.add(t);   // the term bank: a term's own match, else its words (2026-12-21)
  const glossary = [...terms].slice(0, 16).map(glossEntry).filter(Boolean);   // 16: known terms take slots too (they are split off later), and teaching moments are capped at 3 in the prompt
  return { kind, title: KINDS[kind], builtAt: new Date(nowMs).toISOString(), date: L.date, dayWords: `${L.weekday} ${L.day} ${L.month}`, plan: PLAN[kind], facts: p.facts, concept: null,
    glossary, baseRates: [], release: null, sources: [...p.sources].map(([src, asOf]) => ({ src, asOf })), missing: p.missing, allow: [...glossary.map(glossAllow), ...allow],
    brief, topic, episodeTitle, desc };
}

// ── rotation: which item this episode is about ──
// R2 helix/podcast/shows/<kind>.json = { byDate: { 'YYYY-MM-DD': id } }. The same day always gets the same item (a rebuild after a failure is the same episode);
// otherwise the first item in order never used; when all are used, the one used longest ago.
export const SHOW_STATE_KEY = kind => `helix/podcast/shows/${kind}.json`;
export function pickNext(order, state, today) {
  const ids = (order ?? []).filter(Boolean); if (!ids.length) return null;
  const by = state?.byDate && typeof state.byDate === 'object' ? state.byDate : {};
  if (by[today] && ids.includes(by[today])) return by[today];
  const last = new Map(); for (const [d, id] of Object.entries(by)) if (d < today && (!last.has(id) || last.get(id) < d)) last.set(id, d);
  const fresh = ids.find(id => !last.has(id)); if (fresh) return fresh;
  return [...ids].sort((a, b) => (last.get(a) < last.get(b) ? -1 : last.get(a) > last.get(b) ? 1 : 0))[0];
}
export const markPicked = (state, today, id) => ({ byDate: { ...(state?.byDate ?? {}), [today]: id } });

// ── LESSON COMPANION: one Theory Lab class (theory-lab/class/<slug>.json), in learning-path order ──
/** The learning-path order (theory-lab/assets/paths-data.js: window.TL_PATHS = {...}): core first, then each path's stages; slugs only, each once. */
export function pathOrder(pathsJs) {
  let j = null; try { const s = String(pathsJs ?? ''); j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { return []; }
  const out = [], add = x => { if (typeof x === 'string' && !out.includes(x)) out.push(x); };
  (j?.core?.lessons ?? []).forEach(add);
  for (const p of j?.paths ?? []) for (const st of p?.stages ?? []) (st?.lessons ?? []).forEach(add);
  return out;
}
/** Every spoken step of a class: [{ scene, say }]. */
export const classSays = cls => (cls?.scenes ?? []).flatMap((sc, i) => (sc?.steps ?? []).map(st => ({ scene: i, title: clip(sc?.title, 100), say: clip(st?.say, 600) })).filter(x => x.say));
/** Can this class be a public episode? Enough steps, nothing private, and most of its lines pass the house lint (an options class full of "long call" does not). */
export function lessonUsable(cls) {
  const says = classSays(cls); if (says.length < 15) return { ok: false, why: 'too few steps' };
  if (PRIVATE_RE.test(JSON.stringify(cls))) return { ok: false, why: 'names private material' };
  const bad = says.filter(s => lint(s.say).length).length;
  return bad / says.length > 0.2 ? { ok: false, why: `${bad} of ${says.length} lines carry long, short, buy or sell` } : { ok: true, why: null };
}
/** Evidence Book ids a class names in its sources ("js/deskEvidence.js: a, b (note), c"). */
export const classEvidenceIds = cls => (cls?.sources ?? []).filter(s => /deskEvidence/.test(String(s))).flatMap(s => String(s).split(':').slice(1).join(':').split(',')).map(x => x.replace(/\(.*?\)/g, '').trim()).filter(x => /^[a-z0-9-]{3,}$/.test(x));

export function lessonPack({ cls, evidence = [], nowMs }) {
  const p = packer(), slug = clip(cls?.slug, 80), src = `theory-lab/class/${slug}.json`;
  p.push('intro', 'lesson-title', `This episode is the companion to the Theory Lab lesson "${clip(cls?.title, 120)}".`, src);
  if (cls?.blurb) p.push('intro', 'lesson-blurb', cls.blurb, src);
  let lastScene = -1;
  for (const [i, s] of classSays(cls).slice(0, 150).entries()) {
    if (s.scene !== lastScene && s.title) p.push('lesson', `scene-${s.scene}`, `The lesson's next step is called "${s.title}".`, src);
    lastScene = s.scene;
    p.push('lesson', `say-${i}`, s.say, src);
  }
  for (const id of classEvidenceIds(cls).slice(0, 5)) {
    const e = (evidence ?? []).find(x => x?.id === id); if (!e?.claim) continue;
    p.push('evidence', `ev-${id}`, `The desk tested the claim that ${lower1(claimSay(e, 320))}. ${gradeLine(e)}.`, `js/deskEvidence.js (${id})`, e.date ?? null);
  }
  if (cls?.blurb) p.push('recap', 'recap', `The one idea to take away: ${lower1(noDot(cls.blurb))}.`, src);
  p.push('recap', 'lesson-link', 'The full lesson, with its charts and a quiz, is in the Theory Lab.', src);
  return finish('lesson', nowMs, p, {
    topic: { id: slug, title: clip(cls?.title, 120) }, allow: EXAMPLE_ALLOW, episodeTitle: `Lesson companion: ${clip(cls?.title, 80)}`,
    desc: `The audio companion to the Theory Lab lesson "${clip(cls?.title, 120)}". ${clip(cls?.blurb, 300)}`.trim(),
    brief: [
      'SHOW: Lesson companion. Sophie is the learner hearing this lesson for the first time; Tom has taught it before. Walk through the lesson in its own order, chapter "The lesson, talked through", but as a conversation: Sophie asks what a newcomer would ask, Tom answers with the lesson\'s own examples and numbers, and they check understanding ("so if I had... then?").',
      'Every hard idea gets a plain explanation and an everyday example the moment it comes up. Keep the lesson\'s numbers exactly; add no new ones.',
      'Chapter "What our own tests say": what the desk measured, with each grade said plainly. Chapter "The one thing to remember": one idea, in a sentence each, then a quick question for the listener to think about.',
    ],
  });
}

// ── HOW IT WORKS: one mechanism, explained from the ground up ──
// Each topic: what it is (lines a person could check in any textbook; few or no numbers), the Theory Lab class that teaches it (its steps become facts, so its
// numbers may be said), and the Evidence Book entries the desk has on it. Order = the order they air.
export const HOW_TOPICS = [
  { id: 'delta-hedging', title: 'delta hedging: why option dealers trade all day', lesson: 'delta-hedging-gamma-scalping', terms: ['implied volatility'],
    lines: ['A dealer who has written an option for a client does not want to bet on the market, so they hedge: they hold just enough of the underlying market to offset small moves in the option\'s value.',
      'That amount changes as price moves, so the hedge has to be adjusted again and again. Those adjustments are real orders in the market.'] },
  { id: 'dealer-gamma', title: 'dealer gamma: why some days pin and others run', lesson: 'gamma-exposure-dealer-hedging', terms: [],
    lines: ['Gamma is how fast an option\'s hedge has to change as price moves.',
      'When dealers as a group hold options that make them trade against the move, their hedging damps it, and price tends to stay near big strikes. When the hedging goes with the move, it adds to it.',
      'Nobody sees dealer books directly. Gamma exposure is an estimate built from open interest and a guess about who holds what.'] },
  { id: 'rates-futures', title: 'how futures price the central bank', lesson: 'swap-curves-ois', terms: ['rates path', 'basis point', 'front end'],
    lines: ['Some futures and swaps settle on what a central bank\'s overnight rate actually turns out to be.',
      'So their prices show, meeting by meeting, how much the market expects the rate to change. Reading them gives the rates path.',
      'When data surprises, this path is often the first thing to move.'] },
  { id: 'central-bank', title: 'how a central bank actually sets interest rates', lesson: 'central-bank-policy', terms: [],
    lines: ['A central bank does not set every interest rate. It sets the rate at the very shortest end, overnight money between banks, and steers it with the rates it pays and charges banks.',
      'Everything else, from mortgages to government bonds, prices off expectations of where that overnight rate will be.'] },
  { id: 'fed-corridor', title: 'the Fed\'s corridor: how the overnight rate is held in place', lesson: 'fed-corridor-iorb-srf-discount-window', terms: [],
    lines: ['The Fed pays banks interest on the reserves they hold with it, and it offers to lend against good collateral. Those two rates form a floor and a ceiling.',
      'Money market rates trade between them. When they press against the ceiling, it is a sign that cash is getting scarce.'] },
  { id: 'vix', title: 'what the VIX really measures', lesson: 'vix-uncertainty-not-fear', terms: ['the VIX', 'implied volatility'],
    lines: ['The VIX is worked out from the prices of a wide spread of S&P 500 options, not from any opinion.',
      'It is the size of move the options market is charging for over the next month. A high VIX means protection is expensive, which is not the same as a crash being likely.'] },
  { id: 'fx-fix', title: 'the London fix: why the clock matters in currencies', lesson: 'fx-fixings-wm-reuters', terms: [],
    lines: ['Every afternoon in London, a benchmark rate for each currency is set from trades in a brief window. Fund managers and companies use it to value holdings and settle deals.',
      'Because so many orders are timed to that window, the minutes around it can be busy, and at month end even more so.'] },
  { id: 'repo', title: 'repo: the plumbing under the bond market', lesson: 'collateral-margin-repo-markets', terms: [],
    lines: ['A repo is a loan of cash against a bond as collateral, usually overnight. The borrower hands over the bond and agrees to take it back the next day for slightly more cash than it got.',
      'It is how much of the financial system funds itself day to day, so stress in repo spreads quickly.'] },
  { id: 'open-interest', title: 'open interest: what it counts and what it does not', lesson: 'open-interest-walls-max-pain', terms: ['positioning'],
    lines: ['Open interest is the number of option or futures contracts still open at the end of the day.',
      'It tells you how much is at stake at a price, not which side anyone is on, because every contract has a holder and a writer.'] },
  { id: 'carry', title: 'the carry trade: borrowing cheap to hold something that pays more', lesson: 'interest-rate-parity', terms: [],
    lines: ['In currencies, carry means borrowing in a currency with low interest rates and holding one with higher rates, earning the gap.',
      'It tends to pay slowly and lose quickly, because when markets get scared many people unwind it at once.'] },
  { id: 'vol-premium', title: 'the volatility risk premium: why options usually cost more than the move', lesson: 'variance-risk-premium', terms: ['implied volatility'],
    lines: ['Option prices usually charge for a bigger move than the one that actually happens. The gap is the volatility risk premium.',
      'It is like insurance: people pay a bit more than the expected loss to be protected, and the sellers earn it until a big move takes it back.'] },
  { id: 'qe-qt', title: 'quantitative easing and tightening: the balance sheet as a policy tool', lesson: 'qe-qt-balance-sheet', terms: ['real yield'],
    lines: ['When the policy rate cannot go lower, a central bank can purchase bonds with newly created reserves. That is quantitative easing, and letting them run off is tightening.',
      'It works on longer-term yields and on how much cash sits in the banking system.'] },
  { id: 'bond-maths', title: 'why bond prices fall when yields rise', lesson: 'bond-pricing-ytm', terms: [],
    lines: ['A bond pays fixed amounts. If new bonds pay more, the old one has to get cheaper to compete, so its price falls until its yield matches.',
      'The longer the bond, the more its price moves for the same change in yield.'] },
  { id: 'market-making', title: 'spreads and market makers: where the cost of a trade comes from', lesson: 'market-microstructure', terms: [],
    lines: ['A market maker always shows two prices, a bid and an offer, and stands ready to trade at either. The gap between them is the spread, their pay for standing ready.',
      'Spreads widen when the market maker fears being on the wrong side of someone who knows more, such as just before a big release.'] },
];
export function howPack({ topic, cls = null, evidence = [], nowMs }) {
  const p = packer(), t = topic ?? HOW_TOPICS[0];
  p.push('intro', 'topic', `Today's mechanism: ${t.title}.`, 'desk notes (js/jarvis/helixPodcastShows.js HOW_TOPICS)');
  t.lines.forEach((l, i) => p.push('mechanism', `line-${i}`, l, 'desk notes (HOW_TOPICS)'));
  if (cls) {
    const src = `theory-lab/class/${clip(cls.slug, 80)}.json`;
    for (const [i, s] of classSays(cls).slice(0, 90).entries()) p.push('mechanism', `cls-${i}`, s.say, src);
    for (const id of classEvidenceIds(cls).slice(0, 4)) {
      const e = (evidence ?? []).find(x => x?.id === id); if (!e?.claim) continue;
      p.push('evidence', `ev-${id}`, `The desk tested the claim that ${lower1(claimSay(e, 320))}. ${gradeLine(e)}.`, `js/deskEvidence.js (${id})`, e.date ?? null);
    }
  }
  if (!p.facts.some(f => f.seg === 'evidence')) p.push('evidence', 'ev-none', 'This one is explanation, not a tested result: the desk has no Evidence Book entry on it yet.', 'js/deskEvidence.js');
  if (cls) p.push('evidence', 'lesson-link', `There is a Theory Lab lesson on this, "${clip(cls.title, 100)}", for anyone who wants to go deeper.`, `theory-lab/lessons/${clip(cls.slug, 80)}.html`);
  return finish('howitworks', nowMs, p, {
    topic: { id: t.id, title: t.title }, extraTerms: t.terms ?? [], allow: EXAMPLE_ALLOW, episodeTitle: `How It Works: ${t.title}`,
    desc: `How It Works: ${t.title}. One market mechanism explained from the ground up, no maths needed.`,
    brief: [
      'SHOW: How It Works. One mechanism, from the ground up, for someone who has never met it. Sophie is the curious learner; Tom explains. Build it in steps: what problem it solves, who is involved, what they actually do, one worked "say you..." example walked through slowly, and what it means for prices.',
      'Use an everyday analogy for the core idea, and check it ("so it is like..."; "nearly, except..."). Every term gets a plain explanation the first time it is said.',
      'General explanations of how markets and institutions work need no fact, but every real number, date, name or historical event must come from the facts. The worked example may use made-up round amounts from this list only, said as made up ("say you hold 100 shares"): 1, 2, 5, 10, 20, 50, 100, 1,000, 10,000, 100,000, 1 million.',
      'Chapter "What our own tests say": what the desk has measured on this, grade said plainly, or that it is explanation only.',
    ],
  });
}

// ── PAPER TEARDOWN: one paper from the library (KV research_pod_papers, the desk's notes on it) ──
/** Can this paper be a public episode? Desk notes with a claim, read beyond the abstract where possible, not an upload or a tutorial, nothing private. */
export function paperUsable(p) {
  const n = p?.notes; if (!p?.id || !p?.title || !n || typeof n !== 'object' || !n.claim) return false;
  if (PRIVATE_RE.test(`${p.title} ${JSON.stringify(n)}`)) return false;
  if (/upload|QuantConnect|book text/i.test(String(p.readFrom ?? ''))) return false;
  return true;
}
/** The teardown order: papers read beyond the abstract first, then by citations. */
export function paperOrder(papers) {
  return (Array.isArray(papers) ? papers : []).filter(paperUsable)
    .sort((a, b) => (String(a.readFrom) === 'abstract') - (String(b.readFrom) === 'abstract') || (Number(b.citations) || 0) - (Number(a.citations) || 0)).map(p => String(p.id));
}
/**
 * Where a paper came from, for the episode description (owner, 2026-12-31: "include a link to the paper in the descriptions, or at least where it came from and
 * the title/SSRN number"). Only what the library record holds: nothing is looked up and nothing is invented. { by, where, ids: [], url, text }.
 */
export function paperSource(paper) {
  const p = paper ?? {}, doi = /^10\.\d{4,9}\/[^\s"<>]{1,120}$/.test(String(p.doi ?? '')) ? String(p.doi) : null;
  const ssrn = /^\d{4,9}$/.test(String(p.ssrn ?? '')) ? String(p.ssrn) : (doi?.match(/^10\.2139\/ssrn\.(\d{4,9})$/i)?.[1] ?? null);
  const arxiv = /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Za-z]{2})?\/\d{7})(?:v\d+)?$/.test(String(p.arxiv ?? '')) ? String(p.arxiv) : null;
  const own = doi && !/^10\.(?:2139\/ssrn|48550\/arxiv)\./i.test(doi) ? doi : null;   // a journal's own DOI, said beside the SSRN or arXiv number
  const ids = [ssrn ? `SSRN ${ssrn}` : null, arxiv ? `arXiv ${arxiv}` : null, own ? `DOI ${own}` : null].filter(Boolean);
  let url = ssrn ? `https://papers.ssrn.com/sol3/papers.cfm?abstract_id=${ssrn}` : arxiv ? `https://arxiv.org/abs/${arxiv}` : doi ? `https://doi.org/${doi}` : null;
  if (!url) { try { const u = new URL(String(p.url ?? '')); if (u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 160 && !/\s/.test(u.href)) url = u.href; } catch { /* no link held */ } }
  const names = (p.authors ?? []).map(a => clip(a, 40)).filter(Boolean), by = names.length ? `${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and others' : ''}` : '';
  let host = null; try { host = url ? new URL(url).hostname.replace(/^www\./, '') : null; } catch { host = null; }
  const where = clip(p.venue, 80) || (ssrn ? 'SSRN' : arxiv ? 'arXiv' : host && host !== 'doi.org' ? host : '');
  const head = [by ? `${by}${fin(+p.year) ? ` (${p.year})` : ''}` : (fin(+p.year) ? String(p.year) : ''), where].filter(Boolean).join(', ');
  const text = [head, ids.join(', '), url].filter(Boolean).join('. ').replace(/\.\. /g, '. ');
  return { by, where, ids, url, text };
}
/** The Paper Teardown description: the title, the show line, then the source, inside the 600 characters the episode list keeps (the title gives way, never the link). */
export function teardownDesc(paper) {
  const src = paperSource(paper).text, tail = `What it claims, how it was tested, and whether it holds up.${src ? ` Source: ${src}` : ''}`, yr = fin(+paper?.year) ? ` (${paper.year})` : '';
  return `Paper Teardown: "${clip(paper?.title, Math.max(40, Math.min(160, 600 - tail.length - yr.length - 22)))}"${yr}. ${tail}`;
}
export function teardownPack({ paper, ourTests = [], nowMs }) {
  const p = packer(), n = paper?.notes ?? {}, src = `paper library (KV research_pod_papers: ${clip(paper?.id, 80)})`;
  const authors = (paper?.authors ?? []).slice(0, 3).map(a => clip(a, 60)).filter(Boolean);
  const by = authors.length ? `, by ${authors.join(', ')}${(paper?.authors ?? []).length > 3 ? ' and others' : ''}` : '';
  p.push('intro', 'paper-title', `Today's paper is "${clip(paper?.title, 200)}"${by}${fin(+paper?.year) ? `, from ${paper.year}` : ''}${paper?.venue ? `, published in ${clip(paper.venue, 100)}` : ''}.`, src);
  if (fin(+paper?.citations) && +paper.citations > 0) p.push('intro', 'paper-cites', `It has been cited about ${Math.round(+paper.citations)} times.`, src);
  p.push('paper', 'claim', `What it claims: ${noDot(n.claim)}.`, src);
  if (n.mechanism) p.push('paper', 'mechanism', `The mechanism, as the authors tell it: ${noDot(n.mechanism)}.`, src);
  const d = n.data && typeof n.data === 'object' ? n.data : null;
  if (d?.market) p.push('method', 'data-market', `The data: ${noDot(d.market)}.`, src);
  if (d?.period && !/not (?:stated|reported)/i.test(d.period)) p.push('method', 'data-period', `The period: ${noDot(d.period)}.`, src);
  if (d?.frequency && !/not (?:stated|reported)/i.test(d.frequency)) p.push('method', 'data-freq', `Sampled ${lower1(noDot(d.frequency))}.`, src);
  if (n.method) {
    const abs = /^\s*ABSTRACT ONLY\.?\s*/i.test(n.method);
    if (abs) p.push('method', 'abstract-only', 'One honest caveat first: the desk has only read the abstract of this one, not the full paper, so the details of the method are thin.', src);
    p.push('method', 'method', `How they tested it: ${noDot(String(n.method).replace(/^\s*ABSTRACT ONLY\.?\s*/i, ''))}.`, src);
  }
  if (n.effect) p.push('results', 'effect', `What they found: ${noDot(n.effect)}.`, src);
  const oos = String(n.outOfSample ?? '').toLowerCase(), costs = String(n.costs ?? '').toLowerCase();
  if (oos) p.push('verdict', 'oos', oos === 'yes' ? 'The result was checked on data the model had not seen, out of sample.' : oos === 'no' ? 'The result was not checked on fresh data: it is in-sample only.' : 'It is unclear from what the desk read whether the result was checked on fresh data.', src);
  if (costs) p.push('verdict', 'costs', costs === 'yes' ? 'Trading costs were included.' : costs === 'no' ? 'Trading costs were not included, so any trading result in it is before costs.' : `On trading costs: ${noDot(n.costs)}.`, src);
  for (const k of ['caveats', 'limitations', 'risks']) if (typeof n[k] === 'string' && n[k]) p.push('verdict', k, `The weak spots: ${noDot(n[k])}.`, src);
  if (n.relevance) p.push('verdict', 'relevance', `Why the desk filed it: ${noDot(n.relevance)}.`, src);
  for (const e of (ourTests ?? []).slice(0, 3)) p.push('verdict', `ev-${e.id}`, `A related test on the desk: the claim that ${lower1(claimSay(e, 300))}. ${gradeLine(e)}.`, `js/deskEvidence.js (${e.id})`);
  if (!(ourTests ?? []).length) p.push('verdict', 'ev-none', 'The desk has not tested anything close to this paper yet.', 'js/deskEvidence.js');
  return finish('teardown', nowMs, p, {
    topic: { id: String(paper?.id ?? ''), title: clip(paper?.title, 160) }, allow: TEARDOWN_ALLOW, episodeTitle: `Paper Teardown: ${clip(paper?.title, 90)}`,
    desc: teardownDesc(paper),
    brief: [
      'SHOW: Paper Teardown. Take one research paper apart, fairly. Sophie sets it up and asks what a listener would ask; Tom explains the method and the result in plain words; Graham is the referee.',
      'Order: why anyone would care (a hook from the claim), what it claims, the mechanism, how they tested it (the data, the period, the method), what they found, then "Does it hold up?": out of sample or not, costs or not, the weak spots, and what the desk has tested nearby.',
      'Graham gives the paper a solidity score out of ten at the end and says why in a sentence; the score is his opinion and must be said as one ("I\'d give it a six"), never as a fact. Say digits for the score.',
      'Never claim the paper proves more than the notes say. When the desk read only the abstract, say so early. Add no number, author, date or result that is not in the facts.',
    ],
  });
}
// Graham's score out of ten is an opinion said in digits: the pack allows 1-10. A worked example's made-up round amounts (How It Works, the lesson): the list below.
export const TEARDOWN_ALLOW = ['Scores out of 10: 1 2 3 4 5 6 7 8 9 10.'];
export const EXAMPLE_ALLOW = ['Worked-example round amounts: 1 2 5 10 20 50 100 1,000 10,000 100,000 1,000,000.'];

// ── MARKET PROFILES: one market, measured ──
export const PROFILE_ORDER = ['EURUSD', 'NQ', 'USDJPY', 'GBPUSD', 'SPX500', 'AUDUSD', 'USDCAD', 'DE30', 'US30', 'UK100', 'NZDUSD', 'USDCHF', 'EURJPY', 'GBPJPY', 'US2000', 'EURGBP', 'GOLD'];
export const MARKET_SAY = {
  EURUSD: 'the euro against the dollar', GBPUSD: 'the pound against the dollar', USDJPY: 'the dollar against the yen', AUDUSD: 'the Australian dollar against the US dollar',
  NZDUSD: 'the New Zealand dollar against the US dollar', USDCAD: 'the US dollar against the Canadian dollar', USDCHF: 'the dollar against the Swiss franc', EURJPY: 'the euro against the yen',
  GBPJPY: 'the pound against the yen', EURGBP: 'the euro against the pound', GOLD: 'gold', NQ: 'the Nasdaq 100', SPX500: 'the S&P 500', US30: 'the Dow Jones', US2000: 'the Russell 2000',
  DE30: 'Germany\'s DAX', UK100: 'the FTSE 100',
};
const MARKET_CCYS = { NQ: ['USD'], SPX500: ['USD'], US30: ['USD'], US2000: ['USD'], GOLD: ['USD'], DE30: ['EUR'], UK100: ['GBP'] };
export const ccysOf = m => MARKET_CCYS[m] ?? (/^[A-Z]{6}$/.test(m) ? [m.slice(0, 3), m.slice(3)] : ['USD']);
const RANGE_SAY = { PD: "yesterday's high and low", ASIA: 'the Asian session\'s high and low, midnight to 6 in the morning London time', GLOBEX: 'the overnight high and low', RTH_PD: "yesterday's cash-session high and low" };
const COT_KEY = { EURUSD: 'EURUSD', GBPUSD: 'GBPUSD', USDJPY: 'USDJPY', AUDUSD: 'AUDUSD', NZDUSD: 'NZDUSD', USDCAD: 'USDCAD', USDCHF: 'USDCHF', GOLD: 'GOLD', NQ: 'NQ', SPX500: 'SPX500' };
/** The London calendar date of a time (YYYY-MM-DD). */
export const londonDate = ms => london(ms).date;
const shortDate = iso => { const ms = Date.parse(`${String(iso).slice(0, 10)}T12:00:00Z`); if (!fin(ms)) return null; const l = london(ms); return `${l.month} ${l.year}`; };

/** The measured facts of a market-stats table (analysis/output/market-stats/web/<INST>.json): each with its sample, period and random-walk benchmark. */
export function statFacts(inst, table) {
  const out = [], F = table?.frames?.L; if (!F?.rates) return out;
  const span = `${shortDate(F.first) ?? 'the start'} to ${shortDate(F.last) ?? 'the latest'}`, n = F.sessions;
  const say = (r, what) => (r && fin(r.rate) && fin(r.null) && fin(r.n) ? `${what} on about ${pct(r.rate * 100)} of ${r.n} sessions; a random walk with the same volatility does it about ${pct(r.null * 100)} of the time.` : null);
  if (fin(F.adr_last) && F.adr_last > 0) out.push(['adr', `Lately, an ordinary day's high-to-low range in ${MARKET_SAY[inst] ?? inst} has been about ${pct(F.adr_last)} of the price.`]);
  if (fin(n)) out.push(['sample', `The desk's market-stats study covers ${n} London trading days, from ${span}.`]);
  const R = F.rates;
  const a = say(R['PD|touch_either|all'], `Price traded back to yesterday's high or its low`); if (a) out.push(['pd-either', a]);
  const b = say(R['PD|touch_both|all'], `It took out both ${RANGE_SAY.PD} in the same day`); if (b) out.push(['pd-both', b]);
  const c = say(R['PD|other_after_first|in'], `Once price broke one side of yesterday's range, it reached the other side too`); if (c) out.push(['pd-other', c]);
  const d = say(R['ASIA|touch_both|all'], `Later in the day, price traded through both ${RANGE_SAY.ASIA}`); if (d) out.push(['asia-both', d]);
  const d2 = say(R['ASIA|touch_either|all'], `It traded through at least one side of the Asian range`); if (d2) out.push(['asia-either', d2]);
  const f1 = say(R['PD|beyond_0.5W_after_first|in'], `After breaking yesterday's high or low, it went on at least half of yesterday's range further`); if (f1) out.push(['pd-beyond', f1]);
  const dw = R['PD|touch_both|all']?.dow;
  if (Array.isArray(dw) && dw.length === 5 && dw.every(x => Array.isArray(x) && fin(x[0]))) {
    const names = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays'], idx = dw.map((x, i) => [x[0], i]).sort((a, b) => a[0] - b[0]);
    out.push(['pd-dow', `By weekday, the both-sides day was rarest on ${names[idx[0][1]]}, about ${pct(idx[0][0] * 100)}, and commonest on ${names[idx[4][1]]}, about ${pct(idx[4][0] * 100)}, each from about ${dw[idx[0][1]][1]} days.`]);
  }
  const e = R['PD|touch_both|all']?.ev;
  if (e && Array.isArray(e.NFP) && fin(e.NFP[0]) && Array.isArray(e.none) && fin(e.none[0]) && e.NFP[1] >= 30) out.push(['pd-nfp', `On US payrolls days it took out both of yesterday's high and low about ${pct(e.NFP[0] * 100)} of the time, across ${e.NFP[1]} of them, against about ${pct(e.none[0] * 100)} on days with no big release.`]);
  const h = R['PD|touch_both|all'];
  if (h && fin(h.h1) && fin(h.h2)) out.push(['halves', `Split the sample in two and that both-sides day happened on about ${pct(h.h1 * 100)} of days in the first half and ${pct(h.h2 * 100)} in the second${fin(h.r250) ? `; over the last ${h.n250 ?? 250} sessions, about ${pct(h.r250 * 100)}` : ''}.`]);
  const U = table?.frames?.U?.rates;
  if (U) { const g = say(U['GLOBEX|touch_both|in'] ?? U['GLOBEX|touch_both|all'], `In the New York cash session, price traded through both of ${RANGE_SAY.GLOBEX}`); if (g) out.push(['globex-both', g]); }
  if (F.cost_src && /measured/i.test(F.cost_src) && fin(F.cost_pct)) out.push(['cost', `The measured cost of a trade, the spread, is about ${earNum(F.cost_pct)} percent of the price.`]);
  return out;
}
// THE POSITIONING SENTENCE (2026-12-21: "speculators are crowded in the Nasdaq 100, positioned for it to go higher" was flagged as a contradiction in three drafts
// running: the desk reads the same report as crowded AGAINST a falling trend, with a net bet of only 2% of open interest). Says the side, how extreme, the size
// of the net bet, the 13-week trend and our test's verdict, from /api/cot-state's own fields (js/cotState.js). Never the words long or short (the podcast's lint).
export function cotSay(name, cv, reportDate) {
  const when = `In the latest CFTC report, for positions on ${isoDayWords(reportDate)},`;
  if (!cv?.crowd) return `${when} speculators' positioning in ${name} is not at an extreme.`;
  const up = cv.crowd > 0, pct = Number.isFinite(+cv.pct) ? Math.round(up ? +cv.pct : 100 - +cv.pct) : null;
  const out = [`${when} speculators are positioned for ${name} to go ${up ? 'higher' : 'lower'}${pct != null ? `, more one-sided than in ${pct} percent of past reports` : ''}.`];
  if (Number.isFinite(+cv.share)) out.push(`The net bet itself is about ${Math.round(Math.abs(+cv.share) * 10) / 10} percent of open interest.`);
  if (cv.trend) out.push(cv.trend === cv.crowd ? `The price trend over the last 13 weeks has gone the same way, so they are crowded with the trend.` : `But the price trend over the last 13 weeks has been ${cv.trend > 0 ? 'up' : 'down'}, so they are crowded against the trend.`);
  if (cv.verdict === 'null') out.push('Our own test of this state found it was not a reversal signal.');
  out.push('That says who would have to act if they were wrong, not which way price goes.');
  return out.join(' ');
}

export function profilePack({ inst, table, core = null, cot = null, evidenceHits = [], nowMs }) {
  const p = packer(), name = MARKET_SAY[inst] ?? inst, src = `analysis/output/market-stats/web/${inst}.json (market-stats study, CONTEXT)`;
  p.push('intro', 'market', `This episode's market is ${name}.`, 'desk notes');
  for (const [id, say] of statFacts(inst, table)) p.push(id === 'adr' || id === 'cost' ? 'market' : 'numbers', `ms-${id}`, say, src, table?.frames?.L?.last ?? null);
  p.push('numbers', 'ms-grade', 'These base rates are graded CONTEXT in the Evidence Book: descriptions of past days beside a random walk, not predictions and not a trading signal.', 'js/deskEvidence.js (market-stats)');
  const cbv = cbFromCore(core), banks = cbv?.banks ?? {};
  for (const c of ccysOf(inst)) {
    const b = banks[c], m0 = b?.path?.meetings?.[0]; if (!b) continue;
    if (m0 && fin(m0.stepBp)) {
      const flat = Math.abs(m0.stepBp) < 2;
      p.push('priced', `path-${c}`, flat ? `For ${BANK[c]}'s next meeting, on ${isoDayWords(m0.date)}, futures price almost no change.` : `For ${BANK[c]}'s next meeting, on ${isoDayWords(m0.date)}, futures price about ${earNum(Math.abs(m0.stepBp))} basis points of ${m0.stepBp < 0 ? 'cutting' : 'hiking'}.`, '/api/core/cb-pricing', b.asOf ?? null);
    }
    if (fin(b.policy)) p.push('priced', `policy-${c}`, `${BANK[c]}'s policy rate is ${rateNum(b.policy)} percent.`, '/api/core/cb-pricing', b.asOf ?? null);
  }
  const ck = COT_KEY[inst], cv = ck ? cot?.instruments?.[ck] : null;
  if (cv && cot?.reportDate) p.push('priced', 'cot', cotSay(name, cv, cot.reportDate), '/api/cot-state', cot.reportDate);
  for (const e of (evidenceHits ?? []).slice(0, 3)) p.push('numbers', `ev-${e.id}`, `Another test on the desk: the claim that ${lower1(claimSay(e, 280))}. ${gradeLine(e)}.`, `js/deskEvidence.js (${e.id})`);
  return finish('profile', nowMs, p, {
    topic: { id: inst, title: name }, extraTerms: ['base rate', 'priced in'], allow: TEARDOWN_ALLOW, episodeTitle: `Market Profiles: ${name}`,
    desc: `Market Profiles: ${name}. What it is, what drives it, measured facts from our own data beside a random walk, and what is priced now.`,
    brief: [
      'SHOW: Market Profiles. One market, properly. Chapter "The market": what it is, where and when it trades, who trades it and what drives it, with more macro (central banks, rates, the economy behind it). This part may be general knowledge, but every number, date and historical event must come from the facts.',
      'Chapter "By the numbers": the measured facts, each with its sample and the random-walk comparison. Make it a round: each host brings one fact, and Graham grades how solid it is out of ten (sample size, both halves of the sample, the gap from the random walk). When the market matches the random walk, say plainly that this is ordinary volatility, not a pattern. Say digits for Graham\'s scores; they are his opinion.',
      'Every fact must link back to trading: what it means for range, timing, liquidity or positioning. No trivia for its own sake, and never which way price goes.',
      'Chapter "What is priced": the central-bank pricing and positioning facts.',
    ],
  });
}

// ── RELEASE PREVIEW: the night before a big release ──
/** The big releases on a London date: high impact, a known family, not a speech. [{ country, ms, rows, family }] grouped by minute, at most 3. */
export function bigReleasesOn(events, dateIso) {
  const rows = (Array.isArray(events) ? events : events?.events ?? []).map(e => ({ ...e, ms: fin(+e?.ms) ? +e.ms : Date.parse(String(e?.time ?? '').replace(' ', 'T') + 'Z') }))
    .filter(e => fin(e.ms) && london(e.ms).date === dateIso && String(e.impact).toLowerCase() === 'high' && !SPEECH_RE.test(String(e.event ?? '')));
  const g = new Map();
  for (const e of rows.sort((a, b) => a.ms - b.ms)) { const k = `${e.country}|${e.ms}`; const x = g.get(k); if (x) x.rows.push(e); else g.set(k, { country: e.country, ms: e.ms, rows: [e] }); }
  // a minute counts when one of its rows is a known family (payrolls, CPI, a rate decision...); that row leads, the others at the same minute come with it
  const out = [];
  for (const x of g.values()) { const i = x.rows.findIndex(e => familyOf(e.event, e.country)); if (i < 0) continue; const lead = x.rows[i]; out.push({ ...x, rows: [lead, ...x.rows.filter((_, j) => j !== i)], family: familyOf(lead.event, lead.country) }); }
  return out.slice(0, 3);
}
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function previewPack({ groups, history = {}, rr = null, core = null, oddsPre = [], evidence = [], relRows = [], book = null, nowMs }) {
  const p = packer();
  if (!groups?.length) return null;
  const ccys = new Set();
  for (const [gi, gr] of groups.entries()) {
    const when = london(gr.ms), ccy = CTRY_CCY[gr.country] ?? null; if (ccy) ccys.add(ccy);
    const names = gr.rows.slice(0, 3).map(e => `${e.event}${e.estimate ? `, forecast ${e.estimate}` : ''}${e.prev ? `, last time ${e.prev}` : ''}`).join('; ');
    p.push('upcoming', `up-${gi}`, `${when.weekday} ${when.day} ${when.month} at ${when.hm} London time: ${CCY_NAME[ccy] ?? gr.country} ${names}.`, '/api/events (ForexFactory)', new Date(gr.ms).toISOString());
    if (WHY_FAMILY[gr.family]) p.push('upcoming', `why-${gi}`, `Why it matters: ${String(gr.rows[0].event).replace(/\s*\(.*\)$/, '')} is ${WHY_FAMILY[gr.family]}.`, 'desk notes (WHY_FAMILY)');
    const h = history[`${gr.country}|${gr.rows[0].event}`] ?? [];
    for (const [i, x] of h.slice(0, 4).entries()) {
      const d = new Date(x.ms ?? Date.parse(`${x.date}T12:00:00Z`)), mo = MONTH[d.getUTCMonth()];
      if (x.actual == null || x.forecast == null) continue;
      p.push('history', `hist-${gi}-${i}`, `In ${mo} ${d.getUTCFullYear()} it came in at ${x.actual} against a forecast of ${x.forecast}${x.beat === 'above' ? ', above forecasts' : x.beat === 'below' ? ', below forecasts' : ', in line'}.`, '/api/release-history (surprise store)', x.date ?? null);
    }
    // the release scenarios (owner 2026-12-13, js/core/releaseScenarios.js; the Week Ahead programme and the Letter say the same counts): which way the main market went in the
    // first half hour after a beat and after a miss, with n, and always the tested line that it has not held to the close
    const bl = book ? bookLines(bookFor(book, { ccy, event: gr.rows[0].event, also: gr.rows.slice(1) }) ?? {}) : null;      // the release book first (2026-12-14), then the 2024-on study
    if (bl?.lines.length) p.push('history', `scen-${gi}`, `${bl.lines.join(' ')}${bl.cases.length ? ` ${SCEN_CAVEAT}` : ''}`, 'analysis/output/release-book (the release book, 2016-2025)', null);
    const sc = bl?.lines.length ? { direction: null } : casesFor(relRows, gr.family, idsFor(ccy));
    if (sc.direction) p.push('history', `scen-${gi}`, `${sc.cases.map(c => c.text).join(' ')} ${SCEN_CAVEAT}`, 'analysis/output/release_layer1 (the release study, first 30 minutes)', sc.direction.to ?? null);
    const past = [...(rr?.live ?? []), ...(rr?.recent ?? [])].filter(x => x.family === gr.family), by = {};
    for (const x of past) for (const m of x.markets ?? []) if (fin(m.m30)) (by[m.label] ??= { unit: m.unit, v: [] }).v.push(Math.abs(m.m30));
    const med = a => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
    const top = Object.entries(by).filter(([, o]) => o.v.length >= 3).map(([k, o]) => [k, o.unit, med(o.v), o.v.length]).sort((a, b) => b[3] - a[3]).slice(0, 2);
    if (top.length) p.push('history', `usual-${gi}`, `On the desk's record of the last ${past.length} of these, the typical first half hour moved ${top.map(([k, u, v]) => `${k} about ${u === 'bp' ? `${earNum(v)} basis points` : pct(v)}, either way`).join(', and ')}. That is a base rate for size, not a prediction.`, '/api/release-reactions (history by family)');
  }
  const fams = new Set(groups.map(g => g.family));
  for (const [id, b] of Object.entries(BASE_RATES)) {
    if (b.families && ![...fams].some(f => b.families.includes(f))) continue;
    const e = (evidence ?? []).find(x => x?.id === id); if (!e) continue;
    p.push('history', `base-${id}`, `${b.say} ${gradeLine(e)}.`, `js/deskEvidence.js (${id})`, e.date ?? null);
  }
  const cbv = cbFromCore(core), banks = cbv?.banks ?? {};
  for (const c of [...ccys, ...(ccys.has('USD') ? [] : ['USD'])]) {
    const b = banks[c], m0 = b?.path?.meetings?.[0]; if (!m0 || !fin(m0.stepBp)) continue;
    const flat = Math.abs(m0.stepBp) < 2;
    p.push('priced', `path-${c}`, flat ? `For ${BANK[c]}'s meeting on ${isoDayWords(m0.date)}, futures price almost no change.` : `For ${BANK[c]}'s meeting on ${isoDayWords(m0.date)}, futures price about ${earNum(Math.abs(m0.stepBp))} basis points of ${m0.stepBp < 0 ? 'cutting' : 'hiking'}, a chance of a move of roughly ${earNum(m0.probMove * 100)} percent.`, '/api/core/cb-pricing', b.asOf ?? null);
  }
  for (const [i, l] of (oddsPre ?? []).slice(0, 2).entries()) p.push('priced', `odds-${i}`, `${noDot(l)}. Prediction-market odds are context on this desk, not a tested signal.`, '/api/event-odds (Kalshi)');
  const head = groups[0], hn = `${CCY_NAME[CTRY_CCY[head.country]] ?? head.country} ${String(head.rows[0].event).replace(/\s*\(.*\)$/, '')}`;
  return finish('preview', nowMs, p, {
    topic: { id: `${london(head.ms).date}-${head.country}-${head.family}`, title: hn }, extraTerms: ['consensus', 'surprise', 'priced in'], episodeTitle: `Release preview: ${hn}`,
    desc: `The night before ${hn}: what is due, why it matters, how the last few came in, and what is priced. Never which way.`,
    brief: [
      'SHOW: Release preview, the night before a big release, about five minutes. Sophie hosts; Hannah carries the macro (why it matters, what the central bank is watching); Tom carries the record (how the last few came in, the usual first half hour, the base rates with grades).',
      'Explain what the consensus is and why the reaction follows the surprise, not the number. Say what is priced, and what would count as a surprise either way, without ever saying which is more likely or which way markets will go.',
      'Where the record gives it, say which way the main market went in the first half hour after past beats and misses, with the count, and always add that in our tests that first move did not hold to the close. It is history, never a call on tomorrow.',
    ],
  });
}

// ── RESEARCH DIARY (private): the week on the research board (analysis/output/research-board/board.json) ──
const COL_SAY = { idea: 'an idea, not started', brief: 'a brief waiting for the go', running: 'being run now', forward: 'on a forward check', done: 'done' };
/** Cards with a log entry in the 7 days to `today`, newest first; and the queue (briefs and ideas) for "what is next". */
export function diaryCards(board, today) {
  const from = new Date(Date.parse(`${today}T12:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10);
  const cards = Array.isArray(board?.cards) ? board.cards : [];
  const recent = cards.map(c => ({ c, log: (Array.isArray(c?.log) ? c.log : []).filter(l => Array.isArray(l) && String(l[0]) >= from && String(l[0]) <= today) })).filter(x => x.log.length)
    .sort((a, b) => (a.log.at(-1)[0] < b.log.at(-1)[0] ? 1 : -1));
  const queue = cards.filter(c => c?.column === 'brief' || c?.column === 'running').slice(0, 5);
  return { recent: recent.slice(0, 8), queue, from };
}
/** "8 pieces of work moved on the research board this week, including: <title> (null); ..." within 600 characters: whole titles only. */
export function diaryDesc(recent) {
  const n = recent.length, names = recent.map(({ c }) => `${clip(c.title, 130)}${c.verdict ? ` (${String(c.verdict).toLowerCase()})` : ''}`);
  const say = k => `${n} piece${n === 1 ? '' : 's'} of work moved on the research board this week${k < n ? ', including' : ''}: ${names.slice(0, k).join('; ')}. Then what is next.`;
  let k = n; while (k > 1 && say(k).length > 590) k--;
  return say(k);
}
export function diaryPack({ board, today, nowMs }) {
  const p = packer(), { recent, queue, from } = diaryCards(board, today), src = 'analysis/output/research-board/board.json';
  if (!recent.length) return null;
  p.push('intro', 'count', `On the research board this week, ${recent.length} pieces of work moved, from ${isoDayWords(from)} to ${isoDayWords(today)}.`, src);
  for (const [i, { c, log }] of recent.entries()) {
    p.push('diary', `card-${i}`, `${clip(c.title, 160)}${c.verdict ? `, verdict ${String(c.verdict).toUpperCase()}` : ''}, now ${COL_SAY[c.column] ?? c.column}.`, src);
    if (c.theory) p.push('diary', `card-${i}-q`, `The question: ${noDot(clip(c.theory, 300))}.`, src);
    for (const [j, l] of log.slice(-3).entries()) p.push('diary', `card-${i}-log-${j}`, `On ${isoDayWords(l[0])}: ${noDot(clip(l[1], 400))}.`, src, l[0]);
    if (c.outcome && c.column === 'done') p.push('diary', `card-${i}-out`, `The outcome: ${noDot(clip(c.outcome, 400))}.`, src);
    if (c.next) p.push('next', `card-${i}-next`, `Next for ${clip(c.title, 80)}: ${noDot(clip(c.next, 300))}.`, src);
  }
  for (const [i, c] of queue.entries()) p.push('next', `queue-${i}`, `In the queue: ${clip(c.title, 160)}, ${COL_SAY[c.column] ?? c.column}.`, src);
  return finish('diary', nowMs, p, {
    topic: { id: today, title: `the week to ${isoDayWords(today)}` }, episodeTitle: `Research diary: the week to ${isoDayWords(today)}`,
    desc: diaryDesc(recent),
    brief: [
      'SHOW: Research diary, PRIVATE: for the owner only. The week on the research board, as three colleagues catching up: what was tested, what came back, and what is next. Tom reports the work; Graham asks whether each verdict is honest (in-sample or not, costs, the benchmark, the sample); Sophie keeps it plain and asks "so what does that change?".',
      'Say every NULL as plainly as every pass, with no softening and no overselling of the next idea. Keep each verdict word (VALIDATED, NULL, UNDERPOWERED, CONTEXT) as given.',
    ],
  });
}
