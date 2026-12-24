# Microstructure: order flow, liquidity, sessions, execution

Supporting knowledge, not evidence (see README).

### Dark pools (2026-12-12, C.OG, cog)
A dark pool is a private trading venue (an ATS, often run by a bank or broker) that shows no order book. C.OG's example:
a firm selling a million Tesla shares on a lit exchange shows everyone the order; in a dark pool "nobody can see the
order". To Jordan's "hide data from the DOM?": "Yes". Desk caveat: hidden **before** the trade only. The fill is still
reported to the public tape (in the US via a FINRA trade reporting facility, flagged as off-exchange), and FINRA publishes
weekly volume by venue with a lag. Roughly 10-15% of US equity volume trades in dark pools (approximate, not checked here), plus more off-exchange via
wholesalers. Equities only: FX is already mostly off-exchange (dealer-to-client and ECNs), so the term doesn't carry to FX.
Status: knowledge, not a claim. Tags: market structure, equities.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### Overnight drift as a dealer-inventory premium (2026-12-20, MatFinOg, technical)
MC, citing the NY Fed (Staff Report 917): dealers absorb US-session selling, want a discount to carry it overnight,
and unload it into the European open. That predicts two things: the drift sits around 07–09 UK, and it is bigger after a
red cash session. On NQ 2021–26 (in-sample, his numbers) red-day nights made $137k of the $141k from all nights. The
timing prediction was not tested in the video. Status: PARTLY ON FILE (`overnight-hold-nq` UNDERPOWERED,
`overnight-vol-regime-nq` flat by vol regime; the prior-session sign is the queued `overnight-prior-session`, carded as
`daily-bias` Q13). Tags: overnight, NQ, dealers.
Source: [note](../intake/technical/matfinog/2026-12-20-overnight-drift-nasdaq.md)

### 0DTE gamma levels: geometry and what they don't do (2026-12-20, MatFinOg, technical)
MC built NDX 0DTE levels himself from minute option data (820 sessions, 2023-04 to 2026-07):
- **Geometry:**
  - The gamma centroid hugs price, so it is a shadow of spot.
  - The thin 0DTE put book makes the put wall jump strikes.
  - The flip gets crossed in clusters.
- **What fails:** above or below the flip carries nothing, and fading the walls loses.
- **What he keeps:** the first cross of the flip, held 50 min ("a trigger line, not a regime line"). That is in-sample
  and about t 1.7 net by our rough estimate.

Status: PARTLY ON FILE (`gamma-regime-trades`, OI-line nulls on the CME daily book; the 0DTE flip-cross is carded as
`gex-range` Q6). Tags: GEX, 0DTE, NQ.
Source: [note](../intake/technical/matfinog/2026-12-20-gamma-exposure-ex-market-maker.md)

### What a block print knows (2026-12-20, MatFinOg, technical)
On CME market-by-order data for NQ (2017–26, gross, in-sample), MC finds:
- **Lead:** following the largest aggressor print of the minute leads price.
- **Timing:** the information is digested over ~15–20 minutes.
- **Size ceiling:** prints of 70–190 lots carry it; above ~200 lots the effect vanishes or reverses (exhaustion).
- **Plumbing:** overnight big prints are mostly rolls, hedges and spread legs.
- **Where it works:** in RTH, for prints in the wick of the bar, when the book is balanced.

This fits the metaorder-impact literature. Status: UNTESTED (our flow tests used bar totals, not single prints; carded as
`volume-footprints` Q8). Tags: order flow, NQ, 6E/6J.
Source: [note](../intake/technical/matfinog/2026-12-20-mbo-whale-prints.md)

### How a market-making desk earns, and its limits (2026-12-20, MatFinOg, technical)
MC's account: a market maker's P&L is spread plus inventory, and the mix follows liquidity. FX is over 90% spread,
structured credit over 90% positioning, and his Nordic equity desk was about 70% directional. A directional position has to
be backed by client flow. His example limits: drawdown about 20% of the yearly target, daily VaR about 60% (internally odd).
For us, the point is that dealers are not delta-neutral, which is one more reason the GEX sign is a weak proxy
(`gex-split-book`). Status: anecdote, not testable here. Tags: market structure, dealers.
Source: [note](../intake/technical/matfinog/2026-12-20-market-makers-exposed.md)

### One pattern, three names: spring, Turtle Soup, sweep (2026-12-20, MatFinOg, technical)
Wyckoff's spring, Raschke's Turtle Soup and ICT's liquidity sweep are the same pattern. A false break of an obvious low
triggers the resting stops below it, and price snaps back if no real selling follows. MC's gold version (GC 4h, 2020–26,
57% wins at 1:1) made $149k, against $456k for buy-and-hold. Status: PARTLY ON FILE (`failed-auction-volume`
UNDERPOWERED, −0.35R net, GC included). Tags: liquidity, gold.
Source: [note](../intake/technical/matfinog/2026-12-20-gold-turtle-soup-vol-sizing.md)

### A statistical day trader's routine: odds for targets, zones for location, weak sellers for timing (2026-12-21, Morad Askar on Titans of Tomorrow, informational)
Askar keeps about 25 touch statistics per product (first-hour range, overnight range, prior day) and uses them to pick
targets, not entries. He acts only at "stalk zones", prices where volume was very heavy or absent before. He enters
long when sellers hit the bid and price does not fall, so he reads the weakness of the other side, not the strength of
his own. He exits when the tape stops trying, with a far stop as a backstop. Status: PARTLY ON FILE. His touch rates
reproduce but match a random walk (`market-stats`, CONTEXT), and his "overnight high then low is 2%" did not reproduce
(NQ 12 to 31%). The order-book read is untested here (`footprint-absorption` NULL was on bars). Tags: reasoning, order flow.
Source: [note](../intake/informational/titans-of-tomorrow/2026-12-21-askar-statistical-order-flow-trader.md)

### What scaling out and re-adding does to a position (2026-12-21, Morad Askar on Titans of Tomorrow, informational)
Askar takes a little under half off at 1R and re-adds on pullbacks, which lowers the break-even price of what is left
(his "theoretical average"). That is bookkeeping: the day's P&L is the sum of the round trips whichever way it is
drawn. What it changes is the shape, more small wins and less risk held to the target, which he says is the aim ("my
job is to manage risk first"). Any gain has to come from timing the pullbacks. His regressive sizing (cut size as the
day's loss grows) works the same way: it shrinks the loss tail and the recovery together unless losses cluster.
Status: ON FILE as method lesson #27 (management is not an edge); regressive sizing UNTESTED on our trade logs. Tags: trade management, sizing.
Source: [note](../intake/informational/titans-of-tomorrow/2026-12-21-askar-statistical-order-flow-trader.md)

### What a quoted spread earns, and what it leaves out (2026-12-23, Quant Guild, technical, reasoning)
A market maker takes the expectation as the mid and quotes round it: with random buyers and sellers the expected profit
is half the spread per trade, wider means fewer fills, and hedging costs and hedging error eat into it. The account leaves
out **adverse selection** (the added point is ours): a counterparty who knows more trades only when the quote is wrong, which
is a large part of why spreads widen. Compare MatFinOg's ex-market-maker view: desks also earn from inventory left by client flow.
Status: UNTESTED (textbook mechanism). Tags: mechanism, market making.
Source: [note](../intake/technical/quant-guild/2026-12-23-full-course-8h.md)

### The popular GEX playbook, part by part (2026-12-23, Jesse Rogers, informational)
The playbook: net gamma positive means dealers hedge against the move (fade the walls, take profit early); negative means they hedge
with it (follow the breaks, expect a bigger day). On our record only the size part has support: NQ and ES days ran wider after
short-gamma readings, but implied vol already carries about two-thirds to three-quarters of that. Fade-or-follow by gamma sign, walls
holding better than other prices, bigger strikes reacting more, round-number rejection and expiry pinning all came back null.
Limit: our book is CME futures options, about 5% of Nasdaq dealer gamma, so the full index book is not ruled out.
Status: ON FILE (`gex-range-es`, `gex-range-iv`, `gamma-regime-trades`, `oi-profile-lines-s2`, `oi-strike-cross-section-hist-q1`). Tags: mechanism, options, gamma.
Source: [note](../intake/informational/jesse-rogers/2026-12-23-gex-trading-becomes-easy.md)

### Gamma levels for targets and invalidation, not entries (2026-12-24, Chris Drysdale, informational)
A discretionary NQ/ES day trader decides balance or trend from volume profile and VWAP, then uses gamma levels only to trim a
winner, to name the price that proves the idea wrong, and to judge how much of the day's expected move is left. He does not short a
call wall. The distance-left part fits our record (`exhaustion-v2-nq-fut`: clock-aware odds of further travel are better calibrated).
Two parts do not: walls were reached no more often than other prices the same distance away (`oi-gold-magnet-m1`, gold), and stacking
agreeing levels did not improve results (`live-range-confluence-book`, `confluence-levels-trade`).
Status: PARTLY ON FILE. Tags: reasoning, gamma, vwap, targets.
Source: [note](../intake/informational/tanukitrade/2026-12-24-gex-vwap-chris-drysdale.md)
