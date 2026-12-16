# ema9-vwap-cross-3m-oot — results

Prereg: `forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md`, committed in `5330fdff` on 2026-12-16, before any outcome on
this window was computed. Run 2026-12-16 on the laptop clone, seed 20261216, B = 2,000 date-clustered resamples,
500 placebo draws. Branch `main`. Ledger id: `ema9-vwap-cross-3m-oot`.
Scored window: **2016-01-04 → 2026-07-24**, every session of it before the 2026-08-21 lockbox cut.
Scripts: `scripts/ema9-vwap-cross-3m/{engine,core,study,run_oot,decompose_oot}.py`.

## Verdict: NULL — and this time the test had the power to say so

Ten years of index M1, **2,623 RTH session dates, 2016-01-04 → 2026-07-24**, NQ / SPX500 / DOW / RUT, with the
**real volume-weighted VWAP** the first run could not build (volume present and positive on 100% of 3-minute bars in
all four feeds). **25,732 trades.** The registered gate (§4c) needed seven things and got **none of them**.

| | |
|---|---|
| net | **−0.646 bp per trade** [−1.023, −0.253] |
| gross | **+0.034 bp per trade** |
| breakeven cost | **0.034 bp** round trip (the real cost is 0.68 bp, **20× that**) |
| win rate / median trade | 32.4% / −4.35 bp |
| per session | −1.58 bp |
| mean hold | 6.95 bars (≈ 21 min) |
| MDE | **0.528 bp/trade** — below the 0.68 bp round trip, so **POWERED** by the registered rule |

The CI lies entirely below the registered pass bar of zero, so by the protocol's rule the word is **NULL**, not
underpowered: everything **at or above −0.253 bp per trade** is excluded. The 95-session run could only exclude
edges of +0.58 bp/trade and larger; this one closes the gap the first prereg left open.

**The number that settles it is the gross one.** Before any cost, ten years and 25,732 trades give **+0.034 bp per
trade** — three hundredths of a basis point, or about 0.00034%. There is no edge for the spread to eat. The rule is
not a loser because trading is expensive; it is a coin flip that then pays a spread.

## Scored cell

| Cell | n | Estimate (net bp/trade) | 95% CI | MDE | Pass bar | Cell verdict |
|---|---|---|---|---|---|---|
| Pooled, volume VWAP, honest fill, cost ×1, ≤ 2026-07-25 | 25,732 | **−0.646** | [−1.023, −0.253] | 0.528 | > 0, CI above 0 | **NULL** (gate 0/7) |

Gate, as registered: (1) CI above zero **FAIL** · (2) above the C4 shuffled-bar p95 (−0.401) **FAIL** · (3) above the
C3 shifted-anchor p95 (−0.407) **FAIL** · (4) both halves positive **FAIL** (−0.585 / −0.704) · (5) ≥ 3 of 4
instruments positive **FAIL** (**0 of 4**) · (6) positive at 1.5× cost **FAIL** (−0.986) · (7) a majority of calendar
years positive **FAIL** (**1 of 11**). Conjunctive gate, so no Holm correction.

## Does the real volume VWAP change the answer? (prereg §4b)

**No, and it makes the rule slightly worse.** Base (volume) −0.646 vs V2 (the first run's equal-weighted TWAP VWAP)
−0.462: a difference of 0.18 bp, well inside the base cell's own CI width (0.77). Range-weighted (V7) −0.599 sits
between them. The first run's missing volume column was not what killed the rule — if anything the proxy flattered it.
The registered question is answered: the VWAP weighting does not matter to this result.

## Controls

| Control | Result | Reads as |
|---|---|---|
| C1 mirror (every signal reversed) | gross **−0.034** bp, net −0.714, win 63.8% | exactly −gross of the real rule: the accounting is symmetric, the loss is the spread, not a sign error. **Fading the cross is not a trade either** — there is no sign to flip |
| C2 random side, same entry bars and holds (500 draws) | mean **−0.683** bp, sd 0.134; real at the **60th** pctile | a random side pays precisely the spread, and the rule is indistinguishable from it on ten years |
| C3 shifted VWAP anchor, random bar in the first hour (500 draws) | mean −0.500, sd 0.059, p95 −0.407; real at the **4.4th** pctile | the true 09:30 anchor is not special — it is mildly **worse** than a late anchor (by 0.15 bp, ~2.5 placebo SD). Too small to trade (0.68 bp to cross the spread) and not a pass in reverse: C1 shows the mirror loses too |
| C4 within-session shuffled bars (500 draws) | mean −0.687, sd 0.168, p95 −0.401; real at the **60th** pctile | **the geometry null, now on a decade.** The rule earns the same on a path whose intraday structure has been destroyed as it does on the real one |
| C5 always-long benchmark (09:33 → 16:00) | **+0.755** bp net per session-trade [−2.736, +4.277], +0.73 bp/session | over this decade buy-and-hold **was** positive and the rule was not. The first run's "the rule lost less than the market" disappears the moment the window is not a selloff |
| C6 perfect foresight on the same entries/exits | **+12.50** bp net, 96.2% win | the engine prints money when money is there; the empty result is not a dead harness |

**Concentration and per-instrument gross.** Not one instrument has a gross edge worth a tick: NQ **+0.19** bp
(breakeven cost 0.19), SPX500 **+0.08**, DOW **−0.07**, RUT **−0.06**. The best of the four needs costs 3.5× lower
than OANDA's December-2026 spread to break even, before the early years' wider spreads (V8).

## Descriptive (not part of the verdict)

| | net bp/trade | gross bp/trade | n |
|---|---|---|---|
| NQ | −0.490 | +0.190 | 6,630 |
| SPX500 | −0.597 | +0.083 | 6,152 |
| DOW | −0.753 | −0.073 | 6,783 |
| RUT | −0.744 | −0.064 | 6,167 |
| first half (< 2021-04-16) | −0.585 | +0.095 | 12,626 |
| second half (≥ 2021-04-16) | −0.704 | −0.024 | 13,106 |

**By year** (net bp/trade): 2016 −0.80 · 2017 −0.94 · **2018 +0.30** [−0.96, +1.68] · 2019 −1.59 · 2020 −0.22 ·
2021 −0.67 · 2022 −0.83 · 2023 −0.92 · 2024 −0.28 · 2025 −0.07 · 2026 (to July) −1.60. **One** of eleven years is
positive and its CI contains zero. No year's CI excludes zero on the upside; three exclude zero on the downside.

**Variants**, all eight pre-listed in §6, none scored: V1 optimistic fill −0.642 (honest−optimistic = 0.004 bp, so
nothing lives inside the signal bar) · V2 TWAP VWAP −0.462 · **V3 wick exit −2.255** [−2.502, −1.997] · V4 EMA carried
across sessions −0.652 · V5 cost ×1.5 −0.986 · V6 zero cost **+0.034** · V7 range-weighted VWAP −0.599 · V8 cost ×3
−2.006.

**The clip's literal exit is the worst arm tested.** "If candle breaches the EMA nine, exit your position" read as a
wick touch (V3) gives −2.255 bp per trade on a 22.8% win rate — 3.5× the loss of the close-through reading used in
the base. Whichever way a viewer implements the sentence, it is worse than not trading.

## Bug audit

The eleven-check audit was run on the 95-session study (`analysis/output/ema9-vwap-cross-3m/AUDIT.json`, all clean)
against the **same** `engine.py` / `core.py` rule code this run uses. The banked 95-session run was re-run on the
laptop after the bootstrap was vectorised: **every number in its `results.json` reproduces** (the only field that
moved is the prereg's abbreviated sha, 8 → 9 characters on this clone), and all 1,055 trades match row for row —
29 of them differ in the last bit of the float (max 1.4e-14 bp, 4.5e-16 relative), which is the cloud and the laptop
rounding differently, not a different calculation. The checks that are specific to this run:

1. **Volume.** 100% of 3-minute bars in all four feeds have volume > 0; no NaN. Mean volume per 3-minute bar:
   NQ 1,430, DOW 556, RUT 483, SPX500 303 (broker tick counts, not exchange volume — §7).
2. **Coverage, printed before any scoring.** NQ 2,619 sessions, SPX500 2,299, DOW 2,620, RUT 2,618, all
   2016-01-04 → 2026-07-24 from stores holding 3.4–3.8M M1 rows each. SPX500 is 320 sessions short of the others
   (incomplete RTH days are dropped, not filled), which is why the pooled date count is 2,623 and not 2,619.
3. **Window.** Last scored session 2026-07-24, before the first run's 2026-07-27 open and before the 2026-08-21
   lockbox cut: out of time for the rule, inside no lockbox layer.
4. **Mirror identity.** C1 gross = −0.034 = −(base gross) to the last digit printed.
5. **Cost arithmetic.** V6 gross +0.034, base net −0.646; the difference is 0.680 exactly, once per round trip.

## Decomposition on the long sample (`decomposition.json`, prereg §8)

§8 registered that a null here is decomposed on the ten-year sample, "to see whether any part survives length". The
same three parts as the first run, same horizons, same seed, 20 full shuffled passes, 25,732 crosses.

### P1 — the direction call, gross, no cost

| Horizon | Gross bp | 95% CI | Hit rate | 20 shuffled passes | Real vs shuffled |
|---|---|---|---|---|---|
| 5 bars (15 min) | +0.057 | [−0.223, +0.351] | 49.5% | mean −0.006, sd 0.126 | 80th pctile |
| 10 bars (30 min) | +0.248 | [−0.140, +0.623] | 50.3% | mean −0.003, sd 0.143 | above all 20 |
| **20 bars (60 min)** | **+0.703** | **[+0.184, +1.222]** | 50.5% | mean −0.019, sd 0.173 | **above all 20** |
| 40 bars (2 h) | +0.440 | [−0.199, +1.067] | 49.7% | mean −0.043, sd 0.131 | above all 20 |
| to the 16:00 close | +0.528 | [−0.160, +1.253] | 49.6% | mean −0.025, sd 0.098 | above all 20 |

**One part survives length, and it is the one the first run flagged.** At 20 bars the cross's direction is worth
**+0.70 bp gross per cross** with a CI that **excludes zero** (the 95-session version was +1.00 [−0.58, +2.79], the
same sign and size with four times the width), and it sits above all 20 shuffled passes. Five horizons were tested,
so at the registered BH q = 0.10 the bar for the best of five is 0.02; the implied p is ≈ 0.008, which clears it.

What that is, stated exactly: **a real but tiny directional tilt in the hour after the cross, which pays nothing.**
The hit rate is 50.5% — this is not a better-than-coin-flip call, it is a very slightly fatter tail in the signal's
direction. Against the 0.68 bp round trip it is **breakeven at best**: the net of that exact cell (P2, fixed 20 bars)
is **+0.023 bp per trade [−0.496, +0.542]**. It is a decomposition cell, not a scored one, and by §5 and §6 it is a
candidate for its own prereg and never a pass on its own. Nobody should trade it: the entire gross tilt is one
twentieth of what a leveraged account would hand the broker in a year of doing this three times a day.

### P2 — the exit, same entries, net of cost

| Exit | Net bp | 95% CI | Win rate |
|---|---|---|---|
| **rule: close back through EMA9** | **−0.650** | [−1.030, −0.255] | 32.4% |
| fixed 5 bars | −0.623 | [−0.903, −0.329] | 47.5% |
| fixed 10 bars | −0.432 | [−0.820, −0.057] | 49.0% |
| **fixed 20 bars** | **+0.023** | [−0.496, +0.542] | 49.5% |
| fixed 40 bars | −0.240 | [−0.879, +0.387] | 48.9% |
| hold to 16:00 | −0.152 | [−0.840, +0.573] | 49.0% |

**The clip's exit is still the worst of the six, on ten years.** Every fixed time exit beats it, and the 20-bar exit
beats it by 0.67 bp — almost exactly the cost of a round trip. The EMA9 exit cuts at a median of 5 bars with a 32%
win rate; the time exits sit at 49%. The rule's instruction to "exit when a candle breaches the EMA nine" takes the
one part of the idea that is not noise and throws it away.

This part is also an **independent check on the base cell**: `decompose_oot.py` re-derives every trade with its own
loop rather than `core.simulate`, and gets −0.650 against the base cell's −0.646 (0.004 bp apart).

### P3 — cost drag and concentration

Gross +0.030, cost 0.680, net −0.650. The top 1% of trades (257 of 25,732) carry **42.6× the entire gross sum**;
without them the rule is **−1.923 bp per trade [−2.231, −1.632]**. Median trade −4.35 bp, mean absolute move 13.19 bp,
win rate 32.4%. A third of trades win, and the whole of the (absent) gross edge lives in a handful of tails.

## Deviations from the prereg

- **Branch.** §Branch says `claude/exciting-ritchie-rgofvf`; the run was executed on `main` on the laptop clone after
  PR #1825 merged (the cloud session could not reach the ten-year store at all). Same prereg commit, same seed.
- **Decomposition draw count.** 20 full shuffled passes for P1, the same number the first run used (`decompose.py`
  ran `DRAWS // 10`). Not separately registered; it is descriptive, not a scored cell.
- Otherwise none. All eight variants and all six controls ran as registered, at the registered 500 draws and
  B = 2,000, with the registered seed, on the registered window, and the base cell ran only after the script's own
  volume check passed.

## Limits of this run (registered in §7)

- **Tick volume, not exchange volume.** A broker CFD feed's "volume" is a tick count. It is the volume a retail chart
  would have shown — which is the claim being tested — but a futures desk's VWAP is not this VWAP.
- **Index CFDs, not SPY/QQQ options.** The underlying direction remains the generous upper bound: an options
  expression of the same signal pays premium spread and theta on top of −0.646 bp per trade.
- **Cost is a model, not a measured bid/ask path.** 0.68 bp round trip, with ×1.5 and ×3 sensitivities and the
  breakeven cost (0.034 bp) printed so a reader can reprice it. Early-decade OANDA spreads ran 1.5–3.7× the
  December-2026 figure, which makes the real-world number worse, not better.
- **The dollar claim and the clip's swept version** (1.5× ATR stop, 3R target, 35 trades) are still out of scope: no
  parameter sweep was run, by design.

## What this changes

- **The family closes.** The desk line: *the 3-minute EMA9 × session-VWAP cross earns nothing on US indices over a
  decade, with the real volume VWAP, on data the rule has not seen.* Gross +0.034 bp per trade on 25,732 trades is
  the whole story; no overlay, size or stop creates an edge from that.
- The banked `ema9-vwap-cross-3m` entry (underpowered, 95 sessions) is **superseded** by this one, which answers the
  question it could not.
- **Fifth retail video playbook in the misc family, fifth without a usable edge** (`daily-open-fib-retest`,
  `value-migration-nq`, `gold-night-range-breakout` null; `ema9-vwap-cross-3m` underpowered).
- **The one open thread, kept honest:** the 20-bar direction cell (+0.70 bp gross, CI above zero, above every shuffled
  pass, breakeven net). If anyone wants it, it needs its own prereg with a cost-bearing rule and a pass bar above
  zero *net* — not this one's exit, and not a swept stop. On the evidence here it is a measurement of a tilt, not a
  trade, and the honest prior for that prereg is that costs eat it.
