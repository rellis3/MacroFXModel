# State engines on the core: spec

*2026-12-19. Status: phases 0 and 1 built 2026-12-21 in shadow (the contract, `state-risk`, and the consolidation engines `state-policy`, `state-liquidity`, `state-catalyst`, `state-vol`); everything else is still a proposal. Follows `plans/CORE_BRAIN_ARCHITECTURE.md` (the layers and rules) and
`cog/state-checklist.html` (the eleven states, drawn from the 13-lesson course in `education/QUANT_MACRO_COURSE_2026.md`).
Owner's ask: take us from where we are to a build where every system that uses this data reads the core's outputs.*

## 1. The goal, in one paragraph

Eleven questions about the market each get **one** engine on the core. Each engine prints a state (a word, a score, the
components behind it, its window and its as-of), saves it every day, and can be asked for any past day. The desk terminal,
Helix, the newsletter, the desk run, research and backtests all read that one output. Nothing else computes its own version.
An engine **describes**; it never forecasts. A state reaches a trading system only after its own pre-registered test.

**Done means:** (a) eleven engines registered on layer 3 with the contract in section 3; (b) each has a daily write-once
history, with a labelled backfill; (c) every reader in section 6 reads the engine and its old calculation is deleted;
(d) a guard test fails a push that computes one of these states outside its engine.

## 2. Where we are (measured 2026-12-19)

**The core is in good shape below the states.** Layer 0 has one service per outside source. The core has 26 built datasets
(`js/core/registry.js`: 16 adopted, 2 switching, 8 still in shadow). 66 older engines are wrapped like for like (`js/core/engines.js`). The catalogue
holds 705 routes on their layers.

**The states themselves are computed in several places.** This is the same problem the core fixed for central-bank pricing
(five or six calculations, 21bp apart), one level up:

| State | Where it is computed today |
|---|---|
| Risk appetite | core `risk-state`, `/api/risk-flags`, `/api/world-stress`, `/api/regime-board` (7 barometers), `/api/global-read` risk axis, `/api/state` banner, macro-regime `risk` pillar. `js/core/riskState.js` lists seven ways in its own header |
| Macro regime | core `macro-regime` (7 pillars), `js/crossAssetCore.js` `transitionLean()` (price-inferred), `js/statePlaybook.js` (7 frameworks), `/api/regime`, `/api/macro-regime-fx`, `/api/rates-regime` |
| Liquidity and funding | `js/stateLiquidity.js`, `js/netLiquidity.js`, `js/fundingRead.js`, `/api/liquidity-board`, core `tga`, macro-regime `plumbing` and `banking` pillars |
| Rates and curve | core `curve`, `js/curveBoardCore.js`, `js/yieldShapeRegimeCore.js`, `/api/rates-board`, `/api/term-premium`, macro-regime `rates` pillar |
| Volatility | core `vol-forecast`, `js/volStateVector.js`, `js/volStateEngine.js`, `/api/cvol`, `js/optionsSkew.js`, the OI modules |

Three documents already try to be "the state": `/api/state` (Market State Engine, `plans/MARKET_STATE_ENGINE_PLAN.md`),
core `macro-regime`, and `/api/regime-board`. They overlap and none is the single source for the others.

**Readers mostly do not read the core yet.**

| Reader | What it reads today |
|---|---|
| Desk terminal (`js/terminal/*.js`) | 219 distinct `/api/` routes, 9 of them `/api/core/*` |
| Helix (`js/helixBundle.js`, `js/helixRoutes.js`) | about 40 routes, 3 of them `/api/core/*` |
| Desk Pack (`js/deskPack.js`) | each feed once a day; mostly the engines' own routes |
| Python: `roe/`, `bot/utils/state_reader.py` | `GET /api/state` |
| Research and backtests | the feature store (`plans/FEATURE_MANIFEST.json`, 100 point-in-time features, laptop parquet) and committed files. **No state is in it**: every study that conditions on a regime builds its own label |

**There is no state history.** `/api/state` is live only (its sparks are 90 to 260 points). A backtest cannot ask "what was
the risk state on 2023-03-13 as known that evening". This is the largest single gap.

## 3. The contract every state engine follows

A state engine is a layer 3 core dataset. It follows every rule in `CORE_BRAIN_ARCHITECTURE.md` (envelope, quality rules,
build alongside then switch then delete, in-server calls by function). On top of that:

```
data: {
  state:      'risk-off',                 // one word from the engine's fixed list
  score:      -1.2,                       // optional, on the engine's stated scale
  components: [ { id, name, value, state, window, asOf, source, held } ],   // the sub points
  disagree:   [ ids ],                    // components pointing the other way from the headline
  changed:    { from, on },               // last change of the state word
  windows:    { percentile: '5y daily' }, // every percentile carries its lookback (course L12)
  evidence:   [ { id, verdict } ],        // Evidence Book entries that tested this state as a signal
  falsifier:  'what would make this read wrong',   // course Reading 2
  construction: 'macro-data' | 'market-prices' | 'mixed',
}
```

Rules, each one a lesson already paid for in this repo:

1. **Description only.** No field says what happens next. Expected reactions from the textbook stay in `statePlaybook`, labelled theory.
2. **Thresholds are frozen and dated** before any outcome is looked at (as `macro-regime` did on 2026-12-07). Changing one is a new `version`.
3. **Point-in-time.** A component uses only data published by its `asOf`. Publication lags come from the feature store's `_asofRules` (COT report + 3 days, vintages, close + 1h).
4. **A missing input is null with a reason**, never filled. The headline needs a stated minimum of components or it is withheld.
5. **Sign and unit in the name.** `us10y_minus_de10y_bp`, never `spread` (course Reading 1; the `DTWEXBGS` bug of 2026-12-17).
6. **One definition per word.** "Risk-off" means the engine's definition everywhere. A page that wants a different cut names it differently.
7. **Like for like first.** Where a state exists today, the engine starts as the existing maths moved unchanged and proved identical on production. Improvements come after, by owner decision.

## 4. The eleven engines: what exists, what is missing

Layer 3 keys. "Fold in" = existing code that becomes a component, unchanged. Effort: S = wrap and compose, M = some new components, L = new build with research.

| # | Engine key | Fold in | New components needed | Effort |
|---|---|---|---|---|
| 1 | `state-horizon` Signal against noise | `/api/autocorrelation`, core `market-stats`, fill-realism and cost studies | signal-to-noise band per horizon (takes an edge estimate as input, claims none); **tested 2026-12-25 (`snr-state`)**: the share of moves explained by yield, dollar and risk carries over (validated in sample), clean or choppy price does not at a day or week (null), so path is description only; **`driver-noise-threshold`**: no size of yield, dollar or risk move predicts the next 2 to 12 months (null), so no driver move is labelled a signal; **`market-drivers`**: a market's own driver (oil, copper, real yields, VIX) was not proven to improve any reading (underpowered; franc null), so all keep the same three; the left-over move is shown as arithmetic; **the drivers part is built (2026-12-26)**: `js/core/stateHorizon.js`, Macro > Markets & FX; cost drag per book; effective number of bets | L |
| 2 | `state-flow-chain` Capital flow chain | `js/flowChain.js`, `/api/state` tiers and "who moved first", `/api/lead-lag` | shock origin (the level today's move entered at); coherence (which level dissents). Lead claims stay out: `credit-leads-equities` and `move-leads-vix` are null | L |
| 3 | `state-policy` Policy and its pricing | core `cb-pricing`, core `cb-language`, core `yield-2y`, `/api/fed-path`, `/api/policy-rates` | policy gap (dots against the priced path); corridor position (effective rate against IORB and RRP) | S |
| 4 | `state-liquidity` Liquidity and funding | `js/stateLiquidity.js`, `js/netLiquidity.js`, `js/fundingRead.js`, core `tga`, `/api/xccy-basis`, `/api/liquidity-board` | none: this is consolidation. Net liquidity stays a condition (underpowered as a signal) | S |
| 5 | `state-rates` Rates and the curve | core `curve`, `curveBoardCore.shapeMove()`, `yieldShapeRegimeCore`, `/api/term-premium`, core `macro-series` (DFII10, T10YIE) | real against breakeven split of each move; forward-rate windows; DV01 per leg; rate-cycle "which markets are behaving" | M |
| 6 | `state-dollar` Dollar and FX regime | core `ccy-strength`, core `yield-2y`, `/api/carry-vol`, `/api/fx-factors`, `/api/commodity-fx`, `/api/tot-board` | dollar smile side (left, middle, right, with the course's exit condition as the falsifier); dominant driver per currency; slope difference per pair | M |
| 7 | `state-risk` Risk appetite | core `risk-state` (already the chosen definition), `/api/credit-board`, `/api/cvol` | stock-bond correlation sign: **built 2026-12-26** as a line beside the word (`data.stockBond`: growth fear, inflation fear and their reliefs), never inside the score; correlation band still to do. Retire the other six ways listed in `riskState.js` | S |
| 8 | `state-positioning` Flows and positioning | core `cot`, `js/cotState.js`, `js/positioningIntoEvent.js`, OANDA position book metrics | forced flow (month-end and quarter-end rebalance direction and size from month-to-date returns) | M |
| 9 | `state-regime` Macro regime | core `macro-regime` (7 pillars), `crossAssetCore.transitionLean()`, `/api/regime`, `/api/rates-regime` | both constructions side by side with a `construction` label and their disagreement; transition flag. "Which model family" waits for its own test | M |
| 10 | `state-catalyst` Surprise and the calendar | core `event-calendar`, core `surprise-z`, core `catalysts`, `/api/release-scenarios`, `/api/event-odds` | none: consolidation, plus the regime read attached from engine 9 | S |
| 11 | `state-vol` Volatility and options | core `vol-forecast`, `js/volStateVector.js`, `/api/cvol`, `js/optionsSkew.js`, core `oi`, `js/volDistribution.js` | the five lenses as one read per product with an agreement count. **Owner rule stands: no change to the vol work itself**; this engine only reads it | S |

Five are consolidation (3, 4, 7, 10, 11), four need some new components (5, 6, 8, 9), two are real new builds (1, 2).

`macro-regime` then becomes a reader: each pillar takes its score from the matching engine instead of its own inputs.
`/api/state` becomes the composer: its banner is the eleven headlines, and its sections link to the engines.
Until then the desk terminal draws the six built engines, one line each, in Macro > Markets & FX (`js/terminal/stateEnginesView.js`, 2026-12-26), plus the macro chain
(the State page's verdicts, `/api/state?part=chain`) until `state-flow-chain` is built. A new engine adds one
row to its `DEF` list. No combined score: agreement between engines is not shown to mean more (`coherence-conviction`, underpowered).

## 5. History: the part that makes backtests possible

1. **Daily save.** Each engine's envelope is saved write-once at one fixed time (proposal: 22:30 London, after the US close
   and the 21:00 currency snapshot) to R2 `core/state/<engine>/<date>.json`, with an index. This is the existing snapshot
   pattern (`desk_anchor_<date>`), applied to every state.
2. **Backfill.** Each engine is a pure function of dated inputs, so it is run over history from the feature store and the R2
   archive. Backfilled rows are marked `backfilled: true` with the code version, and kept apart from live rows in any record.
   A component with no point-in-time history is null in the backfill, never approximated.
3. **One table for research.** A nightly job writes `features/state_<engine>.parquet` (one row per day: state, score, each
   component) and registers it in `plans/FEATURE_MANIFEST.json` with asof rule `close+1h`. Studies load it through
   `js/harness/features.mjs` like any other feature, so the lookahead rules already enforced there apply.
4. **Routes.** `/api/core/state-<name>` (now), `?date=` (that day's saved copy), `/history?from=&to=`. Python reads through
   `pylego/core.py`.
5. **The lockbox holds.** State history inside the holdout is not exposed to research loaders (`data-rules`).

## 6. Moving the readers

One reader per push, numbers proved identical first, old code deleted after about two clean weeks (the existing checklist).

| Order | Reader | Change |
|---|---|---|
| 1 | `/api/state` and `state.html` | banner and layers read the engines; its own summarising code is deleted |
| 2 | core `macro-regime`, `/api/regime-board`, `/api/world-stress`, `/api/global-read` | read engines 7, 9, 4; their own risk and regime calculations retire |
| 3 | Desk terminal | each tab's state strip reads `/api/core/state-*`. Boards that show raw series keep their routes |
| 4 | Desk Pack, desk run | the pack carries the eleven envelopes as its first block ("global market first", the owner's order) |
| 5 | Helix, newsletter, Jarvis | the bundle carries the eleven envelopes; the fact check compares any state word in a script against them |
| 6 | Research and backtests | studies that condition on a regime load `state_<engine>` and name the engine version in the pre-registration |
| 7 | `roe/` | reads the engines instead of parsing `/api/state` |
| 8 | Trading systems | **no change by default.** A state becomes a filter or a sizing input only with a validated study behind it. `bot/utils/state_reader.py` reads the worker's own `/api/state` and is the live bot's path: not touched without the owner's explicit go |

## 7. Guards (so it cannot drift back)

- `js/core/stateWords.test.mjs`: the state words (risk-on, risk-off, goldilocks, bull steepener, ...) may be assigned only in
  an engine module. A new file that assigns one fails, the same way the route guard works.
- Every percentile field in a core envelope has a window, or the registry test fails.
- `js/liveClaimGuard.test.mjs` already blocks the two null lead claims; add any state-as-signal wording a new null produces.
- The registry guard already fails an unregistered dataset or a dataset missing from the tracker.

## 8. Phases

| Phase | What | Exit test |
|---|---|---|
| 0 | The contract in `js/core/` (a `stateEnvelope()` helper, the daily save, the history route, the word guard). Pilot on `state-risk`, because the core already chose its definition | `state-risk` live, saved daily, identical to core `risk-state` on production for a week |
| 1 | The other four consolidation engines: policy, liquidity, catalyst, vol | each identical to the modules it folds in, on production |
| 2 | The four with new components: rates, dollar, positioning, regime. New components ship in shadow first | new components have a week of saved values and a written falsifier |
| 3 | Backfill and the feature-store tables | a spot check of 20 past dates per engine against the raw series; lookahead audit by the `bug-audit` agent |
| 4 | Reader moves, in the order of section 6 | each old calculation deleted; catalogue shrinks |
| 5 | The two new builds: horizon and flow chain. Each goes through `research-protocol` first: the component definitions are pre-registered, because "shock origin" and "signal-to-noise" can be defined many ways | pre-registration filed, verdict banked, engine built only on what stands |

Phases 0 to 2 are assembly of code that exists. Phase 3 is where backtests start to benefit. Phase 5 is research and has no date.

## 9. Decisions for the owner

1. **Eleven, or fewer?** Flows and positioning (8) could fold into risk appetite (7); credit could be its own engine.
2. **Risk definition.** The core chose `/api/risk-flags` as the alarm tier. Confirm that is the one definition, so the other six retire.
3. **Save time.** 22:30 London daily, or also a morning save (06:00, with the desk anchor) so the desk run is gradeable against what it saw?
4. **Regime construction.** Keep both (macro data and market prices) side by side, or choose one as the headline?
5. **The live bot's `/api/state` read.** Leave as is, or plan a move later?
6. **`/api/state`'s future.** Composer of the eleven (proposed), or retired in favour of the terminal?

## 10. What this does not do

- It does not make any state a signal. Of the states tested as direction signals so far, none passed at a swing horizon
  (`macro-regime` header; `credit-leads-equities`, `move-leads-vix` null; net liquidity and curve moves underpowered).
- It does not change the vol forecaster, the bias engines' frozen inputs, or the Signal Copier.
- It adds no new outside data source. Every component above is built from stores the repo already holds.
