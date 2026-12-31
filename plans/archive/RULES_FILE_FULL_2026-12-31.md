# MacroFXModel — Project Memory

> **Archived 2026-12-31.** This is the full 787-line `MD files/CLAUDE.md` as it stood before the owner had it cut down ("yes cut the 787-line rules file down"). History, not current guidance: the rules still in force are in `MD files/CLAUDE.md`; the environment variable table moved to `MD files/ENV_VARS.md`. Standing decisions are in `plans/OWNER_DECISIONS.md`.

**This file is NOT auto-loaded.** It moved here from the repo root on 2026-08-01, and Claude Code only loads a
`CLAUDE.md` in a subfolder when it works on files in that folder. The root `CLAUDE.md` is the one every session reads;
it links here for strategy and research work. **Where the two disagree, the root `CLAUDE.md` wins.** Read this file
before writing or reviewing strategy or backtest code. (The path is kept because many docs cite it.)

Orientation docs (read when you need them, not every time):
`CODEBASE_OVERVIEW.md` (the map), `SYSTEM_ASSESSMENT.md` (honest critique),
`TRADABILITY_REVIEW.md` (what's real vs in-sample),
`REVERSION_CONTINUATION_CONCEPT.md` (the fade/follow design basis),
`ENTRY_ZONE_CONFIDENCE.md` (how the per-line strategy decides entry zone /
direction / confidence — the built fade-vs-follow engine and its modules), and
**`LEGO_MODULES.md` (the central brick registry** — every reusable module, where
it's used, what it does, and the candidate bricks still to extract; read it
before adding a module so you import an existing brick instead of copying), and
`PYTHON_LEGO.md` (extending the brick architecture to the Python bots — the
`pylego/` baseplate, the generate-don't-port rule for shared math/data, and the
one-bot-at-a-time adoption plan).

---

## The Lego Principle (non-negotiable)

Strategies here are **built by connecting reusable core pieces**, not by writing
a new bespoke engine each time. If a piece works, keep it connected; if it
doesn't, disconnect it — without disturbing the rest. Concretely:

1. **One shared core, imported — never copied.** Volatility math, band
   construction, the fill walker, the regime classifier, the day-type score and
   the metrics/OOS split live in shared modules. New work **imports** them.
   Copy-pasting these is forbidden — the moment two copies drift, the backtest
   and the live forecaster silently disagree (this exact "bit-identical port"
   failure is documented in `TRADABILITY_REVIEW.md`).

2. **One entry primitive, parameterised.** Do not add a new bespoke "leg"
   function per idea. A trade is `{ band, action(fade|follow), entryType(limit|
   stop), exit }`. Express new ideas as parameters of the single
   `simulateEntry`, not as new functions. (v1's seven legs were really one
   primitive in disguise — see `js/forecastCore.js`.)

3. **Horizon-agnostic.** Daily / weekly / 20-day differ only by σ scale
   (×1 / ×√5 / ×√20) and window length. Anything you add must work at all three
   horizons through the same code path. Never hard-code "daily".

4. **The brain is a selector, not more knobs.** New decision logic should be a
   *score → choice* selector (like `dayTypeScore → selectStrategy`), added on top
   of the primitive. Adding tunable parameters to optimise is the overfitting
   path; adding a principled selector and proving it OOS is the lego path.

5. **Validate the same way every time.** Every strategy is judged through the
   honest harness discipline: realistic fills, real costs, and a **true
   in-sample / out-of-sample split**. A change "wins" only if it beats the
   incumbent on **OOS** Sharpe with a **non-trivial OOS trade count (≥30)**.
   In-sample improvement is not evidence.

6. **Register every brick — the registry is part of "done".** `LEGO_MODULES.md`
   is the single index of what bricks exist, where they're used and why. Adding
   or materially changing a brick is **not complete** until that doc is updated
   (new row / status / consumer list / known-drift note). Read it before adding a
   module so you import an existing brick instead of starting a new copy.

---

## Brick tiers & what counts as a brick

Bricks come in tiers; know which you're building.

- **Tier 1 — primitives.** Pure math/plumbing with a stable input→output contract
  and no strategy opinion: vol math, the fill walker, metrics, z-scores/indicators,
  bar utilities, the instrument registry, the WaveTrend/VWAP compute. These are
  the *studs* everything snaps onto. (`js/volBacktestEngine.js`, `barUtils`,
  `statsCore`, `indicatorCore`, `metricsCore`, `fibProjection`,
  `instrumentRegistry`, `vumanchuCore`.)
- **Tier 2 — feature / level-source plug-ins.** Built **on** Tier 1, these EMIT
  something a strategy composes: a `Level[]` (daily-open, pivots, VAH/VAL/POC,
  swing S&R, round numbers, VWAP) via the `levels(ctx) → Level[]` contract, so one
  list feeds a confluence scorer, the chart viewer and a strategy. (`levelSources`.)
- **Render bricks.** Reusable viewers that take a brick's output and draw it
  (`levelChart` takes a `Level[]`). UI, not strategy logic.
- **The brain (selectors).** `score → choice` logic layered on top
  (`dayTypeScore → selectStrategy`). Not a brick to copy — a small principled
  selector, proven OOS.

**What IS a brick** (extract it): logic that is (a) used in ≥2 places, or provably
will be; (b) has a **stable, documented contract** (fixed input/output shape);
(c) is **pure** (no hidden global/DOM/network state — data is passed in); and
(d) is **unit-testable on synthetic data** without the network. If two copies
already exist, that alone qualifies — divergence is the bug we're preventing.

**What is NOT a brick** (leave it inline): one-off glue used in a single place;
anything fused to a specific page's DOM or a specific data feed; a thin
re-parameterisation of an existing brick (just pass the parameter); or a "brick"
that would need to reach into global state to work. Don't fragment a single-use
helper into a module for its own sake — that adds surface without removing
duplication.

When unsure, default to: **extract if it removes a real second copy or has a
clean contract two callers want; otherwise keep it inline and note it as a
candidate in `LEGO_MODULES.md §2`.**

---

## The core modules (the baseplate — import these)

| Module | Owns | Import for |
|---|---|---|
| `js/volBacktestEngine.js` | vol-sigma series (HV20 / GARCH / Yang-Zhang), `ASSET_PARAMS`, `classifyRegime`, band constants (`BM_P50/75`, `HN_P50/75`), `fetchD1` | the forecaster's vol math — single source of truth |
| `js/dayTypeCore.js` | the reversion-vs-continuation classifier — `ESTIMATORS` registry, `DAYTYPE_PRESETS`, `classifyDayType`, `dayTypeScore` (trend-day-ness `T` = drift÷diffusion) | any system that must decide fade-vs-follow at a level — the forecaster **and** future bots, never copied |
| `js/forecastCore.js` | `computeBands`, `walkBars` (fill walker), `simulateEntry` (the one primitive), `selectStrategy`, `volSigmaSeries`, `HORIZONS` (re-exports `dayTypeScore` from `dayTypeCore.js`) | all new forecast-family strategy logic |
| `js/honestForecastEngine.js` | `summarize`, `summarizeSplit` (metrics + IS/OOS) — `summarize` now delegates to `metricsCore` | reporting — reuse, don't re-implement |
| `js/volBacktestV2Engine.js` | thin per-horizon orchestration + A/B vs fixed legs | the template for wiring a new strategy |

**Shared utility bricks** (extracted 2026-06; pure, unit-tested in
`js/legoBricks.test.mjs`; full catalogue in `LEGO_MODULES.md`):

| Module | Owns | Import for |
|---|---|---|
| `js/barUtils.js` | `bisect`, `extractBars`, `resampleTo`, `bodyRange`, `calcATR`, `groupByDate` — the M1 packed-array hot path | any session-range backtest (already wired into `asiaRangeEngine`/`rangeFibEngine`/`confluenceModules`) |
| `js/statsCore.js` | `rollingZScore`/`rollingZAt`, `rollingPercentile`, `linregSlope`, `ewma`, moments (`ddof`) | z-score/percentile gates — never re-inline a z-score |
| `js/indicatorCore.js` | `ema`, `atrWilder`/`atrEma`, `adxWilder`, `rsiWilder`, `trueRange` (ATR variants named, never silently swapped) | regime/indicator math shared by HMM engines + backtests |
| `js/metricsCore.js` | `sharpeRatio`, `sortinoRatio`, `calmar`, `maxDrawdown*`, `profitFactor`, `winRate`, `summarizeTrades` (== old `summarize`) | every performance card — one definition of Sharpe/DD |
| `js/fibProjection.js` | `FIB_LEVELS`, `KEY_LEVELS`, `calcFibs` (range-extension grid) | any Asia/Monday range-extension engine |
| `js/instrumentRegistry.js` | canonical pip/digits/asset-class + symbol aliases (`pipSize`, `instrument`, `resolveKey`…) | anything that needs a pip size or symbol — a wrong pip is a 10× PnL bug |

**Tier-2 level-source bricks** (strategy-building plug-ins that EMIT price levels,
built on the Tier-1 bricks; contract + module map in `LEGO_MODULES.md §1c`):

| Module | Owns | Import for |
|---|---|---|
| `js/levelSources.js` | `LEVEL_SOURCES` registry (`daily_open`, `prior_hilo`, `pivots`, `volume_profile`, `swing_sr`, `round_number`, `vwap`), each `levels(ctx) → Level[]`, plus `collectLevels` + `clusterLevels` | building a strategy/chart from pluggable level sources — one `Level[]` feeds the scorer, the viewer and the strategy |
| `js/levelChart.js` | reusable Lightweight-Charts viewer — `createLevelChart(el).setCandles().setLevels(Level[]).setZones()`; colour keyed by `Level.kind` (demo: `level-chart-demo.html`) | rendering a strategy's levels/zones on any page — pass in the `Level[]`, don't re-wire the chart |
| `js/vumanchuCore.js` | one WaveTrend/Money-Flow/VWAP compute, two use cases: `waveTrendSeries` (raw WT1[] for gating) + `waveTrendReading` (latest-bar signal); guard standardized on `WT_EPS=1e-10` | VuManChu math anywhere — `js/vumanchu.js` + `asiaRangeEngine` already share it; never re-inline the WaveTrend formula |
| `js/rangeBiasCore.js` | the live entry-bias features (ADX / swing-CHoCH-BOS / TWAP / EMA-RSI / Hurst) + `computeRangeBiasServer` + `computeWeeklyPivots` | grading an entry by range-bias conviction — `levels.js` (live) + `asiaRangeEngine` (backtest) share it |
| `js/entryGradeCore.js` | the live star rating + `signalScore` weighting (`computeStars`, `computeStructScore`, `computeSignalScore`); A/B/C grade stays in `trade-grade.js` | scoring/grading a level the SAME way the bot does — `levels.js` + `asiaRangeEngine` share it |

> `js/volBacktestM1Engine.js` is the mature **v1** engine (M1 walk-forward, the
> realistic fill walker, the seven legs). Treat it as **read-only reference** —
> it runs in production. Build new versions alongside it (v2, v3…), like the
> regime-backtest versioning. Do not refactor v1 in place.

**The vol math must always match the live forecaster.** It is derived from the
driftless-Brownian range distribution (Feller): `HL = BM_const × corr × σ`,
`OC = HN_const × corr × σ`. If you change it, you change the forecaster — don't,
unless that is explicitly the task.

---

## Adding a new strategy — checklist

1. **Reuse the baseplate.** Import vol math, `simulateEntry`, `walkBars`,
   `summarizeSplit`. Write only the *new* idea.
2. **Express the idea as a selector or a spec**, not a new leg or new tunables.
3. **No lookahead.** σ/regime/score for window `i` use data `< i` only. The
   existing series helpers already guarantee this — keep it that way.
4. **Costs on by default.** Round-trip spread + commission, plus slippage on
   stop/breakout entries. Free fills are not honest.
5. **Make it horizon-agnostic.** Parameterise by `HORIZONS[horizon]`.
6. **Version it, don't overwrite.** New file `…V{n}Engine.js`, new route
   `/api/<name>-v{n}/run` + `/status`, new `…-v{n}.html` page. Leave the prior
   version running.
7. **A/B on the OOS card** against the incumbent. Ship the comparison, not just
   the new equity curve.
8. **Make it discoverable** — add it to `js/siteApiMap.js`'s Site Map/API Map
   modal (+ `SITE_MAP.md`) and, if it belongs on the always-visible top bar,
   the right category in `js/commandHub.js`. **Not `hub.html`** — see the
   house-conventions note below.
9. **Update `LEGO_MODULES.md`.** If you added or changed a brick, record it (row,
   status, consumers, why) — and add any new copy you couldn't yet retire to the
   candidate/known-drift tables. The registry is part of "done" (Lego Principle 6).

---

## Adding a new tradeable pair to Level Atlas / Vote Atlas — checklist

Onboarding a new *instrument* into the existing volatility-ladder bot
(volatility_bot_v2), not building a new strategy — see the checklist above
for that. Verified against the live code 2026-09-28 (`js/instrumentRegistry.js`,
`js/volBacktestM1Engine.js`, `js/forecastLadder(Params).js`,
`js/perLineStrategy.js`, `server.js`, `js/levelAtlasRoutes.js`,
`volatility_bot_v2/`, `pylego/`, `js/bot-config.js`) — re-verify file:line
numbers before trusting them blind if this drifts from that date.

**The one rule everything else hangs off:** a single lowercase *storage key*
(e.g. `usdsek`) names the parquet (`m1/{key}_m1.parquet`), the tail file
(`m1-tail/{key}.json`), the book (`level-atlas/{key}.json`), the votetrades
file, and `enabled_pairs` everywhere. That key must resolve through
`resolveKey()` — add an `EXTRA_ALIASES` entry in `instrumentRegistry.js` if
the registry's canonical key differs (e.g. `us2000`→`rut`, `de30`→`dax`).

1. **Instrument registry (HARD).** `js/instrumentRegistry.js`: add a `REG`
   entry (`display, oanda, yahoo, mt5, assetClass, pip, digits`), plus
   `EXTRA_ALIASES` if needed. Unregistered pip size silently walks in raw
   price units (`pipSize(...) || 1` inside a swallowed catch in
   `levelAtlasEngine.js`); unregistered `assetClass` falls back to `'fx'` in
   the live plan. Then re-run `scripts/gen_instruments_json.mjs` so
   `pylego/instruments.json` picks it up — the Python bot fails loud on an
   unknown symbol otherwise.
2. **M1 backfill (HARD, manual, nothing seeds this automatically).** A pair
   with zero parquet never gets a nightly tail top-up and `runOne` throws
   `no M1 data` — there's no auto-seed path. Add the key to
   `scripts/fetch_m1_oanda.py`'s `INSTRUMENTS` and run
   `python scripts/fetch_m1_oanda.py <key> --years N` (writes the parquet
   and uploads to R2). **Use `--price M`, not the script's default `--price
   BAM`** — BAM appends extra bid/ask columns and the loader reads the
   timestamp as the *last* column, so a BAM file silently collapses every
   row to a 1970 timestamp. `AnalogML/refresh_m1.py` is a separate store and
   does NOT feed Level Atlas — don't confuse the two.
3. **Register for nightly regeneration (HARD).** Add the key to
   `REFERENCE_ENGINE_PAIRS` in `server.js` — this alone is enough to pick up
   the 00:05 London M1 tail job, the 00:30 London Level Atlas `runOne`,
   Session Path/Handoff, and Asia/Monday Fib Atlas (which auto-includes
   anything not BTCUSD/NZDCAD). No other route keeps its own pair list.
4. **Cost model + correlation factors (SOFT but do it anyway).** Add an
   explicit entry to `PAIR_COST_PCT` (`js/perLineStrategy.js`) — a missing
   one gets the asset-class default (fx/index/commodity), not zero, but
   defaults flatter wide-spread exotics. Add the pair to `CCY_LEGS`
   (`js/levelAtlasVoteReview.js` AND its Python port,
   `volatility_bot_v2/currency_gate.py` — keep both in sync) or it becomes
   its own synthetic currency and slips past the currency-loss gate; add to
   `EQUITY_RISK_SET` if it's an index.
5. **Ladder/volatility params (SOFT — falls back to class defaults, but
   check the fitted key spelling).** `forge/vol.py` + `export_ladder_params.py`
   regenerate `forecastLadderParams.js`; FX auto-discovers from local
   parquet, indices need an `INDEX_PAIRS`/`CLASS_OF` entry. **The fitted key
   must exactly match `REFERENCE_ENGINE_PAIRS`'s spelling** — SPX500/US30
   vs SPX/DOW is a live, currently-unfixed mismatch that silently strands
   those two pairs on class defaults instead of their own fitted params.
6. **Position sizing (HARD — a silent, dangerous fallback).**
   `pylego/point_values.json` needs an entry. `size_for`'s fallback on a
   missing key is `pip=0.0001, pv=10` — it **replaces the real pip size
   too**, so a missing JPY pair, index, or commodity can size a live trade
   100x+ wrong with no error. Confirmed live gap right now: `chfjpy` and
   `euraud` are in the bot's `DEFAULT_PAIRS` but absent from
   `point_values.json`.
7. **Wire it into the live bot + UI (HARD for actually trading it, SOFT for
   backtest-only).** `server.js`'s `VOLATILITY_V2_ALL_PAIRS`/
   `_CORRELATED_EXCLUDE`; `volatility_bot_v2.py`'s `DEFAULT_PAIRS` and
   `_BROKER_OVERRIDE` (only if the broker ticker differs from the registry's
   `mt5` value — the startup `verify_symbols` check will flag a wrong one);
   `js/bot-config.js`'s `VB2_PAIRS`/`VB2_CORRELATED_RISK_EXCLUDE` (so it's
   checkable) and `VB2_INDEX_KEYS` + a matching broker-symbol input in
   `bot-config.html` for a new index/commodity. Backtest-only UI lists (not
   required to trade, only to analyze): `level-atlas-vote-portfolio.html`'s
   `PAIRS`/`CORRELATED_RISK_EXCLUDE`, the `-v2` sibling, and
   `level-atlas-vote-backtest.html`'s dropdown.
8. **Confirm, don't assume.** After the next 00:30 London run (or
   `POST /api/level-atlas/run`), check the book actually exists for the new
   key before enabling it live.

Optional, script-only extras that the nightly job does NOT build
automatically — only matters if you're turning that specific lever on for
this pair: `scripts/build_p90_votetrades.mjs` (p90 rung),
`scripts/build_early_exit_votetrades.mjs` (early-exit repricing),
`scripts/build_hl_touches.mjs` (HL signal — note that whole signal is
closed/null, see memory).

---

## Backtest build discipline — approach, data modeling, output analysis

Distilled from reviewing an external macro-signal build (`Dax Base IFO
System/`, reviewed 2026-07-20) — techniques worth keeping regardless of
whether that particular signal survives OOS (it didn't: strong 2006–2019,
flat-to-negative Sharpe 2020–2025 — the full-sample average hid the decay).
Apply these to any new signal, Python throwaway or JS engine alike.

**Approach**
- **Escalate in stages, don't write the tearsheet first.** Prove the merge/join
  is sane (row count, date range) before any PnL exists; get the zero-parameter
  version of the rule's raw CAGR/Sharpe/DD readable before adding the full
  metrics suite; add statistical inference last. A polished tearsheet on a
  broken join is worse than no tearsheet.
- **Start with the minimal-DOF version of the signal.** A bare sign/zero-crossing
  rule with no lookback, no threshold, no smoothing constant is close to
  impossible to overfit because there's nothing to fit. Get that number honestly
  first; only add tunable parameters after, knowing each one you add is overfit
  risk you're buying.
- **Know whether you're exploring or confirming.** A regression/statistical check
  run *before* the rule is designed should inform its functional form
  (magnitude-weighted? regime-conditional?); one run *after* the rule is already
  fixed only confirms an existing intuition. Both are fine — don't blur which
  one you're doing, and don't let a confirming regression stand in for real OOS
  validation (Lego Principle 5 still applies regardless).

**Data modeling**
- **Match resample/trading frequency to the signal's true update cadence.**
  Don't hold a monthly (or weekly) number "live" against daily bars — that
  implies information the series doesn't actually have day-to-day. Resample
  the faster series down to the slower one's release frequency instead.
- **Do the boring parsing correctly and visibly, up top.** Strip currency
  commas/whitespace before casting, pin explicit date formats, handle BOM
  encodings (`utf-8-sig`) — this is exactly the kind of silent corruption that
  invalidates a backtest without ever raising an error.

**Output analysis**
- **Add residual diagnostics to any regression-based signal**: Durbin-Watson
  (autocorrelation), Jarque-Bera (residual normality), Breusch-Pagan
  (heteroskedasticity) before trusting its p-value/coefficient. A
  statistically "significant" coefficient on a heteroskedastic fit has
  optimistic standard errors — check before leaning on it.
- **Report distributional shape, not just Sharpe.** Skew, excess kurtosis,
  historical VaR/CVaR are cheap, pure functions of a return series and catch
  fat left tails a single Sharpe number hides. **Built 2026-07-21** as Tier-1
  primitives in `js/metricsCore.js` (`skewness`, `excessKurtosis`, `histVaR`,
  `histCVaR`; hand-checked in `legoBricks.test.mjs`). `summarizeTrades` emits
  `skew`/`excessKurt`/`var95`/`cvar95` and feeds the real skew/kurt into
  `minTrackRecordLength`, so its `minTrackYears` is now fat-tail-adjusted rather
  than Gaussian. Note VaR/CVaR on a per-trade pnl series are per-trade tail
  stats, not portfolio VaR over a horizon.
- **A monthly/yearly return heatmap is a cheap concentration check — use it.**
  If a handful of months or one multi-year stretch is carrying the whole
  result, a heatmap makes that visible in seconds. Generating the diagnostic
  isn't the same as looking at it — actually read it before reporting a
  headline number, especially the most recent 1–3 years in isolation. (This is
  what would have caught the ifo/DAX signal's post-2019 decay that the
  full-sample average hid.)
- **Don't let Monte Carlo stand in for OOS.** Resampling from a strategy's own
  realized return distribution shows the range of outcomes consistent with
  that mean/std — it says nothing about whether the signal generalizes to data
  it hasn't seen. It's a legitimate expectation-setting tool; label it as that,
  not as robustness evidence.
- **Count what got silently dropped, not just what survived.** Any walk that
  races an event to a resolution (target vs. stop, hit vs. no-hit) will have
  cases that don't resolve before the walk's own boundary. Filtering those out
  before scoring feels like hygiene but is a look-ahead selection bias — you
  can't know at entry time whether a race will have time to finish, so
  excluding the ones that didn't biases the survivors toward whichever
  outcome sits closer. Caught twice independently on 2026-09-09 in two
  unrelated engines: it faked a Sharpe of 5.36 into looking like a real edge
  in one (real answer: a coin flip), and in the other the edge survived but
  max drawdown got WORSE once fixed (-26.38%→-38.11%), not just smaller — the
  headline numbers looked completely sane both times, so reviewing *outputs*
  never catches this, only reviewing *population accounting* does (log what %
  of the candidate population didn't resolve, and price it somehow — mark to
  the boundary, let it ride, whatever a live position would actually do —
  rather than dropping it). Full account + the exact check to run:
  `MD files/REFERENCE_ENGINE_PLAYBOOK.md` §6.7.

---

## House conventions

- **Backtest endpoints** use the async-job pattern: `POST /run` returns a
  `jobId`; the engine runs in the background and stores into a `Map`;
  `GET /status/:jobId` returns `running | done | error`. Copy an existing block
  (`/api/honest-forecast/*`, `/api/vol-backtest-v2/*`).
- **Dashboard pages** are self-contained HTML, dark theme, vanilla JS, served
  statically from repo root. Reuse the IS/OOS + cost-sensitivity card layout.
- **Every standard backtest results card ships 3 CSV export buttons** —
  one trade-log row per closed trade, in each of these exact schemas:
  - **% Returns**: `Date,Return %,MAE %`
  - **R-Multiples**: `date,R,MAE (R)`
  - **Currency P&L**: `Trade Date,PnL ($),Risk ($)`

  Rules for filling them in:
  - **MAE must come from the real intra-trade path** (OHLC bars between entry
    and exit — Low-vs-entry for longs, High-vs-entry for shorts), never
    approximated from the close-to-close return alone. Same discipline as the
    heatmap/MAE guidance above — a per-trade summary metric is only honest if
    it's read off the actual path.
  - **State the account size and the R-unit definition next to the buttons**,
    don't let them float as hidden constants. R needs an explicit risk-per-trade
    definition (fixed % of equity, vol-based stop, etc.) — if the strategy has
    no native stop/risk concept, say so and pick one deliberately rather than
    inventing a silent default.
  - **Watch for the degenerate case**: if R-unit = fixed % of equity and the
    $ P&L export uses full notional at that same %, the R-multiple column
    becomes numerically identical to the % Return column (found while building
    this for the ifo/DAX system) — it adds no new information, just relabels
    the same number. Either use a per-trade-varying risk unit (e.g. that
    period's realized vol) or note plainly that R and % Return are redundant
    here.
- **Desk Terminal: every surface is registered (owner rule, 2026-11-13).** Every tab, link out, widget, ticker segment and panel of `desk-terminal.html` is a
  *surface* with a row in `js/terminal/tabRegistry.js` (`id`, `kind` = tab|nav|widget|strip|panel, `label`, `group`, `hidden`). The desk login (a second shared
  password) sees only the surfaces switched on in `desk-admin.html`; the owner sees everything. **When you add a tab or any new block to the terminal:** (1) add its
  row to `SURFACES` with `mk(id, kind, label, group, HIDDEN, note)`; (2) put `data-surface="<id>"` on its markup (a tab: on the nav button AND its `<section>`), or wrap
  generated HTML in `<div class="sfc" data-surface="<id>">…</div>`; (3) if it calls a new `/api/` route that is a trade, a cost, internal or P&L, add the prefix to
  `VIEWER_DENY_PREFIXES` in `js/deskAccess.js` (and, if a switchable surface backs it, to `VIEWER_SURFACE_ROUTES`). `js/terminal/tabRegistry.test.mjs` FAILS until (1) and
  (2) are done, and fails on a registry row with no markup. The shared once-a-day AI reads are the only viewer POSTs (`VIEWER_POST_ALLOWED` in `js/deskAccess.js`).
  **Links to other pages are the owner's (2026-11-13):** a link from a card to a page outside the desk zone (`bank-credit.html`, the sentiment pages, Research...) must go through `ownerLink(href, label, { hide, suffix, target })` or `ownerOnly(html)` from `js/terminal/links.js` (`globalThis.ownerLink` in `desk-terminal.html`'s classic script): the owner gets the anchor, a desk viewer gets plain text or nothing. `js/terminal/links.test.mjs` FAILS on a raw `href="x.html"` with its file:line. **Sign out** (`widget.signout`, `POST /logout?zone=all|desk`, `js/deskLogout.js`) is always visible to every session and is not a switch.
  **THE THREE RULES (owner, 2026-11-13, after two builds hid far too much): the desk login is an education tool and a macro dashboard. Hide ONLY (1) what reads as a TRADE
  instruction, (2) what COSTS money, (3) the owner's own tooling and real P&L. EVERYTHING ELSE IS SHOWN.** `HIDDEN` in `mk(...)` is `null` (shown, on by default) or one of
  `'trade'` (trade watch, playbooks, best pairs / expressions, entry / stop / target / invalidation / size lines on a card, the ticker's zone/target/invalid, the Trader's read,
  the hedge finder), `'cost'` (Research, Ask the desk, paid model buttons), `'internal'` (Info map, Desk Office, Desk Run, Access, alerts, the data-quality chip, links out to other
  pages) or `'pnl'` (real or scored P&L, accounts, bots, journal, paper trades, the desk's track record): those are off by default and switchable in the admin panel. The directional
  analysis and why (which currencies the desk leans bullish or bearish, with the reasons), the book's exposure, risk and scenarios, ratings, drivers, regime and correlations are
  SHOWN. To decide: could a reader take it as an instruction to place a trade at a level, does it spend money, or is it the owner's own tooling or P&L? If none, it is shown. The
  desk's morning book carries analysis and trade-level fields in one object, so the viewer's copy of it is a DENYLIST (`js/deskViewerView.js`: plan, invalidation, entry, stop,
  target, take-profit, risk-reward, trade `ideas` and the risk desk's sizes/vetoes are cut; `size` stays in the data because the exposure and scenario panels are computed from it,
  and its display on a market card is its own `trade` switch), free text loses only imperative sentences that carry a level, and the desk login reads a rating as a lean (bullish /
  bearish), never as long / short or buy / sell. The market read shared with everyone is written as analysis only (`buildSharedAssetPrompt`, checked by `validateSharedRead`);
  the owner's trade-plan version has its own owner-only key (`assetdesk`). The saved switches carry a `schema` number (`SCHEMA` in the registry): bump it when the rules change
  and every old override is ignored. `tabRegistry.test.mjs` fails when a surface with a hide reason is on by default or one without is off.
- **Desk Terminal: colours come from theme tokens (owner, 2026-11-13).** The terminal has a theme picker (a palette chip beside Sign out; six themes in `js/terminal/themes.js`, the single source: `js/terminal/themes.css` is generated from it with `node scripts/build_theme_css.mjs`, and the default theme is checked against the `:root` block of `desk-terminal.html`). So NEVER write a palette colour in the page or in `js/terminal/*`: use `var(--up)`, `var(--tx2)` and so on, or `rgba(var(--uprgb),.4)` for a tint. Code that cannot take `var()` (a chart library, a computed fill) reads the token at draw time with `themeColor('up')` / `themeRgba('up', .4)` (defined at the top of the page's script) and redraws on the `themechange` event (see the candle chart and the map). A colour that is not part of the palette goes in the ALLOW list of `js/terminal/themeTokens.test.mjs` with its reason; that test fails on any hard-coded palette hex/rgba, on a `var(--x)` with no definition, and on a theme that does not define every token. A new theme is one object in `themes.js` (contrast is tested: AA on every ground, AAA for high contrast). Green and red mean direction only, gold means a grade, the accent means "you can press this": a theme changes the look, never the meaning.
- **`hub.html` IS NOT A USEFUL PAGE. DO NOT TOUCH IT, EVEN IF A REQUEST SOUNDS
  LIKE IT MIGHT MEAN HUB.HTML.** The owner has said this multiple times, the
  second time in frustration at a session (this one) that defaulted to it
  anyway when asked to add a link to "the shortcut menu bar." `index.html` is
  THE Dashboard — the primary landing page. New user-facing features/links
  belong on **`index.html`** (and the specific page they extend, e.g. the
  vol-bot lives on `bot-config.html`). If a request is ambiguous about WHERE a
  link/shortcut should go, ask — don't guess hub.html. There are TWO real,
  actively-used navigation surfaces, both on `today.html`, and they are NOT
  the same thing:
  1. **🗺 Site Map / 🔌 API Map (modal)** — `js/siteApiMap.js`, reference doc
     `MD files/SITE_MAP.md`. A full searchable reference of every page with a
     description, opened by clicking the button — NOT visible until clicked.
     Register a new page here for discoverability: add it to `#smBody` (pick
     the right group, e.g. `WIP — Work in Progress`) **and** the matching row
     in `SITE_MAP.md`.
  2. **Command Hub (the persistent top dropdown bar)** — `js/commandHub.js`,
     rendered into `<div id="commandHub">` at the very top of `today.html`,
     ABOVE the page header — the row of pill buttons (`★ Favs ▾ Live ▾ Vol ▾
     FX BT ▾ Research ▾ Equity ▾ Gold ▾ Systems ▾ Learn ▾ WIP ▾ 🗄 Archived ▾`)
     that's ALWAYS VISIBLE, no click needed to see the bar itself (only to open
     a dropdown). THIS is almost certainly what "the shortcut menu bar" or "the
     menu bar under Vol/WIP/etc." means in casual conversation, not the Site
     Map modal. Each `chub-dd` block is its own hand-maintained list of
     `chub-item` links — add a new page inside the matching category's
     `<div class="chub-menu">` (e.g. `chubDDvol` for Vol & Forecast).
  Both are hand-maintained, independent lists (plus `hub.html`'s own cards,
  which exist as an artifact of the earlier "hub.html is the hub" mistake) —
  adding a page to one does NOT add it to the others; check which one was
  actually meant before editing, and verify the edit by actually opening the
  page (`file://` works for both — this is all static content, no server
  needed) and confirming the entry renders, the way a prior session found out
  the hard way that a link "added" to the wrong file renders nowhere the user
  can see it.
- **Data**: OANDA D1 via `fetchD1` (needs `OANDA_KEY`); M1 via `loadM1ForPair`
  (R2 / parquet / Drive). OANDA is reachable in Railway, not in the sandbox
  (expect 403 locally — that's environment, not a bug).
  **Never run a `runOne`/regeneration function (or any M1-gap-fill-then-persist
  pipeline) from the sandbox for a live pair and let it write back to R2.**
  The OANDA gap-fill step fails PER-CHUNK, logged as a warning, not an
  abort — the walk then proceeds anyway on whatever's left in the R2-cached
  parquet, and the result gets persisted with a fresh `generatedAt`
  timestamp that makes it LOOK current. On 2026-09-08 this silently
  regressed `asia-fib-atlas/gbpaud-votetrades.json` and its Monday
  counterpart from "stale by 2 days" (real data through Sept 6) to "stale
  by 3.5 months" (capped at 2026-05-21, the R2 parquet's last real sync) —
  see LEGO_MODULES.md's 2026-09-08 entry. Read-only R2 fetches (`getJSON`)
  are fine from the sandbox; anything that re-walks M1 and writes back is
  not, unless the pair's R2-cached M1 is already known current.
- **Validate locally before committing**: `node --check` the engine + `server.js`,
  and unit-test the core on synthetic data (no network needed).
- **KV persistence is opt-in per key — the #1 recurring "my settings vanished on
  deploy" bug.** `kv.js` has two backends: Cloudflare KV (survives Railway
  redeploys) and a local file store (**wiped on every redeploy**). A key only
  reaches CF KV if `isCfKey(key)` says so — i.e. it's in the `_CF_EXACT` set or
  matches a persistent prefix rule (`journal_`, `ai_`, `vol_forecast_`, …).
  **Any new `kv.put` for user-entered data that must outlive a deploy — bot
  tokens/chat IDs, credentials, saved configs, learned policies — MUST be added
  to `_CF_EXACT` in `kv.js`.** If you don't, it silently lands in the ephemeral
  file store and disappears on the next deploy (this is exactly how the
  vol-level-alert Telegram creds were lost). Mirror an existing entry like
  `tg_v2_config` / `volatility_bot_credentials`. Ephemeral caches and
  bot-rewritten-every-30s status keys are deliberately **left out** to protect
  the CF KV free-plan write quota — persist only what a user typed or what's
  expensive/impossible to rebuild. Check with `/api/kv-health`
  (`persistent: true/false`).
  **A second, separate gate exists for the generic `/api/kv/get` and
  `/api/kv/set` routes** (in `_worker.js` — this is the path both `pylego/kv.py`
  bots and the dashboard's generic KV helper use, and it runs on Railway too via
  `server.js`'s `FX_SCORES` shim, not just on Cloudflare Pages). A key must be in
  `isAllowedKVKey()`'s `EXACT` set/prefixes to be read/written **at all**, and —
  independently — in the `PERMANENT_KEYS` set inside the `/api/kv/set` handler
  to skip the 48h `expirationTtl` applied to everything else. Being in `_CF_EXACT`
  does not exempt a key from this second TTL gate. Missing it doesn't 403 or
  error — the write silently succeeds with a 48h TTL, so the key looks fine for
  two days then vanishes from CF KV on its own, which reads exactly like "wiped
  on release" even though no deploy happened. This exact bug hit
  `volatility_bot_config/credentials/plan/audit_log`,
  `range_line_bot_config/credentials/plan/confluence/audit_log`,
  `dyn_anchor_config/credentials`, `macro_equity_config/credentials`, and all
  four QMR bots' `config/audit/status` keys (fixed 2026-07-16) — when adding a
  new persistent bot config/credentials/plan/audit key, add it to **all three**:
  `_CF_EXACT` (`kv.js`), `isAllowedKVKey`'s `EXACT` set, and `PERMANENT_KEYS`
  (both in `_worker.js`).

### Environment variables (set in Railway — values live there, never in git)

These are the **names** the server/worker read; the secret **values** are
configured in the Railway service env (and the Cloudflare worker), never
committed. If a feature returns auth errors or empty data, check the matching
var is set in Railway first.

| Var | Used for |
|---|---|
| `OANDA_KEY`, `OANDA_ENV`, `OANDA_ACCOUNT_ID` | OANDA D1/M1 + live prices (`fetchD1`, vol-forecast). `OANDA_ENV` = `live`/`practice` — must match the key |
| `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET` | R2 store: M1 parquet + the forecast-analysis dataset / per-line book |
| `FRED_KEY`, `FINNHUB_KEY`/`FINHUB_KEY`, `TWELVE_KEY`, `NEWS_KEY`, `MYFXBOOK_SESSION` | macro / quotes / news data feeds |
| `ANT_KEY` | Claude API (AI analysis) |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN` | Cloudflare API (worker/KV ops) |
| `KV_WRITE_SECRET` | **opt-in** auth for credential/config KV writes — if set, the dashboard write path must present it (server.js injects it when proxying). Unset ⇒ writes allowed (see `_worker.js`) |
| `DASHBOARD_PASSWORD`, `EDUCATION_PASSWORD`, `COOKIE_SIGNING_SECRET` | site login gate (`server.js`, `requireAuth`) — two independent zones, each its own password + signed 30-day cookie; a zone's cookie never unlocks the other. `education/*` and `theory-lab/*` require `EDUCATION_PASSWORD`; every other page requires `DASHBOARD_PASSWORD`. `/api/*` stays unauthenticated (Railway healthcheck hits `/api/config`). Gate is fully disabled unless **all three** vars are set |
| `DESK_PASSWORD` | the **desk login** (2026-11-13): a third zone that opens ONLY `/desk-terminal` and its static assets (`js/`, `css/`), as role `viewer`. Unset ⇒ the zone is disabled and only the main login reaches the terminal. Sign-in: `/login?zone=desk&next=/desk-terminal.html`. What a viewer sees is the owner's switch panel `desk-admin.html` (KV `desk_tab_access_v1`). A request carrying a desk cookie is held to `js/deskAccess.js` (`viewerMayCall`): GET only, no owner-data routes, no ops paths, no POSTs except the shared once-a-day reads. `/api/*` is still ungated for cookie-less callers (owner's decision: obfuscation for read data) |
| `ANALYSER_ADMIN_PASSWORD` | forecast-analyser admin/refresh gate |
| `VOL_PLAN_UTC_HOUR` / `VOL_PLAN_UTC_MIN` | when the volatility-bot daily plan refreshes (default 23:05 UTC) |
| `VOL_FORECAST_UTC` | when the vol-forecast recompute runs |
| `TDE_PAIRS`, `TDE_REFRESH_MIN` | Trade Decision Engine live slow loop — pairs to keep snapshots warm (off if unset) + refresh cadence (default 5 min) |
| `TDE_BACKFILL_UTC`, `TDE_BACKFILL_DAILY` | Trade Decision Engine nightly incremental backfill — time (default `03:05` UTC, **on by default**); `TDE_BACKFILL_DAILY=0` disables |
| `SVC_<ID>`, `SERVICES_OFF`, `SERVICES_ON`, `SERVICE_PROFILE` | **background-job switches** — every scheduler in `server.js` and every bot in `start.sh` can be turned off from the Railway env without a code change. Registry: `js/serviceFlags.js`; live state + per-job timings: `/api/services`; operator guide: `MD files/RAILWAY_SERVICE_FLAGS.md` |
| `SVC_STATS_PERSIST`, `SVC_STATS_FLUSH_MS`, `SVC_STATS_R2_KEY` | `/api/services`'s day counters → R2 (`ops/service-stats.json`), flushed every 15 min + on SIGTERM so a redeploy does not reset them. Writes only when Railway's own env vars are present, so a dev sandbox never merges into production's history; `SVC_STATS_PERSIST=1` forces it on |

> The volatility-bot plan producer recomputes σ from OANDA D1 via
> `volSigmaSeries` (the backtest's exact math) — **not** `/api/vol-forecast`,
> whose correction constants are a flagged drift. So the producer never sources
> the live forecast; don't "simplify" it to read `/api/vol-forecast`.
>
> **Band lines: COG is the default (migrated 2026-07-22).** The plan's band
> FRACTIONS are built by `computeCogBands` (`js/cogBands.js` — COG's uniform
> published constants, the same calc as the vol-forecast-v2 "⬇ COG" export), via
> `buildVolatilityPlan`'s `bandMode:'cog'` default. NQ's σ is drawn from COG's
> close-to-close HV (window 30) to match the export exactly; every other
> instrument uses the platform σ above. The shared `computeBands` (Feller +
> per-class correction) is **UNCHANGED** — every backtest and the live forecaster
> still use it; only the bot opted into COG. The policy book was learned on the
> old Feller geometry and its edge was **not** re-validated on the wider COG lines
> (cells ride along geometry-relatively); COG's FX median (1.56σ) runs wider than
> both the old bot (~1.29σ) and the backtest realized-best (~1.34σ) — a
> consistency-with-COG product choice, not a validated improvement. `bandMode:
> 'feller'` reverts. See `LEGO_MODULES.md §1x`.

## How we talk about results (working agreement, earned the hard way)

This project is a test harness: ideas are judged by what they do on data they
haven't seen, and the result — good or bad — comes from the test, not from a prior
opinion about the idea. Don't prejudge an idea before it's been run. To keep our
conversations real:

- **"Built" ≠ "works" ≠ "has edge."** State which one you mean. Infrastructure
  can be sound while the strategy on top of it is worthless. Never let
  enthusiasm for a *method* imply it produces edge.
- **A method is not a strategy.** Meta-labeling, calibration, an ensemble —
  these size/filter an edge that must already exist. State the dependency
  up front, not after the primary signal tests empty.
- **Name the benchmark before claiming improvement.** A fitted model that beats
  a bad prior but only reaches the *base-rate Brier* has found nothing. An
  equity curve that looks great next to nothing looks worse next to
  buy-and-hold. Always show the floor and the naive benchmark.
- **Pre-register both outcomes before running a test.** Say what "it worked" and
  "it didn't" each look like, so a null can't be re-narrated into a maybe.
  Use `MD files/PREREG_TEMPLATE.md`: it also requires the minimum detectable
  effect (a cell that can't reach its own pass bar is UNDERPOWERED, not null)
  and the multiplicity correction, both written before the run
  (`js/preregStats.js`).
- **Pooled nulls hide subset edges — disaggregate before declaring null.** But
  count the cells and state the chance-baseline (multiple testing): finding a
  few "winners" among 70 slices is what noise does. Survivors must beat chance
  *and* be IS-consistent.
- **Costs and a true OOS split are non-negotiable.** An in-sample or no-cost
  number is not a result; do not report it as one.
- **Lead with what survived, but never inflate it.** Report the green honestly
  and the red honestly; don't bury a real positive under caveats, and don't
  sell a weak survivor as the answer.
- **Data limits beat fake productivity.** If the sandbox can't test something
  honestly (e.g. carry needs FRED rates / swap-inclusive returns, not OANDA
  mids), say so and defer it — don't run a lookalike and call it the thing.
- **Don't oversell the next idea to soften a null.** If the next test is a
  coin-flip, say "coin-flip." Comfort that gets falsified next turn is the
  thing that actually erodes trust.

---

## Working with the owner (the honest-teammate contract)

> This section was earned the hard way, in a long build cycle where an idea got
> sold as a promising trading system up front and came back a null after days of
> work — repeatedly. The owner (a capable builder, **not** a trading expert) asked
> for a real teammate: bring the knowledge, tell the truth on the way in and the
> way out, no falseness. Every chat inherits this. Follow it.

**1. Don't prejudge the idea.** Set expectations from evidence, not from a prior
about whether "ideas like this" tend to work. Don't attach blunt odds or a
predicted outcome to an idea before it has been tested — the test decides. If the
owner asks for a gut read, say plainly that it's a guess, and give the idea a fair
run before forming a view. Build it properly and let the OOS result speak.

**2. Ban the selling words.** Do not use "promising," "worth pursuing,"
"game-changer," "the reframe you want," "real signal," or similar **unless there is
evidence behind them, not enthusiasm.** Interest in a *method* (it's elegant, it's how
real desks think) must never be phrased so it implies the method produces *edge*.
Those are different claims; keep them separate out loud. Do not get excited about one
instrument / one slice before the fuller test (that whipsaw is what erodes trust).

**3. Bring the knowledge — proactively.** Suggest known approaches, explain plainly
how a technique is meant to work and how real desks think about it, and share what
the literature says about a style when it's genuinely relevant — as neutral context
that informs *how to build and test* the idea, never as a pre-verdict on whether the
specific idea in front of you will work.

**4. Risk management matters as much as the entry.** For a systematic retail trader,
diversification across many markets, volatility-based position sizing, cutting losers
and letting winners run are powerful drivers of results — worth building and
validating alongside an entry signal, not as a reason to skip testing the entry.

**5. The bar is forward-validation, not more building.** The platform's real gap
(`SYSTEM_ASSESSMENT.md`) is that almost everything is in-sample. The honest next move is
usually to *prove one existing thing out-of-sample and forward*, not to build a new
engine. Prefer validating what exists over adding surface.

**6. Be a teammate, not a salesman or a doomer.** The owner leans on your knowledge —
suggest known approaches proactively, explain them plainly, and build together. Honesty
over comfort, but honesty is not defeatism: when something has real evidence (like the
trend-following system in `trendFollowEngine.js` / `/api/trend/backtest`), say so and
build it with conviction. When the result is null (like the MVE fair-value engine,
`js/mve/*` — kept as a read-only viewer, wired into nothing), say *that* plainly too.
Report the green honestly and the red honestly.

---

## Anti-patterns (do not do)

- Copying the vol math or the fill walker into a new file.
- Adding a seventh, eighth… bespoke leg instead of a parameter/selector.
- Reporting in-sample numbers as if they were edge.
- Assuming the intrabar take-profit was hit on a daily bar (path is unknown) —
  prefer M1 fills or mark-to-window-close.
- Hard-coding the daily horizon.
- Editing v1 (`volBacktestM1Engine.js`) in place to add an experiment.

---

## Corrections and uncertainty (rewritten 2026-12-08)

The earlier version said to discard your view the moment the owner corrects you, and to stop and ask whenever anything
is ambiguous. Taken literally that adopts a wrong correction silently (the owner is not a trading expert and wants
honesty over comfort) and stalls long unattended runs. Both sides of each trade-off:

- **Project context beats your priors.** When the repo, the data or the owner says something that clashes with what you
  "know" from training, the project wins unless you can show otherwise from the data.
- **When corrected, check, then act.** If the correction holds, switch to it at once, with no long apology or account of
  your intent. If the data says it doesn't hold (a lookahead, a wrong unit), say so in one or two lines with the
  evidence, then let the owner decide. Silently adopting a wrong correction costs more than a short disagreement.
- **Ask when the choice changes the result; otherwise decide and state it.** If an ambiguity in a quant concept, API or
  data structure would change the answer, ask. If it wouldn't, or the owner isn't there, take the conservative option,
  write down which, and carry on. Never write guessed fallback code that hides the ambiguity.
- **Reopening an old null needs a reason.** "We tested this and it was null" isn't the end of a discussion, but it
  isn't nothing either. Reopen when something is materially different: new data, a different mechanism, a fixed bug, a
  different horizon or market. Say which, and register it as a new study (`research-protocol`).

## Before calling a null (rewritten 2026-12-08)

The earlier version said your default assumption must be that your own code is wrong, and that you were forbidden to
say "this doesn't work". The first made every null an open-ended bug hunt, and hunting until something turns up is a
form of p-hacking. The second contradicted the honest-teammate contract above ("when the result is null, say that
plainly") and pushed every null towards selling the next variant.

- **Audit before the verdict, with a fixed checklist:** data alignment and time-zone offsets, lookahead, indexing,
  data type mismatches, silent `NaN` propagation, costs applied, and a placebo or random-entry control that behaves as
  expected. Report which checks were run and what each showed.
- **If the audit is clean, the null stands.** Say `NULL` (or `UNDERPOWERED`) plainly. Don't keep searching for a bug
  because the answer was disappointing.
- **Then decompose it, and say what's next, honestly.** Break it into parts as `research-protocol` describes (the
  owner's "a null gets decomposed" rule). If there's a structurally different angle on the same goal, propose it with
  its own odds stated as a guess, never as a way to soften the null.

---

## Git / workflow and pre-push checks

Moved to the root `CLAUDE.md` (2026-12-08), which is the only place these rules live now. That covers when to push to
`main`, cloud-session branches and PRs, and the pre-push guard. `node scripts/prepush_check.mjs` is still the fuller
check, and the rules it came with still hold:
- Never write a hand-kept copy of a registry into a test (derive it from the registry and assert the invariants for every row).
- Generated files must not depend on the machine: sort with a plain code-unit comparator, never rely on `fs.readdirSync` order.
- A test may only fail for a real defect. Staleness of a generated cache is a warning (the nightly `Info map refresh` workflow commits the fresh copy).

## Live deployment

> **The five HMM services default OFF (owner, 2026-09-16).** If you are looking
> at `RegimeV2/regime_bot_v2.py` sitting in `watching` on every pair and never
> trading, this is why — not a bug in the bot. `/api/hmm5m-v2` serves `{}` when
> `hmm5mV2` is off, which the bot reads as no-regime. `hmm1h` matters too and in
> the opposite direction: its E7 gate is skipped rather than enforced when the
> feed is empty, so **re-enable `hmm5mV2` and `hmm1h` together** (`SVC_HMM5M_V2=1
> SVC_HMM1H=1`) or the bot trades with one less safety gate. `hmm5m` off also
> silently disables the polarity-flip direction override and the VuManChu M5
> reads in the live level alerts. Full account: `RAILWAY_SERVICE_FLAGS.md` §5.1.

**Before adding a new background job**, read `MD files/RAILWAY_SERVICE_FLAGS.md`.
Everything periodic on Railway runs in ONE container — eight supervised bot
processes plus `server.js`'s 75 timers (48 jobs) — and every one is registered in
`js/serviceFlags.js` and started via `svcInterval(...)` / `start_bot ...` so it
can be switched off from the env. A bare `setInterval` in `server.js` is a job
nobody can turn off without a redeploy; `js/serviceFlags.test.mjs` fails on one.

Production runs on Railway at **https://macrofxmodel-production.up.railway.app**
— this is where `OANDA_KEY`/live OANDA and Yahoo Finance fetches actually work.
Sandboxed dev sessions get 403 from both (an egress policy on the sandbox, not a
data-availability issue — see `js/tradeLabDataSource.js`'s header for a worked
example), so anything that depends on live/recent data (a window past the R2
archive's last sync, a CDN-hosted chart lib, etc.) can only be verified for real
on this URL, not from here. When a task needs that check, ask the owner to
confirm the Railway deploy has picked up the latest `main` (Railway redeploys on
push, but there can be a lag) before treating a live-path test as conclusive.

### Live-vs-backtest parity is currently real, not assumed — keep it that way

`server.js`'s `_refreshVolatilityV2Plan`/`_volatilityV2PriceZone` (the live
Vote Atlas bot's actual trade-decision path) import and call the SAME
functions the backtest uses directly — `voteDecision`, `priceBarrierTrade`,
`buildLadder`, `forecastSigma`, `costForPair`, `rungLevelsForLadder` (all
aliased `_la*`/`_bt*` in server.js), not a reimplementation. Verified
2026-09-12: 98/98 real historical trades matched an independent recomputation
from scratch. This is a property of the CURRENT code, not a structural
guarantee — it silently breaks again the moment a future change edits one of
these functions' *callers* directly (e.g. "just tweak the price formula
inline in the plan producer real quick") instead of the shared module, or
adds a second, parallel implementation instead of importing the real one —
exactly the pattern that already cost real debugging time twice this project
(`fetchOandaM1Candles`'s un-chunked reimplementation of gap-fill logic; the
2026-08-30 config drift between the live bot and the validated backtest
values). **Before editing `voteDecision`/`priceBarrierTrade`/any function on
this list, or before writing new pricing/decision logic anywhere in the live
plan-producer path, stop and flag it to the owner as a parity risk** rather
than silently proceeding — a second implementation of the same logic is the
failure mode here, not a typo.

### Build: Dockerfile, not Nixpacks (2026-08-17)

This service builds from the root **`Dockerfile`** (`railway.json`'s
`build.builder` is `"DOCKERFILE"`), not Railway's Nixpacks/Railpack
auto-detection. Do not delete the `Dockerfile`, revert `railway.json`'s
builder back to `"nixpacks"`/`"RAILPACK"`, or add a `nixpacks.toml` —
Nixpacks silently built this repo as **Node-only** (it doesn't
auto-combine multiple self-detected providers when both `package.json`
and root `requirements.txt` are present), so every Python bot
(`RegimeV2`, `bot/main.py`, `Gold/main.py`, everything under `AnalogML/`,
`levelEngine/live_watch.py`, `SessionResearch`) silently never ran on
Railway — `python`/`python3` simply wasn't on PATH. An explicit
`nixpacks.toml` multi-provider fix was tried first and broke `npm ci`
outright (reverted in PR #1270); the Dockerfile replaced it with an
explicit, auditable build instead of another guess at Nixpacks config.

The Dockerfile installs Python from the **root** `requirements.txt` only
— verified sufficient for every Railway-launched script's actual
top-level imports (checked via AST parsing, not assumption). Per-directory
`requirements.txt` files are deliberately NOT installed:
`Gold/requirements.txt`'s `MetaTrader5` entry has no Linux wheel (Windows
DLL dependency), and every importer of it already guards with
`try/except ImportError` for a paper-mode fallback, so installing it
would only add a Linux-only build failure for zero runtime benefit. If a
bot's dependencies change, update the root `requirements.txt`, not a
per-directory one, or the Dockerfile won't pick it up.

The `apt-get install` line also includes **`python-is-python3`** —
without it, Debian's `python3`/`python3-pip` packages install fine but do
NOT create a bare `python` symlink, and `start.sh` launches every bot via
plain `python`, not `python3`. Don't remove this package unless every
`python` call in `start.sh`/the AnalogML loop scripts is also changed to
`python3` (there's no reason to — this is the standard Debian/Ubuntu
package for exactly this situation).

**Every deploy wipes local disk — anything a bot needs to survive a
redeploy must live in R2, not just local disk.** This bit AnalogML twice
in one day: first the trade log/state (already R2-backed, see
`motif_track.py`'s `load_log`/`save_log`/`save_state`), then
`refresh_m1.py`'s M1 parquet cache (`VolRangeForecaster/data/m1/`,
gitignored) — a fresh container had no local data to diff against, so
every redeploy silently re-triggered a full 5-year-per-pair OANDA
backfill (hours) instead of a normal incremental top-up. Fixed by
mirroring that cache to R2 too (`analogml/m1/{pair}_m1.parquet`, via the
shared `pylego/r2.py` brick — see its own docstring). If you add a new
bot that caches anything to local disk between runs, assume that cache is
gone on the next deploy unless you've explicitly R2-backed it the same
way.

**Resolved (was: "known, not-yet-fixed bug").** `server.js`'s
`_resolvePython()` (used by SessionResearch's native scheduling and the
vol-backtest routes) used to hardcode `/usr/local/bin/python3` and return it
unconditionally, because its `execFile(..., callback)` version check was async
and never awaited — so the "check" did nothing and every SessionResearch tick
failed with `spawn /usr/local/bin/python3 ENOENT` (Python installs via
`apt-get` at `/usr/bin/python3`, per the Dockerfile note above). It now uses
`execFileSync` and genuinely walks its candidate list
(`PYTHON_BIN` → `/usr/local/bin/python3` → `/usr/bin/python3` → … → bare
`python3`), so the second candidate resolves. Fixed in `8f36eeb`
(2026-09-11); this paragraph was stale until 2026-09-15. SessionResearch
really does run now: `/api/services` shows 8 clean runs, 0 errors, in a
7-hour window on 2026-09-19.
**But it is not the cost centre the code-read assumed.** Those 8 runs cost
3m54s of wall time — 0.9%, an order of magnitude below `fibAtlasPlan`,
`mveLog` and `volatilityV2Plan`. The measured ranking is
`RAILWAY_SERVICE_FLAGS.md` §4; treat any cost claim here that was reasoned
from cadence rather than read off the meter as superseded by it.
