# ema9-vwap-20bar — RESULTS

**Verdict: UNDERPOWERED on Q1 (the gross tilt), powered NULL on Q2 (the same tilt after costs).**
Banked as `underpowered`, because that is the weaker of the two words and the one Q1's cell earns; Q2's NULL is stated
beside it rather than hidden behind it.

Pre-registration `forge/EMA9_VWAP_20BAR_PREREG.md`, committed and pushed as `a648a246d` **before** any outcome on the
scored markets was computed. Seed `20261216`. Run 2026-12-17T00:05Z on the laptop clone, at below-normal priority.

Scored window: **2016-01-04 → 2026-12-11**, DE30 and UK100 cash sessions, every session in the store, no sealed period
(registered QA exemption: owner rule "analysis shows all data", and neither market was used to build the cell).

## The one-line answer

The 20-bar direction cell **did not replicate at the size it was found at**. On NQ / SPX500 / DOW / RUT it measured
**+0.703 bp** per cross; on DE30 + UK100 the same cell measures **+0.075 bp [−0.242, +0.392]** over 18,401 crosses — a
confidence interval whose top sits **below** +0.703, from a design whose registered MDE (0.654 bp) could have seen an
effect that size. What the interval does *not* exclude is a tilt somewhere between zero and about **+0.39 bp**, which is
why Q1's word is UNDERPOWERED and not NULL. A tilt of +0.39 bp is less than half the 0.947 bp it costs to take it.

## Q1 and Q2, as registered

| Cell | n | estimate | 95% CI | bar | p (one-sided) | gate | verdict |
|---|---|---|---|---|---|---|---|
| **Q1** pooled **gross** bp per cross | 18,401 | **+0.075** | [−0.242, +0.392] | 0 | 0.312 | **2 of 7** | `underpowered` |
| **Q2** pooled **net** bp per cross, per-instrument costs | 18,401 | **−0.872** | [−1.190, −0.556] | 0 | 1.000 | **2 of 9** | `null` |

Holm over the two scored cells: neither p approaches 0.05, so the correction never binds.

Hit rate **48.88%** (below a coin), median cross **−0.357 bp**, mean round-trip cost **0.947 bp**, break-even cost
**0.075 bp** — costs would have to fall about **12.6×** before the measured tilt paid for itself.

### Which gate conditions failed

| # | Condition | Q1 |
|---|---|---|
| 1 | gross CI above zero | **FAIL** (lower bound −0.242) |
| 2 | above the shuffled-bar p95 | **FAIL** (+0.075 vs p95 +0.192; the real cell sits at the 75.8th percentile of 500 shuffles) |
| 3 | above the shifted-anchor p95 | **FAIL** (+0.075 vs p95 +0.204; **35.0th** percentile — the true VWAP anchor is *worse* than the average randomly shifted one, mean +0.089) |
| 4 | survives slot-demeaning | **FAIL** (demeaned +0.074, CI [−0.243, +0.391]) |
| 5 | both halves positive | PASS (+0.084 / +0.067) |
| 6 | both instruments positive | PASS (DE30 +0.018, UK100 +0.134) |
| 7 | majority of years positive | **FAIL** (5 of 11) |
| 8 | net CI above zero | **FAIL** (−1.190) |
| 9 | positive at 1.5× cost | **FAIL** (−1.345) |

Gate 3 is the same finding the ten-year run reported on the US markets, where the real anchor sat at the **4.4th**
percentile of shifted anchors. Twice now, on eight markets, a VWAP anchored where the rule says has done no better than
a VWAP anchored at an arbitrary minute of the session. That is the strongest single statement in this study: it is not
only that the tilt is too small to pay for, it is that the anchor the rule is built on carries no information we can find.

## Power, stated before and measured after

| | |
|---|---|
| Registered MDE (2.8 × SD / √(n·deff), SD from the unsigned 20-bar move) | **0.654 bp** |
| Realised bootstrap SE of the Q1 mean | 0.162 bp → an effect of **0.45 bp** would have been visible |
| In-sample effect this study set out to confirm | **+0.703 bp** |
| Control SD of the unsigned 20-bar move, DE30+UK100 | 18.76 bp (NQ reference: 30.15 bp) |
| Clustered CI width ÷ iid CI width | 0.86 |

The design did what it was registered to do: it could see +0.703 bp, and it did not see it. DE30 and UK100 move less
than NQ, so a tilt that is a fixed *share* of the day's range would scale down with volatility — the equivalent of
+0.703 bp on these quieter markets is 0.703 × (18.76 / 30.15) = **+0.437 bp**. The CI top of +0.392 excludes that too,
but only just, and that arithmetic is a comparison, not a rescue: it is reported because leaving it out would let the
raw +0.703 look like a cleaner exclusion than it is.

## Controls

| Control | Result | Reads as |
|---|---|---|
| C1 mirror (every signal reversed) | gross **−0.075** | exact negation — the arithmetic is sound and nothing leaks from the side variable |
| C2 random side, 500 draws | mean +0.001, sd 0.195, p95 +0.293; real at the **62.2nd** percentile | the cross's own side is not distinguishable from a coin at these entries |
| C3 shifted VWAP anchor, 500 draws | mean +0.089, sd 0.060, p95 +0.204; real at the **35.0th** percentile | the true anchor is below the average fake one |
| C4 shuffled bars, 500 draws | mean −0.001, sd 0.113, p95 +0.192; real at the **75.8th** percentile | the structure of the day adds nothing beyond noise |
| C5 always long, bar 10 open → close | gross +1.035 [−1.477, +3.608], net +0.087 | unlike the US decade (where always-long beat the rule outright), buy-and-hold on these two markets is indistinguishable from zero per session |
| C6 perfect foresight, same entries | gross **+17.006** [+16.56, +17.47], hit 99.4% | the entries do sit on real movement — 17 bp of it per cross — and the rule captures 0.4% of it |
| C7 slot-demeaned returns | drift share **+0.002 bp**; demeaned +0.074 | time-of-day drift explains essentially none of the +0.075; this control, new to this study, rules out the one confound the US run could not |

C6 is the number that frames the rest: there is 17 bp of movement available in the hour after each of these crosses.
The rule's direction harvests 0.075 of it.

## Descriptive cuts

**By instrument** (gross / net): DE30 +0.018 / −0.682 · UK100 +0.134 / −1.066.

**By half** (gross / net): first +0.084 / −0.862 · second +0.067 / −0.881.

**By year, gross:** 2016 −0.006 · 2017 +0.011 · 2018 −0.021 · 2019 −0.004 · 2020 **+0.749** · 2021 −0.022 ·
2022 −0.084 · 2023 +0.070 · 2024 +0.100 · 2025 **−0.821** · 2026 **+0.948**. Nine of the eleven years sit inside
±0.11 bp; the three that do not are 2020, 2025 and 2026, and they point in different directions.

**Variants** (gross / net, each scored once, none of them a scored cell):

| Variant | gross | net | net CI |
|---|---|---|---|
| V1 one position at a time | +0.261 | −0.687 | [−1.218, −0.121] |
| V2 TWAP instead of volume VWAP | +0.112 | −0.839 | [−1.137, −0.544] |
| V3 optimistic fill (signal bar's close) | +0.088 | −0.860 | [−1.176, −0.542] |
| V4 continuous EMA (no session reset) | +0.076 | −0.871 | [−1.192, −0.549] |
| V7 exit on the open of bar 21 | +0.083 | −0.864 | [−1.170, −0.553] |
| V5 costs × 1.5 | +0.075 | −1.345 | [−1.663, −1.030] |
| V8 costs × 3 | +0.075 | −2.766 | [−3.081, −2.449] |

V3 is worth one line: the optimistic fill, which has bitten this repo three times, is worth **+0.013 bp** here. The
honest fill was never what was holding this cell back.

## Secondary: the US markets on fresh time (reported, never scored)

The same cell on NQ + SPX500 + DOW + RUT over **2026-07-27 → 2026-12-11** — time the ten-year run had not seen, on the
markets the cell came from: 97 sessions each, 921 crosses, real volume, per-instrument costs.

gross **+1.554 bp [−0.251, +3.641]**, net +0.731, hit 52.2%, p 0.051.

It leans the same way as in sample. It is also 921 crosses: its own bootstrap SE implies an MDE near **2.8 bp**, four
times its point estimate, so it can neither confirm nor refute anything. It is here because it was registered to be
here, and it is descriptive only. Four and a half months of one correlated block of markets is not evidence.

## Where the bars and the prices come from

Owner's rule, 2026-12-13. 3-minute bars are built in `scripts/ema9-vwap-cross-3m/engine.py` from OANDA M1 mid OHLC in
`portfolioBacktest/cache/{de30,uk100}_m1.parquet`: a 3-minute bar's high is the max of its three M1 highs and its low
the min of its three M1 lows. **Nothing in this study reads a high or a low for a decision** — entry is the open of bar
t+1 and exit the close of bar t+20, both unconditional — but highs and lows do enter the *price*, through the VWAP's
OHLC4 typical price, which is the rule as the video states it. The weight is real traded volume: volume is present and
strictly positive on 100% of minutes in both stores (DE30 3,041,068 M1 rows, UK100 3,100,586), with no NaN, so there is
no fallback to a range proxy anywhere in the scored cell.

Session definitions are each market's own cash session, not a US clock pasted onto Europe: DE30 Xetra 09:00–17:30
Europe/Berlin, UK100 LSE 08:00–16:30 Europe/London, 170 three-minute bars each, complete sessions only (2,770 DE30 and
2,731 UK100 of the ten years; 2,791 distinct pooled session dates).

## Run audit

- **Regression check on the engine patch.** Adding the session table to `engine.rth_3m_bars` could have moved the banked
  US runs. It did not: NQ with the default `session="US"` to 2026-07-25 still builds **2,619 sessions and 6,630 crosses**,
  identical to the figures `ema9-vwap-cross-3m-oot` printed before the patch.
- **C1 returns the exact negation** of the scored cell (−0.075 against +0.075), so the side variable is not entering the
  return by any route other than its sign.
- **Lookahead.** Entry uses the open of the bar *after* the signal bar; the signal uses only closes up to and including
  the signal bar; the exit is a fixed bar count with no intrabar condition, so there is no trigger-bar close in any
  decision and no stop or target to resolve inside a bar.
- **Non-finite handling.** Sessions missing bars are dropped whole rather than carried forward; no scored session has a
  filled bar.
- **Overlaps.** The base cell allows overlapping holds (a cross can open while an earlier 20-bar hold is still running),
  as registered. V1 scores the one-at-a-time version and comes out higher (+0.261), not lower, so the overlap is not
  inflating the headline.

## Amendments

**2026-12-17, POST-HOC (results seen), descriptive only.** §8 enumerated "Q1's CI contains 0 **and** +0.70" as the
UNDERPOWERED case and "Q1 fails with the CI top below 0" as the NULL case. What actually happened is between them: the
CI contains 0 and **excludes** +0.70 (top +0.392). Under the repo's rule a cell whose CI contains its own bar of zero is
`underpowered`, so that is the word banked, with the exclusion of the in-sample effect size stated in the headline. This
amendment changes no pass mark and promotes nothing.

## Limits

- Two markets, one asset class, one region. The cell is now tested on six index markets and has not appeared on any.
- The 20-bar horizon is the one the US decomposition chose. No other horizon was run here, by design, so this study says
  nothing about whether some other hold length works — only that *this* cell does not carry to these markets.
- Costs are the repo's own round-trip estimates (DE30 0.70 bp, UK100 1.20 bp), not fills. The 2012–15 OANDA audit found
  realised spreads 1.5–3.7× those estimates on older data; if that holds, Q2's null is understated, not overstated.
- A tilt below about +0.39 bp gross remains possible on these markets and cannot be ruled out by any amount of index M1
  we have. Ruling it out would need futures M1 or a forward record, and it would not be worth trading if it were there.

## What this changes

- The decomposition candidate from `ema9-vwap-cross-3m-oot` is **spent**. It was the single part of that strategy that
  survived a decade, it was listed as a candidate and not a result, and on fresh markets it is not there at its found
  size. `plans/MISC_STUDIES.md` carries no reusable component out of this family now.
- The EMA9 × VWAP family closes for trading on all six markets. Any future look at it starts from a different mechanism,
  not from this cell.
- The shifted-anchor control has now said the same thing twice on eight markets, and that is reusable: **a session VWAP
  anchored at the open carries no more 20-bar directional information than a VWAP anchored at a random minute.** Any
  later study that leans on VWAP as an anchor rather than as a reference price should cite this before, not after.
