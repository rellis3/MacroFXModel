// js/cbSentimentBackfillRoutes.js: the FOMC statement backfill (stage 2 of the CB sentiment price test), the COT history backfill and the COT positioning confirmatory cell. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountCbSentimentBackfill() where the code stood.
import { LEXICON_VERSION as CB_LEXICON_VERSION, score as cbLexiconScore } from './cbLexicon.js';
import { COT_DATASETS, COT_FACTOR_UNIVERSE, COT_WINDOW_WEEKS, MIN_WEEKS_QUALIFY, cotFactorSeries, qualifies } from './cotFactorCore.js';
import { FETCHERS as FOMC_FETCHERS } from './fomcFetch.js';
import { fetchD1 as _btFetchD1 } from './volBacktestEngine.js';
import { readDoc as _coreCblRead } from './core/cbLanguage.js';
import { usFetch as _usFetch, URLS as _usUrls } from './core/usOfficial.js';
import { blockBootstrapIC, rankIC } from './statsCore.js';
import { allMeetings as fomcAllMeetings } from './fomcHistory.js';
import fs from 'fs';
import * as kv from '../kv.js';

export function mountCbSentimentBackfill(app, { _aiAnyKey, _buildFomcAnalysis, _fomcGetRaw }) {
// ── FOMC Statement Backfill — Stage 2 of MD files/CB_SENTIMENT_PRICE_TEST.md ──
// Backfills every scheduled FOMC statement 2016→today (js/fomcHistory.js —
// dates validated by the Stage-1 vol-spike join proof), then scores each one
// with the frozen cbLexicon (Scorer A, confirmatory, hindsight-free) and —
// only with ?llm=1 and ANT_KEY — runs the standard LLM engine over meetings
// with no analysis yet (Scorer B, exploratory; the pre-registration explains
// why B alone can never pass Stage 3). Raw captures are idempotent: an
// existing fomc_raw_statement_<date> is never refetched or overwritten, so
// live point-in-time captures are untouchable by this job.
//
// Results land in ONE KV key for the Stage-3 join:
//   fomc_lexicon_scores = { generatedAt, lexicon, total, captured, meetings:
//     [{ date, sep, hawk, dove, score, dScore, llmScore, dLlmScore, missing }] }
// Fire-and-forget + poll (same reason as /api/fomc/fetch-now): 80 sequential
// fed.gov fetches outlive any reverse-proxy timeout. ~1.2s politeness delay
// between network fetches; already-captured statements cost no fetch at all.
const _FOMC_BACKFILL_LOG_KV = 'fomc_backfill_log';
let _fomcBackfillRunning = false;

async function _fomcBackfillJob(withLlm) {
  const meetings = fomcAllMeetings().filter(m => Date.parse(m.date) <= Date.now());
  const log = [];
  const heartbeat = async phase => kv.put(_FOMC_BACKFILL_LOG_KV, JSON.stringify({
    at: new Date().toISOString(), phase, total: meetings.length, log: log.slice(-30),
  })).catch(() => {});
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // Phase 1 — ensure raw capture + lexicon score, oldest first.
  const rows = [];
  let fetched = 0, missing = 0;
  for (const m of meetings) {
    let raw = await _fomcGetRaw('statement', m.date);
    if (!raw) {
      try {
        const r = await FOMC_FETCHERS.statement(m.date);
        if (r.ok) {
          raw = { text: r.text, url: r.url, tables: null, fetchedAt: new Date().toISOString() };
          await kv.put(`fomc_raw_statement_${m.date}`, JSON.stringify(raw));
          fetched++;
        } else {
          log.push(`${m.date} ✗ ${r.notYetPublished ? '404 (no statement page)' : r.error || r.status}`);
        }
      } catch (e) { log.push(`${m.date} ✗ ${e.message}`); }
      await sleep(1200); // politeness: only after an actual network fetch
    }
    if (!raw?.text) { missing++; rows.push({ date: m.date, sep: m.sep, missing: true }); continue; }
    const lex = cbLexiconScore(raw.text);
    rows.push({ date: m.date, sep: m.sep, hawk: lex.hawk, dove: lex.dove, score: lex.score, sourceUrl: raw.url });
    if (rows.length % 10 === 0) await heartbeat(`capture+lexicon ${rows.length}/${meetings.length}`);
  }
  log.push(`phase 1 done: ${rows.length - missing}/${meetings.length} scored (${fetched} newly fetched, ${missing} missing)`);
  await heartbeat('phase 1 done');

  // Phase 2 (opt-in) — LLM analysis for meetings that have none. The engine
  // writes fomc_latest as a side effect; snapshot and restore it so a
  // historical backfill can never repoint the dashboard at a 2016 meeting.
  if (withLlm && _aiAnyKey()) {
    const latestSnapshot = await kv.get('fomc_latest').catch(() => null);
    let built = 0, failed = 0;
    for (const row of rows) {
      if (row.missing) continue;
      const existing = await _coreCblRead(kv, `fomc_analysis_statement_${row.date}`).catch(() => null);
      if (existing) continue;
      try { await _buildFomcAnalysis('statement', row.date); built++; }
      catch (e) { failed++; log.push(`${row.date} llm ✗ ${e.message}`); }
      await sleep(500);
      if ((built + failed) % 10 === 0) await heartbeat(`llm ${built + failed} built/failed`);
    }
    if (latestSnapshot) await kv.put('fomc_latest', latestSnapshot).catch(() => {});
    log.push(`phase 2 done: ${built} LLM analyses built, ${failed} failed`);
  } else if (withLlm) {
    log.push('phase 2 skipped: ANT_KEY not configured');
  }

  // Attach LLM scores (from any analysis, pre-existing or just built) and
  // both scorers' meeting-over-meeting deltas vs the previous SCORED meeting.
  for (const row of rows) {
    if (row.missing) continue;
    const rawA = await _coreCblRead(kv, `fomc_analysis_statement_${row.date}`).catch(() => null);
    if (rawA) { try { row.llmScore = JSON.parse(rawA).analysis?.hawkishScore ?? null; } catch { row.llmScore = null; } }
  }
  let prevLex = null, prevLlm = null;
  for (const row of rows) {
    if (row.missing) continue;
    row.dScore = prevLex == null ? null : +(row.score - prevLex).toFixed(4);
    row.dLlmScore = (prevLlm == null || row.llmScore == null) ? null : +(row.llmScore - prevLlm).toFixed(4);
    prevLex = row.score;
    if (row.llmScore != null) prevLlm = row.llmScore;
  }

  await kv.put('fomc_lexicon_scores', JSON.stringify({
    generatedAt: new Date().toISOString(), lexicon: CB_LEXICON_VERSION,
    total: meetings.length, captured: rows.filter(r => !r.missing).length, meetings: rows,
  }));
  await heartbeat('done');
  console.log(`[fomc-backfill] ${log.join(' · ')}`);
}

app.post('/api/fomc-backfill/run', (req, res) => {
  if (_fomcBackfillRunning) return res.json({ ok: true, started: false, alreadyRunning: true });
  _fomcBackfillRunning = true;
  const withLlm = req.query.llm === '1';
  _fomcBackfillJob(withLlm).catch(e => console.error('[fomc-backfill]', e.message))
    .finally(() => { _fomcBackfillRunning = false; });
  res.json({ ok: true, started: true, withLlm });
});
app.get('/api/fomc-backfill/status', async (_req, res) => {
  const raw = await kv.get(_FOMC_BACKFILL_LOG_KV).catch(() => null);
  res.json({ ok: true, running: _fomcBackfillRunning, last: raw ? JSON.parse(raw) : null });
});
app.get('/api/fomc-backfill/scores', async (_req, res) => {
  const raw = await kv.get('fomc_lexicon_scores').catch(() => null);
  if (!raw) return res.json({ ok: false, error: 'no backfill run yet — POST /api/fomc-backfill/run first' });
  res.json({ ok: true, ...JSON.parse(raw) });
});

// ── COT history backfill — MD files/COT_POSITIONING_FACTOR_TEST.md ────────────
// Pulls FULL CFTC Socrata history (2006→) for the 8 factor-test contracts and
// scores it with `cotFactorCore` (OI-normalised, publication-lagged). This is
// deliberately NOT `/api/cot-extremes`: that endpoint is display-grade — 156
// weeks hard-capped, 7-day cache, current-week rank only, no lag shift.
//
// Output KV `cot_factor_history_v1` is the pre-registered test's input; the
// series are small (~1000 weekly rows x 8) so they ship as one JSON. Sandbox
// dev sessions cannot reach CFTC, so this runs on Railway — same build-here /
// run-there split as the FOMC statement backfill above.
const _COT_BACKFILL_LOG_KV = 'cot_backfill_log';
let _cotBackfillRunning = false;

async function _cotBackfillJob() {
  const log = [];
  const out = {};
  const heartbeat = async phase => kv.put(_COT_BACKFILL_LOG_KV, JSON.stringify({
    at: new Date().toISOString(), phase, log: log.slice(-20),
  })).catch(() => {});

  for (const inst of COT_FACTOR_UNIVERSE) {
    const ds = COT_DATASETS[inst.dataset];
    const names = [inst.name, ...(inst.alt ?? [])];
    let rows = null, usedName = null;
    // NO $select — the first run requested `open_interest_all` explicitly and every
    // TFF (FX) contract came back HTTP 400 while disaggregated (gold) succeeded,
    // because the two datasets don't share that column name. `_worker.js` never
    // uses $select and reads `open_interest_all ?? open_interest` for exactly this
    // reason; mirror it rather than re-guessing a schema we cannot probe from here.
    // `attempts` records what each contract name actually returned so a failure is
    // self-diagnosing instead of a bare "no rows".
    const attempts = [];
    // MERGE across every known contract name rather than stopping at the first
    // that returns rows. The probe found renames are real here (both "BRITISH
    // POUND" and "BRITISH POUND STERLING" exist), and first-name-wins would
    // silently truncate history at the rename boundary — precisely what the
    // pre-registration's >=260-week guard is meant to catch, better avoided than
    // detected. cotFactorSeries de-duplicates by report date.
    let merged = [];
    for (const name of names) {
      const params = new URLSearchParams({
        market_and_exchange_names: name,
        '$limit': '3000',
        '$order': 'report_date_as_yyyy_mm_dd ASC',
      });
      try {
        let j;
        try { j = await _usFetch(_usUrls.cftc(ds.id, `${params}`), { as: 'json', timeoutMs: 30000, label: (_s, _u, body) => body.slice(0, 200) }); }
        catch (e) {
          if (!e.status) throw e;
          attempts.push(`${name}: HTTP ${e.status} ${e.message}`);
          log.push(`${inst.sym} ✗ HTTP ${e.status} (${name})`); continue;
        }
        if (Array.isArray(j) && j.length) {
          const ds_ = j.map(x => String(x.report_date_as_yyyy_mm_dd ?? '').slice(0, 10)).filter(Boolean).sort();
          merged = merged.concat(j);
          usedName = usedName ? `${usedName}+${name}` : name;
          attempts.push(`${name}: ${j.length} rows ${ds_[0]}→${ds_[ds_.length - 1]}`);
          continue;   // keep going — a rename means the rest of the history is under another name
        }
        attempts.push(`${name}: 0 rows`);
        log.push(`${inst.sym} — 0 rows for "${name}"`);
      } catch (e) { attempts.push(`${name}: ${e.message}`); log.push(`${inst.sym} ✗ ${e.message} (${name})`); }
    }
    rows = merged.length ? merged : null;
    if (!rows) {
      log.push(`${inst.sym} ✗ no rows under any known contract name`);
      out[inst.sym] = { sym: inst.sym, error: 'no rows', attempts };
      continue;
    }

    // Field-name fallbacks, same defensive shape as the worker's readers.
    const pick = (r, ...keys) => { for (const k of keys) if (r[k] != null) return Number(r[k]); return NaN; };
    const mapped = rows.map(r => ({
      date: String(r.report_date_as_yyyy_mm_dd ?? '').slice(0, 10),
      specLong: pick(r, ds.long, ...(ds.longAlt ?? [])),
      specShort: pick(r, ds.short, ...(ds.shortAlt ?? [])),
      openInterest: pick(r, 'open_interest_all', 'open_interest'),
    })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date));
    // Surface which columns actually resolved — a silent all-NaN map would
    // otherwise look identical to "no history".
    const sample = rows[0] ?? {};
    attempts.push(`columns: long=${ds.long in sample} short=${ds.short in sample} `
      + `oi_all=${'open_interest_all' in sample} oi=${'open_interest' in sample}`);

    const series = cotFactorSeries(mapped, { flip: inst.flip });
    const scored = series.filter(s => s.z != null).length;
    out[inst.sym] = {
      sym: inst.sym, pair: inst.pair, dataset: inst.dataset, flip: inst.flip,
      contractName: usedName, rows: mapped.length, scoredWeeks: scored, attempts,
      qualifies: qualifies(series),
      first: series[0]?.date ?? null, last: series.at(-1)?.date ?? null,
      // Only the fields the test consumes — keeps the payload small enough to
      // hand to a session that will run the join.
      series: series.map(s => ({ d: s.date, t: s.tradableFrom, sh: s.share, z: s.z, p: s.pct })),
    };
    log.push(`${inst.sym} ✓ ${mapped.length} rows, ${scored} scored, ${series[0]?.date}→${series.at(-1)?.date}${qualifies(series) ? '' : ' [BELOW 260wk GUARD]'}`);
    await heartbeat(`${Object.keys(out).length}/${COT_FACTOR_UNIVERSE.length}`);
    await new Promise(r => setTimeout(r, 800)); // politeness between Socrata calls
  }

  await kv.put('cot_factor_history_v1', JSON.stringify({
    generatedAt: new Date().toISOString(),
    window: COT_WINDOW_WEEKS, minWeeksQualify: MIN_WEEKS_QUALIFY,
    lagRule: 'report Tue → tradable following Mon open (release Fri 15:30 ET)',
    instruments: out,
  }));
  await heartbeat('done');
  console.log(`[cot-backfill] ${log.join(' · ')}`);
}

app.post('/api/cot-backfill/run', (_req, res) => {
  if (_cotBackfillRunning) return res.json({ ok: true, started: false, alreadyRunning: true });
  _cotBackfillRunning = true;
  _cotBackfillJob().catch(e => console.error('[cot-backfill]', e.message))
    .finally(() => { _cotBackfillRunning = false; });
  res.json({ ok: true, started: true });
});
app.get('/api/cot-backfill/status', async (_req, res) => {
  const raw = await kv.get(_COT_BACKFILL_LOG_KV).catch(() => null);
  res.json({ ok: true, running: _cotBackfillRunning, last: raw ? JSON.parse(raw) : null });
});
// Diagnostic probe — answers "why did those contracts return nothing?" against
// CFTC directly, because the sandbox cannot reach Socrata and each blind fix
// costs a deploy + a manual click. For each dataset it reports: whether the id
// resolves at all, the column names actually present on a row, and the distinct
// `market_and_exchange_names` values matching a filter (default: the currencies
// and gold). A name mismatch, a dead dataset id and a bad column list all look
// different here, which a bare "no rows" cannot distinguish.
// ── The registered confirmatory cell — MD files/COT_POSITIONING_FACTOR_TEST.md ─
// Runs SERVER-SIDE because that is the only place both halves of the join live:
// the COT history in KV and OANDA prices via fetchD1. (The Python harness in
// analysis/cot_factor/ was scaffolded for a JSON hand-off that proved
// impractical at ~7,200 rows; its synthetic self-test — detects a planted
// effect, returns null on noise — remains the validation of the METHOD. This
// route re-uses `statsCore`'s rankIC + blockBootstrapIC, so no statistic is
// re-implemented here.)
//
// Spec, frozen before any data existed: signal = OI-normalised spec net, rolling
// 156w z; target = forward 4-week log return open-to-open from the tradable
// Monday; pooled Spearman rank-IC, OOS only, TWO-SIDED (book 9.2 predicts one
// sign, DF-01 the other); 95% block-bootstrap CI (meanBlock=4 — overlapping
// weekly windows make a plain t-test invalid); PASS iff CI excludes zero AND
// both OOS halves share the IC's sign AND >=6 of 8 instruments qualify.
const COT_FWD_WEEKS = 4;
const COT_OOS_START = '2018-01-01';
const COT_OOS_MID   = '2022-01-01';

// First bar on/after a target date — holidays resolve forward, never backward
// (a backward resolve would trade on a price that predates the signal).
function _barAtOrAfter(bars, isoDate) {
  let lo = 0, hi = bars.length - 1, hit = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid].date >= isoDate) { hit = mid; hi = mid - 1; } else lo = mid + 1;
  }
  return hit === -1 ? null : bars[hit];
}
const _addDaysISO = (iso, n) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

app.get('/api/cot-factor-test/run', async (_req, res) => {
  try {
    const raw = await kv.get('cot_factor_history_v1');
    if (!raw) return res.json({ ok: false, error: 'no backfill yet — run /api/cot-backfill/run first' });
    const hist = JSON.parse(raw);

    const panel = [];      // { sym, date, z, fwd }
    const perInst = [];
    for (const inst of COT_FACTOR_UNIVERSE) {
      const rec = hist.instruments?.[inst.sym];
      if (!rec || rec.error || !Array.isArray(rec.series)) {
        perInst.push({ sym: inst.sym, error: rec?.error ?? 'missing', n: 0 }); continue;
      }
      let bars;
      try { bars = await _btFetchD1(inst.oanda, 5000); }
      catch (e) { perInst.push({ sym: inst.sym, error: `price fetch: ${e.message}`, n: 0 }); continue; }
      bars.sort((a, b) => a.date.localeCompare(b.date));

      const rowsJoined = [];
      for (const p of rec.series) {
        if (p.z == null || !p.t) continue;
        const entry = _barAtOrAfter(bars, p.t);
        const exit  = _barAtOrAfter(bars, _addDaysISO(p.t, COT_FWD_WEEKS * 7));
        if (!entry || !exit || !(entry.open > 0) || !(exit.open > 0)) continue;
        rowsJoined.push({ sym: inst.sym, date: p.t, z: p.z, fwd: Math.log(exit.open / entry.open) });
      }
      panel.push(...rowsJoined);
      const oosRows = rowsJoined.filter(r => r.date >= COT_OOS_START);
      perInst.push({
        sym: inst.sym, qualifies: !!rec.qualifies, scoredWeeks: rec.scoredWeeks ?? null,
        joined: rowsJoined.length, oos: oosRows.length,
        first: rowsJoined[0]?.date ?? null, last: rowsJoined.at(-1)?.date ?? null,
        priceBars: bars.length, priceFrom: bars[0]?.date ?? null,
        oosIC: oosRows.length >= 30
          ? +rankIC(oosRows.map(r => r.z), oosRows.map(r => r.fwd)).ic.toFixed(4) : null,
      });
    }

    const nQual = perInst.filter(p => p.qualifies).length;
    const oos = panel.filter(r => r.date >= COT_OOS_START).sort((a, b) => a.date.localeCompare(b.date));
    if (oos.length < 50) {
      return res.json({ ok: true, verdict: 'INSUFFICIENT', oosRows: oos.length, perInstrument: perInst });
    }
    const zs = oos.map(r => r.z), fs = oos.map(r => r.fwd);
    const pooled = rankIC(zs, fs);
    const boot = blockBootstrapIC(zs, fs, { meanBlock: COT_FWD_WEEKS, nBoot: 10000, seed: 20260822 });
    const h1 = oos.filter(r => r.date < COT_OOS_MID), h2 = oos.filter(r => r.date >= COT_OOS_MID);
    const ic1 = h1.length >= 30 ? rankIC(h1.map(r => r.z), h1.map(r => r.fwd)).ic : null;
    const ic2 = h2.length >= 30 ? rankIC(h2.map(r => r.z), h2.map(r => r.fwd)).ic : null;
    // The registered wording was "95% block-bootstrap CI excludes zero".
    // `statsCore.blockBootstrapIC` implements the equivalent two-sided form: it
    // block-resamples to build the NULL distribution and returns a p-value, so
    // "95% CI excludes 0" <=> "p < 0.05". Same decision rule, same 95% level —
    // recorded as an amendment in the pre-registration, no bar moved. Note the
    // brick floors meanBlock at 5, above our requested 4; a LARGER block keeps
    // more autocorrelation in the null, which makes passing harder, not easier.
    const excludesZero = boot.ok === true && boot.pValue < 0.05;
    const halvesAgree = ic1 != null && ic2 != null && ((ic1 > 0) === (ic2 > 0)) && ((ic1 > 0) === (pooled.ic > 0));
    const pass = !!(excludesZero && halvesAgree && nQual >= 6);

    res.json({
      ok: true,
      spec: { fwdWeeks: COT_FWD_WEEKS, oosStart: COT_OOS_START, oosMid: COT_OOS_MID,
              twoSided: true,
              bar: 'block-bootstrap p<0.05 (== 95% CI excluding 0) AND both OOS halves share the sign AND >=6/8 qualify' },
      cotGeneratedAt: hist.generatedAt,
      qualifying: nQual,
      oosRows: oos.length,
      rankIC: pooled.ic,
      rankICn: pooled.n,
      bootstrap: boot,   // { ok, ic, pValue, nullMean, nullSd, meanBlock, nBoot }
      halves: { '2018-2021': ic1 != null ? +ic1.toFixed(4) : null, '2022-': ic2 != null ? +ic2.toFixed(4) : null },
      checks: { significant: excludesZero, halvesAgree, enoughInstruments: nQual >= 6 },
      verdict: pass ? 'PASS' : 'FAIL',
      readsAs: pass ? (pooled.ic > 0 ? 'hedging-pressure premium (FOLLOW specs)' : 'crowding (FADE extremes)')
                    : 'no supported direction',
      perInstrument: perInst,
    });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.get('/api/cot-backfill/probe', async (req, res) => {
  const needle = (req.query.q ?? 'EURO,POUND,YEN,AUSTRALIAN,CANADIAN,SWISS,ZEALAND,NZ ,GOLD')
    .split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
  const out = {};
  for (const [key, ds] of Object.entries(COT_DATASETS)) {
    const rec = { datasetId: ds.id, expectedLong: ds.long, expectedShort: ds.short };
    // 1) does the dataset resolve, and what columns does a row actually have?
    try {
      const t = await _usFetch(_usUrls.cftc(ds.id, '$limit=1'), { timeoutMs: 20000, label: (_s, _u, body) => body.slice(0, 300) })
        .catch(e => { if (!e.status) throw e; rec.sampleStatus = e.status; rec.sampleBody = e.message; return undefined; });
      if (t !== undefined) {
        rec.sampleStatus = 200;
        const j = JSON.parse(t);
        const row = Array.isArray(j) && j[0] ? j[0] : null;
        rec.columns = row ? Object.keys(row).sort() : [];
        rec.hasExpectedLong = row ? (ds.long in row) : null;
        rec.hasExpectedShort = row ? (ds.short in row) : null;
        rec.oiColumn = row ? (('open_interest_all' in row) ? 'open_interest_all'
          : ('open_interest' in row) ? 'open_interest' : 'NEITHER') : null;
      }
    } catch (e) { rec.sampleError = e.message; }
    // 2) which contract names does this dataset actually carry?
    try {
      const params = new URLSearchParams({
        '$select': 'market_and_exchange_names',
        '$group': 'market_and_exchange_names',
        '$limit': '800',
      });
      const t = await _usFetch(_usUrls.cftc(ds.id, `${params}`), { timeoutMs: 25000, label: (_s, _u, body) => body.slice(0, 300) })
        .catch(e => { if (!e.status) throw e; rec.namesStatus = e.status; rec.namesBody = e.message; return undefined; });
      if (t !== undefined) {
        rec.namesStatus = 200;
        const j = JSON.parse(t);
        const all = (Array.isArray(j) ? j : []).map(x => x.market_and_exchange_names).filter(Boolean);
        rec.totalNames = all.length;
        rec.matchingNames = all.filter(n => needle.some(w => n.toUpperCase().includes(w))).sort();
      }
    } catch (e) { rec.namesError = e.message; }
    out[key] = rec;
  }
  // 3) what the universe currently ASKS for, so mismatches are visible side by side
  res.json({ ok: true, probedAt: new Date().toISOString(),
    configured: COT_FACTOR_UNIVERSE.map(i => ({ sym: i.sym, dataset: i.dataset, name: i.name, alt: i.alt ?? [] })),
    datasets: out });
});

app.get('/api/cot-backfill/series', async (_req, res) => {
  const raw = await kv.get('cot_factor_history_v1').catch(() => null);
  if (!raw) return res.json({ ok: false, error: 'no backfill run yet — POST /api/cot-backfill/run first' });
  res.json({ ok: true, ...JSON.parse(raw) });
});
}
