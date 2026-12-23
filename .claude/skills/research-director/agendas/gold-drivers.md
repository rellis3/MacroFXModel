# Agenda: what is driving gold, and does it change how far gold travels?

Set 2026-11-30 from the learn-intake pass on "The Refinancing Wall" (`education/intake/informational/pasted-explainers/2026-11-30-refinancing-wall.md`).
The owner asked whether we can learn from the page for our own analysis. Gold is the instrument the line system trades.

Theme keywords for `evidence_map.mjs`: `which-gold real yield dollar gold oil`. Hand chosen cards to `research-protocol`.

## The map (what the floor is)

- **`which-gold` CONTEXT** (2026-09-21): rolling 60-session regressions of gold on Δreal yield and Δdollar, 2010–Sep 2026.
  Rates 19%, dollar 18%, both 16%, neither 45%. 2025 neither 96% (reserve-gold year); 2026 to Sep dollar 36%, neither 64%.
  It has no oil leg and has not been re-run since September.
- **`fear-gold` UNDERPOWERED** (re-run 2026-11-28): no fear bid shown or ruled out.
- **`broken-link-resolution` CONTEXT**: when real yields and gold disagree, history does not say which gives way.
- **`oil-to-breakevens` NULL**: oil and breakevens move in the same window, with no lag.
- **`surprise-size-pooled-us-risk`**: gold VALIDATED at 30 minutes (+9.0% range per surprise step). Size, not direction.
- **The gold line system**: tick check says the M1 edge was intrabar lookahead, so it is not a system yet. Layers stay removable
  (layers on base). VWAP 2σ is the only layer still standing (UNDERPOWERED).
- **Page claim (RW, not ours)**: weekly gold vs Δreal −0.51 Jan–Sep → +0.08 Oct–Nov, vs dollar −0.42 → −0.62,
  vs Brent −0.32 → −0.54, on ~9 weekly points for Oct–Nov.

## Cards, in rank order

### Q1. Which gold is trading now, and is oil a third leg? — score 12/15

> Re-run `which-gold` G2 to the latest close and add Brent as a third leg. Rolling 60-session regressions of gold's daily log
> return on Δreal yield, Δbroad dollar and Brent log return. Read the share of windows where each leg's t-stat clears 2 with
> the textbook sign, against a block-shuffled placebo, and the label for the latest window.

| | |
|---|---|
| Construct | daily gold log return; ΔDFII10; DTWEXBGS log return; DCOILBRENTEU log return (FRED, London-dated per data-rules) |
| Knowable when | each session's close; the label uses only the trailing 60 |
| Condition | the window's driver label (rates / dollar / oil / combinations / neither) |
| Horizons | 60-session windows (as banked), with 20 and 120 shown for sensitivity |
| Noise threshold | share of |t|>2 windows under a 20-session block shuffle of gold returns (the false-label rate) |
| Outcome distribution | label shares by year; label for the last window; the Oct–Nov 2026 path |
| Benchmark / control / mirror | the banked G2 shares (does adding oil move "neither" down, or only re-label "dollar"?); mirror on silver |
| Mechanism | oil → inflation prints → Fed path → real yields and the dollar (the page's chain); or oil as a direct risk/reserve proxy |
| Builds on | `which-gold` CONTEXT; `oil-to-breakevens` NULL; the page's weekly correlations |
| Data & power | FRED series and OANDA XAU M1/daily are on hand; ~4,000 sessions. Descriptive, so power is not the gate; collinearity between oil and the dollar is (report VIFs) |
| If yes → | the which-gold chip gains an oil state; the gold card names the leg that is trading. Context only |
| If no → | the chip stays two-legged; the page's oil claim is a 2026 description only |
| Falsifier | the oil leg's |t|>2 share inside the shuffle band |

Score: value 2, answerable 3, mechanism 2, novelty 2, cost 3 (re-run of `analysis/four_golds_study.mjs`). Cheap: do first.

### Q2. Does the driver state change how far gold travels against the ladder? — score 11/15

> Condition gold's daily realised range against the production forecast (and its P75/P90 hit rates on Jordan's 8 lines)
> on the morning's which-gold label. Read whether "rates gold" or "dollar gold" days run wider or narrower than "neither" days,
> against the forecast's own miss distribution.

| | |
|---|---|
| Construct | the which-gold label from Q1, frozen at the prior close; ladder-v2 gold forecast; realised HL/OH/OL per Jordan's lines |
| Knowable when | prior close (label) and the export time (forecast) |
| Condition | label = rates / dollar / oil / neither |
| Horizons | the London day; next 5 sessions |
| Noise threshold | label-shuffled placebo (same label shares, shuffled dates) |
| Outcome distribution | log(realised / forecast); P75/P90 hit rates per line, vs the overall rate |
| Benchmark / control / mirror | the unconditional miss; mirror on silver |
| Mechanism | when a macro leg is driving, macro days (CPI, FOMC, auctions) should carry gold further than the vol model expects |
| Builds on | `ladder-v2-gold` VALIDATED; `gold-calc-upgrades` VALIDATED; `surprise-size-pooled` gold 30m VALIDATED |
| Data & power | 2020–2026 gold with forecasts on hand (~1,600 days); labels split it 4 ways, so the MDE is about 4–5% range per arm. Lockbox untouched |
| If yes → | a removable layer on the gold forecast (own switch, own verdict), never an overwrite of the base calc |
| If no → | the label is context for words only |
| Falsifier | every arm inside the label-shuffle band |

Score: value 3, answerable 2, mechanism 2, novelty 2, cost 2.

### Q3. At Jordan's gold lines, does the live dollar decide the fade? — score 9/15

> On the tick-path line-system engine, split fade fills by the dollar's move (EURUSD M1, inverted) over the 30 minutes before
> the fill. Compare fades with the dollar moving the fade's way against fades with the dollar against them, and check that a
> random split doesn't do the same.

| | |
|---|---|
| Construct | 30-minute EURUSD return before the fill (a dollar proxy with M1 history); fade side; tick-path R |
| Knowable when | the fill minute's open (no use of the fill bar's close: intrabar lookahead rule) |
| Condition | dollar with the fade / against / flat (terciles fixed on IS) |
| Horizons | the trade's own exit |
| Noise threshold | random-split placebo (as `gold-line-vwap-stretch-filter`) |
| Outcome distribution | R per fill, IS 2021–22 vs OOS 2023–26, with and without the top 1% |
| Benchmark / control / mirror | base system on the tick path; mirror: the same split using DXY 15-min since 2026-11-27 (forward only) |
| Mechanism | if gold is "dollar gold" (Q1), an upper-line fade during a dollar rally has the macro leg pushing it back |
| Builds on | `gold-line-system-jordan` UNDERPOWERED; `gold-line-tick-check` (edge was lookahead); bias fast layer (dollar+2y validated for FX lag only) |
| Data & power | trade list exists; ~1,000 OOS fills split 3 ways, so powered for a large effect only. Found on seen data, so max UNDERPOWERED; confirm forward/lockbox |
| If yes → | a removable layer on the line system, own switch on `line-system-backtest.html` |
| If no → | the dollar is not a fade filter at the line |
| Falsifier | the with-dollar arm inside the random-split band in OOS |

Score: value 3, answerable 2, mechanism 1, novelty 2, cost 1. Run after Q1, and only if Q1 shows a dollar leg in the recent windows.

## Parked

- **Gold vs debt "fair value" and debt premium** (the page's model): a levels regression on trending series (method #30).
  Re-open only as a model in changes, or with a residual-stationarity test, and only if a use for a slow anchor appears.
- **Nasdaq–yield sign flip as a regime**: on file as `stock-bond-flip` CONTEXT; the page's run is ~9 weeks.

## Owner calls
- Pick none, any or all. Q1 is a cheap re-run and feeds the other two.

### Q4. Does hot short-run core inflation lift breakevens, or yields too? — score 7/15

> When 3-month annualised core CPI runs at least 0.5pp above the 12-month rate, read the next 1 and 3 months of the
> 10-year breakeven, the real yield and gold, against all other months and a shuffled-date placebo.

| | |
|---|---|
| Construct | 3m annualised minus 12m core CPI (CPILFESL, first-release vintages); ΔT10YIE, ΔDFII10, gold log return |
| Knowable when | the CPI release day; outcomes start the next session |
| Condition | gap at least +0.5pp; mirror at least −0.5pp |
| Horizons | 1 / 3 months |
| Noise threshold | block-shuffled release dates |
| Benchmark / control / mirror | all months; the mirror gap |
| Mechanism | if markets under-react to the recent pace, breakevens catch up later (her claim) |
| Builds on | `which-gold` CONTEXT; `oil-to-breakevens` NULL |
| Data & power | monthly from 2003, a few dozen separate episodes: large effects only |
| If yes → | a context line beside the gold card |
| If no → | stop reading the 3m/12m gap as a breakeven or gold signal |
| Falsifier | the outcomes sit inside the placebo band |

Source: Marilee Cordova, 2026-12-22 clip. A monthly quick look (2026-12-23, not this test) found breakeven rises mostly
arrive with nominal yield rises.
