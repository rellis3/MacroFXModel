# parabolic-fakeout — does a breakout fail more often after a parabolic move and crack?

**Stage 1 definitions registered 2026-12-27, before any event was counted and before any outcome was computed.**
Stage 1 is an event count only. No return, outcome or path after any breakout is computed in Stage 1. Stage 2 (hypotheses,
gate, mirror, placebo) is written as a PRE-RESULTS amendment to this file only after the owner's go, before any outcome.

| | |
|---|---|
| ID / ledger id | `parabolic-fakeout` |
| Branch | `main` (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` → `parabolic-fakeout` |
| Data | daily OHLC, 30 markets (section 3.1), from each source's first bar to **2026-08-20** (owner brief; one day inside the data-rules lockbox cut of 2026-08-21) |
| Seed | `20261227` |
| Uncertainty | Stage 1: none (counts). Power by the two-proportion formula (section 5). Stage 2: episode-cluster bootstrap, set in the amendment |
| Scripts / outputs | `scripts/parabolic-fakeout/` (`fetch.py`, `count.py`) → `analysis/output/parabolic-fakeout/` |
| Harness | own script: daily-bar event study, no existing harness fits |

## 1. Claim

Martin Luk (TraderLion, https://youtu.be/-XRflzsd2H0, from about 27m): after a parabolic run and a sharp reversal, price
builds a bullish-looking base, but the next breakout from it succeeds much less often than an ordinary breakout. His
evidence is hand-picked charts (gold 1980 and 2026, silver 2026, oil 2026, Bitcoin 2013, MSTR 2024, Tesla 2020, SanDisk
2026). Treated as a hypothesis.

## 2. Why this is not already settled

Evidence check 2026-12-27 (Book, register, forge/, analysis/output, unmerged branches via research_status.mjs): NOT TESTED.
Nearest entries: `roc-stall-50d-*` (stall after a strong run, 20/60-session returns; underpowered/null),
`roc-stall-trend-filter` (null; its matched-control design is the template here), `swing-leg-baserates` (exploratory: no
exhaustion size on stretched legs), `daily-band-fade` (null, daily extension fade). None defines a parabola plus a crack,
and none scores a later breakout's failure rate against ordinary breakouts.

## 3. Definitions (fixed before counting)

### 3.1 Markets and sources

One source per market, the longest clean daily OHLC reachable from the laptop (`fetch.py`):

- **OANDA v3, granularity D, mid, 17:00 New York close** (the live sigma bar; first bars 2002-05 for FX, 2003 for energy, grains and copper, 2005 for platinum and palladium, 2006-03 for gold and silver). CFDs, so no
  futures contract is spliced into the price. Gold, silver, platinum, palladium, copper, WTI, Brent, natural gas, corn,
  wheat, soybeans, sugar, EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD.
- **Yahoo daily (yfinance, unadjusted)**: cash indices S&P 500, Nasdaq 100, Dow, Russell 2000, DAX, FTSE 100, Nikkei 225,
  Hang Seng, ASX 200 (no roll; longer than OANDA); BTC and ETH (OANDA has no crypto). Crypto sessions are calendar days.
- A market's history starts at the first date from which at least 95% of bars over the next 250 have high > low (old
  Yahoo index rows with high = low = close are dropped). Bars with high < low, a non-positive price or a missing close are
  dropped and counted.
- Not available, recorded as dropped: gold before OANDA (the 1980 example; Stooq blocks scripts, FRED is close-only),
  Bitcoin 2013 (Yahoo starts 2014-09), single stocks (MSTR, Tesla, SanDisk; outside the 30-market brief).
- Roll check (section 3.7) is run on every market even though no source splices contracts.

### 3.2 Point-in-time quantities (all known at the close of the bar they are stamped on)

- `ADR%_t` = mean over the 20 sessions ending t of 100 × (high − low) / close.
- Daily EMA50 and EMA200 of closes (alpha 2/(n+1), seeded with the first close).
- Weekly bars: weeks ending Friday (crypto: Sunday); weekly close = the last daily close in the week. Weekly EMA9 of weekly
  closes, alpha 0.2, including the current week.
- **Stretch** of week w = 100 × (weekly close − weekly EMA9) / weekly EMA9, divided by `ADR%` on the week's last session.
- Warm-up: nothing is counted before a market has 250 sessions and 26 weeks of history.

### 3.3 Parabolic week, crack, episode

For each threshold k in {4, 6, 8} (6 is the primary, fixed now for Stage 2; 4 and 8 are sensitivity), separately:

- **Parabolic week**: stretch ≥ k.
- **Episode opens** at the first parabolic weekly close on a market with no open episode at that k.
- **Peak**: the highest daily close from the first session of the opening week to date; it moves with each new high.
- **Crack**: the first session t at or after the opening close with close_t < EMA50_t and t − peak session ≤ 20 sessions.
- **Expiry without crack**: the first session with t − peak session > 20 and no crack. The episode closes; it is counted as
  a parabolic episode with no crack.

### 3.4 The event (later breakout)

- After a crack on session c, the **event** is the first session t with c + 10 ≤ t ≤ c + 250 and close_t > the highest high
  of sessions t − 20 … t − 1. Breakouts in c + 1 … c + 9 are ignored.
- One event per episode. The episode closes at the event, or at c + 250 with no event. Parabolic weeks while an episode is
  open do not open a second one.

### 3.5 The control (ordinary breakout)

- Session t with close_t > the highest high of t − 20 … t − 1 (the same 20-day breakout), where no parabolic week (same k)
  closed in sessions t − 250 … t and no episode is open.
- De-clustered: no 20-day breakout close in the 10 sessions before t (a fresh breakout, as the event is at least 10 sessions
  after its crack), and at least 60 sessions (the Stage 2 outcome window) since the market's previous control, taken in
  date order.

### 3.6 Matching cells (counted in Stage 1, used in Stage 2)

- Asset class: metal, energy, ags, index, fx, crypto.
- Volatility regime: tercile of `ADR%_t` within the market's own trailing 500 sessions (rank known at t).
- Trend strength: (close_t − EMA200_t) / EMA200_t in ADR units, terciles cut on the pooled control distribution (a feature,
  not an outcome).
- A matched control shares class, vol tercile and trend tercile with the event.

### 3.7 Roll and gap check

Any session with |open_t − close_t−1| / close_t−1 > 3 × `ADR%_t−1`, or a close-to-close move > 6 × `ADR%_t−1`, is flagged.
Every parabolic week, crack and breakout whose session or week contains a flagged gap is listed. For the commodity CFDs the
flagged gaps are also tabulated by day of month, to show whether they cluster on roll dates. A count result that depends on
a flagged roll gap is reported with and without it.

### 3.8 Independent episodes

Related markets: precious (gold, silver, platinum, palladium), crude (WTI, Brent), grains (corn, wheat, soybeans), all
equity indices as one group, FX as one group, crypto (BTC, ETH); copper, natural gas and sugar alone. Two episodes in the same
group whose opening weeks are within 13 weeks of each other join one cluster (chained). The effective count is the number of
clusters. Controls cluster the same way: controls in the same group within 20 sessions of each other are one cluster.

## 4. Stage 1 report (and nothing else)

Per threshold: parabolic episodes, cracks, events; per market and per decade; clusters among events (the effective n);
controls and control clusters; events with at least 20 matched controls; every flagged gap touching an episode; the markets
and named examples dropped.

## 5. Power (computed from counts only)

Primary Stage 2 outcome (fixed now): failure = a close 2 ATR below the breakout close before a close 2 ATR above it, within 60
sessions. No failure rate is looked at in Stage 1, so the power uses p0 = 0.5, the worst case for variance and the value
for a driftless symmetric race. Minimum detectable difference, two-sided alpha 0.05, power 0.80:

MDE = (1.96 + 0.84) × sqrt(0.25 × (1/n_e + 1/n_c)), n_e = event clusters at k = 6, n_c = control clusters.

If the MDE is above 15 percentage points the Stage 1 report recommends stopping. The same figure is shown per half (each
half has about half the clusters), since Stage 2 requires the same sign in both halves.

## 6. Multiplicity

Stage 1 tests nothing. Stage 2 has one primary cell (k = 6); 4 and 8 are sensitivity only, and the secondary cells get Holm
(set in the amendment).

## 7. What this does NOT test

Stage 1 says nothing about whether such breakouts fail. Single stocks are out of scope. Intraday detail is ignored.

## 8. What each answer changes

Stage 1: enough independent episodes → owner decides on Stage 2; too few (MDE > 15 points) → recommend stopping, bank as
UNDERPOWERED on counts alone without computing any outcome.

## Amendments

(none yet)
