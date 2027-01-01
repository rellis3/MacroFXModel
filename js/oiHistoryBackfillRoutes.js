// js/oiHistoryBackfillRoutes.js: the backfill of oi_history from the per-day raw OI archives. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountOiHistoryBackfill() where the code stood.
import { buildOIEntry as _oiBuildEntry } from './oi.js';
import * as kv from '../kv.js';

export function mountOiHistoryBackfill(app, { _OI_RAW_KEEP_DAYS, _oiHistorySummary, _rlSessionDate, _snapshotOIHistory }) {
// ── BACKFILL `oi_history` FROM THE PER-DAY RAW ARCHIVES ──────────────────────
// `oi_history` is a single accumulating key, so one bad read-modify-write replaces the
// whole archive with today (measured 2026-08-26: ~25 days -> 1, taking gexMedianAbs and
// the hold-score flow component down with it). The per-day `oi_raw_YYYY-MM-DD` keys never
// read-modify-write, so they survived — and they hold the COMPLETE capture (rawOI/rawChg/
// rawVol/rawIV/rawIVTerm + the spot/futures/basis/dte it was read against).
//
// So the summary is reconstructible: push each archived day back through `buildOIEntry` —
// the same headless analyse `/api/oi/reanalyse` uses, so a restored day is derived by the
// identical code path as a live one — then summarise it exactly as the nightly snapshot
// would. `skipLiveQuote` is essential: a 2026-08-20 day must not be re-based onto today's
// price.
//
// GAP-FILL ONLY. A date already present in `oi_history` is never touched, so this can be
// re-run safely and can never itself become the thing that loses a day.
//
//   POST /api/oi-history/backfill            dry run — reports what it WOULD restore
//   POST /api/oi-history/backfill?commit=1   writes
app.post('/api/oi-history/backfill', async (req, res) => {
  const commit = String(req.query.commit || '') === '1';
  try {
    // Strict: if we cannot read the archive we must not write one. Rebuilding onto {}
    // would be the very failure this endpoint exists to repair.
    let histRaw;
    try { histRaw = await kv.getStrict('oi_history'); }
    catch (e) {
      return res.status(503).json({ ok: false, error: `could not read oi_history (${e.message}) — refusing to rebuild onto an empty archive` });
    }
    const hist = histRaw ? (JSON.parse(histRaw).data ?? JSON.parse(histRaw)) : {};
    const countDays = h => Object.values(h || {}).reduce((a, p) => a + Object.keys(p || {}).length, 0);
    const before = countDays(hist);

    const rawKeys = (await kv.keys('oi_raw_')).filter(k => /^oi_raw_\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    if (!rawKeys.length) return res.json({ ok: false, error: 'no oi_raw_* archives found — nothing to rebuild from' });

    const added = [], skipped = [], errors = [];
    for (const key of rawKeys) {
      const date = key.slice('oi_raw_'.length);
      let day;
      try {
        const dRaw = await kv.getStrict(key);
        day = dRaw ? (JSON.parse(dRaw).data ?? JSON.parse(dRaw)) : null;
      } catch (e) { errors.push({ date, error: `read failed: ${e.message}` }); continue; }
      if (!day || typeof day !== 'object') { errors.push({ date, error: 'unreadable archive' }); continue; }

      for (const [pair, cap] of Object.entries(day)) {
        if (!cap || !cap.rawOI) { skipped.push({ date, pair, reason: 'no raw ladder' }); continue; }
        if (hist[pair] && hist[pair][date]) { skipped.push({ date, pair, reason: 'already present' }); continue; }
        try {
          const entry = await _oiBuildEntry({
            pair, rawOI: cap.rawOI,
            rawChg: cap.rawChg || '', rawVol: cap.rawVol || '',
            rawIV: cap.rawIV || '', rawIVTerm: cap.rawIVTerm || '',
            dteRaw:     Number.isFinite(cap.dte)     ? cap.dte     : NaN,
            spotRaw:    Number.isFinite(cap.spot)    ? cap.spot    : NaN,
            futuresRaw: Number.isFinite(cap.futures) ? cap.futures : NaN,
            manualFutures: Number.isFinite(cap.futures),   // pin to the archived futures — do NOT re-base onto today
            skipLiveQuote: true,
          });
          // buildOIEntry returns a WRAPPER — { inst, parsed, maxPain, basis, ... }. The
          // analysed record is on `.inst`; summarising the wrapper silently yields a row
          // of nulls (caught on the first dry run: 77 rows, every gex and spot null).
          if (!entry || entry.error) { errors.push({ date, pair, error: entry?.error || 'build returned nothing' }); continue; }
          if (!entry.inst || !Number.isFinite(entry.inst.spot)) {
            errors.push({ date, pair, error: 'rebuilt entry has no spot — refusing to archive a null row' }); continue;
          }
          const summary = _oiHistorySummary(entry.inst);
          if (!summary) { errors.push({ date, pair, error: 'summary returned nothing' }); continue; }
          // Keep the ORIGINAL capture time, not the rebuild time — this row describes
          // that morning's book, and a reader ageing it off savedAtMs must not be told
          // a 2026-08-20 paste happened today.
          summary.savedAtMs = Number.isFinite(cap.savedAtMs) ? cap.savedAtMs : summary.savedAtMs;
          summary.restoredFromRaw = true;                 // provenance: derived, not captured live
          hist[pair] = hist[pair] || {};
          hist[pair][date] = summary;
          added.push({ date, pair, gex: summary.gex, spot: summary.spot });
        } catch (e) { errors.push({ date, pair, error: e.message }); }
      }
    }

    const after = countDays(hist);
    const result = {
      ok: true, commit,
      dayEntries: { before, after, restored: after - before },
      datesAvailable: rawKeys.map(k => k.slice('oi_raw_'.length)),
      added: added.length, skipped: skipped.length, errors: errors.length,
      addedDetail: added, errorDetail: errors.slice(0, 40),
    };
    if (!commit) { result.note = 'DRY RUN — nothing written. Re-POST with ?commit=1 to apply.'; return res.json(result); }
    // Gap-fill can only grow the archive. If it somehow did not, something is wrong and
    // we do not write — same reasoning as the snapshot's shrink guard.
    if (after < before) return res.status(500).json({ ok: false, error: `refusing to write: ${before} -> ${after} day-entries` });
    if (after === before) { result.note = 'nothing to restore — every archived day was already present'; return res.json(result); }
    await kv.put('oi_history', JSON.stringify({ data: hist, timestamp: Date.now() }));
    // Raise the high-water mark with it, or the snapshot job would keep protecting the
    // OLD, smaller floor and the restored days would look like an anomaly next run.
    try {
      await kv.put('oi_history_meta', JSON.stringify({ data: {
        dayEntries: after, pairs: Object.keys(hist).length, at: new Date().toISOString() } }));
    } catch (e) { console.warn('[oi-history] marker write failed after backfill:', e.message); }
    console.log(`[oi-history] BACKFILL wrote ${after - before} day-entries from ${rawKeys.length} raw archive(s) (${before} -> ${after})`);
    result.note = `written — oi_history now holds ${after} day-entries`;
    res.json(result);
  } catch (e) {
    console.error('[oi-history] backfill failed:', e.message);
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/oi-history/snapshot', async (_req, res) => {
  // force:true — a manual archive must actually write, so it can never look like a no-op.
  try { const r = await _snapshotOIHistory(true); res.json({ ok: !r.error, pairsArchived: r.n, wrote: r.wrote, date: r.day ?? _rlSessionDate(null), summaryChanged: r.changed, rawChanged: r.rawChanged, ...(r.error ? { error: r.error } : {}) }); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
// The raw per-strike ladder archive (strike-over-time). Without ?pair= → a lightweight index
// (per pair: how many days captured + the date range), so you can verify it's accumulating.
// With ?pair= → that pair's day-keyed raw ladders (?date= for one day; default the latest,
// ?limit= to cap). The strike-over-time viz will consume this later; for now it's verification
// + the future consumer's data source.
app.get('/api/oi-history-raw', async (req, res) => {
  try {
    const raw = await kv.get('oi_history_raw').catch(() => null);
    const hist = raw ? (JSON.parse(raw).data ?? JSON.parse(raw)) : {};
    const norm = s => String(s).toLowerCase().replace(/[/_]/g, '');
    const key = String(req.query.pair || '').trim();
    if (!key) {
      const index = {};
      for (const [k, perPair] of Object.entries(hist)) {
        const dates = Object.keys(perPair).sort();
        index[k] = { days: dates.length, first: dates[0] ?? null, last: dates[dates.length - 1] ?? null };
      }
      return res.json({ ok: true, keepDays: _OI_RAW_KEEP_DAYS, pairs: index });
    }
    const pk = Object.keys(hist).find(k => k === key || norm(k) === norm(key));
    const perPair = pk ? hist[pk] : {};
    const dates = Object.keys(perPair).sort();
    const date = String(req.query.date || '').trim();
    if (date) return res.json({ ok: true, pair: pk || key, date, entry: perPair[date] ?? null });
    const limit = Math.min(_OI_RAW_KEEP_DAYS, parseInt(req.query.limit) || 5);
    const recent = dates.slice(-limit).map(d => ({ date: d, ...perPair[d] }));
    res.json({ ok: true, pair: pk || key, dates, history: recent });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
}
