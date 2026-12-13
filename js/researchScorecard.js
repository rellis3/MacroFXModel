/**
 * The agent scorecard (2026-12-13): what the research rooms' agents recommended, set against what the register later did.
 *
 * Nothing here judges an idea. It counts: for the Head of Research, each next step it gave (quick-test, architect,
 * preregister, park, drop) and how many of those rooms reached a register row, a result or a banked verdict, with the
 * verdict words; for each seat (quant, macro, flow and the guests), how many proposals it made, how many the Head
 * built into a plan, how often its answers drew a peer-review error, overclaim or contradiction, and the verdicts of
 * the rooms it was built into. Counts over a few dozen rooms are small: the label says so, and the hub shows it.
 *
 * Pure. Inputs: the research cases (KV research_cases), the register rows with verdicts (js/researchHub.js withVerdicts)
 * and the joined agenda cards (joinAgendas), through js/researchRoom.js registerLinks. Tested in js/researchScorecard.test.mjs.
 */
import { registerLinks } from './researchRoom.js';
import { LENSES, NEXT_STEPS, lensIds } from './researchCase.js';

export const LABEL = 'counts of recommendations against the register, not a judgement of anyone; small numbers';
const RANK = { none: 0, claimed: 1, running: 2, results: 3, forward: 3, banked: 4, explored: 4, parked: 1 };
const STAGE = { CLAIMED: 'claimed', REGISTERED: 'claimed', DRAFT: 'claimed', RUNNING: 'running', 'RE-RUN': 'running', RESULTS: 'results', FORWARD: 'forward', BANKED: 'banked', EXPLORATORY: 'explored', DONE: 'explored', PARKED: 'parked', ABANDONED: 'parked' };
const VERDICTS = ['validated', 'null', 'underpowered', 'context'];

/** The furthest the register took a room: { stage, verdicts[] } from its links. */
export function roomOutcome(links) {
  let stage = 'none', rank = 0; const verdicts = new Set();
  for (const l of links ?? []) {
    const s = STAGE[String(l.status ?? '').toUpperCase()] ?? 'claimed';
    if ((RANK[s] ?? 1) > rank) { rank = RANK[s] ?? 1; stage = s; }
    for (const v of String(l.verdict ?? '').toLowerCase().split(/[,\s]+/)) if (VERDICTS.includes(v)) verdicts.add(v);
  }
  return { stage, verdicts: [...verdicts] };
}

const emptyStep = () => ({ rooms: 0, reachedRegister: 0, results: 0, banked: 0, verdicts: Object.fromEntries(VERDICTS.map(v => [v, 0])) });
const emptySeat = () => ({ rooms: 0, proposals: 0, built: 0, errors: 0, overclaims: 0, contradictions: 0, reviewed: 0, builtBanked: 0, verdicts: Object.fromEntries(VERDICTS.map(v => [v, 0])) });

/**
 * -> { label, rooms, reviewed, head: { byStep: { step: {...} }, agreement }, seats: { lens: {...} }, modelSplit: { model: { reviewed, errors, overclaims, contradictions } } }
 * `agreement`: rooms where the Head said park or drop and the register still banked a validated result (a miss), and
 * rooms where it said preregister or architect and the result was null (a cost): both counted, neither blamed.
 */
export function headScorecard(cases, { rows = [], cards = [] } = {}) {
  const byStep = Object.fromEntries(NEXT_STEPS.map(s => [s, emptyStep()]));
  const seats = {}, modelSplit = {};
  const seat = l => (seats[l] ??= emptySeat());
  let reviewed = 0, parkedThenValidated = 0, pushedThenNull = 0;
  for (const c of cases ?? []) {
    const rv = c.reviews?.at?.(-1) ?? null;
    const links = registerLinks(c, { cards, rows }), out = roomOutcome(links);
    const builds = new Set((c.reviews ?? []).flatMap(r => r.plan?.builds ?? []));
    const spoke = new Set((c.rounds ?? []).flatMap(r => Object.keys(r.answers ?? {})).concat((c.room?.talk ?? []).filter(t => !t.pass && t.who && !['owner', 'system', 'head'].includes(t.who)).map(t => t.who)));
    for (const l of spoke) {
      const s = seat(l); s.rooms++;
      const ids = lensIds(c, l); s.proposals += ids.length;
      const mine = ids.filter(id => builds.has(id)).length; s.built += mine;
      if (mine && out.stage === 'banked') { s.builtBanked++; for (const v of out.verdicts) s.verdicts[v]++; }
    }
    for (const r of c.reviews ?? []) {
      const model = modelKey(c, r);
      for (const [l, pr] of Object.entries(r.peerReview ?? {})) {
        const s = seat(l); s.reviewed++; s.errors += pr.errors?.length ?? 0; s.overclaims += pr.overclaims?.length ?? 0; s.contradictions += pr.contradictions?.length ?? 0;
        const m = (modelSplit[model] ??= { reviewed: 0, errors: 0, overclaims: 0, contradictions: 0 });
        m.reviewed++; m.errors += pr.errors?.length ?? 0; m.overclaims += pr.overclaims?.length ?? 0; m.contradictions += pr.contradictions?.length ?? 0;
      }
    }
    if (!rv?.nextStep || !byStep[rv.nextStep]) continue;
    reviewed++;
    const st = byStep[rv.nextStep]; st.rooms++;
    if (out.stage !== 'none') st.reachedRegister++;
    if (['results', 'forward', 'banked', 'explored'].includes(out.stage)) st.results++;
    if (out.stage === 'banked') { st.banked++; for (const v of out.verdicts) st.verdicts[v]++; }
    if (['park', 'drop'].includes(rv.nextStep) && out.verdicts.includes('validated')) parkedThenValidated++;
    if (['preregister', 'architect'].includes(rv.nextStep) && out.stage === 'banked' && out.verdicts.includes('null') && !out.verdicts.includes('validated')) pushedThenNull++;
  }
  for (const l of LENSES) seat(l);
  return { label: LABEL, rooms: (cases ?? []).length, reviewed, head: { byStep, agreement: { parkedThenValidated, pushedThenNull } }, seats, modelSplit };
}

/** Which model family the core seats answered on in the round the review follows: the room's seatsModel when set, else the one model the answers name, else 'default'. */
function modelKey(c, review) {
  const round = (c.rounds ?? []).find(r => r.n === review.afterRound) ?? c.rounds?.at?.(-1);
  const models = new Set(Object.values(round?.answers ?? {}).map(a => a?.model).filter(Boolean));
  if (c.room?.seatsModel && c.room.seatsModel !== 'default') return c.room.seatsModel;
  if (models.size === 1) { const name = [...models][0]; return /claude|deepseek|gpt|gemini|grok/i.exec(name)?.[0].toLowerCase() ?? name.slice(0, 30); }
  return 'default';
}

/** The scorecard as plain lines for a prompt or a log. */
export function scorecardText(sc) {
  if (!sc) return '(no scorecard)';
  const out = [`${sc.label}. ${sc.rooms} rooms, ${sc.reviewed} with a Head verdict.`];
  for (const [step, s] of Object.entries(sc.head.byStep)) if (s.rooms) out.push(`- Head said ${step}: ${s.rooms} rooms, ${s.reachedRegister} reached the register, ${s.banked} banked${s.banked ? ` (${VERDICTS.filter(v => s.verdicts[v]).map(v => `${s.verdicts[v]} ${v}`).join(', ')})` : ''}`);
  if (sc.head.agreement.parkedThenValidated) out.push(`- parked or dropped, later validated: ${sc.head.agreement.parkedThenValidated}`);
  if (sc.head.agreement.pushedThenNull) out.push(`- preregister or architect, banked null: ${sc.head.agreement.pushedThenNull}`);
  for (const [l, s] of Object.entries(sc.seats)) if (s.rooms || s.reviewed) out.push(`- ${l}: ${s.rooms} rooms, ${s.proposals} proposals, ${s.built} built into a plan, peer review flagged ${s.errors} errors / ${s.overclaims} overclaims / ${s.contradictions} contradictions over ${s.reviewed} reviews${s.builtBanked ? `; built-into rooms banked ${s.builtBanked} (${VERDICTS.filter(v => s.verdicts[v]).map(v => `${s.verdicts[v]} ${v}`).join(', ')})` : ''}`);
  return out.join('\n');
}
