#!/usr/bin/env node
/**
 * Research QA sweep: run the QA pass over the whole back catalogue and count what it says.
 *
 * Why (owner, 2026-12-13): the QA pass gates banking now, and nobody has measured how often it is right. This runs it over every
 * study that has results on disk, joins each to its Evidence Book entry, and reports how many BANKED results it would stop today,
 * by code and by verdict word. The counts are the input to adjudicating a sample by hand: the sweep itself judges nothing.
 *
 *   node scripts/research_qa_sweep.mjs                  counts, then the banked results it would block
 *   node scripts/research_qa_sweep.mjs --sample 12       also prints 12 blocked studies in full, for adjudication
 *   node scripts/research_qa_sweep.mjs --code UNDERPOWERED   only that code
 *   node scripts/research_qa_sweep.mjs --banked-only     skip studies with no Evidence Book entry
 *   node scripts/research_qa_sweep.mjs --out plans/RESEARCH_QA_SWEEP.md   write the report
 *
 * Writes nothing unless --out is given, and never writes a QA.json: use scripts/research_qa.mjs for one study.
 */
import { readdirSync, existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runQa, qaGate, formatQa, OUTCOME_KIND, AUTHORITY_OF, VERDICT_WORDS } from '../js/researchQa.js';
import { DESK_EVIDENCE } from '../js/deskEvidence.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const has = n => args.includes(n);
const sampleN = Number(flag('--sample') ?? 0) || 0;
const onlyCode = (flag('--code') ?? '').toUpperCase() || null;
const out = flag('--out');

/** Every slug with results on disk. A study with neither results.json nor RESULTS.md has nothing to check. */
export function sweepSlugs(root = ROOT) {
  const dir = path.join(root, 'analysis/output');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(name => {
    const p = path.join(dir, name);
    if (!statSync(p).isDirectory()) return false;
    return existsSync(path.join(p, 'results.json')) || existsSync(path.join(p, 'RESULTS.md'));
  }).sort();
}

/** id -> banked verdict word, from the Evidence Book itself (not a regex over the source). */
export function bankedVerdicts(list = DESK_EVIDENCE) {
  const m = new Map();
  for (const e of list) if (e?.id) m.set(e.id, String(e.verdict ?? '').toLowerCase());
  return m;
}

/**
 * What a blocking line is actually claiming. Both classes rightly stop a NEW bank, but only one of them says anything about the result:
 *   paperwork    the registration or the run record is not in the files (no prereg found, no verdict word, no seed, no B)
 *   contradiction  the numbers in the files argue with the verdict word, or the dates argue with the protocol
 * The sweep of 2026-12-13 found paperwork outnumbering contradiction about four to one across the back catalogue, so a single
 * "blocked" count reads far worse than the evidence warrants. They are reported apart.
 */
export const blockClass = detail => (/prereg missing|no verdict word|no seed recorded|no B \(|is not one of validated/.test(String(detail)) ? 'paperwork' : 'contradiction');

/**
 * Fold one QA result into the tally. Pure, so the shape is testable without running the pass.
 *  -> { code: { fired, blocking, asks, exempt }, byVerdict, blockedBanked: [...] }
 */
export function tally(rows) {
  const codes = {}, byVerdict = {}, blockedBanked = [], blockedUnbanked = [];
  const bump = (code, key) => { (codes[code] ??= { fired: 0, blocking: 0, asks: 0, exempt: 0, kind: OUTCOME_KIND[code] ?? 'unknown' })[key]++; };
  const classes = { paperwork: 0, contradiction: 0 };
  for (const r of rows) {
    for (const o of r.qa.outcomes) bump(o.code, 'fired');
    for (const b of r.gate.blocking) bump(b.code, 'blocking');
    for (const a of r.gate.asks) bump(a.code, 'asks');
    for (const e of r.gate.exempt) bump(e.code, 'exempt');
    const v = r.verdict || 'not banked';
    const t = (byVerdict[v] ??= { studies: 0, blocked: 0, asked: 0, clean: 0 });
    t.studies++;
    if (r.gate.blocking.length) t.blocked++; else if (r.gate.asks.length) t.asked++; else t.clean++;
    for (const b of r.gate.blocking) classes[blockClass(b.detail)]++;
    if (r.gate.blocking.length) (r.banked ? blockedBanked : blockedUnbanked).push(r);
  }
  const contradicted = rows.filter(r => r.gate.blocking.some(b => blockClass(b.detail) === 'contradiction'));
  return { codes, byVerdict, classes, blockedBanked, blockedUnbanked, contradicted };
}

export function sweep({ root = ROOT, slugs = null, bankedOnly = false, onProgress = null } = {}) {
  const banked = bankedVerdicts();
  const list = slugs ?? sweepSlugs(root);
  const rows = [], skipped = [];
  for (const slug of list) {
    if (bankedOnly && !banked.has(slug)) { skipped.push({ slug, why: 'no Evidence Book entry' }); continue; }
    let qa = null;
    try { qa = runQa(slug, { root }); } catch (e) { skipped.push({ slug, why: `QA threw: ${e.message}` }); continue; }
    if (!qa) { skipped.push({ slug, why: 'no prereg or results the pass could read' }); continue; }
    const verdict = banked.get(slug) ?? qa.verdictWord ?? null;
    const gate = qaGate(qa, verdict);
    rows.push({ slug, qa, gate, verdict, banked: banked.has(slug) });
    onProgress?.(rows.length, list.length, slug);
  }
  return { rows, skipped, ...tally(rows) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const started = Date.now();
  const r = sweep({ root: ROOT, bankedOnly: has('--banked-only'), onProgress: (i, n) => { if (i % 25 === 0) process.stderr.write(`  ${i}/${n}\r`); } });
  const L = [];
  const say = s => L.push(s);
  say(`# Research QA sweep — ${new Date().toISOString().slice(0, 10)}`);
  say('');
  say('Generated by `node scripts/research_qa_sweep.mjs --out plans/RESEARCH_QA_SWEEP.md`. What a sample of these fires turned out to MEAN, read by hand, is in `plans/RESEARCH_QA_PRECISION.md`; this file is counts only and judges nothing.');
  say('');
  say(`${r.rows.length} studies checked (${r.rows.filter(x => x.banked).length} of them banked in the Evidence Book), ${r.skipped.length} skipped, ${((Date.now() - started) / 1000).toFixed(0)}s.`);
  say('');
  say('## What fired, and what it may stop');
  say('');
  say('| Code | Kind | Authority | Fired | Blocking | Asking | Exempt |');
  say('|---|---|---|---|---|---|---|');
  for (const [code, c] of Object.entries(r.codes).sort((a, b) => b[1].fired - a[1].fired))
    say(`| ${code} | ${c.kind} | ${AUTHORITY_OF(code)} | ${c.fired} | ${c.blocking} | ${c.asks} | ${c.exempt} |`);
  say('');
  say('## By the verdict word it carries');
  say('');
  say('| Verdict | Studies | Blocked | Only asked | Nothing fired |');
  say('|---|---|---|---|---|');
  for (const v of [...VERDICT_WORDS, 'not banked']) { const t = r.byVerdict[v]; if (t) say(`| ${v} | ${t.studies} | ${t.blocked} | ${t.asked} | ${t.clean} |`); }
  say('');
  say('## What the blocking lines claim');
  say('');
  say(`${r.classes.paperwork} blocking lines are paperwork (no prereg found, no verdict word in the files, no seed, no B) and ${r.classes.contradiction} are a contradiction (the numbers or the dates argue with the verdict). Only the second group says anything about a result. A new bank is refused by either, but the bank script already refuses a study whose files carry no verdict word, so most of the paperwork count can never be the reason a bank is stopped.`);
  say('');
  say(`## Studies with a contradiction, banked or not (${r.contradicted.length})`);
  say('');
  for (const x of r.contradicted) say(`- \`${x.slug}\`${x.banked ? ` (banked ${x.verdict})` : ' (not banked)'} — ${x.gate.blocking.filter(b => blockClass(b.detail) === 'contradiction').map(b => `${b.code}: ${b.detail}${Object.keys(b.numbers ?? {}).length ? ` ${JSON.stringify(b.numbers)}` : ''}`).join('; ')}`);
  say('');
  say(`## Banked results the gate would stop today (${r.blockedBanked.length})`);
  say('');
  say('These are already in the Evidence Book. The gate stops a NEW bank, so nothing here is retracted by this sweep: each one is a line to adjudicate by hand — a real fault, or a false positive to exempt in its prereg.');
  say('');
  for (const x of r.blockedBanked) say(`- \`${x.slug}\` (${x.verdict}) — ${x.gate.blocking.map(b => `${b.code}: ${b.detail}${Object.keys(b.numbers ?? {}).length ? ` ${JSON.stringify(b.numbers)}` : ''}`).join('; ')}`);
  if (r.blockedUnbanked.length) {
    say('');
    say(`## Not banked, and the gate would stop them (${r.blockedUnbanked.length})`);
    say('');
    for (const x of r.blockedUnbanked) say(`- \`${x.slug}\` (${x.verdict ?? 'no verdict word'}) — ${x.gate.blocking.map(b => b.code).join(', ')}`);
  }
  if (r.skipped.length) {
    say('');
    say(`## Skipped (${r.skipped.length})`);
    say('');
    const why = {};
    for (const s of r.skipped) (why[s.why] ??= []).push(s.slug);
    for (const [w, slugs] of Object.entries(why)) say(`- ${w}: ${slugs.length} (${slugs.slice(0, 8).join(', ')}${slugs.length > 8 ? ', …' : ''})`);
  }
  const text = L.join('\n') + '\n';
  process.stdout.write(text);
  if (sampleN) {
    const pool = (onlyCode ? r.contradicted.filter(x => x.gate.blocking.some(b => b.code === onlyCode)) : r.contradicted);
    process.stdout.write(`\n\n===== ${Math.min(sampleN, pool.length)} of ${pool.length} to adjudicate =====\n`);
    for (const x of pool.slice(0, sampleN)) process.stdout.write(`\n${formatQa(x.qa)}\n`);
  }
  if (out) { writeFileSync(path.join(ROOT, out), text); process.stderr.write(`\nwrote ${out}\n`); }
}
