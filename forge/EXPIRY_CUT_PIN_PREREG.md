# expiry-cut-pin — in the last two hours before an option expiry, does price move toward the biggest expiring strike?

**Pre-registered 2026-12-22, before any outcome was paired with its own day.** Card Q3 of
`.claude/skills/research-director/agendas/oi-papers.md` (owner go 2026-12-22).

| | |
|---|---|
| ID / ledger id | `expiry-cut-pin` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `expiry-cut-pin` |
| Data | EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, GOLD, NQ, SPX500, US2000. **hist:** Databento monthly / quarterly expiries 2020-10 → 2026-08. **own:** our captures' weekly and daily expiries 2026-08-21 → 2026-12-15. OANDA M1 closes |
| Seed | `20261223` |
| Uncertainty | dates resampled whole across markets, B = 4000 |
| Scripts / outputs | `scripts/expiry-cut-pin/` → `analysis/output/expiry-cut-pin/` |
| Harness | own script; books from `scripts/oi-strike-cross-section/build.py` |

## 1. The claim (required)

Ni, Pearson and Poteshman (2005) report single stocks closing near strikes on expiry days. If hedging of expiring options does
that here, price drifts toward the largest expiring strike in the last two hours before the option's own expiry time.

## 2. Why it is not already settled (required)

`oi-gold-magnet-m4` (+5.67pp [-4.04, +16.29], 54 sites) and `flow-columns-expiry` (54 touches) were too small and scored the
session close or a line touch, not the expiry time. `oi-max-pain` and `swing-walk-*` (null) asked about travel over days. This pools
ten markets, about twenty times the cases, and uses the true cut.

## 3. Definitions, fixed in advance (required)

- **Cut (New York time):** FX 10:00, gold 13:30, index quarterlies 09:30: these are the expiry timestamps in the Databento files. Own index
  weeklies 16:00 (their "DTE" rounding agrees: today's expiry reads 1 at 06:45 London); own index quarterlies are left out.
- **Start** = 120 minutes before the cut. p0 = last M1 close before it. Day-move U = shipped forecast (own) or 20-session sigma (hist).
- **Strike K** = the strike with the most expiring open interest (calls plus puts) between 0.1 and 1.0 day-moves from p0.
- **C1** = move from p0 to the cut, signed toward K, in day-moves. **C2** = share ending within 0.1 day-moves of K minus the share
  ending within 0.1 of its mirror (same distance, other side of p0). Both are zero for a price with no pull.
- **Knowable when:** hist OI from two CME dates earlier; own capture that morning. Expiry days identified as in `NEAR_ATM_OI_RANGE_PREREG.md` §3.
- **Placebo:** the same rule the day before each expiry (tomorrow's book, same clock).

## 4. Hypotheses, expectation first (required)

Expectation: C1 and C2 near zero; Elms reports pinning gone on SPY since 2016.

**THE GATE** (all): C1 ≥ 0.05 day-moves / C2 ≥ 5 points; Holm p < 0.05; above the day-before placebo with an interval excluding zero;
positive in both hist and own → `VALIDATED`. **THE MIRROR:** the mirrored price in C2, the day before in both.
**NULL:** the interval's upper end is below the bar. Else `UNDERPOWERED`. The bars are the smallest effect worth a page note: about $3 on gold.

Descriptive: by size of the strike's share, by asset group, by distance, the path at 90/60/30 minutes, the hour after the cut.

## 5. Power — what this design can and cannot find (required)

From the price path of a day 5 to 15 weekdays later (no real pairing read), 1,082 market-expiries on 203 dates (hist 499 / own 583):

| Cell | SE | MDE (Holm) | Bar | |
|---|---|---|---|---|
| C1 | 0.0157 | 0.049 | 0.05 | POWERED, only just |
| C2 | 0.0115 | 0.036 | 0.05 | POWERED |

## 6. Multiplicity — how many cells, and the corrected bar (required)

2 cells, Holm. Breakdowns are descriptive.

## 7. What this does NOT test (required)

Single stocks, SPX or SPY expiries, pull over days, a trade after costs.

## 7b. QA exemptions (only if this study is a deliberate exception)

**QA exemption:** MISALIGNED - owner rule "analysis shows all data": our own captures only begin on the lockbox date, so weekly expiries can only be scored after it

## 8. What each verdict changes (required)

Validated: an expiry-day note naming the strike and the cut, plus a forward record. Null: no page describes expiring strikes as a pin or a
magnet. Changing existing wording needs the owner's yes.

## Amendments

### A1 — 2026-12-22 — POST-HOC (results seen)
Audit faults, own captures only. F1: strike offsets were wrong around futures rolls (index 15-18 Sep and 14-15 Dec, FX 7-11 Sep and 7-11 Dec, by up to 2.7 day-moves); corrected
approximately from adjacent days. F2: index expiry dates now come from the contract codes, not "DTE minus one". Code: `scripts/near-atm-oi-range/audit/`. Same gate, no cell
changes verdict. The corrected numbers are the headline.
