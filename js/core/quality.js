/**
 * CORE BRAIN data quality (owner, 2026-12-03: "imagine a quantitative engineer in front of every engine validating every piece of information").
 * Plain code, no model call: a few milliseconds per build. Every core dataset runs its own rules (each module exports QUALITY, the rule list) through
 * these primitives and puts the result in its envelope as `quality`. Pure: values in, plain objects out.
 *
 *   pass   the value is used as is
 *   warn   the value is used, flagged with the reason (a lagging publisher, a big but possible move, a source disagreement)
 *   fail   the value cannot be right (outside what is physically possible, dated in the future, a duplicate, broken arithmetic, a dead feed):
 *          the dataset WITHHOLDS it (null in data, the reason in quality) and readers treat it as missing, which they already handle.
 *
 * A big real move is never a fail: a jump only warns, so a 2022 gilt day or an April 2020 payrolls print still reaches the readers.
 * Staleness reuses js/dataHealth.js classify (each source judged against its own cadence, business days for market data).
 */
import { classify } from '../dataHealth.js';

export const VERSION = 'core-q-1';
export const LEVELS = ['pass', 'warn', 'fail'];
const RANK = { pass: 0, warn: 1, fail: 2 };
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);

/** One check's result. */
export const res = (id, status, why = null, extra = null) => ({ id, status, ...(why ? { why } : {}), ...(extra ?? {}) });
const PASS = id => res(id, 'pass');
/** The worst status in a list of results (pass when empty). */
export const worst = list => (list ?? []).reduce((w, r) => (r && RANK[r.status] > RANK[w] ? r.status : w), 'pass');

/** One item's verdict from its checks: { status, issues: the non-pass results }. Pass results are counted, not kept (payload stays small). */
export function item(checks) {
  const list = (checks ?? []).filter(Boolean);
  return { status: worst(list), n: list.length, issues: list.filter(r => r.status !== 'pass') };
}

/** An item with more results added (a check that runs later in the build). */
export function extend(it, more) {
  const add = (more ?? []).filter(Boolean);
  return { status: worst([{ status: it?.status ?? 'pass' }, ...add]), n: (it?.n ?? 0) + add.length, issues: [...(it?.issues ?? []), ...add.filter(r => r.status !== 'pass')] };
}

/** The dataset's quality block from { key: item }. issues: fails first, then warns, capped. */
export function summarise(items, { now = Date.now(), cap = 60 } = {}) {
  const entries = Object.entries(items ?? {}).filter(([, v]) => v);
  const counts = { pass: 0, warn: 0, fail: 0 };
  for (const [, v] of entries) counts[v.status]++;
  const issues = entries.flatMap(([key, v]) => v.issues.map(r => ({ key, ...r })))
    .sort((a, b) => RANK[b.status] - RANK[a.status] || String(a.key).localeCompare(String(b.key)));
  const checks = entries.reduce((s, [, v]) => s + v.n, 0);
  return { version: VERSION, checkedAt: new Date(now).toISOString(), status: worst(entries.map(([, v]) => v)), items: entries.length, checks, counts,
    issues: issues.slice(0, cap), more: Math.max(0, issues.length - cap), byKey: Object.fromEntries(entries.map(([k, v]) => [k, v.status])) };
}

/** The value, or null when its item failed (the dataset withholds it). */
export const keep = (value, it) => (it?.status === 'fail' ? null : value);

// ── the primitives ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * On schedule, judged by dataHealth.classify against the source's own cadence: fresh -> pass; lagging (2-6 cadences) or stale (6-30) -> warn;
 * dead (over 30 cadences: discontinued, not late) -> fail; no time at all -> warn.
 * src: { last (ISO or ms), cadenceDays, market (business days, default true), label }
 */
export function onSchedule(id, src, now = Date.now()) {
  const c = classify({ id, label: src?.label ?? id, last: src?.last ?? null, cadenceDays: src?.cadenceDays ?? 1, market: src?.market ?? true }, now);
  if (c.state === 'fresh') return PASS(id);
  if (c.state === 'dead') return res(id, 'fail', `no update in over 30 cadences (${c.why})`);
  if (c.state === 'unknown') return res(id, 'warn', 'no update time held');
  return res(id, 'warn', `${c.state}: ${c.why}`);
}

/** Not dated in the future (a time-zone or parse fault). slack covers clock skew between machines. */
export function notFuture(id, at, now = Date.now(), slackMs = 10 * 60_000) {
  const t = typeof at === 'number' ? at : Date.parse(String(at ?? ''));
  if (!fin(t)) return null;
  return t > now + slackMs ? res(id, 'fail', `dated ${new Date(t).toISOString()}, after now: a time-zone or parse fault`) : PASS(id);
}

/** Inside the range a value can take. soft [lo, hi] -> warn outside (unusual, check); hard [lo, hi] -> fail outside (impossible: units or parse). */
export function inRange(id, v, { soft = null, hard = null, unit = '' } = {}) {
  if (!fin(v)) return null;
  if (hard && (v < hard[0] || v > hard[1])) return res(id, 'fail', `${r2(v)}${unit} is outside what is possible (${hard[0]} to ${hard[1]}${unit}): a units or parse fault`, { value: r2(v) });
  if (soft && (v < soft[0] || v > soft[1])) return res(id, 'warn', `${r2(v)}${unit} is outside the usual range (${soft[0]} to ${soft[1]}${unit})`, { value: r2(v) });
  return PASS(id);
}

const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

/**
 * A change measured against the same value's own past changes (robust: median and 1.4826 x MAD; the sample SD only when the MAD is 0).
 * Never a fail: a big move can be real. |z| >= warnZ -> warn. Fewer than minObs past changes -> no verdict.
 */
export function jump(id, change, past, { warnZ = 6, minObs = 20, unit = '' } = {}) {
  if (!fin(change)) return null;
  const h = (past ?? []).filter(fin);
  if (h.length < minObs) return null;
  const m = median(h), mad = median(h.map(x => Math.abs(x - m)));
  let scale = 1.4826 * mad;
  if (!(scale > 0)) { const mean = h.reduce((s, x) => s + x, 0) / h.length; scale = Math.sqrt(h.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, h.length - 1)); }
  if (!(scale > 0)) return null;
  const z = (change - m) / scale;
  return Math.abs(z) >= warnZ ? res(id, 'warn', `a move of ${r2(change)}${unit} is ${r2(Math.abs(z))}x its typical move (${h.length} past): check before trusting`, { z: r2(z) }) : PASS(id);
}

/** Two sources for the same number. |a - b| > tol -> warn; > failTol (when given) -> fail. */
export function agree(id, a, b, { tol, failTol = null, unit = '', what = 'the second source' } = {}) {
  if (!fin(a) || !fin(b)) return null;
  const d = Math.abs(a - b);
  if (failTol != null && d > failTol) return res(id, 'fail', `${r2(a)}${unit} vs ${r2(b)}${unit} from ${what}: ${r2(d)}${unit} apart (limit ${failTol}${unit})`, { gap: r2(d) });
  if (d > tol) return res(id, 'warn', `${r2(a)}${unit} vs ${r2(b)}${unit} from ${what}: ${r2(d)}${unit} apart (band ${tol}${unit})`, { gap: r2(d) });
  return PASS(id);
}

/** Internal arithmetic: a number the dataset derives must equal its recomputation. A mismatch is a code or data fault -> fail. */
export function arithmetic(id, got, want, { tol = 1e-6, what = '' } = {}) {
  if (!fin(got) || !fin(want)) return null;
  return Math.abs(got - want) > tol ? res(id, 'fail', `${what || id}: ${r2(got)} held, ${r2(want)} recomputed`) : PASS(id);
}

/** Keys that must be unique. Any repeat -> fail, naming the repeats. */
export function unique(id, keys) {
  const seen = new Set(), rep = new Set();
  for (const k of keys ?? []) { if (k == null) continue; if (seen.has(k)) rep.add(k); seen.add(k); }
  return rep.size ? res(id, 'fail', `repeated: ${[...rep].slice(0, 5).join(', ')}${rep.size > 5 ? ` and ${rep.size - 5} more` : ''}`) : PASS(id);
}

/** Dates that must run strictly forward (a path of meetings, a series). */
export function ascending(id, dates) {
  const d = (dates ?? []).filter(Boolean).map(String);
  for (let i = 1; i < d.length; i++) if (!(d[i] > d[i - 1])) return res(id, 'fail', `out of order or repeated at ${d[i - 1]} -> ${d[i]}`);
  return PASS(id);
}

/** A plain condition: ok -> pass, else the given status and reason. */
export const rule = (id, ok, status, why) => (ok == null ? null : ok ? PASS(id) : res(id, status, why));
