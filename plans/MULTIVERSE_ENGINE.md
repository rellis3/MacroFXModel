# The Multiverse engine: alternate histories from real days

*Started 2026-12-12 (owner: "Yeah let's build it", after the Multiverse proposal in chat). Register row: `multiverse-engine`.
Pre-registration: `forge/MULTIVERSE_ENGINE_PREREG.md`. Code: `scripts/multiverse-engine/` (research side, Python),
`js/core/multiverse.js` (live cloud, pure), `js/multiverseRoutes.js` (I/O), `js/terminal/riverDraw.js` (the one renderer).*

## Why it exists

Of the 244 banked studies, 103 register rows mention UNDERPOWERED and 117 NULL. The positive control (`pa-bias-portfolio`)
showed that a textbook Sharpe 0.5 edge needs about 16 years of data to reach t = 2, and about 36 under a Holm bar. We have
about 10. So the binding constraint is measurement, not ideas: nothing says, before days are spent, whether a test can pass
or whether the harness running it is honest. The engine answers both, and the same machinery draws the day's spread of
outcomes live for the desk and Helix.

What it will **not** do: find edge, or lean a direction. Direction from path analogues is banked null several times
(the pre-event k-NN analogue, "weeks like this" analogues, the which-way arrow, the remaining-range indicators), so the
live cloud is symmetric about the current price by construction.

## One engine, three uses

| Use | Question | Where |
|---|---|---|
| 1. Power check and leak detector | Can this study pass with our data? Does its harness find edge where none exists? | `scripts/multiverse-engine/power_oracle.py`, a gate in `research-protocol` |
| 2. Live-book stress | How bad can a decade of this rule get: drawdown, losing years, recovery? | `scripts/multiverse-engine/stress_book.py` (owner-only card later) |
| 3. Probability river | Given the time, the vol and what the day has already done, how far can each market still travel today? | `/api/multiverse/cloud`, `multiverse.html`, the Desk Terminal, Helix |

## The library (layer 1 data, built offline)

`build_library.py` turns M1 history into one file per instrument:

- **Session** = London calendar date, 00:00 to 22:00 London (`london22`), weekends out (data-rules item 1).
- **Slots** = 15 minutes (88 a session). The live server reads 15-minute bars from OANDA, so the library and the live
  cloud see the same bar shape. Each slot stores the close, high and low as **cumulative log return from the session open**.
- **σ_pt** (point-in-time scale) = square root of the mean realised variance of the **previous 10 sessions**, each session's
  RV being the sum of its squared 15-minute log returns. Only sessions before the day are used, so it has no lookahead, and
  the live server computes exactly the same number from 20 days of 15-minute bars. Paths are stored in σ_pt units.
  This is a scale for comparing days, not the desk's NY-close σ (data-rules item 2 governs σ for forecasts and ladders).
- **Tags** known before the session: weekday; vol momentum (mean RV of the previous 3 sessions over σ_pt²);
  calendar tag (`us_t1` when US CPI, NFP, PPI or FOMC falls on the date; `high` when another high-impact event for either
  currency does; else `none`), from `calendar_events.csv` (to 2026-07-02) and `calendar_events_nasdaq.csv` after it.
  The two files use different names and impact rules (data-rules sources); the tag only needs the four US releases and
  the impact tier, and the seam is listed in the library's `meta`.
- **Coverage** to 2026-08-21 for research (lockbox). The live export may include later sessions, because the live cloud
  is a description and its forward score starts after go-live; studies that score on the library must cut at 2026-08-21.
- **Storage.** `analysis/output/multiverse-engine/library/<INST>.npz` (research) and a compact live export
  `<INST>.json` (Int16, 1/1000 σ units, base64), about 1.3 MB an instrument for ten years, uploaded to R2
  `multiverse/lib15/<INST>.json` by the laptop. The server loads one instrument when asked and keeps at most six (LRU),
  so memory stays around 10 MB.

Sources, in order: `data/m1_bidask/<key>_m1.parquet`, then `VolRangeForecaster/data/m1/<pair>_m1.parquet`. A dev source
(`--source yahoo`, free Yahoo chart bars, about two years of hourly bars) exists only to test the plumbing in a cloud
session with no M1 cache. Every dev output is stamped `dev: true` and is never used for a verdict.

## The universe generator (use 1 and 2)

`multiverse.py` builds an alternate history by resampling **whole real dates**:

1. **Stationary bootstrap of dates** (Politis-Romano, mean block 10 sessions). One date is drawn for every instrument at
   once, so cross-market correlation on that date comes along unchanged. Blocks keep vol clustering and short trends.
2. Each drawn day keeps its real path; prices are chained from the previous synthetic close.
3. **Edge injection.** A known drift of δ·σ_pt is added, spread linearly over the session, on the days a study's own
   signal fires (the signal is computed on the synthetic history so far, so it has no lookahead). In that universe the
   true answer is known.
4. A universe is written in the canonical bar schema (`time, open, high, low, close, volume`), so any harness can be pointed
   at it unchanged.
   Harnesses that need minute bars wait for a minute-level writer (not built yet: the 15-minute slots are what the library keeps).

**Realism check** (`realism.py`, prereg Q1): fat tails, |r| autocorrelation at lags 1 to 10, the intraday U-shape, the
cross-market correlation matrix, and a classifier asked to tell real 20-session windows from synthetic ones
(cross-validated AUC). The generator is only used for verdict-bearing work once it passes.

**Power check** (`power_oracle.py`, prereg Q2): a study supplies a harness plug-in (`signal(data, i)` and `run(data)`).
The oracle runs it on N zero-edge universes (false-positive rate; above about 2α means a leak or alignment bug) and on
universes with δ = ½·claimed and δ = claimed (power). Below 50% power at the claimed effect, the study is parked as
"unwinnable with current data" before it runs, and the prereg records the forward length that would be needed.
`harness_demo.py` ships a clean harness and a deliberately leaky one (it reads the session's own close) as the oracle's own
test: the leaky one must be caught.

## The live cloud (use 3)

`js/core/multiverse.js` (pure, no random draws, so the same inputs always give the same cloud):

- **Mirror augmentation.** Every library day enters twice, as itself and negated (high and low swapped). The cloud is
  therefore symmetric about the current price: it says how far, never which way.
- **Weights** on each library day: Gaussian kernels on vol momentum (log ratio, bandwidth 0.35) and, from the first slot on,
  on range used so far in σ units (bandwidth 0.5) and realised RV so far against σ_pt² (log ratio, bandwidth 0.5); calendar tag
  match (1, else 0.35); weekday match (1, else 0.8); recency (half-life 4 years).
  The **clock** benchmark is the same engine with every weight 1: only the time of day and σ_pt scaling.
- **Output** at slot k: weighted quantiles (5, 25, 50, 75, 95) of the price at every later slot and at 22:00; remaining
  range quantiles; touch odds for given levels (weighted share of futures whose later high or low reaches the level) and by
  time; up to 240 sample paths chosen by systematic resampling seeded from the date, for drawing; the effective sample size.
- **Scoring** (`crps`, `coverage` in the same module): the 22:00 close CRPS and the remaining-range pinball loss, cloud vs
  clock, from snapshots stored at 07:00, 12:00 and 15:00 London before the outcome is known (R2 `multiverse/snap/<date>/`),
  scored after 22:00 into `multiverse/score/<date>.json`. That is the forward record (prereg Q5).

## Graphics: one renderer, three mounts

`js/terminal/riverDraw.js` draws on a 2D canvas (it records frame by frame in the Helix recorder, which follows the
page clock, and needs no GPU): the day's price so far, the future fan (5-95 and 25-75 bands, the median), the sample paths
glowing additively like a river, ladder levels with their touch odds, and a "now" line. Modes:

- `live` (Desk Terminal panel and `multiverse.html`): redraws each minute, the price walking into the cloud.
- `reveal` (Helix morning): the paths grow out of "now" over a few seconds.
- `replay` (Helix evening): the morning's cloud stays still and the day's real path draws through it, ending on its
  percentile.

The renderer never prints a direction, a target or advice (the Helix programme rules): only spread, odds of reaching a
level, and where the day finished inside the morning's spread.

## Phase 4: the junction base rates (2026-12-14)

Owner: *"I was thinking it would be like flying the chain with info at each junction as to why price wont go that way, like
volume is >x at 10am which historically means price goes higher etc?"*, then, after the options were put to him,
**"keep it on how far, build the junction base rates"**.

The fork walk already said where the futures part, where each group goes and which kernel feature separates the two sets
of days. What it could not say is what actually **followed** on days like that. Now it can.

- **The state.** At a fork, each side is a bundle of real past sessions that will stand, at that slot, in a measurable
  state: how much of a normal range (one ADR) the session has used, and where price sits inside it. `bundleState`
  (`js/core/multiverse.js`) takes it from the library's own **H and L**, not from the drawn paths: a drawn path carries
  only its close, and a close-only range measured on production (EURUSD, forks at 04:00, 08:00 and 12:00) runs 0.79 to
  0.96 of the true high-low range, about 0.87 at the median. The used-ADR buckets are 0.2 wide, so that understatement
  moves a day a whole bucket and would annotate the junction with the wrong row. The day already run is part of the
  session range and comes from real bars.
- **The rate.** `junctionOdds` (`js/core/marketStats.js`, L3) reads the market-stats **DAY clock** block for exactly that
  state at exactly that half-hour: how often a new high followed, how often a new low, the typical push beyond the day's
  extreme — each with the **random-walk benchmark** the table already carries, so the annotation can never read as a
  claim without its control. Under 30 days the words say so.
- **How far, never which way.** Both sides of a state are always reported together. The owner's example asked for "price
  goes higher"; direction from path analogues is banked null several times and the cloud is mirror-symmetric by
  construction, so a bundle in the upper third of the day's range is a **state**, not a lean. The test asserts no
  direction word reaches the panel. What the data says is often the opposite of the intuition anyway: on EURUSD at 17:00
  with half a range used and price at the high, a new high followed **47%** of the time against a random walk of **66%**.
- **One tree.** The route builds the tree and walks the forks itself, so the base rates are a core read rather than a
  calculation repeated in the browser. `scale` is derived from the answer's own last band exactly as both renderers
  derive it, so the server's tree and the drawn tree are identical and the forks join by slot. A fork the core cannot
  price simply carries no extra line.
- **Where it shows.** `/api/multiverse/cloud` returns `junction` (`junction=0` turns it off); the 3D River view appends
  the measured lines to the FORK panel while flying the line.

A branch's slot is a **future index**, not a session slot: a fork 9 slots past an 08:00 cloud is 10:15, not 02:15. The
route test asserts `sessionSlot === k + slot`.

## Status

| Piece | State |
|---|---|
| Library builder, generator, realism check, power check, demo harnesses | built; dev-tested on Yahoo hourly bars; the real run needs the laptop's M1 cache |
| Live cloud core, scoring, tests | built |
| Routes, snapshots and scorer, engine registration | built; dormant until the laptop uploads the library to R2 |
| Renderer, `multiverse.html`, terminal panel, Helix segment | built |
| Prereg Q1 to Q4 (historical) | registered; to run on the laptop |
| Q5 (forward) | starts on the first live session with a library |

## Laptop runbook (below-normal priority, CLAUDE.md)

```
start "" /belownormal /b python scripts/multiverse-engine/build_library.py --all
start "" /belownormal /b python scripts/multiverse-engine/realism.py --all
start "" /belownormal /b python scripts/multiverse-engine/power_oracle.py --demo --universes 500
start "" /belownormal /b python scripts/multiverse-engine/walkforward.py --all
railway run python scripts/multiverse-engine/upload_library.py      (writes only under multiverse/ in R2)
```

## Server-built libraries (2026-12-12, prereg A3)

So the river works before the laptop run, the server builds a library for 12 markets itself from OANDA 15-minute history since
2021 (`js/core/multiverse.js libraryFromBars`, same rules as the Python builder, parity-tested), one market per 5-minute tick,
refreshed weekly, stored on R2 `multiverse/lib15/<INST>.json` with `source: 'oanda-m15-server'`. It has no calendar history, so
the calendar kernel is inert. A laptop M1 upload replaces it and is never overwritten. Snapshots and scores carry the source.

## Phase 2: the book river (2026-12-12, prereg A4 / Q6)

Every open swing-book trade (`/api/core/swing-book/book`'s store) runs through the same past London sessions at once, so on
each past day the legs move the way their markets really moved together; that is the one thing a per-market band cannot
show. `GET /api/multiverse/book`: the book's rest of today in R (each trade's stop distance from entry times its size; a path
that reaches a stop is closed there), each trade's odds of reaching its stop before 22:00, the chance of one and of two or
more stops, and the same trades drawn independently; `comovement` = the book's 90% width over the independent width
(above 1: the trades stack up risk; below 1: they offset). Weights: the geometric mean of the legs' own kernel weights.
Markets outside the desk list (XAUUSD, NAS100, WTI, ...) get a library built from their OANDA symbol on demand.
Drawn by `drawBook` (`js/terminal/riverDraw.js`) on multiverse.html, the terminal River tab (Book) and Helix THE BOOK.
Snapshots at the checkpoints and the evening score feed Q6.


## Phase 3: the chosen path (2026-12-12, prereg A5 / Q7)
Owner: "price would drive off in different ways, then the prediction would choose the path most probable based on all the
analysis ... a million paths laid out, then a single line draws through it".
- **The lean.** The macro outlook (L4) is the one place every direction layer already meets, each at its tested rate:
  - the day-bias engine (1 day);
  - the validated 5-day rule (2y yield-gap shock, 53.1%, 3-session hold);
  - the validated 20-day rules (dollar to metals, US 2y to energy).

  `leanFromOutlook` spreads each view over its hold and over the share of the session left, then adds them in z. It
  never invents weight a layer has not earned. On 2026-12-12 the 1-day bias reads 49.7 to 51.3% across markets, so most leans are tiny.
- **The tilt.** `tiltTheta` reweights the cloud's paths (each weight times exp(theta x close)) so the share closing up equals the lean.
- **The line.** `chosenPath` draws 300 candidates from the tilted cloud and keeps the medoid: the one real past session whose
  path is closest to all the others. The 12 runners-up are drawn faint.
- **Shape layers.** The vol work (volmom, range and RV so far, calendar, weekday) already picks which past days count. The
  QLIKE vol forecast and the vol strip are the next layer, each with its own switch, scored against this base (layers on base, never overwritten).
- **Where it shows.**
  - `/api/multiverse/cloud` returns `chosen` (`chosen=0` turns it off).
  - multiverse.html, the terminal River tab and Helix THE RIVER draw every path first, then dim them while the line
    draws through (`chosenReveal`, `collapse`).
  - Helix THE MULTIVERSE lays the line on the ridge's crest.
- **Scored** every evening against a flat line and the untilted cloud (Q7). Until Q7 reads, it is a picture of the most
  typical way the day unfolds, leaned only as far as the evidence goes.
