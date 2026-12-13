/**
 * Research QA (research-protocol step 4.5): can this result be INTERPRETED? It never says whether the hypothesis is
 * true. Plain code, no model call. Six outcomes (plans/RESEARCH_OPPORTUNITY_ENGINE.md section 9): PASS, UNDERPOWERED,
 * MISALIGNED, MISSING_CONTROL, WRONG_TEST, NOT_REPLICATED; several may apply, each with the numbers behind it.
 *
 * Pure parts (parsers and rules) live here so the server can show a study's QA later. The CLI is
 * scripts/research_qa.mjs. Tested in js/researchQa.test.mjs. Node stdlib only.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

export const LOCKBOX_END = '2026-08-21';
export const VERDICT_WORDS = ['validated', 'null', 'underpowered', 'context'];

// HOW MUCH AUTHORITY EACH OUTCOME HAS (owner, 2026-12-13: "treat the mechanical checks as gates and the heuristic ones as prompts").
//   mechanical  arithmetic on numbers in the files, or a date comparison: the fact is either true or it is not, so it may block a bank.
//   heuristic   a keyword search over results.json and RESULTS.md: it checks for the MENTION, not the thing, so it asks a question and
//               never blocks. A control named something else fires a false positive; prose saying "we controlled for" passes with no control.
export const OUTCOME_KIND = { UNDERPOWERED: 'mechanical', MISALIGNED: 'mechanical', WRONG_TEST: 'mechanical', MISSING_CONTROL: 'heuristic', NOT_REPLICATED: 'heuristic', PASS: 'none' };
/** Which verdict words an outcome blocks banking as. An UNDERPOWERED cell can still be banked as underpowered: that verdict says what happened. */
export const BLOCKS = { MISALIGNED: [...VERDICT_WORDS], UNDERPOWERED: ['validated', 'null'], WRONG_TEST: ['validated', 'null'], MISSING_CONTROL: [], NOT_REPLICATED: [], PASS: [] };
export const AUTHORITY_OF = code => (BLOCKS[code]?.length ? 'blocks' : OUTCOME_KIND[code] === 'heuristic' ? 'asks' : 'none');
const PREREG_DIRS = ['forge', 'MD files', 'oi_research_book'];

// ── small helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
export const QA_FILE_OF = slug => `analysis/output/${slug}/QA.json`;
export const stemOf = slug => String(slug).replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase();
/** JSON.parse that tolerates the NaN / Infinity tokens Python's json.dump writes (gold-night-range-breakout). */
export function parseLooseJson(text) {
  return JSON.parse(String(text).replace(/(?<=[:,\[]\s*)-?(NaN|Infinity)(?=\s*[,\]}])/g, 'null'));
}
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const num = v => (isNum(v) ? v : typeof v === 'string' && /^[+-]?\d*\.?\d+(e[+-]?\d+)?$/i.test(v.trim()) ? Number(v) : null);
const dateOf = s => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(s ?? '').trim()); return m ? m[1] : null; };
const normWord = w => String(w ?? '').trim().toLowerCase().replace(/[^a-z ]/g, '').trim();

/**
 * QA exemptions a prereg declares for itself, so an owner rule is honoured instead of flagged on every run (2026-12-13):
 *   **QA exemption:** MISALIGNED - owner rule: this study tracks live data past the lockbox cut on purpose
 * The code may also be written LOCKBOX, ORDER, POWER, CONTROL or REPLICATION. A reason is required: a bare code is ignored and noted.
 * -> [{ code, reason }]
 */
const EX_ALIAS = { LOCKBOX: 'MISALIGNED', ORDER: 'MISALIGNED', POWER: 'UNDERPOWERED', CONTROL: 'MISSING_CONTROL', PLACEBO: 'MISSING_CONTROL', REPLICATION: 'NOT_REPLICATED', TEST: 'WRONG_TEST' };
export function parseQaExemptions(text) {
  const out = [], bad = [];
  for (const m of String(text ?? '').matchAll(/^[^\S\n]*(?:[-*]\s*)?(?:\*\*)?QA exemptions?:?(?:\*\*)?:?[^\S\n]*(.+)$/gim)) {
    for (const part of m[1].split(/;|(?<=\))\s*,/)) {
      const c = /^[^A-Za-z]*([A-Za-z_]+)/.exec(part.trim());
      if (!c) continue;
      const code = EX_ALIAS[c[1].toUpperCase()] ?? c[1].toUpperCase();
      if (!Object.hasOwn(OUTCOME_KIND, code) || code === 'PASS') { bad.push(c[1]); continue; }
      const reason = part.trim().slice(c[0].length).replace(/^[\s:\u2013\u2014-]+/, '').trim();
      if (reason.length >= 10) out.push({ code, reason: reason.slice(0, 300) });
      else bad.push(`${code} (no reason given)`);
    }
  }
  return { exemptions: out, bad };
}

/** Prereg path for a slug: forge/<STEM>_PREREG.md, else the results file's `prereg`, else any *PREREG*.md whose stem matches. */
export function findPrereg(slug, { root = process.cwd(), results = null } = {}) {
  const stem = stemOf(slug);
  const cands = [`forge/${stem}_PREREG.md`, `MD files/${stem}_PREREG.md`, `oi_research_book/${stem}_PREREG.md`];
  if (typeof results?.prereg === 'string') cands.unshift(results.prereg.replace(/\\/g, '/'));
  for (const c of cands) if (existsSync(path.join(root, c))) return c;
  for (const d of PREREG_DIRS) {
    if (!existsSync(path.join(root, d))) continue;
    const hit = readdirSync(path.join(root, d)).find(f => /PREREG/i.test(f) && f.replace(/_?PREREG.*$/i, '').toUpperCase() === stem);
    if (hit) return `${d}/${hit}`;
  }
  return null;
}

// ── prereg parser ──────────────────────────────────────────────────────────────────────────────────────────────────
/** Sections by number ("## 5. Power" -> 5), the header table, the pass bar / MDE / minimum-n gate, instruments, forward flag. */
export function parsePrereg(md) {
  const text = String(md ?? '');
  const lines = text.split(/\r?\n/);
  const title = (lines.find(l => /^#\s/.test(l)) ?? '').replace(/^#\s*/, '').trim();
  const registered = dateOf((/\*\*Pre-registered\s+(\d{4}-\d{2}-\d{2})/i.exec(text) ?? [])[1]);
  const sections = {}; let cur = null;
  for (const l of lines) {
    const h = /^##\s+§?(\d+)\b[.\s:]*(.*)$/.exec(l);
    const other = /^##\s+(.*)$/.exec(l);
    if (h) { cur = h[1]; sections[cur] = { title: h[2].trim(), text: '' }; continue; }
    if (other) { cur = other[1].trim().toLowerCase(); sections[cur] = { title: other[1].trim(), text: '' }; continue; }
    if (cur != null) sections[cur].text += l + '\n';
  }
  // the template's section titles, so a prereg with other numbering still maps
  const byTitle = re => Object.values(sections).find(s => re.test(s.title))?.text ?? '';
  const power = sections['5']?.text && /power/i.test(sections['5'].title) ? sections['5'].text : byTitle(/^power\b/i);
  const multiplicity = sections['6']?.text && /multiplic/i.test(sections['6'].title) ? sections['6'].text : byTitle(/multiplic/i);
  const changes = byTitle(/what (each verdict|it) changes/i) || sections['8']?.text || '';
  const gateSec = byTitle(/hypothes|criteria|gate/i) || sections['4']?.text || '';
  const claim = sections['1']?.text ?? byTitle(/claim/i);
  const header = {};
  for (const l of lines.slice(0, 40)) {
    const m = /^\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*$/.exec(l);
    if (m && !/^-+$/.test(m[1])) header[m[1].toLowerCase().replace(/\s+/g, ' ')] = m[2];
  }
  const dataRow = Object.entries(header).find(([k]) => /^data\b|periods?$/.test(k))?.[1] ?? '';
  const bars = parseBars(`${power}\n${multiplicity}\n${gateSec}`);
  const powerTable = parsePowerTable(power);
  const forward = /(?<!walk[- ])\bforward[- ](record|test|run|period|sample|scor)/i.test(dataRow + '\n' + gateSec + '\n' + title);
  const ex = parseQaExemptions(text);
  return { title, registered, header, dataRow, sections, claim, power, multiplicity, changes, gateSec, bars, powerTable, forward,
    qaExemptions: ex.exemptions, qaExemptionsBad: ex.bad, instruments: parseInstruments(dataRow || text.slice(0, 4000)) };
}

/** Numbers that follow "pass bar", "bar", "MDE", "minimum detectable", "gate" in prose. Nothing is guessed: no match, no bar. */
export function parseBars(text) {
  const t = String(text ?? ''); const out = [];
  const UNIT = '(%|pp|bp|R\\b|σ|sigma|ATR|trades|events|sessions|days|calls|nights|lines|episodes)?';
  const CONN = '(?:\\s*\\([^)]{0,50}\\))?\\s*(?:of|at|is|was|set at|=|:|≈|~|about|around)?\\s*(?:about|roughly)?\\s*\\*{0,2}';
  const pats = [
    ['bar', new RegExp('\\b(?:pass bar|bar)' + CONN + '([+-]?\\d*\\.\\d+|[+-]?\\d+)\\s*' + UNIT, 'gi')],
    ['mde', new RegExp('\\b(?:MDE|minimum detectable (?:effect|improvement|uplift|difference))' + CONN + '([+-]?\\d*\\.\\d+|[+-]?\\d+)\\s*' + UNIT, 'gi')],
    ['gate', /\b(?:minimum[- ]n|n\s*(?:≥|>=)|at least|no fewer than|floor of)\s*\*{0,2}([\d,]{2,7})\s*(trades|events|sessions|days|calls|nights|resolved|lines|setups|episodes|firings|releases)\b/gi],
  ];
  for (const [kind, re] of pats) {
    let m;
    while ((m = re.exec(t)) && out.length < 60) {
      const v = Number(String(m[1]).replace(/,/g, '')); if (!Number.isFinite(v)) continue;
      if (/^\s*%?\s*power\b/i.test(t.slice(m.index + m[0].length))) continue;   // "MDE 80% power" is not a number
      if (kind === 'gate' && !(Number.isInteger(v) && v >= 20)) continue;
      out.push({ kind, value: v, unit: (m[2] ?? '').trim(), text: m[0].replace(/\s+/g, ' ').trim().slice(0, 80), index: m.index });
    }
  }
  out.sort((a, b) => a.index - b.index);
  const first = k => out.find(o => o.kind === k) ?? null;
  return { all: out, bar: first('bar'), mde: first('mde'), gateN: first('gate') };
}

/** The §5 power table: rows of a markdown table whose header has an MDE column and a bar column. */
export function parsePowerTable(text) {
  const rows = [];
  const lines = String(text ?? '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^\|/.test(lines[i]) || !/mde/i.test(lines[i])) continue;
    const head = lines[i].split('|').slice(1, -1).map(c => c.trim().toLowerCase());
    const col = re => head.findIndex(h => re.test(h));
    const ci = { name: 0, n: col(/\bn\b|planned/), mde: col(/\*?\*?mde/), bar: col(/bar|sesoi/), verdict: col(/verdict/) };
    if (ci.mde < 0) continue;
    for (let j = i + 2; j < lines.length && /^\|/.test(lines[j]); j++) {
      const c = lines[j].split('|').slice(1, -1).map(x => x.trim());
      const pick = k => (ci[k] >= 0 ? num((/[+-]?\d*\.?\d+/.exec((c[ci[k]] ?? '').replace(/,/g, '')) ?? [])[0]) : null);
      if (c.length < 3 || /^-+$/.test(c[0])) continue;
      rows.push({ name: c[0].replace(/\*/g, ''), n: pick('n'), mde: pick('mde'), bar: pick('bar'), verdict: ci.verdict >= 0 ? (c[ci.verdict] ?? '').replace(/\*/g, '') : '' });
    }
    break;
  }
  return rows;
}

const CCY = 'USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|SEK|NOK';
const INSTR_ALIAS = [[/\bXAU ?\/? ?USD\b|\bgold\b/i, 'GOLD'], [/\bNAS ?100(?:_USD)?\b|\bNQ\b|\bnasdaq\b/i, 'NQ'], [/\bSPX ?500\b|\bSPX\b|\bES\b|\bS&P ?500\b/, 'SPX500'],
  [/\bUS ?30\b|\bDOW\b/i, 'US30'], [/\bUS ?2000\b|\bRussell\b/i, 'US2000'], [/\bDE ?30\b|\bDAX\b/i, 'DE30'], [/\bUK ?100\b|\bFTSE\b/i, 'UK100']];
/** Instrument spellings the Evidence Book uses, found in a Data row (FX as EURUSD, GOLD, NQ, SPX500, US30, US2000, DE30, UK100). */
export function parseInstruments(text) {
  const s = String(text ?? ''); const out = new Set();
  for (const m of s.matchAll(new RegExp(`\\b(${CCY})(?:\\s*\\/\\s*)?(${CCY})\\b`, 'g'))) if (m[1] !== m[2]) out.add(m[1] + m[2]);   // EURUSD or EUR/USD, never "USD EUR" from a list
  for (const [re, name] of INSTR_ALIAS) if (re.test(s)) out.add(name);
  return [...out];
}

// ── RESULTS.md parser ──────────────────────────────────────────────────────────────────────────────────────────────
export function parseResultsMd(md) {
  const text = String(md ?? '');
  const sections = {}; let cur = 'preamble'; sections[cur] = '';
  for (const l of text.split(/\r?\n/)) { const h = /^##\s+(.*)$/.exec(l); if (h) { cur = h[1].trim(); sections[cur] = ''; } else sections[cur] += l + '\n'; }
  const verdictHead = Object.keys(sections).find(k => /^verdict/i.test(k));
  const verdictText = verdictHead ? `${verdictHead}\n${sections[verdictHead]}` : (text.match(/\*\*Verdict:?\*?\*?[^\n]*/i)?.[0] ?? '');
  let tableWords = [];
  const tl = text.split(/\r?\n/);
  for (let i = 0; i < tl.length; i++) {
    if (!/^\|/.test(tl[i])) continue;
    const head = tl[i].split('|').slice(1, -1).map(c => c.trim().toLowerCase()); const vi = head.findIndex(h => /verdict/.test(h));
    if (vi < 0) continue;
    for (let j = i + 2; j < tl.length && /^\|/.test(tl[j]); j++) { const c = tl[j].split('|').slice(1, -1)[vi] ?? ''; const w = /\b(VALIDATED|NULL|UNDERPOWERED|CONTEXT|PASS(?:ES)?|FAIL|MIXED|INCONCLUSIVE|UNJUDGEABLE|DEAD)\b/i.exec(c); if (w) tableWords.push(w[1].toUpperCase()); }
    i = tl.findIndex((l, k) => k > i && !/^\|/.test(l)) - 1; if (i < 0) break;
  }
  const words = [...((verdictText || tableWords.join(' ')).toUpperCase().matchAll(/\b(VALIDATED|NULL|UNDERPOWERED|CONTEXT|PASS(?:ES)?|FAIL|MIXED|INCONCLUSIVE|UNJUDGEABLE|DEAD)\b/g))].map(m => m[1]);
  const run = dateOf((/\bRun\s+(\d{4}-\d{2}-\d{2})/i.exec(text) ?? /\brun\s+(?:on\s+)?(\d{4}-\d{2}-\d{2})/i.exec(text) ?? [])[1]);
  const seed = num((/\bseed\s*[=:]?\s*(\d{6,})/i.exec(text) ?? [])[1]);
  const B = num((/\bB\s*=\s*([\d,]+)/.exec(text) ?? [])[1]?.replace(/,/g, ''));
  const controlsSection = Object.keys(sections).find(k => /control|placebo|benchmark|mirror/i.test(k)) ?? null;
  const controlMentions = (text.match(/\b(placebo|control|shuffle[d]?|benchmark|mirror|permutation|baseline|naive)\b/gi) ?? []).length;
  const splitMentions = (text.match(/\b(both halves|halves|by year|out[- ]of[- ]sample|OOS|held[- ]out|confirm (?:period|years|window)|first half|second half)\b/gi) ?? []).length;
  const dataDates = [];
  for (const l of text.split(/\r?\n/)) if (/^(\*\*)?(Data|Scored|Window|Sample|Period)s?\b/i.test(l)) for (const m of l.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)) dataDates.push(m[1]);
  return { sections, verdictWords: words, verdictSource: verdictText ? 'heading' : tableWords.length ? 'table' : null, verdictText: verdictText.trim(), run, seed, B, controlsSection, controlMentions, splitMentions, dataDates };
}

// ── results.json: blocks, verdict word, dates, controls, splits ────────────────────────────────────────────────────
const SPLIT_KEY = /^(halves?|h1|h2|half_|by_year|years?(_pos)?$|oos|is_oos|out_of_sample|confirm|fit|holdout|heldout|is$|oos$|eras?$|period)/i;
const CONTROL_KEY = /placebo|control|shuffle|benchmark|positive_control|mirror|permutation|random|null_dist|known_zero|planted/i;
const DATE_SKIP = /ran|run|generated|commit|created|updated|forward|prereg|registered|banked|^at$|At$|date$|first|start|from|begin|since|^fit$|^is$|available/i;

/** Every object in the results that looks like a scored block: has an n or an estimate with an interval or a verdict word. */
export function collectBlocks(results) {
  const blocks = [];
  const walk = (o, p) => {
    if (!o || typeof o !== 'object' || p.length > 5) return;
    if (Array.isArray(o)) { o.forEach((v, i) => walk(v, [...p, String(i)])); return; }
    const keys = Object.keys(o);
    const est = ['est', 'mean', 'gamma', 'diff', 'paired', 'skill', 'beta', 'b', 'ic', 'estimate', 'value', 'effect', 'uplift'].find(k => isNum(o[k]));
    let lo = isNum(o.lo) ? o.lo : null, hi = isNum(o.hi) ? o.hi : null;
    for (const k of ['ci', 'ci95', 'ci_95', 'interval']) if (lo == null && Array.isArray(o[k]) && o[k].length === 2 && isNum(o[k][0]) && isNum(o[k][1])) [lo, hi] = o[k];
    for (const k of keys) if (lo == null && /^ci$|_ci$|ci95/i.test(k) && Array.isArray(o[k]) && o[k].length === 2 && isNum(o[k][0])) [lo, hi] = o[k];
    const vw = ['verdict', 'cell_verdict', 'cellVerdict', 'status'].map(k => o[k]).find(v => typeof v === 'string');
    const n = isNum(o.n) ? o.n : isNum(o.n_events) ? o.n_events : o.n && typeof o.n === 'object' ? Object.values(o.n).find(isNum) ?? null : null;
    const scored = n != null || (est && lo != null) || (vw && (lo != null || est));
    if (scored && p.length) {
      const bar = ['bar', 'pass_bar', 'passBar', 'sesoi'].map(k => num(o[k])).find(v => v != null) ?? null;
      const mde = ['mde', 'MDE', 'mde_uplift'].map(k => num(o[k])).find(v => v != null) ?? null;
      blocks.push({ path: p.join('.'), name: o.name ?? o.cell ?? p[p.length - 1], n, est: est ? o[est] : null, estKey: est ?? null, lo, hi, mde, bar,
        p: num(o.p ?? o.p_boot ?? o.pval) , verdict: vw ?? null, split: keys.some(k => SPLIT_KEY.test(k)), control: keys.some(k => CONTROL_KEY.test(k)) });
    }
    for (const k of keys) if (o[k] && typeof o[k] === 'object') walk(o[k], [...p, k]);
  };
  walk(results, []);
  return blocks;
}

/** All keys and date strings in the results, for the control / split / lockbox checks. */
export function scanResults(results) {
  const keys = new Set(); const dates = [];
  const walk = (o, p) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      keys.add(k);
      if (typeof v === 'string' && dateOf(v) && !DATE_SKIP.test(k) && !DATE_SKIP.test(p[p.length - 1] ?? '')) dates.push({ key: [...p, k].join('.'), date: dateOf(v) });
      if (Array.isArray(v) && v.length === 2 && typeof v[1] === 'string' && dateOf(v[1]) && !DATE_SKIP.test(k)) dates.push({ key: [...p, k, '1'].join('.'), date: dateOf(v[1]) });   // [from, to]
      if (v && typeof v === 'object' && p.length < 6) walk(v, [...p, k]);
    }
  };
  walk(results, []);
  const controls = [...keys].filter(k => CONTROL_KEY.test(k));
  const splits = [...keys].filter(k => SPLIT_KEY.test(k));
  const latest = dates.sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
  const bar = ['bar', 'pass_bar', 'bar_uplift', 'null_bar_ic', 'sesoi'].map(k => num(results?.[k] ?? results?.meta?.[k])).find(v => v != null) ?? null;
  const gate = ['gate', 'min_n', 'minN', 'n_gate'].map(k => num(results?.[k] ?? results?.meta?.[k])).find(v => v != null) ?? null;
  const B = ['B', 'b', 'reps', 'boot', 'draws', 'n_boot', 'bootstrap'].map(k => num(results?.[k] ?? results?.meta?.[k])).find(v => v != null) ?? null;
  const seed = num(results?.seed ?? results?.meta?.seed) ?? null;
  return { controls, splits, latest, bar, gate, B, seed };
}

/** The study's verdict word: results.verdict, a verdicts map, a family verdict, else the RESULTS.md verdict heading. */
export function verdictWordOf(results, md) {
  const pick = (raw, source) => { const w = normWord(raw); return { raw: String(raw), word: VERDICT_WORDS.includes(w) ? w : null, source }; };
  if (typeof results?.verdict === 'string') return pick(results.verdict, 'results.json verdict');
  const fam = results?.family_verdict ?? results?.meta?.family_verdict ?? results?.familyVerdict;
  if (typeof fam === 'string') return pick(fam, 'results.json family_verdict');
  if (results?.verdicts && typeof results.verdicts === 'object') {
    const vals = Object.values(results.verdicts).filter(v => typeof v === 'string');
    const bad = vals.map(normWord).filter(w => !VERDICT_WORDS.includes(w));
    return { raw: vals.join(' / '), word: vals.length && !bad.length ? normWord(vals[0]) : null, source: 'results.json verdicts', all: vals };
  }
  const first = md?.verdictWords?.[0];
  if (first) return pick(first, `RESULTS.md verdict ${md.verdictSource ?? 'heading'}`);
  return { raw: '', word: null, source: 'absent' };
}

// ── git ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** First commit that added a path: { sha, date, shallowRoot }. On a shallow clone a file first seen at the graft root has an unknown true date. */
export function gitFirstAdd(rel, root = process.cwd()) {
  try {
    const out = execFileSync('git', ['log', '--diff-filter=A', '--format=%H %cI', '--', rel], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (!out) return null;
    const [sha, date] = out.split('\n').pop().split(' ');
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === 'true';
    const roots = shallow ? execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n') : [];
    return { sha: sha.slice(0, 8), date, shallowRoot: roots.includes(sha) };
  } catch { return null; }
}

// ── the rules ──────────────────────────────────────────────────────────────────────────────────────────────────────
const includes = (lo, hi, x) => lo != null && hi != null && x != null && lo <= x && x <= hi;
const r = (x, d = 4) => (x == null ? null : Number(Number(x).toFixed(d)));

/**
 * inputs: { prereg (parsed or null), preregAdd {date, shallowRoot} | null, results (object|null), md (parsed|null),
 *           ranAt, resultsAdd {date, shallowRoot} | null }
 */
export function qaRules(inp) {
  const out = []; const notes = [];
  // A prereg may exempt itself from a check with a reason (parseQaExemptions). The outcome is still reported, because the fact still
  // holds; it simply stops blocking, and carries the reason. Hiding it would make the QA.json read as if the check had never fired.
  const ex = new Map((inp.prereg?.qaExemptions ?? []).map(e => [e.code, e.reason]));
  for (const b of inp.prereg?.qaExemptionsBad ?? []) notes.push(`prereg declares a QA exemption this pass cannot read: ${b}`);
  const add = (code, detail, numbers = {}) => {
    const exemption = ex.get(code) ?? null;
    out.push({ code, detail, numbers, kind: OUTCOME_KIND[code] ?? 'mechanical', blocks: exemption ? [] : [...(BLOCKS[code] ?? [])], ...(exemption ? { exemption } : {}) });
    if (exemption) notes.push(`${code} is exempted by the prereg: ${exemption}`);
  };
  const results = inp.results ?? {}; const md = inp.md ?? null; const pr = inp.prereg ?? null;
  const blocks = collectBlocks(results); const scan = scanResults(results);
  const vw = verdictWordOf(results, md);
  const bar = scan.bar ?? pr?.powerTable?.find(x => x.bar != null)?.bar ?? pr?.bars?.bar?.value ?? null;
  const barSrc = scan.bar != null ? 'results.json' : pr?.powerTable?.some(x => x.bar != null) ? 'prereg §5 table' : pr?.bars?.bar ? `prereg: "${pr.bars.bar.text}"` : null;
  const gateN = scan.gate ?? pr?.bars?.gateN?.value ?? null;
  const regMde = pr?.powerTable?.find(x => x.mde != null)?.mde ?? null;
  const regMdeFor = b => { const nm = String(b.name ?? '').toLowerCase(), pth = b.path.toLowerCase();
    return pr?.powerTable?.find(x => x.mde != null && x.name && (nm.includes(x.name.toLowerCase()) || pth.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(nm) && nm.length > 2))?.mde ?? null; };
  if (bar == null) notes.push('bar not found (no pass bar in results.json or the prereg §5/§6; UNDERPOWERED cannot be checked against a bar)');
  const nullish = w => /^(null|fail|nothing passes|dead|falsified)/.test(normWord(w));
  const validish = w => /^(validated|pass)/.test(normWord(w));

  // UNDERPOWERED
  for (const b of blocks) {
    const cellBar = b.bar ?? bar;
    if (b.verdict && nullish(b.verdict) && cellBar != null) {
      if (b.lo != null && includes(b.lo, b.hi, cellBar))
        add('UNDERPOWERED', `${b.path}: verdict ${b.verdict} but the 95% CI still includes the pass bar`, { lo: r(b.lo), hi: r(b.hi), bar: cellBar, n: b.n });
      if (b.mde != null && b.mde > cellBar) add('UNDERPOWERED', `${b.path}: MDE exceeds the pass bar`, { mde: r(b.mde), bar: cellBar, n: b.n });
    }
    const rm = regMdeFor(b);
    if (b.mde != null && rm != null && b.mde > rm * 1.5 && b.verdict && nullish(b.verdict))
      add('UNDERPOWERED', `${b.path}: realised MDE is well above the registered MDE (prereg §5 table)`, { mde: r(b.mde), registeredMde: rm });
    if (gateN != null && b.n != null && b.n < gateN) add('UNDERPOWERED', `${b.path}: n below the registered minimum-n gate`, { n: b.n, gate: gateN });
  }
  if (!blocks.length && vw.word === 'null' && bar != null && md?.verdictText) notes.push('no scored blocks found in results.json; the CI-vs-bar check ran on nothing');

  // MISALIGNED
  if (!pr) add('MISALIGNED', 'prereg missing: no forge/<STEM>_PREREG.md, no `prereg` path in results.json', {});
  const ran = inp.ranAt ?? (inp.resultsAdd && !inp.resultsAdd.shallowRoot ? inp.resultsAdd.date : null);
  const ranSrc = inp.ranAt ? 'ranAt' : ran ? 'results file first commit' : null;
  if (pr && inp.preregAdd) {
    if (inp.preregAdd.shallowRoot) notes.push(`prereg first commit sits at the shallow-clone root (${inp.preregAdd.date}); its true add date is unknown here, so the order check used the header date`);
    const preregDate = inp.preregAdd.shallowRoot ? pr.registered : inp.preregAdd.date;
    if (ran && preregDate && new Date(ran) < new Date(inp.preregAdd.shallowRoot ? preregDate : preregDate))
      add('MISALIGNED', `results ran (${ranSrc}) before the prereg was ${inp.preregAdd.shallowRoot ? 'dated' : 'first committed'}`, { ranAt: ran, prereg: preregDate });
  } else if (pr && !inp.preregAdd) notes.push('prereg has no git history here; order check skipped');
  if (!ran) notes.push('no ranAt in results.json and no usable results-file commit date; order check skipped');
  const late = [scan.latest, ...(md?.dataDates ?? []).map(d => ({ key: 'RESULTS.md data line', date: d }))].filter(d => d && d.date > LOCKBOX_END).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (late) {
    if (pr?.forward) notes.push(`scored dates run to ${late.date}, after the lockbox cut; the prereg says forward, so exempt`);
    else add('MISALIGNED', `scored data runs past the lockbox cut ${LOCKBOX_END} (${late.key})${pr && /lockbox/i.test(pr.dataRow) ? `; prereg Data row says: "${pr.dataRow.match(/[^.;]*lockbox[^.;]*/i)?.[0].trim()}"` : ''}`, { latest: late.date, lockbox: LOCKBOX_END });
  }

  const prLate = pr ? [...pr.dataRow.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map(m => m[1]).sort().pop() : null;
  if (prLate && prLate > LOCKBOX_END && !late && !pr.forward) notes.push(`prereg Data row runs to ${prLate}, after the lockbox cut ${LOCKBOX_END}; results.json carries no scored end date to check`);

  // MISSING_CONTROL
  const ctl = scan.controls.length || blocks.some(b => b.control) || md?.controlsSection || (md?.controlMentions ?? 0) > 0;
  if (!ctl) add('MISSING_CONTROL', 'no placebo / control / shuffle / benchmark / mirror block in results.json and no Controls section or mention in RESULTS.md', {});

  // WRONG_TEST
  if (!vw.word) add('WRONG_TEST', vw.raw ? `verdict word "${vw.raw}" is not one of ${VERDICT_WORDS.join('/')} (${vw.source})` : 'no verdict word in results.json or RESULTS.md', { raw: vw.raw });
  if (scan.seed == null && md?.seed == null) add('WRONG_TEST', 'no seed recorded in results.json (or RESULTS.md)', {});
  const anyCI = blocks.some(b => b.lo != null);
  if (anyCI && scan.B == null && md?.B == null) add('WRONG_TEST', 'confidence intervals are reported but no B (bootstrap draws) is recorded', { blocksWithCI: blocks.filter(b => b.lo != null).length });
  for (const b of blocks) if (b.verdict && validish(b.verdict) && b.lo != null) {
    const cellBar = b.bar ?? bar;
    if (includes(b.lo, b.hi, 0)) add('WRONG_TEST', `${b.path}: marked ${b.verdict} but the CI includes 0`, { lo: r(b.lo), hi: r(b.hi) });
    else if (cellBar != null && (b.bar != null || b.mde != null) && includes(b.lo, b.hi, cellBar)) add('WRONG_TEST', `${b.path}: marked ${b.verdict} but the CI includes the pass bar`, { lo: r(b.lo), hi: r(b.hi), bar: cellBar });
  }

  // NOT_REPLICATED
  const validated = vw.word === 'validated' || blocks.some(b => b.verdict && validish(b.verdict));
  if (validated && !scan.splits.length && !blocks.some(b => b.split) && !(md?.splitMentions > 0))
    add('NOT_REPLICATED', 'a validated verdict with no halves / by-year / OOS field in results.json and no mention of halves or out-of-sample in RESULTS.md', {});

  if (!out.length) add('PASS', 'no check fired. That is what this says: the six checks found nothing, NOT that the result is sound', {});
  return { outcomes: out, notes, verdictWord: vw, blocks: blocks.length, bar, barSrc, gateN, registeredMde: regMde, registeredMdeProse: pr?.bars?.mde?.text ?? null, controls: scan.controls, splits: scan.splits, latestDate: scan.latest, seed: scan.seed ?? md?.seed ?? null, B: scan.B ?? md?.B ?? null, ranAt: ran, ranSrc };
}

/** Read everything for a slug and run the rules. Returns null when the slug has no results at all. */
export function runQa(slug, { root = process.cwd(), git = gitFirstAdd } = {}) {
  const dir = `analysis/output/${slug}`;
  const jsonRel = `${dir}/results.json`, mdRel = `${dir}/RESULTS.md`;
  const hasJson = existsSync(path.join(root, jsonRel)), hasMd = existsSync(path.join(root, mdRel));
  if (!hasJson && !hasMd) return null;
  let results = null, jsonError = null;
  if (hasJson) { try { results = parseLooseJson(readFileSync(path.join(root, jsonRel), 'utf8')); } catch (e) { jsonError = e.message; } }
  const md = hasMd ? parseResultsMd(readFileSync(path.join(root, mdRel), 'utf8')) : null;
  const preregPath = findPrereg(slug, { root, results });
  const prereg = preregPath ? parsePrereg(readFileSync(path.join(root, preregPath), 'utf8')) : null;
  const preregAdd = preregPath ? git(preregPath, root) : null;
  const resultsAdd = git(hasJson ? jsonRel : mdRel, root);
  const ranAt = typeof results?.ranAt === 'string' ? results.ranAt : typeof results?.run === 'string' ? results.run : md?.run ?? null;
  const q = qaRules({ prereg, preregAdd, results, md, ranAt, resultsAdd });
  if (jsonError) q.notes.unshift(`results.json did not parse (${jsonError}); rules ran on RESULTS.md only`);
  return {
    id: slug, at: new Date().toISOString(), outcomes: q.outcomes, verdictWord: q.verdictWord.word, notes: q.notes,
    inputs: { prereg: preregPath, preregRegistered: prereg?.registered ?? null, preregFirstCommit: preregAdd, resultsJson: hasJson ? jsonRel : null, resultsMd: hasMd ? mdRel : null,
      resultsFirstCommit: resultsAdd, ranAt: q.ranAt, ranAtSource: q.ranSrc, verdictRaw: q.verdictWord.raw, verdictSource: q.verdictWord.source, seed: q.seed, B: q.B, blocks: q.blocks,
      bar: q.bar, barSource: q.barSrc, gateN: q.gateN, registeredMde: q.registeredMde, registeredMdeProse: q.registeredMdeProse, controls: q.controls, splits: q.splits, latestScoredDate: q.latestDate, lockboxEnd: LOCKBOX_END, forward: prereg?.forward ?? false },
  };
}

/**
 * Does the QA pass stand in the way of banking this slug as `verdict`? Reads a QA.json of any age: an outcome written before the
 * authority split carries no `blocks`, so the code map stands in. -> { found, at, blocking, asks, exempt, ok }
 *   blocking  mechanical outcomes that name this verdict word (or any, when the word could not be read): the bank waits on them
 *   asks      heuristic outcomes: a question to answer in RESULTS.md or to exempt in the prereg, never a refusal
 */
export function qaGate(qa, verdict = null) {
  const o = typeof qa === 'string' ? (() => { try { return JSON.parse(qa); } catch { return null; } })() : qa;
  if (!o || !Array.isArray(o.outcomes)) return { found: false, at: null, blocking: [], asks: [], exempt: [], ok: true };
  const v = String(verdict ?? o.verdictWord ?? '').toLowerCase() || null;
  const blocking = [], asks = [], exempt = [];
  for (const x of o.outcomes) {
    const code = String(x?.code ?? '').toUpperCase(); if (!code || code === 'PASS') continue;
    if (x?.exemption) { exempt.push({ code, detail: x.detail ?? '', exemption: x.exemption }); continue; }
    const b = Array.isArray(x.blocks) ? x.blocks : (BLOCKS[code] ?? []);
    if (b.length && (!v || b.includes(v))) blocking.push({ code, detail: x.detail ?? '', numbers: x.numbers ?? {} });
    else if (!b.length) asks.push({ code, detail: x.detail ?? '' });
  }
  return { found: true, at: String(o.at ?? '').slice(0, 10) || null, blocking, asks, exempt, ok: blocking.length === 0 };
}

/** One line per outcome with its authority and numbers, then the inputs. */
export function formatQa(q) {
  const v = q.verdictWord ?? null;
  const mark = o => (o.exemption ? 'exempt' : (o.blocks ?? BLOCKS[o.code] ?? []).length === 0 ? (o.code === 'PASS' ? '' : 'asks ') : (!v || (o.blocks ?? BLOCKS[o.code] ?? []).includes(v)) ? 'BLOCKS' : 'noted');
  const L = [`Research QA: ${q.id}  (verdict word: ${v ?? 'none'})`];
  for (const o of q.outcomes) L.push(`  ${String(mark(o)).padEnd(7)} ${o.code.padEnd(16)} ${o.detail}${o.exemption ? ` [prereg exemption: ${o.exemption}]` : ''}${Object.keys(o.numbers).length ? '  ' + JSON.stringify(o.numbers) : ''}`);
  for (const n of q.notes) L.push(`          note             ${n}`);
  const blocked = q.outcomes.some(o => { const b = o.blocks ?? BLOCKS[o.code] ?? []; return b.length && (!v || b.includes(v)); });
  L.push(blocked ? `  => banking as ${v ?? 'any verdict'} is blocked until the BLOCKS lines are answered (mechanical: arithmetic or a date, not a guess)`
    : q.outcomes.some(o => (o.blocks ?? BLOCKS[o.code] ?? []).length === 0 && o.code !== 'PASS' && !o.exemption) ? '  => nothing blocks the bank; the "asks" lines are keyword searches and can misfire, so answer them in RESULTS.md or exempt them in the prereg'
    : '  => nothing blocks the bank');
  L.push('  inputs:');
  for (const [k, v] of Object.entries(q.inputs)) L.push(`    ${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : v}`);
  return L.join('\n');
}
