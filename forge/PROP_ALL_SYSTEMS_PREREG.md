# prop-all-systems — run every banked system through the prop replica (FTMO 2-step, Goat 2-Step GOAT): which ones are worth a challenge fee, and how much of that is the system rather than the prop structure?

**Pre-registered 2026-12-14, before any prop simulation of these systems was computed.** Not blind on the inputs: every
system's own backtest verdict is banked (most are NULL or UNDERPOWERED). Their prop behaviour has never been computed,
except `overnight-hold-toolkit` and `portfolio-book-prop` (both CONTEXT), which are re-run here as reference rows.

| | |
|---|---|
| ID / ledger id | `prop-all-systems` (context; one entry for the screen) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `prop-all-systems` |
| Data | the stored trade lists of each system's banked study (no strategy is re-run, no price data fetched). Window = each study's own window (most end 2026-08-21) |
| Seed | `20261214` |
| Uncertainty | Monte Carlo, 5,000 paths per cell, block bootstrap of daily rows, block 5 (toolkit default). Edge: 95% stationary-bootstrap CI of the mean daily return (block 10, B = 2,000) |
| Scripts / outputs | `scripts/prop-all-systems/` → `analysis/output/prop-all-systems/` |
| Harness | own script. Phase rules: the existing replica `scripts/overnight-hold-toolkit/toolkit.py` logic, extended in `scripts/prop-all-systems/propsim.py` with the Goat rules and a funded stage matching C.OG's EV-modeler outputs |

## 1. The claim (required)

Owner, 2026-12-14: "Cog has a portfolio tool which we create exports for. And based on the backtest outcome he plays this
over rules from prop firms to see if even though a system may be bad, could it actually be good for EV payouts?" and
"I wanted to run every system we have ever built against it". C.OG's EV modeler (education/intake/cog/2026-11-16-ev-modeler-roi.md)
reports funded rate, P(any withdrawal), days to first withdrawal, payouts by week and EV per challenge bought.

## 2. Why it is not already settled (required)

`overnight-hold-toolkit` and `portfolio-book-prop` (CONTEXT) found that a **zero-edge copy** already has positive EV
against a ~0.54% fee on FTMO 2-step: capped loss (the fee) and paid-out gains. So "EV > 0" alone cannot pick a system.
No other system has been through the replica, and no Goat rules exist in it.

## 3. Definitions, fixed in advance (required)

**Systems (pass 1).** One headline arm per system, the arm its own study banked, honest fills, net of the study's costs.
Lookahead-flagged or no-cost arms are excluded from the ranking.

| System id | Source file | Result column | Notes |
|---|---|---|---|
| 16 backfill systems | `scripts/systems/backfill.mjs` adapters (`analysis/output/systems/<id>/trades.json`): daily-open-fib-retest, overnight-hold, portfolio-book, gamma-regime-trades, gamma-regime-trades-fx, short-vx-rule, rule-a-pre2020, range-edge-limit-fade, line-touch-limit-unseen, nq-forecast-target-ev, nq-continuation-execution, cog-setup-a, cog-setup-b, rates-residual-catchup, jordan-atr-band, jordan-atr-band-cont | R, maeR | as the adapters map them |
| portfolio-book-prop | `analysis/output/systems/portfolio-book-prop/trades.json` | R | reference |
| futures-qlike-p90-follow | `futures-qlike-trades/trades_abc.parquet`, part B | net (R) | VALIDATED in its study |
| futures-oc-tp-fade-p75 | `futures-oc-tp-fade/trades.parquet`, cell p75, skip False | net | primary cell |
| gold-night-range-breakout | `gold-night-range-breakout/trades_V0.csv` | R_honest | honest fill |
| oi-line-close-entry | `oi-line-close-entry/trades.parquet`, set real, shift 0, rule A | R (honest) | |
| gold-line-system-tick | `gold-line-system-base/a4_trades_tick.parquet` | R | real tick order (retired system) |
| jordan-line-F-{GOLD,NQ,EURUSD} | `jordan-line-system/trades_F_<SYM>.json` | R | one system, three markets pooled |
| noise-area-momentum-{NQ,ES} | `noise-area-momentum/trades_<SYM>.json` | net_bp_1x × lev_v3 | no stop: % of account (below) |
| analogml-pattern, analogml-motif | `AnalogML/data/{backtest,motif_backtest}_export.json` | r, mae_r | pattern params chosen on OOS (its file says so) |
| forge-gold-oos | `forge/out/gold_oos_trades.csv` | r | walk-forward OOS folds |

**Excluded from the ranking, listed separately:** vote-atlas, -v2, -earlyexit, -p90-fade, daily-open-vote (the vote
engine backtest carries the backtest-artifacts lookahead). In-flight studies (`line-system-portfolio-scan`, `-cfd-scan`)
are not included. **Pass 2** (own amendment, before its run): the systems with trade files that need a new adapter
(gold-band-fade-stop, trade-at-lines, ladder-per-line, level-context-engine, futures-exhaustion-vwap, futures-line-lab,
close-reversal-confirm, jordan-system-race, value-migration-nq, h4-trend-hold, river-stops, ys_long, dip_bias,
rules-book, Jordan education sets, OI bot backtest, VolRange backtest, residual/hedge daily books) and those needing a
regenerated trade dump.

**Daily rows.** Each trade's result as % of account = R × risk per trade. Trades are grouped by exit date (London);
a day's return is the sum, its worst point the sum of the trades' MAE (all assumed at their worst together:
conservative). Where MAE is missing it is min(0, result) (optimistic for winners; each system's row says whether MAE
was stored). Every weekday between the first and last trade date is a row; days without trades are 0. No-stop systems
(noise-area, overnight-hold) are scaled so their per-trade return SD equals that of a 1R trade at the same risk
setting (SD of R across the stop systems is ~1.1R; the scale is per-trade SD = 1.0 × risk).

**Sizes.** Risk per trade 0.1%, 0.25%, 0.5%, 1%, 2%. Each system is reported at every size; the ranking uses each
system's best size **with its twin at the same size**.

**Zero-edge twin.** The same daily rows with the mean daily return removed (MAE shifted by the same amount): same
shape, streaks and dips, no edge. Everything the twin earns is luck plus the prop structure.

**Firm rules** (100k account; fees as % of account are assumptions the owner can replace, EV is linear in the fee):

| | FTMO 2-step | Goat 2-Step GOAT |
|---|---|---|
| Targets | 10% then 5% | 8% then 6% |
| Daily loss | equity may not fall below the day's start − 5% of initial | below 96% of the day's start (higher of balance/equity at 5pm EST) |
| Max loss | 10% of initial, static | 10% of initial, static |
| Min days | 4 trading days per phase | 3 profitable days (≥ 0.5%) per phase |
| Time limit | none (cap 500 trading days per phase = timeout) | none (same cap) |
| Funded payout | every 10 trading days (14 calendar), 80% of profit, fee refunded with first payout | every 10 trading days, 80%, first two payouts capped at 6%, needs 4 profitable days (≥ 0.5%) since the last payout, daily profit above 4% removed |
| Funded risk guard | — | Goat Guard: a day whose worst point is ≤ −1% of initial is a trigger; split 80% → 60% → 40% → 20%, the 4th trigger closes the account |
| Fee (assumed) | 0.54% (€540) | 0.458% ($458 regular price) |

Funded stage: 12 months (252 trading days); a breach ends it; payouts reset the balance to the start.

**Outputs per system × firm × size:** funded %, median days to funded, P(any withdrawal), median days from funded to
first withdrawal, payout quantiles (P25/P50/P75) at funded weeks 4, 8, 12, 26, 52, EV per challenge bought
(= P(funded) × E[12-month payouts incl. refund] − fee), break-even fee, and the same for the twin.

## 4. Hypotheses, expectation first (required)

Expectation: most systems are NULL with costs, so most will sit at or below their twin; the structure alone will make
many twins EV-positive at these fees (as in October).

**THE GATE (per system, per firm), "pays from its edge":** at the system's best size,
(a) EV(system) − EV(twin) > 0, and (b) the 95% CI of the mean daily return excludes 0 on the high side, with
Holm correction across all ranked systems (the mean's p-value from the same bootstrap). Both required.
"Pays from the structure only" = EV(system) > 0 but the gate fails. "Doesn't pay" = EV(system) ≤ 0.

**THE MIRROR:** the twin of every system is the control; a planted-edge check (twin + 0.1R per trade on one system)
must lift the funded rate, or the simulator is broken.

## 5. Power (required)

The gate's leg (b) is each system's own edge test; its power is that study's power (most are UNDERPOWERED or NULL with
CIs that include 0). This screen cannot rescue an underpowered edge: it can only show what the prop rules make of it.
MC error on a funded rate: ±0.7pp at 5,000 paths.

## 6. Multiplicity (required)

About 30 ranked systems × 2 firms × 5 sizes. The gate uses Holm across systems on leg (b). Choosing the best of 5 sizes
inflates EV slightly; the twin is taken at the same size, so the gap is less affected. This is a **screen**: anything
that clears the gate gets its own confirmation prereg before any challenge is bought on it.

## 7. What this does NOT test (required)

New strategies; whether the replica matches C.OG's real toolkit (still unchecked, card Q1 of the prop-ev agenda);
intraday ordering within a day beyond the summed MAE; news/weekend/holding rules; Goat Guard on floating loss across a
day (approximated by the day's worst point); fee price changes; FTMO scaling plans; correlated multiple accounts.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): each system is used over its own stored window, some past the lockbox cut; nothing is fitted here
**QA exemption:** UNDERPOWERED - a screen of banked systems; each system's edge power is its own study's, stated in §5

## 8. What each verdict changes (required)

Banked CONTEXT. A system that clears the gate goes to its own confirmation prereg (forward record or out-of-time) before
any money. A system that pays from the structure only tells us the fee/rules arithmetic, not the system: the owner can
still buy on it knowingly, as a bet on the structure. The ranked table and every system's toolkit CSV go on the site so
each can be checked in C.OG's real toolkit.

## Amendments

### A1 — 2026-12-14 — PRE-RESULTS (two systems smoke-tested: overnight-hold and cog-setup-a, to check the code ran; no other system computed)
Goat rules read from the firm's own pages (help.goatfundedtrader.com "What is Goat Guard?" and rewards.html, Dec 2026):
Goat Guard = combined floating loss of open positions reaching 1% of initial size; each trigger drops the split to
60%, 40%, 20%; the 4th closes the account; the same unchanged set of positions does not re-trigger (approximated here
as at most one trigger per day, from the day's worst point). Profit above the first two payouts' 6% cap is
**deducted from the account** (not kept): the simulator now resets the balance to the start on every payout. The 3%
processing fee on a final reward is not modelled. The firm rule is taken from the firm, not from the smoke-test output.


### A2 — 2026-12-14 — POST-HOC (results seen)
After the first full run, two checks on the top rows. (1) noise-area-momentum stored no MAE, so its daily-loss and Goat
Guard checks used min(0, result), which is optimistic. Its worst point while open is now computed from the study's own
minute bars (engine.trades entry/exit bars; lows for longs, highs for shorts; half the cost at entry). This can only
lower that system's numbers. (2) analogml-motif tops FTMO: its export uses `barrier_race` with optimistic same-bar ties
(target wins; the module's own docs put the overstatement at ~14% of total R), it has no banked VALIDATED entry
(`motif-regime-lookahead` is CONTEXT), and the live motif bot's 44 MT5 trades (cost-verification, Sep-Oct 2026) won
25% against a 40% break-even at 1.5R. It stays in the table, labelled; it cannot be called "pays from its edge" on
this evidence. Both changes describe or demote; neither promotes.

### A3 — 2026-12-14 — PRE-RESULTS for pass 2 (pass 1 results seen; no pass-2 prop simulation computed)
Owner, 2026-12-14: "Any other backtests feasible? Yield spread, atlas, regime etc etc" → "Do it". Pass 2 runs the
systems below through the same simulator, firms, sizes, twins, seed and gate as pass 1. Loaders:
`scripts/prop-all-systems/systems2.py`; run: `run.py --pass2` → `results_pass2.json`. Pass 1 calls are unchanged.

**Arm rule.** The arm the study itself names as primary or base. Where a study names none and every cell failed, the
study's best cell is run **labelled "favourable pick (best of N on the same data)"**; such a row can be described but
never called "pays from its edge" here (selection), it can only send a system to its own prereg.

| id | source | arm / filter | units |
|---|---|---|---|
| ys-long-yield-spread | `ys_long/trades.csv` | group original (six pairs), 1976-2026; worst point = lowest cumulative close-to-close while open (daily_flat.csv) | no-stop return |
| dip-bias-with | `dip_bias/trades.csv` | window all, bias with (primary) | R |
| cog-yield-dir-oos | `prop-all-systems/inputs/cog_yield_dir_oos.csv` (dumps/cog_yield_dir.py, asserts n 1521, mean −0.0333) | walk-forward OOS kept trades | R |
| rules-book | `rules-book-backtest/trades.csv` | three sleeves, net × w; in-sample by construction | no-stop return |
| gold-band-fade-A1 / -A2 | `gold-band-fade-stop/trades_F_A{1,2}_pess.parquet` | A1 primary; A2 favourable pick | R |
| trade-at-lines-follow-p75 | `trade-at-lines/trades.parquet` | pos 0, FOLLOW p75 (favourable pick, best of 9) | netR |
| ladder-per-line | `ladder-per-line/trades.parquet` | kind real | netR |
| futures-exhaustion-vwap | `futures-exhaustion-vwap/trades.parquet` | kind line, skip '' (baseline, every touch; overlapping) | R_fade |
| close-reversal-C2 | `close-reversal-confirm/trades/F_*.parquet` | line cup/cdn, traded, rule C2 (favourable pick of C1/C2); MAE proxy = adv60/stop_sig capped at 1 | n1 |
| value-migration-base / -best | `value-migration-nq/trades_net.csv.gz` | A/pull/r1 (base); D_/pull/trail (favourable pick, best of 24); mae_R | R |
| h4-trend-hold | `h4-trend-hold/evidence/trades.parquet` | HOLD; exit = date + nights weekdays; exploratory | r |
| river-stops | `river-stops/trades_primary.csv` | riverR, riverExit (never replayR) | R |
| jordan-vwap-session-reversion | `education/jordan_vwap_session_reversion_backtest/data/<pair>.trades.json` | 26 pairs pooled, plain pair files only; maeR | rMult |
| gold-line-system-jordan | `gold-line-system-jordan/equity.csv` | cumulative → daily R sums (no per-trade file) | R |
| oi-gamma-bot-backtest | `oi_research_book/data/results/bot_backtest_trades.csv` | outcome traded; exit date ≈ zone date + 1 + whole days of hold_bars | total_r |
| residual-pca-idx6 / -wide10 | `residual-pca-family/loop_{idx6,wide10}.csv` | daily net, days with P&L | no-stop daily |
| hedge-residual-MR / -MOM / -CARRY | `hedge-residual-system/daily.json` | daily, days with P&L | no-stop daily |
| g10-carry-A0 | `inputs/g10_carry_A0.csv` (dumps/g10_carry.py; asserts banked Sharpe 0.2374, 260 months) | A0 Case 1, monthly, booked on exit date | no-stop return |
| atlas-vote / -asia-fib / -monday-fib-honest | `atlas-books/gonogo/<sys>/*-votetrades.json` (atlas-books build.mjs --books gonogo) | vote margin ≥ 3, asia/monday ≥ 2; MAE = maePips/stopPips (mid) | rMultiple |
| jordan-race-S1 / -S2 | `jordan-system-race/trades/F_*.parquet` (re-run, futures only, no summarise) | QLIKE pick per sym × year (picks_F_S{1,2}.csv) | net |
| swing-book | `inputs/swing_trades_2023.json` (replay.mjs FXHL=1 TRADES=, 2023-01-02 → 2026-08-21, data re-fetched) | watch excluded; net σ = pnlSigma − 0.03 − financing 1.09%/yr; R = netσ × sigmaPct / stopPct | R |

**Regenerated dumps** (cog-yield-dir, g10 carry, atlas, Jordan race, swing book) are used only if they reproduce the
study's banked headline (count and mean within rounding; swing within the banked replay's trade count ±2% since its
public data is re-fetched at the latest vintage). A dump that does not reproduce is listed as not run, with its numbers.

**Not run, with reasons:** jordan-impulse-range (costs exceed the stop on many trades: median R −1.66, worst −1,596R,
so R is not a usable sizing unit); regime-picks-rule (the registered books chose FLAT at every refit: no trades);
bias-engine-backtest (inputs gone, a six-step rebuild with fresh central-bank vintages; 5/20-day calls overlap daily);
residual-fx8 (its forward record is unjudged until 2028-11-13 and its own note says no prop simulation before then);
VolRange backtest (stored CSVs have lookahead; the correct engine has no costs); jordan-impulse-4h-range-levels (not
lookahead-free); level-context-engine (touch events, not a system); futures-line-lab (run 04 duplicates
futures-exhaustion-vwap; others in-sample or no cost); hedge-finder-book (an overlay); OI bots live forward record
(source files gone). The old vote-atlas files stay excluded (lookahead); the honest gonogo book replaces them.

**Multiplicity.** Leg (b)'s Holm runs jointly over pass 1's 28 ranked systems and pass 2's, the stricter of the two;
the pass-2-only Holm is printed beside it. **Overlap note:** exhaustion-vwap (~28 trades a day) and close-reversal
(~80 a day) are run as their studies traded them (every touch); a daily sum of that many trades is not a sizing anyone
would use, so those rows describe the study, not a plan.

### A4 — 2026-12-15 — POST-HOC (pass-2 results seen): demote and describe only
All 29 pass-2 systems ran; every regenerated dump reproduced its banked headline (cog-yield-dir 1521 / −0.0333; g10 carry
Sharpe 0.2374 / 260 months; Jordan race S1 3752 / −0.011, S2 8519 / −0.101; swing replay 1359 trades = banked replay;
atlas vote 27,480 / −0.0599, asia 4,100 / −0.4142, monday 650 / −0.2712). Bug audit of the rows at the top of the tables:

- **rules-book** clears the gate mechanically (joint Holm p ≈ 0). **Demoted to "does not stand":** the book is exploratory
  and in-sample by construction (its rules were found on the same history), and two of its three sleeves (vix-beta-change,
  vix-second-derivative) were later deflated from validated for failing the 82-cell family Holm. A prop pass on it says
  nothing about a funded account.
- **gold-line-system-jordan** (FTMO EV +8.3%, gate not cleared, joint Holm p 0.61): **does not stand as a number.** Its
  study's own A1 decomposition puts the edge in same-minute poke-and-retouch fills (326 OOS trades +0.64R; later-minute
  fills +0.04R) that M1 bars cannot verify, the tick check found IS negative, and the result is tail-dependent. The honest
  tick version is pass 1's gold-line-system-tick.
- **ys-long-yield-spread** (joint Holm p 0.21): **does not stand.** `ys_long/trades.csv` is built on the GS2 lags that the
  2026-10-17 re-run traced as lookahead (point-in-time: Sharpe −0.05, PF 0.94; Evidence Book ys-long-confirm). No
  point-in-time per-trade file exists (the honest harness is a vol-targeted daily book 2003-14), so no substitute is run.
- **Favourable picks** (gold-band-fade-A2, trade-at-lines-follow-p75, close-reversal-C2, value-migration-best) stay
  descriptions under A3's arm rule.
- **Joint Holm over 57** leaves pass 1's noise-area-momentum-NQ pass unchanged (p ≈ 0).

## RESULTS
