# vwap-return-ten-markets — Does price come back to VWAP more often than chance after a deep stretch, on the ten markets never tested?

**Pre-registered 2026-12-23, before any outcome was computed.** No price history for these markets was present in the session that wrote this.

| | |
|---|---|
| ID / ledger ids | `vwap-return-ten-markets` (Q1, the return), `vwap-return-ten-markets-ny` (Q2, New York) |
| Branch | `claude/youthful-euler-flaq2o` |
| Register row | `plans/RESEARCH_REGISTER.md` → `vwap-return-ten-markets` |
| Data | OANDA M1 mid with tick volume, 2016-01-01 → 2026-08-21 (the lockbox cut), first and last session per market printed |
| Seed | `20261223` |
| Uncertainty | session block bootstrap, 20-session blocks, B = 2000 |
| Scripts / outputs | `scripts/vwap-return-ten-markets/` → `analysis/output/vwap-return-ten-markets/` |
| Harness | own script: the outcome is a touch of a moving line inside the day, which `runStudy.mjs` does not measure |

## 1. The claim

`MD files/GOLD_VWAP_FIXED_SIGMA_FINDINGS.md` §7: a stretch of 2σ or more from session VWAP is back at VWAP within 240 minutes far more often than a random walk (gold 34%, EURUSD 46.5%, GBPUSD 46.2%, USDJPY 47.8%, against 16%), and stretches made in New York hours come back least. Helix Live quotes this on air for those four markets and scans ten more.

## 2. Why it is not already settled

- §7 has no Evidence Book entry and covers four markets. Its 16% control is one synthetic series (constant volatility, 1,440 bars every day, no closes) used for every market. Its eligibility rule assumes a 24-hour day, so touches on days that close early had less than 240 minutes.
- `rubber-band-intraday` (null), `vwap-extension-fade` (null) and `fqt-vwap-fade` (null) are **trades** or forward returns. This measures whether price touches VWAP, which can happen because VWAP moves to price. It is not a re-run of them and cannot overturn them.
- `DailyOpenResearch` point 6 (unbanked) found NQ below a random-bar baseline within 60 minutes, with a σ that develops during the day and a different clock. So the expected sign on indices is not obvious.

## 3. Definitions, fixed in advance

- **Session**: UTC calendar day with at least 200 bars, as in §7 and in the live scanner. This departs from the London session on purpose: it is what is on air.
- **VWAP and σ**: `computeSessionVwap` and `sessionRmsFromVwap` unchanged. σ is the median RMS distance from VWAP of the prior 20 sessions (at least 10), fixed at the open.
- **Setup**: the first fresh touch, per session, side and band, of ±2σ and ±3σ, exactly as `fixedSigmaWalk` defines it (the bar before closed inside the band; levels use the previous bar's VWAP). Bands pooled, as in §7c.
- **Knowable when**: at the touch. σ uses prior sessions only and the band uses the prior bar.
- **Eligible**: the session's own last bar is at least 240 minutes after the touch. Dropped touches are counted and printed.
- **Outcome**: a bar's low (up side) or high (down side) reaches the previous bar's VWAP within 240 minutes of the touch, touch bar included.
- **Where highs and lows come from**: OANDA's own M1 mid candles. Missing minutes are not filled.
- **The control (one per market)**: the same market with the sign of every one-minute move flipped at random. Each bar's open, high, low and close are taken as log distances from the previous close; a coin decides whether the bar is mirrored. This keeps the market's volatility by time of day, its busy and quiet spells, its volumes and its closes, and removes only direction. σ, VWAP, touches and eligibility are recomputed on each copy. 20 copies.
- **Excess**: real return rate minus the mean of the 20 copies.
- **Instruments, reported separately**: AUDUSD, NZDUSD, USDCAD, USDCHF, WTI, NQ, SPX500, US30, US2000, DE30.
- **New York**: a touch at 13:00–21:59 UTC, the hours the on-air line uses.
- **Halves**: each market's sessions split at the middle session.

## 4. Hypotheses, expectation first

| # | Question | Expectation |
|---|---|---|
| Q1 | Per market: is the excess above zero and at least +5 points? | FX: yes, but smaller than the 30 points §7 implies, because its control was unrealistic. Indices and oil: unsure |
| Q2 | Per market: is the New York rate minus the rate at other hours lower than the same gap in the control? | Yes, but smaller than the raw gap, because later touches have a flatter VWAP |
| **THE GATE, per market, Q1** | all of: Holm-adjusted p < 0.05 over the ten; excess ≥ +5 points; excess above zero in both halves; the real rate above every one of the 20 copies | |
| **THE GATE, per market, Q2** | all of: Holm-adjusted p < 0.05 over the ten; gap at least 5 points lower than the control's; the same sign in both halves | |
| **THE FAMILY** | "deep stretches come back more than chance" may be said generally only if at least 8 of 10 pass Q1; otherwise only for the markets that pass, by name | |
| **THE MIRROR** | An excess of −5 points or lower with adjusted p < 0.05 is reported as "keeps going", with the same weight | |

**Ledger words.** `validated` if at least 8 of 10 pass. `null` if none passes and every market's interval excludes +5. `underpowered` otherwise if the failing markets' intervals include +5. Any other mix is `context`, with the per-market table and no general claim. Q2 the same.

## 5. Power

From gold's published touch counts (§1: ±2σ on 48% of sessions a side, ±3σ on 24%) over about 2,700 sessions: about 3,900 first touches, of which roughly 2,000 to 2,600 should be eligible. Effective n = n / 1.5 for touches sharing a session. `mdeProportion`, 80% power, α = 0.005 (the strictest Holm step).

| Cell | n | Base rate | MDE | Pass bar | Verdict |
|---|---|---|---|---|---|
| Q1, each market | 2,000 | 25% | 4.3 points | 5 | POWERED |
| Q1, each market | 2,000 | 35% | 4.8 points | 5 | POWERED, narrowly |
| Q1, a market with only 1,200 | 1,200 | 25% | 5.6 points | 5 | UNDERPOWERED: such a market can pass but its failure is not a null |
| Q2, each market | split sample | | about 7 to 9 points | 5 | UNDERPOWERED by design: a pass counts, a miss is `underpowered` |

The actual MDE per market is recomputed from the real n and printed beside its verdict.

## 6. Multiplicity

Twenty scored cells in two families of ten, Holm at 0.05 within each. Nothing else is scored. Descriptive only, no pass or fail: 2σ and 3σ apart, by year, median minutes to return, and the New York rate itself.

## 7. What this does NOT test

- **Not a trade.** Returning to VWAP is not profit: VWAP moves toward price, the target shrinks, and losers run. Three trade versions are banked null and stay null.
- Not direction, not cause, and not whether any single stretch comes back.
- The scanner works on five-minute bars and this uses one-minute bars, as §7 did.

## 7a. Checks that must pass before any market is scored

1. **Same engine**: on synthetic prices, the study's touches and return times equal `fixedSigmaWalk`'s, touch for touch.
2. **Finds nothing in nothing**: a driftless random walk with an uneven day gives an excess whose interval contains zero.
3. **Finds something real**: a series built to pull back to its VWAP gives a clearly positive excess.
4. **Flat control**: the 20 copies' spread is printed. If their standard deviation exceeds 2 points the market is reported as `underpowered`.

## 7b. The original four

Gold, EURUSD, GBPUSD and USDJPY are re-run the same way. They are not scored, since they generated the claim. They can only **demote**: if a market's excess is below +5 points or its interval includes zero, Helix Live stops comparing it with a random walk.

## 8. What each verdict changes

- **Pass**: Helix Live quotes that market's own rate beside its own control. `js/deskWatch.js` gets the same numbers and a real ledger id (it cites `vwap-return`, which does not exist).
- **Null**: Helix Live says "our study: this market comes back about as often as chance".
- **Keeps going**: Helix Live says so, with the numbers.
- **Underpowered**: the market keeps today's line, which claims nothing about returning.

---

## RESULTS

*Written to `analysis/output/vwap-return-ten-markets/RESULTS.md`.*
