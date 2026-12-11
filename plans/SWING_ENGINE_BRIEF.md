# Swing engine — the owner's brief (READ THIS FIRST before any swing-bias work)

Source: the owner's opening message of the 2026-12-05 session, kept in full in `plans/SWING_ENGINE_BRIEF_SOURCE.txt`.
This file is the scope. Long chats get summarised and lose it; this file does not. Check every step against it.

## The owner's question (verbatim)

> How would you approach calculating asset bias so we could swing trades them from midnight london time. Leaving a
> trade is the bias flips so we should monitor bias over mutliple points in the day for shifting intraday data?
> ... Use knowledge on institutions and their trades plus the research paper in git too to help build a bias engine
> which is strong and can enter trades from london midnight, hold then trade price up or down

## Scope (do not shrink it)

- **Assets: ALL, not just FX.** 8 currencies / all 28 crosses; US, European, UK and Asian equity indices; gold, silver;
  WTI, copper; more as data allows.
- **Institutional flow:** rates & sovereign bonds → credit → FX → equity indices → options & vol. Measure coherence vs
  incoherence across assets.
- **Seven engines:** 1 macro & fair value · 2 capital flow, carry & momentum · 3 institutional positioning (COT, OI,
  options) · 4 price & market structure · 5 volatility & regime · 6 cross-asset transmission · 7 asset-specific
  (index composition/earnings, metals supply/demand). Each produces an expected-return forecast per asset and horizon.
- **Combination:** walk-forward weights, shrinkage, correlation adjustment (no double-counting US rates) → calibrated
  probability. Bands: <35% strong bearish, 35-45 weak bearish, 45-55 neutral, 55-65 weak bullish, >65 strong bullish.
  Apply coverage, uncertainty, liquidity, costs.
- **Two clocks:** A = swing thesis (5/10/20/40 sessions: macro, value, policy, positioning, allocation, multi-week
  momentum). B = intraday monitor (structure, futures flow, vol, cross-asset, releases) that confirms or invalidates
  the thesis, it does not reset it.
- **Midnight issue** 00:00 London with point-in-time inputs; reviews 06:00, 08:00, 12:00, 14:30-15:00, 18:00, 21:00
  plus event-driven.
- **Lifecycle:** confirmed / strengthening / weakening / invalidated (exit) / reversed (new thesis); hysteresis.
- **Output:** global opportunity ranking every midnight; terminal view per asset.
- **Validation:** Test 1 each engine alone at 1/5/10/20/40 days; Test 2 combination vs momentum alone, macro alone,
  existing desk bias, equal weight, regularised ensemble, coherence adjustment; Test 3 monitoring vs holding (held to
  horizon, daily monitoring, event monitoring, bias exits, structural exits, combined). Brier, log loss, calibration,
  hit vs base rate, net expectancy, Sharpe, drawdown, turnover, costs. Point-in-time, walk-forward, untouched
  confirmation periods.
- Owner preferences said later: validate on HISTORY (never "start capturing forward" instead); fit on recent years
  but confirm on older ones; answers short as Found / Need / Next.

## Checklist (update when a step lands)

| Item | FX | Indices | Metals | Oil/copper |
|---|---|---|---|---|
| Test 1 engines alone | done (`plans/SWING_ENGINE_EVIDENCE_MAP.md`) | done: nothing (`cross-asset-swing-test`) | done: dollar 20d → metals (CONTEXT) | done: breakevens, 3m rates (CONTEXT) |
| Test 2 blend | done: fails (`swing-blend-test2`) | done: fails | done: fails | done: fails |
| Test 3 monitoring vs hold | done: exit choice doesn't matter, FX shock entry holds (`swing-monitor-test3`) | done: underpowered | done: hold beats daily exits (CONTEXT) | done: underpowered; exits only cut losses |
| Commodity rules on held-out markets | n/a | n/a | done: dollar -> platinum VALIDATED (`commodity-rules-heldout`) | done: 3m rates -> Brent/natgas VALIDATED; breakevens underpowered |
| Engine 4 structure at swing horizons | not tested | not tested | not tested | not tested |
| Engine 7 asset-specific | n/a | not tested (no earnings history) | not tested | not tested |
| Europe/UK indices from midnight | n/a | blocked: no DAX/FTSE futures history here (laptop NT8) | | |
| CHF, NZD | not tested (no 2y history) | | | |
| Intraday Clock B reviews | ideas only (laptop M1 study awaiting owner) | | | |
| Thesis state + thesis exit (C.OG brief 2026-12-11) | built `core-swingbook-3`: thesis on every call, re-read nightly; exit is a SHADOW (test3 BIAS05 = this exit: no gain, metals worse) | n/a (watch-only) | same | same |
| Noise-threshold stop | done `swing-noise-stop` 2026-12-11: no threshold, UNDERPOWERED; 2.5σ stays | n/a | same (n 139, very wide) | same; holding on after adverse moves paid on 2010-19 (wider-stop question open) |
| Lifecycle states, ranking, terminal | built: `js/core/swingBook.js` + `swing-book.html` (all assets; midnight snapshot, forward book, 06/08/14:30/21 reviews, lifecycle new/confirmed/strengthening/weakening/faded/reversed, global ranking) | same | same | same |
| Net of costs vs long hold + random side | done `swing-book-net-bench` 2026-12-11: 2023-26 +0.059σ net = its long hold; UNDERPOWERED (2010-19 beat long, CI > 0) | watch-only: −0.15σ net, below long hold | +0.13σ net, below long hold +0.33 | −0.18σ net; UNDERPOWERED |

Owner, 2026-12-11 (on PR #1809): keep the thesis exit as a SHADOW (`RULES.thesisExit = 'shadow'`) until a new, properly
powered test on fresh data shows it helps; metals especially. Order from here: run `swing-noise-stop` on the laptop,
then decide per instrument on a measured stop (capped at 2.5σ), and only then any further exit or input changes.

**Follow-up (input hygiene, not started):** the FX slow vote (`slow`, the swing-bias pair score, U, weight 0.25) includes
carry, which tested NULL at 10-20 days (`macro-input-horizon-map-confirm` L-h10/L-h20). Decide whether to take carry out
of that vote or test the composite. Kept out of PR #1809 on purpose (owner: separate piece of work).

Owner, 2026-12-11 (after `swing-noise-stop`): the 0.5-4σ adverse zone is all noise for these entries, so the stop's only
job is disaster protection. (1) Live stop stays 2.5σ (ceiling) until a pre-registered held-out test shows a better number;
no MAE-percentile stops. (2) Thesis exit stays SHADOW. (3) A wider stop, or none, for energy (and maybe metals) only as
its own properly powered study; no live change on this result.

## Owner, 2026-12-06 (later the same day)

> This is meant to be a intraday swing trades system which can hold for multiple days, but want to to be more reactive
> than a 5 or 20day hold. I want the bias to be calculated daily and decisions make. So that is based on macro economic
> data and slow moving data for slower shifts the weekly is different data and daily is actual data which shifts faster
> and can drive bias

Read with the scope above: slow inputs (macro, weekly COT, 3-month rates) set the side; daily inputs (2y-gap shocks,
dollar, breakevens, price) move the bias each midnight; decisions daily. Test 3 (`swing-monitor-test3`) is the first
answer: on 2005-19 a daily-decided exit did not beat a fixed hold anywhere. Intraday reviews still untested (needs M1).
