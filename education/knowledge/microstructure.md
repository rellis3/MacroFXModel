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
