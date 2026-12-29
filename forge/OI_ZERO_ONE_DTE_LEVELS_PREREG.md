# oi-zero-one-dte-levels — do the levels of the options expiring today or tomorrow turn price away more than a line beside them?

**Pre-registered 2026-12-29, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `oi-zero-one-dte-levels` (one scored question, H1) |
| Branch | `claude/practical-curie-12zdcl` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-zero-one-dte-levels` |
| Data | our own nightly CME option captures (`oi_raw_<date>`, read through `/api/core/oi-raw`), 11 markets, capture days 2026-08-20 → 2026-12-29; OANDA M1 mid bars read through `/api/ohlc-range`; the archived daily vol forecast (`/api/vol-forecast/archive/range`). All past the 2026-08-21 lockbox cut: see §7b |
| Seed | `20261229` |
| Uncertainty | date-clustered bootstrap (all markets of one London date move together), B = 2000, percentile 95% interval |
| Scripts / outputs | `scripts/oi-zero-one-dte-levels/` → `analysis/output/oi-zero-one-dte-levels/` |
| Harness | own scripts. The book is built by the live code (`buildOIEntry` → `oiBookLegs`), and the touch rule is the live one (`js/srZones.js` `zoneTouchState`), so nothing is re-implemented |

Nothing live changes: no level, export or indicator is edited by this study.

## 1. The claim (required)

Owner, 2026-12-29: "0 day and 1 day options ... Assume the 0 day and 1 day levels are the most fought levels due to contract
expiry so people will fight for price to be away from the level."

Stated as a test: on a day when options expire today or tomorrow, the price levels made by THOSE options alone (where their
open interest is largest) are defended. When price reaches one, it turns away more often than it does at an ordinary price
beside it.

Mechanism offered: an option's gamma gathers at its strike as expiry nears (C.OG, Open Interest Lesson 5: about 5.5 times
larger with 1 day left than with 30, and all but gone away from the strike), so the hedging and the money at stake at that one
price are at their largest on the last day. Whether that makes a brake (price turns) or an accelerator (price goes through)
depends on who holds the options, which open interest does not show. So the claim is one-sided as the owner put it (turns
away), and the opposite sign is reported as its mirror.

## 2. Why it is not already settled (required)

Nothing banked scores a book made only of 0 and 1 day options against placebo lines (evidence check, 2026-12-29).

- `oi-level-map` (EXPLORATORY, not registered, never banked): 0–1 day walls on 35 dates held 53.7% vs 51.4% at placebos,
  +2.3pp [−4.2, +8.5], n 410. Same question, too few dates, run before two capture faults were known (DATA_SPEC #30, #31), no
  bug audit. This study is that look done properly on 3 to 4 times the dates.
- `wall-dte-style-h1` (underpowered): 0–7 days, on monthly and quarterly books that hold no daily options.
- `oi-wall-touch-patterns-a`, `oi-wall-touch-eur` (underpowered): "0–5 days" there means "near a monthly expiry".
- `oi-strike-cross-section-q2` (underpowered): every strike of the 0–7 day expiries, not the named levels of the 0–1 day book.
- `oi-profile-lines-s1` (null): the lines of the strongest-gamma book, whichever expiry bucket that is.
- `expiry-cut-pin` (null): does price END near the biggest expiring strike. Drift toward it +0.010 day-moves [−0.027, +0.047],
  ends-near +0.7pp [−1.5, +2.8]; the own-capture half −0.010 and −0.1. That bounds "finishes away from it" as well as "finishes
  at it", so the finish is NOT re-tested here. This study is about the touch.

## 3. Definitions, fixed in advance (required)

**Session.** A London calendar weekday D. Usable when the capture for D was saved on D before 12:00 London, its option table
differs from the previous capture day's for that market (a repeated table is a stale book), and `oiExpiryBasis` could place
each expiry on its own future (`ok`); otherwise the market-day is dropped and counted.

**The 0–1 day book.** The capture is run through `buildOIEntry` (stored spot and futures, no live quote) and `oiBookLegs`,
which gives every expiry in pair terms, on its own future's basis, with days counted to its real expiry date (the two
capture faults DATA_SPEC #30 and #31 are handled there). The book is the legs with `dte` 0 or 1: expiring on D or on D+1.
Quarterly index options that settle at the open of D are gone before the window and are left out (`isExpired` at the capture time).

**Levels** (each from the summed open interest of that book, strikes within 2.5 σ of the capture price, and only where the
level's own open interest is at least 50 contracts):

| Type | Definition |
|---|---|
| `cw` | the strike with the most call open interest at or above the capture price |
| `pw` | the strike with the most put open interest at or below the capture price |
| `big` | the strike with the most call + put open interest anywhere in the 2.5 σ window |
| `mp` | max pain of the book (`oiCalcMaxPain`), if within the window; its size is the open interest at the strike nearest it |

Levels within 0.05 σ of each other are one **site** (at their mean price, carrying every type that sits there).

**σ.** One day's move in price: the archived forecast `vol_annual / √252 × capture price`, the forecast made for D before
the session. No forecast for that market-day: dropped and counted.

**Knowable when.** The captured table is the previous settlement, public before the 06:45 London capture. Every touch counted
is after the capture time (`savedAtMs`).

**The window.** From the capture time to 22:00 London on D.

**The touch and the outcome** (the `oi-profile-lines` rule, `zoneTouchState` with k = 0.25): a site is armed by an M1 close at
least 0.25 σ away from it; touched when an M1 bar then trades at it; **held** if price gets 0.25 σ back the way it came before
0.25 σ through, **broke** the other way. The touch bar itself can only resolve as a break; a bar that does both is chop and is
counted, not scored. Unresolved at 22:00: counted, not scored. Only the FIRST touch of each site is scored.

**The control.** For every site, four placebo lines at ±0.25 σ and ±0.5 σ, dropped if within 0.10 σ of any real 0–1 day site
of that market-day. Same arming, touch and race. The comparison is hold rate at real sites minus hold rate at their placebos.

**Bars.** OANDA M1 mid candles (their own high and low, not built from closes), fetched as `price=M`.

**Sample.** Dates split in two halves at the median usable date, for the stability gate.

## 4. Hypotheses, expectation first (required)

| # | Question | Pre-registered expectation |
|---|---|---|
| H1 | E = hold rate at 0–1 day sites − hold rate at their placebos, first touch, all markets pooled | owner: **Yes, E > 0**. Mine, labelled a guess: no difference; every wider bucket came back within a few points of zero |
| **THE GATE** | E ≥ **+5pp** and the 95% interval's lower end > 0 and E > 0 in both date halves | |
| **THE MIRROR** | E ≤ −5pp with the upper end < 0 in both halves: the level is an accelerator. Reported as such; it would not be a pass of the owner's claim | |
| control | the same E computed for the placebo lines against THEIR own shifted lines (a line that is not a level). Must be within ±2pp of zero, or the design is biased and the verdict cannot be read | |

Verdicts: gate met → VALIDATED (in sample). Interval inside (−5, +5) → NULL. Otherwise → UNDERPOWERED.

Descriptive, no pass or fail weight (BH q = 0.10 across them, with the chance baseline):

- by type: `cw`, `pw`, `big`, `mp`
- by expiry: sites of the 0-day legs alone, of the 1-day legs alone
- **the mechanism check**: 0-day-only sites, first touches BEFORE that expiry stops trading (`expiryCutoffMs`) against first
  touches AFTER it, when the options no longer exist. If the claim is about the expiring contracts, the effect should be before the cut
- by market class: FX (6), gold, indices (4)
- by the core gamma sign at the capture (long / short)
- touch 2 and later
- time beside the level: share of the window's M1 closes within 0.10 σ of a site, real against placebo (less = avoided)
- sensitivity: no 50-contract floor; a 200-contract floor

## 5. Power — what this design can and cannot find (required)

No price has been read. The estimate is from `oi-level-map`'s exploratory 0–1 day cell: 410 real first touches on 35 dates
(about 12 a date) gave an interval half-width of 6.3pp, so an SE near 3.2pp at 35 dates.

| Cell | Planned n | SE (est.) | **MDE** (80% power, α 0.05) | Pass bar | Verdict by design |
|---|---|---|---|---|---|
| H1 pooled | about 85 usable dates → about 1,000 real first touches (fewer after the 50-contract floor) | about 2.0pp | **about 5.7pp** | 5pp | borderline: likely UNDERPOWERED at the bar |

So the honest forecast before running: this can rule a large effect (8pp and more) in or out, and may not be able to tell
+5pp from zero. The realised SE from the bootstrap replaces the estimate in the results, and the verdict word follows the
realised interval, not this table. Every descriptive cell is weaker than the pooled one.

## 6. Multiplicity (required)

One scored cell (H1), so no family correction. The descriptive cells are reported with Benjamini–Hochberg at q = 0.10 and the
number expected by chance; a survivor is a candidate for its own forward prereg, never a result. Intervals → p-values by the
normal approximation (`pFromCI`). Variants tried are limited to the ones listed above; any other is a POST-HOC amendment.

## 7. What this does NOT test (required)

- Not a trade: no spread, no entry or stop rule. A hold-rate edge of a few points may not survive costs.
- Not who holds the options. A pass would say the level turns price, not why.
- Not where price finishes (`expiry-cut-pin`, null), and not the range of the day.
- Not a change to any level, export or indicator. The owner asked for a review "without changing anything".
- Not out of sample. Every date is one the earlier exploratory look partly covered (2026-08-20 to 2026-10-16 overlap), so a
  pass is "in sample" and needs a forward record before any use.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data": our own captures only begin on the lockbox date, and daily and next-day expiries exist nowhere else, so every scored date is past the cut on purpose

## 8. What each verdict changes (required)

- **Pass** → ledger entry `validated` (in sample); a forward record is opened on captures after 2026-12-29 before any screen
  says more than "candidate". Nothing live changes on the strength of this run.
- **Null** → ledger entry `null`; the 0–1 day lines stay drawn as places price may reach, with the 50/50 read they have now.
- **Underpowered** → ledger entry `underpowered`, with the date count that would settle it at the realised SE.

A NULL or UNDERPOWERED verdict is reported only after the `bug-audit` agent has been through the scripts and output, and the
result is then read part by part from the descriptive cells listed in §4 (the registered decomposition).

## Amendments

### A1 — 2026-12-29 — POST-HOC (results seen)

The first scored run (+0.62pp [−4.52, +5.60], n 425 / 1,553, 91 dates, UNDERPOWERED) went to the `bug-audit` agent before it was
reported, and the audit returned FAULT FOUND. Each fault below was the code not doing what §3 says; each fix brings the code to
§3, and none adds a variant. The verdict word did not change. A post-hoc amendment can only demote or describe.

1. **Stale books were never dropped.** `levels.mjs` compared the whole pasted table, whose header changes daily, so the rule
   fired 0 times. It now compares each 0–1 day expiry's calls and puts by strike with the previous weekday capture's: 129
   market-days dropped (127 of them had been scored, 59 of the 425 real first touches).
2. **Roll-week FX levels were on the wrong future.** `buildOIEntry` stamps an entry with the run time and derives a futures
   carry at that time, so the 7–11 Dec FX captures (book on March, stored gap still December's) were placed 0.9 to 2.5 σ out
   instead of being dropped as September's were. The capture time now goes in and the run-time carry comes out: 36 more
   market-days dropped (25 had been scored). This is DATA_SPEC #31; §3 said it was handled and for those days it was not.
3. **An unregistered 20-contract floor per strike per expiry** (the `buildOIEntry` default `minOI`) moved the sites on 71
   market-days. Now `minOI: 1`.
4. **Four US30 rows were not a 0–1 day book** (no per-expiry table; the code fell back to the primary expiry). Dropped and counted.
5. **Morning-settled index quarterlies** were kept as 0-day legs (4 market-days) against §3's sentence. Left out.
6. **Placebos are now clear of every real 0–1 day site of the market-day**, whichever set it belongs to (the `d0` / `d1`
   cells had cleared only against their own set; 20 main placebos sat within 0.10 σ of a site under the 50 floor).

Not changed, disclosed: the capture price differs from the M1 close at the capture time by more than 0.25 σ on 22 market-days
of the first run (a blur in where the real sites sit, none in the placebos); the forecast file carries no per-day timestamp, so
"made before the session" rests on the store's own roll time (about 22:00 London on D−1); the halves split at the median of
dates with a scored event. Post-hoc description added to the results, no weight: H1 against the ±0.25 σ placebos alone and the
±0.5 σ placebos alone (a ±0.25 σ placebo's break threshold lies on the real site, so that arm is not independent of it).
