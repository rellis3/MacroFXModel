"""River stops (forge/RIVER_STOPS_PREREG.md): swing-book stops scaled by the Multiverse river's width vs the fixed 2.5 sigma.

    python scripts/river-stops/run.py <trades_2023_2026.json> <trades_2010_2019.json>

The trades come from the v2 swing-book replay (analysis/output/multiverse-engine/swingbook-stress/scripts/replay_trades.mjs,
TRADES=...). Writes analysis/output/river-stops/{results.json, trades.csv, pnl_*.csv}. Runs at below-normal priority.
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

OUT = ROOT / "analysis" / "output" / "river-stops"
M1 = ROOT / "data" / "m1_bidask"
LIB = {"XAUUSD": "GOLD"}                                  # replay asset -> library / M1 name
M1F = {"GOLD": "gold"}
COST_SIGMA = 0.03
CLAMP = (0.5, 2.0)
PRIMARY = ("2023-01-02", "2026-08-21")
SECONDARY = ("2016-11-07", "2019-12-31")
SEED = 20261212
BLOCK = 20
B = 4000


def hold_of(t: dict) -> int:
    if t["confidence"] == "LOW":
        return 5
    return 3 if t["cls"] == "FX" else 20


def dnum(d: str) -> int:
    return int(np.datetime64(d, "D").astype(np.int64))


def dstr(n) -> str:
    return str(np.datetime64(int(n), "D"))


def m1_london(inst: str) -> pd.DataFrame:
    df = pd.read_parquet(M1 / f"{M1F.get(inst, inst.lower())}_m1.parquet", columns=["time", "open", "high", "low", "close"]).dropna()
    t = pd.to_datetime(df["time"])
    t = t.dt.tz_localize("UTC") if t.dt.tz is None else t.dt.tz_convert("UTC")
    if t.min().year < 2000:
        raise SystemExit(f"{inst}: timestamps before 2000 (data-rules 'Never')")
    df = df.assign(t=t.values).sort_values("t").reset_index(drop=True)
    lt = t.dt.tz_convert("Europe/London")
    day = lt.dt.tz_localize(None).values.astype("datetime64[D]")       # vectorised (strftime on tz-aware is per row)
    df["lday"] = day.astype(np.int64)                                 # whole days since 1970: fast search (pandas 3 strings are slow)
    df["wd"] = ((day.astype(np.int64) + 3) % 7).astype(np.int8)        # 1970-01-01 was a Thursday (weekday 3)
    return df


def ratio_for(libq: dict, lib: dict, date: str) -> float | None:
    """River / clock median remaining range at London 00:00 (k = 0), library days strictly before `date`."""
    j = np.searchsorted(lib["dates"], date)
    if j >= len(lib["dates"]) or lib["dates"][j] != date or j < 60:
        return None
    idx = np.arange(j)
    today = dict(volmom=float(lib["volmom"][j]), tag=int(lib["tag"][j]), wd=int(lib["wd"][j]), date=date, range=0.0, rv=0.0)
    f = C.futures(libq, idx, 0)
    out = []
    for clock in (False, True):
        w1 = C.weights(libq, idx, today, 0, clock=clock)
        out.append(C.wquantile(f["range"], np.concatenate([w1, w1]), 0.5))
    return float(out[0] / out[1]) if out[1] > 0 and np.isfinite(out[0]) else None


def simulate(df: pd.DataFrame, sessions: list[str], t: dict, stop_pct: float) -> dict | None:
    """One trade on M1 mid bars: entry at the first bar of the entry date (London), exit at the stop or at the first bar of the
    session after the hold. Returns exit price, why, R before cost."""
    try:
        i0 = sessions.index(t["entryDate"])
    except ValueError:
        return None
    h = hold_of(t)
    if i0 + h >= len(sessions):
        return None
    d0, d1 = sessions[i0], sessions[i0 + h]
    ld = df["lday"].values
    a = np.searchsorted(ld, dnum(d0), side="left")
    b = np.searchsorted(ld, dnum(d1), side="left")
    if a >= len(df) or b >= len(df) or ld[a] != dnum(d0):
        return None
    entry = float(df["open"].values[a])
    side = 1 if t["side"] == "LONG" else -1
    stop = entry * (1 - side * stop_pct / 100)
    o, hi, lo = df["open"].values[a:b], df["high"].values[a:b], df["low"].values[a:b]
    hit = np.flatnonzero(lo <= stop) if side > 0 else np.flatnonzero(hi >= stop)
    if len(hit):
        k = hit[0]
        px = min(o[k], stop) if side > 0 else max(o[k], stop)       # opened through the stop: filled at the open
        why = "stop"
    else:
        px = float(df["open"].values[b]); why = "hold"
    r = side * (px / entry - 1) * 100 / stop_pct
    return dict(exit=px, why=why, r=r, entry=entry, exitDate=d1 if why == "hold" else dstr(ld[a + hit[0]]))


def block_boot(dates: np.ndarray, vals: np.ndarray, rng) -> tuple[float, float, float]:
    """Mean of vals with a 95% CI from a date-block bootstrap (blocks of BLOCK distinct entry dates)."""
    ud = np.unique(dates); n = len(ud); pos = {d: i for i, d in enumerate(ud)}
    grp = [[] for _ in range(n)]
    for i, d in enumerate(dates):
        grp[pos[d]].append(i)
    est = float(vals.mean()); boots = []
    nb = int(np.ceil(n / BLOCK))
    for _ in range(B):
        s = rng.integers(0, max(n - BLOCK + 1, 1), nb)
        ii = [k for x in s for g in grp[x:x + BLOCK] for k in g]
        boots.append(vals[ii].mean())
    return est, float(np.quantile(boots, 0.025)), float(np.quantile(boots, 0.975))


def run(trades: list[dict], window: tuple[str, str], tag: str, rng) -> dict:
    rows, drop = [], {"no_m1_or_lib": 0, "no_session": 0, "no_ratio": 0}
    libs, m1 = {}, {}
    for t in trades:
        if t["watch"] or not (window[0] <= t["entryDate"] <= window[1]):
            continue
        inst = LIB.get(t["asset"], t["asset"])
        p = C.LIB_DIR / f"{inst}.npz"
        mf = M1 / f"{M1F.get(inst, inst.lower())}_m1.parquet"
        if not (p.exists() and mf.exists()):
            drop["no_m1_or_lib"] += 1; continue
        if inst not in libs:
            lib = C.load_library(p); libs[inst] = (lib, C.quantised(lib))
            df = m1_london(inst); m1[inst] = (df, [dstr(x) for x in np.unique(df["lday"].values[df["wd"].values < 5])])
        lib, libq = libs[inst]; df, sess = m1[inst]
        ratio = ratio_for(libq, lib, t["entryDate"])
        if ratio is None:
            drop["no_ratio"] += 1; continue
        rc = float(np.clip(ratio, *CLAMP))
        base = simulate(df, sess, t, t["stopPct"])
        river = simulate(df, sess, t, t["stopPct"] * rc)
        ctrl = simulate(df, sess, t, t["stopPct"] * 1.0)
        if base is None or river is None:
            drop["no_session"] += 1; continue
        assert ctrl == base, "control: ratio 1 must reproduce the base arm"
        costb = COST_SIGMA * t["sigmaPct"] / t["stopPct"]; costr = COST_SIGMA * t["sigmaPct"] / (t["stopPct"] * rc)
        rows.append(dict(inst=inst, entryDate=t["entryDate"], side=t["side"], cls=t["cls"], conf=t["confidence"], riskPct=t["riskPct"],
                         ratio=ratio, ratioUsed=rc, clamped=ratio != rc, replayWhy=t["exitWhy"], replayR=t["pnlPct"] / t["stopPct"],
                         baseWhy=base["why"], baseR=base["r"] - costb, baseExit=base["exitDate"],
                         riverWhy=river["why"], riverR=river["r"] - costr, riverExit=river["exitDate"]))
    d = pd.DataFrame(rows)
    if d.empty:
        return dict(window=window, n=0, drop=drop)
    dates = d["entryDate"].values
    so_b = (d["baseWhy"] == "stop").astype(float).values; so_r = (d["riverWhy"] == "stop").astype(float).values
    stop_diff = block_boot(dates, so_r - so_b, rng)
    r_diff = block_boot(dates, (d["riverR"] - d["baseR"]).values, rng)
    days = pd.bdate_range(window[0], window[1]).strftime("%Y-%m-%d")
    pnl = {}
    for arm, ex in (("base", "baseExit"), ("river", "riverExit")):
        s = (d["riskPct"] * d[f"{arm}R"]).groupby(d[ex]).sum()
        p = pd.Series(0.0, index=days).add(s, fill_value=0.0).loc[days]
        pnl[arm] = p
        OUT.mkdir(parents=True, exist_ok=True)
        p.rename("pnl").rename_axis("date").to_csv(OUT / f"pnl_{tag}_{arm}.csv")
    terc = pd.qcut(d["ratio"], 3, labels=["narrow", "middle", "wide"]).rename("tercile")
    by_t = d.groupby(terc, observed=True).agg(n=("ratio", "size"), ratio=("ratio", "mean"), baseStop=("baseWhy", lambda x: (x == "stop").mean()),
                                              riverStop=("riverWhy", lambda x: (x == "stop").mean()), baseR=("baseR", "mean"), riverR=("riverR", "mean"))
    eq = {arm: dict(total=float(pnl[arm].sum()), maxDD=float((pnl[arm].cumsum() - pnl[arm].cumsum().cummax()).min())) for arm in pnl}
    d.to_csv(OUT / f"trades_{tag}.csv", index=False)
    return dict(window=window, n=len(d), drop=drop, nInst=d["inst"].nunique(), clampShare=float(d["clamped"].mean()),
                ratio=dict(median=float(d["ratio"].median()), p10=float(d["ratio"].quantile(0.1)), p90=float(d["ratio"].quantile(0.9))),
                stopRate=dict(base=float(so_b.mean()), river=float(so_r.mean()), diff=stop_diff[0], ci=list(stop_diff[1:])),
                meanR=dict(base=float(d["baseR"].mean()), river=float(d["riverR"].mean()), diff=r_diff[0], ci=list(r_diff[1:])),
                audit=dict(replayStopRate=float((d["replayWhy"] == "stop").mean()), replayMeanR=float(d["replayR"].mean()),
                           baseVsReplayWhyAgree=float((d["baseWhy"] == d["replayWhy"]).mean()), nan=int(d[["baseR", "riverR", "ratio"]].isna().sum().sum())),
                byRatioTercile=json.loads(by_t.reset_index().to_json(orient="records")), equity=eq)


def main() -> None:
    rng = np.random.default_rng(SEED)
    prim = json.loads(Path(sys.argv[1]).read_text()); sec = json.loads(Path(sys.argv[2]).read_text())
    out = dict(seed=SEED, cost_sigma=COST_SIGMA, clamp=CLAMP, primary=run(prim, PRIMARY, "primary", rng), secondary=run(sec, SECONDARY, "secondary", rng))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(out, indent=1))
    for k in ("primary", "secondary"):
        r = out[k]
        if not r.get("n"):
            print(k, "no trades", r.get("drop")); continue
        print(f"{k}: n={r['n']} insts={r['nInst']} clamp={r['clampShare']:.2f} ratio med {r['ratio']['median']:.2f} [{r['ratio']['p10']:.2f},{r['ratio']['p90']:.2f}]")
        print(f"  stop-out base {r['stopRate']['base']:.3f} river {r['stopRate']['river']:.3f} diff {r['stopRate']['diff']:+.3f} CI {r['stopRate']['ci']}")
        print(f"  mean R base {r['meanR']['base']:+.3f} river {r['meanR']['river']:+.3f} diff {r['meanR']['diff']:+.3f} CI {r['meanR']['ci']}")
        print(f"  audit {r['audit']}  drop {r['drop']}  equity {r['equity']}")


if __name__ == "__main__":
    main()
