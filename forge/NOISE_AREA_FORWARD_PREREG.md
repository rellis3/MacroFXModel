# noise-area-forward — forward paper record of noise-area momentum V3 on the NAS100 CFD at the live quoted spread

**Pre-registered 2026-12-20, before any V3 outcome after 2026-08-21 was computed.** The banked study, its validation
and `prop-all-systems` all stop at the 2026-08-21 lockbox; `noise-area-nq-oot` scored 2005-2015 only. Setup numbers
below (the banked series' rolling-window percentiles, today's quoted spread) come from data already banked or from
cost data, not from any scored day of this record.

| | |
|---|---|
| ID / ledger id | `noise-area-forward` (confirms: `noise-area-momentum`; follows `noise-area-nq-oot` NULL) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `noise-area-forward` (status FORWARD) |
| Owner go | 2026-12-20, "Yes" to a forward record on the CFD at the live spread |
| Data | OANDA NAS100_USD M1 with bid and ask (practice API, the same feed as the OOT study), cash session 09:30-16:00 New York. Seeded from the stored files to 2026-12-14, then fetched daily by the recorder. A day the laptop misses is fetched later from OANDA's history (bars are not lost) |
| Scored days | **2026-08-24 onward** (every cash session after the lockbox; days to 2026-12-18 are scored the first time the recorder runs, from history no one has scored) |
| Seed | `20261220` |
| Uncertainty | ISO-week-clustered bootstrap of daily net returns, B = 2,000 |
| Scripts / outputs | `scripts/noise-area-forward/record.py` (daily, laptop task "MacroFX noise-area forward", below-normal priority) → `analysis/output/noise-area-forward/` (`ledger.csv` one row a scored day, `summary.json`) |
| Harness | the banked engine `scripts/noise-area-momentum/engine.py` (`features`, `run_variant`), imported unchanged; the day builder is `noise-area-nq-oot`'s (control: reproduces the banked window at Sharpe 1.10 vs 1.15, daily corr 0.98) |

## 1. The claim

Noise-area momentum V3 (noise band + VWAP stop, decisions at :00/:30 from 10:00 ET, flat at 16:00, leverage
min(4, 0.02/σ14), lookback 14, band 1.0), frozen, makes money net of the CFD's real quoted spread on sessions it was
never built, chosen or tested on.

## 2. Why it is not already settled

Banked 2015-12 → 2026-08: net Sharpe 1.15, best of 91 tries (deflated 0.92). Out of time 2005-2015: NULL at the era's
costs, while the gross signal persisted (post-hoc, gross Sharpe 0.99). The only clean test left is days no one has seen,
at the cost a CFD trader pays now.

## 3. Definitions

- **Positions** from `run_variant(Z, F, "V3", cost=0, sized=True)`: the rule does not depend on cost.
- **Fills**: every change of position at a check bar crosses the quoted spread at that bar's close (buy at the ask,
  sell at the bid), and the 16:00 exit crosses it at the last bar. Daily cost = Σ |Δposition| × (ask − bid)/2 at those
  bars ÷ the day's open, × leverage. If a bar lacks bid/ask, the day's median quoted spread is used and the day flagged.
- **Daily net return** r_d = gross (mid to mid, as the engine) − that cost. No swap (flat by 16:00).
- Today's quoted cash-session spread (June-December 2026): median 1.1 points (0.37 bp), 90th percentile 1.3 points;
  the banked study charged 0.725 points. **FTMO's own spread is not measured here** (stated in §7).

## 4. Looks and THE GATE

Two looks only. Nothing is judged between them; the ledger is descriptive until then.

**Look 1 — at 252 scored days (expected about 2027-08) — a kill check only.**
- **NULL** if the mean r_d over the 252 days is **below −0.49 bp a day**: the 10th percentile of every rolling
  252-day mean of the banked V3 net series (2015-12-28 → 2026-08-21, 2,675 days; median 7.89, 5th pct −4.31). A year
  that bad happens in 1 of 10 banked years; it ends the record.
- Otherwise the record continues; no other verdict at look 1 (a year cannot confirm: see §5).

**Look 2 — at 756 scored days (expected about 2029-08) — the judgment.**
- **VALIDATED** if the week-bootstrap 95% CI of mean r_d is above 0 **and** net Sharpe > 0 in both halves.
- **NULL** if the bootstrap 95% upper bound of annualised net Sharpe is below **0.58** (half the banked 1.15).
- **UNDERPOWERED** otherwise.

**Printed every run, never gated:** cumulative net, Sharpe, mean cost per day vs the 0.725-point assumption, days
flagged for missing quotes, and a **virtual FTMO 2-step run** (100k, 10% then 5% targets, 5% daily and 10% total loss,
4 minimum days; daily P&L at the `prop-all-systems` toolkit scale for 1% risk; a new challenge starts the day after
each pass or fail): challenges passed / failed. It says what owning a challenge on this record would have done; it
does not judge the system.

## 5. Power

Banked per-day net mean 6.70 bp, SD 92.2 bp (Sharpe 1.15). One year (252 days) has a mean SE of ~5.8 bp, so a year
can only rule out a large shortfall, which is why look 1 is a kill check. At 756 days the SE of the annualised Sharpe is
~0.58, so the MDE (80% power) is ~1.6: **the record can only confirm if the true Sharpe is near or above the banked one**;
a true Sharpe of 0.7 would most likely end UNDERPOWERED. Said now so a slow answer is not a surprise.

## 6. Multiplicity

One rule, one instrument, two pre-set looks (the first can only kill).

## 7. What this does NOT test

FTMO's or any prop firm's spreads, fills or slippage (a bar-close fill at OANDA's quote, no slippage); NQ futures;
any re-tuned variant. If the owner wants FTMO's real quotes, an FTMO demo MT5 feed could be added later as a printed
second cost (amendment, before look 1).

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner go 2026-12-20: a forward record scores only days after the 2026-08-21 lockbox by design.

## 8. What each verdict changes

NULL at look 1 or 2 → noise-area is retired as a prop candidate. VALIDATED at look 2 → it may be called "confirmed
forward at OANDA spread", and a challenge becomes a bet on the system (FTMO's spread still to check). UNDERPOWERED →
described, no claim.

## Amendments

## RESULTS
