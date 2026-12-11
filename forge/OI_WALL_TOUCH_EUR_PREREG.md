# oi-wall-touch-eur — do the two gold leads (Asia touches, GEX flip touches) replicate on euro options?

**Pre-registered 2026-12-11, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `oi-wall-touch-eur-asia` (H1), `oi-wall-touch-eur-flip` (H2) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-wall-touch-eur` |
| Data | Databento EUU monthlies (options on 6E), file `OI Data/EUR_USD.csv`, 2020-09-04 → 2026-09-04, OI two business days before the session (T-2). Price: OANDA EUR_USD M1 mid (`VolRangeForecaster/data/m1/eurusd_m1.parquet`, to 2026-12-03). All data used (owner rule: no sealed period). Window 00:00–22:00 London |
| Seed | `20261211` |
| Uncertainty | bootstrap clustered by session date, B = 2000 |
| Scripts / outputs | `scripts/oi-wall-touch-eur/` → `analysis/output/oi-wall-touch-eur/` |
| Harness | copies of `scripts/oi-wall-touch-patterns/` (prep.py, events.py, score.py) and `scripts/oi-profile-gold-history/build.mjs`, changed only as listed in §3 |

## 1. Claim

`oi-wall-touch-patterns` (gold, banked UNDERPOWERED 2026-12-10) left two leads that missed the multiplicity bar:

- **Asia touches** (00:00–06:00 London) held +7.2pp more than placebo lines [+1.5, +12.5], halves +6.9 / +7.1, n 393.
- **GEX flip touches** held +8.2pp more than placebo [−0.1, +16.2], halves +7.9 / +9.2, n 197.

They were picked out of 15 cells after seeing results, so they cannot be confirmed on the same gold data. This study asks
whether they hold on data that played no part in choosing them: six years of euro futures options.

- **H1.** Euro OI-line touches in Asia hold more often than placebo-line touches in Asia.
- **H2.** Euro GEX-flip touches (any session) hold more often than placebo touches of GEX-flip sites.

## 2. Why this is not already settled

- `wall-dte-style-h3-fx` (NULL): FX walls on short-gamma days do not break more than neighbours. Different question
  (break, regime-conditioned, no session split, no GEX flip).
- `gex-range` notes the gamma *range* effect does not carry to FX. That is about next-day range, not line touches; it
  lowers the prior for H2 but does not test it.
- `oi-profile-lines-s1..s4` scored live FX lines on a short capture, 07:00 onwards, no Asia, no GEX flip.
- No study has scored euro OI lines by session or the euro GEX flip on the Databento history.

## 3. Definitions (identical to `forge/OI_WALL_TOUCH_PATTERNS_PREREG.md` §3 except these)

- Instrument: store key `EUR/USD`, M1 key `EURUSD`; the matrix paste is labelled `6E` instead of `GC`.
- Raw file: `OI Data/EUR_USD.csv` converted to the same parquet columns as the gold file (date, expiry, strike, right,
  settlement, open_interest, volume, raw_symbol); missing OI/volume read as 0, as for gold.
- DTE factor: nearest live EUU expiry.
- Seed 20261211.

Everything else is unchanged: T-2 OI, profile built at 00:00 London from the 00:00 spot through `buildOIEntry` → hedging map →
`buildOiProfile` (strongest book, ±3σ window); U = EWMA(0.94) daily σ through S−1; arm 0.25U, held = 0.25U back before
0.25U through; placebos ±0.25U / ±0.5U dropped within 0.1U of a real line; GEX flip from `otherTypes` (`gex_flip`, else
`zero_gamma`); sites within 0.05U merged; E = real hold rate − placebo hold rate in the same cell.

## 4. Gate

Each of H1, H2 passes if **all** of these hold:

1. E ≥ +5pp (direction fixed by the gold lead: holds more than placebo).
2. The 95% CI lower bound is above 0.
3. Both date halves are positive.
4. It passes BH q = 0.10 across the two hypotheses.

**Verdicts.** VALIDATED if it passes. NULL if the CI upper bound is below +5pp (rules out the gold-sized lead). Otherwise
UNDERPOWERED. If the gold lead was real, we expect a pass; if euro E sits near 0 with a tight CI, the gold lead is filed as
noise in the gold record too (CONTEXT note on `oi-wall-touch-patterns-a`).

**Mirror (reported, demotes on failure).** H1 and H2 are re-scored with the +0.25U placebo copies standing in as real
lines. If a mirror cell passes the same gate, any real pass is demoted to CONTEXT.

**Reported, not gated.** The full 15-cell family A on euro, for context, with the same method as gold.

## 5. Power

Real-touch counts from the detector run without outcomes go in A1 before scoring. If H1 has fewer than 300 real touches or
H2 fewer than 150, that hypothesis is reported as UNDERPOWERED without being scored as a pass/fail claim (its numbers are
still shown).

## 6. What it does NOT test

- No trades, entries, stops or costs: line reaction only.
- Monthly options only (Databento has no euro weeklies).
- Not gold forward data: the live gold tally of these two leads runs separately on the IBKR capture.

## 7. What each verdict changes

- **Pass on euro:** the lead becomes a candidate tag ("Asia touch" / "GEX flip") for OI lines on OI Lab 2, labelled with its
  rate, and gets a forward prereg on the IBKR capture for both markets.
- **NULL:** the gold lead is treated as noise; OI line reads stay 50/50 by session and line type.
- **UNDERPOWERED:** nothing changes; the gold forward tally keeps running.

## Amendments

### A1 — 2026-12-11 — PRE-RESULTS
**Power (§5), from the detector run without outcomes.** No outcome had been computed.
- Build check 20 of 20. 1,548 sessions built (no build errors); 1,515 with touches. Real touches 4,655; placebo 17,041.
  GEX flip present on 798 of 1,548 profiles (gold: 374 of 877).
- H1 Asia: 407 real touches (minimum 300, met). H2 GEX flip: 531 (minimum 150, met). Both are scored.
- MDE at 80% power, two-sided 5%, date-clustered (same approximation as gold A1): about 9pp at n 407, about 8pp at n 531.
  So power to detect a true effect the size of the gold leads (+7.2pp, +8.2pp) is only about 50-65%, and a true 5pp effect
  would usually come out UNDERPOWERED, not VALIDATED. Said now so an UNDERPOWERED verdict is not read as a near-miss.
- Family A context counts: DTE 1,446 / 1,493 / 1,716; London 1,813, New York 2,435; touch 1,997 / 1,261 / 1,397;
  PIN 1,837, BREAKOUT 2,818; call wall 1,947, put wall 1,946, gamma peak 1,280.

## RESULTS

Scored 2026-12-11: `analysis/output/oi-wall-touch-eur/RESULTS.md`. H1 Asia UNDERPOWERED (+2.6pp [-2.9, +7.9]; mirror +4.3pp), H2 GEX flip UNDERPOWERED (+0.2pp [-4.7, +5.2]). Neither gold lead replicated.
