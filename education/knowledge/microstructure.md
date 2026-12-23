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

### What a quoted spread earns, and what it leaves out (2026-12-23, Quant Guild, technical, reasoning)
A market maker takes the expectation as the mid and quotes round it: with random buyers and sellers the expected profit
is half the spread per trade, wider means fewer fills, and hedging costs and hedging error eat into it. The account leaves
out **adverse selection** (the added point is ours): a counterparty who knows more trades only when the quote is wrong, which
is a large part of why spreads widen. Compare MatFinOg's ex-market-maker view: desks also earn from inventory left by client flow.
Status: UNTESTED (textbook mechanism). Tags: mechanism, market making.
Source: [note](../intake/technical/quant-guild/2026-12-23-full-course-8h.md)
