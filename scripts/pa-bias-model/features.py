"""pa-bias-model features (forge/PA_BIAS_MODEL_PREREG.md §3 + A1). Every feature is computed on the NY-close daily
table (and the M1 bars inside each NY day) and joined to the panel on the last NY day CLOSED before the London-midnight
decision, so it is point-in-time by the same construction pa-bias-baseline's future-scramble test checked.
Output: analysis/output/pa-bias-model/features.parquet (gitignored). Run: python scripts/pa-bias-model/features.py"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pa-bias-baseline"))
import pabias as pb  # noqa: E402

OUT = pb.REPO / "analysis" / "output" / "pa-bias-model"
CCY = ["aud", "cad", "chf", "eur", "gbp", "jpy", "nzd", "usd"]
FAMILIES = {
    "T": ["t_ret5", "t_ret20", "t_ret60", "t_ret120", "t_ret250", "t_ema20", "t_ema50", "t_ema100", "t_slope20", "t_slope60"],
    "Q": ["q_er20", "q_er60", "q_up20"],
    "S": ["s_pos20", "s_pos60", "s_pdbreak", "s_bo20", "s_pivots"],
    "R": ["r_rev1", "r_rev3"],
    "I": ["i_cloc", "i_london", "i_ny", "i_semivar"],
    "V": ["v_rvratio", "v_lev"],
    "X": ["x_cs20", "x_cs60"],
    "C": ["c_cvol", "c_vix"],
}
RAW_NO_Z = {"s_pdbreak", "s_bo20", "s_pivots", "x_cs20", "x_cs60"}   # already on a fixed -1..+1 scale


def rolling_tstat(y: pd.Series, n: int) -> pd.Series:
    t = pd.Series(np.arange(len(y), dtype=float), index=y.index)
    r = y.rolling(n).corr(t).clip(-0.999999, 0.999999)
    return r * np.sqrt((n - 2) / (1 - r ** 2))


def pivots_score(h: np.ndarray, l: np.ndarray, k: int = 2) -> np.ndarray:
    """+1 per higher high / higher low over the last 3 confirmed swings of each kind, -1 per lower; /4. A pivot at j
    is confirmed (usable) from day j+k on."""
    n = len(h)
    out = np.full(n, np.nan)
    sh, sl = [], []
    for t in range(n):
        j = t - k
        if j - k >= 0:
            if h[j] == h[j - k:j + k + 1].max():
                sh.append(h[j])
            if l[j] == l[j - k:j + k + 1].min():
                sl.append(l[j])
        if len(sh) >= 3 and len(sl) >= 3:
            s = np.sign(sh[-1] - sh[-2]) + np.sign(sh[-2] - sh[-3]) + np.sign(sl[-1] - sl[-2]) + np.sign(sl[-2] - sl[-3])
            out[t] = s / 4
    return out


def intraday(m1: pd.DataFrame, d: pd.DataFrame) -> pd.DataFrame:
    ny = m1.index.tz_convert("America/New_York")
    day = (ny + pd.Timedelta(hours=7)).tz_localize(None).normalize()
    lon_h = m1.index.tz_convert("Europe/London").hour
    r = np.log(m1.close).diff()
    df = pd.DataFrame({"day": day, "c": m1.close.values, "h": lon_h, "r": r.values,
                       "up2": np.where(r.values > 0, r.values ** 2, 0.0), "all2": r.values ** 2}, index=m1.index)
    g = df.groupby("day")
    semiv = g.up2.sum() / g.all2.sum().replace(0, np.nan) - 0.5

    def win(lo, hi):
        pre = df[df.h < lo].groupby("day").c.last()
        end = df[(df.h >= lo) & (df.h < hi)].groupby("day").c.last()
        return np.log(end / pre)
    out = pd.DataFrame({"i_semivar": semiv, "i_london_raw": win(7, 16), "i_ny_raw": win(13, 21)}).reindex(d.index)
    out["i_london"] = out.pop("i_london_raw") / d.sig
    out["i_ny"] = out.pop("i_ny_raw") / d.sig
    return out


def per_instrument(key: str) -> pd.DataFrame:
    m1 = pb.load_m1(key)
    d = pb.ny_daily(m1)
    lc = np.log(d.c)
    s = d.sig
    f = pd.DataFrame(index=d.index)
    for L in (5, 20, 60, 120, 250):
        f[f"t_ret{L}"] = (lc - lc.shift(L)) / (s * np.sqrt(L))
    for n in (20, 50, 100):
        f[f"t_ema{n}"] = (lc - np.log(d.c.ewm(span=n, adjust=False).mean())) / s
    f["t_slope20"] = rolling_tstat(lc, 20)
    f["t_slope60"] = rolling_tstat(lc, 60)
    path20 = d.c.diff().abs().rolling(20).sum(); path60 = d.c.diff().abs().rolling(60).sum()
    f["q_er20"] = (d.c - d.c.shift(20)) / path20
    f["q_er60"] = (d.c - d.c.shift(60)) / path60
    f["q_up20"] = (d.r > 0).rolling(20).mean() - 0.5
    for n in (20, 60):
        hi, lo = d.h.rolling(n).max(), d.l.rolling(n).min()
        f[f"s_pos{n}"] = (d.c - lo) / (hi - lo) - 0.5
    f["s_pdbreak"] = np.where(d.c > d.h.shift(1), 1.0, np.where(d.c < d.l.shift(1), -1.0, 0.0))
    f["s_bo20"] = np.where(d.c >= d.h.rolling(20).max().shift(1), 1.0, np.where(d.c <= d.l.rolling(20).min().shift(1), -1.0, 0.0))
    f["s_pivots"] = pivots_score(d.h.values, d.l.values)
    f["r_rev1"] = -d.r / s
    f["r_rev3"] = -(lc - lc.shift(3)) / (s * np.sqrt(3))
    f["i_cloc"] = d.cloc - 0.5
    f = f.join(intraday(m1, d))
    f["v_rvratio"] = d.r.rolling(5).std() / d.r.rolling(60).std()
    f["v_lev"] = d.r.rolling(60).corr(d.r.abs())
    f["ret1"] = d.r   # for the FX factor fit
    f["sig"] = s
    f["inst"] = key
    return f.reset_index(names="ny_day")


def currency_extremes(F: pd.DataFrame) -> pd.DataFrame:
    fx = F[F.inst.isin(pb.FX)]
    R = fx.pivot(index="ny_day", columns="inst", values="ret1")
    S = fx.pivot(index="ny_day", columns="inst", values="sig")
    A = np.zeros((len(pb.FX), len(CCY)))
    for i, p in enumerate(pb.FX):
        A[i, CCY.index(p[:3])] = 1; A[i, CCY.index(p[3:])] = -1
    fac = np.full((len(R), len(CCY)), np.nan)
    for t, row in enumerate(R[pb.FX].values):
        ok = ~np.isnan(row)
        if ok.sum() < 15:
            continue
        M = np.vstack([A[ok], np.ones(len(CCY))])
        fac[t] = np.linalg.lstsq(M, np.append(row[ok], 0.0), rcond=None)[0]
    fac = pd.DataFrame(fac, index=R.index, columns=CCY)
    fsig = fac.rolling(60, min_periods=40).std()
    out = []
    for L in (20, 60):
        mom = fac.rolling(L).sum() / (fsig * np.sqrt(L))
        rank = mom.rank(axis=1, ascending=False)   # 1 = strongest
        for p in pb.FX:
            b, q = rank[p[:3]], rank[p[3:]]
            v = np.where((b <= 2) & (q >= 7), 1.0, np.where((b >= 7) & (q <= 2), -1.0, 0.0))
            v = np.where(b.isna() | q.isna(), np.nan, v)
            out.append(pd.DataFrame({"ny_day": R.index, "inst": p, f"x_cs{L}": v}))
    x20 = pd.concat([o for o in out if "x_cs20" in o], ignore_index=True)
    x60 = pd.concat([o for o in out if "x_cs60" in o], ignore_index=True)
    return x20.merge(x60, on=["ny_day", "inst"], how="outer")


def context(panel: pd.DataFrame) -> pd.DataFrame:
    """c_cvol and c_vix per panel row (keyed on the London decision date)."""
    cv = pd.read_parquet(pb.REPO / "data/cvol/cme_cvol_eod.parquet")
    cv["d"] = cv.timestamp.dt.tz_localize(None).dt.normalize().astype("datetime64[ns]")
    cv["val"] = (cv.upvar - cv.dnvar) * cv.quote_orientation
    cv["inst"] = cv["product"].str.lower().replace({"xauusd": "gold"})
    cv = cv[["inst", "d", "val"]].sort_values("d")
    vix = pd.read_csv(pb.REPO / "analysis/surfaces/cboe/VIX.csv"); v3 = pd.read_csv(pb.REPO / "analysis/surfaces/cboe/VIX3M.csv")
    for x in (vix, v3):
        x["d"] = pd.to_datetime(x.DATE, format="%m/%d/%Y").astype("datetime64[ns]")
    vv = vix.merge(v3, on="d", suffixes=("", "_3m"))
    vv["slope"] = vv.CLOSE / vv.CLOSE_3m - 1
    vv = vv[["d", "slope"]].sort_values("d")
    P = panel[["inst", "date", "cls"]].copy(); P["date"] = P.date.astype("datetime64[ns]")
    # VIX of US day d usable at the London midnight after it: date D uses the last d < D
    P["d_vix"] = P.date - pd.Timedelta(days=1)
    P = pd.merge_asof(P.sort_values("d_vix"), vv.rename(columns={"d": "d_vix"}), on="d_vix", direction="backward",
                      tolerance=pd.Timedelta(days=5))
    P["c_vix"] = np.where(P.cls == "index", -P.slope, np.where(P.cls == "metal", P.slope, np.nan))
    # CVOL of settlement date d usable from the second London weekday midnight after d
    P["d_cv"] = P.date - pd.offsets.BDay(2)
    parts = []
    for inst, g in P.groupby("inst"):
        c = cv[cv.inst == inst].rename(columns={"d": "d_cv"})
        if len(c):
            g = pd.merge_asof(g.sort_values("d_cv"), c[["d_cv", "val"]], on="d_cv", direction="backward", tolerance=pd.Timedelta(days=7))
        else:
            g = g.assign(val=np.nan)
        parts.append(g)
    P = pd.concat(parts)
    return P.rename(columns={"val": "c_cvol"})[["inst", "date", "c_cvol", "c_vix"]]


def expanding_z(F: pd.DataFrame, cols) -> pd.DataFrame:
    F = F.sort_values(["inst", "date"]).copy()
    for c in cols:
        if c in RAW_NO_Z:
            continue
        g = F.groupby("inst")[c]
        m = g.transform(lambda x: x.expanding(250).mean())
        sd = g.transform(lambda x: x.expanding(250).std())
        F[c] = ((F[c] - m) / sd).clip(-3, 3)
    return F


def main():
    pb.below_normal()
    OUT.mkdir(parents=True, exist_ok=True)
    panel = pd.read_parquet(pb.REPO / "analysis/output/pa-bias-baseline/panel.parquet")
    cache = OUT / "daily_features_raw.parquet"
    if cache.exists() and "--rebuild" not in sys.argv:
        F = pd.read_parquet(cache)
    else:
        F = pd.concat([per_instrument(k) for k in pb.INSTRUMENTS], ignore_index=True)
        F.to_parquet(cache)
    X = currency_extremes(F)
    F = F.merge(X, on=["ny_day", "inst"], how="left")
    P = panel.merge(F.drop(columns=["sig", "ret1"]), on=["inst", "ny_day"], how="left")
    P = P.merge(context(panel), on=["inst", "date"], how="left")
    cols = [c for fam in FAMILIES.values() for c in fam]
    P = expanding_z(P, cols)
    P[cols] = P[cols].fillna(0.0)
    P.to_parquet(OUT / "features.parquet")
    print(P[cols].describe().T[["mean", "std", "min", "max"]].round(2).to_string())


if __name__ == "__main__":
    main()
