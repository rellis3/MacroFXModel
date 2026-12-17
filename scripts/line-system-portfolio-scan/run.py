"""line-system-portfolio-scan (forge/LINE_SYSTEM_PORTFOLIO_SCAN_PREREG.md): Jordan's 8-line system (line-system-tick-3mkt
arm `base`, tick fills, costs on) on 13 futures x stop windows 1m/2m/3m; per-market window picked on IS 2021-22, portfolio
of IS-positive markets judged OOS 2023 -> 2026-12-02 against shuffled-line portfolios.

    set LS_EXT_TO=2026-12-02
    python scripts/line-system-portfolio-scan/run.py SPX500 [1m 2m 3m]     one market, its windows
    python scripts/line-system-portfolio-scan/run.py summary              portfolio + per-market tables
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
OUT = ROOT / "analysis/output/line-system-portfolio-scan"
SEED, B, BLOCK, NFAKE = 20261209, 2000, 63, 20
START, IS_END, END = pd.Timestamp("2021-01-01"), 2022, pd.Timestamp("2026-12-02")
HALF2 = pd.Timestamp("2025-01-01")
SEEN = ("GOLD", "NQ", "EURUSD")
NEW = ("SPX500", "US30", "US2000", "GBPUSD", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF", "USDJPY")
SYMS = SEEN + NEW
WINS = ("1m", "2m", "3m")
EXTRA_PORTFOLIOS = []          # (label, markets): set by line-system-cfd-scan (H3)
DK = {"GOLD": "XAUUSD", "NQ": "USATECHIDXUSD", "EURUSD": "EURUSD", "SPX500": "USA500IDXUSD", "US30": "USA30IDXUSD",
      "US2000": "USSC2000IDXUSD", "DE30": "DEUIDXEUR", "GBPUSD": "GBPUSD", "AUDUSD": "AUDUSD", "NZDUSD": "NZDUSD",
      "USDCAD": "USDCAD", "USDCHF": "USDCHF", "USDJPY": "USDJPY"}

sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402

L = extend.apply()
assert str(extend.NEW_LOCK.date()) == "2026-12-02", "set LS_EXT_TO=2026-12-02"
WDIR = extend.EXT / "widths"


def load_engine():
    """run.py with asserted text patches: GC base_3m off; fake trades keep gross R; per-session spot tick for costs and
    floor (inverted futures: the engine's prices are spot, the file tick is not); __main__ off."""
    p = ROOT / "scripts/line-system-tick-3mkt/run.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = '    if sym == "GOLD":\n        extra["base_3m"]'
    b = "                            fake[(p, a)].append((d, float(r[5]), cov))\n"
    c = 'if __name__ == "__main__":'
    d = "            O, H, Lo, C, VB, sv, _ = x\n            if not (np.isfinite(sv) and sv > 0): continue\n"
    e = "    UM, POCd = utc_minutes_and_poc(sym, tick)\n"
    for k in (a, b, c, d, e):
        assert s.count(k) == 1, k
    s = s.replace(a, '    if False:\n        extra["base_3m"]')
    s = s.replace(b, b + "                            FAKEX.setdefault((p, a), []).append((d, float(r[5]), float(r[6])))\n")
    s = s.replace(c, "if False:")
    s = s.replace(d, d + "            si_, so, cm, floor = (costs[0], costs[1], costs[2], 5 * tick) if sym == 'GOLD' "
                         "else (_, _, _, 5 * _)\n")
    s = s.replace(e, "    UM, POCd = utc_minutes(sym), {}\n")
    m = types.ModuleType("lsps_engine"); m.__file__ = str(p); m.FAKEX = {}
    exec(compile(s, str(p), "exec"), m.__dict__)
    assert m.L is L
    m.ARMS = {"base": (False, 1)}
    m.SEED, m.START, m.END = SEED, START, END
    m.load_bias = lambda sym: {}
    m.DK = DK

    def utc_minutes(sym):
        mm, di, starts, ends = m.london_frame(sym)
        u = mm.index.as_unit("s").asi8 // 60
        return {di[s_]: u[s_:e_] for s_, e_ in zip(starts, ends)}
    m.utc_minutes = utc_minutes
    # LS_NOFETCH=1: never download inside a run (the Dukascopy feed can 503 for hours and the engine then waits 10 min
    # per round). Missing hours are recorded; prefetch.py downloads them; the run is repeated until coverage >= 97%.
    m.MISSING = set()
    if os.environ.get("LS_NOFETCH") == "1":
        def nofetch(self, hours, rounds=7, wait=600):
            m.MISSING.update(int(h) for h in hours)
            return {}
        m.Ticks.fetch = nofetch
    return m


M = load_engine()
S = M.S


def make_load(sym):
    W = pd.read_parquet(WDIR / f"F_{sym}.parquet")
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    DV, tick_raw = S.LT.sessions(sym)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
    return lambda _sym=sym: (W, DV, Dold, float(tick_raw)), DV


def run(sym, wins):
    loader, DV = make_load(sym)
    M.J.load = loader
    if os.environ.get("LS_LIST_ONLY") == "1":   # listing pass: real trades only, to find the tick hours to fetch
        M.NFAKE = 0
    tks = np.array([x[6] for x in DV.values()]); o0 = np.array([x[0][0] for x in DV.values()])
    print(f"-- {sym}: sessions {len(DV)}, spot tick median {np.nanmedian(tks):.6g}, open median {np.median(o0):.6g}",
          flush=True)
    for w in wins:
        od = OUT / sym / w; od.mkdir(parents=True, exist_ok=True)
        M.OUT = od; M.WIN = {sym: w}; M.FAKEX.clear(); M.MISSING.clear()
        print(f"-- {sym} window {w} --", flush=True)
        M.main(sym)
        (od / "missing_hours.txt").write_text("\n".join(map(str, sorted(M.MISSING))), encoding="utf-8")
        X = pd.read_parquet(od / f"trades_{sym}_base.parquet")
        print(f"   coverage {X['cov'].mean() * 100:.1f}% ({len(X)} trades), missing hours {len(M.MISSING)}", flush=True)
        rows = [(p, d, r, g) for (p, a), v in M.FAKEX.items() for (d, r, g) in v]
        pd.DataFrame(rows, columns=["perm", "date", "R", "gR"]).to_parquet(od / "fakes.parquet")


# ── summary ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def oos_calendar():
    days = set()
    for sym in SYMS:
        for w in WINS:
            f = OUT / sym / w / f"trades_{sym}_base.parquet"
            if f.exists():
                X = pd.read_parquet(f, columns=["date"]); days |= set(pd.to_datetime(X.date))
    return sorted(d for d in days if d.year > IS_END and d <= END)


def boot_mean(rng, days, X, col="R"):
    g = X.groupby("date")[col]
    s = g.sum().reindex(days, fill_value=0).to_numpy(float); n = g.count().reindex(days, fill_value=0).to_numpy(float)
    N = len(days); nb = int(np.ceil(N / BLOCK)); m = np.empty(B)
    for b in range(B):
        ii = (rng.integers(0, N - BLOCK + 1, nb)[:, None] + np.arange(BLOCK)).ravel()[:N]
        m[b] = s[ii].sum() / max(n[ii].sum(), 1)
    return [float(np.percentile(m, 5)), float(np.percentile(m, 95))], float((m <= 0).mean())


def top_cut(r):
    r = np.sort(np.asarray(r))[::-1]; return float(r[int(np.ceil(0.01 * len(r))):].sum())


def bh(p, q=0.10):
    p = np.asarray(p); n = len(p); o = np.argsort(p); ok = np.zeros(n, bool)
    th = q * np.arange(1, n + 1) / n; k = np.flatnonzero(p[o] <= th)
    if len(k): ok[o[:k.max() + 1]] = True
    return ok


def summary():
    rng = np.random.default_rng(SEED)
    days = oos_calendar()
    T, F = {}, {}
    for sym in SYMS:
        for w in WINS:
            f = OUT / sym / w / f"trades_{sym}_base.parquet"
            if not f.exists(): continue
            X = pd.read_parquet(f); X["date"] = pd.to_datetime(X.date); X["sym"] = sym
            X = X[(X.date >= START) & (X.date <= END)]
            Fk = pd.read_parquet(OUT / sym / w / "fakes.parquet"); Fk["date"] = pd.to_datetime(Fk.date)
            T[(sym, w)] = X; F[(sym, w)] = Fk[(Fk.date > pd.Timestamp(f"{IS_END}-12-31")) & (Fk.date <= END)]
    rows = []
    for (sym, w), X in T.items():
        isx, oo = X[X.date.dt.year <= IS_END], X[X.date.dt.year > IS_END]
        rows.append(dict(sym=sym, win=w, IS_n=len(isx), IS_R=float(isx.R.mean()) if len(isx) else np.nan,
                         OOS_n=len(oo), OOS_R=float(oo.R.mean()) if len(oo) else np.nan,
                         OOS_gross=float(oo.gR.mean()) if len(oo) else np.nan,
                         cost_R=float((oo.gR - oo.R).mean()) if len(oo) else np.nan))
    G = pd.DataFrame(rows)
    pick = {}
    for sym, g in G.groupby("sym"):
        g = g.dropna(subset=["IS_R"])
        if not len(g): continue
        best = g.IS_R.max(); cand = g[np.isclose(g.IS_R, best)]
        pick[sym] = "2m" if "2m" in set(cand.win) else cand.win.iloc[0]
    per = []
    for sym in SYMS:
        if sym not in pick: continue
        w = pick[sym]; X = T[(sym, w)]; oo = X[X.date.dt.year > IS_END]; isx = X[X.date.dt.year <= IS_END]
        ci, p = boot_mean(rng, days, oo) if len(oo) else ([np.nan, np.nan], np.nan)
        gci, _ = boot_mean(rng, days, oo, "gR") if len(oo) else ([np.nan, np.nan], np.nan)
        fm = F[(sym, w)].groupby("perm").R.mean()
        short = M.ER.SHORT_V[oo.k.astype(int)] if len(oo) else np.zeros(0, bool)
        per.append(dict(sym=sym, seen=sym in SEEN, win=w, IS_n=len(isx), IS_R=float(isx.R.mean()) if len(isx) else np.nan,
                        OOS_n=len(oo), OOS_R=float(oo.R.mean()) if len(oo) else np.nan, OOS_ci=ci, p=p,
                        OOS_gross=float(oo.gR.mean()) if len(oo) else np.nan, gross_ci=gci,
                        cost_R=float((oo.gR - oo.R).mean()) if len(oo) else np.nan,
                        fake_mean=float(fm.mean()) if len(fm) else np.nan,
                        fake_p95=float(np.percentile(fm, 95)) if len(fm) else np.nan,
                        longs=float(oo.R[~short].mean()) if len(oo) else np.nan,
                        shorts=float(oo.R[short].mean()) if len(oo) else np.nan,
                        cov=float(X["cov"].mean() * 100) if len(X) else np.nan,
                        by_year=X.groupby(X.date.dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist(),
                        valid=bool((float(X["cov"].mean() * 100) if len(X) else 0) >= M.MIN_COV and len(fm)),
                        # A market with no tick path is the worst-case order, not a measurement: it can never
                        # join the portfolio, whatever its IS mean looks like (2026-12-17 audit).
                        in_sel=bool(len(isx) >= 30 and isx.R.mean() > 0
                                    and (float(X["cov"].mean() * 100) if len(X) else 0) >= M.MIN_COV
                                    and len(fm))))
    P = pd.DataFrame(per)
    P["bh"] = bh(P.p.fillna(1).to_numpy())
    invalid = P[~P.valid]
    if len(invalid):
        print(f"\n!! {len(invalid)} of {len(P)} markets are NOT measurements and are excluded from every "
              f"portfolio (tick coverage < {M.MIN_COV:g}% or no shuffled-line controls):", flush=True)
        for _, r_ in invalid.iterrows():
            print(f"     {r_.sym:8s} cov {r_.cov:5.1f}%  controls {0 if np.isnan(r_.fake_mean) else 1}  "
                  f"(reported OOS {r_.OOS_R:+.3f} is the worst-case order, not a result)", flush=True)
        print("   Run prefetch.py, then re-run those markets before reading any verdict.\n", flush=True)

    def portfolio(markets, label):
        if not markets: return dict(label=label, markets=[], verdict_gate="empty")
        X = pd.concat([T[(s, pick[s])] for s in markets]); oo = X[X.date.dt.year > IS_END]
        ci, p = boot_mean(rng, days, oo)
        fk = pd.concat([F[(s, pick[s])] for s in markets]).groupby("perm").R.mean()
        h1, h2 = oo[oo.date < HALF2], oo[oo.date >= HALF2]
        r = dict(label=label, markets=list(markets), n=len(oo), mean=float(oo.R.mean()), ci=ci, p=p,
                 gross=float(oo.gR.mean()), tot=float(oo.R.sum()), wo_top1=top_cut(oo.R),
                 fake_mean=float(fk.mean()), fake_p95=float(np.percentile(fk, 95)),
                 half1=float(h1.R.mean()) if len(h1) else np.nan, half2=float(h2.R.mean()) if len(h2) else np.nan,
                 IS_mean=float(X[X.date.dt.year <= IS_END].R.mean()),
                 by_year=X.groupby(X.date.dt.year).R.agg(["count", "mean", "sum"]).round(3).reset_index().values.tolist())
        r["gates"] = dict(G1=ci[0] > 0, G2=r["wo_top1"] > 0, G3=r["mean"] > r["fake_p95"],
                          G4=bool(r["half1"] > 0 and r["half2"] > 0))
        r["all_pass"] = all(r["gates"].values())
        return r

    sel = [s for s in P[P.in_sel].sym]
    H1 = portfolio(sel, "H1 P_sel (IS-positive)")
    H2 = portfolio([s for s in sel if s in NEW], "H2 P_sel new markets only")
    ALL = portfolio(list(P.sym), "all 13 (no selection)")
    HS = portfolio([s for s in P[P.OOS_R > P.fake_p95].sym], "hindsight: OOS > fake p95 (not a test)")
    EX = [portfolio([m for m in mk if m in pick], lab) for lab, mk in EXTRA_PORTFOLIOS]
    if not sel: verdict = "NULL"
    elif H1["all_pass"] and H2.get("all_pass") and H1["n"] >= 100: verdict = "VALIDATED"
    elif H1["all_pass"]: verdict = "UNDERPOWERED"
    else: verdict = "NULL"
    res = dict(seed=SEED, picks=pick, grid=G.to_dict("records"), per_market=P.to_dict("records"),
               H1=H1, H2=H2, all13=ALL, hindsight=HS, verdict=verdict)
    res["extra"] = EX
    json.dump(res, open(OUT / "results.json", "w"), indent=1, default=lambda x: x.item() if hasattr(x, "item") else str(x))
    pd.set_option("display.width", 250); pd.set_option("display.max_columns", 30)
    print(G.round(3).to_string())
    print(P.drop(columns=["by_year"]).round(3).to_string())
    for r in (H1, H2, ALL, HS, *EX):
        print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items() if k != "by_year"})
    print("VERDICT", verdict)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "summary":
        summary()
    else:
        run(a[0], a[1:] or list(WINS))
