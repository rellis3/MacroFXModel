"""ema9-vwap-cross-3m-oot: the same 3-minute EMA9 x session-VWAP rule on the ten-year
index M1, with a REAL volume-weighted VWAP.

Pre-registration: forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md. Seed 20261216.

Runs on the laptop clone, where the ten-year stores live. It does not run in a cloud
session: `portfolioBacktest/cache/` is gitignored and absent there.

    python scripts/ema9-vwap-cross-3m/run_oot.py

Launch it at below-normal priority so the H.E.L.I.X. recorder keeps the CPU (root
CLAUDE.md); this script also lowers its own priority when `psutil` is installed.
"""
from __future__ import annotations

import argparse, gzip, json, os, subprocess, sys, datetime
from pathlib import Path

import numpy as np
import pandas as pd

try:                                        # root CLAUDE.md: never starve the recorder
    import psutil
    _nice = getattr(psutil, "BELOW_NORMAL_PRIORITY_CLASS", 10)
    psutil.Process().nice(_nice)
except Exception:
    pass

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import engine as E          # noqa: E402
import core as K            # noqa: E402
import study as S           # noqa: E402

SEED, B = 20261216, 2000
# forge pair key -> the name used in the first run's tables
PAIRS = {"NQ": "nq", "SPX500": "spx500", "DOW": "us30", "RUT": "us2000"}


def parse():
    a = argparse.ArgumentParser()
    a.add_argument("--root", default="portfolioBacktest/cache",
                   help="where <pair>_m1.parquet lives (forge INDEX_DATA_ROOT)")
    a.add_argument("--instruments", default="NQ,SPX500,DOW,RUT")
    a.add_argument("--start", default="", help="first RTH session to score (YYYY-MM-DD)")
    a.add_argument("--end", default="2026-07-25",
                   help="last RTH session to score. The default stops one session before the "
                        "first run's window (2026-07-27) so this is fully out of time, and well "
                        "before the 2026-08-21 lockbox cut")
    a.add_argument("--vwap", default="volume", choices=["volume", "twap", "range"])
    a.add_argument("--draws", type=int, default=500)
    a.add_argument("--cost-bp", type=float, default=S.COST_RT)
    a.add_argument("--allow-no-volume", action="store_true",
                   help="smoke-test switch: run a volume-less store with the TWAP VWAP")
    a.add_argument("--out", default="analysis/output/ema9-vwap-cross-3m-oot")
    return a.parse_args()


def main():
    A = parse()
    out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
    names = [x.strip() for x in A.instruments.split(",") if x.strip()]
    cost = A.cost_bp

    # ---------------------------------------------------------------- load + coverage
    DATA, coverage = {}, {}
    for name in names:
        pair = PAIRS[name]
        m1 = E.load_m1_root(pair, A.root)
        bars = E.rth_3m_bars(m1)
        if A.start:
            bars = bars[bars.session >= pd.Timestamp(A.start).date()]
        if A.end:
            bars = bars[bars.session <= pd.Timestamp(A.end).date()]
        has_vol = "volume" in bars.columns and np.isfinite(bars["volume"].to_numpy(float)).all()
        vol_pos = float((bars["volume"] > 0).mean()) if "volume" in bars.columns else 0.0
        coverage[name] = dict(pair=pair, root=A.root, m1_rows=int(len(m1)),
                              m1_first=str(m1.index.min()), m1_last=str(m1.index.max()),
                              scored_sessions=int(bars.session.nunique()),
                              first_session=str(bars.session.min()), last_session=str(bars.session.max()),
                              has_volume=bool(has_vol), bars_with_positive_volume=round(vol_pos, 4),
                              mean_volume_per_3m_bar=round(float(bars["volume"].mean()), 1)
                              if "volume" in bars.columns else None)
        print(f"{name:7s} {coverage[name]['scored_sessions']:5d} sessions  "
              f"{coverage[name]['first_session']} -> {coverage[name]['last_session']}  "
              f"volume={'yes' if has_vol else 'NO'} ({vol_pos:.1%} of bars > 0)", flush=True)
        DATA[name] = S.sessions_from_bars(bars)

    vwap_mode = A.vwap
    if vwap_mode == "volume" and not all(c["has_volume"] for c in coverage.values()):
        missing = [k for k, c in coverage.items() if not c["has_volume"]]
        if not A.allow_no_volume:
            raise SystemExit(
                f"STOP: no usable volume column for {missing} under {A.root}.\n"
                "The point of this run is a real volume VWAP. Point --root at a store that has\n"
                "one, or pass --allow-no-volume to fall back to the TWAP VWAP (a smoke test, not\n"
                "the registered cell).")
        print(f"  !! no volume for {missing}: falling back to the TWAP VWAP (SMOKE TEST)", flush=True)
        vwap_mode = "twap"

    DATES = sorted({s["date"] for v in DATA.values() for s in v})
    nI = len(DATA)
    print(f"pooled: {len(DATES)} session dates, {DATES[0].date()} -> {DATES[-1].date()}, "
          f"VWAP = {vwap_mode}", flush=True)

    def run(**kw):
        return S.run_rule(DATA, **kw)

    def summ(tr, c=cost, label=""):
        return S.summary(tr, len(DATES), nI, cost=c, label=label)

    res = {"meta": dict(seed=SEED, bootstrap=f"date-clustered, B={B}", cost_bp_round_trip=cost,
                        sessions=len(DATES), window=[str(DATES[0].date()), str(DATES[-1].date())],
                        instruments=names, draws=A.draws, vwap_mode=vwap_mode, root=A.root,
                        smoke_test=bool(vwap_mode != A.vwap)),
           "coverage": coverage}

    # ---------------------------------------------------------------- base cell
    print("base cell ...", flush=True)
    base = run(vwap_mode=vwap_mode)
    m, lo, hi, _ = S.boot_mean(base, cost=cost, b=B, seed=SEED)
    res["base"] = summ(base, label=f"base: honest fill, close exit, {vwap_mode} VWAP, session EMA, cost x1")
    res["base"].update(ci95=[round(lo, 3), round(hi, 3)])
    print("  ", res["base"], flush=True)

    half = DATES[len(DATES) // 2]
    res["by_instrument"] = {k: summ(base[base.inst == k], label=k) for k in DATA}
    res["by_half"] = {"h1": summ(base[base.date < half], label=f"< {half.date()}"),
                      "h2": summ(base[base.date >= half], label=f">= {half.date()}")}
    res["by_year"] = {}
    for y in sorted(base.date.dt.year.unique()):
        t = base[base.date.dt.year == y]
        mm, ll, hh, _ = S.boot_mean(t, cost=cost, b=500, seed=SEED + int(y))
        res["by_year"][str(y)] = dict(n=int(len(t)), net_bp=round(mm, 3),
                                      ci95=[round(ll, 3), round(hh, 3)],
                                      gross_bp=round(float(t.gross_bp.mean()), 3))
    res["by_instrument_half"] = {}
    for k in DATA:
        for hn, sel in (("h1", base.date < half), ("h2", base.date >= half)):
            t = base[(base.inst == k) & sel]
            mm, ll, hh, _ = S.boot_mean(t, cost=cost, b=B, seed=SEED)
            res["by_instrument_half"][f"{k}:{hn}"] = dict(n=int(len(t)), net_bp=round(mm, 3),
                                                          ci95=[round(ll, 3), round(hh, 3)])

    # ---------------------------------------------------------------- variants
    print("variants ...", flush=True)
    V = {"V1_optimistic_fill": dict(fill="optimistic", vwap_mode=vwap_mode),
         "V2_twap_vwap": dict(vwap_mode="twap"),
         "V3_wick_exit": dict(exit_rule="wick", vwap_mode=vwap_mode),
         "V4_continuous_ema": dict(ema_reset=False, vwap_mode=vwap_mode)}
    if vwap_mode != "range":
        V["V7_range_weighted_vwap"] = dict(vwap_mode="range")
    res["variants"] = {}
    for nm, kw in V.items():
        tr = run(**kw)
        mm, ll, hh, _ = S.boot_mean(tr, cost=cost, b=B, seed=SEED)
        res["variants"][nm] = summ(tr, label=nm) | {"ci95": [round(ll, 3), round(hh, 3)]}
        print("  ", nm, res["variants"][nm]["net_bp"], res["variants"][nm]["ci95"], flush=True)
    res["variants"]["V5_cost_x1.5"] = summ(base, c=cost * 1.5, label="base at 1.5x cost")
    res["variants"]["V6_gross"] = summ(base, c=0.0, label="base, no cost")
    res["variants"]["V8_cost_x3"] = summ(base, c=cost * 3, label="base at 3x cost (early-decade spreads)")

    # ---------------------------------------------------------------- controls
    print("controls ...", flush=True)
    ctl = {}
    mir = base.copy(); mir["gross_bp"] = -mir["gross_bp"]
    mm, ll, hh, _ = S.boot_mean(mir, cost=cost, b=B, seed=SEED)
    ctl["C1_mirror"] = summ(mir, label="every signal reversed") | {"ci95": [round(ll, 3), round(hh, 3)]}

    r2 = np.random.default_rng(SEED + 2)
    g_abs = base.gross_bp.to_numpy() * base.side.to_numpy()
    c2 = np.array([float((g_abs * r2.choice([-1.0, 1.0], len(base)) - cost).mean())
                   for _ in range(A.draws)])
    ctl["C2_random_side"] = dict(draws=A.draws, mean=round(float(c2.mean()), 3),
                                 sd=round(float(c2.std()), 3), p95=round(float(np.percentile(c2, 95)), 3),
                                 real_percentile=round(float((c2 < res["base"]["net_bp"]).mean() * 100), 1))

    r3 = np.random.default_rng(SEED + 3)
    c3 = np.array([float((run(anchor=int(r3.integers(1, 21)), vwap_mode=vwap_mode).gross_bp - cost).mean())
                   for _ in range(A.draws)])
    ctl["C3_shifted_anchor"] = dict(draws=A.draws, mean=round(float(c3.mean()), 3),
                                    sd=round(float(c3.std()), 3), p95=round(float(np.percentile(c3, 95)), 3),
                                    real_percentile=round(float((c3 < res["base"]["net_bp"]).mean() * 100), 1))
    print("  C3", ctl["C3_shifted_anchor"], flush=True)

    r4 = np.random.default_rng(SEED + 4)
    c4 = np.array([float((run(shuffle=r4, vwap_mode=vwap_mode).gross_bp - cost).mean())
                   for _ in range(A.draws)])
    ctl["C4_shuffled_bars"] = dict(draws=A.draws, mean=round(float(c4.mean()), 3),
                                   sd=round(float(c4.std()), 3), p95=round(float(np.percentile(c4, 95)), 3),
                                   real_percentile=round(float((c4 < res["base"]["net_bp"]).mean() * 100), 1))
    print("  C4", ctl["C4_shuffled_bars"], flush=True)

    rows = []
    for name, sess in DATA.items():
        for s in sess:
            rows.append((name, s["date"], 1.0, 1, len(s["c"]) - 1,
                         float(np.log(s["c"][-1] / s["o"][1]) * 1e4)))
    longb = pd.DataFrame(rows, columns=["inst", "date", "side", "i0", "i1", "gross_bp"])
    mm, ll, hh, _ = S.boot_mean(longb, cost=cost, b=B, seed=SEED)
    ctl["C5_always_long"] = summ(longb, label="long 09:33 open -> 16:00 close") | {
        "ci95": [round(ll, 3), round(hh, 3)]}
    ctl["C6_perfect_foresight"] = summ(run(perfect=True, vwap_mode=vwap_mode),
                                       label="same entries/exits, correct side")
    res["controls"] = ctl

    # ---------------------------------------------------------------- power + gate
    sd_ctl = float(np.abs(g_abs).std())
    n = len(base)
    mde = round(2.8 * sd_ctl / np.sqrt(n * 0.35), 3)
    res["power"] = dict(control_sd_bp=round(sd_ctl, 2), n=n, design_effect=0.35, mde_bp=mde,
                        note="2.8 * SD / sqrt(n * deff), SD from the unsigned move of the same "
                             "entries (a control sample), deff 0.35 for 4 correlated indices a date")
    gate = {
        "1_ci_above_zero": bool(res["base"]["ci95"][0] > 0),
        "2_above_C4_p95": bool(res["base"]["net_bp"] > ctl["C4_shuffled_bars"]["p95"]),
        "3_above_C3_p95": bool(res["base"]["net_bp"] > ctl["C3_shifted_anchor"]["p95"]),
        "4_both_halves_positive": bool(res["by_half"]["h1"]["net_bp"] > 0 and res["by_half"]["h2"]["net_bp"] > 0),
        "5_three_of_four_instruments": bool(sum(res["by_instrument"][k]["net_bp"] > 0 for k in DATA) >= 3),
        "6_survives_1.5x_cost": bool(res["variants"]["V5_cost_x1.5"]["net_bp"] > 0),
        "7_majority_of_years_positive": bool(
            sum(v["net_bp"] > 0 for v in res["by_year"].values()) > len(res["by_year"]) / 2),
    }
    verdict = S.decide(gate, res["base"]["ci95"][1], mde)
    res["gate"], res["verdict"] = gate, verdict

    sha = subprocess.run(["git", "log", "-1", "--format=%h", "--",
                          "forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md"],
                         capture_output=True, text=True).stdout.strip()
    res |= dict(id="ema9-vwap-cross-3m-oot", seed=SEED, B=B,
                ranAt=datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
                .isoformat().replace("+00:00", "Z"),
                prereg="forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md", preregCommit=sha,
                branch=subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"],
                                      capture_output=True, text=True).stdout.strip(),
                cells=[dict(name=f"pooled net bp per trade (honest fill, {vwap_mode} VWAP, cost x1)",
                            n=n, est=res["base"]["net_bp"], lo=res["base"]["ci95"][0],
                            hi=res["base"]["ci95"][1], mde=mde, bar=0.0, p=None, verdict=verdict)])

    print("GATE", json.dumps(gate), "->", verdict, flush=True)
    with gzip.open(out / "trades_base.csv.gz", "wt") as f:
        base.to_csv(f, index=False)
    (out / "results.json").write_text(json.dumps(res, indent=1, default=str))
    print(f"wrote {out}/results.json and trades_base.csv.gz", flush=True)
    print("\nNext: write RESULTS.md, then\n"
          "  node scripts/research_qa.mjs ema9-vwap-cross-3m-oot --write\n"
          "  node scripts/bank_result.mjs ema9-vwap-cross-3m-oot --domain misc "
          "--instruments NQ,SPX500,DOW,RUT")


if __name__ == "__main__":
    main()
