"""COG2: score C.OG's lines the way ours are scored (owner 2026-12-09: "If we score his lines for QLIKE how does it score?
Better or worse with the random walk line value included").

Inputs: his replica (qlike_daily/cog/<I>.csv, cog1_lines.py) and our daily QLIKE lines (qlike_daily/cfd/<I>.csv, q3).
Realised: the day's range HL and |open-close| OC, % of open, on two day definitions: ours (London 00-22) and his (GMT 00-24).

Two kinds of score:
  QLIKE (vol forecast)  r = x^2 / h, loss = r - ln r - 1. h from sigma two ways:
      raw  = random-walk theory: E[HL^2] = 4 ln2 sigma^2, E[OC^2] = sigma^2 (no calibration: punishes a wrong level)
      cal  = sigma^2 x mean(x^2/sigma^2) over the days before (>= 50), as our own race scores arms (level-free: timing only)
  Lines (quantile forecast)  hit = share of days beyond the line (target 50% / 25%), pinball loss at tau.
      his      his multipliers (1.56 / 1.93 / 0.74 / 1.24, fitted to his 88 real days)
      rw       his sigma x pure random-walk quantiles (HL 1.513 / 1.853, OC 0.674 / 1.150)
      ours     our QLIKE daily lines

    python scripts/vol-term-structure/cog2_score.py        (cwd = main repo)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C

SURF = C.OUT
RW = {"hl": {50: 1.513, 75: 1.853}, "oc": {50: 0.6745, 75: 1.1503}}   # Brownian range (1440-step sim + discreteness shift), half-normal
E2 = {"hl": 4 * np.log(2), "oc": 1.0}


def days(name, tz, end_hour):
    m = C.load_m1(name)
    t = m.index.tz_convert(tz)
    x = m[(t.hour < end_hour) & (t.dayofweek < 5)]
    d = pd.Index(x.index.tz_convert(tz).tz_localize(None).normalize(), name="date")
    g = x.groupby(d)
    s = pd.DataFrame({"o": g["open"].first(), "h": g["high"].max(), "l": g["low"].min(), "c": g["close"].last(), "n": g.size()})
    s = s[s.n >= 600]
    return pd.DataFrame({"hl": (s.h - s.l) / s.o * 100, "oc": (s.c - s.o).abs() / s.o * 100})


def qlike(x, s, kind, fam):
    x2, s2 = x ** 2, s ** 2
    if kind == "raw":
        h = E2[fam] * s2
    else:
        ratio = (x2 / s2).to_numpy()
        cs = np.concatenate([[0], np.cumsum(ratio)])[:-1]
        cn = np.arange(len(ratio))
        h = np.where(cn >= 50, cs / np.maximum(cn, 1), np.nan) * s2
    r = x2 / h
    l = r - np.log(r) - 1
    return l


def pinball(x, q, tau):
    u = x - q
    return np.mean(np.where(u >= 0, tau * u, (tau - 1) * u))


def boot_diff(a, b, n=2000, seed=7):
    rng = np.random.default_rng(seed)
    d = (a - b).to_numpy()
    idx = rng.integers(0, len(d), (n, len(d)))
    m = d[idx].mean(1)
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def main():
    out = {}
    for name in ("GOLD", "EURUSD", "NQ"):
        cog = pd.read_csv(SURF / "qlike_daily/cog" / f"{name}.csv", parse_dates=["date"]).set_index("date")
        our = pd.read_csv(SURF / "qlike_daily/cfd" / f"{name}.csv", parse_dates=["date"]).set_index("date")
        s_his = cog.cog_vol / np.sqrt(252)
        res = {}
        for dn, tz, eh in (("london_00_22", "Europe/London", 22), ("gmt_00_24", "UTC", 24)):
            R = days(name, tz, eh)
            r = {}
            for fam in ("hl", "oc"):
                s_our = our[f"sig_{fam}"]
                df = pd.DataFrame({"x": R[fam], "sh": s_his, "so": s_our}).dropna()
                df = df[(df.x > 0) & (df.sh > 0) & (df.so > 0)]
                f = {"n": len(df), "from": str(df.index[0].date()), "to": str(df.index[-1].date())}
                for kind in ("raw", "cal"):
                    lh = pd.Series(qlike(df.x, df.sh, kind, fam), df.index)
                    lo = pd.Series(qlike(df.x, df.so, kind, fam), df.index)
                    ok = lh.notna() & lo.notna()
                    f[f"qlike_{kind}"] = {"his": round(float(lh[ok].mean()), 4), "ours": round(float(lo[ok].mean()), 4),
                                          "his_minus_ours_ci95": boot_diff(lh[ok], lo[ok])}
                # level: realised / forecast scale
                f["level_ratio_x2_over_E2s2"] = {"his": round(float((df.x ** 2).mean() / (E2[fam] * df.sh ** 2).mean()), 3),
                                                 "ours": round(float((df.x ** 2).mean() / (E2[fam] * df.so ** 2).mean()), 3)}
                lines = {}
                for tau in (50, 75):
                    col = f"pit_{fam}_p{tau}"
                    L = pd.DataFrame({"x": R[fam], "his": cog[col], "rw": s_his * RW[fam][tau], "ours": our[col]}).dropna()
                    lines[f"p{tau}"] = {k: {"beyond_pct": round(float(100 * (L.x > L[k]).mean()), 1),
                                             "pinball": round(float(pinball(L.x, L[k], tau / 100)), 5)} for k in ("his", "rw", "ours")}
                    lines[f"p{tau}"]["target_beyond_pct"] = 100 - tau
                    lines[f"p{tau}"]["n"] = len(L)
                f["lines"] = lines
                r[fam] = f
            res[dn] = r
        out[name] = res
        print(name, json.dumps(res, indent=1))
    C.save_json({"script": "cog2_score.py", "rw_quantiles": RW, "results": out}, C.TABLES / "cog2_score.json")


if __name__ == "__main__":
    main()
