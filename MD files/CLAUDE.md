# MacroFXModel: strategy and research rules

**Not auto-loaded.** Read this before you write or review strategy, backtest or research code. Order of authority:
`plans/OWNER_DECISIONS.md`, then the root `CLAUDE.md`, then this file. Where they disagree, the higher one wins.

Cut on 2026-12-31 from 787 lines (owner: "yes cut the 787-line rules file down"), so that sessions stop choosing
between conflicting versions. Only rules still in force are here, each in one place. The full old text is
`plans/archive/RULES_FILE_FULL_2026-12-31.md` (history, never guidance). The environment variable table is now
`MD files/ENV_VARS.md`; the data map is `DATA_MAP.md` (generated); the module map is `MODULE_MAP.md` (generated; the old hand-kept brick registry is archived); the layered core is
`plans/CORE_BRAIN_ARCHITECTURE.md`. Taken out as retired: the Level/Vote Atlas pair checklist and live-parity notes
(those bots were deleted on 2026-12-06), the volatility-bot plan and COG band notes and the HMM service notes (bots
off, 2026-12-03), and the resolved `_resolvePython` history.

---

## The Lego Principle (non-negotiable)

Build by connecting shared pieces, never by writing a bespoke engine each time. The core-brain layers (root
`CLAUDE.md`) sit on top of this: a reader goes through the core when the core holds the data.

1. **Import, never copy.** Vol math, bands, the fill walker, the regime and day-type classifiers, metrics and the
   IS/OOS split live in shared modules. Two copies drift, and then the backtest and the live number disagree.
   Check `MODULE_MAP.md` (generated) before adding a module, so you import an existing brick; give a new module a header
   comment whose first sentence says what it does, because that sentence is its line in the map.
2. **One entry primitive, parameterised.** A trade is `{ band, action (fade|follow), entryType (limit|stop), exit }`
   through `simulateEntry` (`js/forecastCore.js`), not a new bespoke "leg" function per idea.
3. **Horizon-agnostic.** Daily, weekly and 20-day differ only by σ scale and window. Never hard-code daily.
4. **The brain is a selector, not more knobs.** New decision logic is a `score -> choice` selector proven out of
   sample. Adding tunable parameters is the overfitting path.
5. **Version, don't overwrite.** A new version is a new file, route and page beside the old one, which keeps running.
   `js/volBacktestM1Engine.js` (v1) runs in production: read-only.
6. **The vol math matches the live forecaster.** Changing it changes the forecaster; don't, unless that is the task.

## Backtest build discipline

- **Escalate in stages.** Prove the join is sane (row count, date range) before any P&L; get the zero-parameter
  version's raw numbers before the full metrics; statistics last. A polished tearsheet on a broken join is worse
  than none.
- **Start with the minimal-degrees-of-freedom version** (a bare sign rule). Every parameter added is overfit risk bought.
- **Say whether you are exploring or confirming.** A check run after the rule is fixed only confirms; it never stands
  in for out-of-sample validation.
- **No lookahead.** Inputs for window `i` use data before `i` only.
- **Costs on by default:** round-trip spread and commission, plus slippage on stop or breakout entries.
- **Match the trading frequency to the signal's real update cadence.** Don't hold a monthly number "live" against daily bars.
- **Parse visibly and correctly:** strip commas, pin date formats, handle BOM (`utf-8-sig`).
- **Never assume an intrabar target was hit on a daily bar.** Use M1 fills or mark to the window close.
- **Report the shape, not just Sharpe:** skew, excess kurtosis, VaR/CVaR (`js/metricsCore.js`), and read a
  monthly/yearly heatmap, above all the last 1 to 3 years on their own, before quoting a headline number.
- **Monte Carlo is not out-of-sample.** Resampling your own returns sets expectations; it is not robustness evidence.
- **Count what got dropped.** A race to target or stop that hasn't resolved by the walk's boundary must be priced
  (mark to the boundary), never filtered out: dropping it is lookahead. It faked a Sharpe of 5.36 once
  (`MD files/REFERENCE_ENGINE_PLAYBOOK.md` §6.7).
- **Residual diagnostics on any regression signal** (Durbin-Watson, Jarque-Bera, Breusch-Pagan) before trusting a p-value.

## How we talk about results

Ideas are judged by what they do on data they haven't seen. The result comes from the test, not from a prior opinion.

- **"Built", "works" and "has edge" are three claims.** Say which one you mean.
- **A method is not a strategy.** Meta-labeling, calibration or an ensemble only sizes or filters an edge that must
  already exist. Say so up front.
- **Name the benchmark.** Show the floor and the naive benchmark (base-rate Brier, buy-and-hold).
- **Pre-register both outcomes** with `MD files/PREREG_TEMPLATE.md`, including the minimum detectable effect and the
  multiplicity correction (`research-protocol` skill). A cell that can't reach its own pass bar is UNDERPOWERED, not NULL.
- **Disaggregate before declaring a null, but count the cells.** A few winners among 70 slices is what noise does.
- **In-sample or no-cost numbers are not results.** Never report one as a result.
- **Lead with what survived, without inflating it.** Don't bury a real positive, and don't sell a weak survivor.
- **Data limits beat fake productivity.** If it can't be tested honestly, say so and defer it.
- **Don't oversell the next idea to soften a null.** If the next test is a coin-flip, say "coin-flip".

## Working with the owner

The owner is a capable builder, not a trading expert, and asked for a teammate who tells the truth on the way in and out.

1. **Don't prejudge an idea.** No predicted outcome before the test. A gut read is labelled a guess.
2. **No selling words** ("promising", "worth pursuing", "real signal", "game-changer") without evidence. Interest in a
   method is never phrased as if the method has edge.
3. **Bring the knowledge.** Suggest known approaches and explain how desks think about them, as context for how to
   build and test, never as a verdict on the idea.
4. **Risk management matters as much as the entry:** diversification, vol-based sizing, cutting losers.
5. **Prefer proving one existing thing out of sample and forward over building new surface.**
6. **A teammate, not a salesman or a doomer.** Say green plainly when the evidence is there, and red plainly when it is null.

## Corrections and uncertainty

- **Project context beats your priors.** The repo, the data or the owner wins over training knowledge unless the data
  shows otherwise.
- **When corrected, check, then act.** If the correction holds, switch at once, without a long apology. If the data
  says it doesn't (a lookahead, a wrong unit), say so in one or two lines with the evidence and let the owner decide.
- **Ask when the choice changes the result; otherwise decide and say which.** Never write guessed fallback code that
  hides an ambiguity.
- **Reopening an old null needs a reason:** new data, a different mechanism, a fixed bug, another horizon or market.
  Register it as a new study.

## Before calling a null

- **Audit before the verdict with the fixed checklist** (the `bug-audit` agent, briefed with code and data only):
  alignment and time zones, lookahead, indexing, types, silent NaN, costs, and a placebo or random-entry control.
  Report what each check showed.
- **If the audit is clean, the null stands.** Say NULL or UNDERPOWERED plainly, and stop hunting for a bug.
- **Then decompose it** as `research-protocol` describes. A structurally different angle may be proposed with its odds
  labelled a guess, never to soften the null.

## House conventions

- **Backtest endpoints** use the async-job pattern: `POST /run` returns a `jobId`; `GET /status/:jobId` returns
  `running | done | error`. Copy an existing block (`/api/honest-forecast/*`).
- **Every backtest results card has 3 CSV exports**, one row per closed trade: `Date,Return %,MAE %` /
  `date,R,MAE (R)` / `Trade Date,PnL ($),Risk ($)`. MAE comes from the real intra-trade path, never from
  close-to-close. State the account size and the R definition beside the buttons. If R is a fixed % of equity, R
  and % Return are the same number: say so, or use a per-trade risk unit.
- **Pages and links.** The site opens on `desk-terminal.html` (since 2026-12-23). A new page goes in a menu in
  `js/commandHub.js`; give it a `<meta name="description">` so `PAGE_MAP.md` and the in-app Site Map pop-up describe it
  (both are generated by `scripts/build_site_maps.mjs`; never write a page list by hand). **Never use `hub.html`**, even
  when a request sounds like it: the owner has said so more than once. If it is unclear where a link goes, ask.
  Check an added link by opening the page.
- **Desk Terminal: every surface is registered (owner, 2026-11-13).** Every tab, link out, widget, strip and panel of
  `desk-terminal.html` has a row in `js/terminal/tabRegistry.js` (`mk(id, kind, label, group, HIDDEN, note)`) and
  `data-surface="<id>"` on its markup. A new `/api/` route that is a trade, a cost, internal or P&L goes in
  `VIEWER_DENY_PREFIXES` in `js/deskAccess.js`. Links to pages outside the desk go through `ownerLink(...)` or
  `ownerOnly(...)` (`js/terminal/links.js`). The tests fail until this is done.
- **The three rules for the desk login (owner, 2026-11-13): hide only (1) what reads as a trade instruction, (2)
  what costs money, (3) the owner's own tooling and real P&L. Everything else is shown.** `HIDDEN` is `null`,
  `'trade'`, `'cost'`, `'internal'` or `'pnl'`. A viewer reads a rating as a lean (bullish / bearish), never as
  long / short or buy / sell. Bump `SCHEMA` in the registry when the rules change.
- **Desk Terminal colours come from theme tokens** (`js/terminal/themes.js`; `themes.css` is generated by
  `node scripts/build_theme_css.mjs`). Never write a palette colour in the page or `js/terminal/*`: use `var(--up)`,
  or `themeColor('up')` where `var()` can't go, and redraw on `themechange`. Green and red mean direction, gold a
  grade, the accent "you can press this". `js/terminal/themeTokens.test.mjs` enforces it.
- **KV persistence is opt-in per key.** User-entered data that must survive a deploy goes in `_CF_EXACT` (`kv.js`).
  A key written through `/api/kv/set` must also be in `isAllowedKVKey`'s `EXACT` set and in `PERMANENT_KEYS` (both
  in `_worker.js`), or it silently expires after 48 hours. Check with `/api/kv-health`. Caches stay out, to protect
  the free-plan write quota.
- **Never regenerate a live dataset from a sandbox and write it back to R2.** OANDA gap-fill fails per chunk with a
  warning, and the result is saved with a fresh timestamp that makes stale data look current. Read-only R2 fetches are fine.
- **Adding an instrument:** register it in `js/instrumentRegistry.js` (a missing pip size silently walks in raw
  price units), re-run `scripts/gen_instruments_json.mjs` for `pylego/instruments.json`, backfill M1 with
  `scripts/fetch_m1_oanda.py` (read its header for the price schema; nothing seeds a new key automatically), and add
  it to `REFERENCE_ENGINE_PAIRS` in `server.js` for the nightly jobs. Confirm the nightly output exists for the new key.
- **Validate locally before committing:** `node --check` the engine and `server.js`, and unit-test the core on
  synthetic data.

## Tests

- Never write a hand-kept copy of a registry into a test: derive it from the registry and assert the invariants for every row.
- Generated files must not depend on the machine: sort with a plain code-unit comparator, never rely on `readdirSync` order.
- A test fails only for a real defect. A stale generated cache is a warning.
- Push rules, the pre-push guard and the overnight window are in the root `CLAUDE.md`.

## Live deployment

- Production is Railway: **https://macrofxmodel-production.up.railway.app**. OANDA and Yahoo work there; a sandbox
  gets 403 from both (egress policy, not a data fault). A live-data check is only conclusive on that URL, once your
  commit is the one running (`node scripts/check_live.mjs` waits for it).
- **Every background job is switchable.** Everything periodic runs in one container; each job is registered in
  `js/serviceFlags.js` and started with `svcInterval(...)` (a bot with `start_bot` in `start.sh`). A bare
  `setInterval` is a job nobody can turn off, and `js/serviceFlags.test.mjs` fails on one. Read
  `MD files/RAILWAY_SERVICE_FLAGS.md` before adding a job.
- **Build from the root `Dockerfile`** (`railway.json` builder `DOCKERFILE`). Don't switch back to Nixpacks or add
  `nixpacks.toml`: Nixpacks built the repo as Node-only and no Python bot ran. Python dependencies go in the root
  `requirements.txt` only. Keep `python-is-python3` in the `apt-get` line, because `start.sh` calls plain `python`.
- **Every deploy wipes local disk.** Anything a job needs across a redeploy lives in R2 (`pylego/r2.py`), or it is
  gone; a lost local M1 cache once re-triggered hours of OANDA backfill on every deploy.
