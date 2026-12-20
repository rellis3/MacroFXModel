# clock-line-trade — does a fixed-clock trade at the Close+/Close- lines pay after costs, as C.OG's example rule or as one rule picked per market?

**Pre-registered 2026-12-20, before any outcome was computed.** Setup counts (how many days price sat beyond a line at a
clock time) were read for the power table; no trade outcome, drift or return was.

| | |
|---|---|
| ID / ledger id | `clock-line-trade-cog` (Q1), `clock-line-trade-pick` (Q2) |
| Branch | `claude/gracious-franklin-rtg5ib` |
| Register row | `plans/RESEARCH_REGISTER.md` → `clock-line-trade` |
| Data | EURUSD, GBPUSD, GOLD, NQ (cash CFD). 5-minute bars from 00:00 London with the daily-rebuilt QLIKE Close+/Close- lines, `analysis/output/vol-term-structure-surface/replay_levels/<I>_<Y>.json` (built from OANDA minute mids by `scripts/vol-term-structure/u1_levels.py`; each day's lines fitted only on the days before it). Window 2020-10-01 → 2026-08-21 (lockbox cut). The other 36 markets' bars are not in the repo and this cloud session has no R2 or OANDA access; the script takes them unchanged where the slim store exists (`VTS_SLIM_DIR`), as a separate later run |
| Seed | `20261220` |
| Uncertainty | date-clustered block bootstrap, block 20 sessions, B = 2000; pooled cells resample dates across markets together |
| Scripts / outputs | `scripts/clock-line-trade/` → `analysis/output/clock-line-trade/` |
| Harness | own script (`run.mjs`): the replay store's bar layout is not one the harnesses read |

## 1. The claim

Owner, 2026-12-20, with a rule set from C.OG's forecast terminal: "EUR/USD · New York Open. 1. At 15:00 UK time, if price
is above OC50 high, sell; if price is below OC50 low, buy, at the market. Otherwise there is no trade that day. 2. Stop-loss
0.5 of the day's OC50 distance from the entry. 3. Take-profit at 1.5 times the risk (1.5R). 4. A trade still open at 20:55
is closed at the market. 5. At most one trade a day. Each trade risks 0.5% of the balance." C.OG's own status for these
terminal examples: "currently just a thesis before costs" (`education/intake/cog/2026-12-20-platform-forecast-terminal-walkthrough.md`).

Owner's ask: look at what price does over the clock of the day on each market and see whether a similar trade, "slight
tweaks, on lines, time, direction", can be set per market.

Two claims, one family:
- **Q1** C.OG's rule as written pays after costs.
- **Q2** a rule of the same shape, with clock time, line and direction chosen per market on early data, pays after costs
  on later unseen data.

## 2. Why it is not already settled

Every banked test of these lines enters **at a touch** (`trade-at-lines`, `vol-line-touch-layers-map/-meta`,
`raw-line-touch-clock-hour`, `cog-setups-direction`, `ladder-per-line-oc-tp`, `regime-picks-rule-*`; register rows
`vol-line-payoff`, `vol-line-ride`, `vol-line-bracket`): all null or underpowered net of costs. This enters **once, at a
fixed clock time, conditional on where price already is**, which no entry tests (`evidence-check`, 2026-12-20: ADJACENT).
`exhaustion-schedule` (null) asked whether a far extreme is final and did not run a trade. A fixed-clock state trade
samples different days and different prices from a first-touch trade, so it is a new question, not a re-cut. Edge source
if it exists (lesson 4): intraday mean reversion in the New York afternoon after an over-extended European session
(fade), or intraday momentum (follow). Neither is assumed.

## 3. Definitions, fixed in advance

- **Bars.** `c[i]`, `h[i]`, `l[i]` are the close, high and low of 5-minute bar `i` (minutes `5i` to `5i+5` after 00:00
  London) as cumulative moves from the session open in 0.001% of the open. Highs and lows are real bar extremes from
  minute bars. A missing (null) bar is skipped, never read as zero.
- **Lines.** OC50 high = open × (1 + `cup_p50`), OC50 low = open × (1 − `cdn_p50`); p75 the same with `cup_p75` / `cdn_p75`.
- **Setup, cell (T, q, dir).** At clock time T, read `c[T/5 − 1]` (the price at T). Above the Close+ q line, or below the
  Close− q line: a setup. `fade` sells above / buys below; `follow` buys above / sells below. Otherwise no trade that day.
- **Entry.** At that same close (a market order at T). Nothing later than T is used.
- **Stop.** 0.5 × the breached side's **p50** distance (`cup_p50` above, `cdn_p50` below), for p50 and p75 cells alike. This is 1R.
- **Target.** 1.5R. **Time exit.** Close of the bar ending 20:55 (`c[250]`, or the last non-null bar before it).
- **Path.** Bars after the entry bar are scanned in order. A bar whose range holds both stop and target counts as the
  **stop** (honest, the headline). The target-first count is shown beside it. Stops fill at the stop price (no slippage: stated as a limit).
- **Outcome.** R per trade, net = gross − cost/stop, cost = `js/perLineStrategy.js` `PAIR_COST_PCT` round trip (EURUSD
  0.008%, GBPUSD 0.010%, GOLD 0.020%, NQ 0.008% of price), charged once. These are mid-price bars, so cost is a table,
  not each minute's bid/ask. Doubled cost is run as the stress.
- **Grid.** T ∈ 08:00, 09:00 … 18:00 London (11) × q ∈ p50, p75 (2) × dir ∈ fade, follow (2) = **44 cells a market**.
  Exits are C.OG's in every cell. Nothing else is varied.
- **Q1 cell.** T = 15:00, q = p50, fade, every market, whole window.
- **Q2 selection.** Discovery = 2020-10-01 → 2022-12-31. Per market, the cell with the highest net mean R among cells
  with ≥ 60 discovery trades (ties: earlier T, p50, fade). Frozen, then scored once on confirm = 2023-01-01 → 2026-08-21.
- **Controls**, each through the identical bracket and cost:
  - *coin-flip placebo*: the same days and clock, direction by fair coin, 2,000 draws. Its gross mean must sit near 0
    (lesson 27: exits are not an edge); the real cell is read against its 95th percentile.
  - *mirror*: the opposite direction of the same cell.
  - *shifted lines*: the same cell with line distances × 0.6 and × 1.4 (the stop stays the true 0.5 × p50). Descriptive:
    the claim is that the rule pays, not that the line is special.
  - *planted positive control* (lesson 1): 15% of the cell's directions replaced by the true sign of the move from T to
    20:55. The pipeline must show this above the placebo's 95th percentile, or no verdict is given.
  - *selection-aware placebo* (Q2): the whole select-then-confirm procedure rerun 500 times with every setup's direction
    a coin flip inside the grid; the real pooled confirm net is read against that distribution.
- **De-clustering.** One trade a market a day by construction.
- **Halves.** Each scored cell's own window split at its median trade date.

## 4. Hypotheses

No expectation is stated: the nearest evidence (touch trades) is null and this entry is untested.

| # | Question | Expectation |
|---|---|---|
| Q1 | C.OG's rule, four markets pooled, 2020-10 → 2026-08, net mean R > 0? | none stated |
| Q2 | Per-market picked rules, pooled confirm 2023-01 → 2026-08, net mean R > 0? | none stated |
| **THE GATE** (each of Q1, Q2) | **VALIDATED** only if all hold: (G1) pooled net mean R > 0 with one-sided bootstrap p < 0.05 after Holm over the two cells; (G2) net > 0 in both halves; (G3) pooled net above the coin-flip placebo's 95th percentile (Q2: also above the selection-aware placebo's 95th); (G4) net > 0 at doubled cost; (G5) net > 0 in at least 3 of 4 markets; (G6) the planted control is seen. | |
| **Otherwise** | **NULL** if the realised MDE (2.8 × bootstrap SE of the pooled net) ≤ 0.10R; **UNDERPOWERED** if it is larger. Every gate's pass or fail is printed. | |
| **THE MIRROR** | The follow version of Q1 (same cell, opposite direction), reported with the same statistics. Descriptive. | |

Per-market results under Q1 and Q2 are disaggregation: BH q = 0.10 with the chance baseline; a survivor is a candidate
for its own prereg, never a result.

**Pre-registered decomposition** (run whatever the verdict; descriptive, BH q = 0.10 within each table):
1. *Clock map*: all 44 cells a market on discovery and on confirm, net and gross, n. This is the "what does price do over
   the clock" picture. Not a result: 176 cells.
2. *Drift without a bracket*: mean move from T to 20:55 in units of the day's OC50 distance, by state (above p75, p50 to
   p75 above, inside, p50 to p75 below, below p75), per market and hour.
3. *Win rate against the driftless bar*: target-first share against the coin-flip placebo's share.
4. *By side* (sell above / buy below) and *by year*.

## 5. Power

Outcome SD is not known before the run; a 1R stop with a 1.5R target bounds R to [−1, +1.5], so SD ≈ 1.1 is assumed and
the realised bootstrap SE decides the verdict word (§4). Setup counts are real. Design effect 1.5 assumed for same-day
correlation across markets (EURUSD and GBPUSD move together). Pass bar: **+0.10R net a trade**, the smallest size worth
trading (about +7% a year at 0.5% risk and ~150 trades).

| Cell | Planned n | SD | Design effect | MDE (2.8 × SE) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| Q1 pooled | ~2,350 (EURUSD 628, GBPUSD 620, GOLD 644, NQ 460) | 1.1 | 1.5 | 0.078R | 0.10R | POWERED |
| Q1 one market | 460 to 644 | 1.1 | 1 | 0.12 to 0.14R | 0.10R | UNDERPOWERED (disaggregation only) |
| Q2 pooled, afternoon cells picked | ~1,500 | 1.1 | 1.5 | 0.097R | 0.10R | POWERED, barely |
| Q2 pooled, thin cells picked (60 discovery trades each) | ~400 | 1.1 | 1.5 | 0.19R | 0.10R | UNDERPOWERED |

Q2's power depends on which cells discovery picks. The realised MDE is printed and decides NULL against UNDERPOWERED.

## 6. Multiplicity

- **Scored cells: 2** (Q1 pooled, Q2 pooled). Holm at α = 0.05. One-sided bootstrap p = share of resampled means ≤ 0.
- Q2's search over 44 cells a market is paid for by the confirm window (opened once) and the selection-aware placebo.
- Disaggregation and decomposition tables: BH q = 0.10, chance baseline stated. 176 clock-map cells: about 9 would clear
  an uncorrected 5% bar by chance.
- Promotion to live money needs |t| ≥ 3 on the scored cell, or a forward record.

## 7. What this does NOT test

- The other 36 markets (no bars here). A pass or a null on four markets says nothing about them.
- C.OG's own lines: these are our QLIKE lines. `ladder-per-line-oc` and the reverse-engineering lesson put the two close;
  they are not identical.
- Real bid/ask at the entry minute, stop slippage, news gaps, swaps. The cost is a table on mid bars.
- Any other exit: stop and target are fixed at C.OG's. A different bracket is a different study.
- Whether the line itself matters (shifted lines are descriptive).
- Days after 2026-08-21.

## 8. What each verdict changes

- **VALIDATED** → ledger entries; next step is a frozen forward record (`research-protocol` step 7), not trading. The
  desk may say "validated in sample" only.
- **NULL** → ledger entries; the fixed-clock version joins the touch versions as not paying; C.OG's terminal examples
  stay "thesis before costs" in the intake note. The decomposition tables are listed for later preregs.
- **UNDERPOWERED** → say what would make it testable: the remaining 36 markets from the slim store (laptop or a session
  with R2 keys) widen the pooled sample about ninefold in count, less after cross-market correlation.

---

## Amendments

### A1 — 2026-12-20 — PRE-RESULTS
The planted positive control (§3) is applied to **coin-flip** directions, not to the cell's real directions: 15% of the
coin flips are replaced by the true sign of the move from T to 20:55, averaged over 200 draws, and that mean must sit
above the coin-flip placebo's 95th percentile. Applied to the real directions its level would depend on the answer under
test, so it could fail for a reason that is not a broken pipeline. No outcome had been computed.

### A2 — 2026-12-20 — POST-HOC (results seen)
The bug audit computed a "decide at T, fill at the close of the next bar" figure (data-rules item 4), which the script
does not print: Q1 pooled net -0.042R against the headline -0.063R. Reported as a sensitivity only; it changes no gate.

## RESULTS — run 2026-12-20

- `clock-line-trade-cog`: **NULL**. Net -0.063R [-0.119, -0.005], n 2,352, gross -0.002R, MDE 0.081R; coin-flip placebo net -0.038R.
- `clock-line-trade-pick`: **UNDERPOWERED**. Confirm net -0.081R [-0.168, +0.003], n 716, MDE 0.120R against the 0.10R bar.
- Bug audit clean. Full tables: `analysis/output/clock-line-trade/RESULTS.md`.
