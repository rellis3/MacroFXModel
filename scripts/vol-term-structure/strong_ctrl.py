"""Strong control for the vol-layer passes (audit 2026-12-08, finding 1; owner go 2026-12-09, brief vts-fix-strongctrl).

The old control (forecast size + range so far + side + hour) does not know how busy the last 30 min / 2 h / day so far
have been. Vol clusters, so a vol layer can beat it just by carrying recent realised vol. The strong control adds plain
recent realised vol, each as a log ratio to what the same clock window usually carries (forecast daily variance x the
trailing 252-session time-of-day share of that window, sessions before only), 15-min time-of-day marks, and scheduled
releases (in the 30 min before / the 60 min after the decision minute; the calendar ends 2026-07-02, see CAL_END).

Inputs at decision minute m use minutes < m only (the touch bar itself is not read: intrabar-lookahead rule).

    feats = Strong(name, X, sig_daily_fraction)
    df = feats.at(s_array, m_array)          -> DataFrame of control columns
    feats.cols                               -> their names
"""
import numpy as np
import pandas as pd

from pathlib import Path

import b1_resolution as B1
import c1_calibration as C1
from common import CAL_END, INSTRUMENTS, NMIN, load_events

WINDOWS = (30, 120)
# rel="major" (base engine, 2026-12-10): major releases only (fomc, nfp, us_cpi, cb_local, us_major, local_major), from the
# old calendar to CAL_END and from the Nasdaq continuation after it (feeds/events_extended.parquet, book section 34: it found
# 97-100% of the old major minutes, 63-70% of the moderate ones). One definition on both sides of the join, so rows run to
# the data end. US majors only (fomc, nfp, us_cpi, us_major): the Nasdaq rows carry no currency and their local classes
# hold other countries too (EURUSD's local count jumped from 18 to ~42 a month at the join), so local releases would change
# meaning at the join. US majors keep one count (NQ 15 / 15 a month either side).
MAJ = ("fomc", "nfp", "us_cpi", "us_major")
EXT = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vol-term-structure-surface" / "feeds" / "events_extended.parquet"


def major_releases(name, dates):
    ccy = INSTRUMENTS[name][1]
    old = load_events(ccy)
    cut = (CAL_END + pd.Timedelta(days=1)).tz_localize("UTC")
    old = old[old["cls"].isin(MAJ) & (old["t"] < cut)]
    e = pd.read_parquet(EXT)
    e = e[(e["src"] == "nasdaq") & (e["t"] >= cut) & e["cls"].isin(MAJ)]
    ev = pd.concat([old[["t", "cls"]], e[["t", "cls"]]])
    t = ev["t"].dt.tz_convert("Europe/London")
    d = pd.DataFrame({"date": t.dt.tz_localize(None).dt.normalize(), "m": t.dt.hour * 60 + t.dt.minute})
    g = d.groupby("date")["m"].apply(lambda x: np.array(sorted(x)))
    last = pd.Timestamp(e["t"].max().tz_convert("Europe/London").date()) if len(e) else CAL_END
    return [g.get(x, np.array([], int)) for x in dates], last
HALF = np.datetime64("2023-10-01")
RNG = np.random.default_rng(20261209)


class Strong:
    def __init__(self, name, X, sig, tod_from=120, tod_to=1200, rel="full"):
        S = len(X["dates"])
        r2 = np.nan_to_num(X["r"]) ** 2
        day = r2.sum(1)
        ok = X["valid"] & (X["present"].mean(1) >= 0.5)
        share = np.where(ok[:, None] & (day[:, None] > 0), r2 / np.where(day > 0, day, 1)[:, None], np.nan)
        prof = pd.DataFrame(share).shift(1).rolling(252, min_periods=120).mean().to_numpy()   # sessions before only
        self.cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
        self.cpp = np.cumsum(np.concatenate([np.zeros((S, 1)), np.nan_to_num(prof)], 1), 1)
        self.profok = np.isfinite(prof).all(1)
        self.sig2 = sig ** 2
        self.dates = X["dates"]
        if rel == "major":
            self.rel, self.rel_end = major_releases(name, X["dates"])
        else:
            self.rel, self.rel_end = B1.releases(name, X["dates"]), CAL_END
        self.tod = list(range(tod_from // 15 + 1, tod_to // 15 + 1))
        self.cols = [f"rv{w}" for w in WINDOWS] + ["rvday", "rv30_120", "rel_b30", "rel_a60"] + [f"q15_{k}" for k in self.tod]

    def _lr(self, s, a, b):
        rv = self.cps[s, b] - self.cps[s, a]
        ex = self.sig2[s] * (self.cpp[s, b] - self.cpp[s, a])
        with np.errstate(all="ignore"):
            out = np.log((rv + 0.05 * ex) / ex)          # floor: a dead window reads as very quiet, not -inf
        out[~self.profok[s] | ~(ex > 0)] = np.nan
        return out

    def at(self, s, m):
        s, m = np.asarray(s, int), np.asarray(m, int)
        D = {}
        for w in WINDOWS:
            D[f"rv{w}"] = self._lr(s, np.maximum(m - w, 0), m)
        D["rvday"] = self._lr(s, np.zeros_like(m), m)
        rv30 = self.cps[s, m] - self.cps[s, np.maximum(m - 30, 0)]
        rv120 = self.cps[s, m] - self.cps[s, np.maximum(m - 120, 0)]
        with np.errstate(all="ignore"):
            D["rv30_120"] = np.log((rv30 * 4 + 1e-12) / (rv120 + 1e-12))
        rb, ra = np.zeros(len(s)), np.zeros(len(s))
        known = np.asarray(self.dates[s] <= self.rel_end)
        for i, (ss, mm) in enumerate(zip(s, m)):
            rm = self.rel[ss]
            if len(rm):
                rb[i] = float(((rm >= mm - 30) & (rm < mm)).any())
                ra[i] = float(((rm >= mm) & (rm < mm + 60)).any())
        D["rel_b30"] = np.where(known, rb, np.nan)
        D["rel_a60"] = np.where(known, ra, np.nan)
        q = np.clip(m // 15, self.tod[0] - 1, self.tod[-1])
        for k in self.tod:
            D[f"q15_{k}"] = (q == k).astype(float)
        return pd.DataFrame(D)


# ---- shared scoring for the strong-control reruns (u2_strong.py, c1_strong.py): walk-forward as C4.oos, any base/full pair
def oos_ll(D, ycol, K, base, full):
    """walk-forward out-of-sample log-loss per row for one base/full pair (C4.oos, any column lists)."""
    nb = len(base)
    out_ix, lf, lb = [], [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal[ycol].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        y = te[ycol].to_numpy().astype(int)
        res = {}
        for tag, cols in (("full", full), ("base", base)):
            best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy().astype(int),
                                                                   va[cols].to_numpy(), C, K, nb), va[ycol].to_numpy().astype(int)).mean())
            P = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy().astype(int), te[cols].to_numpy(), best, K, nb)
            res[tag] = C1.ll_rows(P, y)
        out_ix.append(te.index.to_numpy())
        lf.append(res["full"])
        lb.append(res["base"])
    return np.concatenate(out_ix), np.concatenate(lf), np.concatenate(lb)


def score(D, ix, lf, lb, fam=None):
    d = D.loc[ix]
    m = np.ones(len(ix), bool) if fam is None else (d["fam"] == fam).to_numpy()
    if m.sum() < 50:
        return None
    dd = d["date"].to_numpy()[m]
    lf, lb = lf[m], lb[m]
    ud, inv = np.unique(dd, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h = dd < HALF
    halves = [round(float((1 - lf[h].sum() / lb[h].sum()) * 100), 2), round(float((1 - lf[~h].sum() / lb[~h].sum()) * 100), 2)]
    o = {"n": int(m.sum()), "days": int(len(ud)), "lift_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 2),
         "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)], "halves": halves}
    o["pass"] = bool(o["ci"][0] > 0 and min(halves) > 0)
    return o


