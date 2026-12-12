# Rates: central banks, the curve, funding, STIR

Supporting knowledge, not evidence (see README).

### Read which end of the curve moved before reading "flat" (2026-12-08, Marilee Cordova, informational)
2s10s (10y minus 2y) flattens two ways. The 10-year falls (a bull flattener: the market pricing weaker growth), or the
2-year rises faster (a bear flattener: the market pricing more Fed hikes, since the 2-year tracks expected policy over two
years). 2026 is a bear flattener: since 2 January the 2-year is +132 bp and the 10-year +82 bp, so 2s10s went 0.72 → 0.18
(8 Dec) without the 10-year ever falling. Caution (desk, not MC): "policy-led" is not a reason to drop the recession
read. Most past recession inversions were policy-led (1978, 1988, 2000, and 2005 at 25 months), while 2022's two were not
followed by one; with ten episodes the two kinds can't be told apart.
Status: PARTLY ON FILE (`curve-inversion` NULL: recession within 24 months after 6 of 10 inversions, CI 31–83%, no equity
edge; splitting by which end moved is UNTESTED). Tags: mechanism, rates, curve.
Source: [note](../intake/informational/marilee-cordova/2026-12-08-curve-flattening-policy-not-growth.md)

### Repo stress is an early warning, and the Fed moves only if it keeps building (2026-12-12, C.OG, cog)
When reserves are scarce, overnight cash gets dear, anyone funding positions overnight pays more or can't roll, and some
must sell (Garin's loop). C.OG's framing: a repo spike is "more an early warning sign of possible larger scale stress"
than the stress itself, and the Fed steps in only if it continues "to a much more significant level". The desk's
evidence adds the filter: most SOFR spikes are calendar plumbing (month-end, mid-month tax dates) and the SRF is drawn on
about a third of sessions, so only a spike the calendar doesn't explain is a candidate warning.
Status: PARTLY ON FILE (`repo-stress-range` CONTEXT, `funding-stress` NULL, both next-5-session range; escalation over
weeks UNTESTED, and SOFR 99th minus median UNTESTED: agenda `funding-plumbing`). Tags: mechanism, funding.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### GC vs special repo (2026-12-12, C.OG, cog)
General collateral (GC) repo lends cash against any Treasury from a basket, at one rate: that's the funding market SOFR
measures. A *special* is a repo against one specific bond that many want to borrow (to short it or deliver it into a
future), so the cash lender accepts a lower rate to get that bond. GC tells you the price of cash; specials tell you the
demand for a particular bond. C.OG asked Garin whether he had looked into the types; the desk lesson
`collateral-margin-repo-markets` has one paragraph on it.
Status: knowledge, not a claim. No free daily series for specials. Tags: mechanism, repo.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### The leverage sits outside the banks (2026-12-12, C.OG, cog)
C.OG: modelling funding from bank reserves misses that "a lot of the leverage and collateral sits outside the
traditional banking system": hedge-fund basis trades financed in repo, money-market funds as cash lenders, prime
brokers re-using client collateral (rehypothecation), derivatives margin. So the forced seller in a squeeze is usually a
non-bank, and reserves can look ample while that chain is stretched.
Status: PARTLY ON FILE (`nbfi-rates-vol`, `tff-basis-rates-vol-level` UNDERPOWERED: leverage size is a description,
not a forecast; `quarter-end-funding-spike`: thin RRP and low reserves together, 14.5 vs 3.8bp mean spike, descriptive).
Tags: mechanism, funding, nbfi.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)
