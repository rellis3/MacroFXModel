"""line-edge-gold-vs-eur (forge/LINE_EDGE_GOLD_VS_EUR_PREREG.md): why does Jordan's 8-line system lean positive on gold
and lose on EUR/USD?  A: our QLIKE lines (Q) vs Jordan's recipe lines (J: 3-day ATR x textbook constants) on the same
tick-fill system, each against 20 shuffled copies.  B: trades split by London fill session and by year.  C: gross R.

The engine is scripts/line-system-tick-3mkt/run.py, arm `base`, unchanged; this wrapper only swaps the widths it reads,
turns the other arms off, keeps the fake lines' gross R and fill minute, and writes into analysis/output/<slug>/<SET>/.

    set LS_EXT_TO=2026-12-02                (PowerShell: $env:LS_EXT_TO='2026-12-02')
    python scripts/line-edge-gold-vs-eur/run.py EURUSD          (then GOLD, NQ; each runs Q then J)
    python scripts/line-edge-gold-vs-eur/run.py EURUSD check    (data checks only: widths, sigma_J, no outcomes)
    python scripts/line-edge-gold-vs-eur/run.py summary         (after all three: BH on A1, results.json, tables)
"""
import os, sys, json, types, time
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

os.environ.setdefault("LS_EXT_TO", "2026-12-02")
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-edge-gold-vs-eur"
SEED, B, BLOCK = 20261208, 2000, 63
START, IS_END, END = pd.Timestamp("2021-01-01"), 2022, pd.Timestamp("2026-12-02")
HL_M = {50: 1.572, 75: 2.049, 90: 2.50}
CL_M = {50: 0.6745, 75: 1.1503, 90: 1.645}
SESS = (("asia", 0, 7), ("london", 7, 13), ("ny", 13, 22))
SYMS = ("EURUSD", "GOLD", "NQ")

sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402

L = extend.apply()
assert str(extend.NEW_LOCK.date()) == "2026-12-02", "set LS_EXT_TO=2026-12-02 (the nt8fix build)"
WDIR = extend.EXT / "widths"


def load_engine():
    """run.py with three text patches (asserted): GC base_3m off; fake trades also keep gross R and fill minute."""
    p = ROOT / "scripts/line-system-tick-3mkt/run.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = '    if sym == "GOLD":\n        extra["base_3m"]'
    b = "                            fake[(p, a)].append((d, float(r[5]), cov))\n"
    c = 'if __name__ == "__main__":'
    assert s.count(a) == 1 and s.count(b) == 1 and s.count(c) == 1
    s = s.replace(a, '    if False:\n        extra["base_3m"]')
    s = s.replace(b, b + "                            FAKEX.setdefault((p, a), []).append("
                         "(d, float(r[5]), float(r[6]), int(um[f_m])))\n")
    s = s.replace(c, "if False:")
    m = types.ModuleType("lege_engine"); m.__file__ = str(p); m.FAKEX = {}
    exec(compile(s, str(p), "exec"), m.__dict__)
    assert m.L is L, "engine did not pick up the extended ladder module"
    m.ARMS = {"base": (False, 1)}
    m.SEED, m.START, m.END = SEED, START, END
    m.load_bias = lambda sym: {}
    return m


M = load_engine()
S = M.S


# ── line sets ───────────────────────────────────────────────────────────────────────────────────────────────────────
def ny_days(sym):
    """NY-close daily OHLC (17:00 New York roll) from the same NT8 M1 the engine uses."""
    m = L.load_m1(sym, "F", "unadj")
    ny = m.index.tz_convert("America/New_York")
    day = pd.DatetimeIndex((ny + pd.Timedelta(hours=7)).tz_localize(None).normalize())
    g = m.groupby(day)
    D = pd.DataFrame({"open": g["open"].first(), "high": g["high"].max(), "low": g["low"].min(), "close": g["close"].last(),
                      "n": g["close"].size()})
    return D[(D.index.dayofweek < 5) & (D["n"] >= 60)]


def sigma_j(sym, dates):
    """sigma_J (% of price) for each London session date: mean of the last 3 NY-day true ranges / previous close
    / 1.596, using NY days strictly before the session date (NY day d closes 22:00 London d, after session d ends)."""
    D = ny_days(sym)
    h, l, c = D["high"], D["low"], D["close"]
    tr = pd.concat([h - l, (h - c.shift()).abs(), (l - c.shift()).abs()], axis=1).max(axis=1) / c.shift()
    a3 = (tr.rolling(3, min_periods=3).mean() / 1.596 * 100).to_numpy()
    idx = D.index.to_numpy()
    pos = np.searchsorted(idx, pd.to_datetime(dates).to_numpy(), side="left") - 1
    out = np.where(pos >= 0, a3[np.clip(pos, 0, None)], np.nan)
    return out, D


def widths(sym, which):
    W = pd.read_parquet(WDIR / f"F_{sym}.parquet")
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    if which == "J":
        sj, _ = sigma_j(sym, W["date"])
        for t in S.TIERS:
            W[f"cup{t}"] = CL_M[t] * sj; W[f"cdn{t}"] = CL_M[t] * sj; W[f"hl{t}"] = HL_M[t] * sj
        W["sig"] = sj
        W = W[np.isfinite(sj)].reset_index(drop=True)
    return W


def make_load(sym, which):
    W = widths(sym, which)
    DV, tick_raw = S.LT.sessions(sym)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
    return lambda _sym=sym: (W, DV, Dold, float(tick_raw))


def check(sym):
    WQ, WJ = widths(sym, "Q"), widths(sym, "J")
    m = WQ.merge(WJ, on="date", suffixes=("_q", "_j"))
    m = m[(m.date >= START) & (m.date <= END)]
    print(f"{sym}: Q rows {len(WQ)}, J rows {len(WJ)}, common {START.date()}..{END.date()} {len(m)}")
    for t in S.TIERS:
        for q in ("cup", "hl"):
            r = (m[f"{q}{t}_j"] / m[f"{q}{t}_q"]).describe()
            print(f"  {q}{t} J/Q ratio median {r['50%']:.3f}  p10 {m[f'{q}{t}_j'].div(m[f'{q}{t}_q']).quantile(.1):.3f}"
                  f"  p90 {m[f'{q}{t}_j'].div(m[f'{q}{t}_q']).quantile(.9):.3f}")
    print(f"  sig J/Q median {(m.sig_j / m.sig_q).median():.3f}; sigma_J NaN in window {int(np.isnan(m.sig_j).sum())}")
    _, D = sigma_j(sym, WQ["date"])
    print(f"  NY days {len(D)} ({D.index.min().date()}..{D.index.max().date()}), median bars/day {int(D.n.median())}")


# ── statistics ──────────────────────────────────────────────────────────────────────────────────────────────────────
def oos_days(dates):
    return sorted(d for d in pd.to_datetime(pd.Series(dates)).unique() if d.year > IS_END and START <= d <= END)


def daily(X, days, col):
    g = X.groupby("date")[col]
    return g.sum().reindex(days, fill_value=0).to_numpy(float), g.count().reindex(days, fill_value=0).to_numpy(float)


def boot(rng, days, X, col, Y=None, ycol=None):
    """Block bootstrap over the session calendar: CI of the trade-weighted mean of X[col]; with Y, of mean X - mean Y."""
    sx, nx = daily(X, days, col)
    if Y is not None: sy, ny = daily(Y, days, ycol or col)
    N = len(days); nb = int(np.ceil(N / BLOCK)); m = np.empty(B)
    for b in range(B):
        ii = (rng.integers(0, N - BLOCK + 1, nb)[:, None] + np.arange(BLOCK)).ravel()[:N]
        m[b] = sx[ii].sum() / max(nx[ii].sum(), 1)
        if Y is not None: m[b] -= sy[ii].sum() / max(ny[ii].sum(), 1)
    return [float(np.percentile(m, 5)), float(np.percentile(m, 95))], float((m <= 0).mean())


def london_hour(fill_u):
    t = pd.to_datetime(np.asarray(fill_u, np.int64) * 60, unit="s", utc=True).tz_convert("Europe/London")
    return np.asarray(t.hour)


def sess_of(h):
    out = np.full(len(h), "other", object)
    for name, a, b in SESS:
        out[(h >= a) & (h < b)] = name
    return out


def describe(sym, which, X, F, rng, days):
    oo = X[X.date.dt.year > IS_END]; isx = X[X.date.dt.year <= IS_END]
    oo = oo.assign(sess=sess_of(london_hour(oo.fill_u)))
    c = dict(IS_n=len(isx), IS_R=float(isx.R.mean()), IS_gross=float(isx.gR.mean()),
             OOS_n=len(oo), OOS_R=float(oo.R.mean()), OOS_gross=float(oo.gR.mean()),
             cost_R=float((oo.gR - oo.R).mean()))
    c["OOS_ci"], _ = boot(rng, days, oo, "R"); c["gross_ci"], c["gross_p"] = boot(rng, days, oo, "gR")
    fm, fg, fs = [], [], {s: [] for s, _, _ in SESS}
    for (p, a), v in F.items():
        f = pd.DataFrame(v, columns=["date", "R", "gR", "fill_u"])
        f = f[f.date.dt.year > IS_END]
        if not len(f): continue
        fm.append(f.R.mean()); fg.append(f.gR.mean())
        fss = sess_of(london_hour(f.fill_u))
        for s in fs:
            if (fss == s).any(): fs[s].append(float(f.gR[fss == s].mean()))
    c.update(fake_R=float(np.mean(fm)), fake_R_p95=float(np.percentile(fm, 95)),
             fake_gross=float(np.mean(fg)), fake_gross_p95=float(np.percentile(fg, 95)), fake_n=len(fm))
    c["by_session"] = {}
    for s, _, _ in SESS:
        z = oo[oo.sess == s]
        e = dict(n=len(z), gross=float(z.gR.mean()) if len(z) else np.nan, net=float(z.R.mean()) if len(z) else np.nan,
                 gross_sum=float(z.gR.sum()), fake_gross=float(np.mean(fs[s])) if fs[s] else np.nan,
                 fake_gross_p95=float(np.percentile(fs[s], 95)) if fs[s] else np.nan)
        e["gross_ci"] = boot(rng, days, z, "gR")[0] if len(z) >= 30 else None
        c["by_session"][s] = e
    tot = float(oo.gR.sum())
    for s in c["by_session"]:
        c["by_session"][s]["share_of_gross"] = c["by_session"][s]["gross_sum"] / tot if tot else np.nan
    c["by_year"] = X.groupby(X.date.dt.year).agg(n=("R", "size"), gross=("gR", "mean"), net=("R", "mean")).round(4) \
        .reset_index().values.tolist()
    return c, oo


def run(sym):
    t0 = time.time()
    res = {"seed": SEED, "sym": sym, "sets": {}}
    trades = {}
    for which in ("Q", "J"):
        out = OUT / which; out.mkdir(parents=True, exist_ok=True)
        M.OUT = out; M.FAKEX.clear(); M.J.load = make_load(sym, which)
        print(f"── {sym} line set {which} ──", flush=True)
        M.main(sym)
        X = pd.read_parquet(out / f"trades_{sym}_base.parquet"); X["date"] = pd.to_datetime(X["date"])
        F = {k: v for k, v in M.FAKEX.items()}
        pd.DataFrame([(p, a, *r) for (p, a), v in F.items() for r in v],
                     columns=["perm", "arm", "date", "R", "gR", "fill_u"]).to_parquet(out / f"fakes_{sym}.parquet")
        trades[which] = (X, F)
    rng = np.random.default_rng(SEED)
    days = oos_days(pd.concat([trades["Q"][0].date, trades["J"][0].date]))
    oo = {}
    for which, (X, F) in trades.items():
        res["sets"][which], oo[which] = describe(sym, which, X, F, rng, days)
    ci, p = boot(rng, days, oo["J"], "gR", oo["Q"], "gR")
    res["A1"] = dict(diff_gross=res["sets"]["J"]["OOS_gross"] - res["sets"]["Q"]["OOS_gross"], diff_ci=ci, p_one_sided=p,
                     J_above_fake_p95=bool(res["sets"]["J"]["OOS_gross"] > res["sets"]["J"]["fake_gross_p95"]))
    res["A2"] = {w: bool(res["sets"][w]["OOS_gross"] > res["sets"][w]["fake_gross_p95"]) for w in ("Q", "J")}
    res["minutes"] = round((time.time() - t0) / 60, 1)
    json.dump(res, open(OUT / f"results_{sym}.json", "w"), indent=1, default=float)
    print(json.dumps({k: res[k] for k in ("A1", "A2")}, default=float, indent=1))
    for w in ("Q", "J"):
        c = res["sets"][w]
        print(f"{sym} {w}: OOS net {c['OOS_R']:+.3f} {np.round(c['OOS_ci'], 3)} gross {c['OOS_gross']:+.3f} "
              f"{np.round(c['gross_ci'], 3)} cost {c['cost_R']:.3f}R n {c['OOS_n']} | fake gross {c['fake_gross']:+.3f} "
              f"p95 {c['fake_gross_p95']:+.3f} | IS net {c['IS_R']:+.3f}")
        for s, e in c["by_session"].items():
            print(f"    {s:6s} n {e['n']:4d} gross {e['gross']:+.3f} net {e['net']:+.3f} share {e['share_of_gross']:+.2f} "
                  f"fake {e['fake_gross']:+.3f}")
        print(f"    by year {c['by_year']}")


def bh(p, q=0.10):
    p = np.asarray(p, float); o = np.argsort(p); n = len(p); ok = np.zeros(n, bool)
    th = q * np.arange(1, n + 1) / n
    passed = np.flatnonzero(p[o] <= th)
    if len(passed): ok[o[: passed.max() + 1]] = True
    return ok


def summary():
    R = {s: json.load(open(OUT / f"results_{s}.json")) for s in SYMS}
    ps = [R[s]["A1"]["p_one_sided"] for s in SYMS]
    ok = bh(ps)
    out = {"seed": SEED, "markets": R, "A1_bh": {}}
    for s, k in zip(SYMS, ok):
        a = R[s]["A1"]
        g = bool(k and a["diff_ci"][0] > 0 and a["J_above_fake_p95"])
        out["A1_bh"][s] = dict(p=a["p_one_sided"], bh_pass=bool(k), gate=g, verdict="UNDERPOWERED" if g else "NULL")
    json.dump(out, open(OUT / "results.json", "w"), indent=1, default=float)
    print(json.dumps(out["A1_bh"], indent=1))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "summary": summary()
    elif len(a) > 1 and a[1] == "check": check(a[0])
    else: run(a[0] if a else "EURUSD")
