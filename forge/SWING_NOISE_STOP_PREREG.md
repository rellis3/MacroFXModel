# swing-noise-stop — does a C.OG noise-threshold stop beat the swing book's 2.5σ stop on its own validated trades?

**Pre-registered 2026-12-11, before any outcome was computed for this question.** Nothing in this file has been run on
real data. Owner's swing-engine brief of 2026-12-11 (item 2, "noise-threshold stop construction, C.OG style"), applied
to the live engine `js/core/swingBook.js` (`core-swingbook-3`). Method source: `education/cog-snippets.md` #1 ("model
and test in the data what changes actually yield any predictive power; that's your noise threshold … for each
horizon") and #5 ("engineer the stop to your system's distribution").

| | |
|---|---|
| ID / ledger id | `swing-noise-stop` (cells `swing-noise-stop-<FX\|METAL\|ENERGY>`) |
| Branch | `claude/friendly-cerf-eyei7a` |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-noise-stop` |
| Entries | The engine's own validated calls, replayed night by night by `scripts/swing-book-replay/load.mjs` (as `swing-book-replay`): HIGH and MEDIUM calls only, i.e. FX 2y-gap shock (hold 3), metals dollar 20d (hold 20), energy 3-month US 2y (hold 20). No stop (`RULES.stopK` off) and the thesis exit as a shadow, so every trade runs its tested hold. LOW calls and indices are out (no validated input). |
| Data | The replay data dir (`scripts/swing-monitor-test3/fetch.sh` + `build_y2.py` + `fx_USDSEK/USDCHF.json`). Futures: Yahoo daily, bar dated D = the D session, close = the next 23:00 London open. **FX highs/lows: OANDA daily mid candles aligned at London midnight** (`scripts/swing-noise-stop/fetch_fx_hl.mjs` → `fxhl/`), because the replay's FX bars carry opens only. For FX the whole excursion (entry, path, σ) comes from the OANDA bars; the entry dates and sides come from the replay. |
| Periods | **Fit: entries 2010-01-01 → 2019-12-31. Confirm: 2005-01-01 → 2009-12-31 and 2020-01-01 → 2026-08-21** (lockbox; no bar after it is read). A trade belongs to the period of its entry date. |
| Seed / bootstrap | `20261211`; block bootstrap over entry dates (20-session calendar blocks), B = 2000; paired (candidate and benchmark read the same resample) |
| Scripts / outputs | `scripts/swing-noise-stop/` (`noise.mjs` pure method + `noise.test.mjs`, `run.mjs`, `fetch_fx_hl.mjs`) → `analysis/output/swing-noise-stop/results.json` |
| Run | Laptop, below-normal priority: `OANDA_TOKEN=… node scripts/swing-noise-stop/fetch_fx_hl.mjs <dataDir>` then `node scripts/swing-noise-stop/run.mjs <dataDir>` |

## 1. The claim

The live stop is 2.5 × the 20-day daily σ. It was chosen on priors, not measured. C.OG's method sets the stop just
beyond the **noise threshold**: the adverse excursion past which the trade's outcome gets reliably worse, measured
per look-back. Does that stop, measured on the fit years, earn more per trade than the 2.5σ stop on the confirm years?

## 2. Why this isn't already settled

- `swing-monitor-test3` scored exits decided at midnight (bias bands, Clock B shocks) with **no price stop at all**.
  It said nothing about where a stop should sit.
- `swing-book-replay` (exploratory): 2.5σ stops closed about 10% of trades. That figure was under-counted, because
  stops ignored the first session until 2026-12-11 (fixed in `core-swingbook-3`). No alternative stop was tried.
- `residual-pca-stops` (exploratory, another system): no noise threshold inside 4 residual σ there. That's a
  different entry and horizon, so it doesn't transfer.
- The rules' own confirm samples (2005-15, 2005-19) overlap these years. The question here is different: where to
  stop, not which side. The entries are frozen, and nothing about them is re-fitted.

## 3. Definitions, fixed in advance

- **Look-backs L ∈ {10, 21, 42, 63} sessions** (2 weeks, 1, 2, 3 months). σ_L = sd of the L daily log close-to-close
  moves ending at the entry. Everything below is in σ_L units unless stated.
- **Path:** the `hold` bars from the entry session on (as `updateBook`). Entry = the close before the entry session.
- **Stop fill** at level k: the first bar that opens beyond the stop fills at its open (gap). Otherwise a high/low touch
  fills at the stop. Otherwise the trade exits at its hold. `stopped()` in `noise.mjs`.
- **Continuation** c(k) = mean(final − stopped result at k) over the trades whose path touched k. That is what
  holding on, from the fill, went on to add. Grid k = 0.5, 0.75, …, 4.0 (15 levels). By optional stopping, c(k) ≈ 0
  under no information, or > 0 while the entry's edge is still to come. Measured from the fill, not from the level
  −k: measuring from the level reads overshoot and gaps as information. The placebo in `noise.test.mjs` showed that.
- **Noise threshold** k*_L = the smallest k with ≥ 30 touched trades and the 95% CI of c(k) entirely below 0.
  **Stop** = k*_L + 0.25 (one grid step beyond the noise), capped at 2.5 × σ_20 (the live stop is the hard ceiling).
  No k* inside the grid means no measurable threshold.
- **Outcome per trade** in entry σ_20 (the book's unit), minus 0.03 per round trip (every swing study's cost):
  stopped result ÷ σ_20. **Benchmark** = the same trade with the live 2.5 × σ_20 stop, filled the same way.
- **Pick (fit only), per class:** the L with a threshold whose stop gives the highest mean outcome on fit. Ties go to
  the longer L. No L with a threshold → the class is NULL here.
- **Bad prints:** a trade whose path has a non-positive price, or whose final move exceeds 8 σ_20 × √hold, is dropped
  from both arms.

## 4. Hypotheses and gates (per class: FX, METAL, ENERGY)

Δ = mean over confirm trades of (candidate − benchmark), σ_20 per trade, paired block bootstrap.

- **VALIDATED** when all of these hold: Δ ≥ +0.02 σ per trade; CI low > 0; Δ > 0 in both confirm segments (2005-09
  and 2020-26); Δ > 0 on fit; Holm over the classes with a pick (α 0.05, one-sided p = share of resamples ≤ 0).
- **CONTEXT:** CI low > 0 and both segments > 0, but it fails the bar or Holm.
  **Mirror CONTEXT ("2.5σ better"):** CI high < 0 and both segments < 0.
- **UNDERPOWERED:** the MDE (1.43 × CI half-width) exceeds 0.02 and the cell is none of the above. **NULL** otherwise.
- **Placebo (control):** the same entries with a random side (seeded). A threshold found there at any look-back marks
  that class's result as suspect and it is reported as such, whatever its verdict.

## 5. Power (stated before the run)

From the replay counts, expect about 2,000–2,500 FX trades, 100–200 metals and 200–300 energy trades in the confirm
years. Δ moves only on trades that touch one stop and not the other, so it is much less noisy than either arm. FX
should be powered at 0.02. Metals and energy will most likely be UNDERPOWERED.

## 6. Multiplicity

4 look-backs × 15 levels are searched on fit only. One (L, k) per class goes to confirm. Holm over at most 3 confirm
tests. The per-level tables are descriptive.

## 7. Not tested

- Intraday stop fills (needs M1 for every asset back to 2005). Stops are checked on daily highs/lows, as the live book does.
- Stops wider than 2.5σ: the brief keeps 2.5σ as the hard ceiling.
- Sizing: the brief says not to change it until a stop is accepted. A tighter stop raises notional at the same risk %.
  That is the existing formula, but it is reported here and not switched on silently.
- The thesis exit: already scored on these entries by `swing-monitor-test3` (BIAS0/BIAS05/DAILY0: 0 of 18 cells beat
  the hold, metals worse). It runs as a forward shadow in `core-swingbook-3`, not as part of this test.

## 8. What each verdict changes

- **VALIDATED:** `NOISE_STOP[<class>] = { lookback, k, verdict: 'VALIDATED', source: 'swing-noise-stop' }` in
  `js/core/swingBook.js`. The stop goes live, never wider than 2.5σ (`stopFor`). `stop.basis` shows `noise`.
- **CONTEXT:** the entry goes in with `verdict: 'CONTEXT'`. It is shown on the page beside the live stop and not used.
- **Mirror CONTEXT / NULL / UNDERPOWERED:** `NOISE_STOP` stays empty for that class and 2.5σ stays the stop. Bank it
  so nobody re-runs the same sweep.

## Amendments

- 2026-12-11, before the run: OANDA's London-midnight daily candles include a Sunday-evening stub bar. `fetch_fx_hl.mjs` folds it
  into Monday, so the hold counts trading sessions. `midnight-daily-bias-backfill/fetch.mjs` was given a Windows fix for its
  "run directly" check (no data change). No outcome had been computed.
