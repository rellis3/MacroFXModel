"""R1: C.OG's residual check. Brief: book section 27 (owner go 2026-12-03: "Start them all"). A diagnostic, not a layer.

Per day and line: did the realised move go beyond the forecast p50 (a calibrated p50 is beaten 50% of days), and the
log residual log(actual / p50) (around 0 = good; O-H / O-L / |O-C| floored at 2% of p50 so a zero move stays finite).
Lines: HL, O-H, O-L, |O-C|. Base = the Forecast lines (analysis/output/forecast_history, main repo, to the last
session); for the four main instruments the QLIKE per-line lines (qlike_lines/) beside them on the same days
(QLIKE |O-C| = Close+ on up-close days, Close- on down-close days).

Cuts, every one known before the London open except the intraday shares:
  regime   C.OG's ATR(14) percentile vs the previous 252 sessions, bands 25 / 75, yesterday's close (as P1)
  vol1d    yesterday's HL percentile vs the previous 252 sessions, terciles (stand-in for C1's L|1d, all 34)
  vol4w    the 20-session mean HL percentile vs the previous 252 sessions, terciles (stand-in for L|4w)
  weekday, month, year
  event    forecast_history's calendar tag (NFP / CPI / high / none); unknown after the calendar ends (2026-07-02)
  monday   Monday with a weekend gap >= 0.25 sigma, Monday with a smaller gap, other days
A cut level is "off" when the 95% session-bootstrap range of (beyond-p50 rate - 50) excludes 0 on all data AND the
point estimate is on the same side in 2018-22 and in 2023-26. Many levels x lines x instruments are scanned: the
count of "off" flags is shown next to what chance alone would give.
Intraday: share of the day's high-low range made by 07:00 (Asia), 07:00-12:00 (London), after 12:00 (NY) London time,
vs the average share over the previous 252 sessions, by regime and by how the day ended against the forecast.

    python scripts/vol-term-structure/r1_residuals.py [INSTR ...]      (default: the four, then all 34 with ALL)
"""
import json
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import warnings
warnings.simplefilter("ignore", pd.errors.PerformanceWarning)

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

HERE = Path(__file__).resolve().parents[2]
MAIN = Path(os.environ.get("MFX_MAIN", r"c:/Users/relli/OneDrive/Documents/Programming/Trading/v2 trading model/MacroFXModel"))
FH = MAIN / "analysis" / "output" / "forecast_history"
OUT = HERE / "analysis" / "output" / "vol-term-structure-surface"
BASE = os.environ.get("VTS_BASE", "forecast")              # forecast (default) | qlike: the daily-rebuilt QLIKE CFD lines (Q3)
TABLES = OUT / ("tables" if BASE == "forecast" else "tables_qlike")
RNG = np.random.default_rng(20261203)
B = 1000
START = pd.Timestamp("2018-01-01")
HALF = pd.Timestamp("2023-01-01")
FOUR = ["EURUSD", "GBPUSD", "GOLD", "NQ"]
LINES = ["hl", "oh", "ol", "oc"]
BANDS = ["low", "normal", "high"]
WD = ["Mon", "Tue", "Wed", "Thu", "Fri"]


def pctl_prev(x, look=252):
    """percentile of x[t] vs x[t-look .. t-1] (needs 80% present)."""
    x = np.asarray(x, float)
    out = np.full(len(x), np.nan)
    for t in range(look, len(x)):
        h = x[t - look:t]
        h = h[np.isfinite(h)]
        if np.isfinite(x[t]) and len(h) >= 0.8 * look:
            out[t] = (h < x[t]).mean()
    return out


def boot(v):
    v = np.asarray(v, float)
    v = v[np.isfinite(v)]
    if len(v) < 30:
        return None
    bs = v[RNG.integers(0, len(v), (B, len(v)))].mean(1)
    return [round(float(v.mean()), 4), round(float(np.percentile(bs, 2.5)), 4), round(float(np.percentile(bs, 97.5)), 4), int(len(v))]


def swap_base(f, name):
    """VTS_BASE=qlike: replace the HL / O-H / O-L / |O-C| p50/p75/p90 lines with the daily-rebuilt QLIKE CFD lines
    (qlike_daily/cfd/<I>.csv, each day fitted on the days before it). Realised ranges, sigma and regime stay as they are."""
    if BASE == "forecast":
        return f
    q = pd.read_csv(OUT / "qlike_daily" / "cfd" / f"{name}.csv", parse_dates=["date"]).set_index("date")
    for ln in ("hl", "oh", "ol", "oc"):
        for t in (50, 75, 90):
            f[f"pit_{ln}_p{t}"] = q[f"pit_{ln}_p{t}"].reindex(f["date"]).to_numpy()
    return f


def frame(name):
    f = pd.read_csv(FH / f"{name}.csv")
    f["date"] = pd.to_datetime(f["date"])
    f = swap_base(f.sort_values("date").reset_index(drop=True).copy(), name)
    o = f["open"]
    H, L, C = o * (1 + f["r_oh"] / 100), o * (1 - f["r_ol"] / 100), o * (1 + f["r_ocs"] / 100)
    Cp = C.shift(1)
    TR = np.fmax(H - L, np.fmax((H - Cp).abs(), (L - Cp).abs()))
    ATR = TR.rolling(14).mean()
    p = pctl_prev(ATR.shift(1).to_numpy())                      # yesterday's ATR vs the 252 before it
    f["regime"] = np.where(np.isfinite(p), np.where(p < 0.25, 0, np.where(p > 0.75, 2, 1)), -1)
    v1 = pctl_prev(f["r_hl"].shift(1).to_numpy())
    v4 = pctl_prev(f["r_hl"].shift(1).rolling(20).mean().to_numpy())
    terc = lambda q: np.where(np.isfinite(q), np.where(q < 1 / 3, 0, np.where(q > 2 / 3, 2, 1)), -1)
    f["vol1d"], f["vol4w"] = terc(v1), terc(v4)
    sig = f["pit_sig_daily"]
    mon = f["date"].dt.dayofweek == 0
    f["monday"] = np.where(mon & (f["gap"].abs() >= 0.25 * sig), "Mon big gap", np.where(mon, "Mon small gap", "other"))
    return f


def resid(act, p50, floor=True):
    a = np.asarray(act, float)
    p = np.asarray(p50, float)
    ok = np.isfinite(a) & np.isfinite(p) & (p > 0)
    beyond = np.where(ok, (a > p).astype(float) * 100 - 50, np.nan)
    lr = np.where(ok, np.log(np.maximum(a, 0.02 * p if floor else 1e-12) / np.where(ok, p, 1)), np.nan)
    return beyond, lr


def cut_table(df, beyond, lr, col, labels=None):
    out = {}
    g = df[col].to_numpy()
    yrs = df["date"].to_numpy()
    for lev in pd.unique(g):
        if (isinstance(lev, (int, np.integer)) and lev < 0) or lev in ("unknown",):
            continue
        m = g == lev
        lab = labels[int(lev)] if labels is not None else str(lev)
        full = boot(beyond[m])
        if full is None:
            continue
        h1, h2 = boot(beyond[m & (yrs < HALF)]), boot(beyond[m & (yrs >= HALF)])
        off = bool(bool(full[1] > 0 or full[2] < 0) and h1 is not None and h2 is not None and np.sign(h1[0]) == np.sign(h2[0]) == np.sign(full[0]))
        out[lab] = {"beyond_p50_minus_50": full, "2018_22": h1, "2023_26": h2, "log_resid": boot(lr[m]), "off": off}
    return out


def shares(df):
    hl = df["r_hl"].to_numpy()
    a7 = (df["oh_h7"] + df["ol_h7"]).to_numpy()
    a12 = (df["oh_h12"] + df["ol_h12"]).to_numpy()
    ok = hl > 0
    S = pd.DataFrame({"Asia": np.where(ok, a7 / hl, np.nan), "London": np.where(ok, (a12 - a7) / hl, np.nan),
                      "NY": np.where(ok, (hl - a12) / hl, np.nan)})
    exp = S.shift(1).rolling(252, min_periods=200).mean()
    D = S - exp
    res = {"note": "share of the day's high-low range made in each block (London time); minus = the average over the previous 252 sessions",
           "all": {k: {"share": round(float(S[k][df.date >= START].mean()), 3), "vs_expected": boot((D[k] * 100)[df.date >= START])} for k in S}}
    sel = (df.date >= START).to_numpy()
    for lab, m in (("regime", None), ("ended", None)):
        res["by_" + lab] = {}
    for k in range(3):
        m = sel & (df["regime"].to_numpy() == k)
        res["by_regime"][BANDS[k]] = {c: boot((D[c] * 100)[m]) for c in S}
    hlp50, hlp75 = df["pit_hl_p50"].to_numpy(), df["pit_hl_p75"].to_numpy()
    for lab, m in (("inside p50", hl <= hlp50), ("p50 to p75", (hl > hlp50) & (hl <= hlp75)), ("beyond p75", hl > hlp75)):
        res["by_ended"][lab] = {c: boot((D[c] * 100)[sel & m]) for c in S}
    return res


def run(name):
    f = frame(name)
    q = None
    qp = OUT / "qlike_lines" / f"{name}.csv"
    if name in FOUR and qp.exists():
        q = pd.read_csv(qp)
        q["date"] = pd.to_datetime(q["date"])
        q = q.set_index("date")
    df = f[(f.date >= START) & np.isfinite(f["pit_hl_p50"])].reset_index(drop=True)
    df["weekday"] = df["date"].dt.dayofweek.map(dict(enumerate(WD + ["Sat", "Sun"])))
    df["month"] = df["date"].dt.month
    df["year"] = df["date"].dt.year
    up = df["r_ocs"].to_numpy() > 0
    acts = {"hl": df["r_hl"], "oh": df["r_oh"], "ol": df["r_ol"], "oc": df["r_oc"]}
    sets = {"forecast": {ln: df[f"pit_{ln}_p50"].to_numpy() for ln in LINES}}
    if q is not None:
        qq = q.reindex(df["date"])
        sets["qlike"] = {"hl": qq["q_hl_p50"].to_numpy(), "oh": qq["pit_oh_p50"].to_numpy(), "ol": qq["pit_ol_p50"].to_numpy(),
                         "oc": np.where(up, qq["pit_cup_p50"].to_numpy(), qq["pit_cdn_p50"].to_numpy())}
    res = {"instrument": name, "label": "R1 residual check, diagnostic (tool check + market finding)",
           "sessions": [str(df.date.min().date()), str(df.date.max().date())], "n": int(len(df)),
           "regime_share": {BANDS[k]: round(float((df.regime == k).mean()), 3) for k in range(3)}, "lines": {}}
    nflag = ntest = 0
    for tag, P in sets.items():
        res["lines"][tag] = {}
        for ln in LINES:
            be, lr = resid(acts[ln].to_numpy(), P[ln], floor=ln != "hl")
            r = {"all": {"beyond_p50_minus_50": boot(be), "log_resid": boot(lr)},
                 "beyond": {t: round(float(np.nanmean(acts[ln].to_numpy() > df[f"pit_{ln}_p{t}"].to_numpy()) * 100), 1)
                            for t in (50, 75, 90)} if tag == "forecast" else None, "cuts": {}}
            for col, labs in (("regime", BANDS), ("vol1d", ["low third", "mid third", "high third"]), ("vol4w", ["low third", "mid third", "high third"]),
                              ("weekday", None), ("month", None), ("year", None), ("event", None), ("monday", None)):
                r["cuts"][col] = cut_table(df, be, lr, col, labs)
                for v in r["cuts"][col].values():
                    ntest += 1
                    nflag += v["off"]
            res["lines"][tag][ln] = r
    res["flags"] = {"off": nflag, "tested": ntest,
                    "chance": "about 1 in 80 levels would pass both tests by chance (5% two-sided, then a coin-flip half agreement x 2)"}
    res["intraday_shares"] = shares(f[f.date >= START - pd.Timedelta(days=400)].reset_index(drop=True))
    sc = df[["pit_hl_p50", "r_hl"]].dropna()
    res["scatter_hl"] = sc.round(4).to_numpy().tolist() if name in FOUR else None
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"r1_residuals_{name}.json").write_text(json.dumps(res, separators=(",", ":")), encoding="utf-8")
    offs = [(tag, ln, c, k, v["beyond_p50_minus_50"][0]) for tag, d in res["lines"].items() for ln, r in d.items()
            for c, t in r["cuts"].items() for k, v in t.items() if v["off"]]
    hl = res["lines"]["forecast"]["hl"]
    print(f"{name}: n {res['n']} {res['sessions']} HL beyond p50/75/90 {hl['beyond']} regimes {res['regime_share']} flags {nflag}/{ntest}", flush=True)
    for o in offs:
        if o[0] == "forecast" and o[2] in ("regime", "vol1d", "vol4w", "event", "monday", "weekday"):
            print("   off:", o, flush=True)
    return res


def summary(names):
    rows = {}
    for n in names:
        r = json.loads((TABLES / f"r1_residuals_{n}.json").read_text())
        L = r["lines"]["forecast"]
        rows[n] = {"n": r["n"], "flags": r["flags"]["off"], "tested": r["flags"]["tested"],
                   "hl_all": L["hl"]["all"]["beyond_p50_minus_50"],
                   "regime_hl": {b: (v["beyond_p50_minus_50"][0], v["off"]) for b, v in L["hl"]["cuts"]["regime"].items()},
                   "regime_oc": {b: (v["beyond_p50_minus_50"][0], v["off"]) for b, v in L["oc"]["cuts"]["regime"].items()},
                   "vol4w_hl": {b: (v["beyond_p50_minus_50"][0], v["off"]) for b, v in L["hl"]["cuts"]["vol4w"].items()}}
    (TABLES / "r1_residuals_summary.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
    for b in BANDS:
        offc = sum(1 for v in rows.values() if v["regime_hl"].get(b, (0, False))[1])
        sgn = [v["regime_hl"][b][0] for v in rows.values() if b in v["regime_hl"]]
        print(f"ALL {b}: HL off in {offc}/{len(rows)}, median beyond-p50 minus 50 = {np.median(sgn):+.1f} pp, positive in {sum(s > 0 for s in sgn)}/{len(sgn)}")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["ALL"]:
        names = sorted(p.stem for p in FH.glob("*.csv"))
    else:
        names = args or FOUR
    for n in names:
        try:
            run(n)
        except Exception as e:
            print(f"{n}: FAILED {e!r}", flush=True)
    if args == ["ALL"]:
        summary([n for n in names if (TABLES / f"r1_residuals_{n}.json").exists()])
