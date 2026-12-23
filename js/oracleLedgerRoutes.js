/**
 * The Oracle Ledger's route. Read-only: it reads the hand-kept markdown the learn-intake process writes and Helix's own scorecard, and writes nowhere.
 *
 *   GET /api/core/oracle-ledger     { ok, asOf, sources: [{ file, parsed, error }], calls, tallies, overdue, helix, note }
 *
 * Every dated market call on file, by source, with the outcome that was WRITTEN DOWN for it. A call's status comes only from the hand-written
 * outcome's leading bold label (js/core/oracleLedger.js); nothing is scored from prices. Helix's description scorecard rides along in its own
 * `helix` field and never enters `calls` or `tallies`. Cached in memory for 10 minutes. A file that is missing or fails to parse is reported in
 * `sources` and never throws. No model call, no paid feed.
 *
 *   mountOracleLedger(app, deps)   deps = { readText(relPath) -> Promise<string|null>, listFiles(relDir) -> Promise<string[]> (recursive, repo-relative .md paths),
 *                                           helixSummary() -> Promise<object|null>, today() -> 'YYYY-MM-DD', now?() -> ms }
 */
import { applyMarks, ownCalls, cogFromLog, records } from './core/oracleRecords.js';
import { SOURCES, HONESTY_NOTE, parsePodcastInsights, parseCrownWatch, parseIntakeNote, hasCallsSection, buildLedger, helixPanel } from './core/oracleLedger.js';

export const ORACLE_LEDGER_PATH = '/api/core/oracle-ledger';
const TTL_MS = 10 * 60e3;

/** Build the whole response from the injected readers. Never throws for a bad or missing file: the fault is written into `sources`. */
export async function buildOracleLedger(d) {
  const today = String(d.today?.() ?? ''), sources = [], calls = [];
  const one = async (file, parse) => {
    try {
      const text = await d.readText(file);
      if (text == null) { sources.push({ file, parsed: 0, error: 'missing' }); return; }
      const got = parse(text, file); calls.push(...got); sources.push({ file, parsed: got.length, error: null });
    } catch (e) { sources.push({ file, parsed: 0, error: String(e?.message ?? e) }); }
  };
  await one(SOURCES.podcast.file, parsePodcastInsights);
  await one(SOURCES.crown.file, parseCrownWatch);
  let files = [], scanned = 0;
  try { files = ((await d.listFiles(SOURCES.intake.file)) ?? []).filter(f => /\.md$/i.test(f)).sort(); }
  catch (e) { sources.push({ file: SOURCES.intake.file, parsed: 0, error: String(e?.message ?? e) }); }
  for (const file of files) {
    try {
      const text = await d.readText(file); scanned++;
      if (text == null || !hasCallsSection(text)) continue;        // most notes carry no calls: only those with the section are listed
      const got = parseIntakeNote(text, file); calls.push(...got); sources.push({ file, parsed: got.length, error: null });
    } catch (e) { sources.push({ file, parsed: 0, error: String(e?.message ?? e) }); }
  }
  let helix = null, helixError = null;
  try { helix = helixPanel(await d.helixSummary?.()); } catch (e) { helixError = String(e?.message ?? e); }
  // the records the desk already scores by rule (C.OG's trades, the owner's release calls and guesses, the forecaster) and what the owner wrote on the page
  let x = {}, storeError = null; try { x = (await d.extras?.()) ?? {}; } catch (e) { storeError = String(e?.message ?? e); }
  const fwd = await Promise.resolve(d.readText('cog-replication/FORWARD_LOG.md')).catch(() => null);
  const rec = records({ ...x, cog: Array.isArray(x.cogLog) ? cogFromLog(x.cogLog, fwd ?? '') : null });
  if (!x.store) storeError = storeError ?? (d.extras ? 'the calls logged on this page could not be read' : null);
  const L = buildLedger([...applyMarks(calls, x.store?.marks), ...applyMarks(ownCalls(x.store?.calls), x.store?.marks)], { today });
  return { ok: true, asOf: today || null, sources, intakeScanned: scanned, calls: L.calls, tallies: L.tallies, overdue: L.overdue, undatedOpen: L.undatedOpen, records: rec.rows, recordsMissing: rec.missing, storeError, helix, helixError, note: HONESTY_NOTE };
}

export function mountOracleLedger(app, d) {
  const now = () => (d.now ? d.now() : Date.now());
  let hit = null, inflight = null;
  const get = () => {
    const key = String(d.today?.() ?? '');
    if (hit && hit.key === key && now() - hit.at < TTL_MS) return Promise.resolve(hit.v);
    if (inflight) return inflight;
    inflight = buildOracleLedger(d).then(v => { hit = { key, at: now(), v }; return v; }).finally(() => { inflight = null; });
    return inflight;
  };
  app.get(ORACLE_LEDGER_PATH, async (_req, res) => {
    try { res.set('Cache-Control', 'no-store'); res.json(await get()); }
    catch (e) { if (!res.headersSent) res.status(500).json({ ok: false, error: String(e?.message ?? e) }); }
  });
}
