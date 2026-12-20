# MatFinOg vs our analysis: what the channel adds, supports, enhances or changes

Processed 2026-12-20, technical lane. All 17 long-form videos on `@matfinog` (the channel started 2025-05; the
839 Shorts were not processed). The 17 notes are in this folder; the playbook is [PLAYBOOK.md](PLAYBOOK.md). Each claim
was screened against the Evidence Book (`js/deskEvidence.js`), the register, `forge/` and `analysis/output/`.

**Bottom line:**
- Nothing here overturns a banked verdict.
- None of his numbers is a result by our standards: they are in-sample, mostly gross, with no CI, and some have the
  wrong benchmark.
- Several of his tests land where ours did, which is independent support for our nulls.
- Four questions are worth carding.
- Two of our method lessons now have a second source, so per the rule they become proposed skill edits.

## Changes: nothing banked

No claim contradicts a banked verdict. Two rows come close:

| His claim | Our record | Reading |
|---|---|---|
| The ORB rests on Gao et al. 2018 (the first half hour predicts the rest of the day) | `close-window-momentum` NULL: NQ −0.014 [−0.032, +0.004] on 2016–26 | Our data undercuts his *reason* for the rule, not the rule itself: his hold runs to 15:00 ET |
| Following gamma walls (continuation) beats fading them | `oi-line-close-entry`, `wall-dte-style-h3-fx`: following also failed against placebo lines | He uses a different book (NDX 0DTE) and has no placebo, so this doesn't overturn ours. It is carded below with the placebo |

## Supports (his result lands where ours did)

| His claim | Our record |
|---|---|
| Above or below the gamma flip carries no information ($0.56 over 18.8k trades); fading walls loses | `gamma-regime-trades` NULL; `oi-profile-lines-s1`, `oi-profile-gold-history-g1/g2` NULL |
| Hour-of-day bias doesn't survive out of sample (he says so on screen) | `raw-line-touch-clock-hour` NULL, `close-window-momentum(-trade)` NULL |
| ~70% of Nasdaq return comes overnight | `overnight-hold-nq` UNDERPOWERED (same direction); `overnight-hold-gold` (gross: +212% overnight vs +13% daytime) |
| The delta filter adds nothing to Fabio's ORB (only one of two halves) | `value-migration-nq-delta-proxy` NULL |
| SMC/ICT concepts are not strategies | `confluence-levels-trade` NULL (0 of 32 survive BH) |
| Turtle-style breakouts | `trend-following-fx` NULL; Strategy Lab Turtle 20/10 daily fails; his hourly NQ version is in-sample with no costs |
| ATR or equal-risk sizing steadies risk | `vol-target` VALIDATED (steadier risk). He claims more return too; `vol-managed-mm` shows no Sharpe gain, so **we disagree** on return |
| Monte Carlo on firm rules sets prop size; prop firms earn from failures | `portfolio-book-prop`, `prop-all-systems`, `overnight-hold-toolkit`; lessons #28/#29. His 39% pass rate has no zero-edge twin; ours pass 15–33% at zero edge |
| One of the systems he runs live is the noise-area strategy | `noise-area-momentum` UNDERPOWERED, our only system that beats its zero-edge twin |
| Market makers are not delta-neutral; inventory is skewed | Another reason the GEX sign is a weak proxy (`gex-split-book`) |

## Enhances (a refinement to something we have)

1. **Overnight drift after a red cash day, concentrated at the European open.** This is the queued, never-run experiment 2
   `overnight-prior-session` (`forge/OVERNIGHT_VOL_REGIME_PREREG.md` "Queue"). He gives it a mechanism (NY Fed SR 917,
   dealer inventory) and a testable shape: red-day nights carried nearly all his profit (628 nights, $137k of $141k).
   Our 20:00→14:30 UK hold has never been split by segment. Carded: `daily-bias` Q13.
2. **Equal-dollar-risk sizing on the ORB** raised his net/DD in both halves. It sizes on today's range width, so the gain may be a
   filter in disguise (narrow days earning more R). It needs splitting before it says anything about `vol-target`. Folded into `daily-bias` Q14.
3. **A strategy health gate** (switch off beyond the p99 drawdown band over the last n trades). This extends lesson #20 and
   `model-audits` Q6, and must be tested against always-on and a shuffled-order control. Carded: `prop-ev` Q5. Build: a health
   band on the copier page.
4. **Report the top-k trade share** (his flip rule: top 20 trades ≈ 90% of profit). New method lesson (WATCH).

## Adds (new questions, untested anywhere)

| Idea | Where | Data |
|---|---|---|
| The largest aggressor print per minute leads price for ~15–20 min, with a size ceiling (>200 NQ lots reverses) and better results in RTH and in the wick | `volume-footprints` Q8 | Can run now on 6E/6J Databento trades (aggressor-flagged, 2023-10 on); NQ would need a purchase |
| 0DTE flip-cross continuation (first cross, 50-min hold) against crosses of placebo lines | `gex-range` Q6 | Gated: needs intraday 0DTE chains |
| NY 30-min ORB on NQ, long only, against long 10:00→15:00 on the same days | `daily-bias` Q14 | NT8 NQ in repo |
| Rotating accounts after the day-loss cap; EOD vs intraday trailing drawdown | `prop-ev` Q6 | Replica streams in repo |
| Knowledge only: market-maker P&L split, sell-side risk limits, Cushing satellite reading (72% vs 58% persistence OOS), PEAD | `education/knowledge/` | — |

## Method: what changes in how we work (proposed, needs the owner)

- **#4 Name the edge source** now has QG plus MC (concept-vs-strategy, gold, overnight).
  **Proposed edit:** prereg §1 gets a line: "Edge source: skill / structural mispricing / risk premium; who is on the
  other side. A trader-playbook re-test with no counterparty is labelled observation only."
- **#20 Track forward records against the backtest band** now has QG plus MC (scale-500k, autopsy).
  **Proposed edit:** every FORWARD register row states its stop condition: drawdown beyond the block-bootstrap p95 at
  the current trade count, with a minimum n before it can fire.
- **New Disagree rows:**
  - platform backtests trusted as-is
  - every input treated as a knob
  - porting a failed rule across instruments
  - max-DD ratio as the decision metric
  - competition winners as evidence
  - a drift baseline for a two-sided rule
  - vol sizing as a return tool
- **New WATCH lessons:**
  - top-k trade share
  - what the filtered-out trades earned
  - split equal-R sizing into conditioning vs risk-shaping
  - ablation table for rules with 3+ conditions
  - drop spread-leg and roll prints before any trade-size statistic
