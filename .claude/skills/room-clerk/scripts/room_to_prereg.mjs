#!/usr/bin/env node
// Room clerk: a research room (research.html) -> a pre-registration draft and a register row. Code carries what the Head of
// Research decided into the research protocol, so nobody re-types it. The draft is a DRAFT: every <TODO> is filled by the
// session before the prereg commit, and nothing in it is a result.
//
//   node room_to_prereg.mjs <room-id>              reads the room from the shared shelf (GET /api/research-shared/rooms, bearer
//                                                  env RESEARCH_READ_TOKEN or ROE_PUSH_TOKEN; never on the command line). The list
//                                                  route carries the Head's plan, headline and next step and six remarks only.
//   node room_to_prereg.mjs --from-json <file>     a saved JSON of GET /api/research-room?id=<id> (the room view, with its timeline)
//                                                  or of the raw case (rounds, reviews, room). Carries the brief, the on-file list,
//                                                  every round and the Head's agree / disagree, so the draft is fuller.
//   options: [--slug s] [--branch b] [--out forge/<STEM>_PREREG.md] [--register] [--date YYYY-MM-DD] [--root dir] [--dry-run]
//
// Writes forge/<STEM>_PREREG.md only if it does not exist (exit 2). Prints the register row; with --register appends it to the
// Active table of plans/RESEARCH_REGISTER.md as CLAIMED (exit 3 if the slug already has a row). Node stdlib only; the builders
// are exported and pure (tested in room_to_prereg.test.mjs with a fixture room, no network).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const TODO = '<TODO>';
export const LOCKBOX_CUT = '2026-08-21';
const RESULT_WORDS = /\b(has an edge|is profitable|proven|guarantee[sd]?|always works|risk[- ]free|we found|the test shows|confirmed that|real signal|promising)\b/i;
const LENS_LABEL = { quant: 'Quant', macro: 'Macro', flow: 'Flow', head: 'Head of Research', skeptic: 'Skeptic', volopt: 'Vol & options', rates: 'Rates & curves', theory: 'Theory desk', owner: 'Owner' };
const who = w => LENS_LABEL[w] ?? String(w ?? '?');
const str = (v, n = 2000) => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = v => (Array.isArray(v) ? v.filter(x => x != null) : []);
const cell = (s, n = 300) => str(s, n).replace(/\|/g, '/');          // register cells may not hold '|'
const uniq = a => [...new Set(a.filter(Boolean))];
const todo = (text, hint = '') => `${text ? `${text} ` : ''}${TODO}${hint ? ` ${hint}` : ''}`.trim();

// ── naming ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** lower-kebab slug from a title: at most 6 words, letters and digits only. */
export function slugify(title, { maxWords = 6 } = {}) {
  const words = String(title ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean)
    .filter(w => !['the', 'a', 'an', 'of', 'to', 'in', 'on', 'and', 'or', 'for', 'does', 'do', 'is', 'are', 'vs', 'at', 'by', 'with', 'as'].includes(w));
  return words.slice(0, maxWords).join('-').slice(0, 48).replace(/-+$/, '');
}
export const isSlug = s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(s ?? ''));
export const stemOf = slug => String(slug).toUpperCase().replace(/-/g, '_');
export const preregPath = slug => `forge/${stemOf(slug)}_PREREG.md`;
export const roomLink = id => `research.html#room=${encodeURIComponent(String(id))}`;

// ── one shape for every input ───────────────────────────────────────────────────────────────────────────────────

/**
 * The three shapes a room arrives in -> one: { id, title, question, status, createdAt, source, brief, dataCheck, onFile, papers,
 * rounds[{ n, answers{ lens: { headline, reply } } }], reviews[{ n, afterRound, at, headline, agree[], disagree[{ issue, why, side }],
 * alreadyKnown[{ ref, says }], nextStep, nextStepWhy, plan }], talk[{ who, text }], gaps[] (what this source could not carry) }.
 *  - 'case'   the raw case as stored (rounds, reviews, room)
 *  - 'view'   GET /api/research-room?id= (room, timeline; rounds and reviews rebuilt from the timeline)
 *  - 'shared' one row of GET /api/research-shared/rooms (head.plan, headline, next step, remarks; no brief, no rounds)
 */
export function normaliseRoom(input) {
  if (!input || typeof input !== 'object') throw new Error('the room is not a JSON object');
  const c = input.case ?? input;                                       // allow { case: {...} }
  const room = { v: 1, brief: null, dataCheck: null, onFile: [], library: null, talk: [], ...(c.room ?? {}) };
  const base = { id: str(c.id, 200), title: str(c.title, 200), question: typeof c.question === 'string' ? c.question.trim().slice(0, 1500) : '', status: str(c.status, 20) || 'open',
    createdAt: str(c.createdAt, 40), brief: room.brief ?? null, dataCheck: room.dataCheck ?? null, onFile: arr(room.onFile), papers: arr(room.library?.papers),
    power: room.power && typeof room.power === 'object' ? room.power : null, fromCard: str(room.fromCard, 80) || null, gaps: [] };   // power / fromCard: the room's power clerk and agenda card (2026-12-13), when present
  if (!base.id) throw new Error('the room has no id');
  const review = (rv, i) => ({ n: rv.n ?? i + 1, afterRound: rv.afterRound ?? null, at: str(rv.at, 40), headline: str(rv.headline, 300), agree: arr(rv.agree).map(s => str(s, 400)).filter(Boolean),
    disagree: arr(rv.disagree).map(d => (typeof d === 'string' ? { issue: str(d, 300), why: '', side: '' } : { issue: str(d?.issue, 300), why: str(d?.why, 600), side: str(d?.side, 20) })).filter(d => d.issue),
    alreadyKnown: arr(rv.alreadyKnown).map(k => ({ ref: str(k?.ref, 120), says: str(k?.says, 400) })).filter(k => k.ref),
    questionsForOwner: arr(rv.questionsForOwner).map(q => str(q, 300)).filter(Boolean), nextStep: str(rv.nextStep, 20) || null, nextStepWhy: str(rv.nextStepWhy ?? rv.why, 500), plan: normalisePlan(rv.plan) });

  if (Array.isArray(c.rounds) && Array.isArray(c.reviews)) {           // the raw case
    const rounds = c.rounds.map((r, i) => ({ n: r.n ?? i + 1, answers: Object.fromEntries(Object.entries(r.answers ?? {}).map(([l, a]) => [l, { headline: str(a?.headline, 300), reply: str(a?.reply, 3000) }])) }));
    return { ...base, source: 'case', rounds, reviews: c.reviews.map(review), talk: arr(room.talk).filter(t => !t.pass && str(t.text)).map(t => ({ who: str(t.who, 30), text: str(t.text, 700) })) };
  }
  if (Array.isArray(c.timeline)) {                                     // the room view
    const rounds = new Map(), reviews = [], talk = [];
    for (const m of c.timeline) {
      if (m.kind === 'answer') { const n = m.round ?? 1; if (!rounds.has(n)) rounds.set(n, { n, answers: {} }); rounds.get(n).answers[m.who] = { headline: str(m.headline, 300), reply: str(m.text, 3000) }; }
      else if (m.kind === 'head') reviews.push(review({ ...m, afterRound: m.afterRound ?? null, disagree: m.disagree }, reviews.length));   // afterRound is filled below from the rounds seen before it
      else if (m.kind === 'talk' && !m.pass && str(m.text)) talk.push({ who: str(m.who, 30), text: str(m.text, 700) });
      else if (m.kind === 'brief' && !base.brief) { base.brief = m.brief ?? null; base.dataCheck = m.dataCheck ?? base.dataCheck; }
      else if (m.kind === 'onfile' && !base.onFile.length) base.onFile = arr(m.entries);
      else if (m.kind === 'library' && !base.papers.length) base.papers = arr(m.papers);
    }
    // a head message in the timeline sits right after its round's answers; afterRound is not carried, so take the last round seen before it
    let seen = 0; const ordered = [];
    for (const m of c.timeline) { if (m.kind === 'answer') seen = Math.max(seen, m.round ?? 1); if (m.kind === 'head') ordered.push(seen); }
    reviews.forEach((rv, i) => { if (rv.afterRound == null) rv.afterRound = ordered[i] ?? seen; });
    const gaps = ['the room view carries the Head\'s disagree list as issue titles only (no positions, no why) and no alreadyKnown refs'];
    return { ...base, source: 'view', rounds: [...rounds.values()].sort((a, b) => a.n - b.n), reviews, talk, gaps };
  }
  if (c.head !== undefined || Array.isArray(c.remarks)) {              // one row of the shared list
    const rv = c.head ? [review({ headline: c.head.headline, nextStep: c.head.nextStep, nextStepWhy: c.head.why, plan: c.head.plan, afterRound: Number(c.rounds) || null }, 0)] : [];
    const gaps = ['the shared list route (/api/research-shared/rooms) carries no brief, no data check, no on-file list, no rounds and no agree / disagree: §1 to §3 and §7 lean on the plan alone',
      'fetch the room view (GET /api/research-room?id=, dashboard login) from the browser, save it, and re-run with --from-json for a fuller draft'];
    return { ...base, source: 'shared', rounds: Array.from({ length: Number(c.rounds) || 0 }, (_, i) => ({ n: i + 1, answers: {} })), reviews: rv,
      talk: arr(c.remarks).map(t => ({ who: str(t.who, 30), text: str(t.text, 700) })), gaps };
  }
  throw new Error('unknown room shape: expected a raw case (rounds, reviews), a room view (timeline) or a shared-list row (head, remarks)');
}

export function normalisePlan(P) {
  if (!P || typeof P !== 'object') return null;
  const list = v => (Array.isArray(v) ? v.map(x => str(x, 200)).filter(Boolean).join(', ') : str(v, 400));
  const p = { title: str(P.title, 160), variable: str(P.variable, 500), condition: str(P.condition, 400), universe: list(P.universe), horizons: list(P.horizons), benchmark: str(P.benchmark, 300),
    placebo: str(P.placebo, 300), feeds: arr(P.feeds).map(f => str(f, 120)).filter(Boolean), killIf: str(P.killIf, 300), builds: arr(P.builds).map(b => str(b, 160)).filter(Boolean) };
  return p.variable || p.benchmark || p.title ? p : null;
}

/** "1, 5 and 20 sessions" -> ['1', '5', '20 sessions']; also splits on ; / → -> */
export const splitList = s => uniq(String(s ?? '').split(/,|;|→|->|\/|\band\b|\bthen\b/).map(x => x.trim()).filter(Boolean));

export const latestReview = room => room.reviews?.at?.(-1) ?? null;

/** Counts a researcher or the Head gave, with who said them: "n = 240", "240 sessions", "about 180 events". */
export function numbersInRoom(room) {
  const out = [], re = /\b(?:n\s*[=≈~]\s*(\d{2,6})|(\d{2,6})\s+(sessions?|days?|events?|setups?|trades?|observations?|releases?|expir(?:y|ies)|weeks?|months?|years?|bars?|obs))\b/gi;
  const scan = (text, w) => { for (const m of String(text ?? '').matchAll(re)) out.push({ who: who(w), n: Number(m[1] ?? m[2]), unit: m[3] ?? 'n', text: str(text.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40), 160) }); };
  for (const r of room.rounds ?? []) for (const [l, a] of Object.entries(r.answers ?? {})) { scan(a.headline, l); scan(a.reply, l); }
  for (const rv of room.reviews ?? []) { scan(rv.headline, 'head'); scan(rv.nextStepWhy, 'head'); scan(rv.plan?.condition, 'head'); scan(rv.plan?.killIf, 'head'); }
  for (const t of room.talk ?? []) scan(t.text, t.who);
  return out.slice(0, 12);
}

// ── the draft ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The claim as a question: the brief's own question, else the room's question if it is one, else the title with a TODO. */
export function claimQuestion(room) {
  const q = str(room.brief?.question, 240); if (q) return q.endsWith('?') ? q : `${q}?`;
  const first = String(room.question ?? '').split('\n').map(s => s.trim()).find(Boolean) ?? '';
  if (first.endsWith('?')) return first.slice(0, 240);
  const t = latestReview(room)?.plan?.title || room.brief?.title || room.title;
  return `${t} ${TODO} (phrase the claim as a question)`;
}

export function registerQuestion(room) {
  const q = str(room.brief?.question) || str(room.brief?.hypothesis) || String(room.question ?? '').split('\n').map(s => s.trim()).find(Boolean) || room.title;
  return cell(q, 300);
}

/** The cells the plan implies: horizons x conditions, instruments reported separately. */
export function cellsOf(plan) {
  const horizons = splitList(plan?.horizons), conditions = splitList(plan?.condition).length > 1 && /;|\bor\b/.test(plan?.condition ?? '') ? splitList(plan.condition) : (plan?.condition ? [plan.condition] : []);
  const instruments = splitList(plan?.universe);
  const h = horizons.length || 1, k = conditions.length || 1;
  return { horizons, conditions, instruments, scored: h * k, note: `${h} horizon${h === 1 ? '' : 's'} × ${k} condition${k === 1 ? '' : 's'} = ${h * k} scored cell${h * k === 1 ? '' : 's'}${instruments.length > 1 ? `; ${instruments.length} instruments reported separately (${h * k * instruments.length} cells if each instrument is scored on its own)` : ''}` };
}

/** "5 sessions" -> 5, "1 week" -> 5, "1m" / "1 month" -> 21, "60d" -> 60; null when no number leads. */
export function horizonDays(h) {
  const m = /^\s*(\d+)\s*([a-z]*)/i.exec(String(h ?? '')); if (!m) return null;
  const n = Number(m[1]), u = m[2].toLowerCase();
  if (/^(w|wk|wks|week|weeks)$/.test(u)) return n * 5;
  if (/^(m|mo|month|months)$/.test(u)) return n * 21;
  return n;
}
/** The power clerk's row for a plan horizon (room.power.rows: [{ h, nEff, mde, nTail, mdeTail }]), by exact day count; null when none. */
export const powerFor = (power, h) => { const d = horizonDays(h); return d == null ? null : (power?.rows ?? []).find(r => r.h === d) ?? null; };

const flagged = text => (RESULT_WORDS.test(text) ? ` *(result wording in the room: "${text.match(RESULT_WORDS)[0]}". Keep it as a proposal, never as a result.)*` : '');

/**
 * The prereg draft: the research-protocol header block (with the Room row) and the eight PREREG_TEMPLATE sections, filled from the
 * room where the room says it and <TODO> where it does not. opts: { slug, branch, date (YYYY-MM-DD), base (site URL for the room link) }.
 */
export function buildPrereg(room, opts = {}) {
  const slug = opts.slug || slugify(latestReview(room)?.plan?.title || room.brief?.title || room.title || room.id);
  if (!isSlug(slug)) throw new Error(`slug must be lower-kebab: ${slug}`);
  const date = opts.date || new Date().toISOString().slice(0, 10), branch = opts.branch || '<branch>';
  const rv = latestReview(room), plan = rv?.plan ?? null, brief = room.brief ?? null, dc = room.dataCheck ?? null, cells = cellsOf(plan), nums = numbersInRoom(room);
  const notes = [...(room.gaps ?? [])];
  if (!rv) notes.push('the Head of Research has not reviewed this room: no plan, no next step. Ask the Head in the room first, or fill §3 and §4 yourself and say so in §1.');
  else if (!['preregister', 'architect'].includes(rv.nextStep ?? '')) notes.push(`the Head's next step is "${rv.nextStep ?? 'none'}", not preregister or architect. Say in §1 why this room is being registered anyway.`);
  if (rv?.questionsForOwner?.length) notes.push(`the Head left questions for the owner: ${rv.questionsForOwner.join(' / ')}`);
  const L = [];

  // title + header
  L.push(`# ${slug} — ${claimQuestion(room)}`, '', `**Pre-registered ${date}, before any outcome was computed.**`, '',
    `> Draft by the room-clerk skill from research room \`${room.id}\` on ${date} (source: ${room.source}). Every \`${TODO}\` is filled by the session before the`,
    `> prereg commit, with the research-protocol rules and the Evidence Book in hand. Nothing here is a result: the room made proposals, the Head made a plan.`, '');
  const feeds = plan?.feeds?.length ? plan.feeds.join(', ') : '';
  const catIds = (dc?.variables ?? []).flatMap(v => v.components ?? []).map(c => `${c.id}${c.have ? '' : ' (missing)'}`);
  const dataCell = [plan?.universe ? `instruments ${plan.universe}` : `instruments ${TODO}`, `bar type ${TODO}`, `window ${TODO} → ${LOCKBOX_CUT} (lockbox cut: sessions after it are the holdout; say why if the study needs them)`,
    feeds ? `feeds: ${feeds}` : '', catIds.length ? `catalogue series: ${uniq(catIds).join(', ')}` : ''].filter(Boolean).join('; ');
  L.push('| | |', '|---|---|', `| ID / ledger id | \`${slug}\` |`, `| Room | ${roomLink(room.id)} (room \`${room.id}\`${rv ? `, Head review ${rv.n ?? ''} after round ${rv.afterRound ?? '?'}` : ', no Head review yet'}${room.fromCard ? `, opened from agenda card \`${room.fromCard}\`` : ''}) |`,
    `| Branch | \`${branch}\` |`, `| Register row | \`plans/RESEARCH_REGISTER.md\` → \`${slug}\` |`, `| Data | ${dataCell} |`, `| Seed | \`${date.replace(/-/g, '')}\` (one for every script in this study) |`,
    `| Uncertainty | date-clustered block bootstrap, block = the outcome horizon or 20 sessions (whichever is longer), B = 2000 (\`stats-defaults.md\`) ${TODO} (confirm or say why not) |`,
    `| Scripts / outputs | \`scripts/${slug}/\` → \`analysis/output/${slug}/\` |`, `| Harness | ${TODO} (\`js/harness/runStudy.mjs\` / \`analysis/study.mjs\` / own script, and why) |`, '');
  if (notes.length) L.push('**Clerk notes (delete when handled):**', ...notes.map(n => `- ${n}`), '');

  // §1
  L.push('## 1. The claim (required)', '');
  L.push(`Source: research room \`${room.id}\` (${room.title || 'untitled'}), opened ${room.createdAt ? room.createdAt.slice(0, 10) : TODO}, ${room.rounds.length} round${room.rounds.length === 1 ? '' : 's'}${rv ? `, Head review after round ${rv.afterRound ?? '?'}` : ''}.`);
  if (brief?.hypothesis) L.push('', `In the brief's words: "${brief.hypothesis}"${flagged(brief.hypothesis)}`);
  if (brief?.restated && brief.restated !== brief.hypothesis) L.push('', `The idea as restated: ${brief.restated}`);
  if (brief?.mechanism) L.push('', `Mechanism offered: ${brief.mechanism}`);
  if (!brief?.hypothesis && room.question) L.push('', 'The room\'s question, as written:', '', ...room.question.split('\n').slice(0, 12).map(s => `> ${s}`));
  if (rv?.headline) L.push('', `The Head's reading: ${rv.headline}${flagged(rv.headline)}`);
  L.push('', `One claim per document: ${TODO} (if the room carried two, split it: one slug each).`, '');

  // §2
  L.push('## 2. Why it is not already settled (required)', '');
  if (room.onFile.length) { L.push('Already on file when the room opened (Evidence Book, matched by code):', '');
    for (const e of room.onFile) L.push(`- \`${e.id}\` [${e.verdict ?? '?'}]: ${str(e.claim, 220)}. Why this is a different question: ${TODO}`); }
  else L.push(`${TODO} nearest Evidence Book entries (the room carried no on-file list).`);
  if (rv?.alreadyKnown?.length) { L.push('', 'The Head said is already known:', ''); for (const k of rv.alreadyKnown) L.push(`- ${k.ref}: ${k.says}`); }
  if (rv?.agree?.length) { L.push('', 'The Head agreed with the room on:', ''); for (const a of rv.agree) L.push(`- ${a}${flagged(a)}`); }
  if (rv?.disagree?.length) { L.push('', 'The Head disagreed with the room on (so these are open, not settled):', ''); for (const d of rv.disagree) L.push(`- ${d.issue}${d.side ? ` (sided with ${who(d.side)})` : ''}${d.why ? `: ${d.why}` : ''}`); }
  const kw = uniq(slugify(plan?.title || brief?.title || room.title, { maxWords: 4 }).split('-')).join(' ');
  L.push('', `Run \`node .claude/skills/research-director/scripts/evidence_map.mjs ${kw || '<keywords>'}\` and name every nearest ledger id here. A banked null next door needs one line on why this is not a re-run of it.`, '');

  // §3
  L.push('## 3. Definitions, fixed in advance (required)', '');
  L.push(`- **The setup** — ${plan?.variable ? `build: ${plan.variable}.` : todo('build:')} ${plan?.condition ? `Condition: ${plan.condition}.` : todo('Condition:')} Exact thresholds, computed without look-ahead: ${TODO}`);
  L.push(`- **Knowable when?** — ${TODO} (publication lags, the bar on which the signal is first known, the bar on which the outcome window starts; macro values point-in-time)`);
  L.push(`- **The outcome** — ${TODO} (measured quantity and units). Horizon family from the plan: ${plan?.horizons || TODO}.`);
  L.push(`- **Instruments** — ${plan?.universe || TODO}; fixed list, reported separately, not a basket.`);
  L.push(`- **The control** — benchmark: ${plan?.benchmark || TODO}. Placebo: ${plan?.placebo || TODO}. How matched: ${TODO}`);
  L.push(`- **De-clustering** — ${TODO} (how overlapping setups are thinned)`);
  L.push(`- **Uncertainty** — date-clustered block bootstrap, block ${TODO}, B = 2000 (or say why not)`);
  L.push(`- **Sample** — ${TODO} → ${LOCKBOX_CUT}; split for the stability gate: ${TODO} (chronological halves, opened once)`);
  L.push(`- **Data feeds** — ${feeds || TODO}`);
  if (plan?.builds?.length) L.push(`- **Builds on proposals** — ${plan.builds.join(', ')} (the room's proposal ids; read them in the room before fixing the setup)`);
  if (brief?.variables?.length) {
    L.push('', 'Variables from the brief (catalogue ids as the translator chose them; `have` is what the quick-test catalogue holds, not the whole desk):', '', '| Variable | Role | Construction | Catalogue ids |', '|---|---|---|---|');
    const dcv = Object.fromEntries((dc?.variables ?? []).map(v => [v.name, v]));
    for (const v of brief.variables) { const d = dcv[v.name]; const ids = d ? [...(d.components ?? []).map(c => `\`${c.id}\` ${c.have ? 'have' : 'MISSING'}`), ...(d.unknown ?? []).map(u => `\`${u}\` not in catalogue`)] : (v.components ?? []).map(c => `\`${c}\``);
      L.push(`| ${cell(v.name, 80)} | ${cell(v.role, 20)} | ${cell(v.construction, 300)}${v.transform ? `; ${cell(v.transform, 160)}` : ''} | ${ids.join(', ') || '—'} |`); }
    if (brief.target?.series || brief.target?.label) L.push('', `Target (predicted): ${brief.target.label || brief.target.series}${brief.target.series ? ` (\`${brief.target.series}\`${dc?.target ? dc.target.have ? ', have' : ', MISSING' : ''})` : ''}`);
  }
  if (brief?.missing?.length) { L.push('', 'Data the brief says the desk lacks:', ''); for (const m of brief.missing) L.push(`- ${m.what}${m.suggestedSource ? ` (suggested source: ${m.suggestedSource})` : ''}`); }
  if (dc?.notes?.length) { L.push('', 'Data check notes (code):', ''); for (const n of dc.notes) L.push(`- ${n}`); }
  if (brief?.assumptions?.length) { L.push('', 'Assumptions in the brief:', ''); for (const a of brief.assumptions) L.push(`- ${a}`); }
  L.push('');

  // §4
  L.push('## 4. Hypotheses, expectation first (required)', '', '| # | Question | Pre-registered expectation |', '|---|---|---|');
  const hq = plan ? `Does ${plan.variable}${plan.condition ? `, when ${plan.condition},` : ''} beat ${plan.benchmark || TODO} over ${plan.horizons || TODO}?` : `${TODO} (no plan in the room)`;
  L.push(`| a | ${cell(hq, 400)} | **${TODO}** Yes / No / Null, with a size if one is expected |`);
  for (const [i, h] of cells.horizons.slice(1).entries()) L.push(`| ${String.fromCharCode(98 + i)} | the same at horizon ${cell(h, 60)} | **${TODO}** |`);
  L.push(`| … | **THE GATE** — ${TODO} (all instruments? both halves? which cells must pass)${plan?.killIf ? `. The Head's kill condition: ${cell(plan.killIf, 300)}` : ''} | |`);
  L.push(`| … | **THE MIRROR** — ${TODO} (the opposite-sign setup, or "none exists" and why)${plan?.placebo ? `. The plan's placebo (${cell(plan.placebo, 200)}) is a control, not the mirror` : ''} | |`, '');

  // §5
  L.push('## 5. Power — what this design can and cannot find (required)', '', 'From the **control sample only** (its SD and the planned setup count); it never touches a setup outcome.', '',
    '| Cell | Planned n (after de-clustering) | Outcome SD (control) | Design effect | **MDE** (80% power, the §6 α) | Pass bar | Verdict |', '|---|---|---|---|---|---|---|');
  const rows = cells.horizons.length ? cells.horizons.flatMap(h => (cells.conditions.length ? cells.conditions : ['']).map(k => ({ label: `${h}${k ? ` · ${k}` : ''}`, h, conditioned: !!k }))) : [{ label: `${TODO} cell`, h: '', conditioned: false }];
  for (const r of rows) {
    const p = powerFor(room.power, r.h), n = p ? `${TODO} (power clerk: ~${(r.conditioned ? p.nTail : p.nEff).toLocaleString('en-GB')} ${r.conditioned ? 'on a 10% extreme' : 'before conditioning'}, before de-clustering)` : TODO;
    const mde = p && (r.conditioned ? p.mdeTail : p.mde) != null ? `${TODO} (power clerk ceiling: ${r.conditioned ? p.mdeTail : p.mde} sd)` : TODO;
    L.push(`| ${cell(r.label, 120)} | ${n} | ${TODO} | ${TODO} | ${mde} | ${TODO} | POWERED / UNDERPOWERED |`);
  }
  if (room.power?.text) L.push('', `Power clerk (code, when the room opened): ${room.power.text}`);
  else if (room.power?.rows?.length) L.push('', `Power clerk (code, when the room opened): shortest series ${room.power.n} daily points${room.power.from && room.power.to ? ` (${room.power.from} to ${room.power.to})` : ''}; ceilings by horizon: ${room.power.rows.map(x => `${x.h}d n ${x.nEff}, ${x.mde ?? '–'} sd`).join('; ')}. Ceilings, not results.`);
  if (nums.length) { L.push('', 'Counts given in the room (unverified; use them to pre-fill n, then replace with the real count):', ''); for (const x of nums) L.push(`- ${x.who}: ${x.n} ${x.unit} — "…${x.text}…"`); }
  L.push('', '`mdeMeanDiff` / `mdeFromCI` / `mdeProportion` from `js/preregStats.js`. If the MDE exceeds the pass bar, the cell is UNDERPOWERED by design: change the design before registering, or run it as a description only.', '');

  // §6
  L.push('## 6. Multiplicity — how many cells, and the corrected bar (required)', '');
  L.push(`- **Scored cells** — ${cells.note}.${cells.horizons.length ? ` Listed: ${rows.map(r => r.label).join('; ')}.` : ''} Everything else is descriptive.`);
  L.push(`- **Family-wise correction** — Holm at α = 0.05 within the family (\`holm(pvals, 0.05)\`)${cells.scored === 1 ? '; one scored cell: no correction needed' : ''}. A conjunctive gate (every instrument AND both halves) is already stricter: write "conjunctive gate, no further correction".`);
  L.push(`- **Disaggregation cells** — ${cells.instruments.length > 1 ? `per instrument (${cells.instruments.join(', ')})` : 'per-pair / per-regime slices'}: Benjamini–Hochberg at q = 0.10 (\`benjaminiHochberg\`) with \`chanceBaseline({ tests, passes })\`. A surviving slice is a candidate for its own prereg, never a result.`);
  L.push('- **Bootstrap intervals → p-values** — `pFromCI` (normal approximation), and say so.', '- **Promotion bar** — anything live needs |t| ≥ 3 on its scored cell; `validated` at |t| ≥ 2 stays research-only.', `- **Variants** — every variant in the table before it runs: ${TODO} (count them; best-of-4 noise ≈ 1.03 SE)`, '');

  // §7
  L.push('## 7. What this does NOT test (required)', '');
  for (const d of rv?.disagree ?? []) L.push(`- Not settled here: ${d.issue}${d.why ? ` (${d.why})` : ''}`);
  for (const t of room.talk.filter(t => t.who === 'skeptic')) L.push(`- The skeptic's remark, left open: ${t.text}`);
  L.push(`- Direction? Tradability after costs? Cause? ${TODO} name each thing a reader might wrongly take from a pass.`, '');

  // §8
  L.push('## 8. What each verdict changes (required)', '');
  if (rv?.nextStepWhy) L.push(`The Head on why this is worth running: ${rv.nextStepWhy}${flagged(rv.nextStepWhy)}`, '');
  L.push(`- **Pass** → ledger entry \`${slug}\` (validated); what the page / brief / bot does with it: ${TODO}`, `- **Null** → ledger entry \`${slug}\` (null); what line the desk stops saying: ${TODO}`,
    `- **Underpowered** → ${TODO} (what data or design would make it testable, or "closed as untestable here")${brief?.missing?.length ? `. Missing data named in the brief: ${brief.missing.map(m => m.what).join('; ')}` : ''}`, '');
  L.push('---', '', `## RESULTS — run ${TODO}`, '', '*Nothing above this line changes after the run. Amendments go in an `## Amendments` section above this one, each dated and tagged `PRE-RESULTS` or `POST-HOC (results seen)`.*', '');
  return { slug, stem: stemOf(slug), path: preregPath(slug), text: L.join('\n'), notes, cells };
}

// ── the register row ────────────────────────────────────────────────────────────────────────────────────────────

export function registerRow(room, { slug, branch, date } = {}) {
  const s = slug || buildPrereg(room, { date }).slug, d = date || new Date().toISOString().slice(0, 10);
  return `| ${s} | ${registerQuestion(room)} | CLAIMED | ${cell(branch || '<branch>', 80)} | ${d} | \`${preregPath(s)}\` (draft) | — | — | write the prereg from the room clerk draft (room ${cell(room.id, 60)}) |`;
}

/** Appends a row at the bottom of the `## Active` table. Throws if the slug already has a row anywhere in the file. */
export function insertRegisterRow(text, row, slug) {
  const lines = text.split('\n');
  if (lines.some(l => new RegExp(`^\\|\\s*${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|`).test(l))) throw new Error(`register already has a row for ${slug}`);
  const a = lines.findIndex(l => /^## Active\b/.test(l)); if (a < 0) throw new Error('no "## Active" section in the register');
  let i = a + 1; while (i < lines.length && !lines[i].startsWith('|')) i++;          // the table header
  if (i >= lines.length) throw new Error('no table under "## Active"');
  let last = i; while (last + 1 < lines.length && lines[last + 1].startsWith('|')) last++;   // the last row
  lines.splice(last + 1, 0, row);
  return lines.join('\n');
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function fetchSharedRoom(id) {
  const BASE = (process.env.RESEARCH_BASE_URL || 'https://macrofxmodel-production.up.railway.app').replace(/\/+$/, '');
  const TOKEN = (process.env.RESEARCH_READ_TOKEN || process.env.ROE_PUSH_TOKEN || '').trim();
  if (TOKEN.length < 24) throw new Error('No token: set RESEARCH_READ_TOKEN (or ROE_PUSH_TOKEN) in the environment, never on the command line. Or save the room JSON from the browser and use --from-json.');
  const get = async p => { const r = await fetch(`${BASE}${p}`, { headers: { authorization: `Bearer ${TOKEN}` } }); const d = await r.json().catch(() => ({ ok: false, error: `unreadable reply (${r.status})` })); return { r, d }; };
  // The full room (raw case) from the shared detail route (2026-12-13); the list row only if the server predates it.
  const full = await get(`/api/research-shared/room?id=${encodeURIComponent(id)}`);
  if (full.r.ok && full.d.ok !== false && full.d.room) return full.d.room;
  if (full.r.status !== 404) throw new Error(`${full.r.status}: ${full.d.error ?? 'failed'}`);
  const { r, d } = await get('/api/research-shared/rooms');
  if (!r.ok || d.ok === false) throw new Error(`${r.status}: ${d.error ?? 'failed'}`);
  const room = (d.rooms ?? []).find(x => x.id === id);
  if (!room) throw new Error(`no room ${id} on the shelf. Rooms: ${(d.rooms ?? []).slice(0, 20).map(x => x.id).join(', ')}`);
  return room;
}

async function main(argv) {
  const rest = [...argv], flag = n => { const i = rest.indexOf(`--${n}`); if (i < 0) return undefined; const v = rest[i + 1]; rest.splice(i, 2); return v; };
  const has = n => { const i = rest.indexOf(`--${n}`); if (i < 0) return false; rest.splice(i, 1); return true; };
  const fromJson = flag('from-json'), slug = flag('slug'), branchOpt = flag('branch'), out = flag('out'), date = flag('date'), root = flag('root'), register = has('register'), dry = has('dry-run');
  const id = rest.find(a => !a.startsWith('--'));
  if (!fromJson && !id) { console.error('usage: room_to_prereg.mjs <room-id | --from-json file> [--slug s] [--branch b] [--out forge/X_PREREG.md] [--register] [--date YYYY-MM-DD] [--root dir] [--dry-run]'); return 1; }
  const ROOT = root || execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  let branch = branchOpt; if (!branch) { try { branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { branch = '<branch>'; } }
  const raw = fromJson ? JSON.parse(readFileSync(fromJson, 'utf8')) : await fetchSharedRoom(id);
  const room = normaliseRoom(raw);
  if (id && room.id !== id && !fromJson) throw new Error(`room id mismatch: ${room.id}`);
  const draft = buildPrereg(room, { slug, branch, date });
  const target = join(ROOT, out || draft.path);
  const row = registerRow(room, { slug: draft.slug, branch, date });
  if (dry) { console.log(draft.text); console.log('\n--- register row ---\n' + row); return 0; }
  if (existsSync(target)) { console.error(`${target} exists: not overwritten (pick --slug or --out, or edit the file). Register row:\n${row}`); return 2; }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, draft.text);
  console.log(`wrote ${target} (${draft.text.split('\n').length} lines, ${(draft.text.match(/<TODO>/g) ?? []).length} TODOs, ${draft.cells.note})`);
  for (const n of draft.notes) console.log(`note: ${n}`);
  console.log('\nregister row:\n' + row);
  if (register) {
    const regPath = join(ROOT, 'plans/RESEARCH_REGISTER.md');
    try { writeFileSync(regPath, insertRegisterRow(readFileSync(regPath, 'utf8'), row, draft.slug)); console.log(`\nappended CLAIMED row for ${draft.slug} to plans/RESEARCH_REGISTER.md (Active). Commit it on its own and push, then fill the draft.`); }
    catch (e) { console.error(`register: ${e.message}`); return 3; }
  } else console.log('\n(--register not given: the row was not written to plans/RESEARCH_REGISTER.md)');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(code => process.exit(code), e => { console.error(e.message); process.exit(1); });
}
