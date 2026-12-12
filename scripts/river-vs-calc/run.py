"""River vs the live range calc (forge/RIVER_VS_RANGE_CALC_PREREG.md): pinball skill on today's London range at 00:00.

    python scripts/river-vs-calc/run.py [INST ...]

Reads the laptop Multiverse libraries (Int16-quantised, as the server sees them) and analysis/output/forecast_history/<SYM>.csv
(pit_* with oos = 1). Secondary: ladder-v2 HARCJ where the file exists. Writes analysis/output/river-vs-calc/results.json and
rows.csv. Runs at below-normal priority.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "multiverse-engine"))
import common as C  # noqa: E402

FH = ROOT / "analysis" / "output" / "forecast_history"
OUT = ROOT / "analysis" / "output" / "river-vs-calc"
QS = (0.50, 0.75, 0.90)
START, END, SPLIT = "2023-01-02", "2026-08-21", "2024-10-31"
SEED, BLOCK, B = 20261212, 20, 2000
FH_NAME = {"US30": "DOW"}                                 # forecast-history file name where it differs from the library


def pinball(y: np.ndarray, q: np.ndarray) -> np.ndarray:
    """Mean pinball loss over QS. y [n], q [n, 3]."""
    t = np.array(QS)[None, :]
    d = y[:, None] - q
    return np.maximum(t * d, (t - 1) * d).mean(1)


def river_rows(inst: str, dates: set[str]) -> pd.DataFrame:
    lib = C.load_library(C.LIB_DIR / f"{inst}.npz")
    libq = C.quantised(lib)
    rows = []
    for j, d in enumerate(lib["dates"]):
        if d not in dates or j < 60:
            continue
        idx = np.arange(j)                                        # point in time: library days strictly before
        assert lib["dates"][idx[-1]] < d
        today = dict(volmom=float(lib["volmom"][j]), tag=int(lib["tag"][j]), wd=int(lib["wd"][j]), date=d, range=0.0, rv=0.0)
        f = C.futures(libq, idx, 0)["range"]
        sig = float(lib["sigma"][j]) * 100
        rec = dict(date=d, sig_pct=sig,
                   lib_hl=(max(0.0, float(lib["H"][j].max())) - min(0.0, float(lib["L"][j].min()))) * 100)
        for clock, tag in ((False, "rv"), (True, "ck")):
            w1 = C.weights(libq, idx, today, 0, clock=clock)
            w = np.concatenate([w1, w1])
            for q in QS:
                rec[f"{tag}_{int(q * 100)}"] = C.wquantile(f, w, q) * sig
        rows.append(rec)
    return pd.DataFrame(rows)


def harcj(inst: str) -> pd.DataFrame | None:
    p = ROOT / "analysis" / "output" / f"ladder-v2-{inst.lower()}" / "test_C.parquet"
    if not p.exists():
        return None
    df = pd.read_parquet(p)
    cols = [f"HARCJ_hl_{int(q * 100)}" for q in QS]
    if not set(cols) <= set(df.columns):
        return None
    dcol = "date" if "date" in df.columns else df.columns[0]
    out = df[[dcol] + cols].rename(columns={dcol: "date", **{c: f"hj_{c.split('_')[-1]}" for c in cols}})
    out["date"] = pd.to_datetime(out["date"]).dt.strftime("%Y-%m-%d")
    return out


def block_boot_skill(df: pd.DataFrame, a: str, b: str, rng) -> tuple[float, list[float]]:
    """Equal-weight mean over markets of 1 - loss_a / loss_b; date-block bootstrap jointly across markets."""
    dates = np.array(sorted(df["date"].unique()))
    pos = {d: i for i, d in enumerate(dates)}
    df = df.assign(di=df["date"].map(pos))
    insts = sorted(df["inst"].unique())
    La = np.full((len(insts), len(dates)), np.nan); Lb = La.copy()
    for k, inst in enumerate(insts):
        s = df[df["inst"] == inst]
        La[k, s["di"].values] = s[f"L_{a}"].values; Lb[k, s["di"].values] = s[f"L_{b}"].values

    def stat(cols):
        A = np.nanmean(La[:, cols], 1); Bb = np.nanmean(Lb[:, cols], 1)
        return float(np.nanmean(1 - A / Bb))
    n = len(dates); nb = int(np.ceil(n / BLOCK))
    bs = []
    for _ in range(B):
        st = rng.integers(0, n - BLOCK + 1, size=nb)
        bs.append(stat(np.concatenate([np.arange(s, s + BLOCK) for s in st])[:n]))
    return stat(np.arange(n)), [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]


def main() -> None:
    insts = [i.upper() for i in sys.argv[1:]] or sorted(p.stem for p in C.LIB_DIR.glob("*.npz") if "_dev" not in p.stem)
    allrows, per, audit = [], {}, {}
    for inst in insts:
        fp = FH / f"{FH_NAME.get(inst, inst)}.csv"
        if not fp.exists():
            audit[inst] = "no forecast-history file"; continue
        fh = pd.read_csv(fp, usecols=["date", "oos", "pit_hl_p50", "pit_hl_p75", "pit_hl_p90", "r_hl"])
        n0 = len(fh)
        fh = fh[(fh["oos"] == 1) & (fh["date"] >= START) & (fh["date"] <= END)].dropna()
        rv = river_rows(inst, set(fh["date"]))
        m = fh.merge(rv, on="date", how="inner")
        hj = harcj(inst)
        if hj is not None:
            m = m.merge(hj, on="date", how="left")
        gap = float(np.median(np.abs(m["lib_hl"] - m["r_hl"]) / m["r_hl"]))
        audit[inst] = dict(fh_rows=n0, fh_oos_window=int(len(fh)), joined=int(len(m)), lib_vs_rhl_median_gap=round(gap, 4))
        if gap > 0.02:
            print(f"{inst}: STOP realised check failed, median gap {gap:.3f}"); audit[inst]["stop"] = True; continue
        y = m["r_hl"].values
        m["L_calc"] = pinball(y, m[["pit_hl_p50", "pit_hl_p75", "pit_hl_p90"]].values)
        m["L_river"] = pinball(y, m[["rv_50", "rv_75", "rv_90"]].values)
        m["L_clock"] = pinball(y, m[["ck_50", "ck_75", "ck_90"]].values)
        m["L_blend"] = pinball(y, 0.5 * (m[["rv_50", "rv_75", "rv_90"]].values + m[["pit_hl_p50", "pit_hl_p75", "pit_hl_p90"]].values))
        if hj is not None and m["hj_50"].notna().any():
            m["L_harcj"] = pinball(y, m[["hj_50", "hj_75", "hj_90"]].values)
        m["inst"] = inst
        per[inst] = dict(n=int(len(m)), skill_vs_calc=float(1 - m["L_river"].mean() / m["L_calc"].mean()),
                         clock_vs_kernel=float(1 - m["L_river"].mean() / m["L_clock"].mean()),
                         cov90_river=float((y <= m["rv_90"]).mean()), cov90_calc=float((y <= m["pit_hl_p90"]).mean()),
                         blend_vs_calc=float(1 - m["L_blend"].mean() / m["L_calc"].mean()))
        if "L_harcj" in m:
            s = m.dropna(subset=["L_harcj"])
            per[inst]["n_harcj"] = int(len(s))
            per[inst]["skill_vs_harcj"] = float(1 - s["L_river"].mean() / s["L_harcj"].mean())
            per[inst]["calc_vs_harcj"] = float(1 - s["L_calc"].mean() / s["L_harcj"].mean())
        print(f"{inst}: n={len(m)} skill vs calc {per[inst]['skill_vs_calc']:+.3f}  kernel vs clock {per[inst]['clock_vs_kernel']:+.3f}"
              f"  cov90 river {per[inst]['cov90_river']:.3f} calc {per[inst]['cov90_calc']:.3f}  gap {gap:.4f}", flush=True)
        allrows.append(m)
    df = pd.concat(allrows, ignore_index=True)
    rng = np.random.default_rng(SEED)
    res = dict(prereg="forge/RIVER_VS_RANGE_CALC_PREREG.md", seed=SEED, markets=len(per), rows=int(len(df)), audit=audit, per=per)
    res["headline"] = dict(zip(("skill", "ci"), block_boot_skill(df, "river", "calc", rng)))
    res["halves"] = {h: block_boot_skill(s, "river", "calc", rng)[0]
                     for h, s in (("first", df[df["date"] <= SPLIT]), ("second", df[df["date"] > SPLIT]))}
    res["control_kernel_vs_clock"] = dict(zip(("skill", "ci"), block_boot_skill(df, "river", "clock", rng)))
    res["blend_vs_calc"] = dict(zip(("skill", "ci"), block_boot_skill(df, "blend", "calc", rng)))
    if "L_harcj" in df:
        s = df.dropna(subset=["L_harcj"])
        res["vs_harcj"] = dict(markets=int(s["inst"].nunique()), river=block_boot_skill(s, "river", "harcj", rng),
                               calc=block_boot_skill(s, "calc", "harcj", rng))
    h = res["headline"]
    if h["ci"][0] > 0 and min(res["halves"].values()) > 0:
        res["verdict"] = "VALIDATED (river better)"
    elif h["ci"][1] < 0:
        res["verdict"] = "CALC BETTER"
    else:
        res["verdict"] = "NULL (tie)"
    res["share_markets_river_better"] = float(np.mean([v["skill_vs_calc"] > 0 for v in per.values()]))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=1))
    df.drop(columns=[c for c in df.columns if c.startswith("L_")]).to_csv(OUT / "rows.csv", index=False, float_format="%.5f")
    print(json.dumps({k: res[k] for k in ("headline", "halves", "control_kernel_vs_clock", "blend_vs_calc", "verdict",
                                            "share_markets_river_better")}, indent=1))
    if "vs_harcj" in res:
        print("vs HARCJ", res["vs_harcj"])


if __name__ == "__main__":
    main()
