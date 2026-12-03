"""Full settings grid for line-system-backtest.html: every combination of
    fills   tick (honest tick path) | m1c (M1, same-minute retouch fills on the close: lookahead) | m1i (M1, ignored)
    stop    2m | 3m rolling-MAE window
    target  vwap (VWAP +/- 0.5 sigma_v frozen at the fill) | poc (previous-day POC, else vwap)
    bias    b0 | b1 (daily bias layer)
    filter  f0 | f1 (VWAP 2-sigma stretch filter)
No new test: the same engines as gold-line-system-jordan (M1) and line-system-tick-3mkt (tick). Combinations that were
pre-registered carry their banked verdict in meta.json; the rest are descriptive.

    python scripts/line-system-tick-3mkt/export_grid.py SYM
Writes analysis/output/line-system-backtest/<SYM>/g_<fill>_<stop>_<target>_<bias>_<filter>/trades.json, days_<year>.json,
meta.json (grid + verdicts).
"""
import sys, json, time, importlib.util, itertools
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location("r3", ROOT / "scripts/line-system-tick-3mkt/run.py")
M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
ER, S, J = M.ER, M.S, M.J
LEVELS, SHORT_V, IS_END = S.LEVELS, S.SHORT_V, S.IS_END
OCN = ["target", "stop", "break-even", "time"]
NEW_FROM = pd.Timestamp("2026-08-21")   # trades after this date were never used to choose anything ("NEW" on the page)
FAM = {"oh": "OH", "ol": "OL", "cup": "Close+", "cdn": "Close-", "hlH": "HL up", "hlL": "HL down"}
NAME = {"GOLD": ("Gold (GC futures)", 100.0, 2), "NQ": ("Nasdaq (NQ futures)", 20.0, 2),
        "EURUSD": ("EUR/USD (6E futures)", 125000.0, 5)}
DIMS = {
    "fill": [("tick", "Tick fills (honest: the retouch must happen on the tick path)"),
             ("m1c", "M1 bars: same-minute retouch fills on the minute close (LOOKAHEAD, best case)"),
             ("m1i", "M1 bars: same-minute retouch ignored")],
    "stop": [("1m", "Rolling-MAE stop, 1-month window"), ("2m", "Rolling-MAE stop, 2-month window"),
             ("3m", "Rolling-MAE stop, 3-month window")],
    "target": [("vwap", "VWAP ± 0.5σ, frozen at the fill"), ("poc", "Previous-day POC (else VWAP ± 0.5σ)")],
    "bias": [("b0", "off"), ("b1", "on: longs on bull days, shorts on bear days, none on neutral")],
    "filter": [("f0", "off"), ("f1", "on: only fade fills 2σ+ from VWAP")],
}
# banked / pre-registered cells (study, verdict, note); everything else is descriptive
VERDICTS = {
    "GOLD": {
        "g_tick_2m_vwap_b0_f0": ("line-system-tick-3mkt", "NULL", "base"),
        "g_tick_2m_vwap_b1_f0": ("line-system-tick-3mkt", "NULL", "bias layer"),
        "g_tick_2m_poc_b0_f0": ("line-system-tick-3mkt", "NULL", "POC layer"),
        "g_tick_2m_poc_b1_f0": ("line-system-tick-3mkt", "NULL", "bias + POC"),
        "g_tick_3m_vwap_b0_f0": ("gold-line-poke-size", "NULL", "base arm (10% poke) of the poke-size study"),
        "g_m1c_3m_vwap_b0_f0": ("gold-line-system-jordan", "UNDERPOWERED", "same-minute lookahead; honest fills NULL"),
        "g_m1c_3m_vwap_b0_f1": ("gold-line-vwap-stretch-filter", "UNDERPOWERED", "same-minute lookahead"),
    },
    "NQ": {
        "g_tick_2m_vwap_b0_f0": ("line-system-tick-3mkt", "NULL", "base"),
        "g_tick_2m_vwap_b1_f0": ("line-system-tick-3mkt", "NULL", "bias layer"),
        "g_tick_2m_poc_b0_f0": ("line-system-tick-3mkt", "NULL", "POC layer"),
        "g_tick_2m_poc_b1_f0": ("line-system-tick-3mkt", "NULL", "bias + POC"),
    },
    "EURUSD": {
        "g_tick_1m_vwap_b0_f0": ("line-system-tick-3mkt", "NULL", "base"),
        "g_tick_1m_vwap_b1_f0": ("line-system-tick-3mkt", "UNDERPOWERED", "bias layer (25 OOS trades)"),
        "g_tick_1m_poc_b0_f0": ("line-system-tick-3mkt", "NULL", "POC layer"),
        "g_tick_1m_poc_b1_f0": ("line-system-tick-3mkt", "UNDERPOWERED", "bias + POC (25 OOS trades)"),
    },
}


def main(sym):
    t0 = time.time()
    nm, pv, dp = NAME[sym]
    out = ROOT / "analysis/output/line-system-backtest" / sym
    out.mkdir(parents=True, exist_ok=True)
    W, DV, Dold, tick = J.load(sym)
    nsess = len(W)
    costs = (0.10, 0.10, 0.12) if sym == "GOLD" else (tick, tick, tick); floor = 5 * tick
    si_, so, cm = costs
    UM, POCd = M.utc_minutes_and_poc(sym, tick)
    pdays = sorted(POCd); prev = {pdays[i]: POCd[pdays[i - 1]] for i in range(1, len(pdays))}
    BIAS = M.load_bias(sym)
    T_ = R_ = S.R
    stops = {w: {"3m": R_.rolling_stops(R_.touches(Dold, W), nsess, "usd", wins=[w])[w]} for w in ("1m", "2m", "3m")}
    sess = [s for s in S.prep(DV, W) if M.START <= s[1] <= M.END]
    lt = {}
    m_, di, starts, ends = M.london_frame(sym)
    ltm = m_.index.tz_convert("Europe/London"); mins_all = (ltm.hour * 60 + ltm.minute).to_numpy()
    for s, e in zip(starts, ends): lt[di[s]] = mins_all[s:e]
    TK = M.Ticks(sym)
    combos = list(itertools.product(*[[k for k, _ in DIMS[d]] for d in DIMS]))
    out_ = np.zeros((64, 12)); cnt = np.zeros(5, np.int64)

    def run_all():
        rows = {c: [] for c in combos}; ntk = [0, 0]
        for (si, d, O, H, Lo, C, VB, sv, P, sg, o, p90) in sess:
            um = UM.get(d)
            if um is None or len(um) != len(O): continue
            bias = BIAS.get(d, "NEUTRAL"); pocv = prev.get(d, np.nan)
            xp, mi, used = TK.path_for(O, H, Lo, C, um); ntk[0] += used.sum(); ntk[1] += len(used)
            Pt = np.ascontiguousarray(P[:, mi]); VBt = VB[mi]
            st0 = {w: np.where(J.MASK8, S.stop_vec("S2", si, sg, p90, stops[w], None, floor), np.nan) for w in stops}
            for c in combos:
                fill, w, tg, b, f = c
                st = st0[w]
                if b == "b1":
                    if bias not in ("BULLISH", "BEARISH"): continue
                    st = np.where(SHORT_V == (bias == "BEARISH"), st, np.nan)
                    if not np.isfinite(st).any(): continue
                tmode = 4 if tg == "poc" else 1; z = 2.0 if f == "f1" else -1e9
                if fill == "tick":
                    nt = ER.sim2(xp, xp, xp, xp, VBt, sv, Pt, SHORT_V, st, sg, o, tmode, 0, si_, so, cm, out_, cnt,
                                 ER.FAMID, False, False, z, -1.0, np.zeros(1), pocv)
                    for r in out_[:nt]:
                        a_, f_, e_ = mi[int(r[7])], mi[int(r[8])], mi[int(r[9])]
                        rows[c].append((d, a_, f_, e_, bool(used[a_] and used[f_] and used[e_]), bias, r.copy()))
                else:
                    nt = ER.sim2(O, H, Lo, C, VB, sv, P, SHORT_V, st, sg, o, tmode, 0, si_, so, cm, out_, cnt,
                                 ER.FAMID, fill == "m1i", False, z, -1.0, np.zeros(1), pocv)
                    for r in out_[:nt]:
                        rows[c].append((d, int(r[7]), int(r[8]), int(r[9]), False, bias, r.copy()))
        return rows, ntk

    for it in range(3):
        rows, ntk = run_all()
        miss = set()
        for c, rs in rows.items():
            if c[0] != "tick": continue
            for (d, a_, f_, e_, cov, _, _) in rs:
                for j in (a_, f_, e_):
                    h = int(UM[d][j] // 60)
                    if not TK.path(h)[0].exists(): miss.add(h)
        print(f"pass {it + 1}: missing hours {len(miss)}, {(time.time() - t0) / 60:.0f} min", flush=True)
        if not miss: break
        print("  fetched", TK.fetch(miss, rounds=3, wait=300), flush=True)

    smap = {s[1]: s for s in sess}
    rnd = lambda v: None if v is None or not np.isfinite(v) else round(float(v), dp)
    hm = lambda m: f"{int(m) // 60:02d}:{int(m) % 60:02d}"
    span, summ = {}, {}
    for c, rs in rows.items():
        key = "g_" + "_".join(c)
        trades = []
        rs.sort(key=lambda x: (x[0], x[2]))
        for i, (d, ab, fb, eb, cov, bias, t) in enumerate(rs):
            _, _, O, H, Lo, C, VB, sv, P, sg, o, _ = smap[d]
            mins = lt[d]
            k = int(t[0]); sh = bool(SHORT_V[k]); e, sd = float(t[1]), float(t[3])
            hi, lo = float(H[fb:eb + 1].max()), float(Lo[fb:eb + 1].min())
            mae = (hi - e) if sh else (e - lo); mfe = (e - lo) if sh else (hi - e)
            oc = int(t[4])
            if oc == S.STP: mae = min(mae, sd)
            if oc == S.TGT: mfe = min(mfe, abs(e - float(t[10])))
            mae, mfe = max(mae, 0.0), max(mfe, 0.0)
            g = (e - float(t[2])) if sh else (float(t[2]) - e)
            cost = (float(t[6]) - float(t[5])) * sd
            lev = LEVELS[k]
            s_ = span.setdefault(d, [max(ab - 30, 0), min(eb + 20, len(O) - 1)])
            s_[0] = min(s_[0], max(ab - 30, 0)); s_[1] = max(s_[1], min(eb + 20, len(O) - 1))
            trades.append(dict(
                id=f"{d.date()}-{i}", date=str(d.date()), yr=int(d.year),
                split="IS" if d.year <= IS_END else ("NEW" if d > NEW_FROM else "OOS"),
                arm=hm(mins[ab]), fill=hm(mins[fb]), exit_t=hm(mins[eb]), dur=int(mins[eb] - mins[fb]),
                arm_m=int(mins[ab]), fill_m=int(mins[fb]), exit_m=int(mins[eb]),
                level=lev, fam=FAM[lev[:-2]], tier="P" + lev[-2:], side="short" if sh else "long",
                line=rnd(P[k, ab]), entry=rnd(e), stop=rnd(e + sd if sh else e - sd),
                tp=None if t[11] else rnd(t[10]), exit=rnd(t[2]), oc=OCN[oc], vwap=rnd(VB[fb]), sv=rnd(sv), risk=rnd(sd),
                R=round(float(t[5]), 4), gR=round(float(t[6]), 4), costR=round(cost / sd, 4),
                pts=rnd(g - cost), gpts=rnd(g), maeR=round(mae / sd, 4), mfeR=round(mfe / sd, 4),
                mae=rnd(mae), mfe=rnd(mfe), pct=round(100 * (g - cost) / e, 5), maePct=round(100 * mae / e, 5),
                riskPct=round(100 * sd / e, 5), lv=[rnd(P[q, ab]) for q in range(len(LEVELS))],
                bias=bias, ticks=cov if c[0] == "tick" else None))
        (out / key).mkdir(exist_ok=True)
        json.dump(trades, open(out / key / "trades.json", "w", newline="\n"), separators=(",", ":"))
        R = np.array([t["R"] for t in trades if t["split"] != "IS"]); Ri = np.array([t["R"] for t in trades if t["split"] == "IS"])
        summ[key] = dict(IS_n=len(Ri), IS_R=float(Ri.mean()) if len(Ri) else None, OOS_n=len(R),
                         OOS_R=float(R.mean()) if len(R) else None,
                         tick_cov=float(np.mean([t["ticks"] for t in trades]) * 100) if c[0] == "tick" and trades else None)
    days = {}
    for d, (a, b) in sorted(span.items()):
        _, _, O, H, Lo, C, VB, sv, P, sg, o, _ = smap[d]
        mins = lt[d]
        q = lambda v: int(round((float(v) - o) / tick))
        days.setdefault(d.year, {})[str(d.date())] = dict(
            open=rnd(o), tick=round(tick, 8),
            bars=[[int(mins[j]), q(O[j]), q(H[j]), q(Lo[j]), q(C[j]), q(VB[j]) if np.isfinite(VB[j]) else None]
                  for j in range(a, b + 1)])
    for y, c in days.items():
        json.dump(c, open(out / f"days_{y}.json", "w", newline="\n"), separators=(",", ":"))
    ver = {k: dict(study=v[0], verdict=v[1], note=v[2]) for k, v in VERDICTS.get(sym, {}).items()}
    meta = dict(sym=sym, name=nm, point_value=pv, tick=round(tick, 8), dp=dp, levels=LEVELS,
                costs=dict(slip_in=costs[0], slip_out=costs[1], commission=costs[2]),
                grid={d: [[k, l] for k, l in v] for d, v in DIMS.items()},
                default=f"g_tick_{'1m' if sym == 'EURUSD' else '2m'}_vwap_b0_f0", verdicts=ver, summary=summ,
                tick_results=f"analysis/output/line-system-tick-3mkt/results_{sym}.json",
                system="Jordan's 8 shadow lines (HL projection up/down, Close+, Close-, at P75/P90) + Jordan's entry "
                       "(arm 0.10 x stop through, fill on the retest, cancel 1.2 x stop, chase outward) + target + "
                       "rolling-MAE stop per line (5-tick floor), BE off, one trade at a time, flat 22:00 London",
                prereg="forge/LINE_SYSTEM_TICK_3MKT_PREREG.md", results="analysis/output/line-system-tick-3mkt/RESULTS.md",
                is_end=IS_END, years=sorted(int(y) for y in days), end=str(M.END.date()), new_from="2026-08-22",
                bias_end="2026-08-21")
    json.dump(meta, open(out / "meta.json", "w", newline="\n"), indent=1)
    for k, v in summ.items():
        print(f"{k:24s} IS {v['IS_R'] if v['IS_R'] is None else round(v['IS_R'], 3)} (n {v['IS_n']}) "
              f"OOS {v['OOS_R'] if v['OOS_R'] is None else round(v['OOS_R'], 3)} (n {v['OOS_n']}) cov {v['tick_cov']}")
    print(f"done in {(time.time() - t0) / 60:.0f} min")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
