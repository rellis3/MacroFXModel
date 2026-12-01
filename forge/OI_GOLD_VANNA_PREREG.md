# oi-gold-vanna — On 3½ years of gold options, does the hedging that vanna and charm imply line up with how gold futures move?

**Pre-registered 2026-11-30, before any vanna, charm or return series in this file was computed.**

| | |
|---|---|
| ID / ledger ids | `oi-gold-vanna-v1` (same-day vanna flow vs return), `-v2` (yesterday's vanna flow → next day's return), `-v3` (charm flow into monthly expiry) |
| Branch | `claude/oi-gold-followups` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-gold-vanna` |
| Data | Databento OG monthlies per strike (OI, settlement), via the per-date records already built for `oi-profile-gold-history` (`data/oi_gold_history/sessions_T1.jsonl` and `sessions_T2.jsonl`, keyed here by the OI/settlement date D, 2022-11 .. 2026-04). Futures price F per expiry and ATM IV per expiry as built there (put–call parity; Black-76). All dates before the 2026-08-21 lockbox |
| Seed | `20261130` |
| Uncertainty | moving-block bootstrap over settlement dates, block 5, B = 2000 (daily series; serial correlation) |
| Scripts / outputs | `scripts/oi-gold-vanna/` → `analysis/output/oi-gold-vanna/` |
| Harness | own script |
| Method lessons applied | the mechanism test is separated from the predictive test; point-in-time positions (OI for D is published on D+1 afternoon, so V2/V3 use OI known before the return window); positive control and permutation null before the real outcome; plain vol–spot co-movement is controlled for, so vanna is only credited with what it adds |

## Run brief (plain English, for the owner)

**What we test.** Vanna is how much an option's delta changes when implied volatility (IV) changes. If dealers are short the options customers bought, then a fall in IV changes the dealers' delta and they must buy or sell futures to stay hedged. The education says this "vanna flow" pushes price. For example, when IV is crushed, dealers buy back their hedges and the market drifts up.

Charm is the same idea with time instead of IV: as expiry approaches, deltas decay, and dealers unwind hedges into monthly expiry.

We build both from the Databento gold option book, strike by strike, and ask three questions:
1. **V1:** on days IV moves, does gold move the way the vanna hedging says, *beyond* the ordinary link between gold and its own IV?
2. **V2:** does yesterday's vanna flow predict *tomorrow's* move? This is the tradable version.
3. **V3:** does the charm flow in the last week before each monthly expiry predict the direction of that week?

**Why it matters.** This was never tested. The OI Profile draws vanna and charm "flip" lines, and the education treats vanna as a driver. If V1 fails, those lines are decoration on gold. If V2 passes, it's a usable daily lean.

**The rule, fixed now.**
- V1 passes if each 1-standard-deviation of vanna flow adds at least **0.05σ** to the day's move, in the predicted direction, with the 95% range above zero and both halves of the history agreeing.
- V2 passes on a rank correlation of at least **0.05** with the same checks.
- V3 passes if the charm sign calls the expiry-week direction at least **65%** of the time, with the range above 50%.

**What each outcome leads to.**
- V1 VALIDATED → vanna is a real mechanism on gold. We then check it on our own capture, which includes weeklies and the real smile.
- V2 VALIDATED → a daily vanna lean candidate, which goes to a forward test before it is shown.
- NULL → vanna flow on gold's monthly book is too small to see. The vanna/charm flip lines get a "not validated on gold" note.
- A significantly *wrong-way* result → evidence that on gold the dealers are **long** these options, not short. That's useful to know in itself (see the earlier OI explanation), but it isn't a pass.

**One concept to learn: controlling for the obvious.** Gold and its IV already move together on most days. Gold rallies often come with IV rising. So a raw "IV fell and gold rose" pattern proves nothing about dealers. V1 only credits vanna with what it adds *on top of* that ordinary link. That is why the test is a regression with both terms, not a simple correlation.

**Cost and time.** No paid data. About 30 minutes, mostly the Black-76 Greeks over every strike and day.

## 1. Claim

Dealers are assumed short the customer OI (the GEX convention). Their re-hedge for an IV change Δσ is to trade **H = V · Δσ** futures ounces, where V = Σ OI × vanna × 100 oz over all strikes and expiries (call and put vanna are equal under Black-76). Positive H means dealers buy. The claim: H pushes the futures price in its own direction (V1, V2). The charm version: over the last 5 business days before a monthly expiry, the delta decay of the customer book implies dealer trades whose sign predicts that window's return (V3).

## 2. Why not already settled

- No banked Evidence Book entry tests vanna or charm flows on any instrument. `oi-profile-lines` and `oi-profile-gold-history` scored lines (walls, gamma peak, max pain); vanna/charm flips were explicitly excluded.
- `project_hedge_flow_null` tested a gamma-hedge flow proxy on indices, not vanna.
- COG G2 (GEX sign as a range regime, NQ) is about gamma, not vanna.

## 3. Definitions

- **Settlement panel.** One row per Databento date D (from the union of the T-1 and T-2 session records, keyed by their OI date D, deduplicated). For each expiry on D: strikes, call OI, put OI, F(D, expiry), ATM IV σ(D, expiry), T(D, expiry) in years (13:30 NY on D → expiry).
- **Greeks (Black-76, r = 0, flat ATM vol per expiry; no smile, which is not in the history).** d1 = (ln(F/K) + ½σ²T)/(σ√T), d2 = d1 − σ√T. Vanna (∂Δ/∂σ per 1.00 vol) = −φ(d1)·d2/σ. Call delta = N(d1), put delta = N(d1) − 1. Expiries with T < 1/365 or no ATM IV are dropped and counted.
- **V(D)** = Σ_expiries Σ_K (C_OI + P_OI) · vanna · 100 oz.
- **Same-expiry IV change** Δσ_e(D→D+1) for each expiry present on both days. **H(D→D+1)** = Σ_e V_e(D) · Δσ_e. Expiries missing on D+1 contribute 0.
- **Front futures return** y(D→D+1) = ln(F_front(D+1)/F_front(D)), with the front expiry fixed as at D (if it expires before D+1, the next expiry is used on both days), divided by σ_EWMA(D). σ_EWMA is the EWMA (λ 0.94) of the front-F daily log returns up to D only.
- **Standardisation (point in time).** x = H / sd(H over the previous 60 panel rows); z_iv = Δσ_front / sd(Δσ_front over the previous 60 rows). The first 60 rows are burn-in, dropped and counted.
- **Charm window (V3).** For each OG monthly expiry E: D0 = the panel date 5 business days before E. Customer delta decay over the window = Σ_K OI(D0) · [Δ(T − 5bd) − Δ(T)] for calls and puts at F(D0) and σ(D0), fixed F and σ (pure time decay). Dealers short means the predicted dealer trade = +that × 100 oz. Prediction: sign(trade) = sign(ln F_E(E−1)/F_E(D0)), with E−1 = the last panel date before expiry.

## 4. Controls (run and recorded before the real outcome)

- **Positive control.** y_syn = y + 0.10·x. V1 must recover c within ±0.03 of 0.10.
- **Permutation null.** x is shuffled within calendar year (500 shuffles). The 95% band of c is reported. The real c must lie outside it to pass, on top of §5.
- **Sign check.** V's sign is reported against the share of OTM call OI vs OTM put OI per day. This is a mechanics check that the Greeks were wired the right way round.

## 5. Tests

| Cell | Estimate | Prediction | VALIDATED | NULL | Else |
|---|---|---|---|---|---|
| **V1** primary | c in y(D→D+1) = a + b·z_iv + c·x(D→D+1) (OLS) | c > 0 | c ≥ 0.05, 95% CI lower > 0, same sign both date halves, outside the permutation band | CI inside (−0.05, +0.05) | UNDERPOWERED |
| V2 predictive | Spearman IC between x(D−1→D) built with OI(D−1), and y(D→D+1) | > 0 | IC ≥ 0.05, CI lower > 0, both halves | CI inside (−0.05, +0.05) | UNDERPOWERED |
| V3 charm | hit rate of sign(predicted dealer trade) vs sign(window return), one row per monthly expiry | > 50% | hit ≥ 65%, Wilson 95% CI lower > 50%, both halves ≥ 55% | Wilson CI upper < 65% | UNDERPOWERED |

A significantly **negative** c or IC (CI upper < 0), or a V3 hit rate CI upper < 50%, is reported as **CONTEXT: consistent with dealers net long the gold book**, never as a pass.

Reported, not gated: b (the plain vol–spot beta), c in |V| terciles; V1 with the front expiry only; V2 with T-2 OI; V3 hit rate with a 3-day window; the fraction of days V > 0.

**Power.** About 860 panel rows after burn-in. For V1, a slope on standardised x has SE ≈ 1/√n ≈ 0.034, ×1.2 for blocks ≈ 0.04, so the MDE is ≈ 0.11: **likely UNDERPOWERED unless c is large**. It is reported so the number exists. V2 is the same (MDE IC ≈ 0.11). V3 has about 41 expiries, a Wilson half-width of ≈ 15pp and an MDE hit rate of about 72%: **expected UNDERPOWERED**.

## 6. Multiplicity

Three pre-declared cells, each on its own bar, with V1 primary. Nothing else is gated.

## 7. What this does NOT test

- Who is actually short. OI is unsigned, and the dealer-short assumption is the claim being tested.
- Weeklies/0DTE (2% of gold OI) and the volatility smile (sticky-strike vs sticky-delta). The flat ATM vol per expiry understates wing vanna.
- Intraday timing: daily settlements only.
- A contemporaneous V1 association cannot separate hedging from skew dynamics. V2 is the cleaner causal hint.
- Indices and FX: FX monthlies are a later replication if V1 or V2 shows anything.

## 8. What each verdict changes

- **V1 VALIDATED**: vanna is a measurable mechanism on gold. A replication follows on our own capture (weeklies plus the real smile) and on EURUSD Databento monthlies.
- **V2 VALIDATED**: a daily gold vanna lean candidate, sent to a forward prereg. Nothing goes live before that.
- **V3 VALIDATED**: an expiry-week charm lean candidate, sent to a forward prereg.
- **NULL / UNDERPOWERED**: the OI Profile's vanna/charm flip lines get a "not validated on gold" note. No further gold vanna work on monthly data.
- **CONTEXT (wrong way)**: recorded as evidence for the dealers-long reading of the gold book. It feeds the explanation of why gold OI lines don't behave like index lines.

## Amendments

None.

## RESULTS

Scored 2026-11-30 after the owner's go; full tables in `analysis/output/oi-gold-vanna/RESULTS.md`.

Prereg: `forge/OI_GOLD_VANNA_PREREG.md` (pushed 98ddc6f7 before scoring). Seed 20261130, moving-block bootstrap (block 5) B 2000, 500 within-year permutations. Script `scripts/oi-gold-vanna/vanna.py`; numbers in `results.json`, expiry windows in `charm_windows.csv`.

**Plain answer: no sign of vanna hedging moving gold.** On days gold's IV changes, the move implied by dealer vanna adds nothing to the day's return (V1, NULL). Yesterday's vanna flow and the charm flow into expiry both lean the predicted way but are far too weak to call (V2 and V3 UNDERPOWERED).

## Sample and controls
861 settlement dates and 860 day pairs. After the 60-row burn-in, 800 pairs were scored (2023-02-02 .. 2026-04-13). 5,871 expiry-days were dropped for no ATM IV or T < 1 day; these are mostly far-dated series with no usable settlement pair.
- Positive control: a planted c = 0.10 was recovered as 0.1008 [0.054, 0.145]. Passed. This also shows the real MDE is about 0.065, better than the prereg's 0.11 guess.
- Sign check: the sign of V tracks the OTM call share (correlation 0.68). Customer vanna was positive on 72% of days, because gold's book is call-heavy above spot.

## Gated cells
| Cell | Estimate | 95% CI | Halves | n | Verdict |
|---|---|---|---|---|---|
| V1 same-day vanna flow, beyond vol–spot | c = +0.0008σ per SD | [−0.046, +0.045] | +0.077 / −0.037 | 800 | **NULL** (CI inside ±0.05; permutation band [−0.022, +0.027]) |
| V2 yesterday's flow → next day | IC +0.026 | [−0.044, +0.096] | −0.026 / +0.067 | 799 | **UNDERPOWERED** |
| V3 charm, 5 days into monthly expiry | hit 58.5% (24/41) | Wilson [43.4%, 72.2%] | 55.0% / 61.9% | 41 | **UNDERPOWERED** |

V3 note: charm said "dealers buy" in 83% of windows, while gold rose in only 51% of them. The hit rate mostly reflects how often a "buy" call happened to meet an up week.

## Reported, not gated
- The plain vol–spot beta b is +0.012σ per SD of IV change. Gold's daily move barely co-moves with its own ATM IV.
- c by |V| tercile: low −0.043, mid −0.023, high +0.115. This is a hint only. It is one of three post-hoc reported splits, and the gated V1 is flat.
- Median |H| is about 32,000 oz a day (≈ 320 GC contracts). That is tiny next to gold's daily futures and OTC volume, which fits the null.

## What it changes
The OI Profile's vanna/charm flip lines get a "not validated on gold" note. There will be no further gold vanna work on monthly data. The high-|V| tercile hint and V2 only become worth a look if a better book (our own capture with weeklies and the real smile) shows something. Nothing goes live.
