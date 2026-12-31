# Report back to C.OG: the vol layer from your 29 Nov message (draft for Rich to send, 2026-12-07)

Source: `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` §0.2-§35, handoff `plans/archive/VOL_TERM_STRUCTURE_HANDOFF.md`.
His words: `education/cog-snippets.md` §15 (3 Dec) and §16 (29 Nov). Everything below is our results, not his method.

---

Hey C.OG, I've spent the last week building out the vol layer you described on 29 Nov, run the way you set out on 3 Dec:
walk-forward (3y calibration, 6m test blocks from 2020-10), every layer scored against a control (my daily-rebuilt QLIKE
forecaster as the base, plus dummy times), day bootstrap, both halves of the sample have to agree. Here's where it landed.

**Built:** realised vol at 6 horizons (5m to 1-4w) on 1m data, deseasonalised from trailing data only, each horizon as a
percentile of its own history; first and second derivatives in clock time; short/long gaps; a regime map. Core four:
EURUSD, GBPUSD, gold, NQ.

**What holds up (above the control):**
- **Size, not direction.** The vol state lifts the odds of a big move at every level type (most at the projected H/L), and
  your ATR regime sets the day's size by session. "Information layer, not the alpha engine" is what the data says too.
- **Burst hazard (short vs long vol → developing vol event).** The level across horizons plus the forecaster's expected
  change lifts the odds of a burst 15-60 min ahead. Passed on all four, then replicated on 8 markets I never used to choose
  anything (USDJPY, AUDUSD, USDCAD, EURGBP, GBPJPY, SPX500, DE30, UK100): 8/8. Survives Holm across the 8 tests in that round.
- **Peak timing (your derivatives).** When a burst is rising, the chance it peaks within 30 min goes from ~63% to ~90% in
  the top decile. Replicated 7/8. Honest finding: the **first derivative carries almost all of it**; the second derivative
  adds only 0-0.7 pp, and as a standalone state it changes answer with the smoothing lag (15/30/60 min).
- **Resolve vs fizzle.** Your "characteristics" (vol path, horizons agreeing, trend, releases) sort *whether* a touch
  resolves to ±1σ or fizzles, not *which way*: carry-on and reversal both rise together.
- **Intraday update.** Today's forecast error so far, fed back into the day's range, cuts day-range error 7-25% from 14:00
  (not before). Implied vol (VXN/GVZ/CME iv30) adds at 1-2 weeks.

**What didn't:**
- **Pre-positioning.** No real advance warning: the signals say a move is under way and how big it can get, not that one is
  coming (one faint NQ lead, ~40 min, on forward watch).
- **Mean reversion vs continuation.** Nothing sorts direction at 1h or 4h.
- **Regime transitions.** Two separate loops (calm: compression/middle/ignition; busy: expansion/cooling). The textbook
  compression → ignition → expansion path almost never happens.
- **Holdout, as you said to keep one.** I froze the burst layer on data to 2 July and scored Jul-Nov once: 11 of 12 markets
  still positive (avg +2.5% vs +2.9% in sample), indices pass, but on ~108 days FX is inside the noise, so only 5/12 clear
  my bar of 9. Gold's fit runs low for H2. The **quiet end held everywhere**: when it says calm, a burst follows 0-2% of the
  time vs ~6% base.
- **Earning from size alone.** One bracket attempt (from the open, to the HL p50) lost, worst on calm days.

**Where I am, in your "reset" terms:** evidence above control for size, burst odds, peak timing, resolve/fizzle and a
stand-aside read. Missing: turning size-only into a return. Next I'm testing the peak signal as an exit rule against a
fixed-time exit, then a configuration that only uses layers that passed.

One question if you have a minute: when you say the regime changes offer the opportunity, is the edge in **how you
manage/size a position once the vol event is confirmed** (exits, size), or do you still need a separate directional layer
on top to monetise it?
