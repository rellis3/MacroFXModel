"""ema-9-20-cross-3m: the plain 9/20 EMA cross on 3-minute RTH bars.

Two scored cells, Holm over the two (forge/EMA_9_20_CROSS_3M_PREREG.md):
  E1  always-in: reverse on the opposite cross, flat at the 16:00 close
  E2  the Vela clip's exit grafted on: out when a candle closes back through the EMA9

One script, two windows. The cloud cache (94 sessions) and the laptop's ten-year store
run the identical code path, so the out-of-time run in
forge/EMA_9_20_CROSS_3M_OOT_PREREG.md is the same code with --source forge:

  cloud   python3 -I scripts/ema-9-20-cross-3m/run.py
  laptop  python scripts/ema-9-20-cross-3m/run.py --source forge --end 2026-07-25 \
              --out analysis/output/ema-9-20-cross-3m-oot

The rule, the bootstrap and the summary come from scripts/ema9-vwap-cross-3m/
{core,study,engine}.py -- one implementation for the whole family.
"""
from __future__ import annotations

import argparse, datetime, gzip, json, subprocess, sys
from pathlib import Path

import numpy as np
import pandas as pd

try:                                        # root CLAUDE.md: never starve the recorder
    import psutil
    psutil.Process().nice(getattr(psutil, "BELOW_NORMAL_PRIORITY_CLASS", 10))
except Exception:
    pass

FAMILY = Path(__file__).resolve().parents[1] / "ema9-vwap-cross-3m"
sys.path.insert(0, str(FAMILY))
import engine as E          # noqa: E402
import core as K            # noqa: E402
import study as S           # noqa: E402

SEED, B = 20261219, 2000
FAST, SLOW = 9, 20
CELLS = {"E1": dict(exit_rule="cross"), "E2": dict(exit_rule="close")}
FORGE_PAIRS = {"NQ": "nq", "SPX500": "spx500", "DOW": "us30", "RUT": "us2000"}


def parse():
    a = argparse.ArgumentParser()
    a.add_argument("--source", default="cloud", choices=["cloud", "forge"],
                   help="cloud = the 4-month OHLC cache in this repo; forge = <pair>_m1.parquet "
                        "under --root (the laptop's ten-year store)")
    a.add_argument("--root", default="portfolioBacktest/cache", help="only with --source forge")
    a.add_argument("--start", default="")
    a.add_argument("--end", default="", help="last RTH session to score, e.g. 2026-07-25 for the OOT run")
    a.add_argument("--draws", type=int, default=500)
    a.add_argument("--cost-bp", type=float, default=S.COST_RT)
    a.add_argument("--out", default="analysis/output/ema-9-20-cross-3m")
    a.add_argument("--by-year", action="store_true", help="add the per-year table and gate 7 (the OOT run)")
    return a.parse_args()


def load(A):
    data, coverage = {}, {}
    for name, okey in E.INSTRUMENTS.items():
        m1 = E.load_m1(okey) if A.source == "cloud" else E.load_m1_root(FORGE_PAIRS[name], A.root)
        bars = E.rth_3m_bars(m1)
        if A.start:
            bars = bars[bars.session >= pd.Timestamp(A.start).date()]
        if A.end:
            bars = bars[bars.session <= pd.Timestamp(A.end).date()]
        sess = S.sessions_from_bars(bars)
        # The first session only WARMS the EMA recursion (run_rule's warm_sessions=1 books no
        # trade from it). Dropping it here instead, as this script first did, left the first
        # scored session cold: EMA9 == EMA20 == c[0] at bar 0, so bar 1 printed a spurious
        # cross. Found by the independent bug audit, 2026-12-19.
        coverage[name] = dict(sessions=len(sess) - 1, warmup_session=str(sess[0]["date"].date()),
                              first=str(sess[1]["date"].date()), last=str(sess[-1]["date"].date()),
                              m1_rows=int(len(m1)))
        print(f"{name:7s} {len(sess) - 1:5d} scored sessions  {coverage[name]['first']} -> "
              f"{coverage[name]['last']}  (warm-up {coverage[name]['warmup_session']})", flush=True)
        data[name] = sess
    return data, coverage


def main():
    A = parse()
    out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
    cost = A.cost_bp
    DATA, coverage = load(A)
    if len(DATA) < 2:
        raise SystemExit("coverage failure: fewer than two instruments")
    DATES = sorted({s["date"] for v in DATA.values() for s in v[1:]})
    nI = len(DATA)
    print(f"pooled: {len(DATES)} session dates, {DATES[0].date()} -> {DATES[-1].date()}", flush=True)

    def run(**kw):
        kw.setdefault("fast_ema", FAST); kw.setdefault("slow_ema", SLOW)
        kw.setdefault("ema_reset", False); kw.setdefault("warmup", 1)
        kw.setdefault("warm_sessions", 1)
        return S.run_rule(DATA, **kw)

    def summ(tr, c=cost, label=""):
        return S.summary(tr, len(DATES), nI, cost=c, label=label)

    res = {"meta": dict(seed=SEED, bootstrap=f"date-clustered, B={B}", cost_bp_round_trip=cost,
                        sessions=len(DATES), window=[str(DATES[0].date()), str(DATES[-1].date())],
                        instruments=list(DATA), draws=A.draws, source=A.source,
                        root=(A.root if A.source == "forge" else "repo cloud cache"),
                        fast_ema=FAST, slow_ema=SLOW),
           "coverage": coverage, "cells": [], "by_cell": {}}

    half = DATES[len(DATES) // 2]
    trades = {}
    for cell, kw in CELLS.items():
        print(f"{cell} ...", flush=True)
        tr = run(**kw); trades[cell] = tr
        m, lo, hi, _ = S.boot_mean(tr, cost=cost, b=B, seed=SEED)
        blk = {"base": summ(tr, label=f"{cell}: {kw['exit_rule']} exit, continuous EMAs, cost x1")}
        blk["base"].update(ci95=[round(lo, 3), round(hi, 3)])
        se = (hi - lo) / 3.92
        blk["base"]["t"] = round(m / se, 2) if se > 0 else None
        blk["by_instrument"] = {k: summ(tr[tr.inst == k], label=k) for k in DATA}
        blk["by_half"] = {"h1": summ(tr[tr.date < half], label=f"< {half.date()}"),
                          "h2": summ(tr[tr.date >= half], label=f">= {half.date()}")}
        if A.by_year:
            blk["by_year"] = {}
            for y in sorted(tr.date.dt.year.unique()):
                t = tr[tr.date.dt.year == y]
                mm, ll, hh, _ = S.boot_mean(t, cost=cost, b=500, seed=SEED + int(y))
                blk["by_year"][str(y)] = dict(n=int(len(t)), net_bp=round(mm, 3),
                                              ci95=[round(ll, 3), round(hh, 3)],
                                              gross_bp=round(float(t.gross_bp.mean()), 3))
        blk["variants"] = {}
        for vn, vkw in (("V1_optimistic_fill", dict(fill="optimistic", **kw)),
                        ("V2_session_reset_emas", dict(ema_reset=True, warmup=None, **kw))):
            tv = run(**vkw)
            mm, ll, hh, _ = S.boot_mean(tv, cost=cost, b=B, seed=SEED)
            blk["variants"][vn] = summ(tv, label=vn) | {"ci95": [round(ll, 3), round(hh, 3)]}
        if cell == "E2":
            for vn, er, note in (("V3_wick_exit_optimistic", "wick",
                                  "fills at the EMA value, knowable only at that bar's close: "
                                  "in-bar lookahead, an upper bound, not a measurement"),
                                 ("V3b_wick_exit_honest", "wick_honest",
                                  "same trigger, filled at the next bar's open")):
                tv = run(exit_rule=er)
                mm, ll, hh, _ = S.boot_mean(tv, cost=cost, b=B, seed=SEED)
                blk["variants"][vn] = summ(tv, label=vn) | {"ci95": [round(ll, 3), round(hh, 3)],
                                                            "note": note}
        blk["variants"]["V4_cost_x1.5"] = summ(tr, c=cost * 1.5, label="cost x1.5")
        blk["variants"]["V5_cost_x3"] = summ(tr, c=cost * 3, label="cost x3")
        blk["variants"]["V6_gross"] = summ(tr, c=0.0, label="no cost")
        res["by_cell"][cell] = blk
        print("  ", blk["base"], flush=True)

    # ------------------------------------------------------------------ controls
    print("controls ...", flush=True)
    ctl = {}
    for cell, tr in trades.items():
        # C1 is a RE-RUN of the rule with the signal reversed, not the PnL column negated: for a
        # side-dependent exit (E2) the two are not the same object, and a negated column can
        # never fail the check the prereg asks it to make. (Audit 2026-12-19.)
        mir = run(reverse=True, **CELLS[cell])
        ctl[f"C1_mirror_{cell}"] = summ(mir, label=f"{cell} re-run with the signal reversed") | dict(
            negated_column_gross_bp=round(float(-tr.gross_bp.mean()), 4),
            note="compare gross with the negated column: equal means the exit is side-independent")
        r2 = np.random.default_rng(SEED + 2)
        g_abs = tr.gross_bp.to_numpy() * tr.side.to_numpy()
        c2 = np.array([float((g_abs * r2.choice([-1.0, 1.0], len(tr)) - cost).mean())
                       for _ in range(A.draws)])
        ctl[f"C2_random_side_{cell}"] = dict(draws=A.draws, mean=round(float(c2.mean()), 3),
                                             sd=round(float(c2.std()), 3),
                                             p95=round(float(np.percentile(c2, 95)), 3),
                                             real_percentile=round(float(
                                                 (c2 < res["by_cell"][cell]["base"]["net_bp"]).mean() * 100), 1))
    # C3: is 9/20 special among EMA pairs?
    r3 = np.random.default_rng(SEED + 3)
    c3 = {c: [] for c in CELLS}
    pairs = []
    for _ in range(A.draws):
        f = int(r3.integers(3, 31)); sl = int(r3.integers(f + 1, 61))
        pairs.append((f, sl))
        for cell, kw in CELLS.items():
            t = run(fast_ema=f, slow_ema=sl, **kw)
            c3[cell].append(float((t.gross_bp - cost).mean()))
    for cell in CELLS:
        arr = np.array(c3[cell])
        ctl[f"C3_random_ema_pair_{cell}"] = dict(
            draws=A.draws, mean=round(float(arr.mean()), 3), sd=round(float(arr.std()), 3),
            p95=round(float(np.percentile(arr, 95)), 3),
            real_percentile=round(float((arr < res["by_cell"][cell]["base"]["net_bp"]).mean() * 100), 1),
            best_pair=str(pairs[int(np.argmax(arr))]), best_net_bp=round(float(arr.max()), 3))
        print(f"  C3 {cell}", ctl[f"C3_random_ema_pair_{cell}"], flush=True)
    # C4: the geometry null
    r4 = np.random.default_rng(SEED + 4)
    c4 = {c: [] for c in CELLS}
    for _ in range(A.draws):
        for cell, kw in CELLS.items():
            t = run(shuffle=r4, **kw)
            c4[cell].append(float((t.gross_bp - cost).mean()))
    for cell in CELLS:
        arr = np.array(c4[cell])
        ctl[f"C4_shuffled_bars_{cell}"] = dict(
            draws=A.draws, mean=round(float(arr.mean()), 3), sd=round(float(arr.std()), 3),
            p95=round(float(np.percentile(arr, 95)), 3),
            real_percentile=round(float((arr < res["by_cell"][cell]["base"]["net_bp"]).mean() * 100), 1))
        print(f"  C4 {cell}", ctl[f"C4_shuffled_bars_{cell}"], flush=True)
    rows = []
    for name, sess in DATA.items():
        for s in sess:
            rows.append((name, s["date"], 1.0, 1, len(s["c"]) - 1,
                         float(np.log(s["c"][-1] / s["o"][1]) * 1e4)))
    longb = pd.DataFrame(rows, columns=["inst", "date", "side", "i0", "i1", "gross_bp"])
    mm, ll, hh, _ = S.boot_mean(longb, cost=cost, b=B, seed=SEED)
    ctl["C5_always_long"] = summ(longb, label="long 09:33 open -> 16:00 close") | {
        "ci95": [round(ll, 3), round(hh, 3)]}
    ctl["C6_perfect_foresight_E1"] = summ(run(perfect=True, **CELLS["E1"]),
                                          label="E1 entries/exits, correct side") | dict(
        tautological=True,
        note="positive BY CONSTRUCTION (|gross|): it checks that the summary, cost and bootstrap "
             "path prints a positive number, and says nothing about the signal. The informative "
             "placebos are C2, C3, C4 and the re-run mirror C1")
    res["controls"] = ctl

    # ------------------------------------------------------------------ overlap with the VWAP rule
    try:
        vw = S.run_rule(DATA, vwap_mode="twap", exit_rule="close")
        near = 0
        for _, t in trades["E1"].iterrows():
            same = vw[(vw.inst == t.inst) & (vw.date == t.date)]
            if len(same) and (np.abs(same.i0.to_numpy() - t.i0) <= 2).any():
                near += 1
        res["overlap_with_vwap_rule"] = dict(
            vwap_crosses=int(len(vw)), ema_crosses=int(len(trades["E1"])),
            ema_crosses_within_2_bars_of_a_vwap_cross=near,
            share=round(near / max(1, len(trades["E1"])), 4),
            note="descriptive (prereg 4f): how far apart the two rules actually fire")
    except Exception as exc:                      # never let a descriptive block kill the run
        res["overlap_with_vwap_rule"] = {"error": f"{type(exc).__name__}: {exc}"}

    # ------------------------------------------------------------------ power, gates, Holm
    from math import erfc, sqrt
    ps = {}
    for cell, tr in trades.items():
        g_abs = np.abs(tr.gross_bp.to_numpy() * tr.side.to_numpy())
        n = len(tr)
        mde = round(2.8 * float(g_abs.std()) / np.sqrt(n * 0.35), 3)
        b = res["by_cell"][cell]["base"]
        se = (b["ci95"][1] - b["ci95"][0]) / 3.92
        p = erfc(abs(b["net_bp"] / se) / sqrt(2)) if se > 0 else 1.0     # pFromCI, normal approx
        ps[cell] = p
        mde_se = round(2.8 * se, 3)
        res["by_cell"][cell]["power"] = dict(
            control_sd_bp=round(float(g_abs.std()), 2), n=n, design_effect=0.35, mde_bp=mde,
            p_from_ci=round(p, 5), bootstrap_se_bp=round(se, 3), mde_bp_from_realised_se=mde_se,
            note="mde_bp uses the design effect 0.35 stipulated in prereg s5; "
                 "mde_bp_from_realised_se = 2.8 x the bootstrap SE actually observed, which is "
                 "the honest figure where the two differ. An implied design effect is not "
                 "reported: its value depends on which SD you divide by (the unsigned control "
                 "move or the signed estimator), and the two give materially different answers")
    order = sorted(ps, key=ps.get)
    holm = {}
    for i, cell in enumerate(order):
        holm[cell] = bool(ps[cell] <= 0.05 / (len(order) - i))
    res["holm"] = dict(alpha=0.05, p=({k: round(v, 5) for k, v in ps.items()}), passed=holm,
                       note="two scored cells; p from the bootstrap CI (normal approximation)")

    verdicts = {}
    for cell in CELLS:
        b = res["by_cell"][cell]["base"]
        gate = {
            "1_ci_above_zero": bool(b["ci95"][0] > 0),
            "2_above_C4_p95": bool(b["net_bp"] > ctl[f"C4_shuffled_bars_{cell}"]["p95"]),
            "3_above_C3_random_pair_p95": bool(b["net_bp"] > ctl[f"C3_random_ema_pair_{cell}"]["p95"]),
            "4_both_halves_positive": bool(res["by_cell"][cell]["by_half"]["h1"]["net_bp"] > 0
                                           and res["by_cell"][cell]["by_half"]["h2"]["net_bp"] > 0),
            "5_three_of_four_instruments": bool(
                sum(res["by_cell"][cell]["by_instrument"][k]["net_bp"] > 0 for k in DATA) >= 3),
            "6_survives_1.5x_cost": bool(res["by_cell"][cell]["variants"]["V4_cost_x1.5"]["net_bp"] > 0),
            "7_holm": bool(holm[cell]),
        }
        if A.by_year:
            yr = res["by_cell"][cell]["by_year"]
            gate["8_majority_of_years_positive"] = bool(
                sum(v["net_bp"] > 0 for v in yr.values()) > len(yr) / 2)
        v = S.decide(gate, b["ci95"][1], res["by_cell"][cell]["power"]["mde_bp"])
        res["by_cell"][cell]["gate"] = gate
        res["by_cell"][cell]["verdict"] = v
        verdicts[cell] = v
        res["cells"].append(dict(name=f"{cell}: pooled net bp per trade, 9/20 EMA cross, cost x1",
                                 n=len(trades[cell]), est=b["net_bp"], lo=b["ci95"][0], hi=b["ci95"][1],
                                 mde=res["by_cell"][cell]["power"]["mde_bp"], bar=0.0,
                                 p=round(ps[cell], 5), verdict=v))
        print(f"GATE {cell}", json.dumps(gate), "->", v, flush=True)

    res["verdict"] = ("validated" if "validated" in verdicts.values()
                      else "null" if all(x == "null" for x in verdicts.values()) else "underpowered")
    slug = Path(A.out).name
    prereg = ("forge/EMA_9_20_CROSS_3M_OOT_PREREG.md" if slug.endswith("-oot")
              else "forge/EMA_9_20_CROSS_3M_PREREG.md")
    res |= dict(id=slug, seed=SEED, B=B, prereg=prereg,
                preregCommit=subprocess.run(["git", "log", "-1", "--format=%h", "--", prereg],
                                            capture_output=True, text=True).stdout.strip(),
                branch=subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"],
                                      capture_output=True, text=True).stdout.strip(),
                ranAt=datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
                .isoformat().replace("+00:00", "Z"))
    with gzip.open(out / "trades.csv.gz", "wt") as f:
        pd.concat([t.assign(cell=c) for c, t in trades.items()]).to_csv(f, index=False)
    (out / "results.json").write_text(json.dumps(res, indent=1, default=str))
    print(f"\nverdict: {res['verdict']}  ({verdicts})")
    print(f"wrote {out}/results.json and trades.csv.gz")


if __name__ == "__main__":
    main()
