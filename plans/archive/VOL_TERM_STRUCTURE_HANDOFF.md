> **Archived 2026-12-31: history, not current guidance.** The plans audit (`plans/PLANS_AUDIT_2026-12-31.md`) found this plan out of date as a whole, and the owner approved moving it here ("1,2 archive"). What is true now: `plans/OWNER_DECISIONS.md`, the code and the generated maps (`PAGE_MAP.md`, `API_MAP.md`, `MODULE_MAP.md`, `DATA_MAP.md`).

# Vol term structure: handoff (2026-12-06)

Read this first, then `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` (§9, §29-§33) for the detail and numbers.
Owner-facing pages: `vol-term-structure.html` (status, results), `vol-line-odds.html` (replay of every touch),
`vol-layer-day.html` (how the layer is used through a day). Board: `analysis/output/research-board/board.json`.

## What we are doing

Building C.OG's **vol layer**: one layer in a several-layer structure that says **when** moves are due, **how big** they
should be, and whether a touch of a level **resolves or fizzles**. It is not a direction signal; C.OG: "an information
layer, no direction needed". His 29 Nov message and 3 Dec checklist (`education/cog-snippets.md` §16) are the spec:
vol from 1-5 min to 1-4 weeks, first derivative (speed), second derivative (how fast the speed changes), regimes,
pre-positioning before big moves, "positive returns without pricing a direction".

**The base** is the owner's QLIKE system: per-line daily-rebuilt QLIKE lines (CFD and futures), levels Open, Proj H/L
p50/75/90 (dynamic, as Vol Forecast v3 draws them), Close+/Close- p50/75/90. Every layer is tested **on top of** that
base and must beat it out of sample. The live export is never touched; layers stay removable.

**Method.** Walk-forward: 3-year calibration, 6-month test blocks from 2020-10, day bootstrap, both halves (split
2023-10-01) must agree. Core 4: EURUSD, GBPUSD, GOLD, NQ (plus NT8 futures for the level work).

## What has passed (as of 6 Dec)

| Layer | What it says | Strength |
|---|---|---|
| Big-move odds at levels and vol jumps (C1-C3, U1) | vol state raises the chance of a vol expansion at every level type, most at Proj H/L | solid, all instruments, CFD + futures |
| Regime size (A4, P1) | his ATR regime sets the day's size, by session | solid |
| Daily QLIKE rebuild (Q3) | fixes most of the calm-day miss | solid; now the base |
| Resolve vs fizzle (B1) | whether a touch runs further, not which way | pass |
| Intraday update from 14:00 (FE1) | today's error so far shrinks day-range error 7-25% | pass from 14:00 only |
| Implied vol (IV1) | VXN / GVZ / CME iv30 add +10-17 pp at 1-2 weeks | pass, but feeds are stale |
| Burst chance 15-120 min ahead (P2b, §31-32) | vol state lifts the odds of a burst; carried by the forecaster's expected-change inputs + level | pass 4/4 + **replicated 8/8 unseen markets** (§33); Holm survives; best as a quiet-window read (bottom tenth 1-2% vs 2-4%) |
| Vol peak within 30 min (D2c, §31) | second derivative tells a rising burst is about to peak | pass 4/4 + **replicated 7/8** (§33, DE30 k60 fails); Holm survives; top tenth peaks ~90% vs ~63%, mostly speed, curvature +0-0.7 pp |

## Where tests are weak and need more focus

1. **(Answered §33)** **Gains are small and not yet in trading terms.** P2b and D2c pass on log-loss, but nobody has shown how far the odds
   move (top-decile burst rate vs the ~6% base; peak rate vs ~63%). Until that exists we do not know if they are usable.
2. **(Answered §33: replicated on 8 unseen markets, Holm over round 2)** **Selection bias.** Round 2's winners were picked after seeing the core 4's whole history. D2c used every date, so
   no unseen period is left. The honest holdout is **other markets** (about 30 CFDs have M1 + QLIKE lines + forecast
   histories). No multiple-testing correction across round 2's 8 tests yet.
3. **(§35: holdout run, not confirmed 5/12; quiet end holds)** **No time holdout for P2b.** Its release input stops at the calendar end (2026-07-02), so Jul-Dec 2026 is unseen
   data waiting to be used once the calendar is extended (or the input dropped).
4. **Direction: nothing.** Every which-way test is at normal odds; the line odds "Engine direction" switch shows it
   (Proj H/L ~62% right comes from the line itself, normal odds get the same). The only lead is ~+1% at Proj H/L on
   gold and EURUSD, on forward watch. Do not spend more time on direction from vol unless a new mechanism appears.
5. **Manage-the-trade is untested as a rule.** D2c predicts peaks; whether exiting on it beats a fixed exit is unknown.
6. **"Positive returns without a direction" (C.OG's last open point) has one failed attempt.** S1 (bracket from the
   open to complete HL p50) lost, worst on calm days (first break often the wrong side). The configuration stage must
   start from that failure.
7. **Small or partial results we have accepted:** FE1 before 14:00 (~2%, not clear); J1 jump split helps NQ only;
   acceleration (A3) unstable; P2a triggers, P2c days-ahead, D2a/b/d all fail; SPX500 lead redundant (§32);
   R3 US-index calm-day fix fails and the calm layer hurts; NQ's time-of-day adjustment is "partly clock" around
   13:30 and the cash close (owner question: cash-hours-only NQ).
8. **(§34, 2026-12-07) Feeds:** Cboe to 12-04, EURUSD iv30 bridged (CME -> QuikStrike) to 12-04, NT8 NQ/GC/6E to 12-07
   (hole 3 Dec 18:11 UTC -> 4 Dec: owner reloads in NT8, then `refresh_feeds.py --only nt8`), weekly tool
   `scripts/vol-term-structure/refresh_feeds.py`. **Release calendar still ends 2026-07-02 for headline use:** the
   Nasdaq continuation failed the overlap rule (72% of minutes found, 79% class agreement) because it lacks the old
   Moderate tier. Its fetcher also stamps everything 1 h early under US DST (fixed-EST field read as NY time); corrected
   in `r34_calendar.py` only; fixing the fetcher is the owner's call.

## What to test next, in order

1. **§33 done 2026-12-06 (P2b 8/8, D2c 7/8):** A) deciles of burst chance and peak chance vs base, the slim P2b
   layer, Holm over round 2; B) build A1-A3 and rerun P2b slim + D2c on USDJPY, AUDUSD, USDCAD, EURGBP, GBPJPY,
   SPX500, DE30, UK100. Pass >= 6 of 8; <= 3 of 8 withdraws the layer.
2. **§34 feed refresh done 2026-12-07** (see weak point 8; calendar overlap failed the pre-set rule).
3. **§35 time holdout done 2026-12-07: not confirmed (5 of 12 pass; rule ≥ 9).** 11/12 lifts positive (mean +2.5% vs +2.9%
   in sample), indices pass, FX intervals too wide on ~108 days, gold mis-calibrated. Bottom decile (stand aside) holds on all 12.
   P2b stays research; rerun the same frozen fit at 2027-06.
4. **D2c as an exit rule** (vs fixed-time exit), on top of a simple size-based entry.
5. **Configuration stage:** "positive returns without a direction" using only layers that passed 1-4.
6. **Live shadow:** backfill the layers' daily log from 2020, then run live alongside (plumbing check, not the verdict;
   60 sessions cannot judge a 2-5% gain).

## Rules that apply (from CLAUDE.md and the owner)

- Brief in plain English before every run (what / why / rule / outcomes) and wait for the owner's go.
- Let the analysis direct; do not queue method questions for C.OG. I am project lead: set the order, report results.
- Push to main once per piece of work; guards first (`echo "x 0 refs/heads/main 0" | sh .githooks/pre-push`);
  never 00:00-00:45 London; never `--no-verify`; explicit `git add` paths.
- Research at below-normal priority; never start or lower bots; never blanket-kill python.
- Never write to R2 or production stores; never edit live calcs; layers on the base, never overwrite it.
- Update the research board (board.json) with every brief, run and verdict; update the pages when results land.
- Intrabar lookahead: no decision may use the trigger bar's close.

## Where the code is

`scripts/vol-term-structure/`: `common.py` (instruments, paths, DATA_END), `c1_calibration.py` (blocks, fit_pred,
ll_rows, features), `l1_horizons.py` (expected change), `u1_levels.py` (QLIKE levels), `a1_surface.py` /
`a2_seasonal.py` / `a3_state_vars.py` (the per-market build), `b1_resolution.py`, `b2_lead.py`, `p2_hazard.py`,
`p2_cross.py`, `p2_ablation.py`, `d2_curvature.py`, `d2_implied.py`, `iv1_implied.py`, `fe1_live_update.py`.
Run with `VTS_LINES=qlike`. Tables: `analysis/output/vol-term-structure-surface/tables/`; caches in `.../data/`
(gitignored). §33's 8 markets are in `REPL` in `common.py` (caches built; `r33_replicate.py`). To add a core market, extend `INSTRUMENTS` in `common.py` (file key + release currencies) and run A1-A3.
