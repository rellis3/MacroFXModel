// Bank draft (js/bankResult.js): the verdict table, refusals, the drafted fields and their CHECK marks, the insert; dry runs
// over real slugs. Run: node js/bankResult.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as B from './bankResult.js';
import { parseLooseJson, findPrereg, runQa } from './researchQa.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

const PREREG = `# demo-study — does X widen Y?

**Pre-registered 2026-11-01, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | \`demo-study\` |
| Data | EURUSD and GOLD OANDA M1, 2016-01-04 → 2026-08-21 (lockbox) |

## 1. The claim

Where it comes from: a desk habit.

A rise in X is followed by a wider Y range over the next session. The source says so in its own words.

## 5. Power

| Cell | Planned n | SD | Design effect | **MDE** | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| main | 400 | 1 | 1 | 0.04 | 0.05 | POWERED |

## 8. What each verdict changes

- **Pass** → the page shows the Y width line.
- **Null** → the page stops saying X widens Y.
- **Underpowered** → closed as untestable here.
`;
const EVIDENCE = `import x from './y.js';\n\nexport const DESK_EVIDENCE = [\n  {\n    id: 'already-there', domain: 'misc', verdict: 'null', date: '2026-01-01', doc: 'forge/A_PREREG.md',\n  },\n];\n\nconst POWER = {\n  'already-there': { n: '1', note: 'x' },\n};\n`;
const REGISTER = `| ID | Question | Status | Branch | Updated |\n|---|---|---|---|---|\n| demo-study | does X widen Y? | RESULTS | b | 2026-11-02 | p | r | — | bank |\n| already-there | q | BANKED | b | 2026-01-01 | p | r | already-there | — |\n`;
// Research QA must have run before anything is banked (the gate, 2026-12-13). PASS = no check fired.
const qaPass = JSON.stringify({ id: 'demo-study', at: '2026-11-02T12:00:00Z', verdictWord: 'null', notes: [],
  outcomes: [{ code: 'PASS', detail: 'no check fired.', kind: 'none', blocks: [], numbers: {} }] });
const qaWith = (...outcomes) => JSON.stringify({ id: 'demo-study', at: '2026-11-02T12:00:00Z', verdictWord: 'null', notes: [], outcomes });

const results = { id: 'demo-study', verdict: 'null', ranAt: '2026-11-02T10:00:00Z', seed: 20261101, B: 2000, bar: 0.05,
  cells: [{ name: 'main', n: 412, est: 0.012, lo: -0.061, hi: 0.084, mde: 0.071, p: 0.4, verdict: 'null' }], placebo: { mean: 0 } };
const ctx = { slug: 'demo-study', results, mdText: null, preregText: PREREG, preregPath: 'forge/DEMO_STUDY_PREREG.md', resultsJsonPath: 'analysis/output/demo-study/results.json',
  resultsMdPath: 'analysis/output/demo-study/RESULTS.md', registerText: REGISTER, evidenceSource: EVIDENCE, domain: null, instruments: null, resultsFirstCommit: null, qa: qaPass };

test('verdict translation follows the banking table', () => {
  assert.deepEqual(B.translateVerdict('NULL'), { word: 'null', translated: false, note: '' });
  assert.equal(B.translateVerdict('PASSES as registered').word, 'validated');
  assert.equal(B.translateVerdict('UNJUDGEABLE').word, 'underpowered');
  assert.equal(B.translateVerdict('NULL but underpowered').word, 'underpowered');
  assert.equal(B.translateVerdict('FAIL').word, 'null'); assert.ok(B.translateVerdict('FAIL').translated);
  assert.equal(B.translateVerdict('MIXED').word, null); assert.match(B.translateVerdict('MIXED').note, /split/);
  assert.equal(B.translateVerdict('').word, null);
  assert.equal(B.translateVerdict('wibble').word, null);
});

test('refusals: existing id (with the line), no register row, missing verdict word', () => {
  const ex = B.buildDraft({ ...ctx, slug: 'already-there' });
  assert.equal(ex.ok, false); assert.equal(ex.code, 'exists'); assert.match(ex.refusal, /line 5\b/);
  const nr = B.buildDraft({ ...ctx, slug: 'unclaimed-study' });
  assert.equal(nr.code, 'no-register-row'); assert.match(nr.refusal, /CLAIMED/);
  const nv = B.buildDraft({ ...ctx, results: { ...results, verdict: undefined } });
  assert.equal(nv.code, 'no-verdict');
  const mixed = B.buildDraft({ ...ctx, results: { ...results, verdict: 'MIXED' } });
  assert.equal(mixed.code, 'no-verdict'); assert.match(mixed.refusal, /split/);
});

test('the draft: fields from results.json and the prereg, guessed ones marked CHECK', () => {
  const d = B.buildDraft(ctx);
  assert.equal(d.ok, true);
  const e = d.entry;
  assert.equal(e.id, 'demo-study'); assert.equal(e.verdict, 'null'); assert.equal(e.date, '2026-11-02');
  assert.equal(e.doc, 'forge/DEMO_STUDY_PREREG.md'); assert.deepEqual(e.also, ['analysis/output/demo-study/RESULTS.md']);
  assert.equal(e.claim, 'A rise in X is followed by a wider Y range over the next session.');
  assert.match(e.result, /^NULL\. main: est \+0\.012 \[-0\.061, \+0\.084\], n 412, MDE 0\.071 vs bar 0\.05, p 0\.4\.$/);
  assert.equal(e.use, 'the page stops saying X widens Y.');
  assert.deepEqual(e.instruments, ['EURUSD', 'GOLD']);
  assert.equal(e.domain, 'volatility');
  assert.deepEqual(d.power, { n: '412 units', note: 'MDE 0.071 vs bar 0.05' });
  const fields = new Set(d.checks.map(c => c.field));
  for (const f of ['domain', 'result', 'use', 'instruments', 'POWER.n']) assert.ok(fields.has(f), `CHECK on ${f}`);
  assert.ok(!fields.has('date') && !fields.has('claim') && !fields.has('verdict'), 'fields read straight from the files carry no CHECK');
  assert.match(d.text.entryBlock, /^  \{\n    id: 'demo-study', domain: 'volatility', verdict: 'null', date: '2026-11-02', doc: 'forge\/DEMO_STUDY_PREREG\.md', also: \['analysis\/output\/demo-study\/RESULTS\.md'\],  \/\/ CHECK: guessed from prereg keywords/);
  assert.match(d.text.entryBlock, /\n    instruments: \['EURUSD', 'GOLD'\],  \/\/ CHECK: parsed from the prereg Data row\n  \},\n$/);
  assert.match(d.text.powerLine, /^  'demo-study': \{ n: '412 units', note: 'MDE 0\.071 vs bar 0\.05' \},  \/\/ CHECK: n must be/);
});

test('flags win over guesses; a translated verdict and a commit-date fallback are said', () => {
  const d = B.buildDraft({ ...ctx, domain: 'events', instruments: 'NQ,SPX500', results: { ...results, verdict: 'FAIL', ranAt: undefined }, resultsFirstCommit: { date: '2026-11-03T08:00:00Z', sha: 'abc12345', shallowRoot: false } });
  assert.equal(d.entry.domain, 'events'); assert.deepEqual(d.entry.instruments, ['NQ', 'SPX500']);
  assert.equal(d.entry.verdict, 'null'); assert.ok(d.checks.some(c => c.field === 'verdict' && /FAIL/.test(c.why)));
  assert.equal(d.entry.date, '2026-11-03'); assert.match(d.entry.result, /^run by 2026-11-03: /);
  assert.ok(!d.checks.some(c => c.field === 'domain' || c.field === 'instruments'));
  assert.equal(B.buildDraft({ ...ctx, domain: 'nope' }).code, 'bad-domain');
});

test('the rendered block is valid JS and the insert lands after both anchors', () => {
  const d = B.buildDraft(ctx);
  const out = B.insertIntoEvidence(EVIDENCE, d.text.entryBlock, d.text.powerLine);
  const lines = out.split('\n');
  assert.equal(lines[lines.indexOf('export const DESK_EVIDENCE = [') + 1], '  {');
  assert.match(lines[lines.indexOf('export const DESK_EVIDENCE = [') + 2], /^    id: 'demo-study'/);
  assert.match(lines[lines.indexOf('const POWER = {') + 1], /^  'demo-study': \{ n:/);
  const arr = new Function(out.replace(/^import .*\n/m, '').replace('export const DESK_EVIDENCE', 'const DESK_EVIDENCE') + '\nreturn { DESK_EVIDENCE, POWER };')();
  assert.equal(arr.DESK_EVIDENCE[0].id, 'demo-study'); assert.equal(arr.DESK_EVIDENCE.length, 2); assert.equal(arr.POWER['demo-study'].n, '412 units');
  assert.throws(() => B.insertIntoEvidence('nothing here', '', ''), /anchor/);
});

const realCtx = slug => {
  const jp = `analysis/output/${slug}/results.json`, mp = `analysis/output/${slug}/RESULTS.md`;
  const results = fs.existsSync(path.join(root, jp)) ? parseLooseJson(read(jp)) : null;
  const preregPath = findPrereg(slug, { root, results });
  return { slug, results, mdText: fs.existsSync(path.join(root, mp)) ? read(mp) : null, preregText: preregPath ? read(preregPath) : null, preregPath,
    resultsJsonPath: jp, resultsMdPath: fs.existsSync(path.join(root, mp)) ? mp : null, registerText: read('plans/RESEARCH_REGISTER.md'), evidenceSource: read('js/deskEvidence.js'), resultsFirstCommit: null,
    qa: fs.existsSync(path.join(root, `analysis/output/${slug}/QA.json`)) ? read(`analysis/output/${slug}/QA.json`) : null };
};

test('the QA gate: no QA refuses, a mechanical outcome blocks the word it names, a heuristic one only asks', () => {
  const none = B.buildDraft({ ...ctx, qa: null });
  assert.equal(none.code, 'no-qa'); assert.match(none.refusal, /research_qa\.mjs demo-study --write/);
  assert.equal(B.buildDraft({ ...ctx, qa: '{not json' }).code, 'no-qa');

  // UNDERPOWERED blocks validated and null; the same cell may still be banked AS underpowered.
  const up = qaWith({ code: 'UNDERPOWERED', detail: 'cells.0: MDE exceeds the pass bar', kind: 'mechanical', blocks: ['validated', 'null'], numbers: { mde: 0.071, bar: 0.05 } });
  const blocked = B.buildDraft({ ...ctx, qa: up });
  assert.equal(blocked.ok, false); assert.equal(blocked.code, 'qa-blocks');
  assert.match(blocked.refusal, /UNDERPOWERED: cells\.0: MDE exceeds the pass bar/);
  assert.match(blocked.refusal, /"mde":0\.071/); assert.match(blocked.refusal, /mechanical/); assert.match(blocked.refusal, /\*\*QA exemption:\*\*/);
  const asUp = B.buildDraft({ ...ctx, qa: up, results: { ...results, verdict: 'underpowered' } });
  assert.equal(asUp.ok, true, asUp.refusal); assert.equal(asUp.entry.verdict, 'underpowered');

  // A heuristic outcome is a question in the notes, never a refusal.
  const heur = B.buildDraft({ ...ctx, qa: qaWith({ code: 'MISSING_CONTROL', detail: 'no control or placebo named', kind: 'heuristic', blocks: [], numbers: {} }) });
  assert.equal(heur.ok, true, heur.refusal);
  assert.ok(heur.notes.some(n => /Research QA asks: MISSING_CONTROL/.test(n) && /misfire/.test(n)), heur.notes.join('|'));
  assert.ok(!heur.checks.some(c => c.field === 'qa'));

  // An exempted outcome stops blocking and is said in the notes.
  const exempt = B.buildDraft({ ...ctx, qa: qaWith({ code: 'MISALIGNED', detail: 'scored past the lockbox cut', kind: 'mechanical', blocks: [], numbers: {}, exemption: 'owner rule: analysis shows all data' }) });
  assert.equal(exempt.ok, true, exempt.refusal);
  assert.ok(exempt.notes.some(n => /MISALIGNED is exempted by the prereg: owner rule/.test(n)), exempt.notes.join('|'));
});

test('dry run: two banked slugs are refused as already existing', () => {
  for (const slug of ['river-stops', 'swing-noise-stop']) {
    const d = B.buildDraft(realCtx(slug));
    assert.equal(d.ok, false, slug); assert.equal(d.code, 'exists'); assert.match(d.refusal, /line \d+/);
  }
});

test('dry run: a slug with results, a prereg and a register row but no entry drafts without throwing', () => {
  const base = realCtx('g10-2y-gap-momentum');
  assert.equal(B.buildDraft({ ...base, qa: null }).code, 'no-qa', 'nothing is banked before Research QA has run');

  // The real QA pass on this study: nothing blocks it. Its cells.2 MDE (0.0477) is above the bar (0.03), but the realised CI
  // [-0.0443, +0.0152] rules the bar out, so power is not the story — the reason this study was a false positive until 2026-12-13.
  const qa = runQa('g10-2y-gap-momentum', { root });
  assert.deepEqual(qa.outcomes.map(o => o.code), ['PASS'], 'a CI below the bar is not an underpowered cell');
  const d = B.buildDraft({ ...base, qa });
  assert.equal(d.ok, true, d.refusal);
  assert.equal(d.entry.verdict, 'null'); assert.equal(d.entry.doc, 'forge/G10_2Y_GAP_MOMENTUM_PREREG.md'); assert.equal(d.entry.date, '2026-11-28');
  assert.match(d.entry.result, /g10-2y-gap-l20h5/); assert.ok(d.checks.length >= 3);
  assert.equal(typeof B.formatDraft(d, 'g10-2y-gap-momentum'), 'string');
});
