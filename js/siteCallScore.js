/**
 * The site's PUBLISHED calls against the day (owner, one answer per quantity; 2026-12-23).
 *
 * Until 23 December 2026 the evening edition and the "Yesterday, reviewed" pages reviewed the Head's OWN paper book (run.head.book of the STORED run:
 * the scored object of forge/DESK_ANALYST_PIPELINE_PREREG.md), while every page that morning had shown the bias system's call. On 23 December the
 * evening edition printed "GBP/AUD long" on a day the site said SHORT, and "15 cards with a view" on a day the site carried 9 calls. What is printed
 * for a reader is now the published calls; the desk's own book is still scored, unchanged, for its pre-registered test (js/deskScore.js).
 *
 * The method is deskScore's own (08:00 to 21:00 London, in u, clipped at 3), with every LONG or SHORT call weighted the same: a published call has no
 * size. DESCRIPTIVE: one day of calls, not a test of the bias system and not evidence of an edge.
 *
 * Pure. pub = the PUBLIC run (js/deskPublic.js publicRun). Tested in js/siteCallScore.test.mjs.
 */
import { scoreDay } from './deskScore.js';
import { movers } from './deskReflect.js';

const LIVE = new Set(['LONG', 'SHORT']);
/** The public cards as the score and the day charts read them: the same weight on every call, none on the rest. */
export const equalCards = pub => Object.fromEntries(Object.entries(pub?.head?.book?.instruments ?? {}).map(([n, c]) => [n, { ...c, rating: LIVE.has(c.call) ? c.call : 'FLAT', size: LIVE.has(c.call) ? 1 : 0 }]));

/** The published calls of the day, scored. null when the public book has no calls to read (a run from before the bias system's calls were stored). */
export function siteCallScore(pub, barsByInst, { seed } = {}) {
  const b = pub?.head?.book; if (!b?.call?.available) return null;
  const instruments = equalCards(pub), run = { ...pub, control: null, head: { ...pub.head, book: { ...b, instruments } } };
  const s = scoreDay(run, barsByInst ?? {}, seed == null ? {} : { seed }), mv = movers(run, s), ok = Object.values(s.cards).filter(c => !c.missing);
  return { of: 'published calls', date: s.date, asOf: b.call.asOf ?? null, late: !s.eligible, S: s.S, live: s.live, scored: s.scored, missing: s.missing, right: ok.filter(c => c.R > 0).length, race: s.race,
    placebo: s.placebo, validated: b.call.validated ?? 0, untested: b.call.untested ?? 0, cards: s.cards, movers: mv, tone: b.global?.toneFrom === 'core risk state' ? b.global.tone : null };
}
/** The one line a writer or a page says about it. */
export function siteCallLine(x) {
  if (!x) return '';
  if (!x.live) return 'The site carried no call this morning, so there is nothing to mark.';
  if (x.S == null) return `The site carried ${x.live} calls; none could be marked (no prices).`;
  return `${x.right} of the site's ${x.scored} published calls finished on their side; the average was ${x.S > 0 ? '+' : ''}${x.S.toFixed(2)} u, every call weighted the same (${x.validated ? `${x.validated} on a validated rule, ` : ''}${x.untested} untested lean${x.untested === 1 ? '' : 's'}).`;
}
