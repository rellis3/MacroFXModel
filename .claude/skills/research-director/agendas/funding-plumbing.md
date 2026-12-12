# Agenda: funding plumbing (repo stress as an early warning)

Set 2026-12-12 by learn-intake. Prompt: C.OG in #Vip-Discussion (note
`education/intake/cog/2026-12-12-vip-repo-stress-early-warning.md`): repo stress "tend[s] to be more an early warning
sign of possible larger scale stress"; the Fed moves only if it keeps building. Garin (member) asked if SOFR/IORB,
top-end SOFR minus the median, or SRF usage could be modelled; C.OG: "Especially spreads".

Theme keywords for `evidence_map.mjs`: `sofr repo funding srf iorb plumbing reserves rrp`.

What's already banked (don't re-run): `repo-stress-range` CONTEXT (99th − IORB is month-end), `funding-stress` NULL
(SOFR − IORB off month-end is mid-month tax dates; SRF drawn on 31% of sessions, tape calmer after),
`funding-forecast-error-*` UNDERPOWERED, `quarter-end-funding-spike` UNDERPOWERED, `nbfi-rates-vol` and
`tff-basis-rates-vol-*` UNDERPOWERED. All of them score range at 1–5 sessions. None uses the within-day dispersion,
and none scores escalation.

## Base-rate check first (free, decides whether Q1 runs)

SOFR is itself the volume-weighted **median**, so "top end minus median" = `SOFR_P99 − SOFR` (NY Fed fields
`percentPercentile99`, `percentRate`; captured in `js/macroCapture.js`, history from 2018-04). Count the sessions where
it is in its top 5% **and** the date is not month-end ±1, quarter-end ±2, the 15th ±1 (tax) or a Treasury coupon
settlement. If fewer than 20 de-clustered episodes remain, Q1 is UNDERPOWERED before it starts: report the count and stop.

### Q1. SOFR dispersion off the calendar — score 11/15

> Build the gap between the worst repo trades and the typical one (SOFR 99th percentile minus SOFR). Strip the dates
> the calendar already explains. On the extremes that remain, sweep 5, 20 and 60 sessions: is the distribution of what
> follows (HY credit spread change, MOVE, SPX500 / USDJPY / EURUSD range) different from a calendar-matched control,
> beyond the noise threshold of a date-shifted placebo?

| | |
|---|---|
| Construct | D = SOFR_P99 − SOFR (bp), plus D relative to its trailing 60-session median |
| Knowable when | NY Fed publishes t's SOFR at 08:00 ET on t+1: score from the t+1 London close, never same day |
| Condition | D in its trailing-252 top 5%, calendar dates removed (list above), 10-session de-clustering |
| Horizons | 5, 20, 60 sessions |
| Noise threshold | date-shifted placebo (±1 to ±3 months) and a calendar-matched control (same day-of-month band, other months) |
| Outcome distribution | ΔHY OAS (BAMLH0A0HYM2), ΔMOVE, range/ATR on SPX500, USDJPY, EURUSD |
| Benchmark / mirror | `repo-stress-range` setup (99th − IORB) run on the same dates: the question is what dispersion adds over level. Mirror: low-dispersion days |
| Mechanism | a level spike hits everyone (calendar, rate move); a dispersion spike means some borrowers pay far above the rest, i.e. a weak or balance-sheet-constrained borrower: closer to his "early warning" |
| Data & power | ~2,100 sessions 2018-04 → lockbox; likely 15–40 off-calendar episodes. Expect underpowered at 60 sessions |
| If yes → | D joins the plumbing block as the stress filter; 99th − IORB stays as context |
| If no → | "top end minus median" is calendar plumbing like the level was; stop using any SOFR print as a warning |
| Falsifier | after the calendar filter, the intervals vs the matched control contain 0 at all three horizons, or halves disagree in sign |

Score: value 2, answerable 2, mechanism 3, novelty 3, cost 1 (data on hand). Same family as `repo-stress-range` and
`funding-stress` for multiplicity.

### Q2. Escalation, not range — score 6/15 (case study unless Q1 finds a filter)

> After an off-calendar funding spike, does larger-scale stress follow within 20–60 sessions (HY OAS +50bp, MOVE in its
> top decile, a Fed liquidity action)?

Since 2018 the real cases are September 2019 and March 2020 (and possibly late-2025 SRF records). That is 2–3 events:
UNDERPOWERED as a test. Write it as a described timeline (spike date → credit → vol → Fed action) on `rates.html` or a
lesson, not as a verdict.

## Parked

- GC vs special repo spreads: no free daily series for specials (DTCC GCF covers GC only). Park until a data source exists.
- Non-bank leverage beside SOFR (C.OG's main point): banked as UNDERPOWERED twice (`nbfi-rates-vol`, `tff-basis-*`).
  The open angle from `tff-basis-rates-vol` ("repo stress *during* a basis build-up") is Q1's dispersion × TFF build.
  Needs Q1 first.
