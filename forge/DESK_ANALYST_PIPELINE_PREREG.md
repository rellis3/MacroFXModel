# desk-analyst-pipeline — Does the desk's morning book call the day's direction better than chance, a single prompt and drift?

**Pre-registered 2026-11-03, before any outcome was computed.** No desk card has been scored against any price. The
scoring code is written after this file is pushed.

| | |
|---|---|
| ID / ledger id | `desk-analyst-pipeline` (one scored question, H1; H2-H5 are secondary cells under BH) |
| Branch | `ccr-4824155b-3im5ze` |
| Register row | `plans/RESEARCH_REGISTER.md` → `desk-analyst-pipeline` |
| Data | Forward only. The 41 desk instruments (`js/deskPack.js` `DESK_UNIVERSE`), OANDA M1 mid (`price=M`), London sessions from **2026-11-04**. Every scored date is after the lockbox date (2026-08-21) and after the system existed, so no parameter of the desk was fitted on any scored date. This test fits nothing and does not touch the H-A evaluation. |
| Seed | `20261103` (placebo shuffles and bootstrap, every script) |
| Uncertainty | Circular block bootstrap over London sessions, block 21 sessions, B = 2000 (`stats-defaults.md`). Cards are never resampled on their own: one day is one observation |
| Scripts / outputs | `js/deskScore.js` (pure scoring, tested in `js/deskScore.test.mjs`); daily rows saved by the server in KV `desk_run_score_<date>`; the verdict script `scripts/desk-analyst-pipeline/verdict.mjs` → `analysis/output/desk-analyst-pipeline/` |
| Harness | Own code. The unit is a forward daily book with its own price lines, which `runStudy` and `study.mjs` do not model |

## 1. The claim (required)

The pipeline (`plans/DESK_ANALYST_PIPELINE.md`) runs 11 analysts, a top-down debate (global, then currency, then
asset), a risk desk and a Head of Desk on the morning's Desk Pack. It writes one card per instrument on a five-step
scale (STRONG_LONG, LONG, FLAT, SHORT, STRONG_SHORT), with a size after a per-currency exposure cap. The owner wants
it to help "predict days". The claim tested is the plainest version: **on days when the book is written before
08:00 London, the direction of its cards, weighted by their size, beats chance over 08:00 to 21:00 London.**

## 2. Why it is not already settled (required)

- The Evidence Book holds many direction nulls on price-pattern inputs (the direction-bar programme; `day-recon-path-book`
  hard stop; `v3-p50-follow-pre2020` NULL). None tests a language-model synthesis of the whole desk.
- The forward ledger (`evidence_memory` feed) shows the desk's older single-signal calls at a 0.431 one-day hit rate
  (n = 420). That is a different system, the engine leans, not this book.
- So this is not a re-run of a banked null. It is the first test of the multi-agent book, and the prior from the
  repo's own direction record is **sceptical**: the expectation below is null.

## 3. Definitions, fixed in advance (required)

- **Eligible day.** A London weekday with a saved desk run whose `finishedAt` is before **08:00 London** on its own
  date, `mode = full` and `head.ok`. A run finished later (a manual run in the day) is scored and shown but is
  **not** in any scored cell, because it has seen part of the outcome window. If a date has several runs, the
  earliest eligible one counts.
- **Live card.** A card rated LONG or STRONG_LONG (direction +1) or SHORT or STRONG_SHORT (direction −1), with
  `levels` (open, up.p50, down.p50) present. FLAT and REVIEW cards carry no direction and are not scored.
- **Unit (u).** The day's own forecast scale for that instrument: u = ((up.p50 − open) + (open − down.p50)) / 2,
  from the card's `levels` (the vol forecast's O→H / O→L p50 lines in price, written before the run). Known at the
  run, no lookahead.
- **Entry and exit.** Entry = the open of the first M1 bar at or after 08:00 London. Exit = the close of the last M1
  bar before 21:00 London. Both inside the `london22` research window (data-rules item 1). A card with no M1 bar
  in either minute window (instrument closed, feed gap) is **recorded as missing and counted**, never dropped
  silently (data-rules item 6).
- **Card score.** R = direction × (exit − entry) / u, clipped to [−3, +3].
- **Day score (primary).** S = Σ sizeᵢ·Rᵢ / Σ sizeᵢ over the day's live cards with size > 0. Size is the Head of
  Desk's size after the exposure cap. A day with no live sized card has no S and is not counted (recorded).
- **Costs.** None in the primary. This scores a forecast, not a trade (§7). A cost-on version (half the OANDA spread
  each way, in u) is reported, not scored.
- **Controls.**
  - **Shuffle placebo.** For each day, the live cards' directions are permuted across that day's cards, keeping the
    count of longs and shorts and the sizes. 2000 shuffles per day. Each shuffle keeps the day's market moves and
    the book's net tilt. It removes only which market got which sign.
  - **Single-prompt control (H2).** On the same morning, one model call (same model tier as the Head, the same pack
    read in one 60 k-character slice, the same card schema) writes its own 41 cards. Role file
    `desk/roles/control_single.md`, written before this test starts and frozen except for amendments.
  - **Drift (H5).** "Long every instrument the desk has a live card on, equal weight", the same window.
- **Sample.** Every eligible day from 2026-11-04. Halves for the stability gate: the first and second half of the
  eligible days at the judgement date, split by date.
- **What may change during the window.** The owner may edit role files and prompts as he reads the book. Every run
  records `rolesHash` (SHA-1 of all role files) and the model of each call. The test scores **the desk as operated**,
  and the verdict reports the result by roles hash as description. A change to the card scale, the universe or the
  eligibility time is an amendment, written before the next scored day.

## 4. Hypotheses, expectation first (required)

| # | Question | Pre-registered expectation |
|---|---|---|
| H1 | Mean day score S̄ > 0 (the scored cell) | **Null.** The repo's direction record says direction rarely survives |
| H2 | Desk minus single-prompt control, both scored **unweighted** (mean of direction × R over live cards, sign only), paired by day: mean difference > 0 | **Null** |
| H3 | Conviction: mean R of STRONG cards minus mean R of the other live cards, day-clustered: > 0 | **Null** |
| H4 | Race: among live cards where price touches entry + u or entry − u before 21:00, share where the lean-side line is touched first > 50% (day-clustered) | **Null** (≈ 50%) |
| H5 | Desk unweighted score minus the drift benchmark, paired by day: > 0 | **Null** |
| **THE GATE** (H1) | VALIDATED only if all hold: the bootstrap 95% CI of S̄ is above 0; S̄ ≥ **0.05 u**; S̄ is above the 95th percentile of the shuffle placebo's mean; and S̄ > 0 in both halves | |
| **THE MIRROR** | The shuffle placebo is the mirror: a book whose signs are scrambled within the day. Its mean should sit near 0; if it does not, the design is biased (a net-tilt or drift effect) and that is reported before any verdict | |

## 5. Power — what this design can and cannot find (required)

No day has been scored, so there is no control sample yet. Rule, fixed now:

| Cell | Planned n | Outcome SD | Design effect | MDE (80%, α 0.05 two-sided) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| H1 day score | ≥ 120 eligible days | from the **shuffle placebo's** day-score SD over the first 20 eligible days (a control sample: it never uses the book's own signs) | 1 (one observation per day; block bootstrap handles serial correlation) | `mdeMeanDiff`, filled in Amendment A3 at day 20 | 0.05 u | POWERED if MDE ≤ 0.05 u at the planned n |

- At day 20, Amendment A3 (PRE-RESULTS for the scored cells: it reads only placebo SDs) records the SD, the MDE at
  120 days, and **N_req**, the eligible days needed for MDE ≤ 0.05 u.
- **Judgement date** = the day the eligible count reaches max(120, N_req). If that has not happened by
  **2027-12-31**, H1 is **UNDERPOWERED** and the test closes.
- Rough expectation, for scale: with a day-score SD near 0.4 u, 120 days gives an MDE near 0.10 u, so the pass bar
  may need about 500 days. If A3 says so, the verdict is very likely UNDERPOWERED unless the owner extends the
  window. That is written here so it cannot be argued later.

## 6. Multiplicity — how many cells, and the corrected bar (required)

- **Scored cell:** H1 only. One cell, no correction. Its gate is conjunctive (CI, size bar, placebo, both halves).
- **Secondary cells** H2-H5: Benjamini-Hochberg at q = 0.10 across the four (`benjaminiHochberg`), p-values from
  the bootstrap CIs via `pFromCI`. A secondary cell that survives BH is a candidate, never a result.
- **Disaggregation** (by asset group, by instrument, by roles hash, by global tone): descriptive, BH q = 0.10 with
  `chanceBaseline`, never a pass.
- **Promotion bar:** nothing here sizes a real position. If H1 passes, any live use needs |t| ≥ 3 on H1 or a second
  forward window.

## 7. What this does NOT test (required)

- **Tradability.** No costs, no stops, no plan zones, no entry timing beyond 08:00. A pass is not a trading system.
- **Size as risk.** Sizes weight the day score; whether the sizes are good risk is not tested.
- **The newsletter, the rulings, the currency ranking** as separate forecasts. Only the cards are scored.
- **Multi-day calls.** Only 08:00 to 21:00 on the run's own date.
- **Cause.** A pass says the book's signs lined up with the day; not which analyst or stage made that happen.
- **Interim numbers.** The desk-run page shows the running score from day one, labelled "interim, not judged".
  Nothing is decided from it before the judgement date, and the pipeline is not tuned to it: a role edit made
  because of the running score is logged as an amendment (POST-HOC, can only demote).

## 8. What each verdict changes (required)

- **VALIDATED** → ledger `validated` (research-only until |t| ≥ 3); the cards stay labelled "context" on every page
  until a second forward window confirms. The newsletter may say "the desk's book has called the day better than
  chance over N days", with the number.
- **NULL** → ledger `null`; the desk page and the newsletter say the book's direction has been tested and found no
  edge; the book stays as written context (rulings, plans, levels), and the reflection loop is judged on its own.
- **UNDERPOWERED** → ledger `underpowered`; say how many days the bar would need; the owner decides whether to extend.

## Amendments

### A1 — 2026-11-03 — PRE-RESULTS
§3 said a card with no M1 bar "in either minute window" is missing, without saying how wide the windows are. Fixed
now, before any card has been scored: **entry** = the open of the first M1 bar in [08:00, 09:00) London; **exit** =
the close of the last M1 bar in [16:00, 21:00) London (US grain and soft CFDs stop trading before 21:00, and their
last bar of the day is their exit). A card with no bar in either window is missing, counted and reported by
instrument. The power amendment named in §5 is now A2. No outcome had been computed.

### A2 — 2026-11-03 — PRE-RESULTS
Session updates (Phase 5) are built: at 08:05 and 14:35 London an update agent may change some cards. They do not
touch this test. The scored book is the morning book as written before 08:00, kept apart in `desk_run_elig_<date>`
and never edited. The updates are stored beside it and scored in the evening as a description only: new view minus
old view over the rest of the day, size-weighted. They are in no scored cell, and no cell here changes. The power
amendment named in §5 is now A3. No outcome had been computed.

### A4 — 2026-11-03 — PRE-RESULTS
Two additions, neither a scored cell. **Attribution** (Phase 10, `js/deskAttribution.js`): each layer is scored as its
own book on the same moves (the global tone alone, the currency ranking alone, the asset desks, the Head unweighted,
the Head sized), with what each step added. **The data quality officer** (Phase 14, `js/deskDataQuality.js`): before a
run, a pack it would hold (no forecast lines, three or more critical feeds out, or an analyst seeing under 40% of its
data) is rebuilt once. A run still counts only if it finishes before 08:00 London (§3); this changes no rule. No
outcome had been computed.

### A5 — 2026-11-03 — PRE-RESULTS
Before the first counted day, the morning pipeline gains one stage. **The red team** (Phase 7,
`desk/roles/red_team.md`) attacks the asset desks' draft book after the risk desk. Its targets are crowding,
contradictions, tested-null ideas, events in the window, stretched moves and missing data. The Head of Desk then answers
each challenge and may change cards. The scored book is still the Head's book as written before 08:00 (§3), and the
desk is still scored as operated. The single-prompt control (H2) is unchanged and never sees the red team. **Portfolio
risk** (Phase 11, `js/deskRisk.js`) describes the book's concentration and scenarios and is not a scored cell. No
outcome had been computed.

### A6 — 2026-11-03 — PRE-RESULTS
Before the first counted day, one input and four reports are added around the scored book. **Input:** the Desk Pack
gains the feed `desk-weekly`, the weekly strategist's Sunday view (agent 19, `desk/roles/weekly_strategist.md`), read
by the evidence clerk as the desk's own context, never as evidence or a card. **Reports that never change the scored
book:** the claims checker (Phase 16) reviews the published newsletter after the run; the trade watcher (agent 18)
reports when prices reach a card's plan levels; the chief of staff (agent 22) sends a summary; the journal coach and
execution analyst (Phases 8 and 13) read the bots' trades. The desk is still scored as operated, by role version
(`rolesHash`). The single-prompt control (H2) reads the whole pack as before, so it sees `desk-weekly` too: both arms get the same inputs. No outcome had been computed.

### A7 — 2026-11-03 — PRE-RESULTS
Before the first counted day, the Desk Pack gains the feed `desk-news`: the last 18 hours of tier-1 and tier-2
headlines from the news analyst (agent 21: central-bank feeds, Finnhub and market RSS, tagged by rule and read by a
model). The events analyst reads it as facts to weigh, never as a signal; the session updates (not scored, A2) read
the headlines since the book. The single-prompt control reads the whole pack, so both arms see it. No outcome had
been computed.

### A8 — 2026-11-04 — PRE-RESULTS
Before the first counted day was scored, Phase 3's day-forecast writer is added (`desk/roles/day_forecaster.md`,
`js/dayForecast.js`). It runs after the morning book is saved, reads the book and the ladders, and calls each main
market's range bucket, trend-or-range day and the session that sets its extremes. It never changes the scored book,
is not an arm of H1-H5, and is scored separately and descriptively (against chance and "always the most common
outcome"). No outcome had been computed.

### A9 — 2026-11-04 — PRE-RESULTS
New feeds join the Desk Pack before the first counted day was scored: each central bank's own policy rate
(`policy-rates`) and what short-rate futures price for every bank (`cb-expectations`), both read by the rates and
central-bank analyst. Further feeds found by the terminal data audit (plan §9af), added the same way: `world-rates`
(BIS policy rates for ~39 banks) to the rates analyst; `em-gauges` (USD/CNH, MXN, ZAR, TRY) and `chain-extra` (EM dollar,
EM corporate spreads, MOVE) to the global-market analyst; `hedging-summary` (dealer gamma per market) to the options analyst. Then (§9ag): `global-yields` and `term-premium` to the
yields analyst; `credit-board`, `liquidity-board` and `xccy-basis` to the credit and funding analyst; `world-stress` to the
global-market analyst. Inputs only: the scoring, the arms and the hypotheses are unchanged. No outcome had been computed.

### A10 — 2026-11-04 — measurement added; a feedback switch added OFF
Written on 2026-11-04 without reading any desk score (the first counted day is scored after 21:10 London that day).
Owner's build list item 1, the **analyst scorecard** (`js/analystScorecard.js`, plan §9aj). **Measurement, not a
scored cell:** after each evening score, every analyst's calls that morning (the net impact it gave each currency,
instrument and RISK, with a conviction) are scored on the same window and unit as §3: hit rate by conviction, Brier
and calibration, edge and skill, and a weight shrunk towards 1.0. It is descriptive; H1-H5, the gate, the controls and
the judgement date are unchanged. **Input:** the Desk Pack gains the feed `analyst-scorecard` for the evidence clerk
(role `evidence_memory.md` item 7, so `rolesHash` changes), as `desk-memory` was added: the desk's own record, read as
context, never as an impact; the single-prompt control reads the whole pack, so both arms see it. **Feedback,
switched off:** with service `analystScorecardFeedback` on, the Global Manager, the Currency Manager and the Head read
each analyst's record and weight before ruling. That would change the book's behaviour in response to its own running
record, which §7 rules out without an amendment, so it ships **default OFF** (`js/serviceFlags.js`); while off, every
ruling's prompt is exactly as before. Turning it on is a new amendment written before the next scored day, naming the
date. Every run records `run.trackRecord` when the rulings read it, the desk is still scored as operated, and the
verdict reports H1 with and without the feedback as description (like the roles hash), never as a scored cell. The
control (H2) never reads the scorecard.

### A11 — 2026-11-04 — PRE-RESULTS
The risk desk and the Head get one new prompt input (plan §9ak). It is the asset desks' draft book at size 1, read
through `js/factorRisk.js` and `js/scenarioEngine.js`. It gives the factor exposure (dollar, carry, risk-on, commodity,
US rates), the VaR/ES, the effective bets, the standard scenarios and the historical replays. All of it is arithmetic on
OANDA and FRED history up to the previous close: no model call, and nothing after the run starts. The role files of the
three risk voices, the Head and the evidence clerk say how to read it, so `rolesHash` changes. The Desk Pack gains the
feed `book-risk` (the latest saved book's read), for the evidence clerk. The single-prompt control reads the whole pack,
so it sees that feed too. It never sees the draft-book section, because it has no draft book, the same as the red team
(A5). The scored book is still the Head's book as written before 08:00 (§3), and the desk is still scored as operated,
by role version. Inputs only: the scoring, the arms and the hypotheses are unchanged. No hypothesis test had been run.

### A12 — 2026-11-04 — the analyst-scorecard feedback switched ON from the 2026-11-05 run
Written on 2026-11-04, before the next scored day, by the owner's decision ("I will set SVC_ANALYST_SCORECARD_FEEDBACK").
From the desk run of **2026-11-05** onward, service `analystScorecardFeedback` is on (`SVC_ANALYST_SCORECARD_FEEDBACK=1`
on the server): the Global Manager, the Currency Manager and the Head read the section "Analyst track record
(scorecard)" described in A10 before ruling. What was known when this was written: no counted day had been scored (the
one scored day, 2026-11-03, does not count in the test), and the scorecard held no analyst with ten scored mornings, so
every weight was 1.0 and every record "unproven"; the switch was not chosen in response to any result. The weights move
slowly (0.5 to 1.5, shrunk towards 1.0) and every record stays "unproven" for its first ten mornings, so the rulings
see little difference at first. Nothing else changes: H1-H5, the gate, the controls, the scoring and the judgement date
are as before; the single-prompt control (H2) never reads the scorecard. The desk is scored as operated; each run records
`run.trackRecord` (on or off, as of which scored day), and the verdict reports H1 for the days before and after
2026-11-05 separately, as description, never as a scored cell. If the switch is turned off again, that is a further
amendment naming the date.

### A13 — 2026-11-04 — PRE-RESULTS — ten markets join the universe
Written on 2026-11-04 at the owner's request ("yes add all 6 crosses and NOK SEK too"), without reading any desk score.
**The universe changes from 41 to 51 markets**: the six G8 crosses the desk did not trade (GBPNZD, AUDNZD, AUDCHF,
NZDCHF, CADCHF, CHFJPY) and four Scandinavian pairs (EURNOK, EURSEK, USDNOK, USDSEK), all in the FX crosses group
(`js/deskPack.js` DESK_UNIVERSE, kept equal to the vol forecast's INSTRUMENTS by a test). They join the book from the
**first desk run after the change is deployed**; every run before that is a 41-market run. Each gets the daily vol
forecast's p50/p75/p90 lines from ~800 OANDA daily bars like every FX pair. The ladder widths are the fitted
per-pair rows where they exist (GBPNZD, AUDNZD, AUDCHF, CADCHF, CHFJPY) and the fitted FX class default where they do
not (NZDCHF and the four NOK/SEK pairs); no new constant was fitted.
**NOK and SEK are traded, not debated**: the currency debate, the Currency Manager and the Head's currency views stay
the eight, so H1-H5 and the schemas are unchanged. A NOK or SEK pair is read from its EUR or USD leg's ruling,
Norges Bank or the Riksbank (BIS `world-rates`, monthly), NOK against Brent (`commodity-fx`) and the risk tone
(`desk/roles/asset_desk.md`, `head_of_desk.md`, `rates_cb.md`, and `control_single.md`, so the control reads them
the same way; `rolesHash` changes). The asset desks get each NOK/SEK pair's bank and oil context alongside its lines
(`js/deskRoles.js` scandiContext), and its levels to four decimal places. The per-currency exposure cap
(`js/deskExposure.js`) counts NOK and SEK legs like the eight, at the same cap.
**Scoring is unchanged**: the eligible day, live card, unit u (each card's own p50 lines), the window, the day score,
the shuffle placebo, the single-prompt control (now 51 cards), the drift benchmark, the gate and the judgement date
are as in §3-§6. The desk is scored as operated, so H1 counts every live card in the book of the day, new markets
included. As description, never as a scored cell, the verdict reports H1 (and H2, H5) **with and without** the ten new
markets, and the days before and after the first 51-market run separately. Known limits, recorded now: the forecast's
event tag reads no Norwegian or Swedish releases (the calendar feed carries the eight currencies and CNY only), so a
Norges Bank or Riksbank day is priced as an ordinary day for its pairs; the analyst scorecard's realised move for a
currency (A10) is the mean over its FX pairs, so EUR and USD now average over more pairs. The attribution's risk
basket (A4) is unchanged.
Length: on 2026-11-04 the Head wrote 22.8k tokens for 41 cards and the single-prompt control 28.8k (cap 32k), so 51
cards would push the control past the cap. Both role files therefore ask for FLAT or size-0 cards in one short
sentence (at most 20 words, no plan), the same instruction in both arms so H2 stays a fair comparison, and the two
calls get a 10-minute answer window. The cap itself is unchanged.

### A14 — 2026-11-04 — PRE-RESULTS — release reactions feed for the events analyst
Written on 2026-11-04 at the owner's request (build list item 2, "expectations vs reality"), without reading any desk
score. The Desk Pack gains the feed `release-reactions` (`/api/release-reactions?pack=1`, `js/releaseReaction.js`) for the
events and news analyst: for each high-impact print the live surprise reader logged, the actual move at +30 min and +4 h
against what earlier releases of the same family did for a surprise of that size (priced in / in line / underreaction /
overreaction / opposite), and how often each family moved markets as expected, by VIX regime. History with its count,
never a forecast; the role file `desk/roles/events_news.md` item 3 says so, so `rolesHash` changes. The single-prompt
control reads the whole pack, so both arms see it. The chain transmission statistics built the same day (`/api/chain-stats`)
are deliberately NOT a pack feed: they describe what is coupled or broken now and must not reach the desk as an impact.
Inputs only: the scoring, the arms and the hypotheses are unchanged. No hypothesis test had been run.

### A15 — 2026-11-04 — PRE-RESULTS — thesis against reality (description) and two input changes
Written on 2026-11-04 without reading any desk score beyond the one already shown on the terminal (2026-11-03, not a
counted day). Owner-approved items 1 and 5 (plan §9am). **Description, not a scored cell:** after each evening score,
`js/thesisReality.js` lays the morning book claim by claim against the day on §3's window and unit (the regime call
against the risk basket, the currency ranking against the realised currency moves, each sized card's direction,
invalidation and p50/p75 lines, the range forecast against the realised range). It never changes a card, never
rewrites the run, and H1-H5, the gate, the controls, the scoring and the judgement date are unchanged; the verdict may
quote its tally as description, never as a test. **Inputs:** (1) the Desk Pack gains the feed `thesis-reality` for
the evidence clerk (role `evidence_memory.md` item 9, so `rolesHash` changes), read as the desk's own record, never as
an impact, like `desk-memory` (A10's pattern); the single-prompt control reads the whole pack, so both arms see it.
(2) The asset desks' per-instrument data (`js/deskRoles.js` groupData) now names any stale or missing feed behind a row
(`dataStatus`), so stale forecast lines are no longer read as today's; the control's levels come from the same data and
are unchanged. Display-only changes (the signed −5..+5 score, labelled convictions, "no data" for missing values, the
"What drives this" explainer) change nothing the desk reads. The desk is scored as operated, by role version.


### A16 — 2026-11-05 — PRE-RESULTS — a reply cut off at the output ceiling is retried shorter
Written on 2026-11-05 after that morning's Head of Desk reply was cut off at the 32,000-token cap twice. The cap counts the model's thinking, and the book had 51 cards. The run therefore had no book; it is not an eligible day (§3), and no score was read. Until now, a reply cut off at a cap below 32k was retried with twice the room, but at the 32k ceiling the same prompt was simply sent again and failed the same way.

**Change.** At the ceiling, the retry now appends one fixed instruction (`SHORTER` in `js/deskRun.js`): the same JSON shape and the same calls, written much shorter, with brief thinking, a few words for a FLAT or size-0 card and no plan. The words are identical for every role and both arms, so H2 stays a fair comparison. The cap, the scoring, the arms, the hypotheses and the judgement date are unchanged. The desk is scored as operated, by role version.

**Operational change.** When the Head fails, the finished stages' checkpoint is kept for 6 hours, so a re-run redoes only what failed. No hypothesis test had been run.

### A17 — 2026-11-05 — PRE-RESULTS — the cards' price lines come from the validated forecast pick
Owner decision, 2026-11-05. No hypothesis test had been run, and no desk score was read to make this change: one eligible day exists so far (2026-11-04).

**Change.** Each card's `levels` (the open and the up/down p50/p75/p90 prices) are attached after the Head writes, in `js/deskRoles.js` `groupData`.
- **Was:** the plain production ladder (`/api/vol-forecast`).
- **Now:** "Forecast · chosen ★" (`/api/vol-forecast/persist-ladder/json`, persistence + implied vol; Evidence Book `forecast-pick`, VALIDATED, `forge/FORECAST_PICK_PREREG.md`), wherever it covers the market (34 of the 51) and its Desk Pack feed is fresh.
- **Elsewhere:** metals other than gold, energy, grains, NOK/SEK and crypto keep the plain ladder. Each card records which source it used (`levels.source`).

**Why.** The desk's lines should be the one set the repo has validated as best. The plain ladder runs tight after calm spells and wide after busy ones; the pick fixes that, at 0.968–0.980 of plain's pinball loss, walk-forward 2020–2026.

**What it changes in the test.**
- The scoring unit u (the day's p50 half-range, §3) now comes from these lines. A day is scored in the unit of the lines it actually carried.
- The control's cards get the same lines, so H2 stays a fair comparison.
- The trade watcher's zones, targets and invalidations, and the paper-trade record, follow the cards automatically.

**Effective** from the first run after deploy. Earlier days keep the lines they were written with. The verdict reports H1 for days before and after this amendment as description (like the roles hash), never as a separate scored cell.

### A18 — 2026-11-05 — PRE-RESULTS — plan shape: a rule for the asset desks and the Head, and a check on every card
Owner decision, 2026-11-05. No hypothesis test had been run; one eligible day exists (2026-11-04).

**Why.** The paper-trade record (description only) found that on 2026-11-03 nine of eighteen "first target" hits made nothing. Each card's entry zone reached, or sat past, its own first target (the p50 line on its side). For example, the AUDCAD short had a zone of 0.97531–0.9808 around a down p50 of 0.97688. The zones were also often several p50 moves wide.

**Changes.**
1. **Role files** `asset_desk.md` (item 3), `head_of_desk.md` (item 4) and `control_single.md` (item 4) gain the plan's shape:
   - for a long: invalidation < zone < up p50;
   - for a short: invalidation > zone > down p50;
   - the zone is two close prices, at most one p50 move wide;
   - no zone once price has passed the p50 line on its side.

   `rolesHash` changes.
2. **`js/planCheck.js`** attaches `planCheck: { ok, issues }` to every sized card of the Head's book and of the control. The issues it can raise: no zone, a zone that reaches the first target, an invalidation inside the zone, a zone wider than one u, no invalidation.

   It describes only. It never changes a rating, a size or the direction H1 scores.

**What is unchanged.** H1–H5, the gate, the arms, the scoring unit (A17) and the judgement date. The control's own role file (`control_single.md`, item 4) gets the same shape rule, so both arms read the same instruction and H2 stays a fair comparison. The trade watcher and the paper trades already require the first target to be ahead of the entry; they are description and are not covered by this prereg. The desk is scored as operated, by role version.
### A19 — 2026-11-29 — PRE-RESULTS — the plan's numbers are built by code; the Head writes the call
Owner decision, 2026-11-29 ("single voice across the entire site").

**Why.** A18's rule was given to the model and the check only described. On 2026-11-27, 7 of 16 sized cards still failed the check: zones spanning the whole expected day (USDJPY 158.95-159.62, its top the first target), invalidations inside the zone, and GOLD already through its invalidation at publication (06:53) because the lines hang off the 00:00 UTC open. A plan that contradicts itself was published and shown on every page.

**Changes.**
1. **`js/planBuilder.js`** builds every sized card's entry zone, invalidation and first target from today's forecast lines and the OANDA mid when the book is published: long, zone = down p50-p75 (cut at the price if inside it; the slice left to p90 once past p75), invalidation = down p90 (a quarter u past the zone when the zone reaches p90), first target = up p50; short mirrored. Price through the invalidation, or the first target already traded, or no lines: `plan.state = 'no-entry'` with the reason, and the call stands. The Head's own plan is kept as `modelPlan`.
2. **`head_of_desk.md`** item 4: the Head no longer writes plan prices; it gives `timing` and, in the why, the condition that would make it stand aside. `rolesHash` changes.
3. **`js/tradeWatch.js` cardPlan** skips a no-entry card.
4. **The rule engines become Head inputs** (`js/deskEngines.js`, `head_of_desk.md` new item 6): the bias engine's per-currency read (direction, score, top two drivers) and the Bias process's per-market call go into the Head's prompt (full and quick modes), and the Head says in one clause why where its card differs from them. Before this the site showed them as rival calls beside the book. `rolesHash` changes. The single-prompt control does not get them, so from this date H2 compares the desk with the engines against the control without them; H2 rows are not pooled across the date.

**Unchanged.** Ratings, conviction, sizes and the direction H1 scores. The single-prompt control's book gets the same built plans, so both arms are still on one rule (H2 stays a fair comparison). The paper trades and the trade watcher read the built plan from this date, so the paper record before and after 2026-11-29 is on different plans and is not pooled across the date. The asset desks still write zones in their drafts (inputs to the Head); option walls and swing levels they cite are not used by the builder.


### A20 — 2026-11-29 — PRE-RESULTS — a call stands until an input changes it

**Why.** Over the 10 mornings 16-27 Nov 2026 the Head's book changed 187 ratings: 180 moves into or out of FLAT and 7 long/short reversals; 128 more cards changed size only. By the first matching cause: 75 followed a change in a leg's currency bias, 27 a USD bias change, 64 went FLAT or back for a reason about the day ("range already used", "session spent", "no options read"), and 21 changed on the same inputs. Over the next three sessions the new call beat the old one 91 times in 168 (no better than chance); the same-input changes 7 in 18. The currency biases changed 36 times, 26 of them across or to/from 0 (JPY 7, CAD 6, GBP 5, CHF 4); JPY went 0, +1, -1, -1, +1, +1, -1, 0, +1, -1 while USD/JPY held a 1% range and the same inputs were cited on both sides; three sessions on, the currency followed the change 17 times in 33. SILVER went short, flat, short, flat, short, flat, short while it fell 15%. Exploratory (one sample, n small); the numbers motivate the rule, they are not a test of it.

**Changes.**
1. **`js/deskStability.js`**: the last book before today, with its session updates applied, goes to the Currency Manager (its currency biases) and the Head (biases and cards). In code, after the Head: a currency bias that changes side (-, 0, +) or a card whose direction changes (long, flat, short) without `changedBecause` (the input that changed since yesterday) keeps yesterday's direction; the change is recorded under `book.stability.held` and in the card's why. Size is never held (a held card keeps today's size; 0 = no new position today). Strength and size changes are free.
2. **Schema**: `changedBecause` on currencies and cards (optional; kept when given).
3. **Role files**: `head_of_desk.md` item 7, `currency_manager.md` (yesterday's biases, name the changed input), `asset_desk.md` (FLAT means no view, not "no entry today"). `rolesHash` changes.

**Unchanged.** The direction H1 scores and the scoring method. The single-prompt control gets no yesterday and no hold, so from this date H2 compares a held book against an unheld control; H2 rows are not pooled across the date.

**Watch (descriptive, no threshold set here).** Count of held changes per morning, the share of cards whose direction changes day to day, and the reasons given in `changedBecause`; a held change that the next three sessions favour is logged against the rule.

### A21 — 2026-11-30 — PRE-RESULTS — the FX factor scorecard is a Head input

**Why.** The owner wants the bias to reconcile with the standard institutional FX factors. The desk's currency bias has so far matched the next session's move 45 times in 88 (`/api/desk-bias-record`, 3-27 Nov), no better than a coin, and a plain follow-the-trend rule scored about the same.

**Change.** `js/deskEngines.js` adds a section built from `/api/fx-factors` (js/terminal/factorScorecardCore.js): per currency the composite (equal-weight of carry, rates momentum, value, price momentum, positioning (contrarian) and data surprise, with coverage n/6) and each factor's z. `head_of_desk.md` item 6: where a currency's bias goes against a composite beyond +-0.5, the why names the factor overruled and the reason. `rolesHash` changes. The factors are descriptive: every cited Evidence Book entry is underpowered or null.

**Unchanged.** Scoring, H1, the stability rule (A20). The single-prompt control does not get the scorecard (as with A19's engines), so H2 rows are not pooled across the date.

**Watch (descriptive).** The share of currencies whose bias sign matches the composite's sign each morning, and the bias record for agreeing vs disagreeing currencies once n allows.

### A22 — 2026-11-30 — PRE-RESULTS — two corrections after the first book under A19-A21

The 30 Nov book (the first under A19-A21) held 24 changes and passed 2 with a named reason, as A20 intends. Two faults:
1. **Held at FLAT kept a size.** 20 cards the Head moved from FLAT to a side without a reason were held at FLAT but kept the size the Head gave the trade it wanted (e.g. SILVER FLAT 0.4). A card held at FLAT now carries size 0 and no plan; the wanted size and plan are kept under `held` for audit (`js/deskStability.js`).
2. **Levels in the timing.** The Head still quoted prices in `plan.timing` (EURUSD "only on a re-take of 1.0935-1.0941" beside a built zone of 1.09545-1.0972). Code now replaces decimal prices in the timing with "the plan's zone" (`js/planBuilder.js stripLevels`); `head_of_desk.md` item 4 says so. `rolesHash` changes.

Neither changes a rating or a direction score.

### A23 — 2026-11-30 — PRE-RESULTS — terms of trade joins the factor composite

The FX factor scorecard (A21) gains a terms-of-trade column for AUD, NZD and CAD (the ToT board's 3-year index z, oriented +), counted in their composite (of 7; 6 for the other five). The Head reads the composite as before; its section label names terms of trade. Untested in the Evidence Book. No other change.

### A24 — 2026-12-01 — PRE-RESULTS — one voice: factor anchor, feed-cited changes, pair cards from the currency legs
Owner-approved, 2026-12-01. No hypothesis test had been run and no desk score was read to make this change.

**Why.** A consistency trial ran the full desk twice on the 27 Nov saved pack (same inputs). The currency biases agreed on side
for 5 of 8 (GBP and CAD opposite, CHF 0 vs -1). The cards agreed in direction on 24 of 51 (24 "one flat", 3 opposite: EURAUD,
EURCAD, GOLD); the single-prompt control, run twice the same way, agreed on 34 of 51. On the 1 Dec book the Head flipped GBP -1 to
+1 and CHF +1 to -1 with `changedBecause` texts that named no new input ("BoE hiked ... on 8-1", "the ruling now states ..."), and
A20's text-length check accepted them. Anthropic models take no temperature setting, so the fix is structural. Exploratory (one
pack, two runs); the numbers motivate the change, they are not a test of it.

**Changes**, applied by code in `js/deskRun.js` runDesk after the Head's book is validated, in this order:
1. **Factor anchor** (`js/deskVoice.js` anchorToFactors). runDesk gets `factors` = the per-currency composite z of `/api/fx-factors`
   (A21, A23). A currency bias whose sign is opposite to a composite of |z| >= 0.5, and whose why does not name a factor (carry,
   rates momentum/2y, value/REER, price momentum, positioning/COT, surprise, terms of trade) together with an overrule word
   (overruled, overrides, outweighs, despite), is set to 0 and recorded as `anchored: { wanted, composite, why }`, with a note in
   the why. A bias that agrees with the composite, at 0, or against a composite inside +-0.5 is left alone.
2. **Stricter stability** (`js/deskStability.js` holdUnexplained). The server hashes each feed's data in yesterday's saved Desk
   Pack and today's (keys sorted, clock fields such as asOf/generatedAt dropped) and passes `changedFeeds`: the ids of feeds whose
   numbers changed (data today, different or none yesterday), the base id of changed per-instrument feeds (swing-map), and their
   skill ids. A change of side counts only if `changedBecause` names one of them (case-insensitive whole word); otherwise
   yesterday's direction is kept as under A20, with the note "cites no feed that changed since yesterday". Without yesterday's
   pack the A20 check applies. A bias the anchor set to 0 is judged on the side the Head wanted (the anchor is not a change of
   call). The Head and the Currency Manager get a section "Feeds whose numbers changed since yesterday's book" (full and quick
   runs); `head_of_desk.md` item 7 and `currency_manager.md` ask for the changed feed's id in `changedBecause`.
3. **FX pair cards from the currency calls** (`js/deskVoice.js` derivePairCards). Every pair of two of the eight currencies (USD
   EUR GBP JPY AUD NZD CAD CHF; 28 of the 51 markets; not the NOK/SEK pairs) is rated from the final biases (after 1 and 2):
   sign(bias[base] - bias[quote]), STRONG_ when the gap is 3 or more, FLAT at 0. The Head's why and conviction are kept and its
   rating recorded as `modelRating` where it differs. Size: the Head's size where its direction equals the derived one, else 0
   (its plan moved to `modelPlan`; note "direction from the currency legs; the Head sized the other side"). The A20 card hold
   applies only to markets not derived. Indices, metals, energy, ags, crypto and NOK/SEK pairs keep the Head's rating.
   `head_of_desk.md` item 2 says so: state the currency biases with care, and use the pair why for conviction and timing.
Then levels, the built plans (A19), the plan check (A18) and the exposure cap run as before. The book records
`voice: { anchored, derived, derivedChanged, changedFeeds }`. `rolesHash` changes.

**Unchanged.** The direction H1 scores (the book as published), the scoring method, the arms and the judgement date. The
single-prompt control is unchanged: it gets no anchor, no feed-cited hold and no derived pairs, so from this date H2 compares a
desk whose pair directions are set by code from its currency biases against an unconstrained control; H2 rows are not pooled
across the date.

**Watch (descriptive, no threshold set here).** The next consistency trial (the full desk twice on one saved pack): the number of
the 8 currencies on the same side and of the 51 cards in the same direction, against 5 of 8 and 24 of 51 before this change and
34 of 51 for the control. Each morning: anchored currencies, held changes, and derived pair cards whose direction differs from
the Head's (`voice.derivedChanged`).

**A24 amendment (same day, before any run under A24).** A check on the real packs showed 114 of 134 feeds changed between 30 Nov and 1 Dec (every market-priced feed changes each session), so the cited `cb-expectations` and `global-read` would have passed. Only news feeds count (`EVENT_FEEDS` in `js/deskStability.js`: central-bank decisions, statements and speeches, policy rates, data releases, the COT); 11 of them changed 30 Nov to 1 Dec, and both 1 Dec flips (GBP, CHF) would have been held.

### A25 — 2026-12-06 — PRE-RESULTS — the core fundamental pillars join the anchor (owner: "layered")

**Why.** The desk-anchor test (forge/DESK_ANCHOR_COMPOSITE_PREREG.md) cannot decide factors against pillars for 600 to 900
forward days. The owner chose its layered arm c as a judgement call (2026-12-06), and the rule "add pillars, keep factors".

**Change.** After A24 step 1 (`anchorToFactors`, unchanged), `anchorToPillars` (js/deskVoice.js) runs on the same book: a currency
bias against the core fundamental pillars' clear direction (`/api/core/fundamental-core` composite, |c| >= 0.15, the core's
`CORE_DEADBAND`) whose why names no pillar overruled (rates, policy, inflation, growth, labour, jobs, demand, external,
fundamentals, with an overrule word) is set to 0. It is skipped when the factor composite clearly disagrees with the pillars
(|z| >= 0.5 on the other side: arm c's factor veto). A bias already at 0 is left alone. The pillars are read in process at the
run; if they fail, the step does nothing. The book records `voice.anchoredPillars` and each zeroed currency's `anchoredPillars`.
`head_of_desk.md` item 6 says so. `rolesHash` changes.

**Dry run (2026-12-06, Friday 4 Dec's published book, today's pillars and factors).** Zeroed none: the two biases against clear
pillars (JPY -1 vs +0.18, CAD -1 vs +0.22) both name a pillar word with "overruled" in their why. The text test is as lenient as
A24's factor test; it is the same design on purpose.

**Unchanged.** A24 steps 1 to 3, the scoring, the arms, the single-prompt control (no anchor) and the judgement date. H2 rows are
not pooled across 2026-12-07.

### A3 — 2026-12-11 — PRE-RESULTS for H1 (written late: due at day 20, about 2026-12-03)

The §5 power rule, filled in. It reads only the shuffle placebo, never the book's own signs. Disclosure: the
interim record (`/api/desk-score/record`, public, labelled "interim, not judged") was open when this was written.
A3 is a fixed calculation, so what it showed cannot change these numbers.

- Control sample: the shuffle placebo's day score (`placebo.mean`) on the first 20 eligible days, 2026-11-04 to
  2026-12-03 (from `/api/desk-score/record`, fetched 2026-12-11).
- **SD = 0.550 u** (across days; the mean within-day placebo SD is 0.210 u).
- **MDE at 120 days = 0.141 u** (`mdeMeanDiff`, 80% power, α 0.05 two-sided, design effect 1), against the 0.05 u bar.
- **N_req = 950 eligible days** for MDE ≤ 0.05 u.
- The SD is driven by one day: 2026-11-20 has a placebo day score of 2.12 u. Without it the SD is 0.293 u, the MDE at
  120 days 0.075 u, and N_req 270. That is a description only: §5 has no rule for dropping a day, so the registered
  figure is the one above.
- **What follows, as §5 already says:** the judgement date is max(120, N_req) = 950 eligible days. At about 4-5
  eligible days a week, the count reaches about 270 by 2027-12-31, so on the registered rule H1 closes
  **UNDERPOWERED** on 2027-12-31 unless the owner extends the window. H2-H5, the gate and the scoring are unchanged.

### A3a — 2026-12-12 — owner decision on A3: the window is not extended

The owner decided not to extend the window. Extending it after the placebo SD was seen would be a post-hoc change,
so the registered rule stands: the window closes on **2027-12-31**, and H1 is expected to end **UNDERPOWERED** at the
registered MDE (0.05 u bar; MDE at 120 days 0.141 u, N_req 950 eligible days, about 270 reachable). No verdict yet:
recording and scoring continue unchanged until then, and H1 is judged only on the registered rule. H2-H5 unchanged.

### A26 — 2026-12-22 — INTERIM RECORD OPEN (31 counted days) — the site shows one bias system; the desk run explains its call; the scored object is unchanged

Owner decision, 2026-12-22: the site keeps ONE bias system, the core chain swing book -> asset bias (`/api/core/bias-call`).
Until today the Desk Terminal's cards showed this pipeline's own rating, conviction and size. On 2026-12-22 that rating
disagreed with the kept system on 8 of 39 markets, and four index cards were held SHORT by the A20 rule while their
"why" argued long. Disclosure: the interim record (`/api/desk-score/record`, labelled "interim, not judged") was open
when this was written, as it has been since A3. Nothing in this amendment was chosen from it.

**What changes (the screen and the prompt):**

- **The call shown.** Every screen, and every text written from the book (the newsletter's desk pages, the economist's
  brief, the morning note, the Ask agent's book), reads the PUBLIC book (`js/deskPublic.js`): each market's call is the
  kept system's (LONG, SHORT, FLAT or NO VIEW, with its read, its evidence grade, its top layers, what changed and a
  stale flag). This pipeline's own rating, conviction, size and plan are not on any screen. `GET /api/desk-run` serves
  the public run; `?own=1` serves the stored run.
- **The Head's prompt.** The Head is given the kept system's call for every market and writes, per market: `explains`
  (what is behind the call), `agrees` and `agreeWhy`, `wouldChange`, `timing`, and `dissent`, which is its OWN side on
  the five-step scale with a conviction and a size (`desk/roles/head_of_desk.md`, schema `head_explain`). The bias
  engine (V1) and the Bias process, which the Head read as direction inputs from A19, are no longer passed
  (`js/deskEngines.js`). The FX factor scorecard (A21) and the pillars (A25) are passed as before.
- **The newsletter's ideas** are held to the public call by code (`ideasOnPublicCall`): an idea is kept only where the
  kept call is long or short, with that view and no size.

**What does NOT change (the scored object and every rule applied to it):**

- The stored run's `head.book` is the Head's OWN book in the shape it has always had: per market `rating`,
  `conviction`, `size`, `plan`, with the same code steps in the same order: the factor anchor (A21/A24), the pillar
  anchor (A25), the stability hold (A20/A24), the G10 pair cards derived from the currency biases (A24), the built
  plans (A19), the plan check (A18) and the exposure cap. `dissent` is validated into those same fields
  (`js/deskSchemas.js validateHeadBook`); a reply in the old shape validates to exactly the card it always made.
- H1-H5, the gate, eligibility (§3, the earliest eligible run of the day, kept apart in KV), the window, the unit, the
  shuffle placebo, the single-prompt control (its role file and its schema `head_book` are untouched and it never sees
  the kept calls), `scoreDay`, the scoreboard and the record all read `run.head.book` exactly as before. No scoring
  code was edited. The trade watcher, the paper trades and the session updates read the same cards and continue as the
  desk's own paper record.
- A Head reply with no readable own side for more than half the markets fails as it always did (no book, no counted
  day). The only addition is that its commentary is kept, so the screens still have text under the kept call.
- Proof, in the test suite (`js/deskPublic.test.mjs`, "PROOF: the scored object is unchanged"): the same desk side
  written in the explain shape and in the old shape goes through `runDesk` to the same stored cards on every field the
  record reads, and `scoreDay` returns the same row on the same bars.

**What this does to the reading of the test (said plainly):**

- From 2026-12-22 the object scored is the Head's dissent: a side written by a Head that has been shown the kept
  system's call. Before, the Head saw the bias engine and the Bias process instead. That is a change of the desk "as
  operated" on a dated day, like A19, A21, A24 and A25 before it. As §3 says, the desk is scored as operated and results
  are also read by version: `rolesHash` changes on this date, and the run stores the kept rows it was shown
  (`run.head.kept`), so a reader can split the record at 2026-12-22 and can measure how often the dissent equals the
  kept call.
- If the dissent comes to copy the kept call, H1 would in effect be scoring the kept system's direction with this
  desk's sizes. That would be a fact about the test, to be reported with the split above, not a result to claim.
- This amendment makes no claim about the direction skill of the kept system or of this desk. H1 is still expected to
  close UNDERPOWERED on 2027-12-31 (A3, A3a).

---

## RESULTS — not run

*Nothing above this line changes after the run.*

### A27 (2026-12-23): the Head is asked in parts
The first run on the A26 prompt (2026-12-23 06:46) was cut off twice: the Head's model writes at most 8,192 tokens a reply and 51 markets of commentary plus the desk's own side do not fit. From this date the Head is asked first for its own book alone (headline, currencies, every dissent, risks, gaps: the scored object, same fields and rules), then for the commentary in batches of ten markets, with its own sides given. The scoring, eligibility and stored shape are unchanged. A commentary batch that fails costs only its own markets. `rolesHash` does not change (the role file is the same); the record can be split at this date. No outcome of 2026-12-23 was looked at before the change.

### A28 (2026-12-30): the cards' price lines are the QLIKE per-line lines
Owner decision, 2026-12-30 (restating 26 Nov 2026): the Desk Terminal's forecast lines and its size of day are the QLIKE per-line lines (`/api/vol-forecast/ladder-v2/qlike-today?track=cfd`).
From the run of 2026-12-31, `groupData` in `js/deskRoles.js` attaches those lines to every card whose market they cover (40 of the 51) when the board is for the run's own session; elsewhere the A17 rule stands. `levels.source` says which (`qlike`, `chosen`, `plain`).
What it changes in the test: the scoring unit u (the day's p50 half-range) comes from these lines from that date, for the desk and the control alike, and the paper plans, targets and the trade watcher follow the cards. The QLIKE widths are tighter on most markets (30 Dec, median day: EUR/USD 0.48% against 0.59%, NQ 1.48% against 2.34% on the fitted median), so u is smaller and results in u are not comparable across the date: read them split at 2026-12-31. No desk score was read to make this change, and it is not a claim that these lines are the better forecast of the size of a day: the two have not been compared on one measure.
