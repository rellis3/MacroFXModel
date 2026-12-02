"""line-system-mae-pct-stop (forge/LINE_SYSTEM_MAE_PCT_STOP_PREREG.md): Jordan's 8-line system (R-T1 of
line-system-target-stop-pick) with the stop at the rolling P75 / P90 of each line's MAE instead of the median.
Engine, lines, entry, tick fills, costs, windows: line-system-target-stop-pick, unchanged.

    python scripts/line-system-mae-pct-stop/run.py SYM [check]     (GOLD | NQ | EURUSD)
"""
import sys, json, time, importlib.util
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-system-mae-pct-stop"
SEED, B, BLOCK, NFAKE, MAXPASS = 20261202, 2000, 63, 20, 5
START, END, IS_END = pd.Timestamp("2021-01-01"), pd.Timestamp("2026-08-21"), 2022
ARMS = {"P50": 0.50, "P75": 0.75, "P90": 0.90, "JF": None}
GATED = ("P75", "P90")
JFIX = {"GOLD": 75, "NQ": 150, "EURUSD": 24}     # ticks, Misc/mae_analysis.py (6E: 12 pips = 24 ticks)
COMM_6E_ALT = 0.4                                # ticks, descriptive cost check


def _imp(name, rel):
    sp = importlib.util.spec_from_file_location(name, ROOT / rel)
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


TSP = _imp("tsp_for_pct", "scripts/line-system-target-stop-pick/run.py")
ER, S, J, M3, R_ = TSP.ER, TSP.S, TSP.J, TSP.M3, TSP.R_
LEVELS, NL = TSP.LEVELS, TSP.NL
WIN = TSP.WIN; TMODE_VWAP = TSP.TMODE["T1"]; PERM_SEED = TSP.PERM_SEED
REF = ROOT / "analysis/output/line-system-target-stop-pick"


def rolling_q(T, nsess, win, q):
    """As gold-rolling-mae-window rolling_stops(mode 'usd'), per line, with np.quantile(q) in place of the median."""
    w = R_.WINS[win]
    val = T["mae"].to_numpy(); si = T["si"].to_numpy(); lev = T["level"].to_numpy()
    out = np.full((NL, nsess), np.nan)
    for li, L_ in enumerate(LEVELS):
        m = lev == L_; v, s = val[m], si[m]
        o = np.argsort(s, kind="stable"); v, s = v[o], s[o]
        last = np.nan; lo = hi = 0
        for k in range(nsess):
            while hi < len(s) and s[hi] < k: hi += 1
            while lo < hi and s[lo] < k - w: lo += 1
            if hi > lo: last = float(np.quantile(v[lo:hi], q))
            out[li, k] = last
    return out


def stops_for(T, nsess, win):
    return {a: rolling_q(T, nsess, win, q) for a, q in ARMS.items() if q is not None}


def main(sym, check=False):
    t0 = time.time(); OUT.mkdir(parents=True, exist_ok=True)
    W, DV, Dold, tick = J.load(sym)
    nsess = len(W); dates = pd.to_datetime(W["date"]).to_numpy()
    costs = (0.10, 0.10, 0.12) if sym == "GOLD" else (tick, tick, tick); floor = 5 * tick
    UM, POCd = M3.utc_minutes_and_poc(sym, tick)
    pdays = sorted(POCd); prev = {pdays[i]: POCd[pdays[i - 1]] for i in range(1, len(pdays))}
    cols = {q: W[[f"{q}{t}" for t in S.TIERS]].to_numpy() for q in ("oh", "ol", "cup", "cdn", "hl")}
    sig = W["sig"].to_numpy()
    TK = M3.Ticks(sym); win = WIN[sym]

    prng = np.random.default_rng(PERM_SEED); yrs = pd.DatetimeIndex(dates).year.to_numpy()
    perms = []
    for _ in range(NFAKE):
        perm = np.arange(nsess)
        for y in np.unique(yrs):
            mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
        perms.append(perm)
    T_real = R_.touches(Dold, W, None)
    ST_real = stops_for(T_real, nsess, win)

    log = []
    def say(s):
        print(s, flush=True); log.append(s)
    say(f"{sym}: {nsess} sessions, window {win}, arms {list(ARMS)}, JF {JFIX[sym]} ticks, costs {costs}")

    ign, cs, _ = ER.VARIANTS["fill_any"]
    out = np.zeros((64, 12)); cnt = np.zeros(5, np.int64)
    si_, so, cm = costs
    clean = lambda v: np.where(J.MASK8 & np.isfinite(v), np.maximum(v, floor), np.nan)
    jf = clean(np.full(NL, JFIX[sym] * tick))

    def one_pass(with_fakes, STf=None):
        real = {a: [] for a in ARMS}; fake = {(p, a): [] for p in range(NFAKE) for a in ARMS}
        ntm = {"tick": 0, "fallback": 0}; skipped = 0
        for si in range(nsess):
            d = pd.Timestamp(dates[si])
            if d < START or d > END: continue
            x = DV.get(d)
            if x is None: continue
            O, H, Lo, C, VB, sv, _ = x
            if not (np.isfinite(sv) and sv > 0): continue
            um = UM.get(d)
            if um is None or len(um) != len(O): skipped += 1; continue
            pocv = prev.get(d, np.nan)
            xp, mi, used = TK.path_for(O, H, Lo, C, um)
            ntm["tick"] += int(used.sum()); ntm["fallback"] += int((~used).sum())
            VBt = VB[mi]
            jobs = [(-1, si)] + ([(p, perms[p][si]) for p in range(NFAKE)] if with_fakes else [])
            for p, iw in jobs:
                if not all(np.all(np.isfinite(cols[q][iw])) for q in cols) or not np.isfinite(sig[iw]): continue
                o = O[0]; sg = sig[iw] / 100 * o
                P = S.E.build_P(H, Lo, o, {q: cols[q][iw] for q in cols})
                Pt = np.ascontiguousarray(P[:, mi])
                STs = ST_real if p < 0 else STf[p]
                for a in ARMS:
                    st = jf if a == "JF" else clean(STs[a][:, si])
                    if not np.isfinite(st).any(): continue
                    nt = ER.sim2(xp, xp, xp, xp, VBt, sv, Pt, ER.SHORT_V, st, sg, o, TMODE_VWAP, 0, si_, so, cm, out, cnt,
                                 ER.FAMID, ign, cs, -1e9, -1.0, np.zeros(1), pocv, np.zeros(NL))
                    for r in out[:nt]:
                        a_m, f_m, e_m = mi[int(r[7])], mi[int(r[8])], mi[int(r[9])]
                        cov = bool(used[a_m] and used[f_m] and used[e_m])
                        if p < 0:
                            real[a].append((d, si, int(um[a_m]), int(um[f_m]), int(um[e_m]), cov, pocv) + tuple(r))
                        else:
                            fake[(p, a)].append((d, float(r[5])))
        cols_ = ["date", "si", "arm_u", "fill_u", "exit_u", "cov", "poc", "k", "entry", "exit", "S", "oc", "R", "gR",
                 "armbar", "fillbar", "exitbar", "tp", "notgt"]
        return {a: pd.DataFrame(v, columns=cols_) for a, v in real.items()}, fake, ntm, skipped

    if check:
        med = R_.rolling_stops(T_real, nsess, "usd", wins=[win])[win]
        ref = np.array([med[l] for l in LEVELS])
        same_q = np.allclose(ref, ST_real["P50"], equal_nan=True)
        say(f"  q=0.5 builder equals rolling_stops median: {same_q}")
        Rr, _, ntm, _ = one_pass(False)
        A = Rr["P50"].reset_index(drop=True); Bf = pd.read_parquet(REF / f"trades_{sym}_R-T1.parquet").reset_index(drop=True)
        same = len(A) == len(Bf) and np.allclose(A.R.to_numpy(), Bf.R.to_numpy()) and (A.date.values == pd.to_datetime(Bf.date).values).all()
        say(f"  control P50 vs target-stop-pick R-T1: n {len(A)} / {len(Bf)}, identical {same}")
        for a, X in Rr.items():
            say(f"  {a}: trades {len(X)}, median stop {np.median(X.S) / tick:.0f} ticks, cov {X['cov'].mean() * 100:.1f}%")
        return

    for it in range(MAXPASS):
        Rr, _, ntm, skipped = one_pass(False)
        miss = set()
        for X in Rr.values():
            for col in ("arm_u", "fill_u", "exit_u"):
                for h in set((X[col] // 60).tolist()):
                    if not TK.path(int(h))[0].exists(): miss.add(int(h))
        cov = {a: round(float(X["cov"].mean() * 100), 1) if len(X) else np.nan for a, X in Rr.items()}
        say(f"pass {it + 1}: coverage {cov}, missing hours {len(miss)}, minutes tick/fallback {ntm['tick']}/{ntm['fallback']}, "
            f"skipped {skipped}, {(time.time() - t0) / 60:.0f} min")
        if not miss: break
        fr = TK.fetch(miss); say(f"  fetched {fr}")
        if "ok" not in fr and "empty" not in fr:
            say("  nothing could be fetched -> stop fetching"); break
    say("building fake-line stops")
    STf = [stops_for(R_.touches(Dold, W, perms[p]), nsess, win) for p in range(NFAKE)]
    say(f"final pass with fake lines ({(time.time() - t0) / 60:.0f} min)")
    Rr, F, ntm, skipped = one_pass(True, STf)
    for a, X in Rr.items():
        X.to_parquet(OUT / f"trades_{sym}_{a}.parquet")
    FK = pd.DataFrame([(p, a, d, r) for (p, a), v in F.items() for (d, r) in v], columns=["perm", "arm", "date", "R"])
    FK["yr"] = pd.to_datetime(FK.date).dt.year

    rng = np.random.default_rng(SEED)
    oos_days = sorted({pd.Timestamp(dates[si]) for si in range(nsess)
                       if pd.Timestamp(dates[si]).year > IS_END and START <= pd.Timestamp(dates[si]) <= END
                       and pd.Timestamp(dates[si]) in DV})
    N = len(oos_days); nbk = int(np.ceil(N / BLOCK))
    idx = [(rng.integers(0, N - BLOCK + 1, nbk)[:, None] + np.arange(BLOCK)).ravel()[:N] for _ in range(B)]

    def daily(X, col="R"):
        g = X.groupby("date")[col]
        return g.sum().reindex(oos_days, fill_value=0).to_numpy(), g.count().reindex(oos_days, fill_value=0).to_numpy()

    def boot(X, Y=None):
        sx, nx = daily(X)
        m = np.array([sx[ii].sum() / max(nx[ii].sum(), 1) for ii in idx])
        ci, p = np.percentile(m, [5, 95]).tolist(), float((m <= 0).mean())
        if Y is None: return ci, p, None
        sy, ny = daily(Y)
        dd = np.array([sx[ii].sum() / max(nx[ii].sum(), 1) - sy[ii].sum() / max(ny[ii].sum(), 1) for ii in idx])
        return ci, p, np.percentile(dd, [5, 95]).tolist()

    def top_cut(r):
        r = np.sort(np.asarray(r))[::-1]; return float(r[int(np.ceil(0.01 * len(r))):].sum())

    res = dict(seed=SEED, perm_seed=PERM_SEED, sym=sym, win=win, jf_ticks=JFIX[sym], costs=costs, minutes=ntm,
               skipped=skipped, arms={})
    base = Rr["P50"][Rr["P50"].date.dt.year > IS_END]
    for a in ARMS:
        X = Rr[a]; isx, oo = X[X.date.dt.year <= IS_END], X[X.date.dt.year > IS_END]
        ci, p1, dci = boot(oo, base if a != "P50" else None)
        h1 = oo[oo.date.dt.year <= 2024]; h2 = oo[oo.date.dt.year >= 2025]
        fo = FK[(FK.arm == a) & (FK.yr > IS_END)].groupby("perm").R.mean()
        fm = fo.reindex(range(NFAKE)).dropna().to_numpy()
        win_ = oo[oo.R > 0]
        c = dict(IS_n=len(isx), IS_R=float(isx.R.mean()), IS_gross=float(isx.gR.mean()),
                 OOS_n=len(oo), OOS_R=float(oo.R.mean()), OOS_gross=float(oo.gR.mean()), OOS_ci=ci, p_le0=p1,
                 OOS_tot=float(oo.R.sum()), OOS_wo_top1=top_cut(oo.R), H1=float(h1.R.mean()), H2=float(h2.R.mean()),
                 vs_p50_ci=dci, fake_mean=float(fm.mean()), fake_p95=float(np.percentile(fm, 95)),
                 stop_ticks_med=float(np.median(oo.S) / tick), stop_pct=float((oo.oc == S.STP).mean() * 100),
                 tgt_pct=float((oo.oc == S.TGT).mean() * 100), cov=float(X["cov"].mean() * 100),
                 by_year=[(int(y), int(len(g)), float(g.R.mean()), float(g.gR.mean())) for y, g in X.groupby(X.date.dt.year)])
        if sym == "EURUSD":
            alt = oo.gR - (oo.gR - oo.R) * (2 + COMM_6E_ALT) / 3          # 1+1 tick slippage kept, commission 0.4 tick
            c["OOS_R_comm04"] = float(alt.mean())
        if a in GATED:
            g = dict(G1=ci[0] > 0, G2=c["OOS_wo_top1"] > 0, G3=c["OOS_R"] > c["fake_p95"], G4=(c["H1"] > 0 and c["H2"] > 0),
                     G5=dci[0] > 0)
            c["gates"] = {k: bool(v) for k, v in g.items()}
            c["verdict"] = "UNDERPOWERED" if (len(oo) < 100 or all(g.values())) else "NULL"
        res["arms"][a] = c
        say(f"  {a:3s} IS {c['IS_R']:+.3f} (gross {c['IS_gross']:+.3f}) n {c['IS_n']} | OOS {c['OOS_R']:+.3f} "
            f"[{ci[0]:+.3f},{ci[1]:+.3f}] gross {c['OOS_gross']:+.3f} n {c['OOS_n']} w/o top1% {c['OOS_wo_top1']:+.0f}R "
            f"halves {c['H1']:+.3f}/{c['H2']:+.3f} | stop {c['stop_ticks_med']:.0f}t, stopped {c['stop_pct']:.0f}% tgt "
            f"{c['tgt_pct']:.0f}% | fake {c['fake_mean']:+.3f} p95 {c['fake_p95']:+.3f} | vs P50 {dci}"
            + (f" | comm0.4 {c['OOS_R_comm04']:+.3f}" if "OOS_R_comm04" in c else "")
            + (f" | {c['gates']} -> {c['verdict']}" if a in GATED else ""))
    say(f"done in {(time.time() - t0) / 60:.0f} min")
    json.dump(res, open(OUT / f"results_{sym}.json", "w"), indent=1, default=float)
    (OUT / f"log_{sym}.txt").write_text("\n".join(log), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD", len(sys.argv) > 2 and sys.argv[2] == "check")
