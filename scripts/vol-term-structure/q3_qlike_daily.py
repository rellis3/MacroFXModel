"""Q3: the QLIKE per-line lines rebuilt EVERY DAY from the days before it, CFD and futures tracks (book section 28, owner
go 2026-12-04). Tool, then the base for the programme.

For each session D (from 2018-01-01), using only sessions before D:
  sigma models  the site-computable ladder-v2 arms (A0, E_*, R5, R15, SHAR, HARCJ, G_*, B_har_garcht; not H8 / IV arms).
                Regression arms (R5 / R15 / SHAR / HARCJ) refitted on D: OLS on every daily feature row whose target day
                closed before D. GARCH arms: the fit for D's year (fitted on earlier data; a daily GARCH refit is not done).
  pick per line the arm with the lowest mean QLIKE of its own earlier daily forecasts (scale h = mean(x^2/s^2) over the
                days before each forecast, as race.py, but expanding daily), from 2017-01-01; arms missing > 2% skipped.
  widths        p50 / p75 / p90 = quantile of realised / sigma over every earlier session, sigma under D's model.
Lines: HL, O-H, O-L, |O-C|, Close+ (up-close days), Close- (down-close days); % of the session open.
Tracks: C = OANDA CFD (sigma inputs and ranges from the CFD); F = futures (NT8 continuous: same CFD-bar sigma models, as
the site computes them; picks and widths on the futures' own London-session ranges); FO (added 2026-12-04, owner) = futures
with sigma from the futures' OWN bars (ladder.build(sym, "F")), race and widths on the futures' ranges. Output fut_own/.

Writes analysis/output/vol-term-structure-surface/qlike_daily/<track>/<I>.csv and tables/q3_qlike_daily_<track>_<I>.json.

    python scripts/vol-term-structure/q3_qlike_daily.py C EURUSD GBPUSD GOLD NQ      (cwd = main repo)
    python scripts/vol-term-structure/q3_qlike_daily.py F NQ GOLD EURUSD USDJPY
"""
import json
import os
import sys
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import q1_qlike_lines as Q1

L, RC = Q1.L, Q1.RC
OUT = Q1.OUT / "qlike_daily"
LINES, TAUS = ("hl", "oh", "ol", "oc", "cup", "cdn"), (50, 75, 90)
REGC = {"R5": ["d1", "d5", "d22"], "R15": ["d1", "d5", "d22"], "SHAR": ["pos", "neg", "d5", "d22"], "HARCJ": ["c1", "c5", "c22", "j1"]}
START, RACE0 = pd.Timestamp("2018-01-01"), pd.Timestamp("2017-01-01")
MIN_W = 250


def sessions(sym, track):
    m = L.load_m1(sym, track, "unadj")
    lt = m.index.tz_convert("Europe/London")
    x = m[(lt.hour < 22) & (lt.dayofweek < 5)].copy()
    x["date"] = x.index.tz_convert("Europe/London").tz_localize(None).normalize()
    g = x.groupby("date")
    s = pd.DataFrame({"o": g["open"].first(), "h": g["high"].max(), "l": g["low"].min(), "c": g["close"].last(), "n": g.size()})
    s = s[(s["n"] >= 600) & (s.index <= L.LOCK)]
    o = s["o"]
    soc = (s["c"] - o) / o * 100
    return pd.DataFrame({"open": o, "hl": (s["h"] - s["l"]) / o * 100, "oh": (s["h"] - o) / o * 100, "ol": (o - s["l"]) / o * 100,
                         "oc": soc.abs(), "cup": soc.where(soc > 0), "cdn": (-soc).where(soc < 0)})


def build_rows(sym, src="C"):
    """sigma inputs: src C = the CFD's own bars (as the site); src F = the futures' own NT8 bars (track FO)."""
    bd = Q1.BUILD / sym.lower()
    if not (bd / f"rows_{src}.parquet").exists():
        bd.mkdir(parents=True, exist_ok=True)
        os.environ["LADDER_OUT"] = str(bd)
        S, _ = L.build(sym, src)
        S.to_parquet(bd / f"rows_{src}.parquet")
    return bd, pd.read_parquet(bd / f"rows_{src}.parquet").sort_values("date").reset_index(drop=True)


def run(track, sym):
    t0 = time.time()
    src = "F" if track == "FO" else "C"
    bd, S = build_rows(sym, src)
    D = pd.DatetimeIndex(S["date"])
    X = sessions(sym, "C" if track == "C" else "F").reindex(D)
    n = len(S)
    yrs = D.year.to_numpy()
    arms = [a for a in L.arms_for(sym) if a not in RC.NO_SITE and a not in ("V3", "V4", "B_har_iv")]
    harc = "A0" if L.SYMS[sym]["live"] == "har_rv_log" else "E_har_rv_log"
    gcol = lambda g, i: f"{g}@{min(max(yrs[i], 2018), 2026)}"
    # --- point-in-time sigma per arm per day (each day's own forecast) ---
    pit = {}
    for a in arms:
        if a == "A0" or a.startswith("E_"):
            pit[a] = S[a].to_numpy(float)
        elif a.startswith("G_"):
            pit[a] = np.array([S.at[i, gcol(a, i)] if gcol(a, i) in S else np.nan for i in range(n)], float)
    if "B_har_garcht" in arms:
        pit["B_har_garcht"] = 0.5 * (S[harc].to_numpy(float) + pit["G_garch_t"])
    coefs = {}
    for a in [x for x in REGC if x in arms]:
        f = pd.read_parquet(bd / f"rvfeat_{src}_{a}.parquet")
        cols = REGC[a]
        f = f[np.isfinite(f[cols + ["y_next"]]).all(axis=1)].sort_values("next_date")
        nd = pd.DatetimeIndex(f["next_date"]).to_numpy()
        Fm = np.column_stack([np.ones(len(f))] + [f[c].to_numpy() for c in cols])
        y = f["y_next"].to_numpy()
        Xr = np.column_stack([np.ones(n)] + [S[f"{a}_{c}"].to_numpy(float) for c in cols])
        cf = np.full((n, len(cols) + 2), np.nan)
        out = np.full(n, np.nan)
        for i in range(n):
            k = int(np.searchsorted(nd, D[i].to_datetime64(), side="left"))       # rows whose target closed before D
            if k < 250:
                continue
            assert nd[k - 1] < D[i].to_datetime64()
            c, *_ = np.linalg.lstsq(Fm[:k], y[:k], rcond=None)
            s2 = float(np.var(y[:k] - Fm[:k] @ c))
            cf[i, :-1], cf[i, -1] = c, s2
            out[i] = np.sqrt(np.exp(Xr[i] @ c + s2 / 2)) * 100
        pit[a], coefs[a] = out, (cf, Xr)

    def sigma_under(a, i):
        """sigma of every session under day i's model of arm a."""
        if a in coefs:
            cf, Xr = coefs[a]
            if not np.isfinite(cf[i, 0]):
                return None
            return np.sqrt(np.exp(Xr @ cf[i, :-1] + cf[i, -1] / 2)) * 100
        if a.startswith("G_"):
            c = gcol(a, i)
            return S[c].to_numpy(float) if c in S else None
        if a == "B_har_garcht":
            c = gcol("G_garch_t", i)
            return 0.5 * (S[harc].to_numpy(float) + S[c].to_numpy(float)) if c in S else None
        return S[a].to_numpy(float)

    # --- daily QLIKE race per line (expanding; each arm scored on its own earlier daily forecasts) ---
    race_ok = np.asarray(D >= RACE0)
    res_lines = pd.DataFrame({"date": D, "open": X["open"].to_numpy()})
    picks_log = {}
    for q in LINES:
        x = X[q].to_numpy(float)
        x2 = x ** 2
        score = {}
        # the race starts on the first day every arm has a scored forecast (warm-up is not counted as missing)
        firsts = []
        for a in arms:
            s2 = pit[a] ** 2
            okf = np.isfinite(x2) & np.isfinite(s2) & (s2 > 0)
            j = np.where(okf & race_ok)[0]
            if len(j) > 50:
                firsts.append(j[50])
        rs = max(firsts) if firsts else n
        race_q = race_ok & (np.arange(n) >= rs)
        for a in arms:
            s2 = pit[a] ** 2
            ok = np.isfinite(x2) & np.isfinite(s2) & (s2 > 0)
            ratio = np.where(ok, x2 / np.where(ok, s2, 1), 0.0)
            cs, cn = np.concatenate([[0], np.cumsum(ratio)]), np.concatenate([[0], np.cumsum(ok)])
            h = np.where(cn[:-1] >= 50, cs[:-1] / np.maximum(cn[:-1], 1), np.nan) * s2      # scale from days before j only
            r = x2 / h
            ql = np.where(ok & np.isfinite(r) & (r > 0), r - np.log(np.where(r > 0, r, 1)) - 1, np.nan)
            use = race_q & np.isfinite(x)
            v = np.where(use & np.isfinite(ql), ql, 0.0)
            c_sum = np.concatenate([[0], np.cumsum(v)])
            c_cnt = np.concatenate([[0], np.cumsum(use & np.isfinite(ql))])
            c_use = np.concatenate([[0], np.cumsum(use)])
            score[a] = (c_sum[:-1], c_cnt[:-1], c_use[:-1])                              # before day i
        arm_q = np.full(n, None, dtype=object)
        for i in range(n):
            best, bv = None, np.inf
            for a in arms:
                s_, c_, u_ = score[a][0][i], score[a][1][i], score[a][2][i]
                if u_ < 200 or c_ < 0.98 * u_ or not np.isfinite(pit[a][i]):
                    continue
                m = s_ / c_
                if m < bv:
                    best, bv = a, m
            arm_q[i] = best
        # widths on every earlier session, under the day's model of the picked arm
        W = {t: np.full(n, np.nan) for t in TAUS}
        sig_q = np.full(n, np.nan)
        for i in range(n):
            a = arm_q[i]
            if a is None or D[i] < START:
                continue
            s_all = sigma_under(a, i)
            if s_all is None:
                continue
            pr = s_all[:i]
            ok = np.isfinite(pr) & (pr > 0) & np.isfinite(x[:i])
            if ok.sum() < MIN_W:
                continue
            ratio = x[:i][ok] / pr[ok]
            sig_q[i] = pit[a][i]
            for t in TAUS:
                W[t][i] = np.quantile(ratio, t / 100) * sig_q[i]
        res_lines[f"arm_{q}"] = arm_q
        res_lines[f"sig_{q}"] = np.round(sig_q, 5)
        for t in TAUS:
            res_lines[f"pit_{q}_p{t}"] = np.round(W[t], 5)
        yy = res_lines.loc[D >= START, ["date", f"arm_{q}"]]
        picks_log[q + "_race_start"] = str(D[min(rs, n - 1)].date())
        picks_log[q] = {str(y): pd.Series(g[f"arm_{q}"]).value_counts().head(3).to_dict() for y, g in yy.groupby(yy["date"].dt.year)}
    res_lines = res_lines[res_lines["date"] >= START].reset_index(drop=True)
    od = OUT / {"C": "cfd", "F": "fut", "FO": "fut_own"}[track]
    od.mkdir(parents=True, exist_ok=True)
    res_lines.assign(date=res_lines["date"].dt.strftime("%Y-%m-%d")).to_csv(od / f"{sym}.csv", index=False)
    # tool checks + hit rates (2020+)
    live = (json.loads((Q1.MAIN / "js" / ("ladderV2QlikeCfdParams.json" if track == "C" else "ladderV2QlikeParams.json")).read_text())
            ["instruments"].get(sym, {}).get("lines", {}))
    d0 = res_lines[res_lines["date"] <= "2026-08-21"].iloc[-1]
    chk = {q: {"daily_pick_2026-08-21": d0[f"arm_{q}"], "live_param": live.get(q, {}).get("arm")} for q in LINES}
    Xs = X.reindex(res_lines["date"])
    k20 = (res_lines["date"] >= "2020-01-01").to_numpy()
    hits = {}
    for q in LINES:
        for t in TAUS:
            a, b = Xs[q].to_numpy(), res_lines[f"pit_{q}_p{t}"].to_numpy()
            m = k20 & np.isfinite(a) & np.isfinite(b)
            hits[f"{q}_p{t}"] = {"n": int(m.sum()), "beyond_pct": round(float((a[m] > b[m]).mean() * 100), 1), "target": {50: 50, 75: 25, 90: 10}[t]}
    res = {"instrument": sym, "track": {"C": "CFD", "F": "futures (CFD sigma, as the site)", "FO": "futures (futures-own sigma)"}[track], "sessions": [str(res_lines.date.min().date()), str(res_lines.date.max().date())],
           "n": int(len(res_lines)), "arms": arms, "garch": "yearly refit (fit for the session's year, on earlier data)",
           "picks_by_year": picks_log, "tool_check_picks_vs_live": chk, "hit_rates_2020_on": hits,
           "mean_abs_miss_pts": round(float(np.mean([abs(v["beyond_pct"] - v["target"]) for v in hits.values()])), 2)}
    Q1.TABLES.mkdir(parents=True, exist_ok=True)
    (Q1.TABLES / f"q3_qlike_daily_{track}_{sym}.json").write_text(json.dumps(res, indent=1, default=str), encoding="utf-8")
    print(f"{track} {sym}: {res['n']} sessions {res['sessions']} miss {res['mean_abs_miss_pts']} pts | HL p50 {hits['hl_p50']['beyond_pct']} "
          f"| picks vs live {[(q, v['daily_pick_2026-08-21'], v['live_param']) for q, v in chk.items()]} | {time.time() - t0:.0f}s", flush=True)
    return res


if __name__ == "__main__":
    tr = sys.argv[1]
    for s in sys.argv[2:]:
        run(tr, s)
