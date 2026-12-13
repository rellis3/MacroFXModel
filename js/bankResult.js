/**
 * Bank draft (research-protocol step 5): the Evidence Book entry and POWER row for one study, drafted from
 * results.json + the prereg + RESULTS.md. Every field the code guessed carries a `// CHECK:` comment so the human review
 * is targeted. It refuses when the id is already banked, the verdict word is missing, or the slug has no register row.
 * Pure: the CLI (scripts/bank_result.mjs) reads the files and does the insert. Tested in js/bankResult.test.mjs.
 */
import { parsePrereg, parseResultsMd, collectBlocks, scanResults, verdictWordOf, parseInstruments, qaGate, QA_FILE_OF, VERDICT_WORDS } from './researchQa.js';
import { forwardAsk } from './forwardRecord.js';

export const DOMAINS = ['macro', 'events', 'positioning', 'price', 'volatility', 'execution', 'misc'];

/** The table in references/results-and-banking.md ("Verdict words: translate legacy terms"). */
export function translateVerdict(raw) {
  const w = String(raw ?? '').trim().toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!w) return { word: null, translated: false, note: 'verdict word missing' };
  if (VERDICT_WORDS.includes(w)) return { word: w, translated: false, note: '' };
  if (/^mixed/.test(w)) return { word: null, translated: false, note: 'MIXED is not a verdict: split it and bank each scored question separately' };
  if (/^(null but underpowered|unjudgeable|untestable|inconclusive|insufficient)/.test(w)) return { word: 'underpowered', translated: true, note: `"${raw}" banked as underpowered (table: insufficient evidence)` };
  if (/^(pass|passes|real|supported)/.test(w)) return { word: 'validated', translated: true, note: `"${raw}" banked as validated: only if the registered gate held` };
  if (/^(fail|nothing passes|dead|falsified)/.test(w)) return { word: 'null', translated: true, note: `"${raw}" banked as null only if the cell could have found the effect (CI excludes the bar); otherwise underpowered` };
  if (/^(base rate|descriptive|description|statistical)/.test(w)) return { word: 'context', translated: true, note: `"${raw}" banked as context` };
  return { word: null, translated: false, note: `"${raw}" is not a verdict word and has no translation` };
}

const DOMAIN_WORDS = {
  volatility: /\b(ranges?|sigma|σ|vol|volatility|realised|realized|bands?|width|ladder|quantiles?|crps|pinball|qlike|har|rv|iv)\b/gi,
  price: /\b(direction|levels?|reversion|continuation|breakouts?|momentum|trend|drift|pivots?|fib|retest|bias|close)\b/gi,
  positioning: /\b(open interest|oi|gex|gamma|cot|positioning|flows?|walls?|dealers?|crowding)\b/gi,
  macro: /\b(rates?|yields?|liquidity|cpi|inflation|central banks?|fed|ecb|boe|carry|gaps?|macro|fiscal)\b/gi,
  events: /\b(calendar|events?|releases?|fomc|nfp|announcements?|surprises?|budget|expiry|opex)\b/gi,
  execution: /\b(costs?|fills?|stops?|sizing|slippage|spreads?|stop-outs?|drawdown|hedges?|prop)\b/gi,
};
/** Domain by keyword count over the prereg title and claim; ties or nothing -> misc. Always a guess. */
export function guessDomain(text) {
  const hits = Object.fromEntries(Object.entries(DOMAIN_WORDS).map(([d, re]) => [d, (String(text ?? '').match(re) ?? []).length]));
  const sorted = Object.entries(hits).sort((a, b) => b[1] - a[1]);
  const domain = sorted[0][1] > 0 && sorted[0][1] > sorted[1][1] ? sorted[0][0] : 'misc';
  return { domain, hits };
}

const clean = s => String(s ?? '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
const q = s => `'${clean(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const fmt = x => (x == null ? null : Number.isInteger(x) ? x.toLocaleString('en-GB') : Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-GB') : Number(x.toPrecision(3)));
const signed = x => (x == null ? '' : (x > 0 ? '+' : '') + fmt(x));
const dateOf = s => (/^(\d{4}-\d{2}-\d{2})/.exec(String(s ?? '')) ?? [])[1] ?? null;

function firstSentence(sectionText) {
  const para = String(sectionText ?? '').split(/\r?\n\s*\r?\n/).map(p => clean(p)).find(p => p && !/^(where it comes from|\|)/i.test(p));
  if (!para) return '';
  const m = /^(.+?[.?!])(\s|$)/.exec(para);
  return (m ? m[1] : para).slice(0, 400);
}

/** The §8 bullet for this verdict word. */
export function useLineFor(changes, word) {
  const bullets = String(changes ?? '').split(/\r?\n/).filter(l => /^\s*[-*]\s/.test(l)).map(l => clean(l.replace(/^\s*[-*]\s*/, '')));
  const re = { validated: /^(pass|validated)\b/i, null: /\bnull\b/i, underpowered: /underpowered/i, context: /context/i }[word];
  const hit = bullets.find(b => re && re.test(b.split(/[:→]/)[0]) ) ?? bullets.find(b => re && re.test(b));
  return hit ? hit.replace(/^[^:→]*[:→]\s*/, '') : null;
}

/** Register row for a slug (plans/RESEARCH_REGISTER.md): the first cell is the id. */
export function registerRow(registerText, slug) {
  const re = new RegExp(`^\\|\\s*\`?${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\`?\\s*\\|`, 'm');
  const m = re.exec(String(registerText ?? ''));
  return m ? String(registerText).slice(m.index).split('\n')[0] : null;
}

/** Line number of an existing `id: '<slug>'` in js/deskEvidence.js, or null. */
export function existingEntryLine(evidenceSource, slug) {
  const lines = String(evidenceSource ?? '').split('\n');
  const re = new RegExp(`\\bid:\\s*'${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`);
  const i = lines.findIndex(l => re.test(l));
  return i >= 0 ? i + 1 : null;
}

/** Pick the block the headline rests on: results.cells[0], else the first block with an estimate and an interval. */
export function primaryBlock(results) {
  const blocks = collectBlocks(results ?? {});
  return blocks.find(b => /^cells\.0$/.test(b.path) && b.est != null) ?? blocks.find(b => /^cells\./.test(b.path) && b.est != null && b.lo != null)
    ?? blocks.find(b => b.est != null && b.lo != null && !/placebo|control|shuffle|mirror|planted|known_zero/i.test(b.path)) ?? blocks.find(b => b.est != null) ?? null;
}

/**
 * ctx: { slug, results, mdText, preregText, preregPath, resultsJsonPath, resultsMdPath, registerText, evidenceSource,
 *        domain, instruments, resultsFirstCommit: { date, shallowRoot } | null }
 */
export function buildDraft(ctx) {
  const { slug } = ctx;
  const checks = [], notes = [];
  const check = (field, why) => checks.push({ field, why });
  const line = existingEntryLine(ctx.evidenceSource, slug);
  if (line) return { ok: false, code: 'exists', refusal: `an entry with id '${slug}' already exists in js/deskEvidence.js at line ${line}. A re-run updates that entry (results-and-banking.md, "Re-runs"); a new question gets a new id.` };
  const row = registerRow(ctx.registerText, slug);
  if (!row) return { ok: false, code: 'no-register-row', refusal: `no register row for '${slug}' in plans/RESEARCH_REGISTER.md. Claim one first: add "| ${slug} | <question> | CLAIMED | <branch> | <today> | — | — | — | <next> |" at the bottom of ## Active and push (research-protocol, step 1).` };
  const md = ctx.mdText ? parseResultsMd(ctx.mdText) : null;
  const pr = ctx.preregText ? parsePrereg(ctx.preregText) : null;
  const vw = verdictWordOf(ctx.results ?? {}, md);
  const tv = translateVerdict(vw.raw);
  if (!tv.word) return { ok: false, code: 'no-verdict', refusal: `verdict word missing: ${tv.note} (source: ${vw.source}). Write one of ${VERDICT_WORDS.join('/')} in results.json or under "## Verdict:" in RESULTS.md.` };
  // THE QA GATE (owner, 2026-12-13: the mechanical checks are gates, the heuristic ones prompts). A study is not banked until Research QA
  // has run on it and nothing mechanical stands against the verdict word it claims. A heuristic outcome never refuses: it is printed as a question.
  const qaChecks = qaGate(ctx.qa, tv.word);
  if (!qaChecks.found) return { ok: false, code: 'no-qa', refusal: `no Research QA for '${slug}': ${QA_FILE_OF(slug)} is missing. Run it first (research-protocol step 4.5):\n    node scripts/research_qa.mjs ${slug} --write\nthen commit QA.json with the results and bank again.` };
  if (!qaChecks.ok) return { ok: false, code: 'qa-blocks', refusal: `Research QA (${qaChecks.at}) blocks banking '${slug}' as ${tv.word}:\n${qaChecks.blocking.map(b => `    ${b.code}: ${b.detail}${Object.keys(b.numbers ?? {}).length ? `  ${JSON.stringify(b.numbers)}` : ''}`).join('\n')}\nThese are mechanical: arithmetic on the numbers in the files, or a date comparison. Fix the study, bank a verdict the check allows (an UNDERPOWERED cell can be banked AS underpowered), or declare an exemption with its reason in the prereg:\n    **QA exemption:** <CODE> - <why this study is a deliberate exception>` };
  for (const a of qaChecks.asks) notes.push(`Research QA asks: ${a.code} - ${a.detail}. A keyword search, so it can misfire: answer it in RESULTS.md or exempt it in the prereg.`);
  for (const e of qaChecks.exempt) notes.push(`Research QA ${e.code} is exempted by the prereg: ${e.exemption}`);
  if (tv.translated) check('verdict', tv.note);
  if (vw.all && vw.all.length > 1) check('verdict', `results.json holds ${vw.all.length} verdicts (${vw.all.join(', ')}): one entry per scored question, this draft covers the first`);

  // domain
  let domain = ctx.domain ?? null;
  if (domain && !DOMAINS.includes(domain)) return { ok: false, code: 'bad-domain', refusal: `--domain must be one of ${DOMAINS.join('|')}` };
  if (!domain) { const g = guessDomain(`${pr?.title ?? ''} ${pr?.claim ?? ''}`); domain = g.domain; check('domain', domain === 'misc' ? 'no domain keyword matched; misc is a placeholder (studies outside every programme also need a plans/MISC_STUDIES.md row)' : `guessed from prereg keywords (${Object.entries(g.hits).filter(([, n]) => n).map(([d, n]) => `${d} ${n}`).join(', ')})`); }

  // date
  let date = dateOf(ctx.results?.ranAt) ?? dateOf(ctx.results?.run), dateNote = null;
  if (!date && md?.run) { date = md.run; check('date', 'from RESULTS.md "Run <date>"'); }
  if (!date && ctx.resultsFirstCommit && !ctx.resultsFirstCommit.shallowRoot) { date = dateOf(ctx.resultsFirstCommit.date); dateNote = `run by ${date}`; check('date', `the results file's first commit (${ctx.resultsFirstCommit.sha ?? ''}); write "run by" in result`); }
  if (!date) { date = 'YYYY-MM-DD'; check('date', 'no ranAt, no RESULTS.md run date, no usable commit date'); }

  // claim
  let claim = pr ? firstSentence(pr.claim) : '';
  if (!claim && pr?.title) { claim = clean(pr.title.split(/\s[—-]\s/).slice(1).join(' — ') || pr.title); check('claim', 'from the prereg title, not §1'); }
  if (!claim) { claim = 'TODO: one sentence, as the prereg states it'; check('claim', 'no prereg §1 found'); }

  // result
  const pb = primaryBlock(ctx.results);
  let result;
  if (pb) {
    const bar = pb.bar ?? scanResults(ctx.results ?? {}).bar ?? pr?.powerTable?.find(r => r.bar != null)?.bar ?? null;
    result = `${tv.word.toUpperCase()}. ${pb.name ?? pb.path}: ${pb.estKey} ${signed(pb.est)}${pb.lo != null ? ` [${signed(pb.lo)}, ${signed(pb.hi)}]` : ''}${pb.n != null ? `, n ${fmt(pb.n)}` : ''}${pb.mde != null ? `, MDE ${fmt(pb.mde)}` : ''}${bar != null ? ` vs bar ${fmt(bar)}` : ''}${pb.p != null ? `, p ${fmt(pb.p)}` : ''}.`;
    check('result', `headline from results.json block "${pb.path}"; add the other scored cells, halves and the control in words`);
  } else if (md?.verdictText) {
    result = clean(md.verdictText.replace(/^verdict:?[^\n]*\n?/i, '')).slice(0, 700);
    check('result', 'from the RESULTS.md Verdict paragraph; no scored block found in results.json');
  } else { result = 'TODO: the scored numbers with n and intervals'; check('result', 'no block in results.json and no RESULTS.md Verdict paragraph'); }
  if (dateNote) result = `${dateNote}: ${result}`;

  // use
  let use = pr ? useLineFor(pr.changes, tv.word) : null;
  if (use) check('use', `prereg §8 line for ${tv.word}; rewrite as what a page or bot may and may not say`);
  else { use = `TODO: what a page or bot may and may not say because of this ${tv.word}`; check('use', 'no matching line in prereg §8'); }
  if (/predicts? (the )?direction|goes (up|down) next/i.test(use)) check('use', 'deskEvidence.test.mjs rejects "predicts direction" / "goes up|down next"');

  // instruments
  let instruments = ctx.instruments ? String(ctx.instruments).split(',').map(s => s.trim()).filter(Boolean) : null;
  if (!instruments) { instruments = pr ? parseInstruments(pr.dataRow || pr.header['instruments'] || '') : []; if (instruments.length) check('instruments', 'parsed from the prereg Data row'); else check('instruments', `none found in the prereg Data row${tv.word === 'validated' ? '; required for validated' : '; leaving it out means "applies to everything"'}`); }

  // POWER
  const n = pb?.n ?? null;
  const mde = pb?.mde ?? null, bar = pb?.bar ?? scanResults(ctx.results ?? {}).bar ?? pr?.powerTable?.find(r => r.bar != null)?.bar ?? null;
  const gate = pr?.bars?.gateN ?? null;
  const power = { n: n != null ? `${fmt(n)} units` : 'TODO units', note: mde != null || bar != null ? `MDE ${mde != null ? fmt(mde) : '?'} vs bar ${bar != null ? fmt(bar) : 'not found'}` : gate ? `gate ${gate.text}` : 'TODO: the MDE or the gate' };
  check('POWER.n', 'n must be the number of INDEPENDENT units (de-clustered events, sessions, clusters), not raw rows; name the unit');
  if (mde == null && bar == null) check('POWER.note', 'no MDE or bar found; give the MDE or the gate');

  const also = [ctx.resultsMdPath ?? ctx.resultsJsonPath].filter(Boolean);
  const doc = ctx.preregPath ?? 'TODO: forge/<STEM>_PREREG.md';
  if (!ctx.preregPath) check('doc', 'no prereg found; doc must be the prereg path');
  const entry = { id: slug, domain, verdict: tv.word, date, doc, also, claim, result, use, instruments };
  return { ok: true, entry, power, checks, notes, register: row, text: { entryBlock: renderEntry(entry, checks), powerLine: renderPower(slug, power, checks) } };
}

const tail = (checks, field) => { const c = checks.filter(x => x.field === field); return c.length ? `  // CHECK: ${c.map(x => x.why).join('; ')}` : ''; };
export function renderEntry(e, checks = []) {
  const inst = e.instruments?.length ? `    instruments: [${e.instruments.map(q).join(', ')}],${tail(checks, 'instruments')}\n` : `    // instruments: [],${tail(checks, 'instruments')}\n`;
  return `  {\n    id: ${q(e.id)}, domain: ${q(e.domain)}, verdict: ${q(e.verdict)}, date: ${q(e.date)}, doc: ${q(e.doc)}, also: [${e.also.map(q).join(', ')}],${tail(checks, 'domain')}${tail(checks, 'verdict')}${tail(checks, 'date')}${tail(checks, 'doc')}\n`
    + `    claim: ${q(e.claim)},${tail(checks, 'claim')}\n    result: ${q(e.result)},${tail(checks, 'result')}\n    use: ${q(e.use)},${tail(checks, 'use')}\n${inst}  },\n`;
}
export function renderPower(slug, p, checks = []) {
  return `  ${q(slug)}: { n: ${q(p.n)}, note: ${q(p.note)} },${tail(checks, 'POWER.n')}${tail(checks, 'POWER.note')}\n`;
}

/** Insert the entry after `export const DESK_EVIDENCE = [` and the POWER row after `const POWER = {`. */
export function insertIntoEvidence(src, entryBlock, powerLine) {
  const a = src.indexOf('export const DESK_EVIDENCE = [\n'); if (a < 0) throw new Error('anchor `export const DESK_EVIDENCE = [` not found');
  let out = src.slice(0, a) + 'export const DESK_EVIDENCE = [\n' + entryBlock + src.slice(a + 'export const DESK_EVIDENCE = [\n'.length);
  const b = out.indexOf('const POWER = {\n'); if (b < 0) throw new Error('anchor `const POWER = {` not found');
  out = out.slice(0, b) + 'const POWER = {\n' + powerLine + out.slice(b + 'const POWER = {\n'.length);
  return out;
}

export function formatDraft(d, slug) {
  if (!d.ok) return `REFUSED (${d.code}): ${d.refusal}`;
  const L = [`Bank draft for ${slug} (register: ${d.register.split('|').map(c => c.trim())[3]})`, '',
    '── paste at the TOP of DESK_EVIDENCE in js/deskEvidence.js (after the line `export const DESK_EVIDENCE = [`; newest first) ──', d.text.entryBlock,
    '── paste at the top of the POWER map (after the line `const POWER = {`) ──', d.text.powerLine,
    `${d.checks.length} CHECK comment(s) mark guessed fields. Then: node js/deskEvidence.test.mjs && node scripts/build_trial_ledger.mjs, a line in the domain register, register row -> BANKED.`];
  if (d.notes?.length) { L.push('', '── notes ──'); for (const n of d.notes) L.push(`  ${n}`); }
  // Banking VALIDATED opens the confirmation stage, it does not close the study (owner, 2026-12-13).
  if (d.entry.verdict === 'validated') L.push('', '── the confirmation stage ──', forwardAsk(d.entry, { branch: d.register.split('|').map(c => c.trim())[4] || 'main' }));
  return L.join('\n');
}
