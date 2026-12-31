# Archive

Stale files and folders moved out of the active set (kept for history/reference). Nothing
live imports or runs these. The eight folders were moved on 2026-12-31 (owner: "yes move those 8 folders to archive");
references elsewhere in the repo now point at `archive/<folder>/`. Scripts inside them were written to run from the
repo root at their old place, so paths inside may need adjusting before one is run again.

| File | Was | Superseded by |
|---|---|---|
| `Range_Extension_Backtester_v5_2_ZSCORE.html` | manual export of an old z-score range backtester | `zscore-backtest.html` + `js/zscoreSpreadEngine.js` |
| `asia_range_backtest.py` | old EURUSD-only, deviation-based Asia backtest (pre-module era) | `asia-range-backtest.html` + `js/asiaRangeEngine.js` + `js/confluenceModules.js` |
| `todayv2.html.bak` | a full fork of `today.html`, uploaded via the GitHub web UI 2026-08-18 (`d674010`) and never linked from anywhere — not the Command Hub, not the Site Map, not `today.html` | `today.html` |
| `todayv2-iframe-shim.html` | the earlier V2 attempt: an iframe around `today.html` that restyled it from the outside, presentation only | `today.html` |
| `COG_oi_guide.html` | stray third-party "C.OG OI Dashboard" guide download that was sitting in `.claude/COG_OIdashboard/` | reference only — the repo's own OI work lives in `oi-dashboard.html` / `oi-zones.html` |
| `ForecasterOptimizer/` | numba Python port of the forecaster backtest for multi-pair config sweeps (June 2026) | the vol forecast work (`js/core`, `plans/README.md` Vol research) |
| `Zoo/` | docs-only shell of standalone strategy backtests (June 2026) | nothing; history only |
| `Chatgpt/` | saved ChatGPT research directions and the 20-document MacroFXModel spec (July 2026) | the current plans in `plans/README.md` |
| `TradingBot/` | OANDA paper version of the dynamic-anchor bot, an older duplicate of DynAnchorBot (June 2026) | nothing; only the Signal Copier trades (OWNER_DECISIONS 2026-12-03) |
| `Beta Idea/` | beta stochastic-control idea, README only (May 2026) | nothing; an idea, never built |
| `ContinuationBot/` | trend-continuation (buy the pullback) backtest (Aug 2026) | nothing; history only |
| `vmcResearch/` | VuManChu as a state / confluence layer study (Aug-Oct 2026); `ext/feasibility.py` holds the old spread table some preregs cite | Evidence Book verdicts; spreads now in the repo's cost tables |
| `safety/` | account risk gate and kill switch, step A1, never wired into a live bot (June 2026) | `pylego/risk_guard.py` |

## Why `todayv2.html.bak` keeps its `.bak` suffix

It is the one file here that was actively harmful rather than merely stale. Nothing
linked to it, so nobody ever opened it -- but it still matched `*.html`, so
search-and-replace sweeps aimed at `today.html` kept landing in it. Two such edits
are in its history (`7ff0582`, `2568273`), which left it looking maintained in git
log while it drifted ~4,500 lines behind the real page. The suffix takes it out of
that glob for good. Restoring it means renaming it back, deliberately.
