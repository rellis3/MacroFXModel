"""line-poke-size-nq-6e (forge/LINE_POKE_SIZE_NQ_6E_PREREG.md): 10 poke sizes on NQ and 6E, on the line-system-portfolio-scan
engine (line-system-tick-3mkt base, widths to 2026-12-02). Pick on IS 2021-22, judge the pick on OOS 2023 -> 2026-12-02.

    set LS_EXT_TO=2026-12-02
    python scripts/line-poke-size-nq-6e/run.py NQ          (then EURUSD)
    python scripts/line-poke-size-nq-6e/run.py summary
"""
import os, sys, json, types, importlib.util
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
_sp = importlib.util.spec_from_file_location("lsps", ROOT / "scripts/line-system-portfolio-scan/run.py")
PS = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(PS)
M = PS.M
OUT = ROOT / "analysis/output/line-poke-size-nq-6e"
SEED, B, BLOCK = 20261209, 2000, 63
WIN = {"NQ": "2m", "EURUSD": "1m"}
ARMS = [("pct05", .05, 0), ("pct10", .10, 0), ("pct20", .20, 0), ("pct35", .35, 0), ("pct50", .50, 0),
        ("t03", 0, 3), ("t06", 0, 6), ("t10", 0, 10), ("t15", 0, 15), ("t25", 0, 25)]
BASE = "pct10"


def er_with_poke(f, d):
    """line-system-tick-3mkt engine() (tmode 4 patch) plus the poke patch of gold-line-poke-size."""
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = "zmin=-1e9, q=-1.0, u=np.zeros(1)):"
    b = "        elif tmode == 2: tp = VB[j]\n"
    assert s.count(a) == 1 and s.count(b) == 1 and s.count("0.10 * S_[k]") == 3
    s = s.replace(a, "zmin=-1e9, q=-1.0, u=np.zeros(1), poc=np.nan):")
    s = s.replace(b, b + "        elif tmode == 4: tp = poc if ((sh and poc < entry) or ((not sh) and poc > entry)) "
                         "else VB[j] + sgn * 0.5 * sv\n")
    s = s.replace("0.10 * S_[k]", f"({f!r} * S_[k] + {d!r})")
    m = types.ModuleType(f"er_poke_{f}_{d}"); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


def run(sym):
    loader, DV = PS.make_load(sym)
    M.J.load = loader
    tick = float(loader()[3])
    M.NFAKE = 0; M.WIN = {sym: WIN[sym]}
    for name, f, nt in ARMS:
        od = OUT / sym / name; od.mkdir(parents=True, exist_ok=True)
        if (od / f"trades_{sym}_base.parquet").exists():
            print(f"-- {sym} {name}: done already", flush=True); continue
        M.ER = er_with_poke(float(f), float(nt * tick))
        M.OUT = od; M.MISSING.clear()
        print(f"-- {sym} {name}: f {f} ticks {nt} (tick {tick:g})", flush=True)
        M.main(sym)
        (od / "missing_hours.txt").write_text("\n".join(map(str, sorted(M.MISSING))), encoding="utf-8")


def summary():
    rng = np.random.default_rng(SEED); res = {}
    for sym in WIN:
        T = {}
        for name, _, _ in ARMS:
            fp = OUT / sym / name / f"trades_{sym}_base.parquet"
            if fp.exists():
                X = pd.read_parquet(fp); X["date"] = pd.to_datetime(X.date)
                T[name] = X[(X.date >= PS.START) & (X.date <= PS.END)]
        if not T: continue
        days = sorted({d for X in T.values() for d in X.date if d.year > PS.IS_END})
        rows = []
        for name, X in T.items():
            isx, oo = X[X.date.dt.year <= PS.IS_END], X[X.date.dt.year > PS.IS_END]
            rows.append(dict(arm=name, IS_n=len(isx), IS_R=float(isx.R.mean()), OOS_n=len(oo), OOS_R=float(oo.R.mean()),
                             OOS_gross=float(oo.gR.mean()), cov=float(X["cov"].mean() * 100)))
        G = pd.DataFrame(rows)
        ok = G[G.IS_n >= 150]
        pick = ok.loc[ok.IS_R.idxmax(), "arm"] if len(ok) else BASE
        oo = T[pick][T[pick].date.dt.year > PS.IS_END]; ob = T[BASE][T[BASE].date.dt.year > PS.IS_END]

        def ds(X):
            g = X.groupby("date").R
            return g.sum().reindex(days, fill_value=0).to_numpy(), g.count().reindex(days, fill_value=0).to_numpy()
        sp, npk = ds(oo); sb, nb = ds(ob); N = len(days); k = int(np.ceil(N / BLOCK)); m = np.empty(B); dd = np.empty(B)
        for b in range(B):
            ii = (rng.integers(0, N - BLOCK + 1, k)[:, None] + np.arange(BLOCK)).ravel()[:N]
            m[b] = sp[ii].sum() / max(npk[ii].sum(), 1); dd[b] = m[b] - sb[ii].sum() / max(nb[ii].sum(), 1)
        ci = np.percentile(m, [5, 95]).tolist(); dci = np.percentile(dd, [5, 95]).tolist()
        g = dict(G1=ci[0] > 0, G2=(dci[0] > 0) if pick != BASE else None, G3=PS.top_cut(oo.R) > 0)
        verdict = "UNDERPOWERED" if all(v for v in g.values() if v is not None) else "NULL"
        res[sym] = dict(pick=pick, OOS_R=float(oo.R.mean()), ci=ci, diff_ci=dci, wo_top1=PS.top_cut(oo.R), gates=g,
                        verdict=verdict, grid=G.to_dict("records"),
                        by_year=T[pick].groupby(T[pick].date.dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist())
        print(sym); print(G.round(3).to_string()); print({k: v for k, v in res[sym].items() if k not in ("grid",)})
    json.dump(res, open(OUT / "results.json", "w"), indent=1, default=lambda x: x.item() if hasattr(x, "item") else str(x))


if __name__ == "__main__":
    if sys.argv[1] == "summary": summary()
    else: run(sys.argv[1])
