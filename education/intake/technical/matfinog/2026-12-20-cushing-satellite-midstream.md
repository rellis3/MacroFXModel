# Free Satellite Images to Predict US Oil Supply

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg); self-described ex bank market maker, hedge-fund owner, sells a paid community (code for the tank model is behind it) |
| URL | https://www.youtube.com/watch?v=K3JUFrhIyA4 |
| ReelScribe id | j578x9yn5px01vt66gy7xt6qe98mff6q · 11:14 |
| Recorded | unknown (channel started 2025-05; out-of-sample runs to Oct 2026) |
| Processed | 2026-12-20 |

## Lesson
Cushing, Oklahoma (the WTI delivery point) has 300+ floating-roof tanks; as a tank empties the roof sinks and the wall
casts a bigger shadow, which free Sentinel-2 images (10 m pixels, every 5 days) can see. MC finishes another YouTuber's
("Losing Loonies") idea in three steps: a per-tank model that compares each shadow to its own roof (immune to haze),
models the sun's position (winter shadows are longer) and fits roof depth sub-pixel; a hand-built map of 434 tanks to
42 historical operators (19 today) from land records and permits; and a frozen strategy run once out of sample. The
method lessons are what carry over: score the alt-data reading against a public truth before trading it, beat a naive
benchmark, fix every parameter in-sample, run the hold-out once, and hedge out the factor you are not betting on.

## Approach
- **Question**: does the satellite reading of each operator's own tanks tell you which operator's stock outperforms
  the sector next week, beyond the EIA's single Cushing number?
- **Validation of the measurement**: on aerial photos where the roof shadow is measurable, readings are typically
  within ~2 m. Against the EIA weekly Cushing change (direction): **76% in-sample, 72% out of sample, vs 71% / 58% for
  "repeat last week's direction"**.
- **Split**: 2017-2023 in-sample (model and every strategy parameter); 2024 to Oct 2026 out of sample, "frozen, then run only once".
- **Strategy**: weekly, per operator, long the stock if its tanks filled, short if drained, size by the move vs that
  operator's normal week; the same dollars the other way in AMLP (midstream ETF) to remove the sector. In at the close on
  EIA day, out a week later.
- **Result**: $100k -> $219k in-sample (7 years); $219k -> $274k out of sample (~2.8 years, ~+25%). Caption: "shown before
  and after estimated costs"; the video does not say which these are.
- **Critique of the original**: 15 pictures, 5 usable trades, 1 winner, error larger than a normal week's move, and it used the EIA number a day before release: "That's not a big test, that's an anecdote."

**What is missing.** No Sharpe, drawdown, trade count or interval; costs unclear (short-borrow on MLP-like names too).
The measurement was checked against EIA only for the Cushing **total**; the per-operator split, which is the claimed edge,
has no public truth to check it against. No placebo (e.g., shuffle operator labels, or use the total for every operator,
which is the original's version and the natural benchmark). Image timing vs the Wednesday entry is not stated (a
5-day revisit means some weeks read stale or interpolated images; any image after the entry close would be lookahead).
One frozen strategy run once is the right discipline; it is still one strategy among the designs he could have tried
in-sample.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Satellite tank shadows predict the direction of EIA's weekly Cushing change: 72% OOS vs 58% naive (MC) | mechanism | UNTESTED; no EIA inventory study on file (only `crack-blowout-range` UNDERPOWERED, which notes the FRED EIA series lags a week) |
| 2 | Per-operator fills, hedged with AMLP, earn out of sample (+25% over ~2.8 years) (MC) | trading | UNTESTED; outside the desk's universe (single equities) |
| 3 | "The harder the data is to collect, the easier it is to find value in it" (MC) | method | Saying; consistent with edge-source thinking (lesson #4: structural information advantage) |
| 4 | Using the number a day before release is a best case nobody has (MC on the original) | method | ALREADY DO: point-in-time rule (data-rules item 4); `dax-ifo-lookahead` NULL is our own example of exactly this lookahead |

## What we could learn
- **Validate the measurement against a public truth before trading it, and beat persistence.** ALREADY DO for forecasts
  (naive benchmarks, base rates, `volForecastBench.js`); a good template for any alt-data input.
- **Frozen in-sample design, out-of-sample run once.** ALREADY DO (lockbox, `forge/LOCKBOX_PROTOCOL.md`).
- **Hedge the factor you are not betting on** (operator vs sector ETF). ALREADY DO in relative-value work (`pairs-spread` agenda, residual-PCA); a clear teaching example.
- **Name the benchmark that the new data must beat**: here the EIA total applied to every operator. DO WORSE on his side; our prereg would require it.
- **Correct the instrument for nuisance variation before comparing readings** (haze, sun angle). ALREADY DO for
  sigma (bar shape, DST, session keys in data-rules); the analogy is useful for any new data source.

## Research ideas
- Not carded: midstream single stocks are outside the desk's universe, and Sentinel-2 processing is a build we don't
  have. A desk-relevant cousin (weekly EIA crude/Cushing surprise vs consensus -> WTI/Brent and USDCAD range on
  Wednesday 15:30 UK) would sit beside `surprise-size-pooled-*`; whether our calendar feed carries the EIA consensus
  reliably needs checking first (`js/calendarFeed.js` and `scripts/calendar/fetch_nasdaq_calendar.py` reference
  "Crude Oil Inventories"). Offered as a candidate, not carded.

## Routes
- Knowledge -> `education/knowledge/commodities.md`: Cushing floating-roof tanks, EIA Wednesday report, operators as "landlords" (proposed).
- Method -> repeats (frozen OOS, naive benchmark, point-in-time); one new framing: validate an alt-data reading against public truth first.
- Teach -> `LESSON_CANDIDATES.md`: "from anecdote to test: what 15 pictures and 5 trades can't show" (proposed).

## Quotes
- "That's not a big test, that's an anecdote."
- "the harder the data is to collect, the easier it is to find value in it"
- "Just repeating last week direction, 71 and 58."
- "one strategy built in sample, frozen, tested once"
