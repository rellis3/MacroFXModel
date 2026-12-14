"""release-book step 2: measure every release print on every relevant market (forge/RELEASE_BOOK_PREREG.md §3).

    python scripts/release-book/measure.py

Reads analysis/output/release-book/releases.parquet (prep.py) and the M1 caches READ-ONLY.
Writes analysis/output/release-book/rows.parquet        (real prints x markets)
       analysis/output/release-book/placebo_rows.parquet (5 placebo replicates x prints x markets)
Seed 20261214 (+k per placebo replicate). Run at below-normal priority.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

HERE = Path(__file__).resolve().parents[2]
OUT = HERE / "analysis" / "output" / "release-book"
M1_ROOT = HERE / "VolRangeForecaster" / "data" / "m1"
SEED = 20261214
N_PLACEBO = 5
START = pd.Timestamp("2016-01-05", tz="UTC")
END = pd.Timestamp("2025-04-08", tz="UTC")
TOL = 10            # minutes: a price must exist within this of the asked minute
LON = "Europe/London"

ECON_CCY = {"US": "USD", "EU": "EUR", "GB": "GBP", "JP": "JPY", "AU": "AUD", "NZ": "NZD", "CA": "CAD", "CH": "CHF"}
REL = {
    "USD": ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF", "GOLD", "NQ", "SPX500", "US30", "US2000"],
    "EUR": ["EURUSD", "EURGBP", "EURJPY", "EURAUD", "EURNZD", "EURCAD", "EURCHF", "DE30"],
    "GBP": ["GBPUSD", "EURGBP", "GBPJPY", "GBPAUD", "GBPNZD", "GBPCAD", "GBPCHF", "UK100"],
    "JPY": ["USDJPY", "EURJPY", "GBPJPY", "AUDJPY", "NZDJPY", "CADJPY", "CHFJPY"],
    "AUD": ["AUDUSD", "EURAUD", "GBPAUD", "AUDJPY", "AUDNZD", "AUDCAD", "AUDCHF"],
    "NZD": ["NZDUSD", "EURNZD", "GBPNZD", "NZDJPY", "AUDNZD", "NZDCAD"],
    "CAD": ["USDCAD", "EURCAD", "GBPCAD", "CADJPY", "AUDCAD", "NZDCAD", "CADCHF"],
    "CHF": ["USDCHF", "EURCHF", "GBPCHF", "CHFJPY", "AUDCHF", "CADCHF"],
}
NON_FX_CCY = {"GOLD": {"USD"}, "NQ": {"USD"}, "SPX500": {"USD"}, "US30": {"USD"}, "US2000": {"USD"},
              "DE30": {"EUR"}, "UK100": {"GBP"}}


def inst_ccys(inst: str) -> set:
    return NON_FX_CCY.get(inst) or {inst[:3], inst[3:]}


def inst_file(inst: str) -> Path:
    return M1_ROOT / f"{inst.lower()}_m1.parquet"


class Px:
    def __init__(self, inst: str):
        df = pd.read_parquet(inst_file(inst), columns=["close"])
        df = df[~df.index.duplicated()].sort_index()
        df = df[(df.index >= START - pd.Timedelta(days=70)) & (df.index < END + pd.Timedelta(days=70))]
        self.t = (df.index.asi8 // 60_000_000_000).astype(np.int64)   # bar OPEN minute
        self.c = df["close"].to_numpy(float)

    def last_close(self, T: np.ndarray) -> np.ndarray:
        """close of the last bar whose open minute is < T (it closes at or before T), within TOL; else NaN."""
        T = np.asarray(T, dtype=np.int64)
        i = np.searchsorted(self.t, T, side="left") - 1
        ok = (i >= 0) & (T > 0)
        ic = np.clip(i, 0, len(self.t) - 1)
        ok &= (T - self.t[ic]) <= TOL
        return np.where(ok, self.c[ic], np.nan)

    def move_bp(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        pa, pb = self.last_close(a), self.last_close(b)
        return np.log(pb / pa) * 1e4


def minutes(ts: pd.Series | pd.DatetimeIndex) -> np.ndarray:
    return (pd.DatetimeIndex(ts).asi8 // 60_000_000_000).astype(np.int64)


def london_wall_to_min(naive_local: pd.DatetimeIndex) -> np.ndarray:
    loc = naive_local.tz_localize(LON, nonexistent="shift_forward", ambiguous=True)
    return minutes(loc.tz_convert("UTC"))


def near_any(sorted_mins: np.ndarray, T: np.ndarray, before: int, after: int) -> np.ndarray:
    """True where some release minute r satisfies T - before <= r <= T + after."""
    lo = np.searchsorted(sorted_mins, T - before, side="left")
    hi = np.searchsorted(sorted_mins, T + after, side="right")
    return hi > lo


def close21_min(t0: pd.DatetimeIndex) -> np.ndarray:
    lt = t0.tz_convert(LON)
    day = lt.tz_localize(None).normalize()
    c21 = london_wall_to_min(day + pd.Timedelta(hours=21))
    late = (lt.hour * 60 + lt.minute) >= 20 * 60 + 30
    return np.where(late, -1, c21)


def baseline(px: Px, t0: pd.DatetimeIndex, excl: np.ndarray) -> np.ndarray:
    """median |30-min move| at the same London wall clock on the previous weekdays (up to 40 back), first 20 that have
    no high/medium release of the market's currencies within +-30 min; needs >= 10."""
    naive = t0.tz_convert(LON).tz_localize(None)
    E = len(t0)
    vals = np.full((E, 40), np.nan)
    for k in range(1, 41):
        d = naive - pd.Timedelta(days=k)
        a = london_wall_to_min(d)
        wk = np.asarray(d.dayofweek < 5)
        bad = near_any(excl, a, 30, 30)
        m = np.abs(px.move_bp(a, a + 30))
        m[~wk | bad] = np.nan
        vals[:, k - 1] = m
    out = np.full(E, np.nan)
    for e in range(E):
        v = vals[e][np.isfinite(vals[e]) & (vals[e] > 0)][:20]
        if len(v) >= 10:
            out[e] = np.median(v)
    return out


def load_releases() -> pd.DataFrame:
    r = pd.read_parquet(OUT / "releases.parquet")
    r["t0"] = pd.to_datetime(r["t0"], utc=True).dt.floor("min")
    r = r[(r["t0"] >= START) & (r["t0"] < END)].copy()
    r["country"] = r["econ"]
    r["ccy"] = r["econ"].map(ECON_CCY)
    r["sign"] = np.where(r["f"].isna(), 0, np.sign(r["a"] - r["f"]))      # +1 beat, -1 miss, 0 in-line / no forecast
    r["has_f"] = r["f"].notna()
    r = r.reset_index(drop=True)
    r["pid"] = np.arange(len(r))
    return r


def placebo_times(r: pd.DataFrame, all_rel: np.ndarray, ref: Px, rep: int) -> np.ndarray:
    rng = np.random.default_rng(SEED + rep)
    lt = r["t0"].dt.tz_convert(LON).dt.tz_localize(None).dt.normalize()
    out = np.full(len(r), -1, np.int64)
    todo = np.arange(len(r))
    grid = np.arange(60, 20 * 60 + 30, 5)          # 01:00 .. 20:25 London
    for _ in range(50):
        if not len(todo):
            break
        wk = rng.integers(1, 9, len(todo)) * rng.choice([-1, 1], len(todo))
        clk = rng.choice(grid, len(todo))
        naive = pd.DatetimeIndex(lt.iloc[todo].to_numpy()) + pd.to_timedelta(wk * 7, unit="D") + pd.to_timedelta(clk, unit="m")
        T = london_wall_to_min(naive)
        ok = ~near_any(all_rel, T, 60, 60)
        ok &= np.isfinite(ref.move_bp(T, T + 30))
        out[todo[ok]] = T[ok]
        todo = todo[~ok]
    return out


def main() -> None:
    r = load_releases()
    log = {"prints": int(len(r)), "with_forecast": int(r["has_f"].sum()),
           "beats": int((r["sign"] > 0).sum()), "misses": int((r["sign"] < 0).sum()),
           "inline": int(((r["sign"] == 0) & r["has_f"]).sum())}
    # release minutes for exclusions
    hm = r[r["impact"].isin(["high", "medium"])]
    hm_by_ccy = {c: np.sort(np.unique(minutes(g["t0"]))) for c, g in hm.groupby("ccy")}
    all_rel = np.sort(np.unique(minutes(r["t0"])))
    ref = Px("EURUSD")
    plac = {k: placebo_times(r, all_rel, ref, k) for k in range(N_PLACEBO)}
    log["placebo_untimed"] = {k: int((v < 0).sum()) for k, v in plac.items()}

    insts = sorted({i for v in REL.values() for i in v})
    rows, prow = [], []
    for inst in insts:
        if not inst_file(inst).exists():
            log.setdefault("missing_m1", []).append(inst)
            continue
        px = Px(inst)
        ccys = inst_ccys(inst)
        sub = r[r["ccy"].isin(ccys)]
        t0 = pd.DatetimeIndex(sub["t0"])
        T = minutes(t0)
        excl = np.sort(np.concatenate([hm_by_ccy.get(c, np.array([], np.int64)) for c in ccys]))
        m30 = px.move_bp(T, T + 30)
        h4 = px.move_bp(T, T + 240)
        c21 = close21_min(t0)
        cl = np.where(c21 > T + 30, px.move_bp(T, np.maximum(c21, 0)), np.nan)
        base = baseline(px, t0, excl)
        rows.append(pd.DataFrame({
            "pid": sub["pid"].to_numpy(), "country": sub["country"].to_numpy(), "event": sub["Event"].to_numpy(),
            "impact": sub["impact"].to_numpy(), "t0": t0, "instrument": inst, "sign": sub["sign"].to_numpy(),
            "m30": m30, "h4": h4, "close": cl, "base30": base, "time_src": sub["time_src"].to_numpy()}))
        for k, pt in plac.items():
            P = pt[sub["pid"].to_numpy()]
            pm = np.where(P > 0, px.move_bp(np.maximum(P, 0), np.maximum(P, 0) + 30), np.nan)
            prow.append(pd.DataFrame({"rep": k, "pid": sub["pid"].to_numpy(), "country": sub["country"].to_numpy(),
                                      "event": sub["Event"].to_numpy(), "instrument": inst,
                                      "sign": sub["sign"].to_numpy(), "tp": P, "m30": pm}))
        print(inst, len(sub), "measured", int(np.isfinite(m30).sum()), "base", int(np.isfinite(base).sum()), flush=True)
    df = pd.concat(rows, ignore_index=True)
    pdf = pd.concat(prow, ignore_index=True)
    df.to_parquet(OUT / "rows.parquet", index=False)
    pdf.to_parquet(OUT / "placebo_rows.parquet", index=False)
    log["rows"] = int(len(df))
    log["rows_m30_measured"] = int(np.isfinite(df["m30"]).sum())
    log["rows_base_measured"] = int(np.isfinite(df["base30"]).sum())
    (OUT / "measure_log.json").write_text(json.dumps(log, indent=2, default=str))
    print(json.dumps(log, indent=2, default=str))


if __name__ == "__main__":
    sys.exit(main())
