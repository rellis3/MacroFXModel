"""line-system-tick-3mkt (forge/LINE_SYSTEM_TICK_3MKT_PREREG.md): Jordan's 8-line system on GC / NQ / 6E with honest
tick fills (Dukascopy tick path inside each futures minute, as gold-line-tick-check), plus two Ken #555 ideas as
removable layers: B = daily bias (bias engine incl. COT, issued 00:00 London), P = previous-day volume-profile POC target.

    python scripts/line-system-tick-3mkt/run.py SYM        (GOLD | NQ | EURUSD)
"""
import sys, json, lzma, time, types, urllib.request, urllib.error, concurrent.futures as cf, os
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-system-tick-3mkt"
SEED, B, BLOCK, NFAKE, MAXPASS = 20261130, 2000, 63, 20, 5
# A trade's R is only a measurement where the arm/fill/exit minutes had a real tick path. Without one the
# engine walks the worst-case order (open -> adverse extreme -> favourable extreme -> close), which
# manufactures losses: line-system-portfolio-scan scored 10 markets at 0% coverage in 2026-12 and the
# cells read NULL. Below this bar a cell is INVALID, never a verdict. Override with LS_MIN_COV.
MIN_COV = float(os.environ.get("LS_MIN_COV", "97"))
START, END, IS_END = pd.Timestamp("2021-01-01"), pd.Timestamp("2026-08-21"), 2022
DK = {"GOLD": "XAUUSD", "NQ": "USATECHIDXUSD", "EURUSD": "EURUSD"}
WIN = {"GOLD": "2m", "NQ": "2m", "EURUSD": "1m"}
ARMS = {"base": (False, 1), "B": (True, 1), "P": (False, 4), "BP": (True, 4)}


def engine():
    """entry_rules.sim2 with one added target mode (tmode 4: prev-day POC if on the profit side, else VWAP +/- 0.5 sv)."""
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = "zmin=-1e9, q=-1.0, u=np.zeros(1)):"
    b = "        elif tmode == 2: tp = VB[j]\n"
    assert s.count(a) == 1 and s.count(b) == 1
    s = s.replace(a, "zmin=-1e9, q=-1.0, u=np.zeros(1), poc=np.nan):")
    s = s.replace(b, b + "        elif tmode == 4: tp = poc if ((sh and poc < entry) or ((not sh) and poc > entry)) "
                         "else VB[j] + sgn * 0.5 * sv\n")
    m = types.ModuleType("er_3mkt"); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


ER = engine(); S, J = ER.S, ER.J; R_, L = S.R, S.LT.L


# ── ticks ───────────────────────────────────────────────────────────────────────────────────────────────────────────
class Ticks:
    def __init__(self, sym):
        self.dk = DK[sym]
        self.cache = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "MacroFXModel" / "dukascopy" / self.dk
        self.mem = {}

    def path(self, h):
        t = pd.Timestamp(h * 3600, unit="s")
        rel = f"{t.year}/{t.month - 1:02d}/{t.day:02d}/{t.hour:02d}h_ticks.bi5"
        return self.cache / rel, f"https://datafeed.dukascopy.com/datafeed/{self.dk}/{rel}"

    def hour(self, h):
        if h in self.mem: return self.mem[h]
        p, _ = self.path(h); r = None
        if p.exists():
            b = p.read_bytes()
            if b:
                raw = np.frombuffer(lzma.decompress(b), dtype=">u4").reshape(-1, 5)
                ms = raw[:, 0].astype(np.int64); mid = (raw[:, 1].astype(float) + raw[:, 2].astype(float)) / 2.0
                r = (h * 60 + ms // 60000, mid)
            else:
                r = (np.zeros(0, np.int64), np.zeros(0))
        if len(self.mem) > 64: self.mem.clear()
        self.mem[h] = r
        return r

    def get(self, h):
        p, url = self.path(h)
        if p.exists(): return "cached"
        p.parent.mkdir(parents=True, exist_ok=True); err = ""
        for k in range(5):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
                tmp = p.with_suffix(".part"); tmp.write_bytes(b); tmp.replace(p); return "ok"
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    p.write_bytes(b""); return "empty"
                err = f"HTTP {e.code}"
            except Exception as e:
                err = str(e)
            time.sleep(3 * (k + 1))
        return "fail " + err

    def fetch(self, hours, rounds=7, wait=600):
        """Fetch hours; when the feed fails (it 503s for long spells), retry the failed hours after `wait` s."""
        res, todo = {}, sorted(hours)
        for k in range(rounds):
            fails = []
            with cf.ThreadPoolExecutor(3) as ex:
                for h, r in zip(todo, ex.map(self.get, todo)):
                    if r.startswith("fail"): fails.append(h)
                    else: res[r.split()[0]] = res.get(r.split()[0], 0) + 1
            if not fails: break
            todo = fails
            if k < rounds - 1:
                print(f"  {len(fails)} hours failed, retry in {wait // 60} min", flush=True); time.sleep(wait)
        if fails: res["fail"] = len(fails)
        self.mem.clear()
        return res

    def path_for(self, O, H, Lo, C, um):
        """-> price path, minute index per point, tick-used flag per minute (as gold-line-tick-check.tick_path)."""
        px, mi, used = [], [], np.zeros(len(O), bool)
        hrs = {}
        for h in np.unique(um // 60):
            r = self.hour(int(h))
            if r is not None: hrs[int(h)] = r
        for j in range(len(O)):
            h = int(um[j] // 60); x = None
            if h in hrs:
                mm, mid = hrs[h]; sel = mid[mm == um[j]]
                if len(sel) >= 2 and sel.max() > sel.min(): x = sel
            if x is None:
                seq = [O[j], Lo[j], H[j], C[j]] if C[j] >= O[j] else [O[j], H[j], Lo[j], C[j]]
            else:
                y = Lo[j] + (x - x.min()) / (x.max() - x.min()) * (H[j] - Lo[j])
                seq = np.r_[O[j], y, C[j]]; used[j] = True
            px.append(np.asarray(seq, float)); mi.append(np.full(len(seq), j))
        return np.concatenate(px), np.concatenate(mi), used


# ── inputs ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def london_frame(sym):
    m = L.load_m1(sym, "F", "unadj")
    raw = pd.read_parquet(L.m1_paths(sym, "F", "unadj"), columns=["timestamp", "volume"])
    raw.index = pd.to_datetime(raw.pop("timestamp"), utc=True) - pd.Timedelta(minutes=1)   # as LT.sessions
    raw = raw[~raw.index.duplicated()]
    m["volume"] = raw["volume"].reindex(m.index).fillna(0).astype(float)
    lt = m.index.tz_convert("Europe/London")
    keep = (lt.hour < 22) & (lt.dayofweek < 5)
    m, lt = m[keep], lt[keep]
    di = pd.Index(lt.tz_localize(None).normalize())
    starts = np.flatnonzero(np.r_[True, di[1:] != di[:-1]]); ends = np.r_[starts[1:], len(di)]
    return m, di, starts, ends


def utc_minutes_and_poc(sym, tick):
    m, di, starts, ends = london_frame(sym)
    u = m.index.as_unit("s").asi8 // 60
    H, Lo, C, V = (m[c].to_numpy(float) for c in ("high", "low", "close", "volume"))
    UM, POC = {}, {}
    for s, e in zip(starts, ends):
        d = di[s]; UM[d] = u[s:e]
        lo = np.round(Lo[s:e] / tick).astype(np.int64); hi = np.round(H[s:e] / tick).astype(np.int64)
        v = V[s:e]; ok = (v > 0) & (hi >= lo)
        if not ok.any(): POC[d] = np.nan; continue
        lo, hi, v = lo[ok], hi[ok], v[ok]
        n = hi - lo + 1; base = lo.min()
        idx = np.repeat(lo - base, n) + (np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n))
        cnt = np.zeros(hi.max() - base + 1); np.add.at(cnt, idx, np.repeat(v / n, n))
        cand = (np.flatnonzero(cnt == cnt.max()) + base) * tick
        POC[d] = float(cand[np.argmin(np.abs(cand - C[e - 1]))])
    return UM, POC


def load_bias(sym):
    b = pd.read_csv(OUT / "bias_daily.csv")
    b = b[b.market == sym]
    return dict(zip(pd.to_datetime(b.date), b.dir_adj))


# ── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
def main(sym):
    t0 = time.time()
    W, DV, Dold, tick = J.load(sym)
    nsess = len(W); dates = pd.to_datetime(W["date"]).to_numpy()
    costs = (0.10, 0.10, 0.12) if sym == "GOLD" else (tick, tick, tick); floor = 5 * tick
    UM, POCd = utc_minutes_and_poc(sym, tick)
    pdays = sorted(POCd); prev = {pdays[i]: POCd[pdays[i - 1]] for i in range(1, len(pdays))}
    BIAS = load_bias(sym)
    cols = {q: W[[f"{q}{t}" for t in S.TIERS]].to_numpy() for q in ("oh", "ol", "cup", "cdn", "hl")}
    sig = W["sig"].to_numpy()
    TK = Ticks(sym)
    win = WIN[sym]

    def stops_for(perm):
        st = R_.rolling_stops(R_.touches(Dold, W, perm), nsess, "usd", wins=[win])
        return {"3m": st[win]}
    stops_real = stops_for(None)
    extra = {}
    if sym == "GOLD":
        extra["base_3m"] = R_.rolling_stops(R_.touches(Dold, W), nsess, "usd", wins=["3m"])
    prng = np.random.default_rng(SEED + 1); yrs = pd.DatetimeIndex(dates).year.to_numpy()
    perms = []
    for _ in range(NFAKE):
        perm = np.arange(nsess)
        for y in np.unique(yrs):
            mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
        perms.append(perm)

    ign, cs, _ = ER.VARIANTS["fill_any"]
    out = np.zeros((64, 12)); cnt = np.zeros(5, np.int64)
    si_, so, cm = costs

    def prep_one(iw, x):
        O, H, Lo, C, VB, sv, _ = x
        if not all(np.all(np.isfinite(cols[q][iw])) for q in cols) or not np.isfinite(sig[iw]): return None
        o = O[0]
        P = S.E.build_P(H, Lo, o, {q: cols[q][iw] for q in cols})
        return P, sig[iw] / 100 * o, (o * cols["oh"][iw, 2] / 100, o * cols["ol"][iw, 2] / 100)

    def one_pass(with_fakes, fake_stops=None):
        real = {a: [] for a in list(ARMS) + list(extra)}; fake = {(p, a): [] for p in range(NFAKE) for a in ARMS}
        nt_min = {"tick": 0, "fallback": 0}; skipped = 0
        for si in range(nsess):
            d = pd.Timestamp(dates[si])
            if d < START or d > END: continue
            x = DV.get(d)
            if x is None: continue
            O, H, Lo, C, VB, sv, _ = x
            if not (np.isfinite(sv) and sv > 0): continue
            um = UM.get(d)
            if um is None or len(um) != len(O): skipped += 1; continue
            bias = BIAS.get(d, "NEUTRAL"); pocv = prev.get(d, np.nan)
            xp, mi, used = TK.path_for(O, H, Lo, C, um)
            nt_min["tick"] += int(used.sum()); nt_min["fallback"] += int((~used).sum())
            VBt = VB[mi]
            jobs = [(-1, si)] + ([(p, perms[p][si]) for p in range(NFAKE)] if with_fakes else [])
            for p, iw in jobs:
                pr = prep_one(iw, x)
                if pr is None: continue
                P, sg, p90 = pr
                Pt = np.ascontiguousarray(P[:, mi])
                stp = stops_real if p < 0 else fake_stops[p]
                st0 = np.where(J.MASK8, S.stop_vec("S2", si, sg, p90, stp, None, floor), np.nan)
                arms = dict(ARMS)
                if p < 0:
                    for k in extra: arms[k] = (False, 1)
                for a, (useB, tmode) in arms.items():
                    st = st0
                    if a in extra:
                        st = np.where(J.MASK8, S.stop_vec("S2", si, sg, p90, extra[a], None, floor), np.nan)
                    if useB:
                        if bias not in ("BULLISH", "BEARISH"): continue
                        st = np.where(ER.SHORT_V == (bias == "BEARISH"), st, np.nan)
                    if not np.isfinite(st).any(): continue
                    nt = ER.sim2(xp, xp, xp, xp, VBt, sv, Pt, ER.SHORT_V, st, sg, O[0], tmode, 0, si_, so, cm, out, cnt,
                                 ER.FAMID, ign, cs, -1e9, -1.0, np.zeros(1), pocv)
                    for r in out[:nt]:
                        a_m, f_m, e_m = mi[int(r[7])], mi[int(r[8])], mi[int(r[9])]
                        cov = bool(used[a_m] and used[f_m] and used[e_m])
                        if p < 0:
                            real[a].append((d, si, int(um[a_m]), int(um[f_m]), int(um[e_m]), cov, bias, pocv) + tuple(r))
                        else:
                            fake[(p, a)].append((d, float(r[5]), cov))
        cols_ = ["date", "si", "arm_u", "fill_u", "exit_u", "cov", "bias", "poc", "k", "entry", "exit", "S", "oc", "R",
                 "gR", "armbar", "fillbar", "exitbar", "tp", "notgt"]
        return {a: pd.DataFrame(v, columns=cols_) for a, v in real.items()}, fake, nt_min, skipped

    log = []
    def say(s):
        print(s, flush=True); log.append(s)
    say(f"{sym}: {nsess} sessions, tick {tick:g}, costs {costs}, stop window {win}, dukascopy {DK[sym]}")
    for it in range(MAXPASS):
        Rr, _, ntm, skipped = one_pass(False)
        miss = set()
        for X in Rr.values():
            for col in ("arm_u", "fill_u", "exit_u"):
                for h in set((X[col] // 60).tolist()):
                    if not TK.path(int(h))[0].exists(): miss.add(int(h))
        cov = {a: float(X["cov"].mean() * 100) if len(X) else np.nan for a, X in Rr.items()}
        say(f"pass {it + 1}: coverage {({a: round(c, 1) for a, c in cov.items()})}, missing hours {len(miss)}, "
            f"minutes tick/fallback {ntm['tick']}/{ntm['fallback']}, sessions skipped (minute mismatch) {skipped}, "
            f"{(time.time() - t0) / 60:.0f} min")
        if not miss: break
        fr = TK.fetch(miss)
        say(f"  fetched {fr}")
        if "ok" not in fr and "empty" not in fr:
            say("  nothing could be fetched (server?) -> stop fetching"); break
    say("final pass with fake lines")
    fake_stops = [stops_for(p) for p in perms]
    Rr, F, ntm, skipped = one_pass(True, fake_stops)

    rng = np.random.default_rng(SEED)
    oos_days = sorted({pd.Timestamp(dates[si]) for si in range(nsess)
                       if pd.Timestamp(dates[si]).year > IS_END and START <= pd.Timestamp(dates[si]) <= END
                       and pd.Timestamp(dates[si]) in DV})

    def daily(X):
        g = X.groupby("date")["R"]
        return g.sum().reindex(oos_days, fill_value=0).to_numpy(), g.count().reindex(oos_days, fill_value=0).to_numpy()

    def boot(Xb, Xa=None):
        sb, nb = daily(Xb); sa, na = daily(Xa) if Xa is not None else (None, None)
        N = len(oos_days); nbk = int(np.ceil(N / BLOCK)); m, dd = np.empty(B), np.empty(B)
        for b in range(B):
            ii = (rng.integers(0, N - BLOCK + 1, nbk)[:, None] + np.arange(BLOCK)).ravel()[:N]
            m[b] = sb[ii].sum() / max(nb[ii].sum(), 1)
            if Xa is not None: dd[b] = m[b] - sa[ii].sum() / max(na[ii].sum(), 1)
        return np.percentile(m, [5, 95]).tolist(), (np.percentile(dd, [5, 95]).tolist() if Xa is not None else None)

    def top_cut(r):
        r = np.sort(np.asarray(r))[::-1]; return float(r[int(np.ceil(0.01 * len(r))):].sum())

    res = {"seed": SEED, "sym": sym, "win": win, "costs": costs, "minutes": ntm, "skipped": skipped, "cells": {}}
    base_oos = Rr["base"][Rr["base"].date.dt.year > IS_END]
    for a, X in Rr.items():
        X.to_parquet(OUT / f"trades_{sym}_{a}.parquet")
        isx, oo = X[X.date.dt.year <= IS_END], X[X.date.dt.year > IS_END]
        c = dict(IS_n=len(isx), IS_R=float(isx.R.mean()) if len(isx) else np.nan, OOS_n=len(oo),
                 OOS_R=float(oo.R.mean()) if len(oo) else np.nan, OOS_tot=float(oo.R.sum()),
                 OOS_wo_top1=top_cut(oo.R) if len(oo) else np.nan, OOS_gross=float(oo.gR.mean()) if len(oo) else np.nan,
                 OOS_stop_pct=float((oo.oc == S.STP).mean() * 100) if len(oo) else np.nan,
                 coverage=float(X["cov"].mean() * 100) if len(X) else np.nan,
                 longs_R=float(oo.R[~ER.SHORT_V[oo.k.astype(int)]].mean()) if len(oo) else np.nan,
                 shorts_R=float(oo.R[ER.SHORT_V[oo.k.astype(int)]].mean()) if len(oo) else np.nan,
                 by_year=X.groupby(X.date.dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist())
        if a == "P" or a == "BP":
            c["poc_used_pct"] = float((oo.notgt == 0).mean() * 100) if len(oo) else np.nan
        if len(oo):
            ci, dci = boot(oo, base_oos if (a in ARMS and a != "base") else None)
            c["OOS_ci"] = ci; c["diff_ci"] = dci
        if a in ARMS:
            fm = []; fc = []
            for p in range(NFAKE):
                f = [(r_, cv) for (d_, r_, cv) in F[(p, a)] if d_.year > IS_END]
                if f: fm.append(float(np.mean([r_ for r_, _ in f]))); fc.append(float(np.mean([cv for _, cv in f]) * 100))
            c["fake_means"] = fm; c["fake_p95"] = float(np.percentile(fm, 95)) if fm else np.nan
            c["fake_mean"] = float(np.mean(fm)) if fm else np.nan; c["fake_cov"] = float(np.mean(fc)) if fc else np.nan
            g = dict(G1=bool(len(oo) and c["OOS_ci"][0] > 0), G2=bool(len(oo) and c["OOS_wo_top1"] > 0),
                     G3=bool(len(oo) and c["OOS_R"] > c["fake_p95"]), G4=bool(len(isx) and c["IS_R"] >= 0))
            if a != "base": g["G5"] = bool(len(oo) and c["diff_ci"][0] > 0)
            c["gates"] = g
            # Controls that never ran leave fake_p95 NaN, which silently fails G3 and reads as NULL.
            bad = []
            if not (c["coverage"] >= MIN_COV):
                bad.append(f"tick coverage {c['coverage']:.1f}% < {MIN_COV:g}% "
                           f"(minutes tick/fallback {ntm['tick']}/{ntm['fallback']})")
            if NFAKE and not fm:
                bad.append(f"0 of {NFAKE} shuffled-line controls produced a mean")
            if bad:
                c["verdict"] = "INVALID"; c["invalid_reason"] = "; ".join(bad)
            else:
                c["verdict"] = "UNDERPOWERED" if (len(oo) < 100 or all(g.values())) else "NULL"
        res["cells"][a] = c
    for a, c in res["cells"].items():
        s = (f"{sym} {a:8s} IS {c['IS_R']:+.3f} (n {c['IS_n']}) | OOS {c['OOS_R']:+.3f} "
             f"[{c.get('OOS_ci', [np.nan, np.nan])[0]:+.3f},{c.get('OOS_ci', [np.nan, np.nan])[1]:+.3f}] n {c['OOS_n']} "
             f"tot {c['OOS_tot']:+.0f}R w/o top1% {c['OOS_wo_top1']:+.0f}R gross {c['OOS_gross']:+.3f} "
             f"L {c['longs_R']:+.3f} S {c['shorts_R']:+.3f} | cov {c['coverage']:.1f}%")
        if c.get("diff_ci"): s += f" | vs base [{c['diff_ci'][0]:+.3f},{c['diff_ci'][1]:+.3f}]"
        if "fake_p95" in c: s += f" | fake {c['fake_mean']:+.3f} p95 {c['fake_p95']:+.3f} (cov {c['fake_cov']:.0f}%)"
        if "gates" in c: s += f" | {c['gates']} -> {c['verdict']}"
        if c.get("invalid_reason"): s += f"\n    !! NOT A RESULT: {c['invalid_reason']}"
        s += f"\n    by year {c['by_year']}"
        say(s)
    say(f"done in {(time.time() - t0) / 60:.0f} min")
    json.dump(res, open(OUT / f"results_{sym}.json", "w"), indent=1, default=float)
    (OUT / f"log_{sym}.txt").write_text("\n".join(log), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
