# gold-line-poke-size: results

Prereg: `forge/GOLD_LINE_POKE_SIZE_PREREG.md` (pushed before the run). Script: `scripts/gold-line-poke-size/run.py`.
Seed 20261129. Engine: the gold-line-tick-check tick-path engine (Dukascopy XAUUSD spot ticks mapped onto GC minutes),
Jordan's 8 lines, VWAP ± 0.5σ_v target, rolling-MAE stop, BE off, costs on. IS 2021–22, OOS 2023 → 2026-08-21,
lockbox untouched. Tick coverage of every arm/fill/exit minute: 100% after 4 fetch passes.

## Verdict: NULL

The pre-registered pick (best IS mean among arms with ≥150 IS trades) is **pct50** (poke = 50% of stop).
It fails all three gates on OOS:

| | OOS mean R | 90% CI | vs base (10%) diff CI | w/o best 1% | gates |
|---|---|---|---|---|---|
| pct50 (pick) | +0.068 (n 473) | −0.186, +0.192 | −0.244, +0.115 | −50R | G1 ✗ G2 ✗ G3 ✗ |

Every arm is negative on IS (except usd2.50, which has only 66 IS trades and is negative OOS). No poke size turns IS
positive, so IS cannot pick a winner, and the pick lands on an arm that is middling OOS.

## All arms (net R per trade)

| arm | IS | OOS | OOS w/o top 1% | stop % | cancelled |
|---|---|---|---|---|---|
| pct05 | −0.119 (370) | +0.063 (854) | −83R | 70 | 178 |
| pct10 (base) | −0.150 (354) | +0.082 (815) | −66R | 70 | 211 |
| pct20 | −0.162 (315) | +0.147 (732) | −13R | 70 | 289 |
| pct35 | −0.109 (266) | +0.157 (607) | −13R | 70 | 405 |
| pct50 | −0.058 (218) | +0.068 (473) | −50R | 72 | 537 |
| usd0.30 | −0.083 (322) | +0.131 (803) | −27R | 68 | 260 |
| usd0.60 | −0.158 (264) | +0.143 (724) | −16R | 68 | 358 |
| usd1.00 | −0.244 (202) | +0.105 (625) | −41R | 67 | 469 |
| usd1.50 | −0.068 (134) | +0.039 (485) | −58R | 66 | 607 |
| usd2.50 | +0.024 (66) | −0.063 (318) | −62R | 65 | 762 |

No arm has a positive OOS total once its best 1% of trades is removed.

## Descriptive only: with the VWAP-stretch filter (|z| ≥ 2)

Pre-registered as descriptive, not a verdict. The IS pick here is usd0.30 (poke = $0.30 in price). OOS +0.204 [+0.028,
+0.353], beats the base by [+0.027, +0.120], +30R without the best 1%. Years: 2021 +0.22, **2022 −0.31**, 2023 +0.25,
2024 +0.07, 2025 +0.30, 2026 +0.21. This is the best of 10 arms on a filter chosen after seeing earlier results.
IS is still negative (−0.024), and 2022 loses badly. It is a candidate for the forward record and the lockbox, not a
result.

| arm + filter | IS | OOS | w/o top 1% |
|---|---|---|---|
| pct10 base | −0.089 | +0.134 | −17R |
| pct20 | −0.101 | +0.230 | +32R |
| pct35 | −0.058 | +0.252 | +44R |
| usd0.30 (pick) | −0.024 | +0.204 | +30R |
| usd0.60 | −0.126 | +0.226 | +28R |

## What it means

- Changing the poke size doesn't fix the system. IS is negative for every size, and a poke picked on IS doesn't carry
  OOS. Jordan's question ("set a value for the poke, don't overfit, IS and OOS") gets a plain answer here: there is no
  robust value on this engine.
- Bigger pokes (20–35% of stop) look better OOS, but IS does not agree, so that is not evidence.
- Caveats: the ticks are a spot proxy for GC, and the OOS years have been looked at many times for this system.
