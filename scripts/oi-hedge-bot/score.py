"""oi-hedge-bot stage 2. Prereg forge/OI_HEDGE_BOT_PREREG.md.
  python score.py --power    the bot on SHIFTED lines only: trade counts and spread of results (no real line is traded)
  python score.py            the scored run -> analysis/output/oi-hedge-bot/{results.json,trades.csv,trades.json}
"""
import json, sys
from lib import *
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception: pass
B, NB, BAR = 4000, 40, 0.10      # A1: 40 borrowed-day runs (100 in the first run), for run time
S = pd.read_parquet(DATA / "sessions.parquet"); S = S.sort_values(["date", "fk"]).reset_index(drop=True)
BARS = {(r.fk, r.date): day_bars(r.fk, r.start, r.cut) for r in S.itertuples()}
GRP = lambda fk: "index" if fk in IDX else "gold" if fk == "GOLD" else "fx"


def run(shift=0.0, vol_filter=True, extra=0.0, borrow=None):
    out = []
    for j, r in enumerate(S.itertuples()):
        out += run_day(r, BARS[(r.fk, r.date)], levels(r, shift, None if borrow is None else S.iloc[borrow[j]]), vol_filter, extra)
    T = pd.DataFrame(out)
    if len(T): T["grp"] = T.fk.map(GRP)
    return T


def boot(T, T2=None, seed=SEED):
    """mean R a trade with a 95% interval from resampling whole dates; with T2, the difference of the two means"""
    days = np.array(sorted(S.date.unique())); ix = {d: k for k, d in enumerate(days)}
    def agg(X):
        s = np.zeros(len(days)); n = np.zeros(len(days))
        if len(X):
            np.add.at(s, X.date.map(ix).to_numpy(), X.R.to_numpy()); np.add.at(n, X.date.map(ix).to_numpy(), 1)
        return s, n
    s, n = agg(T); rng = np.random.default_rng(seed); k = rng.integers(0, len(days), (B, len(days)))
    m = lambda s, n: s[k].sum(1) / np.maximum(n[k].sum(1), 1)
    est = s.sum() / max(n.sum(), 1); d = m(s, n)
    if T2 is not None:
        s2, n2 = agg(T2); est -= s2.sum() / max(n2.sum(), 1); d = d - m(s2, n2)
    return dict(est=round(float(est), 4), lo=round(float(np.percentile(d, 2.5)), 4), hi=round(float(np.percentile(d, 97.5)), 4), n=int(n.sum()), se=round(float(d.std()), 4))


if "--power" in sys.argv:
    P = {str(s): run(s) for s in SHIFTS}; A = pd.concat(P.values())
    se = float(np.mean([boot(t)["se"] for t in P.values()]))
    out = dict(trades_per_run={k: len(v) for k, v in P.items()}, mean_trades=float(np.mean([len(v) for v in P.values()])), sd_R=round(float(A.R.std()), 3), se_mean_R=round(se, 4), mde_80=round(2.8 * se, 3),
               by_kind=(A.groupby("kind").size() / len(SHIFTS)).round(1).to_dict(), by_group=(A.groupby("grp").size() / len(SHIFTS)).round(1).to_dict(),
               exits=(A.why.value_counts(normalize=True)).round(3).to_dict(), long_share=round(float((A.side > 0).mean()), 3))
    (OUT / "power.json").write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1)); sys.exit()

T = run(); U = run(vol_filter=False); T2 = run(extra=1.0)
SH = pd.concat([run(s).assign(shift=s) for s in SHIFTS]); SHU = pd.concat([run(s, vol_filter=False).assign(shift=s) for s in SHIFTS])
rng = np.random.default_rng(SEED); by = {fk: g.index.to_numpy() for fk, g in S.groupby("fk")}; pos = {fk: {i: k for k, i in enumerate(v)} for fk, v in by.items()}
bor = []
for _ in range(NB):                                             # every level set borrowed from another day of the same market, at least 5 sessions away
    idx = np.empty(len(S), int)
    for fk, v in by.items():
        for k, i in enumerate(v):
            c = np.concatenate([v[:max(k - 4, 0)], v[k + 5:]]); idx[i] = rng.choice(c) if len(c) else i
    X = run(borrow=idx); bor.append(X.R.mean() if len(X) else 0.0)
bor = np.array(bor)
days = sorted(S.date.unique()); half = days[len(days) // 2]
p = boot(T); e = boot(T, SH); tot = T.groupby("fk").R.sum(); best = tot.idxmax()
h1, h2 = T[T.date < half].R.mean(), T[T.date >= half].R.mean()
gates = dict(G1_net_above_zero=p["lo"] > 0, G2_beats_shifted_lines=e["lo"] > 0, G3_both_halves=bool(h1 > 0 and h2 > 0), G4_double_cost=bool(T2.R.mean() > 0), G5_without_best_market=bool(T[T.fk != best].R.mean() > 0))
verdict = "VALIDATED" if all(gates.values()) else "NULL" if p["hi"] < BAR else "UNDERPOWERED"
def cell(X, Y): return dict(**boot(X), minus_shifted=boot(X, Y), win=round(float((X.R > 0).mean()), 3) if len(X) else None)
sec = {"unfiltered": cell(U, SHU)}
for k, g in T.groupby("kind"): sec["kind_" + k] = cell(g, SH[SH.kind == k])
for k in ("A", "C"):
    for sd, nm in ((1, "long"), (-1, "short")): sec[f"kind_{k}_{nm}"] = cell(T[(T.kind == k) & (T.side == sd)], SH[(SH.kind == k) & (SH.side == sd)])
for k, g in T.groupby("grp"): sec["group_" + k] = cell(g, SH[SH.grp == k])
for k, g in T.groupby("fk"): sec["market_" + k] = cell(g, SH[SH.fk == k])
res = dict(slug="oi-hedge-bot", seed=SEED, B=B, mde=0.20, sessions=len(S), dates=len(days), first=days[0], last=days[-1], verdict=verdict, gates=gates,
           primary=dict(**p, win=round(float((T.R > 0).mean()), 3), mean_em=round(float(T.pnl_em.mean()), 4), total_R=round(float(T.R.sum()), 1), exits=T.why.value_counts().to_dict(),
                        half1=round(float(h1), 4), half2=round(float(h2), 4), double_cost=round(float(T2.R.mean()), 4), best_market=best, without_best=round(float(T[T.fk != best].R.mean()), 4),
                        long_share=round(float((T.side > 0).mean()), 3)),
           vs_shifted=dict(**e, shifted_mean=round(float(SH.R.mean()), 4), shifted_trades=len(SH), by_shift=SH.groupby("shift").R.mean().round(4).to_dict()),
           borrowed_days=dict(runs=NB, mean=round(float(bor.mean()), 4), p95=round(float(np.percentile(bor, 95)), 4), real_percentile=round(float((bor < T.R.mean()).mean() * 100), 1)),
           secondary=sec, bar=BAR)
(OUT / "results.json").write_text(json.dumps(res, indent=1, default=str))
cols = ["fk", "date", "kind", "side", "level", "t_signal", "t_entry", "entry", "stop", "target", "t_exit", "exit", "why", "R", "pnl_em", "em"]
T[cols].to_csv(OUT / "trades.csv", index=False)
lv = {(r.fk, r.date): {k: (None if not np.isfinite(v) else round(float(v), 6)) for k, v in levels(r).items()} | {"em": round(float(r.em), 6), "p": float(r.p), "vol": int(r.vol)} for r in S.itertuples()}
J = {}
for (fk, d), g in T.groupby(["fk", "date"]):
    J.setdefault(fk, {})[d] = dict(levels=lv[(fk, d)], trades=[dict(kind=x.kind, side=int(x.side), level=round(x.level, 6), tIn=int(x.t_entry.timestamp()), tOut=int(x.t_exit.timestamp()), entry=round(x.entry, 6), stop=round(x.stop, 6),
                                                                  target=round(x.target, 6), exit=round(x.exit, 6), why=x.why, R=round(float(x.R), 2)) for x in g.itertuples()])
for (fk, d), v in lv.items(): J.setdefault(fk, {}).setdefault(d, dict(levels=v, trades=[]))
(OUT / "trades.json").write_text(json.dumps(dict(slug="oi-hedge-bot", verdict=verdict, first=days[0], last=days[-1], meanR=p["est"], lo=p["lo"], hi=p["hi"], n=p["n"], shiftedMeanR=round(float(SH.R.mean()), 4), markets=J), separators=(",", ":")))
print(json.dumps({k: v for k, v in res.items() if k != "secondary"}, indent=1, default=str))
for k, v in sec.items(): print(f"{k:22s} n {v['n']:4d} R {v['est']:+.3f} [{v['lo']:+.3f}, {v['hi']:+.3f}]  vs shifted {v['minus_shifted']['est']:+.3f} [{v['minus_shifted']['lo']:+.3f}, {v['minus_shifted']['hi']:+.3f}]")
