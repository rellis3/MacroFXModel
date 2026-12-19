"""U1: every level is a level (owner 2026-12-04: "surely all levels are just levels with the right distribution,
probabilities etc rated on them"; "in the qlike system we only care about the high low which are a dynamic level per day
and then the close + and - all of which are median, 75th and 90th percentile").

Levels (the daily-rebuilt QLIKE CFD lines, Q3; each day fitted only on the days before it):
  Open                      the London-midnight open
  Close+ / Close-  p50/75/90  open x (1 +- Close+ / Close- line)                                  static
  Proj H / Proj L  p50/75/90  session low so far + HL width / session high so far - HL width   dynamic, as Vol Forecast v3
O-H / O-L lines are not used (owner: too close, they confuse).

One rule for every level. A touch = price trades at the level coming from the inside (the open from either side; re-armed
after price moves back by 0.1 x the day's sigma, as C3b). Outcome over the next 4 hours: THROUGH = reaches the next level
out first; REJECTED = back to the level behind first; NEITHER. The ladders (the next level beyond p90 = p90 + (p90 - p75)):
  Open (going up)  -> through Close+ p50, rejected Close- p50     (going down: mirror)
  Close+ p50 -> p75 / back to the open;  p75 -> p90 / back to p50;  p90 -> beyond / back to p75     (Close- mirror)
  Proj H p50 -> Proj H p75 / back to the open;  p75 -> p90 / back to p50;  p90 -> beyond / back to p75   (values at the
  touch minute: dynamic levels are frozen when touched, nothing from later in the day)
Plus big move next hour (vol expansion, as C2 / C4).

One odds model for all levels (level type and quantile are inputs), C.OG's layers on top, walk-forward as C4 (each
6-month block fitted on the 3 years before it): base (forecast size + time of day + side + level type) -> + touch pattern
(number, time since, pullback) -> + vol distribution 5m-4w -> + vol speed. "Normal" = base only.

Writes replay_levels/<I>_<Y>.json (the replay page's "levels: QLIKE system") and tables/u1_levels_<I>.json (does the vol
layer beat normal, per level family, out of sample, day bootstrap).

    VTS_LINES=qlike python scripts/vol-term-structure/u1_levels.py [INSTR ...]        (worktree cwd)
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import c3_sweep as C3
import c3b_touches as C3B
import c4_replay as C4
from common import FUT_CFD, NMIN, ROOT

SURF = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vol-term-structure-surface"
# VTS_U1_LINES=cog (2026-12-08, book section 36): the same study on C.OG's own lines (qlike_daily/cog/<I>, cog1_lines.py),
# written apart (replay_levels_cog/, tables/u1_levels_cog_<I>.json) so the two line sets never mix. Default: QLIKE, unchanged.
LSET = os.environ.get("VTS_U1_LINES", "qlike")
# VTS_U1_SLIM=1 (2026-12-19, the vol-line atlas across all 40 markets): write only the fields the atlas reads - open,
# the 5-minute h/l/c, the day's line widths, and each touch's line/side/t/n/lv/thr/rej, both odds sets (p, p0), the
# big-move-next-hour odds (big, big0) and both outcomes (out, bigout). Dropped: the per-day vol STRIP and the
# per-event vol / gap, which are the bulk of the file and are the replay page's, not the atlas's. The full
# payload is ~11 MB a market (vol strip, p0, big, per-event vol and gap), which is fine for 4 markets in git and
# is not for 40. Slim files go to replay_levels_slim/, which is git-ignored and rebuilt by re-running this.
SLIM = os.environ.get("VTS_U1_SLIM") == "1"
# The slim cache is rebuildable and ~8 MB a market, and this repo lives on OneDrive: left inside it, 36 markets would
# sync ~300 MB of scratch to the cloud and keep the sync client busy. So it goes to LOCALAPPDATA by default (outside
# OneDrive), overridable with VTS_SLIM_DIR, and falls back in-repo where there is no LOCALAPPDATA.
def _slim_dir():
    env = os.environ.get("VTS_SLIM_DIR")
    if env:
        return Path(env)
    la = os.environ.get("LOCALAPPDATA")
    return Path(la) / "MacroFXModel" / "replay_levels_slim" if la else SURF / "replay_levels_slim"


OUT = SURF / "replay_levels_cog" if LSET == "cog" else _slim_dir() if SLIM else SURF / "replay_levels"

TABLES = SURF / "tables"
TAG = "_cog" if LSET == "cog" else ""
K = 0.1
T0, T1 = C3B.T0, C3B.T1
QS = ("p50", "p75", "p90")
RNG = np.random.default_rng(20261204)
OUTN = ["through", "rejected", "neither"]
# big move next hour: the window starts E_OFF minutes after the touch minute. 0 = as published (the touch minute counted,
# audit 2026-12-08 finding 3); u2_strong.py sets 1 (the minute after the touch).
E_OFF = int(os.environ.get("VTS_U1_EOFF", "0"))


def lines(name, dates):
    """CFD: qlike_daily/cfd/<I>; futures (NQ_F, GOLD_F, EURUSD_F): qlike_daily/fut/<CFD twin> (Q3 track F, as the v3
    futures export: CFD-bar sigma, widths and race on the futures' own ranges; open = the futures' own London open)."""
    cfd = FUT_CFD.get(name, name)
    # VTS_U1_LINES=live (2026-12-10, be2_live_lines.py): the site's live QLIKE CFD lines replayed (js/ladderV2QlikeCfdParams.json)
    sub = LSET if LSET in ("cog", "live") else ("fut" if name in FUT_CFD else "cfd")
    q = pd.read_csv(SURF / "qlike_daily" / sub / f"{cfd}.csv", parse_dates=["date"]).set_index("date")
    fh = pd.read_csv(C1.IN_ROOT / "analysis" / "output" / "forecast_history" / f"{cfd}.csv", usecols=["date", "pit_sig_daily"],
                     parse_dates=["date"]).set_index("date")
    cols = ["open"] + [f"pit_{s}_{p}" for s in ("hl", "cup", "cdn") for p in QS]
    f = q[cols].copy()
    f["pit_sig_daily"] = fh["pit_sig_daily"].reindex(f.index)
    return f.reindex(dates)


def nxt(mask, start):
    return C3B.nxt(mask, start)


def build(X, fc, ret=False):
    """ret=True (book section 53): RETURN touches instead - price first trades beyond a Close / Proj line by K x the day's sigma,
    then comes back to it from outside (re-armed by going beyond again). Same rows, side = the line's own side, no open rows
    (the open already counts both ways). Default False: the inside touches, unchanged."""
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    W = {(s, p): fc[f"pit_{s}_{p}"].to_numpy() / 100 for s in ("hl", "cup", "cdn") for p in QS}
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    SH = {}
    for Wn in C3.WINS:
        nx = np.stack([cps[:, m + Wn] - cps[:, m] for m in range(0, NMIN - Wn + 1, 5)], 1)
        SH[Wn] = pd.DataFrame(np.where(ok_s[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
            .rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    rows = []

    def exp(s, m, Wn):
        j = m // 5
        a = m + E_OFF
        if a + Wn > NMIN or j >= SH[Wn].shape[1]:
            return -1
        imp = sig[s] ** 2 * SH[Wn][s, j]
        return int((cps[s, a + Wn] - cps[s, a]) >= 1.5 * imp) if np.isfinite(imp) and imp > 0 else -1

    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s])
                and all(np.isfinite(W[k][s]) for k in W)):
            continue
        o, sg = op[s], sig[s]
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf)
        Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        # extremes strictly before each minute (the open before the first bar)
        lprev = np.concatenate([[o], np.minimum(o, lmin[s, :-1])])
        hprev = np.concatenate([[o], np.maximum(o, hmax[s, :-1])])
        hl = {p: W[("hl", p)][s] * o for p in QS}
        cu = {p: W[("cup", p)][s] * o for p in QS}
        cd = {p: W[("cdn", p)][s] * o for p in QS}
        cu["x"], cd["x"], hl["x"] = 2 * cu["p90"] - cu["p75"], 2 * cd["p90"] - cd["p75"], 2 * hl["p90"] - hl["p75"]
        nxtq = {"p50": "p75", "p75": "p90", "p90": "x"}
        bckq = {"p75": "p50", "p90": "p75"}
        full = np.ones(NMIN)
        specs = []      # (key, family, quantile, travel side, level array, through(m), rejected(m))
        for p in QS:
            specs.append((f"C+{p[1:]}", "close", p, 1, o + cu[p] * full,
                          lambda m, p=p: o + cu[nxtq[p]], lambda m, p=p: o if p == "p50" else o + cu[bckq[p]]))
            specs.append((f"C-{p[1:]}", "close", p, -1, o - cd[p] * full,
                          lambda m, p=p: o - cd[nxtq[p]], lambda m, p=p: o if p == "p50" else o - cd[bckq[p]]))
            specs.append((f"PH{p[1:]}", "proj", p, 1, lprev + hl[p],
                          lambda m, p=p: lprev[m] + hl[nxtq[p]], lambda m, p=p: o if p == "p50" else lprev[m] + hl[bckq[p]]))
            specs.append((f"PL{p[1:]}", "proj", p, -1, hprev - hl[p],
                          lambda m, p=p: hprev[m] - hl[nxtq[p]], lambda m, p=p: o if p == "p50" else hprev[m] - hl[bckq[p]]))
        specs.append(("open", "open", "p50", 1, o * full, lambda m: o + cu["p50"], lambda m: o - cd["p50"]))
        specs.append(("open", "open", "p50", -1, o * full, lambda m: o - cd["p50"], lambda m: o + cu["p50"]))
        for key, fam, p, side, lv, thr, rej in specs:
            if ret and fam == "open":
                continue
            ts = -side if ret else side               # travel side: the way price is moving when it reaches the line
            at = (Hs >= lv) if ts > 0 else (Ls <= lv)
            rearm = (Ls <= lv - K * sg * o) if ts > 0 else (Hs >= lv + K * sg * o)
            if fam == "open" or ret:                  # the open (and any return touch) needs price to have left it first
                a0 = nxt(rearm, 0)
                m = None if a0 is None else nxt(at, a0 + 1)
            else:
                m = nxt(at, 0)
            n, last = 0, None
            while m is not None and m <= T1:
                n += 1
                if m >= T0 and not (fam == "proj" and (side * (lv[m] - o) <= 0)):   # a projected level on the wrong side of the open is not a level yet
                    if last is None:
                        pull = ((lv[m] - lmin[s, m - 1]) if ts > 0 else (hmax[s, m - 1] - lv[m])) / (sg * o)
                        since = m
                    else:
                        seg = slice(last + 1, m)
                        ext = (Ls[seg].min() if ts > 0 else Hs[seg].max()) if m > last + 1 else lv[m]
                        pull = ts * (lv[m] - ext) / (sg * o)
                        since = m - last
                    out, inn = thr(m), rej(m)
                    ys = [C3.label(Hs, Ls, side, out, inn, Wn, m + 1) for Wn in C3.WINS]
                    p0 = clf[s, m - 1]
                    rows.append((key, fam, p, s, m, C1.b_of(m), side, n, since, pull, *ys, *[exp(s, m, Wn) for Wn in C3.WINS],
                                 np.log(sg), ((hmax[s, m - 1] - lmin[s, m - 1]) / o) / W[("hl", "p50")][s],
                                 round(float(lv[m] / o - 1) * 100, 4), round(float(out / o - 1) * 100, 4), round(float(inn / o - 1) * 100, 4)))
                ra = nxt(rearm, m + 1)
                if ra is None:
                    break
                last = m
                m = nxt(at, ra + 1)
    D = pd.DataFrame(rows, columns=["key", "fam", "q", "s", "m", "b", "side", "touch_n", "since", "pull"] + [f"y{Wn}" for Wn in C3.WINS]
                     + [f"e{Wn}" for Wn in C3.WINS] + ["lsig", "rng", "lv_pct", "thr_pct", "rej_pct"])
    D["tn"] = D["touch_n"].clip(upper=4)
    D["log_since"] = np.log1p(D["since"].astype(float))
    D["pull"] = D["pull"].clip(-5, 20)
    return D


def lift(rows_y, Pd, ycol):
    """out-of-sample log-loss: vol layers vs normal, % better, with a day bootstrap; per level family."""
    out = {}
    for fam, g in rows_y.groupby("fam"):
        ix = [i for i in g.index if i in Pd]
        if len(ix) < 50:
            continue
        y = g.loc[ix, ycol].to_numpy().astype(int)
        pf = np.array([Pd[i][0] for i in ix])
        pb = np.array([Pd[i][1] for i in ix])
        lf, lb = C1.ll_rows(pf, y), C1.ll_rows(pb, y)
        dd = g.loc[ix, "date"].to_numpy()
        ud, inv = np.unique(dd, return_inverse=True)
        sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
        bs = RNG.integers(0, len(ud), (1000, len(ud)))
        r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
        out[fam] = {"n": len(ix), "lift_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 2),
                    "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)],
                    "outcome_shares": {OUTN[k] if ycol == "y240" else ["no", "yes"][k]: round(float((y == k).mean() * 100), 1)
                                       for k in range(3 if ycol == "y240" else 2)}}
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = lines(name, X["dates"])
    Fd = {k: v for k, v in X["F"].items() if C1.FAM["dist"](k) or C1.FAM["speed"](k)}
    distk = [k for k in Fd if C1.FAM["dist"](k)]
    spdk = [k for k in Fd if C1.FAM["speed"](k)]
    T = C4.prep(build(X, fc), X, Fd)
    T["since_f"] = T["log_since"]
    for t in (2, 3, 4):
        T[f"tn_{t}"] = (T["tn"] == t).astype(float)
    T["is_open"], T["is_proj"] = (T.fam == "open").astype(float), (T.fam == "proj").astype(float)
    T["is75"], T["is90"] = (T.q == "p75").astype(float), (T.q == "p90").astype(float)
    base = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"] + [f"hr_{h}" for h in range(3, 20)]
    touch = ["tn_2", "tn_3", "tn_4", "since_f", "pull"]
    dist, spd = C3.side_terms(T, list(distk)), C3.side_terms(T, list(spdk))
    LT = [("base", base), ("touch", touch), ("dist", dist), ("speed", spd)]
    Py = C4.oos(T, "y240", 3, LT)
    Pe = C4.oos(T, "e60", 2, LT)
    C1.log(f"  {name} U1: {len(T)} touches, {len(Py)} with odds  {time.time() - t0:.0f}s")
    # --- does the vol layer beat normal, per family (market finding) ---
    res = {"instrument": name, "lines": "C.OG replica (cog1_lines.py)" if LSET == "cog" else "daily-rebuilt QLIKE CFD (Q3)", "touches": int(len(T)),
           "by_level": {k: int(v) for k, v in T["key"].value_counts().items()},
           "which_way_4h": lift(T[T.y240 >= 0], Py, "y240"), "big_move_1h": lift(T[T.e60 >= 0], Pe, "e60")}
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"u1_levels{TAG}_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {name} which way {json.dumps(res['which_way_4h'])}")
    C1.log(f"  {name} big move {json.dumps({k: (v['lift_pct'], v['ci']) for k, v in res['big_move_1h'].items()})}")
    # --- replay payload ---
    S = len(X["dates"])
    hi, lo, cl = X["hi"], X["lo"], X["cl"]
    op = fc["open"].to_numpy()
    strip = {} if SLIM else {h: X["F"][f"L|{h}"].reshape(S, -1) for h in C4.STRIP}
    gap = None if SLIM else X["F"]["G|30m-1d"].reshape(S, -1)
    days = {}
    keep = np.where((X["dates"] >= C1.FIRST_TEST) & (X["dates"] < C4.SEAL) & np.isfinite(op))[0]
    LK = [f"pit_{s}_{p}" for s in ("hl", "cup", "cdn") for p in QS]
    for s in keep:
        o = op[s]
        H, Lw, C = hi[s].reshape(-1, 5), lo[s].reshape(-1, 5), cl[s].reshape(-1, 5)
        with np.errstate(all="ignore"):
            h5, l5 = np.nanmax(H, 1), np.nanmin(Lw, 1)
            c5 = pd.DataFrame(C).ffill(axis=1).to_numpy()[:, -1]
        enc = lambda a: [None if not np.isfinite(x) else int(round((x / o - 1) * 1e5)) for x in a]
        marks = np.arange(5, NMIN // 5, 6)
        days[str(X["dates"][s].date())] = {
            "open": float(o), "h": enc(h5), "l": enc(l5), "c": enc(c5),
            "lines": {k[4:]: (None if not np.isfinite(fc[k].iloc[s]) else round(float(fc[k].iloc[s]), 4)) for k in LK},
            **({} if SLIM else {"strip": {"t": [int(5 * b + 5) for b in marks], **{h: [None if not np.isfinite(x) else round(float(x), 2) for x in strip[h][s, marks]] for h in C4.STRIP},
                                          "gap": [None if not np.isfinite(x) else round(float(x), 2) for x in gap[s, marks]]}}),
            "ev": []}
    for ix, r in T.iterrows():
        if ix not in Py:
            continue
        d = str(r["date"].date())
        if d not in days:
            continue
        pf, pb = Py[ix]
        ef = Pe.get(ix)
        days[d]["ev"].append({"kind": "level", "line": r["key"], "side": int(r["side"]), "t": int(r["m"]), "n": int(r["touch_n"]),
                              "lv": r["lv_pct"], "thr": r["thr_pct"], "rej": r["rej_pct"],
                              "p": [round(float(x), 3) for x in pf],
                              "p0": [round(float(x), 3) for x in pb],
                              "big": None if ef is None else round(float(ef[0][1]), 3), "big0": None if ef is None else round(float(ef[1][1]), 3),
                              "out": OUTN[int(r["y240"])] if r["y240"] >= 0 else None, "bigout": None if r["e60"] < 0 else int(r["e60"]),
                              **({} if SLIM else {
                                  "vol": {h: (None if not np.isfinite(r[f"L|{h}"]) else round(float(r[f"L|{h}"]), 2)) for h in C4.STRIP},
                                  "gap": None if not np.isfinite(r["G|30m-1d"]) else round(float(r["G|30m-1d"]), 2)})})
    OUT.mkdir(parents=True, exist_ok=True)
    for y in sorted({d[:4] for d in days}):
        sub = {d: v for d, v in days.items() if d.startswith(y)}
        for v in sub.values():
            v["ev"].sort(key=lambda e: e["t"])
            if SLIM:
                od = lambda x: None if x is None else int(round(x * 1000))
                for e in v["ev"]:                      # same odds encoding as C4.compact, so the atlas reads both alike
                    e["p"], e["p0"] = [od(x) for x in e["p"]], [od(x) for x in e["p0"]]
                    e["big"], e["big0"] = od(e["big"]), od(e["big0"])
                v["v"] = 2
            else:
                C4.compact(v)
        (OUT / f"{name}_{y}.json").write_text(json.dumps({"instrument": name, "year": y, "lineset": "cog_levels" if LSET == "cog" else "qlike_levels", "days": sub},
                                                         separators=(",", ":")), encoding="utf-8")
    C4.OUT = OUT
    C4.write_index()
    C1.log(f"  {name}: U1 replay written {len(days)} days {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"u1{TAG}_{'_'.join(names)}.log", "a", encoding="utf-8")
    C3B.LOG = C1.LOG
    C1.log(f"U1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
