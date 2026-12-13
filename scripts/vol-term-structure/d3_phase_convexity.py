"""D3: C.OG's second derivative retested as a phase-plane STATE, and the vol distribution's convexity ACROSS horizons.
Brief: book section 47 (written 2026-12-13; owner 2026-12-13: "assume which test is right"). Exploratory, walk-forward.

Assumption written down first. C.OG's words are "rather than saying volatility is x ... the rate of change of volatility ...
and then second derivative". Vol is a level, so his first derivative is our speed and his second is our acceleration: what
A3, M4b, D2 and section 38 tested as a number, at 15 settings, and found lag-dependent and adding nothing beyond recent vol.
This run does not change the estimator again. It changes the QUESTION in two ways nothing has tried:

  (a) PHASE PLANE. Speed sign x acceleration sign gives four states: rising and speeding up (RA), rising and slowing (RD, his
      "about to peak"), falling and slowing (FB, bottoming: compression ending), falling and speeding up (FA). A state is
      read only when the SIGNS AGREE at all three lags (0.5 / 1 / 2 x h); otherwise "mixed". The lag problem that killed the
      continuous acceleration cannot flip an agreeing sign. Series: realised log vol at 30m, 2h, 1d and the gaps 5m-2h,
      30m-1d (raw A3 speed/acceleration, EMA span 5, the A3/C1 construction), at every 30-min checkpoint 07:00-20:00.
  (b) CONVEXITY. The gaps are the slope of the vol term structure. Its curvature across horizons (is the short end bending
      away faster than the middle from the long end) was never built: X_short = G|5m-2h - G|2h-1w, X_mid = G|30m-1d - G|1d-4w
      (gap percentiles, so each is centred near 0).

Rows, outcome and walk-forward exactly as c1_strong.py (owner go 2026-12-09): C1 30-min checkpoints, O2 = next 2 h realised
variance >= 1.5 x the forecast-implied variance for that slot, inputs to the minute before, 3-year fits, 6-month test blocks
from 2020-10 to DATA_END, regularisation chosen on the last 6 months of each calibration window, day bootstrap (1000),
halves at 2023-10-01. Strong control = C1 base without hour dummies + strong_ctrl (recent realised vol 30m / 2h / day vs the
clock, 30m-vs-2h, releases, 15-min clock); rows after the calendar end drop out, as in c1_strong.

Models (base -> full; the add is what the full model carries over the base):
  strong control over weak control          reproduction check against tables/c1_strong_<I>.json
  strong + speed (continuous)               C1's V| and VG| percentile family with side terms (the section 38 "speed" row)
  strong + speed -> + phase                 THE TEST for (a): do the agreeing states add beyond continuous speed?
  strong -> + phase                         phase alone, for the read
  strong + gaps -> + convexity              THE TEST for (b)
Descriptive read (no pass rule): per 30m-1d-gap state, O2 rate observed vs the strong control's walk-forward prediction,
with a day-bootstrap 95% range on the difference. The FB state (falling, slowing) is the one with a mechanism nothing has
tested: compression ending.

PASS, fixed before the run, per test: the add's 95% range clears 0 and both halves > 0, on >= 3 of the core 4
(GOLD, EURUSD, NQ, GBPUSD) -> input found (exploratory; a confirm needs its own prereg on new data). 1-2 of 4 ->
UNDERPOWERED / partial, name which. 0 of 4 -> NULL, and M4 is closed as a state as well as a number.
EXPECTED (written now): (a) RD reproduces what continuous speed already carries; FB is the only state with a chance; the
family as a whole most likely NULL on O2. (b) small; most likely within +-0.3%, like the gaps' own add.
NOT IN SCOPE: direction (closed), any change to the live engine, A4 regime-transition targets (own brief if (a) passes).

    VTS_LINES=qlike python scripts/vol-term-structure/d3_phase_convexity.py [GOLD EURUSD NQ GBPUSD]
Needs the local caches (analysis/output/vol-term-structure-surface/data/a3_canon_<I>.npz, a1_grid_<I>.npz) and the
forecast history: laptop only, below-normal priority (set by psutil below). C1_SMOKE=1 runs two blocks for a wiring check.
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import a3_state_vars as A3
import c1_calibration as C1
import strong_ctrl as SC
from common import NMIN, TABLES

HZ = {"30m": 30, "2h": 120, "1d": NMIN}          # realised log vol series (A3 y_h)
PAIRS = {"5m-2h": 5, "30m-1d": 30}                # short-vs-long gap series (A3 S_pair), lag scaled by the short leg
LAGS = (0.5, 1.0, 2.0)
SPAN = 5
STATES = ["RA", "RD", "FB", "FA"]                 # rising+speeding up, rising+slowing, falling+slowing, falling+speeding up
SERIES = list(HZ) + list(PAIRS)
READ_SERIES = "30m-1d"                            # the descriptive read is on the gap C.OG names (short vs long baseline)
RNG = np.random.default_rng(20261213)


# ---------------------------------------------------------------- pure helpers (unit-tested without data)
def quadrant(Vs, As):
    """Vs, As: lists (one per lag) of flat arrays. 0 RA, 1 RD, 2 FB, 3 FA; -1 where any lag is NaN, zero, or the lags disagree."""
    sv = np.stack([np.sign(v) for v in Vs])
    sa = np.stack([np.sign(a) for a in As])
    fin = np.isfinite(sv).all(0) & np.isfinite(sa).all(0)
    sv0, sa0 = np.nan_to_num(sv), np.nan_to_num(sa)
    agree = fin & (np.abs(sv0.sum(0)) == len(Vs)) & (np.abs(sa0.sum(0)) == len(As))
    rising, accel = sv0[0] > 0, sa0[0] > 0
    code = np.where(rising & accel, 0, np.where(rising & ~accel, 1, np.where(~rising & accel, 2, 3)))
    return np.where(agree, code, -1)


def dummies(code, prefix):
    """one column per state; a mixed row is all zero."""
    return {f"{prefix}|{st}": (code == i).astype(float) for i, st in enumerate(STATES)}


def convexity(F):
    """second difference of the vol term structure across horizons, from the gap percentiles."""
    return {"X|short": F["G|5m-2h"] - F["G|2h-1w"], "X|mid": F["G|30m-1d"] - F["G|1d-4w"]}


# ---------------------------------------------------------------- features from the A3 store
def phase_codes(name):
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    out = {}
    for h, hm in HZ.items():
        Vs, As = [], []
        for lm in LAGS:
            V, A, _ = A3.speed_acc(z[f"y_{h}"].astype(np.float64), hm, lm, SPAN)
            Vs.append(V)
            As.append(A)
        out[h] = quadrant(Vs, As)
    for p, hm in PAIRS.items():
        Vs, As = [], []
        for lm in LAGS:
            V, A, _ = A3.speed_acc(z[f"S_{p}"].astype(np.float64), hm, lm, SPAN)
            Vs.append(V)
            As.append(A)
        out[p] = quadrant(Vs, As)
    return out


def side_copies(R, cols):
    """direction-aware copies (as C1's *s terms): dummies and centred differences are multiplied by the side of the open."""
    for c in cols:
        R[c + "*s"] = R[c] * R["side_f"]
    return cols + [c + "*s" for c in cols]


# ---------------------------------------------------------------- walk-forward prediction for the descriptive read
def oos_pred(D, ycol, cols, nb):
    """walk-forward P(y=1) per row for one model (same block/C choice as strong_ctrl.oos_ll)."""
    ix, pp = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal[ycol].nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy().astype(int),
                                                               va[cols].to_numpy(), C, 2, nb), va[ycol].to_numpy().astype(int)).mean())
        P = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy().astype(int), te[cols].to_numpy(), best, 2, nb)
        ix.append(te.index.to_numpy())
        pp.append(P[:, 1])
    return np.concatenate(ix), np.concatenate(pp)


def state_read(D, ix, p_ctrl, code_col):
    """per state: rows, O2 observed, strong-control prediction, observed minus predicted with a day-bootstrap 95% range."""
    d = D.loc[ix].copy()
    d["p"] = p_ctrl
    out = {}
    for i, st in enumerate(STATES + ["mixed"]):
        m = (d[code_col] == (i if st != "mixed" else -1)).to_numpy()
        if m.sum() < 50:
            out[st] = {"n": int(m.sum())}
            continue
        y, p, dd = d["o2"].to_numpy()[m].astype(float), d["p"].to_numpy()[m], d["date"].to_numpy()[m]
        ud, inv = np.unique(dd, return_inverse=True)
        sy, sp, cnt = np.bincount(inv, y), np.bincount(inv, p), np.bincount(inv).astype(float)
        bs = RNG.integers(0, len(ud), (1000, len(ud)))
        diff = (sy[bs].sum(1) - sp[bs].sum(1)) / cnt[bs].sum(1) * 100
        out[st] = {"n": int(m.sum()), "share_of_rows_pct": round(float(m.mean() * 100), 1),
                   "o2_observed_pct": round(float(y.mean() * 100), 1), "o2_control_said_pct": round(float(p.mean() * 100), 1),
                   "observed_minus_said_pp": round(float((y.mean() - p.mean()) * 100), 2),
                   "ci": [round(float(np.percentile(diff, 2.5)), 2), round(float(np.percentile(diff, 97.5)), 2)]}
    return out


# ---------------------------------------------------------------- run
def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C1.forecast(name, X["dates"])
    R, _ = C1.build_rows(name, X, fc)
    R = C1.attach(X, R)
    hr = (R["m"] // 60).clip(1, 19)
    for h in sorted(hr.unique())[1:]:
        R[f"hr_{h}"] = (hr == h).astype(float)
    C1.add_side_terms(R)
    ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=420, tod_to=1200)
    S2 = ST.at(R["s"].to_numpy(), R["m"].to_numpy())
    for c in ST.cols:
        R[c] = S2[c].to_numpy()
    # (a) phase-plane states at the checkpoint's mark (b = window ending before the checkpoint minute, as every C1 feature)
    idx = R["s"].to_numpy() * C1.PER + R["b"].to_numpy()
    codes = phase_codes(name)
    phase_cols = []
    for k in SERIES:
        R[f"Q|{k}"] = codes[k][idx]
        for c, v in dummies(codes[k][idx], f"P|{k}").items():
            R[c] = v
            phase_cols.append(c)
    phase = side_copies(R, phase_cols)
    # (b) convexity across horizons
    conv_cols = []
    for c, v in convexity(X["F"]).items():
        R[c] = v[idx]
        conv_cols.append(c)
    conv = side_copies(R, conv_cols)
    R = R.replace([np.inf, -np.inf], np.nan)
    C1.log(f"  {name}: rows {len(R)}, features {time.time() - t0:.0f}s; state shares (30m-1d) " +
           ", ".join(f"{st} {float((R[f'Q|{READ_SERIES}'] == i).mean() * 100):.1f}%" for i, st in enumerate(STATES)))

    weak = C1.cols_for("base", R, "cp")
    strong = [c for c in weak if not c.startswith("hr_")] + ST.cols
    fk = lambda f: [c for c in R.columns if f(c) and not c.endswith("*s")]
    speed = fk(C1.FAM["speed"])
    speed = speed + [c + "*s" for c in speed]
    gaps = fk(lambda c: c.startswith("G|"))
    gaps = gaps + [c + "*s" for c in gaps]
    models = {"strong control over weak control": (weak, strong),
              "strong + speed (continuous)": (strong, strong + speed),
              "TEST a: phase over strong + speed": (strong + speed, strong + speed + phase),
              "phase over strong": (strong, strong + phase),
              "strong + gaps": (strong, strong + gaps),
              "TEST b: convexity over strong + gaps": (strong + gaps, strong + gaps + conv)}
    need = sorted(set(weak + strong + speed + gaps + phase + conv))
    D = R[R.o2 >= 0].dropna(subset=need)
    res = {"instrument": name, "outcome": "O2 vol expansion next 2h", "rows": int(len(D)), "from": str(D.date.min().date()),
           "to": str(D.date.max().date()), "share_yes": round(float(D.o2.mean() * 100), 1), "series": SERIES, "lags": LAGS,
           "states": STATES, "models": {}, "pass": {}}
    for mn, (b, f) in models.items():
        ix, lf, lb = SC.oos_ll(D, "o2", 2, b, f)
        res["models"][mn] = SC.score(D, ix, lf, lb)
        a = res["models"][mn]
        C1.log(f"  {name} D3 {mn}: {a['lift_pct']} {a['ci']} halves {a['halves']} pass={a['pass']}  {time.time() - t0:.0f}s")
    res["pass"] = {"a_phase": res["models"]["TEST a: phase over strong + speed"]["pass"],
                   "b_convexity": res["models"]["TEST b: convexity over strong + gaps"]["pass"]}
    # descriptive read: O2 by 30m-1d gap state against the strong control's own walk-forward prediction
    ix, p_ctrl = oos_pred(D, "o2", strong, len([c for c in weak if not c.startswith("hr_")]))
    res["state_read"] = {READ_SERIES: state_read(D, ix, p_ctrl, f"Q|{READ_SERIES}")}
    for st, v in res["state_read"][READ_SERIES].items():
        if "ci" in v:
            C1.log(f"  {name} state {st}: n {v['n']} O2 {v['o2_observed_pct']}% vs said {v['o2_control_said_pct']}% "
                   f"({v['observed_minus_said_pp']:+.2f} pp {v['ci']})")
    (TABLES / f"d3_phase_{name}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
    C1.log(f"  {name} done {time.time() - t0:.0f}s -> tables/d3_phase_{name}.json")


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    C1.DATA.mkdir(parents=True, exist_ok=True)
    C1.LOG = open(C1.DATA / f"d3_phase_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
