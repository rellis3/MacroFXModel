"""line-system-target-stop-pick (forge/LINE_SYSTEM_TARGET_STOP_PICK_PREREG.md): per market, pick one stop x target pair
from a fixed menu on 2021-22 only, score it 2023 -> 2026-08-21, against the same pick on 20 fake-line runs and against
Jordan's setup (R-T1). Engine, lines, entry, tick fills, costs: line-system-tick-3mkt, unchanged.

    python scripts/line-system-target-stop-pick/run.py SYM     (GOLD | NQ | EURUSD)

Stops  R: rolling median MAE per line, the market's window (GC 2m, NQ 2m, 6E 1m)
       X: pooled median MAE/sigma over the market's best sigma-scaled window (GC 12m, NQ 1m, 6E 12m) x today's sigma
Targets T1 VWAP fixed at fill (tmode 2) | T2 VWAP +-0.5 sv (1) | T3 prev-day POC (4) | T4 rolling MFE per line (7)
        | T5 halfway to VWAP (8)
"""
import sys, json, time, types, importlib.util
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-system-target-stop-pick"
SEED, B, BLOCK, NFAKE, MAXPASS, MIN_IS = 20261201, 2000, 63, 20, 5, 100
PERM_SEED = 20261130 + 1                         # same fake-line shuffles as line-system-tick-3mkt / dynamic-vwap
START, END, IS_END = pd.Timestamp("2021-01-01"), pd.Timestamp("2026-08-21"), 2022
WIN = {"GOLD": "2m", "NQ": "2m", "EURUSD": "1m"}
SWIN = {"GOLD": "12m", "NQ": "1m", "EURUSD": "12m"}
TMODE = {"T1": 2, "T2": 1, "T3": 4, "T4": 7, "T5": 8}
PAIRS = [f"{s}-{t}" for s in ("R", "X") for t in TMODE]          # menu order = tie-break order
JORDAN = "R-T1"


def _imp(name, rel):
    sp = importlib.util.spec_from_file_location(name, ROOT / rel)
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


M3 = _imp("r3_pick", "scripts/line-system-tick-3mkt/run.py")     # Ticks, london_frame, utc_minutes_and_poc


def engine():
    """entry_rules.sim2 + tmode 4 (as line-system-tick-3mkt) + tmode 7 (entry -/+ mfe[line]) + tmode 8 (halfway to VWAP)."""
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = "zmin=-1e9, q=-1.0, u=np.zeros(1)):"
    b = "        elif tmode == 2: tp = VB[j]\n"
    assert s.count(a) == 1 and s.count(b) == 1
    s = s.replace(a, "zmin=-1e9, q=-1.0, u=np.zeros(1), poc=np.nan, mfe=np.zeros(1)):")
    s = s.replace(b, b
                  + "        elif tmode == 4: tp = poc if ((sh and poc < entry) or ((not sh) and poc > entry)) else VB[j] + sgn * 0.5 * sv\n"
                  + "        elif tmode == 7: tp = entry - sgn * mfe[fk]\n"
                  + "        elif tmode == 8: tp = entry + 0.5 * (VB[j] - entry)\n")
    m = types.ModuleType("er_pick"); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


ER = engine(); S, J = ER.S, ER.J; R_ = S.R
LEVELS = list(R_.LEVELS); NL = len(LEVELS)
assert LEVELS == list(S.LEVELS)


def mfe_of(h, l, t, entry, short, outer):
    """Favourable excursion from the touch bar t until price trades through the next line out (the MAE cap) or the
    session end."""
    cap = abs(outer - entry) if np.isfinite(outer) else 1e18
    best = 0.0
    for j in range(t, len(h)):
        adv = (h[j] - entry) if short else (entry - l[j])
        fav = (entry - l[j]) if short else (h[j] - entry)
        if fav > best: best = fav
        if adv >= cap: break
    return best


def levels_for(T, Dold, nsess, win, swin):
    """Per-session stop and MFE vectors (values from sessions before each one)."""
    T = T.copy()
    mfe = np.empty(len(T))
    for i, r in enumerate(T.itertuples(index=False)):
        h, l, _, _ = Dold[pd.Timestamp(r.date)]
        mfe[i] = mfe_of(h, l, int(r.t), float(r.entry), bool(r.short), float(r.outer))
    TF = T.copy(); TF["mae"] = mfe
    stR = R_.rolling_stops(T, nsess, "usd", wins=[win])[win]
    mfR = R_.rolling_stops(TF, nsess, "usd", wins=[win])[win]
    stX = R_.rolling_stops(T, nsess, "sig", wins=[swin])[swin]["all"]
    mfX = R_.rolling_stops(TF, nsess, "sig", wins=[swin])[swin]["all"]
    return dict(stR=np.array([stR[l] for l in LEVELS]), mfR=np.array([mfR[l] for l in LEVELS]), stX=stX, mfX=mfX)


def main(sym):
    t0 = time.time(); OUT.mkdir(parents=True, exist_ok=True)
    W, DV, Dold, tick = J.load(sym)
    nsess = len(W); dates = pd.to_datetime(W["date"]).to_numpy()
    costs = (0.10, 0.10, 0.12) if sym == "GOLD" else (tick, tick, tick); floor = 5 * tick
    UM, POCd = M3.utc_minutes_and_poc(sym, tick)
    pdays = sorted(POCd); prev = {pdays[i]: POCd[pdays[i - 1]] for i in range(1, len(pdays))}
    cols = {q: W[[f"{q}{t}" for t in S.TIERS]].to_numpy() for q in ("oh", "ol", "cup", "cdn", "hl")}
    sig = W["sig"].to_numpy()
    TK = M3.Ticks(sym)
    win, swin = WIN[sym], SWIN[sym]

    prng = np.random.default_rng(PERM_SEED); yrs = pd.DatetimeIndex(dates).year.to_numpy()
    perms = []
    for _ in range(NFAKE):
        perm = np.arange(nsess)
        for y in np.unique(yrs):
            mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
        perms.append(perm)
    LV_real = levels_for(R_.touches(Dold, W, None), Dold, nsess, win, swin)

    ign, cs, _ = ER.VARIANTS["fill_any"]
    out = np.zeros((64, 12)); cnt = np.zeros(5, np.int64)
    si_, so, cm = costs

    def vecs(LV, si, sg):
        sR = LV["stR"][:, si]; sX = np.full(NL, LV["stX"][si] * sg)
        mR = LV["mfR"][:, si]; mX = np.full(NL, LV["mfX"][si] * sg)
        clean = lambda v: np.where(J.MASK8 & np.isfinite(v), np.maximum(v, floor), np.nan)
        return {"R": (clean(sR), np.where(np.isfinite(mR), mR, np.nan)), "X": (clean(sX), np.where(np.isfinite(mX), mX, np.nan))}

    def one_pass(with_fakes, LVf=None):
        real = {a: [] for a in PAIRS}; fake = {(p, a): [] for p in range(NFAKE) for a in PAIRS}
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
                V = vecs(LV_real if p < 0 else LVf[p], si, sg)
                for a in PAIRS:
                    sk, tk = a.split("-")
                    st, mf = V[sk]
                    if not np.isfinite(st).any(): continue
                    nt = ER.sim2(xp, xp, xp, xp, VBt, sv, Pt, ER.SHORT_V, st, sg, o, TMODE[tk], 0, si_, so, cm, out, cnt,
                                 ER.FAMID, ign, cs, -1e9, -1.0, np.zeros(1), pocv, mf)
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

    log = []
    def say(s):
        print(s, flush=True); log.append(s)
    say(f"{sym}: {nsess} sessions, stop windows R {win} / X {swin} (sigma-scaled), costs {costs}")
    if CHECK:
        Rr, _, ntm, _ = one_pass(False)
        ref = ROOT / "analysis/output/line-system-dynamic-vwap"
        for a, r in (("R-T1", "vwap_fix"), ("R-T2", "base")):
            A = Rr[a].reset_index(drop=True); Bf = pd.read_parquet(ref / f"trades_{sym}_{r}.parquet").reset_index(drop=True)
            same = len(A) == len(Bf) and np.allclose(A.R.to_numpy(), Bf.R.to_numpy()) and (A.date.values == pd.to_datetime(Bf.date).values).all()
            say(f"  control {a} vs dynamic-vwap {r}: n {len(A)} / {len(Bf)}, identical {same}")
        # T4 by hand: one late session, the MFE vector must equal the median of earlier touches' MFE for each line
        T = R_.touches(Dold, W, None); si = nsess - 300
        lev = "hlH75"; w_ = R_.WINS[win]
        m = (T.level == lev) & (T.si < si) & (T.si >= si - w_)
        hand = np.median([mfe_of(*Dold[pd.Timestamp(r.date)][:2], int(r.t), float(r.entry), bool(r.short), float(r.outer))
                          for r in T[m].itertuples(index=False)]) if m.any() else np.nan
        say(f"  T4 hand check {lev} session {si}: built {LV_real['mfR'][LEVELS.index(lev), si]:.4f} hand {hand:.4f}")
        for a, X in Rr.items():
            isx = X[X.date.dt.year <= IS_END]
            say(f"  {a}: trades {len(X)} (IS {len(isx)}), target exits {(X.oc == S.TGT).mean() * 100:.0f}%, no-target {X.notgt.mean() * 100:.0f}%, cov {X['cov'].mean() * 100:.1f}%")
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
    say("building fake-line stops and MFE")
    LVf = [levels_for(R_.touches(Dold, W, perms[p]), Dold, nsess, win, swin) for p in range(NFAKE)]
    say(f"final pass with fake lines ({(time.time() - t0) / 60:.0f} min)")
    Rr, F, ntm, skipped = one_pass(True, LVf)
    for a, X in Rr.items():
        X.to_parquet(OUT / f"trades_{sym}_{a}.parquet")
    FK = pd.DataFrame([(p, a, d, r) for (p, a), v in F.items() for (d, r) in v], columns=["perm", "pair", "date", "R"])
    FK.to_parquet(OUT / f"fakes_{sym}.parquet")

    # ── pick and score ─────────────────────────────────────────────────────────────────────────────────────────────
    rng = np.random.default_rng(SEED)
    oos_days = sorted({pd.Timestamp(dates[si]) for si in range(nsess)
                       if pd.Timestamp(dates[si]).year > IS_END and START <= pd.Timestamp(dates[si]) <= END
                       and pd.Timestamp(dates[si]) in DV})
    N = len(oos_days); nbk = int(np.ceil(N / BLOCK))
    idx = [(rng.integers(0, N - BLOCK + 1, nbk)[:, None] + np.arange(BLOCK)).ravel()[:N] for _ in range(B)]

    def daily(X):
        g = X.groupby("date")["R"]
        return g.sum().reindex(oos_days, fill_value=0).to_numpy(), g.count().reindex(oos_days, fill_value=0).to_numpy()

    def boot(X, Y=None):
        sx, nx = daily(X); sy, ny = daily(Y) if Y is not None else (None, None)
        m = np.array([sx[ii].sum() / max(nx[ii].sum(), 1) for ii in idx])
        p = float((m <= 0).mean())
        if Y is None: return np.percentile(m, [5, 95]).tolist(), p, None
        dd = np.array([sx[ii].sum() / max(nx[ii].sum(), 1) - sy[ii].sum() / max(ny[ii].sum(), 1) for ii in idx])
        return np.percentile(m, [5, 95]).tolist(), p, np.percentile(dd, [5, 95]).tolist()

    def top_cut(r):
        r = np.sort(np.asarray(r))[::-1]; return float(r[int(np.ceil(0.01 * len(r))):].sum())

    def pick(stats_is):
        ok = [(a, m) for a, (m, n) in stats_is.items() if n >= MIN_IS and np.isfinite(m)]
        return max(ok, key=lambda x: (x[1], -PAIRS.index(x[0])))[0] if ok else None

    table = {}
    for a in PAIRS:
        X = Rr[a]; isx, oo = X[X.date.dt.year <= IS_END], X[X.date.dt.year > IS_END]
        table[a] = dict(IS_n=len(isx), IS_R=float(isx.R.mean()) if len(isx) else np.nan, OOS_n=len(oo),
                        OOS_R=float(oo.R.mean()) if len(oo) else np.nan, OOS_gross=float(oo.gR.mean()) if len(oo) else np.nan,
                        OOS_stop_pct=float((oo.oc == S.STP).mean() * 100) if len(oo) else np.nan,
                        OOS_tgt_pct=float((oo.oc == S.TGT).mean() * 100) if len(oo) else np.nan,
                        coverage=float(X["cov"].mean() * 100) if len(X) else np.nan)
    pk = pick({a: (c["IS_R"], c["IS_n"]) for a, c in table.items()})
    X = Rr[pk]; isx, oo = X[X.date.dt.year <= IS_END], X[X.date.dt.year > IS_END]
    jo = Rr[JORDAN][Rr[JORDAN].date.dt.year > IS_END]
    ci, p1, dci = boot(oo, jo if pk != JORDAN else None)
    h1 = oo[oo.date.dt.year <= 2024]; h2 = oo[oo.date.dt.year >= 2025]
    # placebo: same pick rule inside each fake run
    FK["yr"] = pd.to_datetime(FK.date).dt.year
    fpicks = []
    for p in range(NFAKE):
        f = FK[FK.perm == p]
        fi = f[f.yr <= IS_END].groupby("pair").R.agg(["mean", "count"])
        fp = pick({a: (float(fi.loc[a, "mean"]), int(fi.loc[a, "count"])) if a in fi.index else (np.nan, 0) for a in PAIRS})
        fo = f[(f.yr > IS_END) & (f.pair == fp)].R
        fpicks.append((fp, float(fo.mean()) if len(fo) else np.nan))
    fm = [m for _, m in fpicks if np.isfinite(m)]
    res = dict(seed=SEED, perm_seed=PERM_SEED, sym=sym, win=win, swin=swin, costs=costs, minutes=ntm, skipped=skipped,
               table=table, pick=pk, fake_picks=fpicks, fake_p95=float(np.percentile(fm, 95)), fake_mean=float(np.mean(fm)))
    c = dict(IS_R=float(isx.R.mean()), IS_n=len(isx), OOS_R=float(oo.R.mean()), OOS_n=len(oo), OOS_ci=ci, p_le0=p1,
             OOS_wo_top1=top_cut(oo.R), H1=float(h1.R.mean()), H2=float(h2.R.mean()), vs_jordan_ci=dci,
             OOS_jordan=float(jo.R.mean()))
    g = dict(G1=ci[0] > 0, G2=c["OOS_wo_top1"] > 0, G3=c["OOS_R"] > res["fake_p95"], G4=(c["H1"] > 0 and c["H2"] > 0))
    if pk != JORDAN: g["G5"] = dci[0] > 0
    c["gates"] = {k: bool(v) for k, v in g.items()}
    c["verdict"] = "UNDERPOWERED" if (len(oo) < 100 or all(g.values())) else "NULL"
    res["picked"] = c
    # secondary: walk-forward pick (descriptive)
    wf = []
    for y in range(2023, 2027):
        st_ = {a: (float(Rr[a][Rr[a].date.dt.year < y].R.mean()), int((Rr[a].date.dt.year < y).sum())) for a in PAIRS}
        a = pick(st_); Y = Rr[a][Rr[a].date.dt.year == y]
        wf.append((y, a, len(Y), float(Y.R.sum())))
    res["walk_forward"] = dict(years=wf, OOS_R=sum(w[3] for w in wf) / max(sum(w[2] for w in wf), 1))

    say(f"{sym} 10-pair table (IS 2021-22 | OOS 2023-26):")
    for a, t in table.items():
        say(f"  {a}  IS {t['IS_R']:+.3f} n {t['IS_n']} | OOS {t['OOS_R']:+.3f} n {t['OOS_n']} gross {t['OOS_gross']:+.3f} "
            f"tgt {t['OOS_tgt_pct']:.0f}% stop {t['OOS_stop_pct']:.0f}% cov {t['coverage']:.1f}%")
    say(f"PICK {pk}: IS {c['IS_R']:+.3f} | OOS {c['OOS_R']:+.3f} [{ci[0]:+.3f},{ci[1]:+.3f}] n {c['OOS_n']} w/o top1% "
        f"{c['OOS_wo_top1']:+.0f}R halves {c['H1']:+.3f}/{c['H2']:+.3f} | fake picks mean {res['fake_mean']:+.3f} p95 "
        f"{res['fake_p95']:+.3f} | Jordan R-T1 OOS {c['OOS_jordan']:+.3f} diff {dci} | {c['gates']} -> {c['verdict']}")
    say(f"walk-forward {wf} -> OOS {res['walk_forward']['OOS_R']:+.3f}")
    say(f"done in {(time.time() - t0) / 60:.0f} min")
    json.dump(res, open(OUT / f"results_{sym}.json", "w"), indent=1, default=float)
    (OUT / f"log_{sym}.txt").write_text("\n".join(log), encoding="utf-8")


CHECK = len(sys.argv) > 2 and sys.argv[2] == "check"

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
