# Repo stress as an early warning; the leverage sits outside the banks (VIP Discussion)

| | |
|---|---|
| Lane / source | cog / Discord #Vip-Discussion (5 screenshots from the owner) |
| Speaker(s) | C.OG; Garin (member, CT); Jordan (member, CT). Tag every claim |
| URL | none: screenshots taken 21:22 and 21:30 |
| ReelScribe id | n/a. Screenshots: `education/intake/raw/cog/media/2026-12-12-vip-repo-stress-{1..5}.jpg` (gitignored) |
| Recorded | 2026-12-12, 21:14–21:28 (Garin's opening message is above the first screenshot, so its time is cut off) |
| Processed | 2026-12-12 |
| Second read | independent subagent read of the 5 images: 0 added, 0 disputed. It noted a possible unseen message between 21:21 and 21:23, and that C.OG's 21:28 reply may continue below the last screenshot |

## Lesson

Garin (member) set out the funding-squeeze loop: when reserves are short, overnight money is hard to find and dear,
so repo rates jump, anyone funding positions overnight pays more or can't roll, and some must sell. He asked whether
the Fed would have to step in. C.OG's answer has three parts. (1) Repo stress is **more an early warning** of possible
larger-scale stress than the crisis itself. The Fed moves only if the stress keeps building to a "much more
significant level". (2) Modelling it from **bank reserves** misses the point, because much of the leverage and
collateral sits **outside the banks**: derivatives, shadow banking, dark pools, rehypothecation. (3) Asked whether
this logic could model SOFR−IORB, top-end SOFR minus the median, or SRF usage, he said yes, "**especially spreads**".
He also explained dark pools to Jordan: venues where orders aren't shown publicly, so a large order doesn't reveal itself.

## Transcript fixes

None needed (typed text, not audio). Terms checked: "general repo" = general collateral (GC) repo; "top end sofr" =
the NY Fed's published SOFR 99th percentile; "SRF" = the Fed's Standing Repo Facility; "DOM" = depth of market (the
visible order book).

## Segments

| Time | Who | What |
|---|---|---|
| (cut off) | Garin | Reserves short → funding dear → repo/SOFR jump → deleveraging. "would the fed have to step in?" |
| 21:14 | C.OG | Teaching: asks about GC vs special repo; stress = early warning; Fed only at a much more significant level |
| 21:16 | Garin | Has read GC/special/reverse repo, "nothing deeply enough to be fluent" |
| 21:19 | C.OG | Teaching: the modelling trap, reserves vs leverage outside banks |
| 21:20–21:26 | Jordan, C.OG | Q&A: what a dark pool is |
| 21:21 → 21:28 | Garin, C.OG | Can we model SOFR/IORB, SOFR top minus median, SRF usage? C.OG: yes, especially spreads |

## Framework map

Rates/macro context layer: the plumbing side of his "rates first" view, not the Nasdaq gates or the vol lines. Nearest
desk code: the plumbing block on `rates.html` (SOFR − floor, SOFR 99th − floor, SRF), `MD files/PLUMBING.md`.

## Claims

| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | "repo market stress does tend to be more an early warning sign of possible larger scale stress" (C.OG) | mechanism | PARTLY. `repo-stress-range` CONTEXT (SOFR 99th ≥ 10bp over IORB is month-end plumbing, 26 episodes, next-5-session range null); `funding-stress` NULL (SOFR over the floor off month-end is mid-month tax dates; SRF drawn on 31% of sessions, tape calmer after); `funding-forecast-error-squeeze` UNDERPOWERED. **What differs:** we scored the next 1–5 sessions' range. His claim is about escalation to *larger-scale* stress over weeks to months (credit, vol regime, Fed action). That is untested, and the sample since 2018 has one or two real episodes (Sep 2019, Mar 2020) |
| 2 | "if that stress continued to a much more significant level that's then when you could see moves from the fed" (C.OG) | mechanism | Consistent with the corridor lesson's two cases (Sep 2019 repo ops, Mar 2020). Not a testable claim at this sample size |
| 3 | "people tend to focus on bank reserves etc when a lot of the leverage and collateral sits outside the traditional banking system" (C.OG) | mechanism / modelling | PARTLY. `nbfi-rates-vol` UNDERPOWERED (Cayman USD borrowing → Treasury vol, r +0.13, halves disagree); `tff-basis-rates-vol-level` UNDERPOWERED (basis-trade size not a vol forecast); `quarter-end-funding-spike` UNDERPOWERED (thin RRP **and** low reserves: 14.5bp vs 3.8bp mean spike, descriptive). Reserves alone were never the desk's only gauge |
| 4 | Dark pools: "Not publicly available orders … nobody can see the order"; to Jordan, they hide orders from the DOM: "Yes / You can't see it" (C.OG) | market structure | Knowledge only (US equities; not a desk market). Desk caveat: hidden **before** the trade; the fill is still reported to the tape (FINRA TRF), and FINRA publishes ATS volume by venue with a delay |
| 5 | Modelling SOFR/IORB spreads, SOFR top minus median, SRF usage "could be really useful … Especially spreads" (C.OG, answering Garin) | research direction | SOFR−IORB: ON FILE (`funding-stress`, `funding-forecast-error-squeeze`). SOFR 99th−IORB: ON FILE (`repo-stress-range`). SRF usage: ON FILE (`funding-stress` S2). **SOFR 99th minus the median (within-day dispersion): UNTESTED.** It is a different variable: it ignores where the whole distribution sits against the floor and measures how far the worst borrowers pay above the typical one |
| 6 | Reserves short → funding dear → leveraged holders forced to sell (Garin, member) | mechanism | The March 2020 basis-trade case in `collateral-margin-repo-markets`. Not C.OG's claim |

## Contradictions with our verdicts

None direct. Our nulls say a SOFR spike or an SRF draw **does not predict next week's range**, and the common prints
are calendar plumbing. C.OG's claim is about rare escalations: on the desk's evidence most spikes are not stress at
all, so "early warning" needs a filter that separates calendar spikes from real ones. That filter is the open
question, and it is what the dispersion card tests.

## What we could learn

- **DO WORSE: "which wall, and whose leverage."** We gauge funding with bank-side series (SOFR vs IORB, SRF, RRP,
  reserves). C.OG's point is that the forced seller is usually a non-bank (hedge-fund basis trades, MMF cash, prime
  brokers re-using collateral). The desk has the CFTC TFF and BIS Cayman lines, but no plumbing panel shows them next
  to SOFR. Build idea filed.
- **ALREADY DO:** treat a repo spike as context, not a forecast (Evidence Book `use` lines say so).

## Research ideas

Carded in the new agenda `research-director/agendas/funding-plumbing.md`:
- Q1. SOFR dispersion (99th − median), calendar-filtered, against a calendar-matched control: does it pick the rare
  spikes that escalate (HY OAS, MOVE, range at 5/20/60 sessions)? Run the base-rate check first.
- Q2. Escalation, not range: after an off-calendar spike, does larger-scale stress follow within 20–60 sessions?
  Flagged as probably UNDERPOWERED (2–3 real episodes since 2018). Run as a described case study unless Q1 finds a filter.

## Routes

- Knowledge → `education/knowledge/rates.md`: repo stress as early warning; GC vs specials; leverage outside banks.
- Knowledge → `education/knowledge/microstructure.md` (new): dark pools, with the post-trade caveat.
- Test → `funding-plumbing` Q1 (dispersion), Q2 (escalation, likely underpowered).
- Teach → `LESSON_CANDIDATES.md`: a shadow banking / repo-chain lesson; a SOFR-distribution addition to the corridor lesson.
- Build → `BUILD_IDEAS.md`: show the non-bank leverage lines beside the SOFR plumbing block.
- Running log → `education/cog-snippets.md` §18.

## Quotes

- C.OG 21:14: "repo market stress does tend to be more an early warning sign of possible larger scale stress / Then if that stress continued to a much more significant level that's then when you could see moves from the fed"
- C.OG 21:19: "people tend to focus on bank reserves etc when a lot of the leverage and collateral sits outside the traditional banking system / Links a lot to the derivatives markets, shadow banking, dark pools, rehypothecation and so on"
- C.OG 21:28 (to Garin on SOFR/IORB, top-end SOFR minus median, SRF): "it could be really useful to look at things like this / Especially spreads"
