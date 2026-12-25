# snr-state: can an asset's signal-and-noise state be known before the next window, and does it change what simple rules earn?

**Pre-registered 2026-12-25, before any real state was compared with a real next window.** Only scrambled prices were scored for sections 3 and 5.

| | |
|---|---|
| ID / ledger ids | `snr-state-path`, `snr-state-drivers`, `snr-state-rules` |
| Branch | `main` (laptop); this prereg is pushed to `research/snr-state` first, so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `snr-state` |
| Data | Main: seven USD majors, GOLD, NQ, SPX500, DE30, UK100, WTI, US 10-year. Held out: 20 FX crosses, US30, US2000, SILVER, COPPER. OANDA minutes 2016-10 → 2026-12-23 (ZN futures for the 10-year, 2015 on); daily closes from 2002 (USD majors), 2003 (NQ, SPX500), 2006 (GOLD), 2000 (10-year yield), 2016 (others). 2-year yields per currency 2001 → 2026-10 |
| Seed | `20261225` |
| Uncertainty | block bootstrap over dates, all markets on a date kept together; block 63 sessions (126 for the quarter), B = 2000. The larger of its SE and the scrambled-draw SD is used |
| Scripts / outputs | `scripts/snr-state/` → `analysis/output/snr-state/` |
| Harness | own scripts: a persistence question across markets, which `runStudy.mjs` does not handle |

## 1. The claim

Owner, 2026-12-25: "a signal and noise engine based on cog's education ... an engine which per asset know what snr regime its in". C.OG's lesson 1: SNR = signal
power / noise power; under 1 noise dominates, over 1 patterns are exploitable; it rises with holding period; it cannot be measured directly. So this tests stand-ins.
For the engine to be worth more than a description, today's state has to say something about the next window.

## 2. Why it is not already settled

- Hurst bench (unbanked): median correlation 0.03 with the next period's path efficiency, daily bars. Trend-quality filter (unbanked): Sharpe 0.16 vs 0.15. One estimator and one rule each; neither asks whether a state repeats.
- `tag-x-persistence` (null): variance ratio at volatility lines. `regime-picks-rule-*` (null / underpowered): intraday regimes choosing fade, follow or break.
- `spread-episodes-nq`, `nq-rates-residual-monitor`: driver coupling on the Nasdaq only.
- Not tested: a per-asset state at four horizons, driver R-squared as a regime across assets, its persistence, and rules split by it.

## 3. Definitions, fixed in advance

- **Session** 17:00 → 17:00 New York. **Horizons** h: day 1, week 5, month 21, quarter 63 sessions.
- **Path score** of a window: |net move| / sqrt(sum of squared steps), turned into 0..1 so that coin-toss directions give an even spread. Steps: 15 minutes (day), 60 minutes (week), one session (month, quarter). Over 2/3 = a clean window, under 1/3 = a noisy one.
  Squared and before the 0..1 step this is literally signal power over noise power, equal to 1 on average for a coin toss.
- **Path state** at the end of session t: the average score of every h-session window inside the last 63 sessions; clean / mixed / noisy = the thirds that coin-toss prices give (`cuts.json`).
- **Driver state** (month, quarter): R-squared of the asset's daily move on its drivers over the last 63 sessions; high ("clean"), mixed, low ("noisy") = the asset's own thirds so far (at least 500 sessions).
  Drivers: yield (own 2-year gap; US 2-year for commodities and US indices; own 2-year for DE30, UK100; Australia stands in for New Zealand, which has no source), the dollar (USD majors, without the pair itself), risk (S&P 500; for US indices the Baa credit spread). The 10-year has no yield driver.
- **Next window**: the h sessions after t, no overlap with the state.
- **persist** = chance the next window is clean (for drivers: R-squared in the asset's own top third) after a clean state, minus the same after a noisy state.
- **rule** = the trend rule (go with the last window's net move, hold the next window), in expected window moves, after a clean state minus after a noisy state. A fade is its mirror before costs.
- **Costs** (descriptive): median bid/ask spread per market plus OANDA financing, the 10-year left out.

**Changed before registering, on scrambled prices only:** the first draft read the path state from one window. A planted regime with a true ratio of 1 then showed a gap of only 3 to 4 points, so the state was changed to the 63-session average.

## 4. Hypotheses and gate

Two-sided. 12 scored cells: persist and rule × (path at four horizons, drivers at two). No expectation is stated.

**THE GATE**, all printed: (1) Holm p < 0.05 over 12; (2) |effect| ≥ the bar; (3) outside at least 95% of 40 scrambled draws; (4) same sign in both halves (cut 2021-12-01 for day and week, 2015-01-01 otherwise); (5) same sign pooled over the held-out markets.
Fail with the 95% interval inside ± the bar and MDE ≤ bar = `NULL`; otherwise `UNDERPOWERED`. The two cells marked blind in section 5 can never be `NULL`.
**THE MIRROR**: scrambled prices through the same code. Path: every step keeps its size, its direction is a coin toss shared by all markets. Drivers: whole days shuffled in one order for all markets, which keeps the link and destroys its timing.

## 5. Power (scrambled prices only)

MDE = 3.7 × SD (80% power at the Holm 12 level).

| Cell | persist: MDE / bar | planted regime shows / found | rule: MDE / bar |
|---|---|---|---|
| path day | 2.9 / 6 points | 12 points / 10 of 10 | 0.07 / 0.10 |
| path week | 6.1 / 7 | 10 points / 8 of 10 | 0.13 / 0.15 |
| path month | 7.4 / 10 | 2 points / 0 of 10: **blind** | 0.20 / 0.21 |
| path quarter | 9.8 / 10 | 1 point / 0 of 10: **blind** | 0.32 / 0.21: underpowered by design |
| drivers month | 6.7 / 7 | 9 points / 8 of 10 | 0.14 / 0.20 |
| drivers quarter | 10.2 / 11 | 12 points / 7 of 10 | 0.20 / 0.20 |

Planted regime, path: a drift worth one standard deviation per window (a true ratio of 1) in alternate years. Drivers: a quarter less unexplained movement in alternate years.
The day and week bars are about half and two-thirds of what a true ratio of 1 would show.
Code checks: 200 path windows and 200 R-squared windows recomputed the slow way, 0 differences; a changed future altered 0 earlier R-squared values; the two daily price stores agree on dates (correlation 1.00 at shift 0).

## 6. Multiplicity

Scored: 12 cells, Holm 0.05. **Descriptive, never a pass**: each market alone, the mixed state, trend and fade levels after costs in each state, the within-market version (each market's own average removed), cost share by horizon, the current state of each market.

## 7. What this does NOT test

The true ratio (that needs the true edge). Direction. Any entry, stop or position size. Other drivers, a driver's lead over price, states shorter or longer than 63 sessions, news.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02): a descriptive engine question, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **persist passes** → `state-horizon` is built for that part and horizon and shows how often the state carries over.
- **rule passes** → a trade test with costs is registered next; the engine alone still sizes nothing.
- **Null** → that part may only describe the past window, is labelled so, and stays out of every trading rule.
- **Underpowered** → shown as "not known", never as "no effect".

## Amendments

### A1 — 2026-12-25 — POST-HOC (results seen)
Independent audit faults, fixed and rerun with the scrambled draws. No verdict changed.
- Drivers: a day missing any input is now added to the next day instead of dropped, and gaps over 7 days are left out (main gaps moved from +31.7 / +39.9pp to +32.9 / +40.4pp).
- Four false session-open steps in the roll-adjusted ZN file set to zero (2016-09-12, 2022-12-13, 2023-04-17, 2023-06-14).
- Descriptive only: weekend financing on day holds, driver costs on the right scale, a true current-state table (`now.csv`).
- Not disclosed above: Swiss 2-year yields end 2025-07-31; AUDNZD uses the Australian yield alone, because the stand-in would cancel.
- Banked under five ids, not three, because verdict words differ by horizon.
