"""Variance risk premium (forge/VARIANCE_PREMIUM_PREREG.md): direction from width (Q1) and harvesting (Q2).

    python scripts/variance-premium/run.py

Fetches FRED (VIXCLS, VXNCLS, GVZCLS, DTB3) and Yahoo daily OHLC (^GSPC, ^NDX, GC=F) into
analysis/output/variance-premium/data/ (cached), reads our M1 SPX500 cache for the M1 forecast, and writes
analysis/output/variance-premium/results.json. Power check first. Below-normal priority.
"""
from __future__ import annotations

import io
import json
import time
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis" / "output" / "variance-premium"
DATA = OUT / "data"
SEED, B, BLOCK_M = 20261212, 2000, 12
H3, H1, M = 63, 21, 21                       # 3-month and 1-month return horizons, 21-day variance window (trading days)
TRAIN_YEARS = 6
HEAD = ("2008-01-01", "2026-11-30")
HALVES = (("2008-01-01", "2016-12-31"), ("2017-01-01", "2026-11-30"))
UA = {"User-Agent": "Mozilla/5.0"}


# ── data ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def _get(url: str) -> bytes:
    for k in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except Exception:
            if k == 2:
                raise
            time.sleep(3)


def fred(sid: str) -> pd.Series:
    p = DATA / f"fred_{sid}.csv"
    if not p.exists():
        DATA.mkdir(parents=True, exist_ok=True)
        p.write_bytes(_get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}"))
    df = pd.read_csv(p)
    df.columns = ["date", "v"]
    df["v"] = pd.to_numeric(df["v"], errors="coerce")
    return df.dropna().set_index(pd.to_datetime(df.dropna()["date"]))["v"]


def yahoo(sym: str) -> pd.DataFrame:
    p = DATA / f"yahoo_{sym.replace('^', '').replace('=', '')}.json"
    if not p.exists():
        DATA.mkdir(parents=True, exist_ok=True)
        q = urllib.request.quote(sym)
        p.write_bytes(_get(f"https://query1.finance.yahoo.com/v8/finance/chart/{q}?period1=0&period2={int(time.time())}&interval=1d"))
    j = json.loads(p.read_text())["chart"]["result"][0]
    q = j["indicators"]["quote"][0]
    df = pd.DataFrame({"o": q["open"], "h": q["high"], "l": q["low"], "c": q["close"]},
                      index=pd.to_datetime(j["timestamp"], unit="s").normalize())
    df = df[~df.index.duplicated(keep="last")].dropna(subset=["c"])
    return df[df["c"] > 0]


def m1_daily_rv(stem: str) -> pd.Series:
    """Daily (UTC day) realised variance from 5-minute log returns of our M1 cache, overnight included."""
    p = DATA / f"m1rv_{stem}.csv"
    if p.exists():
        s = pd.read_csv(p, index_col=0, parse_dates=True).iloc[:, 0]
        return s
    df = pd.read_parquet(ROOT / "VolRangeForecaster" / "data" / "m1" / f"{stem}_m1.parquet", columns=["close"])
    c5 = df["close"].resample("5min").last().dropna()
    r = np.log(c5).diff().dropna()
    rv = (r ** 2).groupby(r.index.tz_convert("UTC").normalize().tz_localize(None)).sum()
    rv = rv[rv > 0]
    rv.to_csv(p)
    return rv


# ── the panel ────────────────────────────────────────────────────────────────────────────────────────────────────
def panel(px: pd.DataFrame, iv: pd.Series, rvx: pd.Series | None = None) -> pd.DataFrame:
    """Daily rows: close, implied variance (annualised, decimal^2), daily variance proxy for the HAR, realised variance to
    come RV(t, t+21) annualised (squared close-to-close log returns: what a variance swap pays), past 21-day RV."""
    d = px.join(iv.rename("iv"), how="inner").dropna(subset=["c", "iv"])
    r = np.log(d["c"]).diff()
    d["r2"] = r ** 2
    if rvx is None:                                    # Parkinson range + overnight gap: a cleaner daily variance than r^2
        ok = (d["h"] > 0) & (d["l"] > 0) & (d["h"] >= d["l"])
        park = np.where(ok, np.log(d["h"] / d["l"]) ** 2 / (4 * np.log(2)), np.nan)
        gap = np.log(d["o"] / d["c"].shift(1)) ** 2
        d["dv"] = pd.Series(park, index=d.index) + gap.where(d["o"] > 0)
        d["dv"] = d["dv"].where(d["dv"] > 0, d["r2"])
    else:
        d = d.join(rvx.rename("dv"), how="inner")
    d["ivar"] = (d["iv"] / 100) ** 2
    fwd = d["r2"][::-1].rolling(M, min_periods=M).sum()[::-1].shift(-1)          # sum over t+1 .. t+21
    d["rv_fwd"] = fwd * 252 / M
    d["rv_past"] = d["r2"].rolling(M, min_periods=M).sum() * 252 / M
    d["lc"] = np.log(d["c"])
    return d.dropna(subset=["dv"])


def har_forecast(d: pd.DataFrame) -> pd.Series:
    """HAR on log variance (Corsi 2009): log RV(t,t+21) on log of the daily proxy's 1, 5 and 22-day means, refit at each
    month end on an expanding window, using only rows whose 21-day target is complete by the fit date. Point in time."""
    x = pd.DataFrame({"d": np.log(d["dv"]), "w": np.log(d["dv"].rolling(5).mean()), "m": np.log(d["dv"].rolling(22).mean())},
                     index=d.index)
    y = np.log(d["rv_fwd"] * M / 252)                                            # log of the 21-day sum
    pos = np.arange(len(d))
    month_end = d.index.to_series().groupby(d.index.to_period("M")).max().values
    fc = pd.Series(np.nan, index=d.index)
    starts = d.index[0] + pd.DateOffset(years=3)
    fits = sorted(m for m in month_end if m >= starts)
    nxt = {fits[i]: (fits[i + 1] if i + 1 < len(fits) else d.index[-1] + pd.Timedelta(days=1)) for i in range(len(fits))}
    for f in fits:
        i_f = d.index.get_loc(f)
        train = (pos + M <= i_f) & x.notna().all(1).values & np.isfinite(y.values)  # target window ends by the fit date
        if train.sum() < 500:
            continue
        X = np.c_[np.ones(train.sum()), x.values[train]]
        beta, *_ = np.linalg.lstsq(X, y.values[train], rcond=None)
        s2 = np.var(y.values[train] - X @ beta)
        apply = (d.index >= f) & (d.index < nxt[f]) & x.notna().all(1).values
        Xa = np.c_[np.ones(apply.sum()), x.values[apply]]
        fc[apply] = np.exp(Xa @ beta + s2 / 2) * 252 / M                          # annualised, log-normal bias corrected
    return fc


def monthly(d: pd.DataFrame, fc: pd.Series, h: int, rf: pd.Series) -> pd.DataFrame:
    """Month-end rows: VRP (forecast and simple), the excess log return over the next h trading days."""
    d = d.assign(fc=fc)
    me = d.index.to_series().groupby(d.index.to_period("M")).max().values
    i = np.array([d.index.get_loc(t) for t in me])
    ok = i + h < len(d)
    rows = pd.DataFrame(index=pd.DatetimeIndex(me))
    rows["vrp"] = (d["ivar"] - d["fc"]).values[i]
    rows["vrp_simple"] = (d["ivar"] - d["rv_past"]).values[i]
    ret = np.full(len(i), np.nan)
    ret[ok] = d["lc"].values[i[ok] + h] - d["lc"].values[i[ok]]
    rfm = rf.reindex(d.index, method="ffill").values[i] / 100 * h / 252
    rows["y"] = ret - np.nan_to_num(rfm)
    rows["pos"] = i
    return rows


# ── Q1 scoring ───────────────────────────────────────────────────────────────────────────────────────────────────
def oos(rows: pd.DataFrame, col: str, h: int, start_train: pd.Timestamp) -> pd.DataFrame:
    """Recursive OOS forecasts: at month t fit y on col using months whose return window has closed (pos + h <= pos_t)."""
    out = []
    for t, r in rows.iterrows():
        if t < start_train + pd.DateOffset(years=TRAIN_YEARS) or not np.isfinite(r[col]):
            continue
        tr = rows[(rows["pos"] + h <= r["pos"]) & rows[col].notna() & rows["y"].notna()]
        if len(tr) < 36:
            continue
        b = np.polyfit(tr[col].values, tr["y"].values, 1)
        out.append(dict(date=t, y=r["y"], f=np.polyval(b, r[col]), bench=tr["y"].mean(), slope=b[0]))
    return pd.DataFrame(out).set_index("date").dropna()


def r2_ci(o: pd.DataFrame, rng, block=BLOCK_M) -> tuple[float, list[float]]:
    e1 = (o["y"] - o["f"]).values ** 2; e0 = (o["y"] - o["bench"]).values ** 2
    est = 1 - e1.sum() / e0.sum(); n = len(o); nb = int(np.ceil(n / block)); bs = []
    for _ in range(B):
        s = rng.integers(0, n - block + 1, nb); ii = np.concatenate([np.arange(k, k + block) for k in s])[:n]
        bs.append(1 - e1[ii].sum() / e0[ii].sum())
    return float(est), [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]


def q1(rows, col, h, start_train, rng, window=HEAD) -> dict:
    o = oos(rows, col, h, start_train)
    o = o[(o.index >= window[0]) & (o.index <= window[1])]
    if len(o) < 24:
        return dict(n=int(len(o)), note="too few months")
    r2, ci = r2_ci(o, rng)
    halves = {}
    for a, b_ in HALVES:
        s = rows[(rows.index >= a) & (rows.index <= b_)].dropna(subset=[col, "y"])
        halves[f"{a[:4]}-{b_[:4]}"] = float(np.polyfit(s[col], s["y"], 1)[0]) if len(s) > 24 else None
    return dict(n=int(len(o)), oos_r2=r2, ci=ci, slope_halves=halves, last_slope=float(o["slope"].iloc[-1]),
                window=list(window))


def placebo(rows, col, h, start_train, rng, n=200) -> float:
    vals = []
    for _ in range(n):
        p = rows.copy(); m = p[col].notna(); p.loc[m, col] = rng.permutation(p.loc[m, col].values)
        o = oos(p, col, h, start_train); o = o[(o.index >= HEAD[0]) & (o.index <= HEAD[1])]
        vals.append(1 - ((o["y"] - o["f"]) ** 2).sum() / ((o["y"] - o["bench"]) ** 2).sum())
    return float(np.mean(vals))


def power(rows, col, h, start_train, rng, target_r2, n_sim=300) -> float:
    """Simulated returns at a known population R2, using the real VRP series and its timing; share of runs where the
    registered test passes (OOS R2 CI above 0)."""
    base = rows.dropna(subset=[col]).copy()
    x = (base[col] - base[col].mean()) / base[col].std()
    sd_m = rows["y"].std() / np.sqrt(h / 21)                                      # monthly sd implied by the h-day returns
    passes = 0
    for _ in range(n_sim):
        # monthly shocks, overlapping h-month sums; signal = b * x with population R2 = target_r2 on the h-month return
        k = h // 21
        eps = rng.normal(0, sd_m, len(base) + k)
        noise = np.convolve(eps, np.ones(k), "valid")[1:len(base) + 1]
        sig_sd = np.sqrt(target_r2 / (1 - target_r2)) * noise.std()
        sim = base.copy(); sim["y"] = sig_sd * x.values + noise
        o = oos(sim, col, h, start_train); o = o[(o.index >= HEAD[0]) & (o.index <= HEAD[1])]
        if len(o) < 24:
            continue
        r2, ci = r2_ci(o, rng)
        passes += ci[0] > 0
    return passes / n_sim


# ── Q2 harvesting ────────────────────────────────────────────────────────────────────────────────────────────────
def q2(d: pd.DataFrame, fc: pd.Series, rng, window) -> dict:
    d = d.assign(fc=fc)
    me = d.index.to_series().groupby(d.index.to_period("M")).max()
    me = me[(me >= window[0]) & (me <= window[1])].values
    r = d.loc[me, ["ivar", "rv_fwd", "fc", "iv"]].dropna()
    vrp = r["ivar"] - r["fc"]
    cost_strike = ((r["iv"] - 1).clip(lower=0) / 100) ** 2                        # 1 vol point off the strike
    pnl = (cost_strike - r["rv_fwd"]) * 1e4                                       # short variance, variance points (vol^2)
    hist = (d["ivar"] - d["fc"]).dropna()
    med = pd.Series({t: hist[hist.index <= t].median() for t in r.index})
    meanabs = pd.Series({t: hist[hist.index <= t].abs().mean() for t in r.index})
    arms = {"always": pnl, "above_median": pnl.where(vrp > med, 0.0),
            "scaled": pnl * (vrp / meanabs).clip(0, 2)}
    sh = lambda s: float(s.mean() / s.std() * np.sqrt(12)) if s.std() > 0 else 0.0
    out = {}
    n = len(pnl); nb = int(np.ceil(n / BLOCK_M))
    for k, s in arms.items():
        out[k] = dict(sharpe=sh(s), mean=float(s.mean()), worst=float(s.min()), worst_month=str(s.idxmin().date()),
                      months_in=int((s != 0).sum()))
        if k != "always":
            bs = []
            for _ in range(B):
                st = rng.integers(0, n - BLOCK_M + 1, nb); ii = np.concatenate([np.arange(j, j + BLOCK_M) for j in st])[:n]
                bs.append(sh(s.iloc[ii]) - sh(pnl.iloc[ii]))
            out[k]["sharpe_diff"] = sh(s) - sh(pnl)
            out[k]["ci"] = [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]
            out[k]["beats_always"] = bool(out[k]["ci"][0] > 0 and out[k]["worst"] >= out["always"]["worst"])
    worst5 = pnl.nsmallest(5)
    out["crash_months"] = {str(t.date()): float(v) for t, v in worst5.items()}
    out["n_months"] = n; out["window"] = [str(window[0]), str(window[1])]
    return out


def holm(ps: dict) -> dict:
    items = sorted(ps.items(), key=lambda kv: kv[1]); m = len(items); out = {}; run = 0.0
    for k, (name, p) in enumerate(items):
        run = max(run, min(1.0, (m - k) * p)); out[name] = run
    return out


def boot_p(o: pd.DataFrame, rng) -> float:
    """One-sided p for OOS R2 > 0: share of bootstrap R2 <= 0."""
    e1 = (o["y"] - o["f"]).values ** 2; e0 = (o["y"] - o["bench"]).values ** 2
    n = len(o); nb = int(np.ceil(n / BLOCK_M)); c = 0
    for _ in range(B):
        s = rng.integers(0, n - BLOCK_M + 1, nb); ii = np.concatenate([np.arange(k, k + BLOCK_M) for k in s])[:n]
        c += (1 - e1[ii].sum() / e0[ii].sum()) <= 0
    return c / B


def main() -> None:
    rng = np.random.default_rng(SEED)
    rf = fred("DTB3")
    spx = panel(yahoo("^GSPC"), fred("VIXCLS"))
    fc_spx = har_forecast(spx)
    res = dict(prereg="forge/VARIANCE_PREMIUM_PREREG.md", seed=SEED,
               data=dict(spx=[str(spx.index[0].date()), str(spx.index[-1].date())]))
    # HAR sanity: forecast vs realised (log), point in time
    ok = fc_spx.notna() & spx["rv_fwd"].notna()
    res["har_check"] = dict(corr_log=float(np.corrcoef(np.log(fc_spx[ok]), np.log(spx["rv_fwd"][ok]))[0, 1]),
                            mean_ratio=float((spx["rv_fwd"][ok] / fc_spx[ok]).median()),
                            vrp_mean_volpts=float(((spx["ivar"] - fc_spx)[ok]).mean() * 1e4))
    print("HAR check", res["har_check"], flush=True)
    rows3 = monthly(spx, fc_spx, H3, rf)
    st = rows3.dropna(subset=["vrp"]).index[0]
    # power first
    res["power"] = {f"r2_{int(t * 100)}pct": power(rows3, "vrp", H3, st, rng, t) for t in (0.02, 0.07)}
    print("power", res["power"], flush=True)
    res["Q1"] = q1(rows3, "vrp", H3, st, rng)
    print("Q1", res["Q1"], flush=True)
    res["Q1_simple_vrp"] = q1(rows3, "vrp_simple", H3, rows3.dropna(subset=["vrp_simple"]).index[0], rng)
    res["control_1990_2007"] = dict(slope_simple=float(np.polyfit(*rows3.loc[:"2007", ["vrp_simple", "y"]].dropna().values.T, 1)[0]),
                                    slope_har=float(np.polyfit(*rows3.loc[:"2007", ["vrp", "y"]].dropna().values.T, 1)[0]))
    res["placebo_mean_oos_r2"] = placebo(rows3, "vrp", H3, st, rng)
    print("control", res["control_1990_2007"], "placebo", res["placebo_mean_oos_r2"], flush=True)
    # secondaries
    sec, ps = {}, {}
    rows1 = monthly(spx, fc_spx, H1, rf)
    sec["spx_1m"] = q1(rows1, "vrp", H1, st, rng)
    ndx = panel(yahoo("^NDX"), fred("VXNCLS")); fc_ndx = har_forecast(ndx); r_ndx = monthly(ndx, fc_ndx, H3, rf)
    sec["ndx_3m"] = q1(r_ndx, "vrp", H3, r_ndx.dropna(subset=["vrp"]).index[0], rng)
    gold = panel(yahoo("GC=F"), fred("GVZCLS")); fc_g = har_forecast(gold); r_g = monthly(gold, fc_g, H3, rf)
    sec["gold_3m"] = q1(r_g, "vrp", H3, r_g.dropna(subset=["vrp"]).index[0], rng, window=("2014-01-01", HEAD[1]))
    # our M1 forecast vs the simple VRP, same dates (2016-26); the M1 HAR needs 3 years of fit, then TRAIN_YEARS of returns:
    # too short for the recursive return regression, so compare the two VRPs on the same in-sample correlation with returns
    rvm = m1_daily_rv("spx500")
    spx_m1 = panel(yahoo("^GSPC"), fred("VIXCLS"), rvx=rvm); fc_m1 = har_forecast(spx_m1)
    rm = monthly(spx_m1, fc_m1, H3, rf).dropna(subset=["vrp", "vrp_simple", "y"])
    rm = rm.join(rows3[["vrp"]].rename(columns={"vrp": "vrp_daily"}), how="left")
    ok2 = fc_m1.notna() & spx_m1["rv_fwd"].notna()
    sec["m1_vs_simple"] = dict(n_months=int(len(rm)), first=str(rm.index[0].date()) if len(rm) else None,
                               corr_y_vrp_m1=float(rm["vrp"].corr(rm["y"])), corr_y_vrp_simple=float(rm["vrp_simple"].corr(rm["y"])),
                               corr_y_vrp_daily_har=float(rm["vrp_daily"].corr(rm["y"])),
                               har_m1_log_corr=float(np.corrcoef(np.log(fc_m1[ok2]), np.log(spx_m1["rv_fwd"][ok2]))[0, 1]),
                               note="in-sample correlations only (too few months for the recursive test); descriptive")
    for k in ("spx_1m", "ndx_3m", "gold_3m"):
        if "oos_r2" in sec[k]:
            o = oos({"spx_1m": rows1, "ndx_3m": r_ndx, "gold_3m": r_g}[k], "vrp", H1 if k == "spx_1m" else H3,
                    {"spx_1m": st, "ndx_3m": r_ndx.dropna(subset=["vrp"]).index[0], "gold_3m": r_g.dropna(subset=["vrp"]).index[0]}[k])
            w = sec[k]["window"]; o = o[(o.index >= w[0]) & (o.index <= w[1])]
            ps[k] = boot_p(o, rng)
    res["secondary"] = sec; res["secondary_holm"] = holm(ps) if ps else {}
    print("secondary", json.dumps(sec, default=str)[:1500], flush=True)
    # Q2
    res["Q2"] = dict(head=q2(spx, fc_spx, rng, (pd.Timestamp(HEAD[0]), pd.Timestamp(HEAD[1]))),
                     full=q2(spx, fc_spx, rng, (spx.index[0] + pd.DateOffset(years=4), pd.Timestamp(HEAD[1]))))
    print("Q2", json.dumps(res["Q2"]["head"], default=str), flush=True)
    # verdicts
    Q = res["Q1"]
    under = res["power"]["r2_2pct"] < 0.5
    passed = "oos_r2" in Q and Q["ci"][0] > 0 and all((v or 0) > 0 for v in Q["slope_halves"].values())
    res["verdict_Q1"] = "UNDERPOWERED" if under else ("VALIDATED" if passed else "NULL")
    res["verdict_Q1_note"] = ("registered rule: power at R2 = 2% below 50% -> UNDERPOWERED whatever the estimate shows"
                              if under else "")
    hq = res["Q2"]["head"]
    res["verdict_Q2"] = "timing beats always-short" if any(hq[a].get("beats_always") for a in ("above_median", "scaled")) else \
        "timing adds nothing over always-short"
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=1, default=str))
    print("VERDICT Q1", res["verdict_Q1"], "| Q2", res["verdict_Q2"], flush=True)


if __name__ == "__main__":
    main()
