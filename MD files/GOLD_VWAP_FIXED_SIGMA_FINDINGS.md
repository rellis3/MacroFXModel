# Gold — VWAP Fixed-Sigma Band Atlas (Findings)

**Question.** Put integer σ bands (±1σ…±7σ) around the session VWAP on gold,
where **1σ is FIXED at session open** from the prior 20 sessions' RMS deviation
from their own running VWAP (the "VWAP moves, sigma is frozen" construction of
the owner's reference Pine study, with integer bands replacing the 0.5 steps).
What actually happens at and after a band touch, and which context — session,
VuManChu/WaveTrend, trend state, approach character — changes it?

This is a **reference book** built to `REFERENCE_ENGINE_PLAYBOOK.md`, not a
signal search: no after-cost gate, descriptive outcomes, the OOS-holding gate
(`annotateHolds`, shared with Level Atlas) deciding what counts as a finding.

**Prior art it must not be confused with:** `VWAP_REVERSION_FINDINGS.md`
tested *trading* the ±2σ band built from the session's OWN developing σ
(bands widen as the day gets wild) — null, 0/26 pairs. Here the σ is
historical, so a wild day stretches *through* the bands instead of inflating
them — a genuinely different geometry — and the question is descriptive.

**Pre-registered expectations (before running):** touch frequency falling with
k; the out/back race near coin-flip or mildly reversion-leaning; no standalone
fade edge expected (the 0/26 null above sets the prior); context dims might
hold, session structure the most likely.

---

## The unit (one row =)

One fresh touch (previous close inside → this bar's extreme reaches the band,
the Pine close-inside re-arm) of one integer σ band of the UTC-day session
VWAP, with 1σ frozen at session open as the median of the prior 20 sessions'
RMS deviation from their own running VWAP; outcome = does price reach the
**next band out** before falling **one band back** (a symmetric 1σ race on
moving barriers), plus fade-oriented MFE/MAE over the next 60 minutes,
did-it-tag-VWAP, and re-entry.

**Data:** local OANDA gold M1 parquet, 2016-01-18 → 2026-08-20, 2,734 sessions
walked (10 warm-up skipped). First-touch book (ordinal 1 only), OOS split at
2022-03-21 (60/40). Engine: `js/vwapFixedSigmaEngine.js` (causality-tested:
perturb-the-future, fixed-σ-not-widened, session isolation). Runner:
`scripts/run_gold_vwap_sigma.mjs`. Controls:
`scripts/run_gold_vwap_sigma_controls.mjs`.

---

## 1. How often each band is even reached (the ladder itself)

% of sessions whose price tags each band at least once:

| band | +σ (up) | −σ (down) |
|---|---|---|
| 1σ | 82.7% | 81.3% |
| 2σ | 47.8% | 49.0% |
| 3σ | 23.7% | 24.6% |
| 4σ | 11.4% | 12.4% |
| 5σ | 5.9% | 6.7% |
| 6σ | 3.0% | 3.9% |
| 7σ | 1.4% | 2.1% |

Nearly perfectly symmetric up/down, and each extra σ roughly **halves** the tag
rate — a fat, geometric ladder, nothing like a Gaussian fall-off (a normal
distribution would make 4σ+ tags vanishingly rare, not a monthly event). ±5σ
to ±7σ exist but are rare: n = 38–182 first touches over a decade — read those
cells' numbers as small-sample.

## 2. The base race — and the tautology the control caught

Per band, first touches: continuation (`out` = next band before one band back)
vs reversion (`back`), IS/OOS; fade-oriented MFE/MAE (σ units, 60-min window);
% that go on to tag VWAP itself; median minutes to resolve.

| band | n IS/OOS | out% IS/OOS | back% IS/OOS | MFE σ (IS) | MAE σ (IS) | VWAP hit% (IS) | med resolve (IS) |
|---|---|---|---|---|---|---|---|
| +1σ | 1333/927 | 31.6/30.7 | 65.2/66.0 | 0.64 | 0.76 | 84 | 89m |
| +2σ | 779/527 | 30.0/31.9 | 64.6/61.1 | 0.91 | 1.01 | 57 | 33m |
| +3σ | 390/257 | 29.5/30.0 | 65.6/62.3 | 1.08 | 1.20 | 40 | 21m |
| +4σ | 184/129 | 33.7/35.7 | 62.0/56.6 | 1.31 | 1.45 | 34 | 11m |
| +5σ | 92/68 | 28.3/41.2 | 69.6/51.5 | 1.47 | 1.67 | 28 | 8m |
| +6σ | 47/34 | 29.8/26.5 | 68.1/70.6 | 1.43 | 1.93 | 23 | 3m |
| +7σ | 23/15 | 43.5/53.3 | 56.5/46.7 | 1.69 | 2.86 | 30 | 1m |
| −1σ | 1327/897 | 33.2/31.8 | 65.0/65.2 | 0.69 | 0.76 | 87 | 70m |
| −2σ | 824/516 | 31.9/29.1 | 63.6/65.1 | 1.05 | 1.04 | 63 | 21m |
| −3σ | 416/256 | 32.9/33.2 | 63.5/64.1 | 1.18 | 1.25 | 39 | 11m |
| −4σ | 213/127 | 34.3/37.8 | 63.4/58.3 | 1.29 | 1.44 | 24 | 8m |
| −5σ | 109/73 | 35.8/30.1 | 64.2/69.9 | 1.55 | 1.72 | 23 | 5m |
| −6σ | 65/42 | 33.8/21.4 | 64.6/76.2 | 2.04 | 1.69 | 26 | 2m |
| −7σ | 34/23 | 35.3/34.8 | 64.7/56.5 | 2.40 | 1.94 | 27 | 0m |

At first glance: "price falls back 2:1 from every band — mean reversion!"
**That reading is a tautology, and the control proves it.** The identical
engine run on a seeded driftless **random walk** (no mean reversion by
construction) produces the same shape:

| band | random-walk out% | random-walk back% | gold out% (IS) |
|---|---|---|---|
| ±1σ | 30.3 | 65.6 | 31.6–33.2 |
| ±2σ | 25.1 | 63.0 | 30.0–31.9 |
| ±3σ | 20.0 | 62.3 | 29.5–32.9 |
| ±4σ | 20.8 | 52.8 | 33.7–34.3 |

The mechanism: the deviation coordinate (price − VWAP) shrinks even when price
stands still, because the VWAP keeps averaging toward price. "Back" is partly
the *line catching up*, not price reverting. So:

- **There is no evidence of exploitable mean reversion at any integer band.**
  Gold's back-rates match a random walk's; if anything gold's out-rates at
  2σ–4σ run ABOVE the control's (30–38% vs 20–25%) — gold *continues more*
  than chance in this coordinate, consistent with real vol clustering
  (touching a band means it's an active day).
- **Fading is adverse-heavy at every band.** 60-min fade MFE < MAE at
  essentially every band, and the gap widens at the extremes (+7σ: MFE 1.7σ
  vs MAE 2.9σ — a 7σ tag is usually a news candle still travelling). The
  "VWAP hit%" column falls from 84% at 1σ to ~25% at 4σ+: the further out the
  tag, the *less* likely a full same-day reversion to fair value, not more.
- This independently reconfirms the platform's standing VWAP-band null
  (`VWAP_REVERSION_FINDINGS.md`) from a different construction.

## 3. What DOES hold: the OOS-gated context findings

85 dimension-buckets cleared the shared holds gate (same sign both halves,
n≥30 both, |Δ|≥3pp both). **Chance baseline, measured not assumed**: shuffling
outcomes within each cell and rebuilding the book 20× yields a mean of **41.5**
survivors (range 20–53). 85 > every permutation, so real structure exists —
but any *individual* survivor is ≈50% likely to be noise. Only **themes
repeated across cells/sides** count, and one more filter applies: the
random-walk control was tabulated on the same dimensions, and several
"findings" reproduce on it — those are coordinate mechanics, not gold.

### Killed as mechanical (the control reproduces them — do not trade, do not cite)

| dimension | gold Δout (±1σ) | random-walk Δout | verdict |
|---|---|---|---|
| `vwapDrift` with/against | −7.5 / +7.1 | −7.3 / +6.7 | mechanical (barrier motion) |
| `churn` driven/churned | −8.8 / +4.2 | −7.8 / +4.4 | mechanical |
| `otherSideMaxBand` none/1 | −5.2 / +7.6 | −3.0 / +5.8 | mostly mechanical |
| `sessionPos` early/mid | −4.9 / +6.4 | −3.5 / +7.6 | mechanical |

(Notably, Level Atlas's biggest finding — churn — does NOT transfer to this
coordinate system as a market fact; here the coordinate itself manufactures
it. Same word, different geometry.)

### Held, non-mechanical themes (the real content)

**a) Session clock is the main structure.** The control has no clock, so none
of this can be mechanical:
- **Asia touches revert more.** ±1σ Asia Δout −5 to −6.3pp both halves, both
  sides; +2σ Asia OOS −9.6pp; Wednesday-Asia the strongest single cells
  (−13.5pp IS / −10.1pp OOS on −1σ). Interpretation note: the σ is a
  whole-session unit, so a band tag inside quiet Asia is a relatively bigger
  local event — and it tends to come back.
- **NY, and especially the London/NY overlap (12:00–16:00 UTC), continue
  more.** `overlapWindow=true` holds on 5 separate cells, all positive (up|1
  +7.4 IS / +12.4 OOS; dn|4 +8.1/+8.5); NY session positive on ±1σ/±3σ.
  A band tag during the deep-liquidity window is likelier to be a real move
  going further.
- Day-of-week flavors: Friday leans continuation (both sides), Wednesday-Asia
  strongly reversion. Thinner slices — treat as sub-cases of the session theme.

**b) Touch-bar candle rejection reads the right way.** 8 sign-consistent held
cells: wick-rejection at the band → less continuation (up|2 −10.3/−6.0);
full-body acceptance → more (dn|2, dn|3, dn|4, +5σ all positive, e.g. up|5
accept +4.4 IS / +13.8 OOS). The control shows no systematic accept-bias, so
this is real price behaviour, not mechanics.

**c) Approach character — and here gold is OPPOSITE to the mechanical
baseline.** On the control, a slow grind into the band mildly favours
continuation (+4.3). On gold it strongly favours reversion (grind −9.4/−9.9
up|1, −10.1/−5.0 dn|1, med −6 to −12 on ±2σ), while a spike approach mildly
favours continuation. A grinding drift into a fixed-σ band dies; a fast
arrival keeps going. Because the sign *flips* vs the control, this is the
cleanest genuinely-gold price-action finding in the book.

**d) WaveTrend / other system indicators: mostly nothing.** `wtState`,
`wtMtf`, `wtSlow`, `momAdx`, `htfTrend` produce scattered survivors with
*inconsistent signs across sides* (e.g. wtSlow counter is +9.9 on up|1 but
negative on dn|1) at counts consistent with the ~42-survivor noise floor.
Honest read: **no reliable VuManChu/ADX/4h-trend conditioning of fixed-σ band
touches was found on gold.** The one borderline: 4h EMA trend at ±4σ
(with +3.1/+3.8, against −7.5/−6.7, both directions consistent on up|4) —
plausible (deep tags continue when the 4h trend backs them) but single-cell;
needs the cross-instrument sweep before believing it.

---

## 4. Verdict, plainly

- **Built and causality-tested** — engine, tests, book, controls all
  reproducible. "Built" ≠ "edge": nothing here is a trading claim.
- The fixed-σ construction gives gold a clean, stable **ladder fact-sheet**
  (§1) and honest per-band excursion numbers (§2) — usable as reference for
  sizing/expectations around VWAP-relative stretches.
- The apparent 2:1 reversion from every band is **mechanical**; there is no
  standalone fade edge, and 60-min fade MAE exceeds MFE at every band. The
  fade idea stays null, now from a second geometry.
- What survives honestly: **when** the touch happens (Asia revert / NY-overlap
  continue), **how the touch bar looks** (reject vs accept), and **how price
  arrived** (grind dies — sign-flipped vs the control). WaveTrend/ADX/4h-trend
  conditioning: not found.

## 5. What would extend or change this

1. **Cross-instrument sweep** — DONE, see §7c: session clock, grind-dies and
   reject/accept replicate on EURUSD/GBPUSD/USDJPY; the WaveTrend conditioning
   does not (gold-only). The remaining 22 pairs are one command away
   (`scripts/run_vwap_sigma_sweep.mjs`).
2. **Session anchor sweep** — UTC-day is the Pine convention; a London or NY
   anchored VWAP changes what "the session" means for gold specifically.
3. **σ-definition A/B** — RMS-around-VWAP (this) vs the developing
   volume-weighted σ (`computeSessionVwap`'s `sd`) vs the daily forecast σ:
   same touches, three band units, which coordinate is least mechanical?
4. If any theme is ever taken toward trading, that is a separate,
   harness-gated exercise (costs, `summarizeSplit`, pre-registered outcomes) —
   this book deliberately stops short of it.

## 6. Stage 2 — the trade-level test (impulse trigger → entry zone)

The owner's follow-up: *"when should a trade open from the VWAP high/low or
back to VWAP? an impulse move happens (30m/1h/4h) — some trigger which unlocks
an entry zone and kicks in a trade."* That crosses from reference book into
signal search, so it runs as a separate, costed, harness-gated exercise:
`js/vwapImpulseEntryV1Engine.js`, reusing `detectH4Impulses` (the existing
causal impulse brick — timeframe-agnostic), the same VWAP/fixed-σ math as the
atlas (equivalence-tested), `walkBars` fills, ATR(15m)×1.5 stops, 0.020%
round-trip cost, `summarizeSplit` IS/OOS.

Two opposite hypotheses through one flow, minimal-DOF, pinned in the engine
header:

- **A `pullback_continuation`** — a closed 30m/1h/4h impulse bar unlocks a
  with-impulse limit entry at the session VWAP for 240 min; target = the
  impulse extreme, stop = 1.5×ATR(15m). "Back to VWAP" as continuation entry.
- **B `band_reentry_fade`** — an impulse closing beyond the fixed +2σ/−2σ band
  arms a fade; the first M1 close back inside the band (the Pine study's
  re-entry event) fires an entry toward VWAP; target = VWAP, stop = 1.5×ATR.

**Pre-registered before running** (this section written first, results filled
in after): "worked" = OOS per-trade t > 2 with positive mean, OOS n ≥ 30, and
positive gross (cost-back-out) — anything else is null. Priors: the atlas is
descriptive evidence only; fade MFE<MAE at every band argues against B;
spike-continues/grind-dies + the NY-overlap theme argue mildly for A; every
entry-trigger family tested in this repo (vwapReversion,
vwapSessionReversion, impulseEmaRange) has come back null after costs.
Default expectation: **null for both**; if either shows anything, more likely
A. One labeled sensitivity (not headline): A restricted to entries in the
London/NY overlap (12:00–16:00 UTC), the book's held continuation window —
one added DOF, stated as such.

**Results (gold, same M1 archive, costed, OOS = last 40%):**

| mode | trigger | OOS n | OOS mean/trade | OOS t | OOS win% | OOS gross |
|---|---|---|---|---|---|---|
| A continuation | 30m | 933 | −0.0022% | −0.29 | 58.1% | +0.018% |
| A continuation | 1h | 658 | −0.0276% | −2.97 | 50.0% | −0.008% |
| A continuation | 4h | 202 | +0.0086% | +0.37 | 45.0% | +0.029% |
| B re-entry fade | 30m | 379 | −0.0469% | −2.55 | 36.7% | −0.027% |
| B re-entry fade | 1h | 306 | −0.0700% | −3.44 | 33.7% | −0.050% |
| B re-entry fade | 4h | 155 | −0.0018% | −0.06 | 37.4% | +0.018% |
| A, overlap-only (sensitivity) | 30m | 496 | −0.0151% | −1.29 | 50.8% | +0.005% |
| A, overlap-only (sensitivity) | 1h | 290 | −0.0315% | −2.20 | 48.3% | −0.012% |
| A, overlap-only (sensitivity) | 4h | 79 | +0.0158% | +0.33 | 39.2% | +0.036% |

**Verdict against the pre-registered bar: NULL for both modes, at every
trigger timeframe.** No cell reaches OOS t > 2 positive; the best cells
(4h continuation, +0.37 and +0.33) are statistically indistinguishable from
zero on small n. In-sample tells the same story (nothing positive), so this
is not an OOS decay — the mechanic never had an edge to decay.

Two honest observations inside the null, both consistent with the book's
descriptive findings rather than contradicting them:
- The **fade loses more, and more consistently, than the continuation**
  (OOS t −2.55/−3.44 vs −0.29/+0.37) — exactly the direction §2's MFE<MAE
  and §3's grind/spike asymmetry pointed. The book's description and the
  trade test agree; neither yields a tradeable number.
- The continuation's shape is >50% win rate with negative mean: the target
  (the impulse extreme) is near, the 1.5×ATR stop is wide, and the cost eats
  the remainder — a payoff-geometry problem as much as a signal problem.
- The overlap-only filter (the book's held continuation window) does not
  rescue any cell — a held *descriptive* context does not convert into an
  after-cost entry edge here. This is the expected relationship between the
  two layers, now demonstrated rather than assumed.

Per the pivot rule, structurally different angles NOT yet tested (no
prediction attached): asymmetric exits (time-stop or trailing instead of the
fixed extreme target — the geometry note above says the exit, not the entry,
is where this dies); gating A on the book's *touch-bar* held themes
(candleReject accept / spike approach) rather than the calendar window;
impulse-range levels (`impulseLevels`) as the zone instead of VWAP; and the
cross-instrument sweep before any of that, to know if gold is even the right
instrument for the question.

## 7. The return-to-VWAP book — the question behind the question

The owner's actual interest, stated after §6: *"price hits x σ in different
volatility sessions / times, maybe with VuManChu momentum, and always returns
to VWAP — trend that via levels of analysis."* Same touch rows, new gated
outcome: **did price return to VWAP** — with two honesty rules that turned
out to be load-bearing:

1. **Fixed horizon, not "before session end."** The first draft used
   return-before-session-end and produced huge `sessionPos=late Δ−40pp`
   "findings" — pure clock truncation (a late touch has less time left; NY is
   simply late in a UTC day). Fixed: outcome = **returned within 240 min**,
   and only touches with ≥240 min of session remaining are eligible (§6.5
   exclusion). Everything below uses that metric.
2. **Read against the random-walk control** — a random walk also "returns to
   VWAP" because the VWAP converges toward price.

### 7a. The headline: the return is real, and much bigger than the artifact

Return-to-VWAP within 240 min, first touches, gold vs the identical engine on
a driftless random walk:

| band | gold (IS/OOS) | random walk |
|---|---|---|
| ±1σ | 61–66% / 59–65% | 53.5% |
| ±2σ | 39–46% / 38–40% | 19.3% |
| ±3σ | 29–30% / 27% | 4.8% |
| ±4σ | 15–26% / 17–19% | 0.0% |

At ±1σ the "price always returns to VWAP" impression is mostly the
coordinate artifact (61% vs 53.5% — modest excess). **At deep bands it is
overwhelmingly real**: a 3σ stretch returns ~6× more often than a random
walk's, a 4σ stretch returns when a random walk's essentially never does.
The intuition from the charts survives the control — at depth. Median time
to return: ~70–100 min at 1–3σ, lengthening with depth.

### 7b. The "levels of analysis" conditioning (gold, OOS-gated)

108 held findings vs a measured permutation baseline of 38.2 (range 29–52
over 20 shuffles) — **~3× the noise floor, the strongest conditional
structure of anything in this study** (the race book ran 85 vs 41.5). The
themes:

- **Session (time layer) — the biggest.** Deep-band (2–3σ) return rates:
  Asia 53% / London 38% / NY 20%. A deep stretch during NY is a real move
  that stays gone; the same stretch in Asia/London snaps back. Held OOS
  across many cells and both sides.
- **VuManChu / WaveTrend (momentum layer) — real on gold, gold-only.**
  At 3σ, WT-neutral touches return 42% vs 25% for WT-extended (held OOS on
  dn|3 +13.4/+25.1, up|3 +8.9/+12, dn|2 +10.3/+4.7; coherently, a fully
  "with" MTF stack at 4–5σ almost never returns within 4h: dn|5 3.5%/2.9%).
  The random-walk control is FLAT on this dimension (Δ±1pp), so it is not
  mechanical — a *drift* to a deep band snaps back, a *momentum move* to the
  same band doesn't. **Caveat that keeps it honest: it did NOT replicate on
  the FX majors (§7c) — treat as a gold-specific, medium-confidence finding
  pending forward validation.**
- **Volatility regime (vol layer) — thin.** Heavy-σ regimes return slightly
  more at deep bands (3σ: 34% vs 27% normal), one OOS-held cell; quiet
  regimes also edge above normal. Not a clean monotone — the weakest of the
  three layers, reported as such.

### 7c. Cross-instrument replication (EURUSD, GBPUSD, USDJPY — pre-named checks)

The six theme checks were fixed from the gold books BEFORE the sweep ran
(a replication, not a second fishing pass). ~2,747 sessions each:

| check | EURUSD | GBPUSD | USDJPY | replicates? |
|---|---|---|---|---|
| deep-band return≤240m (gold 34%, control 16%) | 46.5% | 46.2% | 47.8% | ✅ even stronger |
| NY returns least (gold: NY 20%) | NY 27.9% (min) | NY 24.0% (min) | NY 23.4% (min) | ✅ all three |
| WT neutral ≫ extended | flat | flat | slightly reversed | ❌ gold-only |
| race: Asia out% < NY out% | 22.3 < 38.5 | 27.6 < 32.6 | 24.8 < 33.2 | ✅ all three |
| race: grind < spike | 22.0 < 34.4 | 25.5 < 36.3 | 23.5 < 31.1 | ✅ all three |
| race: reject < accept (±2σ) | 24.0 < 34.3 | 26.2 < 32.8 | 25.8 < 35.8 | ✅ all three |

One nuance: *which* session mean-reverts most is instrument-specific (gold
and USDJPY: Asia highest; EURUSD/GBPUSD: London highest, their Asia being a
dead session) — the universal form is "**deep stretches made during NY don't
come back; stretches made in the quieter sessions do**", plus grind-dies and
reject/accept, which generalize everywhere. Each pair's own return book also
carries more held findings than its race book (116–154 vs 73–85) —
return-to-VWAP is the more conditionable outcome across the board.

### 7d. §6 addendum — the exit-geometry pivot, also null

Per §6's own note that the continuation died on payoff geometry, the same
entries were re-run with a time exit (60-bar mark-to-close, stop still live)
instead of the impulse-extreme target: OOS t −1.3 (30m) / −3.7 (1h) / +0.02
(4h). Null — the exit was not the missing piece either.

## 8. Asia/Monday range-fib levels × VWAP (the owner's third idea)

Two parts, per the request "use the Asia daily / Monday weekly fib extensions
as entry zones and trade VWAP".

### 8a. The descriptive question first: does being AT a range line change band behaviour?

Added as a dimension (`rangeConf`) to the atlas itself — touch within
0.15×fixed-σ of an Asia-range (5m-body, 00:00–06:00 London) or Monday-range
(15m-body) fib level, using `rangeFibEngine`'s own range builders and
`fibProjection`'s grid (|level| ≤ 4), causally gated (Asia levels only after
Asia closes; Monday levels only Tue–Fri). Gold result: **no coherent effect.**
Bucket shares are healthy (none 50% / asia 31% / monday 11% / both 9%), but
deltas are ±3–6pp with signs flipping between bands and sides (e.g. asia-level
+3.3pp at ±1σ but −6.4pp at +3σ), survivor counts at the books' noise floor,
and the return-book cells slightly NEGATIVE (at-a-line touches return
marginally less). Consistent with the repo's standing S/R falsification
(`LEGO_MODULES.md` §1m). Checked on the FX majors below alongside the trade
run.

### 8b. The two trade rules, as worded — pre-registered

`js/rangeFibVwapEntryV1Engine.js` (composes rangeFibEngine's builders,
fibProjection, the atlas σ, `causalAtr`, `walkBars`; costs on; 30-bar VWAP
warmup; one trade/day/rule; pinned thresholds 0.5σ "on VWAP" / 2σ
"stretched"):

- **A `line_on_vwap_extension`** — a ladder level lying within 0.5σ of VWAP
  is touched → enter in the ladder direction, target the next level out,
  stop 1.5×ATR(15m).
- **B `line_fade_stretched`** — a level ≥2σ from VWAP is touched → fade to
  VWAP, stop 1.5×ATR beyond.

**Pre-registered before running** (this text written first): "worked" = OOS
per-trade t > 2, positive mean, OOS n ≥ 30, positive gross. Priors: §1m's S/R
null, §6/§7d's entry nulls, and 8a's flat descriptive read all point the same
way — expectation **null for both**, on gold and the majors alike.

**Results (gold + EURUSD + GBPUSD + USDJPY, costed, OOS = last 40%):**

| rule | instrument | OOS n | OOS mean/trade | OOS t | OOS gross |
|---|---|---|---|---|---|
| A extension | gold | 1066 | −0.0229% | −2.90 | −0.003% |
| A extension | EURUSD | 1088 | −0.0133% | −4.65 | −0.001% |
| A extension | GBPUSD | 1088 | −0.0144% | −4.34 | −0.002% |
| A extension | USDJPY | 1064 | −0.0177% | −4.10 | −0.006% |
| B fade | gold | 768 | −0.0222% | −1.55 | −0.002% |
| B fade | EURUSD | 743 | −0.0067% | −1.00 | +0.005% |
| B fade | GBPUSD | 742 | −0.0125% | −1.77 | −0.001% |
| B fade | USDJPY | 678 | −0.0253% | −3.02 | −0.013% |

**Verdict against the pre-registered bar: NULL, both rules, all four
instruments** — as expected. The extension rule loses steadily and
significantly (gross ≈ 0: it is a coin flip that pays the spread); the fade
rule is null-to-negative everywhere.

The §8a dimension check on the FX majors: same picture as gold on the return
outcome (flat/mixed, ±2pp). One weak but sign-consistent descriptive note,
reported without a trade claim: at ±1σ, touches AT an Asia-fib level lean
continuation vs touches at no level on all four instruments (asia +1.5 to
+4.6pp, none −2.9 to −7.0pp) — small, and gold's own +3σ cell flips sign, so
this is a footnote, not a theme.

## 9. The stacked fade — the one entry the books themselves point at

The only entry candidate the data suggested (§7's own closing note), run at
the owner's request with the multiple-selection risk stated up front: **the
conditions below were chosen by looking at the mined books, so even a passing
number here would need forward validation before belief.** This is the test
that decides whether the descriptive structure converts to an after-cost
entry at all.

**Mechanics (pinned):** first touch of a ±2σ or ±3σ band with ≥240 min of
session remaining; entry at the NEXT bar's open (the touch bar must complete
— the reject gate reads it), toward VWAP; TP = VWAP as of the touch (frozen);
SL = 1.5×ATR(15m) beyond; exit capped at 240 min (mark-to-close) — the exact
window the return book measures. One trade per day (first qualifying). Costs
on (0.020%/0.012%).

**Three pre-registered variants, no sweep:**
- **V0 baseline** — no gates (the named benchmark floor; §2/§6 say this loses).
- **V1 core** — touch NOT in NY session AND touch-bar `candleReject=3·reject`.
  All four instruments (both gates replicated cross-market in §7c).
- **V2 gold-only** — V1 AND `wtState=2·neutral` (the gold-only WT finding).

**Bar (same as every trade test here):** OOS per-trade t > 2, positive mean,
positive gross, OOS n ≥ 30. If OOS n < 30 the verdict is "insufficient n",
not pass or fail.

**Results (costed, OOS = last 40%):**

| variant | instrument | OOS n | OOS mean | OOS t | OOS gross |
|---|---|---|---|---|---|
| V0 baseline | gold | 852 | −0.008% | −0.64 | +0.012% |
| V0 baseline | EURUSD / GBPUSD / USDJPY | 831 / 827 / 755 | −0.008 / −0.015 / −0.017% | −1.3 / −2.4 / −2.3 | ≈0 / −0.003 / −0.005% |
| V1 core | gold | 120 | −0.011% | −0.37 | +0.009% |
| V1 core | EURUSD | 93 | +0.0005% | +0.03 | +0.013% |
| V1 core | GBPUSD / USDJPY | 112 / 102 | −0.043 / −0.032% | −2.59 / −1.82 | −0.031 / −0.020% |
| V2 gold+WT | gold | 30 | −0.092% | −1.52 | −0.072% |

**Verdict: NULL against the pre-registered bar, every variant, every
instrument.** The best cell (EURUSD V1, t +0.03) is exactly zero. The fully
stacked V2 — the books' own favourite conditions — was the WORST cell OOS
(−1.52 at the minimum n), which is what over-selection on mined data looks
like. Conclusion, now demonstrated three separate ways (§6, §8b, §9): the
descriptive structure in these books, real as it is, does not convert into an
after-cost entry by gating touches. The books' honest use is expectations and
exits around edges that exist elsewhere, not entry generation.

### 9a. Addendum (2026-08-27) — ±3σ only, gated on raw WaveTrend sign vs zero

Owner's follow-up, gold only, pre-registered before running: same mechanics
(entry next bar open, TP=VWAP-at-touch frozen, SL=1.5×ATR15m, 240min cap, one
trade/day, costs on) restricted to the **±3σ band alone** (not pooled with
2σ), tested "regardless" (V0) against a new gate — `requireMomentumAgree`:
fade only when the RAW WaveTrend oscillator is still on the **same side of
zero** as the extension at the touch (sell only if wt1>0 at an upper touch,
buy only if wt1<0 at a lower touch) — the opposite bet from V2's `wtState=
2·neutral` gate above, which requires momentum to already be UN-extended.
Engine: `js/stackedFadeV1Engine.js`'s new `requireMomentumAgree` config
(reuses the same touch rows, now carrying `wtStateValue` — raw wt1 — added
alongside the existing `wtState` bucket). Runner: `scripts/
run_third_band_momentum_fade.mjs`.

| variant | OOS n | OOS mean | OOS t | OOS win% | OOS gross |
|---|---|---|---|---|---|
| V0 band-3-only (regardless) | 460 | −0.0321% | −1.68 | 37.0% | **−0.0121%** |
| V-momentum (wt1 agrees) | 457 | −0.0329% | −1.72 | 37.2% | **−0.0129%** |

**Verdict: NULL, both variants — consistent with, not a new instance beyond,
§9's standing null.** Two things worth stating plainly rather than burying:

1. **The momentum-agree gate barely filters anything** (pool 1,260 → 1,243,
   ~1.3%) — because a fresh, genuine 3σ extension almost always already has
   the raw oscillator on the same side as the move (that's what a momentum
   oscillator does during a real extension). As specified, this condition is
   close to a no-op against the unconditional population, not a distinguishing
   filter the way `wtState=2·neutral` was — so it isn't really testing a
   separate hypothesis from V0 here, and the near-identical numbers above
   reflect that, not a coincidence.
2. **Restricting to 3σ alone is gross-negative even before costs**
   (−0.012 to −0.013%), unlike the pooled 2σ+3σ V0 baseline earlier in this
   section (gross +0.012%, lost only to costs). The raw price path around an
   isolated 3σ touch loses money on this exact entry/exit geometry, not just
   after transaction costs — a materially different (worse) statement than
   the pooled result, worth knowing on its own.

## 10. σ-definition A/B — the frozen unit wins

Same touch walk (`sigmaMode` in the engine; default path pinned unchanged by
the test suite) under three band units, each read against the random-walk
control run under the SAME unit. Tag% here counts a day tagged if EITHER side
touched (pooled), so it reads higher than §1's per-side table. Metric =
gold-minus-control **excess** (the non-mechanical information content):

| unit | 3σ tag% (gold) | race excess 3σ/4σ | return≤240 excess 2σ/3σ/4σ |
|---|---|---|---|
| **fixedRms** (this study) | 44% | +11.4 / +14.3 | **+21.9 / +23.6 / +19.1** |
| developing (classic self-widening) | 97% | +9.8 / +16.4 | +2.9 / +4.3 / +4.1 |
| forecast (daily σ) | 2.8% at 2σ | — | +15.3 at 1σ, ladder barely exists |

- **The developing band mostly measures itself.** Because it widens with the
  day's own volatility, "3σ" is tagged on 97% of days and the return excess
  collapses to +3–4pp — the self-scaling unit absorbs exactly the
  information the frozen unit exposes. This is also a clean retrospective
  explanation for why the original developing-band trade test
  (`VWAP_REVERSION_FINDINGS.md`) had nothing to work with.
- **The daily forecast σ is too coarse for an intraday ladder** — 1σ tagged
  on 28% of days, 2σ on 2.8%; decent excess at 1σ but no usable ladder.
- **The frozen RMS unit — the owner's original Pine construction — carries
  by far the largest non-mechanical excess at the depths where the return
  effect lives.** Freezing σ was the right design choice of the three.

Caveats: the control's volatility is uniform by construction (no session
shape, no clustering), so excesses are indicative magnitudes, not precise
nulls; developing-mode 5σ control cells have tiny n.

**Standing discipline:** everything in §7 is descriptive, OOS-gated
reference material. The trade-shaped tests run so far (§6, §7d) are null, so
none of this is claimed as after-cost edge. The natural next harness-gated
candidate — a deep-band fade conditioned jointly on quiet-session ×
non-momentum × reject-candle — stacks several selections, so it needs
pre-registration and a multiple-testing-aware read before anyone believes a
good number from it.

## 11. VWAP slope, range-consumed, and momentum×range interaction (2026-08-30)

Owner's request, framed as a research question ("when is VWAP a magnet vs an
origin for expansion"), not an indicator search: three dimensions genuinely
NOT in §1-10, added the same way every other dimension here is — as causal,
prior-history-only fields on the SAME `fixedSigmaWalk()` touch rows, read
through the SAME `annotateHolds` gate, and — the part that matters most —
checked against the SAME random-walk control that already caught two
mechanical artifacts in this study (§2, §7 point 1).

- **`vwapSlope`** — VWAP's own trailing rate of change over the last 30min
  (distinct from the already-existing `vwapDrift`, which is drift since the
  *session open*), σ-normalised, oriented to the touch side.
- **`rangeConsumed`** — today's realized high-low range so far ÷ the
  trailing-20-session median of PRIOR sessions' own full-day range (banked
  the identical causal way `fixedSigma` itself is — a volatility-exhaustion
  read, deliberately NOT a raw "% of session elapsed" feature, since that
  exact shape produced the fake `sessionPos` clock-truncation finding §7
  point 1 already had to catch and fix). Buckets: low (<0.5×) / mid
  (0.5-0.85×) / high (0.85-1.2×) / exhausted (>1.2×).
- **`momRangeMatrix`** — `momAdx` (existing 1h-ADX trend/range bucket) ×
  `rangeConsumed`, combined into one cell the exact way `dowSession` already
  combines `dow`×`session` — the 2×2-style matrix the owner asked for,
  reusing the book's existing machinery rather than a bespoke report.

### Result: `vwapSlope` is mechanical — the control reproduces it almost exactly

| check | gold Δ (IS/OOS or race/return) | control Δ |
|---|---|---|
| ±1σ race, `vwapSlope=3·with` | −15.8 / −14.3 (up\|1) | **−15.2** |
| ±2-3σ return, `vwapSlope=3·with` | +10.8 / +5.3 (up\|1, band 1 shown; ±2-3 pooled below) | **+9.7** |

The random walk — which has no real reversion by construction — reproduces
gold's own delta almost bar-for-bar in both directions. This is the same
class of artifact `vwapDrift`/`churn` were already found to partly carry: a
VWAP that has been sloping toward the touch side moves the BAND itself
toward price at the same time (band = vwap + kσ), so a "touch" needs less
real extension to register — a coordinate effect, not a market one.
**`vwapSlope` is reported here as tested-and-explained-away, not promoted.**

### Result: `rangeConsumed` / `momRangeMatrix` show a real, non-mechanical excess — specifically at DEEP bands, and specifically in the CONTINUATION direction

The shallow-band (±1σ) reading is mixed: `rangeConsumed=2·mid` at up|1 holds
on gold (IS+13.6/OOS+9.9) but the control shows the same-direction Δ+6.0 at
that exact bucket — roughly 60% of gold's OOS number is mechanical, leaving
a modest possible real excess, not a clean read.

**At ±2-3σ it separates cleanly:**

| finding (gold, OOS-held) | gold Δ (IS/OOS) | control Δ (same bucket) |
|---|---|---|
| `rangeConsumed=3·high`, dn\|2 (race, 'out') | +17.7 / **+6.5** | **−0.1** |
| `momRangeMatrix=1·range×3·high`, dn\|2 (race) | +31.0 / **+7.3** | **+1.4** |
| `momRangeMatrix=3·trend×3·high`, dn\|2 (race) | +8.9 / **+9.5** | **−6.8** (sign-flipped) |
| `rangeConsumed=4·exhausted`, up\|3 (race) | +13.4 / **+5.8** | −4.0 (±2-3σ pooled; opposite sign) |

Three of these are the specific, non-obvious kind of finding this project
treats as strongest: gold's OOS delta is either far above a near-zero
control (rangeConsumed=high, momRangeMatrix=1·range×3·high) or the OPPOSITE
SIGN from the control (momRangeMatrix=3·trend×3·high, rangeConsumed=
exhausted) — the same "cleanest genuinely-gold" signature §3 found for the
grind-approach dimension. `momRangeMatrix=3·trend×2·mid` at up|1, by
contrast, is NOT real — the control shows Δ+12.2 against gold's own
OOS+10.7, essentially matched — a reminder that the matrix is real cell-by-
cell, not as a blanket "momentum × range works."

**Reading it straight, and directly against the owner's own hypothesis**:
the brief guessed "high range consumption + extreme VWAP deviation → mean
reversion." What the data actually shows, where it's real, is the OPPOSITE —
a deep band reached after most of the session's typical range is already
used up **continues MORE, not less**, beyond what a random walk's own
volatility-clustering would predict. Consistent with a "the day is already
trending/expansion-shaped" read rather than an "exhaustion" read — but
stated as what the data shows, not fit to the momentum-lifecycle framing
after the fact.

### What this does and doesn't answer from the owner's fuller brief

This covers the "range exhaustion" (§4 of the brief) and "VWAP geometry
slope" (§3) questions specifically, cross-checked the honest way. It does
**not** yet build: the full sequential band-by-band path reconstruction
(brief §8 — this book records first-touch + peak/return per band, not a
walked VWAP→1σ→2σ→3σ timeline with inter-band velocity); a formal
incremental-information/ablation table (brief §12 — the held-findings list
above is the closest existing analogue, dimension-by-dimension, but not a
cumulative baseline→+X→+Y stack); a 5-stage Momentum Lifecycle classifier
(brief §6 — `dayTypeCore.js`'s existing trend-vs-reversion score is the
nearest built brick, not that specific framework); or options/gamma/
liquidity-pool levels (brief §9 — no such data source exists in this repo;
the structural-level question this project CAN answer is already covered by
§8's Asia/Monday range-fib null). None of the above is claimed as done.

## 12. Regime state, band walking, and VuManChu tested last (2026-08-30)

Direct follow-up to §11, driven by the owner's screenshots of a large gold
break: the concern that a naive "-3σ ⇒ fade to VWAP" rule is dangerous
exactly when the band itself is part of an expanding, trending distribution,
not a rotational extreme. Three more additions to the same engine (still no
new engine, no ML pipeline — the project's existing bucket/delta/random-walk-
control method, applied to new fields):

- **`bandSlope`** — a SHORT causal ATR(14, this session's own bars only)
  rate of change over the last 30min, as % change — "is realized volatility
  expanding right now." Deliberately NOT the frozen `fixedSigma` (locked for
  the whole session by design) and NOT the cumulative session-long developing
  σ already in the engine (too smoothed by session-end to move fast) — a
  fresh, short-window read, reusing `indicatorCore.js`'s existing `atrWilder`
  brick.
- **`regimeState`** — `momAdx × bandSlope`, one combined cell (contracting/
  stable/expanding × range/mixed/trend) — the minimal-DOF regime read the
  owner asked for. Deliberately NOT a named 4-state ("Reversion/Expansion/
  Exhaustion/Neutral") classifier — that would be fitting labels to cells
  before knowing what they do; the raw combo is reported and interpreted
  from what the data shows, not the reverse.
- **`wtRegimeState`** — `regimeState × wtState`, VuManChu layered ON TOP,
  specifically to test the owner's "test VuManChu last" instruction: does it
  add anything once momentum and volatility-expansion are already known?
- **`bandWalk`** (a new OUTCOME, not a context dimension) — literal "does
  price stay beyond a lenient (k−0.3)σ threshold for consecutive bars after
  the touch" (rejection vs. walking the band), computed in the SAME forward
  scan the race/return outcomes already use — no extra pass. Threshold
  10+ consecutive bars = "walking." A new `buildBandWalkBook` in
  `vwapFixedSigmaReport.js` mirrors `buildVwapReturnBook` exactly (same
  cells/dims/holds-gate), reading THIS outcome instead. Touch-time context
  dimensions are valid predictors of it (strictly causal); the race/return
  outcomes are never used to predict it — that would be circular, since both
  read the same forward window.

### Band-walk sanity check — it measures what it claims to

Before trusting anything conditioned on it: `candleReject=3·reject` shows
the single largest band-walk deltas in the whole run (up|1 −18.4pp IS /
−14.2pp OOS, similarly at up|2/up|3/dn|1/dn|3) — a rejection wick at the
touch bar predicting LESS subsequent walking is exactly what "rejection"
should mean, and the control's own candleReject delta on the walk outcome is
near zero (Δ−2.7 at n=39). That internal coherence, not just the OOS gate,
is why the outcome is trusted enough to build on.

### `bandSlope` is real, and points opposite to naive intuition

Checked against the control on all three books (race, return, band-walk),
`bandSlope`'s own control deltas sit near zero everywhere (|Δ| mostly <4pp)
— unlike `vwapSlope` in §11, this one is NOT mechanical. What it shows,
consistently across cells and BOTH sides, on the RETURN-to-VWAP outcome:

| bucket | gold pattern (OOS, multiple cells) | control (±2-3σ, matched bucket) |
|---|---|---|
| `3·expanding` | **+3.8 to +7.2pp** (up\|2/3, dn\|2/3) | −1.0 |
| `2·stable` | **−5.4 to −10.5pp** (up\|1-4, dn\|1-2) | +0.4 |
| `1·contracting` | **−6.5 to −14.9pp** (up\|2/3, dn\|2) | −0.5 |

Reading it straight: **expanding realized volatility correlates with MORE
return-to-VWAP, not less; stable/contracting volatility correlates with
LESS.** This is the opposite of "the bands are expanding, therefore price
won't come back" — it does not confirm the naive worry from the screenshots
as stated, at least on this metric. Two honesty notes: (1) this measures
short-window (30min) volatility velocity, NOT the cumulative range-consumed
metric from §11 — the two were NOT tested jointly, and §11's own finding
(high range-consumed → more continuation) is a different, not necessarily
contradictory, statement about a different quantity; reconciling them is
flagged as unfinished, not swept under a single story. (2) `regimeState`'s
own `3·trend×3·expanding` cell shows the clearest owner-hypothesis-shaped
result: real (sign-flipped vs. the control, which shows Δ−9.9 to −16.0 at
the SAME cell across checks) and POSITIVE on gold (+3.7 to +9.5pp
continuation, +6.6 to +7.2pp return) — trending momentum WITH expanding
volatility is the one combination that behaves like real, gold-specific
continuation, distinct from and opposite to what the control's own
mechanical shape would predict for that cell. That is the closest this pass
comes to validating the screenshots' concern, and it is real, not the
volatility-slope story alone.

### VuManChu tested last: honestly inconclusive, not "it helps"

`wtRegimeState` (the 3-way combo) nominally holds more findings than
`regimeState` alone, but it also tests roughly 2× the number of distinct
cells (up to 18 vs. 9 per side/band) — under this study's own permutation-
baseline logic (§ Control 2: ~50% of *any* held finding here is chance at
this cell count), testing more, thinner cells produces more nominal
survivors without that being evidence of real incremental value. A few
individual `wtRegimeState` cells DO show a bigger excess over their control
counterpart than `regimeState` alone at the same momentum×volatility
combination, but this pass did not build the matched-cell-count statistical
comparison needed to say that cleanly (that would be the honest way to
answer "how much does VuManChu add," and is flagged as unfinished, not
claimed). Read plainly: **no clear evidence VuManChu adds real value on top
of momentum+volatility-expansion here** — consistent with, not contradicting,
§3/§7b's standing finding that WaveTrend conditioning on gold is thin.

### What this does and doesn't answer

Covers band-slope/expansion-rate (brief's band-behaviour ask) and band-
walking (brief's "REALLY add this" ask) with the same control discipline as
everything else here. Still NOT built: a named, validated 4-state regime
classifier (deliberately — see above); the "earliest identifiable point"
question (this pass reads regime AT the touch, which is the earliest causal
point available at a touch — finding leading indicators BEFORE a touch even
happens is a different, harder question, not attempted); a joint
bandSlope×rangeConsumed interaction; and a real statistical incremental-
information test (AUC/information-gain) for the VuManChu-last question,
which would need a genuinely different, heavier method than this project's
bucket/delta/control style.

## 13. Cross-instrument replication of §11-12 (2026-08-30)

Per the standing discipline ("gold-only" has burned this study before — the
WT-neutral-returns finding, §7b), the two headline §11/§12 findings checked
against EURUSD/GBPUSD/USDJPY before either is trusted further. Pre-named
checks (T4/T5/R4), added to `scripts/run_vwap_sigma_sweep.mjs` alongside the
existing R1-3/T1-3 replication set — same script, same discipline, not a new
fishing pass.

**`bandSlope` (§12) replicates cleanly, on all three majors, same direction,
similar-to-larger magnitude than gold:**

| | gold | EURUSD | GBPUSD | USDJPY |
|---|---|---|---|---|
| return≤240m: expanding | — | 49.1% (n=1869) | 49.3% (n=1760) | 47.9% (n=1841) |
| return≤240m: stable/contracting | — | 38.6% (n=1692) | 38.1% (n=1767) | 39.3% (n=1464) |
| gap | +7 to +11pp (per-cell) | **+10.5pp** | **+11.2pp** | **+8.6pp** |

This is now the single best-corroborated NEW finding from the last two
sessions' work — real on 4 independent instruments, not gold-specific,
counter to naive intuition on all four: expanding volatility means MORE
return to VWAP, not less.

**`regimeState=3·trend×3·expanding` (§12's headline, the one cell that
matched the owner's own screenshot hypothesis) does NOT clearly replicate:**

| | gold (OOS) | EURUSD | GBPUSD | USDJPY |
|---|---|---|---|---|
| cell out% vs base | **+3.7 to +9.5pp** | 28.4% vs 29.5% (−1.1) | 30.4% vs 31.1% (−0.7) | 33.6% vs 31.0% (+2.6) |

Two of three majors show it flat-to-slightly-negative; USDJPY shows a small
positive, well under gold's own magnitude. Read straight: this looks
gold-specific (or at minimum, not robust), the same pattern already seen for
the WaveTrend-neutral-returns finding in §7b — a momentum-flavoured
conditioning result surviving on gold but not generalising, while the pure
volatility-expansion signal (`bandSlope` alone) does generalise. **Do not
treat `regimeState`'s trend×expanding cell as validated going forward** —
it is reported here specifically to correct the impression §12 may have
given.

**`rangeConsumed` high-vs-low (§11) could not be checked this way** — the
"low" (<0.5× expected range) bucket is essentially unpopulated at the
±2-3σ FX-major touch population (n=3 on EURUSD/GBPUSD, n=3 on USDJPY,
against thousands in the "high" bucket): FX pairs trade a much narrower
range relative to their own σ than gold, so by the time price reaches a
deep band the day's typical range is already mostly spent, on these three
pairs, essentially always. A data-coverage limit, not a failed replication —
the comparison this specific check runs simply isn't testable on FX majors
as framed.

## 14. The with-trend trade test (2026-08-30) — null, the fifth in this study

Owner's direct request: "test a with-trend entry not fade." The natural
trade-level follow-up to §12/§13 — `bandSlope='3·expanding'` is the single
best-corroborated descriptive finding in this whole effort (real,
cross-market on 4 instruments), and it says continuation, not reversion, so
this tests entering WITH the extension instead of fading it.

**Mechanics**: `js/stackedFadeV1Engine.js` gained `action:'fade'|'follow'` as
a parameter of the existing entry primitive (CLAUDE.md Lego Principle #2 —
not a new engine). `action:'follow'`: enter WITH the touch direction
(up-touch → BUY, dn-touch → SELL — the opposite of fade's mapping); TP = the
(band+1)σ level as of the touch (frozen); SL = the (band−1)σ level as of the
touch (frozen) — literally the same symmetric next-band-out/one-band-back
race `fixedSigmaWalk`'s own descriptive out/back outcome already measures,
now run as a costed trade. Same 240min cap, one trade/day, costs on as every
other trade test here. Two variants, pre-registered before running: V0-follow
(regardless) and V-expanding (gated on `bandSlope='3·expanding'`).

**Pre-registered bar**: OOS t>2, positive mean, n≥30, positive gross, on gold
AND replicating in the same direction on ≥2/3 FX majors. Stated plainly
beforehand: TP and SL are both ~1×fixedSigma from the touched band by
construction (entry sits at the band) — a roughly symmetric 1:1 R:R, so this
needs a real win-rate edge above ~50% (plus a little for costs), not just
"more likely than not to continue a bit." Four prior trade-level tests in
this study (§6, §8b, §9, §9a) were all null; this is the best-corroborated
descriptive finding tried yet, but the standing base rate is still null.

**Result (gold + EURUSD/GBPUSD/USDJPY, OOS = last 40%):**

| instrument | variant | OOS n | OOS mean | OOS t | OOS win% | OOS gross |
|---|---|---|---|---|---|---|
| gold | V0-follow | 855 | −0.0284% | −2.94 | 48.3% | −0.0084% |
| gold | V-expanding | 618 | −0.0176% | −1.49 | 49.8% | +0.0024% |
| EURUSD | V0-follow | 825 | −0.0178% | −3.75 | 48.1% | −0.0058% |
| EURUSD | V-expanding | 537 | −0.0206% | −3.42 | 47.1% | −0.0086% |
| GBPUSD | V0-follow | 822 | −0.0124% | −2.30 | 50.2% | −0.0004% |
| GBPUSD | V-expanding | 513 | −0.0040% | −0.59 | 53.4% | +0.0080% |
| USDJPY | V0-follow | 748 | −0.0081% | −1.37 | 49.2% | +0.0039% |
| USDJPY | V-expanding | 509 | −0.0029% | −0.40 | 51.9% | +0.0091% |

**Verdict: NULL against the pre-registered bar, every variant, every
instrument — the fifth trade-level test in this study to come back null.**
No cell reaches OOS t>2. V0-follow (regardless) is clearly negative
everywhere (t −1.37 to −3.75).

One thing worth reporting precisely rather than folding into a flat "null":
**the `bandSlope=expanding` gate moves every single instrument in the right
direction versus its own V0-follow** — less negative OOS t (gold −2.94→−1.49,
GBPUSD −2.30→−0.59, USDJPY −1.37→−0.40; EURUSD is the one instrument where it
gets worse, −3.75→−3.42, still an improvement in t though the mean ticks
down), win rate up 1.5-4pp on 3 of 4, and gross turns positive on 3 of 4
(gold, GBPUSD, USDJPY — EURUSD stays negative). That is the descriptive
finding showing up in the trade data, honestly — it just isn't large enough
to clear a ~1:1 R:R geometry plus costs anywhere. The geometry, not
necessarily the entry signal, is the likely limiter here — the same
conclusion §6's own exit-geometry pivot reached for the continuation trade
tested there. Not tried: a wider TP / tighter SL (asymmetric R:R) or a
trailing exit instead of the fixed next-band-out target, which is the
natural next pivot per the "structural mutation, not a verdict" rule — not
attempted here, not claimed to work.

New tests: 5 in `js/stackedFadeV1Engine.test.mjs` (direction mapping, TP/SL
band-math correctness, the `requireBandSlopeExpanding` gate, fade-mode
backward-compat). Runner: `scripts/run_trend_follow.mjs`.

### §14a — tightening the stop (2026-08-30) — the specific mechanism tested, and why it fails

Owner's direct follow-up to the null result above: *"if this works it
reacts to the band very quick, so the SL should be small"* — a concrete,
testable mechanical hypothesis, not a vibe. `followSlSigma` added to
`stackedFadeV1Engine.js` (default 1.0 = the §14 baseline's ~1:1 R:R); TP
stays fixed at the next band out, only the stop distance changes. Swept
1.0σ / 0.75σ / 0.5σ (~2:1 R:R) / 0.25σ (~4:1 R:R) × the two §14 gates × gold
+ EURUSD/GBPUSD/USDJPY = 32 cells, pre-registered before running, every cell
printed (not just the best-looking one — §9's own V2 "best conditions" cell
was the worst OOS cell of that test, the standing reminder for why).

**Result: zero of 32 cells clear the bar.** Not close, either — no cell
reaches OOS t>2, and gross P&L (before costs) only turns marginally
positive at the tightest stops on 2 of 4 instruments (gold, USDJPY), never
enough to offset the loss of statistical significance from the tiny sample
that "wins."

**The mechanism, stated plainly because it's the useful part of this
result**: tightening the stop does mechanically improve R:R exactly as
expected — but the win rate collapses FASTER than R:R improves, on every
single instrument, at every step of the sweep:

| SL distance | R:R | gold OOS win% | EURUSD | GBPUSD | USDJPY |
|---|---|---|---|---|---|
| 1.0σ (baseline) | 1:1 | 48.3% | 48.1% | 50.2% | 49.2% |
| 0.5σ | 2:1 | 33.6% | 36.8% | 35.5% | 37.6% |
| 0.25σ | 4:1 | 23.9% | 23.3% | 22.2% | 26.2% |

At 4:1 R:R, a ~25% win rate would still be a real edge (breakeven is ~20%
before costs) — but this study's own §12/§13 finding was never "continuation
confirms almost immediately, rarely revisiting the entry area first"; it was
"expanding volatility correlates with somewhat more continuation than a
random walk." A ~1σ move — even a "does eventually continue" one — routinely
wicks back through a 0.25σ stop first; the stop doesn't know the difference
between "this reverses" and "this continues after one more push through my
level." **The owner's intuition (fast-reacting moves want tight stops) is
directionally sound in general, but this specific price action doesn't
confirm fast enough, on this timeframe, for a stop that tight to survive
the noise long enough to find out.** A genuinely different construction —
requiring some confirmation (a closed bar beyond the touch, not just a
touch) before entering, rather than tightening the exit on the same
immediate-touch entry — is the structural mutation this result points at;
not attempted here.

2 new tests (`followSlSigma` band-math correctness, an inverted-SL config
rejected not mispriced). Runner: `scripts/run_trend_follow_sl_sweep.mjs`.

### §14b — the closed-candle confirmation (2026-08-30) — still null, but the texture changed

Owner's direct follow-up to §14a: *"let's look at the 1m closed candle...
all this was meant to be on an ultra low timeframe like 1m/3m"* — the exact
structural mutation §14a itself pointed at. `stackedFadeV1Engine.js` gained
`confirmTfMinutes` (reusing `vwapExtensionAtlasEngine.js`'s own "closes not
wicks" day-aligned bucket-close convention, not reinventing it): at the new
default of 1, the touch bar's OWN close — not just its wick — must already
be beyond the band before entering; at 3, wait for the enclosing 3-minute
bucket's own close instead. TP/SL geometry is unchanged from §14/§14a
(next band out / one band back, `followSlSigma=1.0`) — only the entry
trigger changes. Pre-registered before running: same bar as §14/§14a.

**Result: still null — no cell clears OOS t>2 — but for the first time in
this whole with-trend line, win rate jumps meaningfully and two cells turn
OOS-positive:**

| instrument | gate, confirm | OOS n | OOS mean | OOS t | OOS win% |
|---|---|---|---|---|---|
| gold | V-expanding, 1m | 332 | −0.0395% | −2.38 | 54.8% |
| gold | V-expanding, 3m | 320 | −0.0199% | −1.26 | 60.6% |
| GBPUSD | V-expanding, 1m | 302 | **+0.0039%** | **+0.45** | 63.2% |
| USDJPY | V-expanding, 1m | 286 | **+0.0084%** | **+0.92** | 64.3% |

Win rates across EVERY cell in this run sit at 53-66%, up from 48-53% in
§14/§14a — the confirmation filter is doing exactly what it was meant to:
removing the touches that were noise (a wick with no real follow-through).
That part of the intuition is confirmed.

**But two honesty checks both say not to trust the "improvement" as a
finding:**
1. **Gold — the instrument this entire study is built on — does NOT
   improve.** It stays clearly negative (OOS t −2.38 to −3.19) across every
   variant tried, the worst performer of the four. The two cells that turn
   positive (GBPUSD, USDJPY) are secondary replication instruments; this
   study's own pre-registered bar requires gold to clear it, which it does
   not, so the bar is not met regardless of what the FX pairs show.
2. **The "improved" cells show the exact IS/OOS sign-flip this study has
   learned to distrust** — GBPUSD V-expanding/1m: IS t −2.12, OOS t +0.45;
   USDJPY V-expanding/1m: IS t −0.77, OOS t +0.92. A result that is negative
   in-sample and only turns positive out-of-sample is the same illusory-
   effect signature as the more familiar IS-good/OOS-bad flip §9's own
   near-misses showed — not a stable effect resolving differently in two
   halves, chance resolving differently in two halves.

**Read straight: the with-trend idea has now been tested six ways (§9's
sibling trade tests aside) — unconditional, gated on the one real cross-
market descriptive finding, with a swept stop, and now with closed-candle
confirmation — and gold has not cleared the bar in any of them.** The
closed-candle filter is a real, working improvement to trade QUALITY (fewer
noise entries, meaningfully higher win rate) without yet being an edge.

2 new tests (the 1m-wick-vs-close distinction, the 3m bucket-close timing).
Runner: `scripts/run_trend_follow_confirm.mjs`.

## 15. Developing (self-widening) bands — momentum vs reversion, control-matched (2026-08-30)

**Why:** the owner shared a TradingView screenshot of gold with bands visibly
narrow before ~15:00 then widening sharply after a large drop, and asked
directly which construction this whole study has been testing. Answer, given
plainly at the time: everything in §1–14b uses `sigmaMode:'fixedRms'` — the
owner's own Pine indicator, σ frozen at session open from the trailing
20-session mean RMS. The screenshot shows the *other* engine mode,
`sigmaMode:'developing'` (classic self-widening bands, `sd[m-1]` recomputed
bar-by-bar from the session's own cumulative dispersion, gated by
`developingWarmupBars`), which had only ever been aggregate-checked once
before (§10 — one excess number per band depth, not a dimension-conditioned
book). The owner then asked directly: **does reversion happen from the
developing bands, or the opposite — momentum from VWAP to a band?**

**Method:** identical pipeline to §1–14b, run under the other mode. Both
runner scripts needed a `--sigma-mode` flag added first (`run_gold_vwap_
sigma.mjs`, `run_gold_vwap_sigma_controls.mjs` — the random-walk control's
`fixedSigmaWalk` call had no override before this, so a developing-mode
control could not previously be run matched to a developing-mode gold book;
this is now fixed and reusable). No engine or report code changed — `sigmaMode`
was already wired through `fixedSigmaWalk`, and `buildFixedSigmaBook`/
`buildVwapReturnBook`/`buildBandWalkBook` are unit-agnostic. Gold M1,
2016-01-04→2026-08-20, 2744 sessions, 315k touch records (vs 146k under
fixedRms on the same data — developing tags far more days per band, see
below). Control: the same seeded driftless random walk (800 days), run
through the identical engine with `sigmaMode:'developing'` — the correct
apples-to-apples baseline this specific question needs.

### 15.1 Coverage — developing bands are touched far more often

| band | fixedRms tag% (either side) | developing tag% |
|---|---|---|
| 1σ | 82% | **98%** |
| 2σ | 48% | **94%** |
| 3σ | 24% | **75%** |
| 4σ | 12% | 33% |
| 5σ | 6% | 11% |

Expected and mechanical: a band that widens with the day's own realized range
is, by construction, touched by the day's own realized range far more
reliably than a band frozen from *prior* sessions. This alone is why §10
flagged developing bands as "mostly measuring themselves" — the question is
whether anything real survives underneath that self-reference.

### 15.2 The race book (out-to-next-band vs back-one-band) — gold vs the matched control

| band | control out% (random walk, developing) | gold out% IS/OOS (pooled ±) |
|---|---|---|
| ±1σ | 40.6% | 41–43% / 42–43% |
| ±2σ | 26.1% | 28% / 26% |
| ±3σ | 10.6% | 20–21% / 20% |
| ±4σ | 8.2% | 24–29% / 20–23% |
| ±5σ | 4.0% | 30–35% / 24–29% |
| ±6σ | *(n<20, unpopulated)* | 42–52% / 35–53% |
| ±7σ | *(n<20, unpopulated)* | 45–58% / 44–47% |

**Two regimes, cleanly split by depth:**
- **±1–2σ: gold ≈ the random walk almost exactly.** The "reversion" seen
  here (57–74% back-rate) is real in the sense that it happens, but it is
  **mechanical, not a market fact** — a driftless synthetic walk run through
  the identical self-widening band produces the same rate. This directly
  reconfirms §10's "developing mostly measures itself," now shown depth-by-
  depth instead of as one pooled number.
- **±3σ and deeper: gold decisively diverges, and it diverges toward
  momentum, not reversion.** The control's out-rate *decays* monotonically
  as bands deepen (40.6→26.1→10.6→8.2→4.0 — a random walk gets less and less
  likely to keep going the deeper/rarer the excursion, exactly as diffusion
  predicts). Gold's out-rate does the opposite past ±2σ: it bottoms around
  ±3σ then **rises** with depth, reaching 2–4× the control's rate by ±4–5σ
  and 10×+ by ±6–7σ (bands too rare for the control to even populate
  n≥20 — meaning a random walk essentially never produces an excursion this
  large that then keeps going, while gold does it on 2–5% of all sessions).
  **This is the non-mechanical finding: once a developing-band touch is deep
  enough to mean the session has genuinely built real, unusual intraday
  range, continuation past that band beats reversion back to VWAP, and does
  so more the deeper it goes.**

### 15.3 The return book (back to VWAP within 240min) — gold vs the matched control

| band | control ret% | gold ret% (pooled ±, IS≈OOS) |
|---|---|---|
| ±1σ | 93.1% | 95–97% |
| ±2σ | 83.4% | 90–92% |
| ±3σ | 71.5% | 84–86% |
| ±4σ | 66.5% | 74–79% |
| ±5σ | 84.0% *(n=25, unreliable)* | 57–62% |

Gold's return-to-VWAP rate is *higher* than the matched control at every
populated depth (+7 to +15pp), not lower — reversion-to-VWAP is somewhat
*more* reliable in real gold than a bare random walk predicts, at the same
time the race book shows continuation-past-the-band is also more likely than
the control predicts. **These are not contradictory.** A driftless random
walk has no session shape and no volatility clustering; real gold does — so
real sessions produce more of *both* full round-trips back to VWAP *and*
breakouts past the next band than idle, unclustered noise would, because a
"quiet mechanical" day and a "genuine trend/range-expansion" day are both
real regimes a flat random walk can't distinguish. (Note: this reads
noticeably larger than §10's earlier aggregate developing-mode return excess
of +2.9–4.1pp; §10's own control call had no `--sigma-mode` plumbing at the
time, so it is unclear that check was matched to developing mode the way
this one now is. Treat this section, run on the fixed/reusable pipeline, as
superseding §10's developing-mode row rather than trying to reconcile the two
numbers.)

### 15.4 Held findings vs the permutation noise floor

| book | real held findings | permutation baseline (20 shuffles) |
|---|---|---|
| race (out/back) | 107 | mean 58.1, range 41–80 |
| return (to VWAP) | **334** | mean 43.8, range 35–56 |
| band-walk (≥10 bars beyond) | 98 | mean 10.8, range 5–17 |

All three clear their noise ceiling by a wide margin (race: 107 > max 80;
return: 334 ≫ max 56; band-walk: 98 ≫ max 17) — there is real,
dimension-conditioned structure here, well beyond what shuffling the same
touch pool produces by chance. As always: an *individual* survivor cell is
still no better than a coin flip to be noise (race book: ~54%, same math as
§3) — only themes that repeat across cells/sides/dims below are read as real.

### 15.5 The one clear, cross-validated theme: session + room-to-run beats reversion

The return book (reversion suppressed) and the band-walk book (continuation
raised) point at the **same conditions**, independently, at ±2–4σ, on both
sides, OOS:

| dimension | condition | return-book Δ (OOS) | band-walk Δ (OOS) |
|---|---|---|---|
| session | NY | −27 to −48pp | +14 to +20pp |
| overlapWindow | London/NY overlap | −29 to −47pp | +14 to +28pp |
| rangeConsumed | 2·mid (day's range not yet exhausted) | −25 to −36pp | +16 to +20pp |

n runs 30–140 both halves, same sign both halves, well past the 3pp gate.
**Read plainly:** when a developing-band touch happens during the NY session
or the London/NY overlap, and the day hasn't yet consumed its typical
realized range, price is substantially *less* likely to snap back to VWAP
within 4 hours and substantially *more* likely to keep walking past the
band — real momentum, concentrated in the session where liquidity/trend
formation is highest and in days that still have "room" left to trend. This
is the opposite of a naive "price is far from VWAP, fade it back" read, in
exactly the conditions where it would be most tempting to fade.

### 15.6 Verdict, plainly — answering the owner's question directly

**Both happen, cleanly separated by depth and condition, not blended:**
- **Unconditionally, reversion is still the base-rate-dominant outcome at
  every band depth** (back-rate 57–90%+ before the extreme tail) — most
  touches do fall back one band or return to VWAP rather than running to the
  next band.
- **But most of that reversion, specifically near VWAP (±1–2σ), is a
  mechanical artifact of the band's own construction**, not a market fact —
  a driftless random walk run through the same self-widening band shows
  the same rate.
- **The real, non-mechanical signal in developing bands is momentum, not
  reversion**, and it shows up in two specific places: (1) depth — ±3σ and
  beyond, where continuation-past-the-band beats the matched control by a
  widening margin the deeper it goes; and (2) condition — NY-session/overlap
  touches on days that haven't yet used up their typical range, where both
  books agree continuation dominates reversion out-of-sample.

**This is still descriptive/structural, not a trade-level result.** No trade
test has been run under `sigmaMode:'developing'` — every trade-level test in
§6/§9/§14/§14a/§14b (five in a row, all null) used fixedRms bands. Per house
discipline, this section is not a claim that a developing-band momentum trade
would work; it is a control-checked description of what the touches actually
do, which is what the owner explicitly asked for this time ("a research
problem, not an indicator problem"). Whether a trade-shaped test survives on
top of it is a separate, not-yet-run question.

Runners: `scripts/run_gold_vwap_sigma.mjs --sigma-mode developing`,
`scripts/run_gold_vwap_sigma_controls.mjs --sigma-mode developing --touches
logs/dev/gold_vwap_sigma_touches.json`.

## 16. The developing-band fade-to-VWAP trade test (2026-08-30) — null, the sixth on this idea shape

**Why:** the owner asked directly — "I would like from this analysis we build
a tradable system if you think that's possible... vwap out and then band
back to vwap." That is exactly `stackedFadeV1Engine.js`'s existing
`action:'fade'` trade (entry on a band touch, TP=VWAP as of touch, SL=1.5×
ATR15m), which has already been tested five times under `sigmaMode:
'fixedRms'` (§9 V0/V1/V2, §9a's two variants) and come back null every time.
It had never been run under `sigmaMode:'developing'` — the band unit the
owner has been asking about since the screenshot, and the one §15 found the
strongest non-mechanical descriptive signal in (334 OOS-held return-book
findings, the most of any book in this whole study). Worth a real, honest
test on that basis alone, not because the prior result should be assumed
different this time.

**Pre-registered before running:** same house bar as every trade test in
this study — OOS t>2, same sign IS/OOS, n≥30, positive gross (pre-cost) P&L,
on gold (the bar-defining instrument), ideally replicating on ≥2/3 FX
majors. **Stated prior:** skeptical. fixedRms's own return book (108 held
findings, called "the strongest structure in the study" at the time) also
failed to convert into an edge on this identical trade shape — a strong
descriptive book has already been shown once not to guarantee this. No
reason yet to expect developing bands are different, only that they hadn't
been tried.

**Engine change:** one new gate, `excludeOverlap` (drops `overlapWindow===
true` touches — the London/NY overlap window §15's return AND band-walk
books both independently flagged as suppressing reversion for the
developing unit; distinct from the existing `excludeNY`, which buckets by
session label, not this specific window). 2 new tests. Runner
`run_stacked_fade.mjs` gained `--sigma-mode`/`--bands` flags (default
`fixedRms`/`[2,3]`, unchanged prior behavior) and a `sigmaMode==='developing'`
variant set: V0-dev (baseline, bands 2+3 pooled), V0-dev band-3-only
(matching the owner's own "3 band" framing earlier in this thread), V1-dev
(`excludeNY` AND `excludeOverlap` — §15's one cross-validated real theme),
V1-dev band-3-only.

**Result: NULL, every variant, all 4 instruments — the worst (most
negative) t-stats of any trade test in this study.**

| instrument | V0-dev (2σ+3σ) OOS t | V0-dev 3σ-only OOS t | V1-dev OOS t | V1-dev 3σ-only OOS t |
|---|---|---|---|---|
| gold | −6.15 | −6.70 | −5.86 | −6.62 |
| EURUSD | −6.42 | −4.74 | −6.04 | −4.86 |
| GBPUSD | −2.92 | −2.43 | −5.21 | −2.04 |
| USDJPY | −5.83 | −3.73 | −6.08 | −4.30 |

Every single cell is significantly NEGATIVE, not just non-significant —
this isn't "no edge found," it's "this specific configuration reliably
loses money," on 16/16 cells. Win rate is actually decent (51–61%, better
than a coin flip) but expectancy is still net negative even before
costs on most cells (gold and USDJPY gross P&L negative outright; EURUSD/
GBPUSD gross barely positive, 0.0001–0.0067%, nowhere near enough to
survive real costs). The `excludeOverlap`+`excludeNY` gate (V1-dev) — the
one theme §15 found real and OOS-held — barely moves any cell: real, but
far too small next to a fundamentally negative expectancy to flip anything.

**Bug-hunted before accepting the null (per house discipline — assume code
failure first):** checked whether the fixed `1.5×ATR15m` stop (unchanged
from the fixedRms version) is simply mis-scaled against developing bands'
much larger, session-dependent σ. It is not the obvious culprit: sampled at
gold's ±3σ touches, the stop distance runs a median **3.24×** that touch's
own developing σ (p25 1.96×, p75 5.28×) — comparably wide to, or wider
than, the median MAE a genuine WINNING fade needs to survive before
reverting (1.88σ, from the descriptive check in this same conversation).
The stop is not obviously clipping winners early. The more likely mechanism,
consistent with §15's own finding that continuation strengthens with band
depth specifically because a deep developing-band touch marks a session
that has already built real, expanding realized range: when a developing-
band fade DOES lose, the adverse move is drawn from that same fat, still-
expanding tail — a stop and target sized for the "normal" case does not
respect how much worse the losing tail gets exactly on the days this signal
is deepest. This was not separately isolated (would need a dedicated
MAE-triggered or volatility-scaled exit test, not yet built) — noted as the
lead candidate explanation, not proven.

**Verdict, plainly:** "band out, then trade it back to VWAP" has now failed
six independent tests across both band units, several gates, and two
distinct exit/target constructions (fixed-ATR stop here; the with-trend
race-based exit in §14 family). The underlying descriptive structure this
study found — reversion is real, mechanical near VWAP but genuinely
non-mechanical at depth, especially away from NY/overlap sessions — is not
in dispute; it is the trade's cost/R:R geometry against realistic stops
that has not converted it into an edge, in any configuration tried so far.
Per the "Pivot or Pivot" rule, this is not "the idea doesn't work" so much
as "every geometry tried on this idea doesn't work" — a volatility-scaled
or MAE-triggered exit (rather than a fixed ATR multiple) is the next
structural mutation this specific diagnosis points at, not yet built or
tested, and not being sold here as likely to succeed.

Runner: `scripts/run_stacked_fade.mjs gold eurusd gbpusd usdjpy --sigma-mode
developing`.

## 17. PMO momentum-agree gate, and a live-recompute 2026 gold walkthrough (2026-08-30)

**Why:** two follow-ups from the owner in one exchange. First, "let's just
play and see what happens" — walk gold through the exact system described:
recompute VWAP and the ±3σ developing bands on every 1m candle close, enter
on contact (fade toward VWAP), SL = 1.5×ATR computed **on the 1m chart**
(not the 15m ATR §16 used). Second: "what about adding this in and only
entering if momentum is high or low to correspond to the +3/-3 [touch]" —
gate the fade to only fire when momentum is still extended the same
direction as the touch, using the Price Momentum Oscillator (Carl Swenlin),
an indicator not previously in this codebase.

### 17.1 The 2026 walkthrough, 1m-based stop

Same trade as §16 (developing ±3σ, fade to VWAP, `bands:[3]`), restricted to
2026-01-02→2026-08-20 (the available 2026 data), with `atrTfMin:1` instead of
§16's `atrTfMin:15`.

**Result: −7.00% cumulative (compounded), 153 trades, win rate 25.5%** —
worse than §16's already-null 15-minute-ATR version (which ran 51% win rate
on the same idea). Mechanism: a 1-minute ATR is a much smaller number than a
15-minute ATR (14 minutes of realized range vs. 14×15), so `1.5×` it produces
a materially tighter stop in real price terms. Win rate falling from ~51% to
~25% matches §14a's own diagnosed mechanism on a different trade: a stop set
below the market's ordinary pre-reversion noise gets clipped constantly
before the real move can play out.

### 17.2 PMO — a new Tier-1 primitive

Not previously in this codebase (checked). Implemented per the standard
Swenlin spec in `js/indicatorCore.js`: two custom-smoothed EMA passes
(`k=2/length`, distinct from `ema()`'s own `k=2/(length+1)` — does not reuse
`ema()` for those stages) over the 1-bar ROC ×10, then a **standard** `ema()`
for the signal line. Default params 35/20/10 (Swenlin's originals). Hand-
verified against a frozen from-spec reference copy in `legoBricks.test.mjs`
(bit-for-bit), plus uptrend-positive/downtrend-negative sanity checks.

Wired into `vwapFixedSigmaEngine.js` the same way `atr14`/`wt1` already are —
computed fresh per session on that session's own M1 closes (no cross-session
carry, matching the "continuously recalculated live" system the owner
described), read as-of-prior-close (`pmoRes.pmo[j-1]`, no lookahead into the
touch bar). New touch fields `pmoValue`/`pmoSignal`/`pmoState` (the last
registered in `DIMENSIONS` for descriptive use). New `requirePmoAgree` gate
in `stackedFadeV1Engine.js`, the same sign-vs-zero shape as the existing
WaveTrend-based `requireMomentumAgree` (§9a): sell only if `pmoValue>0` at an
upper touch, buy only if `pmoValue<0` at a lower touch. 4 new engine/gate
tests + 2 indicator tests, all passing.

### 17.3 Does it help? No — checked on the 2026 sample AND the full pre-registered structure

2026 gold only, both ATR bases, `bands:[3]`:

| | trades | win% | cumulative net |
|---|---|---|---|
| no PMO gate (1m ATR) | 153 | 25.5% | −7.00% |
| + requirePmoAgree (1m ATR) | 145 | 24.8% | −6.93% |
| no PMO gate (15m ATR) | 136 | 47.8% | −10.22% |
| + requirePmoAgree (15m ATR) | 130 | 46.2% | −11.00% |

The gate barely filters the pool (only ~7-9% of touches removed) and moves
the result slightly WORSE, not better, in both stop regimes — a small
sample, so checked against the full pre-registered structure (§16's V0-dev
band-3-only vs a new V2-dev band-3-only + PMO variant, all years,
gold + 3 FX majors, 15m ATR):

| instrument | V0-dev band-3 OOS t | V2-dev + PMO OOS t |
|---|---|---|
| gold | −6.70 | −6.27 |
| EURUSD | −4.74 | −4.64 |
| GBPUSD | −2.43 | −2.20 |
| USDJPY | −3.73 | −3.78 |

Statistically indistinguishable, both directions, no instrument moved
meaningfully either way. **Same conclusion §9a already reached with
WaveTrend's own momentum-agree gate**: at a genuine deep-band extension,
momentum is already almost always pointed the same direction as the
extension by construction — "is momentum still extended the same way"
barely distinguishes anything at this depth, regardless of which named
momentum oscillator asks the question. Seventh null on this idea shape.

Runner: `scripts/run_stacked_fade.mjs gold eurusd gbpusd usdjpy --sigma-mode
developing` (now includes the PMO-gated variant by default).

## 18. What might a real trader be doing differently — exhaustion confirmation and a partial-retracement target (2026-08-30)

**Why:** the owner asked how a colleague might actually be trading this and
getting entries. Two mechanisms brought in as outside domain knowledge, both
genuinely untested here before now: (A) real discretionary "exhaustion"
confirmation — a fast, overextended drive into the level (Crabel's "the
stretch") THAT THEN gets rejected, not just a touch; (B) a partial
retracement target instead of a full round trip to VWAP, since the return
book (§7/§15) already shows the full round trip is the minority outcome past
2σ.

**Pre-registered before running:** same house bar. Stated prior: mixed.
Idea A is close in spirit to gates already tested null (`requireReject`
alone, §9; `requireMomentumAgree`, §9a) — combining two conditions mostly
just shrinks the pool further and adds multiple-testing risk, so no clean
win expected. Idea B is the first test in this whole study to touch the TP
construction itself (every prior test only varied the stop or the entry
filter) — a genuinely open question.

**New engine capability**, both on `action:'fade'`: `requireApproachSpike`
(`approachVel==='3·spike'` at touch — the other half of Crabel's exhaustion
read, paired with the existing `requireReject`) and `tpRetraceFrac` (target
`entry + frac×(vwapAtTouch − entry)`; `1.0` = unchanged VWAP target, `0.5` =
halfway back). 4 new tests (a sign/algebra bug in the first draft of the
`tpRetraceFrac` formula — using `sgn` where none was needed — was caught by
the `0.5` test itself, before it ever touched real data). Runner gained V3
(band-3 + exhaustion: reject × spike), V4/V5 (band-3 + tpRetrace 0.75/0.5),
V6 (exhaustion × tpRetrace 0.5, "everything combined").

### 18.1 Exhaustion confirmation (V3) — mixed, still null everywhere

Pool shrinks hard (~85-87% of touches removed — much more selective than
`requireReject` alone's ~9-12%, since both conditions must now co-occur):

| instrument | V0-dev band-3 OOS t | V3 (exhaustion) OOS t | n (OOS) |
|---|---|---|---|
| gold | −6.70 | −3.31 | 189 |
| EURUSD | −4.74 | −3.81 | 200 |
| GBPUSD | −2.43 | **−3.42** | 226 |
| USDJPY | −3.73 | −2.48 | 181 |

Less negative on 3/4 instruments, worse on GBPUSD — no instrument gets
anywhere near positive, and the smaller pool makes the IS half noticeably
noisier (gold IS t only −1.04 on n=282). Same sign both halves everywhere,
so it's a real (if weak) effect, not a fluke — just not a large enough one
to matter.

### 18.2 Partial retracement target (V4/V5) — win rate rises cleanly, expectancy does not

| instrument | tpRetraceFrac | win% | OOS t |
|---|---|---|---|
| gold | 1.0 → 0.75 → 0.5 | 51% → 55% → 61% | −6.70 → −6.35 → −5.44 |
| EURUSD | 1.0 → 0.75 → 0.5 | 52% → 57% → 59% | −4.74 → −5.17 → −4.25 |
| GBPUSD | 1.0 → 0.75 → 0.5 | 55% → 59% → 63% | −2.43 → **−3.03 → −4.16** |
| USDJPY | 1.0 → 0.75 → 0.5 | 47% → 53% → 60% | −3.73 → −3.81 → −4.08 |

The win-rate rise is real, monotonic, and cross-instrument — a smaller
target genuinely gets hit more often, exactly as the mechanism predicts.
**It does not convert to better expectancy — on 3/4 instruments (all but
gold) OOS t gets WORSE, not better, as the target shrinks.** This is the
mirror image of §14a's stop-tightness sweep (there, the STOP shrank with
the TP fixed; here the TP shrinks with the STOP fixed) and reaches the same
conclusion from the other side: shrinking one leg of the trade while
holding the other fixed moves R:R down faster than the higher win rate
makes up for it.

### 18.3 Combined (V6) — gold's least-bad result in the whole study, still solidly null

`requireReject × requireApproachSpike × tpRetraceFrac:0.5` on gold: OOS t
**−2.96** (IS t −2.76, n=189/282) — the closest ANY fade configuration in
this entire study has come to the t>2 bar on gold, and still comfortably on
the wrong side of it. EURUSD/GBPUSD/USDJPY do not improve the same way
(−4.4/−3.54/−2.49) — not a cross-instrument finding, and not being reported
as one. Stated plainly: this is still a clear null, reported honestly as
the closest cell rather than omitted, not as a lead.

**Verdict:** neither idea works, and the reason each fails is informative,
not just "no." Real discretionary confirmation signals (approach speed +
rejection) shrink the pool without fixing the expectancy problem. A nearer
target hits more often but the stop was never the limiting factor — the
R:R geometry, not the entry trigger or the target distance alone, is what's
been wrong in every fade configuration tested across this whole study.
Ninth null on this idea shape (eighth from V3, ninth from V4/V5/V6 as one
family).

Runner: `scripts/run_stacked_fade.mjs gold eurusd gbpusd usdjpy --sigma-mode
developing` (V3-V6 now included by default).

## 19. Culling bad trades from the fade's own outcomes — the closest result in the study, still null (2026-08-30)

**Why:** the owner asked directly to analyse every ±3σ developing-band touch's
REALIZED trade outcome (not the touch-race/return-to-VWAP proxies §7/§15
already scanned) against every context dimension built so far — session,
volatility, VuManChu/WaveTrend, RSI, everything — to find what separates a
winning fade from a losing one and cull the rest. This is a genuinely
different question from every prior gate test: those asked "does adding
condition X to the entry improve the trade," one condition (or a small
named combo) at a time, pre-chosen from theory. This asks "of everything
already logged on the touch row, what actually correlates with THIS TRADE'S
own win/loss" — an open scan, not a single hypothesis.

**New capability:** `rsiState`/`rsiValue` — RSI(14) Wilder, the one thing
the owner explicitly asked for and the one indicator missing from the touch
context — wired into `vwapFixedSigmaEngine.js` the same causal, per-session-
reset way as `pmo`/`atr14`/`wt1` (2 new engine tests). `buildTradeWinBook` in
`vwapFixedSigmaReport.js` — a new book type reusing the SAME `annotateHolds`
OOS-hold gate and `DIMENSIONS` list as every other book in this study, but
reading a realized trade's `win` boolean (net%>0) instead of the touch race
or return-to-VWAP outcome (4 new tests on synthetic data: a perfectly
predictive dimension holds, an uncorrelated one doesn't). Two new analysis
runners: `scripts/run_fade_trade_conditions.mjs` (the open scan + a
permutation baseline + cross-instrument replication check) and
`scripts/run_fade_trade_cull.mjs` (turns the scan's survivors into an actual
gated trade and re-measures OOS expectancy — the step that decides whether
any of this is real, not just descriptive).

### 19.1 The open scan — real structure, not noise

V0 baseline fade (band=3, developing bands, no gates — the same config
already null 9 times over), every trade joined back to its full touch
context, scanned across all ~29 `DIMENSIONS`:

| instrument | held findings (n≥30 both halves, |Δ|≥3pp, same sign) | permutation baseline (20 shuffles) |
|---|---|---|
| gold | 49 | mean 7.6, range 0–12 |
| EURUSD | 39 | mean 8.4, range 2–16 |
| GBPUSD | 27 | mean 8.3, range 2–16 |
| USDJPY | 31 | mean 8.3, range 3–14 |

All four instruments clear their noise ceiling by a wide margin — this is
real, dimension-conditioned structure in win/loss, not chance. Five themes
replicate on ALL FOUR instruments, same sign, OOS:

| dimension | condition | effect | OOS Δ win-rate (n) |
|---|---|---|---|
| `session` | London | **worse** | gold −13.6 (82), EURUSD −16.8 (140), GBPUSD −13.2 (121), USDJPY −12.1 (105) |
| `sessionPos` | 2·mid (mid-session touch) | **worse** | gold −18.8 (89), EURUSD −13.7 (105), GBPUSD −8.3 (78), USDJPY −8.2 (128) |
| `rangeConsumed` | 2·mid (day's range not yet exhausted) | **worse** | gold −19.5 (72), EURUSD −16.1 (70), GBPUSD −19.9 (52), USDJPY −12.8 (116) |
| `rangeConf` | 1·asia (near an Asia-range level) | **worse** | gold −30.8 (34), EURUSD −11.1 (59), GBPUSD −22.9 (57), USDJPY −15.4 (47) |
| `approachER` | 1·choppy (inefficient approach into the band) | **better** | EURUSD +10.4 (148), GBPUSD +10.6 (166), USDJPY +8.4 (174); held on gold too (part of its 49) but not among the top-15 printed, exact magnitude not captured |

The `rsiState='3·extended'` dimension the owner specifically asked about
(RSI overbought at an up-touch / oversold at a down-touch) is real but only
3/4: gold −12.1 (275), EURUSD −7.3 (355), USDJPY −8.1 (319), not held on
GBPUSD — an extended RSI at the touch predicts a WORSE outcome, consistent
with "don't fade into momentum that's still accelerating," but not the
cleanest of the five above.

### 19.2 Does culling on these actually flip the trade? No — but it's the closest result in the whole study

Pre-registered before running: minimal-DOF first (each AVOID lever alone),
then the 4 AVOIDs stacked, then + `approachER='1·choppy'` on top. Same
house bar as every trade test: OOS t>2, n≥30, positive gross, same sign
IS/OOS. Stated prior: genuinely open — richest cross-validated signal set
in the study, but every prior "descriptive lift → trade edge" bet here has
failed.

| instrument | V0 baseline OOS t | V6 (4 avoids stacked) OOS t | V7 (avoids + choppy) OOS t | best single lever |
|---|---|---|---|---|
| gold | −6.70 | −6.42 | **−3.42** | choppy alone: −3.19 |
| EURUSD | −4.74 | −4.79 | **−2.93** | choppy alone: −2.11 |
| GBPUSD | −2.43 | −2.29 | **−1.47** | avoid-AsiaConf alone: −1.70 |
| USDJPY | −3.73 | −2.33 | **−1.68** | avoid-midRangeConsumed alone: −2.84 |

**Every variant, on every instrument, stays negative — but `approachER=
'1·choppy'` alone, and the combined V7 filter, cut gold's t-stat roughly in
half (−6.70→−3.2/−3.4) and bring GBPUSD/USDJPY within sight of zero
(−1.47/−1.68), the closest any configuration in this entire study has come
to the pre-registered bar.** Win rate rises substantially and consistently
everywhere (e.g. GBPUSD V7: 54.5%→66.3%) — but mean/gross P&L stays
negative on every instrument in every variant: losers still lose more than
winners win, even in the filtered pool. Same mechanism as §18's
partial-retracement finding, now hitting the WIN RATE side instead —
a real, useful, cross-instrument-replicated signal that shrinks the loss
without ever crossing into profit.

**Caveat, stated plainly:** `approachER` was FOUND by the same open scan
whose "OOS" half then gets reused as the trade test's own OOS period (both
use the same 60/40 chronological split). This is not a fully independent
third sample — the filter's discovery already had partial visibility into
the period later used to "confirm" it. A genuinely independent check would
need data past the archive's own end (2026-08-20) or a walk-forward scheme
where the filter is picked on strictly earlier data only. Flagged, not
corrected for here — read the closeness-to-positive above as informative,
not as validated.

**Verdict:** tenth failed conversion of a real descriptive signal into a
trading edge on this idea shape — but the most informative one. The
mechanism (approach efficiency, not band depth or momentum direction) is
new ground, distinct from everything gated on before, and it moved every
instrument the same direction by a meaningful amount without flipping any
of them. If anything in this whole 19-section study deserves a genuinely
independent forward check when more data exists past 2026-08-20, it is
this filter, not any of the nine that came before it.

Runners: `scripts/run_fade_trade_conditions.mjs gold eurusd gbpusd usdjpy
--perms 20`, `scripts/run_fade_trade_cull.mjs gold eurusd gbpusd usdjpy`.

## 20. VWAP as a trend filter, not a reversion target — the first non-band idea tested (2026-08-30)

**Why:** the owner pushed back on the running conclusion from §1-19 ("never
trade VWAP") — correctly. Everything tested so far was one specific,
narrow bet: price stretches away from VWAP, fade it back. The owner asked
to test the opposite standalone idea — trade WITH VWAP's own directional
read ("only go long while price is above VWAP"), not a confluence layer on
another system, a genuinely different mechanism on its own. This is the
first idea in the whole 20-section study that isn't anchored to a σ-band at
all.

**New capability:** `mode:'vwap_trend_cross'` on `vwapReversionEngine.js`'s
existing "ONE VWAP entry primitive" (already had `band_fade`/`vwap_bounce`/
`band_follow` — this is the fourth mode on the SAME function, not a new
engine, per Lego Principle #2). First fresh CLOSE-based cross of session
VWAP each day enters in that direction; exits on the first opposite cross,
or session end if none comes. No σ-band, no stop/target — the minimal-DOF
version (nothing to overfit). Its exit is a moving level (VWAP itself), so
it computes its own fill directly rather than handing a static order to the
shared `walkBars` — a different fill contract, not a duplicate of the
shared one. +4 tests (rides a clean ramp to session close, exits on the
first reversal not session end, `dir` filter skips the wrong-direction
cross, no false trigger on a flat day). New runner
`scripts/run_vwap_trend_cross.mjs`.

**Pre-registered before running:** same house bar as every trade test —
OOS t>2, n≥30, positive gross, same sign IS/OOS, gold + ≥2/3 FX majors.
Stated prior: genuinely open — no direct precedent either way, though every
fade construction failed for the same reason (a capped winner against an
uncapped-feeling loser), and a trend bet has the opposite shape in
principle — a reason for honest curiosity, not a prediction.

**Result: NULL, decisively, all 4 instruments, all 3 direction variants —
but for a completely different reason than every fade test in this study.**

| instrument | fill rate | OOS gross (both dir) | OOS t (both dir) |
|---|---|---|---|
| gold | 3173/3304 (96%) | +0.0008% | −3.05 |
| EURUSD | 3280/3318 (99%) | −0.0014% | −12.01 |
| GBPUSD | 3268/3318 (98%) | −0.0027% | −14.68 |
| USDJPY | 3265/3318 (98%) | −0.0050% | −8.08 |

Win rate is 9–12% everywhere — not because the direction call is
systematically wrong, but because a bare, unconfirmed VWAP cross fires on
**nearly every single session** (96–99% fill rate) and whipsaws
immediately most of the time. **Gross P&L (before costs) is essentially
ZERO on every instrument, both signs, tiny magnitudes (−0.005% to
+0.009%)** — the raw "which side of VWAP did price just cross to" carries
no directional information at this frequency; it's a coin flip. The huge,
statistically extreme t-stats (down to −25, the most negative of anything
in this whole study) come from trade COUNT, not effect size: ~1,900–2,000
OOS trades per instrument means even a hair of cost drag on a true
coin-flip compounds into a "significant" loss — significance here measures
sample size, not a real edge working against you.

**This is a different failure mode from §1-19, worth naming precisely.**
Every fade test failed because the R:R geometry was wrong (losers bigger
than winners, even after culling for real conditions in §19). This fails
because the raw signal itself carries no information — a bare same-day
VWAP cross isn't a "setup," it's daily market noise dressed as a signal.
Per the "Pivot or Pivot" rule: the structural mutation this diagnosis
points at is a CONFIRMATION filter — require the cross to hold for N bars,
or clear VWAP by a minimum distance, before trusting it as real, cutting
the ~97% fill rate down toward something that might actually separate
trend days from chop. Not yet built or tested — flagged as the honest next
step for this specific idea, not sold as likely to work.

Runner: `scripts/run_vwap_trend_cross.mjs gold eurusd gbpusd usdjpy`.

## 21. Do the confirmation filters fix §20's whipsaw problem? Mostly no, one honest partial exception (2026-08-30)

**Why:** the owner asked "how would we filter out [the whipsaw noise]," then
to just build the candidates and see. Four filters, each opt-in on
`vwap_trend_cross`, composable, default off: `confirmTfMinutes` (wait for an
N-minute bucket's own close, reusing the "closes not wicks" convention, now
extracted to `barUtils.isBucketCloseAt` since this is its third caller —
`stackedFadeV1Engine.js` migrated to the shared version too, behavior
unchanged, regression-tested), `minCrossSigma` (require the close to clear
VWAP by a minimum number of σ, reusing `computeSessionVwap`'s own `sd[]`),
`requireTrendRegime` (causal ADX(14) on the session's own bars must already
read trending, via `indicatorCore.adxWilder`), `excludeSession` (skip a
given UTC session). +7 tests. New runner
`scripts/run_vwap_trend_cross_filters.mjs`.

**Pre-registered before running:** same house bar. Stated prior: genuinely
open — §20 found gross P&L ≈0 on the raw signal, so a filter that mostly
cuts trade COUNT would just reduce the (illusory) significance of a
near-zero number, unless the filtered subset hides a real edge under the
noise. Ten variants (each filter alone at 1-2 settings, one combination),
gold + 3 FX majors, all printed.

**Result: no filter crosses the pre-registered bar on any instrument. But
the filters are NOT equally uninformative — they falsify part of §20's own
diagnosis and point at a real, if still-null, mechanism.**

- **`confirmTfMinutes` barely reduces trade count at all** (even at 15
  minutes, fill rate only drops ~3-7pp from baseline's 96-99%). This
  falsifies the "1-bar noise" half of §20's diagnosis: most crosses hold for
  at least 15 minutes before eventually reversing — the whipsaw resolves
  over a LONGER horizon (hours) than any reasonable bucket-close window can
  filter, not in the first few bars.
- **`minCrossSigma` is the one filter that moves EVERY instrument the same
  direction — toward less-negative, not mixed.** At 1.0σ: gold OOS t
  −3.05→−2.84, EURUSD −12.01→−0.72, GBPUSD −14.68→−2.48, USDJPY −8.08→−0.54.
  Real, consistent, cross-instrument, and STILL not one instrument crosses
  zero — a genuine partial mechanism (a lot of the whipsaw is trivial,
  near-VWAP noise a σ-threshold correctly screens out), not a fix.
- **`requireTrendRegime` (ADX) makes gold WORSE** (OOS t −3.05→−9.24 at
  adx≥20) while modestly helping the FX majors — mixed, not promoted.
- **`excludeSession='London'` does almost nothing** — fill rate barely
  moves, confirming the whipsaw isn't concentrated in one session the way
  §19's fade-side finding was.
- **Two single-instrument near-zero results, flagged and NOT promoted,
  matching this study's standing discipline**: gold at `confirmTfMinutes:15`
  (OOS t **+0.28**, gross +0.0234% — the first positive OOS mean anywhere in
  this whole VWAP study) does not replicate on any FX major (EURUSD −7.67,
  GBPUSD −7.06, USDJPY −3.2 at the same setting); USDJPY at
  `minCrossSigma:0.5` (OOS t −0.02) does not replicate on gold/EURUSD/GBPUSD
  either. Both read exactly like the gold-only/single-instrument pattern
  this study has flagged and NOT trusted repeatedly (§7b, §13) — noted
  honestly, not sold as a lead.

**Verdict:** the diagnosis from §20 was half right. The problem isn't
mostly 1-bar wick noise (confirmation timing barely matters) — it's that a
large share of VWAP crosses are simply too small/close to be real
directional information, which `minCrossSigma` correctly, consistently
identifies across every instrument without yet finding an edge underneath.
Eleventh null on VWAP idea shapes in this codebase's work, and — like
§19 — one that narrows down WHY rather than just confirming the null again.

Runner: `scripts/run_vwap_trend_cross_filters.mjs gold eurusd gbpusd
usdjpy`.

## 22. Pushing `minCrossSigma` further, and does a stop-loss fix the fat tail? Two more nulls, one a caught-before-reporting methodology bug (2026-08-30)

**Why:** the owner said "keep going." §21 found `minCrossSigma` the one
filter moving every instrument the same (improving) direction, tested only
at 0.5/1.0σ — worth pushing further to see if the improvement continues,
plateaus, or reverses. Separately: `vwap_trend_cross` has never had a
stop-loss at all, unlike every fade-family test in this study — worth
checking whether that's (also) a fat-tail-risk problem before drawing any
further conclusions. New runners `scripts/run_vwap_trend_cross_sigma_sweep.mjs`
and `scripts/run_vwap_trend_cross_mae_diagnostic.mjs`. Engine gained real
MAE tracking (`maePrice`/`maeSigma`, walked off the actual OHLC path,
entry→exit) and a `stopSigma` param on `vwap_trend_cross` (opt-in, default
off, +2 tests: 46 total).

### 22a — `minCrossSigma` pushed to 1.5/2.0/2.5/3.0: superficially consistent OOS gains that fail the same-sign check on every single cell

**Pre-registered before running:** same house bar (OOS t>2, n≥30, positive
gross, same sign IS/OOS, gold + ≥2/3 FX majors). Stated prior: genuinely
open — §21 showed a monotonic direction only through 1.0σ; whether it
continues past that point was unknown either way.

**Result: on the raw OOS numbers alone, EURUSD and USDJPY look like they
found something — multiple consecutive σ-steps of positive OOS mean/t,
peaking at USDJPY 2.5σ (OOS t **+1.24**, gross +0.0514%). Checking the
pre-registered same-sign bar kills every one of them.**

| | 1.5σ | 2.0σ | 2.5σ | 3.0σ |
|---|---|---|---|---|
| gold IS / OOS t | −2.08 / −2.75 | −0.62 / −2.92 | +0.05 / −1.83 | +0.21 / −0.97 |
| EURUSD IS / OOS t | −1.81 / **+0.15** | −1.08 / **+0.81** | −1.48 / **+0.41** | −0.43 / **+0.24** |
| GBPUSD IS / OOS t | −0.53 / −1.32 | −1.65 / **+0.07** | −1.51 / −0.34 | −0.54 / **+0.49** |
| USDJPY IS / OOS t | −0.40 / **+0.55** | −0.11 / **+0.93** | −0.69 / **+1.24** | −0.15 / **+0.75** |

Every bolded OOS-positive cell sits opposite a negative IS mean at the same
σ — the exact IS/OOS sign-flip noise signature this study has repeatedly
flagged as disqualifying (§14, §14b, §18): chance resolving differently
across the two halves, not a stable effect. EURUSD and USDJPY show this at
EVERY σ level from 1.5 through 3.0 without exception; GBPUSD's pattern is
additionally inconsistent cell-to-cell (2.0σ and 3.0σ flip, 1.5σ and 2.5σ
don't). None of the three passes the pre-registered same-sign bar at any
level tested. Gold does not even get the superficial positive OOS —
pushing past 1.0σ makes it **monotonically worse** (OOS mean −0.0289% →
−0.0991% at 2.5σ, t −2.84 → −2.92), the opposite direction from the FX
majors, ruling out a universal "go to higher σ" story. Trade counts also
collapse fast (gold OOS n=20 at 3.0σ, under the n≥30 floor; others 68-116).

**Verdict:** twelfth null. Worth stating plainly because the raw numbers
alone (multiple consecutive improving OOS steps, real economic magnitude)
are exactly the shape that would look like a real finding without checking
the same-sign bar — this is precisely why that check is pre-registered
before running, not applied selectively after seeing a good number.

### 22b — does a stop-loss fix the fat tail? A caught methodology bug, then a clean, honest null

`vwap_trend_cross` rides to the opposite cross or session end with no stop
at all — a structural gap unique to this mode in the whole study. Two
questions, at `minCrossSigma=1.0` (§21's highest threshold with genuine,
non-sign-flipped negative results on all 4 instruments): (1) descriptively,
do losers show bigger adverse excursions than winners; (2) does adding a
real stop recover a tradeable edit.

**Descriptive MAE (σ units, walked off the real OHLC path):** losers show
meaningfully larger adverse excursions than winners on all 4 instruments —
winners mean 0.74-0.82σ (p50 0.61-0.73σ), losers mean 1.80-1.96σ (p50
1.58-1.60σ). Real and consistent, but close to tautological: a trade that
ends up a loser has, close to by definition, traveled further against the
position at its worst point than one that ends up a winner. Stated
honestly as descriptive, not causal, evidence.

**Testing the causal question required catching my own bug first.** The
first version of this diagnostic tried to answer "would a stop help" by
retroactively capping each trade's realized pnl at its own recorded MAE.
That approach is invalid by construction: `maePrice` is measured off
intrabar wicks (low/high) while the natural exit is measured off closes, so
`maePrice` is always ≥ the adverse move implied by the natural exit — a
retroactive cap can therefore only ever make pnl same-or-worse, and can
NEVER show a stop helping even if one genuinely would. Caught before being
reported (per CLAUDE.md's "assume code failure first" rule) and fixed the
honest way: a real `stopSigma` param on `vwap_trend_cross` that walks the
path FORWARD from entry and exits the moment price wicks past entryPx ±
stopSigma·σ, the same convention every other stop-based mode in this study
already uses.

**Result with the real forward-walked stop, `stopSigma` ∈
{1,1.5,2,2.5,3,4,5}, `minCrossSigma=1.0`: no stop level crosses the
pre-registered bar, or meaningfully improves on the no-stop baseline, on
any of the 4 instruments.** Gold and GBPUSD stay solidly negative and
statistically significant at every level tested (OOS t roughly −1.9 to
−3.8) — the stop does not rescue either, and on gold it sometimes makes the
t-stat MORE negative (variance shrinks with the mean). EURUSD and USDJPY's
already-near-zero, not-significant baseline OOS (t −0.72 / −0.54) stays
near-zero-to-negative at every stop level tried — no flip to a genuine
positive.

**Verdict:** clean, honest null, and it answers §20/§21's open question
directly — this is a slow-bleed/weak-signal problem (many small
negative-EV trades), not a fat-tail blow-up a stop-loss can fix. The larger
MAE on losers is real but does not translate into an exploitable stop.
Thirteenth null on this idea shape.

Runners: `scripts/run_vwap_trend_cross_sigma_sweep.mjs gold eurusd gbpusd
usdjpy`, `scripts/run_vwap_trend_cross_mae_diagnostic.mjs gold eurusd gbpusd
usdjpy`.

## Status

Engine `js/vwapFixedSigmaEngine.js` (+ tests; also exports `groupUtcDays` /
`computeFixedSigmaByDate` so trade-level engines share the identical band
unit, equivalence-tested; §11 added `vwapSlope`/`rangeConsumed`/
`momRangeMatrix` the same causal way, +2 tests; §12 added `bandSlope`
(new `atrWilder` import)/`regimeState`/`wtRegimeState`/`bandWalk` (a new
forward-scan OUTCOME, not a context dim), +1 test), report
`js/vwapFixedSigmaReport.js` (imports the shared `annotateHolds` gate from
`levelAtlasReport.js`; §11+§12's dims registered in `DIMENSIONS`; §12 added
`buildBandWalkBook`/`walkedEnough`/`WALK_THRESHOLD_BARS` mirroring
`buildVwapReturnBook`'s exact shape), runner `scripts/run_gold_vwap_sigma.mjs`,
controls `scripts/run_gold_vwap_sigma_controls.mjs` (§11+§12's dims added to
the ±1σ/±2-3σ race and return control checks, plus a new band-walk-outcome
control check and permutation baseline), cross-instrument sweep
`scripts/run_vwap_sigma_sweep.mjs` (§13 added T4/T5/R4 pre-named checks for
§11/§12's `rangeConsumed`/`regimeState`/`bandSlope`). Stage-2 trade test
`js/vwapImpulseEntryV1Engine.js` (+ tests) with runner
`scripts/run_gold_vwap_impulse.mjs` — null, kept as a costed, reproducible
harness. `js/stackedFadeV1Engine.js` (§9/§9a) gained `action:'fade'|'follow'`
(§14, +5 tests) — 'follow' is the with-trend trade on `bandSlope=expanding`,
runner `scripts/run_trend_follow.mjs`, also null on gold + 3 FX majors; §14a
added `followSlSigma` (+2 tests) to sweep stop tightness (runner
`scripts/run_trend_follow_sl_sweep.mjs`) — also null, all 32 cells, with a
diagnosed mechanism (win-rate collapses faster than R:R improves); §14b
added `confirmTfMinutes` (+2 tests, reusing `vwapExtensionAtlasEngine.js`'s
own closes-not-wicks bucket-close convention) — still null on gold (the
bar-defining instrument), though win rate improves meaningfully everywhere
and two secondary instruments turn OOS-positive with an IS/OOS sign-flip
flagged as noise, not a finding. Runner `scripts/run_trend_follow_confirm.mjs`.
§15 added a `--sigma-mode` CLI flag (default `fixedRms`, unchanged behavior)
to both `scripts/run_gold_vwap_sigma.mjs` and `scripts/run_gold_vwap_sigma_
controls.mjs` — no engine/report changes, `sigmaMode` was already wired
through `fixedSigmaWalk` and the book builders are unit-agnostic; this closes
the gap that the random-walk control could not previously be run matched to
developing mode. §16 added `excludeOverlap` to `stackedFadeV1Engine.js`
(+2 tests) and `--sigma-mode`/`--bands` flags to `scripts/run_stacked_fade.mjs`
(default `fixedRms`/`[2,3]`, unchanged prior behavior) — the developing-band
fade-to-VWAP trade test, pre-registered and run on gold + 3 FX majors: NULL,
every variant, worst (most negative) OOS t-stats of any trade test in this
study; the fixed-ATR stop checked and ruled out as an obvious miscalibration,
leaving a fat losing tail on deep-touch days as the leading unproven
explanation. §17 added `pmo` (Price Momentum Oscillator, Carl Swenlin — a new
indicator, not previously in this codebase) to `js/indicatorCore.js` (+3
tests, frozen-reference bit-for-bit check), wired it causally into
`vwapFixedSigmaEngine.js` (`pmoValue`/`pmoSignal`/`pmoState`, +2 tests, same
per-session-reset convention as `wt1`/`atr14`) and registered `pmoState` in
`DIMENSIONS`; new `requirePmoAgree` gate in `stackedFadeV1Engine.js` (+4
tests) mirroring `requireMomentumAgree`'s sign-vs-zero shape. Also ran a 2026
gold-only walkthrough of the exact `atrTfMin:1` (1-minute ATR stop) version
of §16's trade, per the owner's request. Both null: the 2026 1m-ATR
walkthrough is worse than §16's 15m-ATR version (win rate 25.5% vs 51%,
−7.0% cumulative) because the tighter 1m-based stop clips ordinary noise
before reversion plays out; the PMO gate is statistically indistinguishable
from no gate on the full pre-registered cross-instrument structure (barely
filters the pool — a genuine deep-band touch is already almost always
momentum-aligned by construction), the same conclusion §9a already reached
with WaveTrend's own version of this gate. Seventh null on this idea shape.
§18 added `requireApproachSpike` (Crabel's "the stretch" — a fast drive into
the level, paired with the existing `requireReject` for a real discretionary
exhaustion read) and `tpRetraceFrac` (a partial-retracement TP instead of
the full round trip to VWAP — the first test in this study to touch the TP
construction rather than only the stop) to `stackedFadeV1Engine.js` (+4
tests; a sign/algebra bug in the first draft of the TP formula was caught by
its own test before touching real data). Both null on the full pre-registered
cross-instrument structure: the exhaustion filter is mixed and small
(shrinks the pool ~85-90%, moves OOS t less negative on 3/4 instruments,
worse on GBPUSD, none positive); the partial-retracement target raises win
rate cleanly and monotonically but does NOT improve expectancy — on 3/4
instruments OOS t gets WORSE as the target shrinks, the mirror image of
§14a's stop-tightness finding from the other leg of the trade. The combined
variant produced gold's least-negative OOS t of the whole study (−2.96,
still solidly null). Eighth/ninth null on this idea shape. §19 added
`rsiValue`/`rsiState` (RSI(14) Wilder, per-session-reset, same convention as
`pmo`/`atr14`/`wt1`, +2 engine tests) and `buildTradeWinBook` to
`vwapFixedSigmaReport.js` — a new book type reusing the SAME `annotateHolds`
gate as every other book, reading a REALIZED trade's win/loss instead of the
touch race/return proxy (+4 tests, synthetic). Two new runners: an open scan
across all ~29 `DIMENSIONS` against realized trade outcome (permutation-
baselined, cross-instrument-checked) and a follow-up that turns the scan's
cross-validated survivors into an actual gated trade. Result: real,
non-mechanical structure (49/39/27/31 held findings vs a permutation floor
of ~8 on each of gold/EURUSD/GBPUSD/USDJPY) — five themes replicate on all
4 instruments (avoid London session, avoid mid-session touches, avoid
mid-range-consumed days, avoid Asia-range confluence, prefer a choppy/
inefficient approach into the band). Turning the two strongest (choppy
approach, and the 4 avoids stacked) into an actual trade: win rate rises
substantially and consistently everywhere, and gold's OOS t roughly halves
(−6.70→−3.2/−3.4) — the closest any configuration in this whole study has
come to the pre-registered bar — but EVERY variant on EVERY instrument
stays negative; losers still outsize winners even in the filtered pool.
Flagged explicitly: the filter's own discovery reused the same chronological
period later tested as its OOS, not a fully independent third sample.
Tenth null on this idea shape, the most informative one. §20 added a fourth
mode, `vwap_trend_cross`, to `vwapReversionEngine.js`'s existing "ONE VWAP
entry primitive" (already had `band_fade`/`vwap_bounce`/`band_follow`) — the
first idea in the whole study NOT anchored to a σ-band: trade WITH VWAP's
own directional read (the owner's "only go long while price is above VWAP"),
first fresh close-based cross of session VWAP each day enters, exits on the
opposite cross or session end, no stop/target (+4 tests). New runner
`scripts/run_vwap_trend_cross.mjs`. Result: NULL, decisively, all 4
instruments, all 3 direction variants — but for a genuinely different
reason than every band-fade test: gross P&L is essentially ZERO on every
instrument (a coin flip, not a wrong-direction bet), win rate 9-12%
everywhere because a bare cross fires on 96-99% of ALL sessions and
whipsaws immediately most of the time; the extreme OOS t-stats (down to
−25, the most negative of anything in the study) come from trade COUNT on
a near-daily-frequency signal, not effect size. Diagnosed structural
mutation this points at (not built): a confirmation filter (hold N bars, or
clear VWAP by a minimum distance) to separate real trend days from the
~97% that are just noise. §21 built all four candidate filters as opt-in
`vwap_trend_cross` params: `confirmTfMinutes` (extracted to shared
`barUtils.isBucketCloseAt`, its third caller — `stackedFadeV1Engine.js`
migrated too, regression-tested unchanged), `minCrossSigma` (reuses
`computeSessionVwap`'s own `sd[]`), `requireTrendRegime` (new `adxWilder`
import), `excludeSession` (+7 tests). Result: none cross the pre-registered
bar, but `confirmTfMinutes` barely reduces trade count even at 15 minutes —
falsifying the "1-bar noise" half of §20's own diagnosis — while
`minCrossSigma` is the one filter that moves EVERY instrument the same
direction (less negative, not mixed: EURUSD OOS t −12.01→−0.72, GBPUSD
−14.68→−2.48, USDJPY −8.08→−0.54, gold −3.05→−2.84 at 1.0σ), a real if
still-null mechanism — a lot of the whipsaw is trivial near-VWAP noise a
σ-threshold correctly screens out. Two single-instrument near-zero results
(gold at confirm=15m, USDJPY at minCrossSigma=0.5) do not replicate
cross-instrument and are flagged, not promoted, matching this study's
standing discipline. Eleventh null, again the one that narrows down why.
§22 pushed `minCrossSigma` further (1.5-3.0σ) and added real MAE tracking
(`maePrice`/`maeSigma`, walked off the actual OHLC path) plus a `stopSigma`
opt-in param to `vwap_trend_cross` (+2 tests, 46 total). Twelfth null:
EURUSD/USDJPY show multiple consecutive σ-steps of apparently-positive OOS
(up to USDJPY +1.24t at 2.5σ) that look like a real finding on the raw
numbers alone, but EVERY one of those cells is a negative-IS/positive-OOS
sign flip — the disqualifying noise signature this study has repeatedly
flagged (§14/§14b/§18) — and gold moves the opposite, more-negative
direction at the same thresholds. Thirteenth null: a real forward-walked
stop (`stopSigma`, engine-level; a first retroactive-cap version was caught
as mathematically invalid before being reported — MAE is measured off
wicks, the natural exit off closes, so a cap can only make pnl same-or-worse
by construction, never show a stop helping) does not rescue any instrument
at `minCrossSigma=1.0` — gold/GBPUSD stay significantly negative at every
level, EURUSD/USDJPY's near-zero baseline stays near-zero-to-negative.
Losers do show larger MAE than winners (real, consistent, but close to
tautological), yet it doesn't translate into an exploitable stop — a
slow-bleed/weak-signal null, not a fat-tail one, per §20's original
diagnosis.
Registered in `LEGO_MODULES.md`. No routes/UI — per the
playbook, the rows + book are the deliverable until something needs a live
view.

**Correction 2026-12-24 (`vwap-return-clock`):** section 7's random-walk control (16%, 19.3%) used one constant volatility, so it understated chance. Against the same days with each minute's direction scrambled, a random walk is back at VWAP within four hours after a first 2 sigma stretch 39% of the time on gold futures (real 44%), 40% on the euro (real 44%) and 58% on NQ (real 61%). The real return rates in this file stand; the size of the gap to chance does not.
