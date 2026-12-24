# Technical engine: plan

*2026-12-24. Status: phase 0 done; phase 2 (the swing function) built and checked 2026-12-24, read by nothing yet; phase 1 waits for the owner's marks. Owner's ask: "Macro bias -> fundamental analysis -> technical analysis, so I want to build engines around this
structure", and "write the plan for the technical engine". Follows `plans/CORE_BRAIN_ARCHITECTURE.md` and the state-engine contract in `plans/STATE_ENGINES_SPEC.md`.*

## 1. What it is

One core engine, `state-structure` (layer 3), that answers four questions for each market. Every page, Helix and the Ask agent read the same answer.

| # | Question | Example of the answer (made-up numbers) |
|---|---|---|
| 1 | **Where is price in its swings?** | Large swing: down from 3,747. Medium swing: up from 3,652, 40% given back |
| 2 | **What is the structure?** | Medium: higher high, higher low. Large: lower high, lower low |
| 3 | **How far is left today?** | 72% of a normal day's range used; chance today's high is already in |
| 4 | **What is nearby?** | Next levels above and below, with the chance of touching each |

It **describes**. It gives no long or short, no score out of 10, and never says a level will hold. It is the third step of the owner's chain:

| Step | Engine on the core today | State |
|---|---|---|
| Macro bias | `macro-outlook`, `macro-regime`, `cb-pricing` | built |
| Fundamentals | `fundamental-core`, `fair-value`, `release-scenarios` | built |
| Technicals | pieces only: `intraday-levels`, `range-used`, `session-refs`, `line-touch`, the terminal's level engine | **this plan** |

The one call per market stays with `bias-call`. This engine does not make a second one.

## 2. What the evidence allows

Checked against the Evidence Book on 2026-12-24.

**May be shown with its number (validated)**

| Read | Entry | Limit |
|---|---|---|
| Chance price touches any level | `level-p2-reach` | what kind of level it is adds nothing (`level-p2-identity`, null) |
| Chance today's high or low is already in | `extreme-in-probability` | mostly useful in the afternoon; not a reason to fade |
| Chance of being back at VWAP | `vwap-return-clock-odds` | gold and EURUSD only on our prices; it is what a random walk does |

**May be shown as description only**

| Read | Why |
|---|---|
| Swing points, structure, pullback depth | swing agreement across four timeframes was too rare to judge and leaned the wrong way (`mtf-structure-swing`, underpowered). Fib depths: no reaction (`swing-retrace-m1-*`, null) |
| Levels from different families close together | stacking adds about 1 point of *continuation* at a forecast line (`confluence-levels-effect`, context), not a bounce |

**Agreement between macro and technicals has been tested once, and it did not help.** `dbp-without-v1` (null, 2010 to 2026, 13 markets): structure calls that macro agreed
with earned 0.012R *less* than those it disagreed with [-0.047, +0.026]. Two limits: its structure was moving-average slope and one daily break rule, not swings, and its
macro side was the old V1 engine. So the three steps are shown side by side. Agreement is not a signal unless a new test says so.

**Not tested here:** break of structure on its own, sweeps of swing highs and lows, a graded count of level families (2, 3, 4 or more).

## 3. Swings: every size at once

The owner marked 11 swings on a gold chart (11 to 18 Dec 2026) that the page did not show, because it drew one size at a time.

| Swing size (1 = one normal day's move, about $70) | Swing points found, 11 to 22 Dec | Of the owner's 11 |
|---|---|---|
| 1 | 4 | 1 |
| 0.5 | 18 | 10 |
| 0.35 | 32 | 11 |
| 0.25 | 54 | 11 |

So the engine keeps **nested sizes: 0.35, 0.5, 1, 2 and 4**. Each point carries the largest size it counts at. 0.25 is left out: it adds 22 points and none that was marked.

This rests on one chart. **Gate for phase 1:** the owner marks at least 100 swings on `swing-pulls.html` over several markets (right, wrong, "a swing it missed", or drawn from scratch with the study's swings hidden, then Submit; read back with `shelf.mjs swing-marks`); the sizes are frozen from that, before
any outcome is looked at. The marks settle what counts as a swing. They do not show that a swing predicts anything.

Rules, taken from the study so research and live agree:
- The corrected swing function (`episodes(..., strict=True)`). The registered version missed the true extreme on 0.13% of pulls.
- Size is measured against volatility known before the day starts.
- A swing is **confirmed** only once price has reversed by its size. The current, unconfirmed leg is always labelled as such. Each point stores both times: when it
  happened and when it was known. Backtests may use only the second.

**One swing function.** At least a dozen files in `js/` find swings or pivots their own way. None is changed by this plan. New readers use this one; old readers move one at a time, each
proven identical or with the owner's yes to a change of meaning.

## 4. The answer it returns

The standard core envelope and state contract, one item per market:

```
swings:     [ { size, side, price, at, knownAt } ]            // latest few per size
legs:       [ { size, dir, from, to, confirmed, givenBackPct } ]
structure:  [ { size, state } ]                                // up | down | mixed | too early
range:      { usedPct, highInPct, lowInPct }                   // copied from range-used and the extreme-in table
levels:     [ { price, families, distanceSigma, touchPct } ]   // from intraday-levels, session-refs, oi; odds from js/levelReach.js
evidence:   [ entry ids behind each number ]
```

- `structure` per size: **up** = last confirmed high and low both higher than the ones before; **down** = both lower; otherwise **mixed**.
- `families` lists what is at the price. It is not turned into a strength rating.
- Swing fibs: pullback depth only. They are not listed as levels here. Whether they stop counting in the range-line rating is a separate, still open, owner decision.
- Nothing is recalculated that the core holds: range used, levels, options and touch odds are read, not rebuilt.

## 5. Build order

| Phase | Work | Finished when |
|---|---|---|
| 0 | Swing page shows every size together | the owner's 11 gold swings are visible (done with this plan) |
| 1 | Owner marks swings; sizes frozen | at least 100 marks, several markets, sizes written here with the date |
| 2 | `js/core/swings.js`: the Python function in JavaScript | same swings as Python on a fixture of 5 markets, 0 differences; a changed-future test passes. **DONE 2026-12-24**, ahead of phase 1 because the sizes are a setting: 34 markets, six sizes, full history, 3,106,943 swings, 0 differences (`js_parity.json`) |
| 3 | `js/core/stateStructure.js` in shadow, registered on layer 3, saved daily | 34 markets answer; one week of saved days; range and level numbers equal to the ones the site already shows |
| 4 | One view in the desk terminal: the chain macro, fundamentals, technicals, side by side for a market | the owner accepts it on screen |
| 5 | Helix and the Ask agent read it, description only | the published-text checks pass |
| 6 | Research, each with its own registration | section 6 |

**Bars.** The biggest swings need months of history. Loading that on every restart would add to the memory spikes, so the nightly job stores the swing state per market and the day adds
only its own bars. The function keeps a small state per market and size, so nothing is reloaded.

Measured 2026-12-24, swings found on 1-minute bars that 5-minute bars also give:

| Size | 0.35 | 0.5 | 1 | 2 | 4 |
|---|---|---|---|---|---|
| Same swing | 95.1% | 97.2% | 99.0% | 99.4% | 99.7% |

So sizes 1 and up can run on 5-minute bars. Sizes 0.35 and 0.5 should use 1-minute bars, or the live chart will sometimes differ from the study.

## 6. Research this makes possible

Not needed for the build. In this order, one at a time, each against a named benchmark and with its pass mark written first:

1. **Break of structure:** after price breaks the last confirmed swing, does it go further than after passing a made-up level at the same distance?
2. **Sweeps:** after price passes a swing point and comes back, is the next move different from the same pattern at a made-up level?
3. **The chain:** does structure from swings, agreeing with the current macro engine, beat each alone? This reopens `dbp-without-v1` with both inputs changed, and has to say so.

A pass would let that one read count towards a call. Until then the engine stays description.

## 7. What this does not do

No trades, no change to any bot, no change to the forecast ranges, no new bias, no removal of any existing page or level. Anything removed later needs the owner's yes.

## 8. Decisions for the owner

1. **Go ahead with phases 1 to 3?** Phase 1 needs the marks.
2. **Swing sizes.** Proposed 0.35, 0.5, 1, 2, 4, to be settled by the marks.
