"""line-reaction-decomp (forge/LINE_REACTION_DECOMP_PREREG.md): is there a tradable reaction at Jordan's 8 lines, with
his trade template stripped away? First touch of each line per session: enter at the line, target VWAP at the touch,
fixed stop d = 0.10 / 0.20 / 0.30 sigma beyond the line, flat at 22:00 London. Real lines vs 20 same-year shuffles.

    LS_EXT_TO=2026-12-02 python scripts/line-reaction-decomp/run.py SYM        (GOLD | NQ | EURUSD)
    ... run.py SYM check                                                          (data checks only, no outcomes)
"""
import os, sys, json, time, types, importlib.util
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass
os.environ.setdefault("LS_EXT_TO", "2026-12-02")
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402

L = extend.apply()
sp = importlib.util.spec_from_file_location("r3rd", ROOT / "scripts/line-system-tick-3mkt/run.py")
M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
assert M.L is L, "runner did not pick up the patched ladder module"
S = M.S; MASK8 = M.J.MASK8; LEVELS, SHORT_V = S.LEVELS, S.SHORT_V

OUT = ROOT / "analysis/output/line-reaction-decomp"
SEED, PERM_SEED, NFAKE, B, BLOCK = 20261205, 20261131, 20, 2000, 63
DS = (0.10, 0.20, 0.30)
START, END = pd.Timestamp("2021-01-01"), extend.NEW_LOCK
SC0, HALF2, NEW0 = pd.Timestamp("2023-01-01"), pd.Timestamp("2025-01-01"), pd.Timestamp("2026-08-22")
J8 = np.flatnonzero(MASK8)


def load(sym):
    W = pd.read_parquet(extend.EXT / "widths" / f"F_{sym}.parquet")
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    DV, tick_raw = S.LT.sessions(sym)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    return W, DV, float(tick_raw)


def minutes(sym):
    m, di, starts, ends = M.london_frame(sym)
    lt = m.index.tz_convert("Europe/London"); mm = (lt.hour * 60 + lt.minute).to_numpy()
    return {di[s]: mm[s:e] for s, e in zip(starts, ends)}


def first(mask, a):
    i = np.flatnonzero(mask[a:])
    return a + int(i[0]) if len(i) else -1


def session_rows(x, mins, costs):
    """All touches of one session: list of (k, short, tod, tgtdist, nodrift_d..., per-d (net, gross, hit), goes)."""
    si, d, O, H, Lo, C, VB, sv, P, sg, o, _ = x
    si_, so, cm = costs
    n = len(H); out = []
    for k in J8:
        sh = bool(SHORT_V[k]); p = P[k]
        t = first(H >= p, 0) if sh else first(Lo <= p, 0)
        if t < 0: continue
        e = float(p[t]); v = float(VB[t])
        if not np.isfinite(v) or (sh and v >= e) or ((not sh) and v <= e):
            out.append((k, sh, None)); continue
        tg = abs(e - v)
        mn = int(mins[t]) if mins is not None and t < len(mins) else -1
        res = []
        for dm in DS:
            dd = dm * sg
            st = e + dd if sh else e - dd
            if (sh and H[t] >= st) or ((not sh) and Lo[t] <= st):
                oc, ex = 1, st
            else:
                js = first(H >= st, t + 1) if sh else first(Lo <= st, t + 1)
                jt = first(Lo <= v, t + 1) if sh else first(H >= v, t + 1)
                if js >= 0 and (jt < 0 or js <= jt): oc, ex = 1, st
                elif jt >= 0: oc, ex = 0, v
                else: oc, ex = 2, float(C[-1])
            g = (e - ex) if sh else (ex - e)
            cost = si_ + cm + (0.0 if oc == 0 else so)
            res.append(((g - cost) / dd, g / dd, oc == 0, dd / (dd + tg)))
        # where it goes, no stop: VWAP first vs the next Jordan line out (value at the touch) first vs neither by 22:00
        beyond = [float(P[q, t]) for q in J8 if bool(SHORT_V[q]) == sh and q != k]
        beyond = [b for b in beyond if (b - e if sh else e - b) > 0.05 * sg]
        ob = (min(beyond) if sh else max(beyond)) if beyond else np.nan
        jt = first(Lo <= v, t + 1) if sh else first(H >= v, t + 1)
        jo = (first(H >= ob, t) if sh else first(Lo <= ob, t)) if np.isfinite(ob) else -1
        goes = "vwap" if jt >= 0 and (jo < 0 or jt < jo) else ("outer" if jo >= 0 else "neither")
        out.append((k, sh, (mn, tg / sg, res, goes, np.isfinite(ob))))
    return out


def rows_for(sess, mins, costs, perm_tag):
    R = []
    for x in sess:
        d = x[1]
        for (k, sh, r) in session_rows(x, mins.get(d), costs):
            if r is None:
                R.append((perm_tag, d, LEVELS[k], sh, -1, np.nan, -1, np.nan, np.nan, False, np.nan, "skip", False)); continue
            mn, tgs, res, goes, hasob = r
            for j, (net, gr, hit, nd) in enumerate(res):
                R.append((perm_tag, d, LEVELS[k], sh, mn, tgs, j, net, gr, hit, nd, goes, hasob))
    return pd.DataFrame(R, columns=["perm", "date", "level", "short", "min", "tgt_sig", "di", "net", "gross", "hit", "nodrift",
                                    "goes", "has_outer"])


def boot(X, days, rng):
    """63-session block bootstrap of the trade-weighted mean over the session calendar `days`."""
    g = X.groupby("date")["net"].agg(["sum", "count"]).reindex(days, fill_value=0)
    s, c = g["sum"].to_numpy(float), g["count"].to_numpy(float)
    N = len(days); nb = int(np.ceil(N / BLOCK)); m = np.empty(B)
    for b in range(B):
        ii = (rng.integers(0, N - BLOCK + 1, nb)[:, None] + np.arange(BLOCK)).ravel()[:N]
        m[b] = s[ii].sum() / max(c[ii].sum(), 1)
    return [float(np.percentile(m, 5)), float(np.percentile(m, 95))], float((m <= 0).mean())


def bh(p, q=0.10):
    p = np.asarray(p); o = np.argsort(p); n = len(p); ok = np.zeros(n, bool)
    th = q * np.arange(1, n + 1) / n; passed = np.flatnonzero(p[o] <= th)
    if len(passed): ok[o[:passed[-1] + 1]] = True
    return ok


def tod(m):
    return "asia" if 0 <= m < 360 else ("london" if 360 <= m < 780 else "ny")


def main(sym, check=False):
    t0 = time.time(); OUT.mkdir(parents=True, exist_ok=True)
    log = []
    def say(s):
        print(s, flush=True); log.append(s)
    W, DV, tick = load(sym)
    costs = (0.10, 0.10, 0.12) if sym == "GOLD" else (tick, tick, tick)
    mins = minutes(sym)
    keep = lambda ss: [x for x in ss if START <= x[1] <= END]
    real = keep(S.prep(DV, W))
    days_all = [x[1] for x in real]
    say(f"{sym}: {len(real)} sessions {days_all[0].date()} -> {days_all[-1].date()}, costs {costs}, tick {tick}, "
        f"new-data sessions {sum(d >= NEW0 for d in days_all)}")
    bad = sum(len(mins.get(x[1], [])) != len(x[3]) for x in real)
    say(f"check: sessions whose London-minute index length differs from the bars: {bad}")
    if check:
        X = rows_for(real[:200], mins, costs, -1)
        say(f"check: first 200 sessions -> {X[X.di == 0].shape[0]} touches, skipped (VWAP wrong side) "
            f"{(X.goes == 'skip').sum()}, minutes range {X['min'].min()}..{X['min'].max()}")
        return
    X = rows_for(real, mins, costs, -1)
    dates = W["date"].to_numpy(); yrs = pd.DatetimeIndex(dates).year.to_numpy(); nsess = len(W)
    prng = np.random.default_rng(PERM_SEED); F = []
    for p in range(NFAKE):
        perm = np.arange(nsess)
        for y in np.unique(yrs):
            mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
        F.append(rows_for(keep(S.prep(DV, W, perm)), mins, costs, p))
        say(f"  fake {p + 1}/{NFAKE} ({(time.time() - t0) / 60:.0f} min)")
    FK = pd.concat(F, ignore_index=True)
    X.to_parquet(OUT / f"touches_{sym}.parquet")
    rng = np.random.default_rng(SEED)
    scd = [d for d in days_all if d >= SC0]
    per = {"IS 2021-22": (START, SC0 - pd.Timedelta(days=1)), "2023 -> 2026-08-21": (SC0, NEW0 - pd.Timedelta(days=1)),
           "new 2026-08-22 -> 2026-12-02": (NEW0, END), "scored 2023 -> 2026-12-02": (SC0, END)}
    T = X[X.goes != "skip"]; TF = FK[FK.goes != "skip"]
    cells, pvals = {}, []
    for j, dm in enumerate(DS):
        A = T[T.di == j]; Af = TF[TF.di == j]
        sc = A[A.date >= SC0]; scf = Af[Af.date >= SC0]
        ci, pv = boot(sc, scd, rng); pvals.append(pv)
        h1, h2 = sc[sc.date < HALF2], sc[sc.date >= HALF2]
        fm = scf.groupby("perm").net.mean()
        exc = lambda Z: float((Z.hit.astype(float) - Z.nodrift).mean())
        fex = scf.groupby("perm").apply(exc); fex1 = scf[scf.date < HALF2].groupby("perm").apply(exc)
        fex2 = scf[scf.date >= HALF2].groupby("perm").apply(exc)
        c = dict(d_sigma=dm, n=len(sc), net=float(sc.net.mean()), gross=float(sc.gross.mean()), ci=ci, p_le0=pv,
                 H1=float(h1.net.mean()), H2=float(h2.net.mean()), hit=float(sc.hit.mean()), nodrift=float(sc.nodrift.mean()),
                 excess=exc(sc), excess_H1=exc(h1), excess_H2=exc(h2),
                 fake_mean=float(fm.mean()), fake_p95=float(np.percentile(fm, 95)),
                 fake_excess_mean=float(fex.mean()), fake_excess_p95=float(np.percentile(fex, 95)),
                 fake_excess_p95_H1=float(np.percentile(fex1, 95)), fake_excess_p95_H2=float(np.percentile(fex2, 95)),
                 by_period={k: dict(n=int(((A.date >= a) & (A.date <= b)).sum()),
                                    net=float(A[(A.date >= a) & (A.date <= b)].net.mean()),
                                    gross=float(A[(A.date >= a) & (A.date <= b)].gross.mean()),
                                    hit=float(A[(A.date >= a) & (A.date <= b)].hit.mean()),
                                    nodrift=float(A[(A.date >= a) & (A.date <= b)].nodrift.mean()))
                            for k, (a, b) in per.items()},
                 by_time={b: dict(n=int((g_ := sc[sc["min"].map(tod) == b]).shape[0]), net=float(g_.net.mean()),
                                  gross=float(g_.gross.mean()), hit=float(g_.hit.mean()), nodrift=float(g_.nodrift.mean()))
                          for b in ("asia", "london", "ny")},
                 by_line={lv: dict(n=len(g_), net=float(g_.net.mean()), hit=float(g_.hit.mean()), nodrift=float(g_.nodrift.mean()))
                          for lv, g_ in sc.groupby("level")})
        c["gates"] = dict(G1=ci[0] > 0, G2=c["net"] > c["fake_p95"], G3=c["H1"] > 0 and c["H2"] > 0)
        c["component"] = bool(c["excess_H1"] > c["fake_excess_p95_H1"] and c["excess_H2"] > c["fake_excess_p95_H2"])
        cells[f"{dm:.2f}"] = c
    goes = {k: {g: float((T[(T.di == 0) & (T.date >= a) & (T.date <= b)].goes == g).mean()) for g in ("vwap", "outer", "neither")}
            for k, (a, b) in per.items()}
    fgo = {g: float((TF[(TF.di == 0) & (TF.date >= SC0)].goes == g).mean()) for g in ("vwap", "outer", "neither")}
    res = dict(seed=SEED, perm_seed=PERM_SEED, sym=sym, costs=costs, tick=tick, ds=DS, end=str(END.date()), cells=cells,
               goes=goes, goes_fake_scored=fgo, skipped_vwap_side=int((X.goes == "skip").sum()),
               p_values=pvals)
    json.dump(res, open(OUT / f"results_{sym}.json", "w", newline="\n"), indent=1, default=float)
    for k, c in cells.items():
        say(f" d {k}s: n {c['n']} net {c['net']:+.3f} [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}] gross {c['gross']:+.3f} "
            f"halves {c['H1']:+.3f}/{c['H2']:+.3f} | fake {c['fake_mean']:+.3f} p95 {c['fake_p95']:+.3f} | "
            f"hit {c['hit']:.3f} vs no-drift {c['nodrift']:.3f} (fake excess p95 {c['fake_excess_p95']:+.3f}) | "
            f"new {c['by_period']['new 2026-08-22 -> 2026-12-02']['net']:+.3f} n {c['by_period']['new 2026-08-22 -> 2026-12-02']['n']} "
            f"| {c['gates']} comp {c['component']}")
    say(f" goes (scored): {goes['scored 2023 -> 2026-12-02']} | fake {fgo}")
    say(f"done in {(time.time() - t0) / 60:.0f} min")
    open(OUT / f"log_{sym}.txt", "w", newline="\n").write("\n".join(log) + "\n")


if __name__ == "__main__":
    main(sys.argv[1], len(sys.argv) > 2 and sys.argv[2] == "check")
