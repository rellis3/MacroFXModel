// js/core/paperStatus.js: "DOES IT STILL WORK?" for a paper in the library (owner, 2026-12-23: the Courtroom was not what was wanted; the useful part was why a
// published idea is not an edge any more, and it belongs with the paper). Rules only, no model call, and nothing is claimed that is not on file:
//   - the status comes ONLY from Evidence Book tests that NAME the paper (citing: two of its authors, or one with its year), by their shown verdict. Tests that merely share
//     words with it (paperCatalog deskLinks) never enter this section (the page links them elsewhere): on 154 real titles that match put an FX hedging test beside a paper
//     on hedge funds in convertible bonds and called it "held up" (2026-12-23). So most papers read "Not tested here", which is the truth.
//   - a doubt is either the desk's own reading of the paper (its caveats; whether it checked fresh data or counted costs) or a line of a citing test that names a cause and
//     counts against (courtroom.js buildInquest and sideOf). A mention of costs in the paper's favour is not a doubt.
// Pure. Tested in paperStatus.test.mjs.
import { buildInquest, sentences } from './courtroom.js';
const str = v => (typeof v === 'string' ? v.trim() : ''), cut = (s, n) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);
export const STATUS = {
  untested: { word: 'Not tested here', tone: '', text: 'None of our tests names this paper, so we cannot say whether it still works.' },
  against: { word: 'Did not hold up here', tone: 'bad', text: 'We tested this idea ourselves and found nothing.' },
  mixed: { word: 'Mixed', tone: 'warn', text: 'We tested this idea ourselves more than once. Some of it held up and some of it did not.' },
  held: { word: 'Held up here', tone: 'good', text: 'We tested this idea ourselves and it passed, on our data and in our period.' },
  unsettled: { word: 'Tested, not settled', tone: 'warn', text: 'We tested this idea ourselves, but the result is not a clear yes or no.' },
};
export const WORD = { VALIDATED: 'held up', NULL: 'found nothing', UNDERPOWERED: 'too little data to say', CONTEXT: 'background only', UNCONFIRMED: 'under review' };
const CAUSE = { arbitraged: 'It may have faded once people knew about it', 'never-real': 'It may have been luck in the data', costs: 'Trading costs may eat it', regime: 'Markets may have changed', 'too-small': 'It may be too small to trade' };

const plain = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** The entries that name this paper: two of its authors, or one author with the paper's year (a year either side: working paper and journal dates differ). */
export function citing(paper, evidence) {
  const names = [...new Set((Array.isArray(paper?.authors) ? paper.authors : []).map(a => plain(a).replace(/\bet al\.?/i, '').trim().split(/\s+/).at(-1)?.replace(/[^A-Za-z-]/g, '') ?? '').filter(x => x.length >= 3))], y = +paper?.year; if (!names.length) return [];
  const rx = names.map(x => new RegExp(`\\b${x}\\b([^;]{0,20}?\\b((?:19|20)\\d\\d)\\b)?`));
  return (evidence ?? []).filter(e => { const t = plain(`${e?.claim} ${e?.result} ${e?.use}`), m = rx.map(q => q.exec(t)).filter(Boolean); return m.length >= 2 || m.some(h => y && h[2] && Math.abs(+h[2] - y) <= 1); });
}
/** paper: the library's paper object (with notes, authors, year); cited: the entries from citing(). */
export function paperStatus(paper, cited = []) {
  const n = paper?.notes && typeof paper.notes === 'object' ? paper.notes : {}, q = buildInquest(paper, cited), has = w => q.related.some(r => r.settled && r.word === w);
  const id = !q.related.length ? 'untested' : has('VALIDATED') ? (has('NULL') ? 'mixed' : 'held') : has('NULL') ? 'against' : 'unsettled', doubts = [];
  for (const c of q.causes) { const x = c.exhibits.find(e => e.source === 'evidence'); if (x) doubts.push({ label: CAUSE[c.id] ?? c.label, text: cut(x.text, 260), from: x.id }); }
  if (str(n.outOfSample).toLowerCase() === 'no') doubts.push({ label: 'Not checked on fresh data', text: 'The authors tested it on the same data they found it in.', from: null });
  if (str(n.costs).toLowerCase() === 'no') doubts.push({ label: 'Costs left out', text: 'The result does not take off trading costs.', from: null });
  const cav = (Array.isArray(n.caveats) ? n.caveats : [n.caveats]).map(str).filter(Boolean).slice(0, 2); for (const t of cav) doubts.push({ label: 'A limit of the paper', text: cut(t, 260), from: null });
  return { id, ...STATUS[id], claim: str(n.claim), effect: str(n.effect), read: !!str(n.claim), tests: q.related.map(r => ({ id: r.id, word: r.word, says: WORD[r.word] ?? r.word, claim: cut(r.claim, 200), result: cut(sentences(r.result)[0] ?? '', 240) })),
    doubts: doubts.slice(0, 5), change: str(n.testHere) || (q.related.length ? 'A longer or larger test than ours, with costs, that comes out clearly one way.' : 'A like-for-like test of this paper on our own data, with costs. Nobody has run one here.'), planned: !!str(n.testHere) };
}
