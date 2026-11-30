"""Export the line-system-tick-3mkt trade lists (tick fills) for line-system-backtest.html. No new test: reads the trade
parquets written by run.py and adds them as entry-rule variants (tick_*) of the instrument's backtest folder.

    python scripts/line-system-tick-3mkt/export_page.py SYM      (GOLD | NQ | EURUSD)

Writes analysis/output/line-system-backtest/<SYM>/tick_<arm>/trades.json, rewrites days_<year>.json so the candles
cover every variant's trades (old M1 variants included), and adds the variants to meta.json.
"""
import sys, json, importlib.util
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location("r3", ROOT / "scripts/line-system-tick-3mkt/run.py")
M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
S, J = M.S, M.J
LEVELS, SHORT_V, IS_END = S.LEVELS, S.SHORT_V, S.IS_END
OCN = ["target", "stop", "break-even", "time"]
FAM = {"oh": "OH", "ol": "OL", "cup": "Close+", "cdn": "Close-", "hlH": "HL up", "hlL": "HL down"}
SRC = ROOT / "analysis/output/line-system-tick-3mkt"
NAME = {"GOLD": ("Gold (GC futures)", 100.0, 2), "NQ": ("Nasdaq (NQ futures)", 20.0, 2),
        "EURUSD": ("EUR/USD (6E futures)", 125000.0, 5)}
LABEL = {
    "base_3m": "Tick fills · 3-month stop (honest version of the system tested on M1; gold-line-tick-check)",
    "base": "Tick fills · rolling-MAE stop, instrument window (line-system-tick-3mkt base)",
    "B": "Tick fills · + daily bias layer (macro score incl. COT; longs on bull days, shorts on bear days)",
    "P": "Tick fills · + previous-day POC target layer",
    "BP": "Tick fills · + daily bias + previous-day POC target",
}
OLD_LABEL = {
    "fill_any": "M1 bars · same-minute retouch fills on the close (LOOKAHEAD, best case only)",
    "ignore_any": "M1 bars · same-minute retouch ignored (pessimistic-ish)",
    "fill_same": "M1 bars · same-minute fills, chase same line only (LOOKAHEAD)",
    "ignore_same": "M1 bars · same-minute ignored, chase same line only",
}


def london_minutes(sym):
    m, di, starts, ends = M.london_frame(sym)
    lt = m.index.tz_convert("Europe/London")
    mins = (lt.hour * 60 + lt.minute).to_numpy()
    u = m.index.as_unit("s").asi8 // 60
    return {di[s]: (mins[s:e], u[s:e]) for s, e in zip(starts, ends)}


def main(sym):
    nm, pv, dp = NAME[sym]
    out = ROOT / "analysis/output/line-system-backtest" / sym
    out.mkdir(parents=True, exist_ok=True)
    W, DV, Dold, tick = J.load(sym)
    sess = {s[1]: s for s in S.prep(DV, W)}
    MI = london_minutes(sym)
    rnd = lambda v: None if v is None or not np.isfinite(v) else round(float(v), dp)
    hm = lambda m: f"{int(m) // 60:02d}:{int(m) % 60:02d}"
    res = json.load(open(SRC / f"results_{sym}.json"))
    span, counts, variants = {}, {}, {}
    for arm in [a for a in ("base", "B", "P", "BP", "base_3m") if (SRC / f"trades_{sym}_{a}.parquet").exists()]:
        X = pd.read_parquet(SRC / f"trades_{sym}_{arm}.parquet").sort_values(["date", "fill_u"]).reset_index(drop=True)
        trades = []
        for i, t in X.iterrows():
            d = pd.Timestamp(t["date"])
            _, _, O, H, Lo, C, VB, sv, P, sg, o, _ = sess[d]
            mins, u = MI[d]
            assert len(u) == len(O)
            ab, fb, eb = (int(np.searchsorted(u, t[c])) for c in ("arm_u", "fill_u", "exit_u"))
            k = int(t.k); sh = bool(SHORT_V[k]); e, sd = float(t.entry), float(t.S)
            hi, lo = float(H[fb:eb + 1].max()), float(Lo[fb:eb + 1].min())
            mae = (hi - e) if sh else (e - lo); mfe = (e - lo) if sh else (hi - e)
            oc = int(t.oc)
            if oc == S.STP: mae = min(mae, sd)
            if oc == S.TGT: mfe = min(mfe, abs(e - float(t.tp)))
            mae, mfe = max(mae, 0.0), max(mfe, 0.0)
            g = (e - float(t.exit)) if sh else (float(t.exit) - e)
            cost = (float(t.gR) - float(t.R)) * sd
            lev = LEVELS[k]
            a0, b0 = max(ab - 30, 0), min(eb + 20, len(O) - 1)
            s_ = span.setdefault(d, [a0, b0]); s_[0] = min(s_[0], a0); s_[1] = max(s_[1], b0)
            trades.append(dict(
                id=f"{d.date()}-{i}", date=str(d.date()), yr=int(d.year), split="IS" if d.year <= IS_END else "OOS",
                arm=hm(mins[ab]), fill=hm(mins[fb]), exit_t=hm(mins[eb]), dur=int(mins[eb] - mins[fb]),
                arm_m=int(mins[ab]), fill_m=int(mins[fb]), exit_m=int(mins[eb]),
                level=lev, fam=FAM[lev[:-2]], tier="P" + lev[-2:], side="short" if sh else "long",
                line=rnd(P[k, ab]), entry=rnd(e), stop=rnd(e + sd if sh else e - sd), tp=None if t.notgt else rnd(t.tp),
                exit=rnd(t.exit), oc=OCN[oc], vwap=rnd(VB[fb]), sv=rnd(sv), risk=rnd(sd),
                R=round(float(t.R), 4), gR=round(float(t.gR), 4), costR=round(cost / sd, 4),
                pts=rnd(g - cost), gpts=rnd(g), maeR=round(mae / sd, 4), mfeR=round(mfe / sd, 4),
                mae=rnd(mae), mfe=rnd(mfe), pct=round(100 * (g - cost) / e, 5), maePct=round(100 * mae / e, 5),
                riskPct=round(100 * sd / e, 5), lv=[rnd(P[q, ab]) for q in range(len(LEVELS))],
                bias=str(t.bias), ticks=bool(t["cov"])))
        key = "tick_" + arm
        (out / key).mkdir(exist_ok=True)
        json.dump(trades, open(out / key / "trades.json", "w"), separators=(",", ":"))
        variants[key] = LABEL[arm]
        print(f"{sym} {key}: {len(trades)} trades", flush=True)
    meta_p = out / "meta.json"
    meta = json.load(open(meta_p)) if meta_p.exists() else {}
    old = {k: v for k, v in meta.get("variants", {}).items() if not k.startswith("tick_")}
    for k in old:                                           # keep the old M1 variants' candles covered
        for t in json.load(open(out / k / "trades.json")):
            d = pd.Timestamp(t["date"]); mins, _ = MI[d]
            a = int(np.searchsorted(mins, t["arm_m"])); b = int(np.searchsorted(mins, t["exit_m"]))
            s_ = span.setdefault(d, [max(a - 30, 0), min(b + 20, len(mins) - 1)])
            s_[0] = min(s_[0], max(a - 30, 0)); s_[1] = max(s_[1], min(b + 20, len(mins) - 1))
    days = {}
    for d, (a, b) in sorted(span.items()):
        _, _, O, H, Lo, C, VB, sv, P, sg, o, _ = sess[d]
        mins, _ = MI[d]
        q = lambda v: int(round((float(v) - o) / tick))
        days.setdefault(d.year, {})[str(d.date())] = dict(
            open=rnd(o), tick=round(tick, 8),
            bars=[[int(mins[j]), q(O[j]), q(H[j]), q(Lo[j]), q(C[j]), q(VB[j]) if np.isfinite(VB[j]) else None]
                  for j in range(a, b + 1)])
    for y, c in days.items():
        json.dump(c, open(out / f"days_{y}.json", "w"), separators=(",", ":"))
    c0 = res["costs"]
    meta.update(sym=sym, name=nm, point_value=pv, tick=round(tick, 8), dp=dp, levels=LEVELS,
                costs=meta.get("costs") or dict(slip_in=c0[0], slip_out=c0[1], commission=c0[2]),
                variants={**variants, **{k: OLD_LABEL.get(k, v) for k, v in old.items()}}, primary="tick_base",
                vwap2=[k for k in old if (out / f"{k}__vwap2").exists()],
                tick_results=f"analysis/output/line-system-tick-3mkt/results_{sym}.json",
                stop_window=res["win"], is_end=IS_END, years=sorted(int(y) for y in days))
    meta.setdefault("system", "Jordan's 8 shadow lines (HL projection up/down, Close+, Close-, at P75/P90) + Jordan's "
                              "entry (arm 0.10 x stop through, fill on the retest, cancel 1.2 x stop, chase outward) + "
                              "target VWAP +/- 0.5 sigma_v fixed at the fill + rolling-MAE stop per line, 5-tick floor, "
                              "BE off, one trade at a time, flat 22:00 London")
    meta["prereg_tick"] = "forge/LINE_SYSTEM_TICK_3MKT_PREREG.md"
    meta.setdefault("prereg", "forge/LINE_SYSTEM_TICK_3MKT_PREREG.md")
    meta.setdefault("results", "analysis/output/line-system-tick-3mkt/RESULTS.md")
    json.dump(meta, open(meta_p, "w"), indent=1)
    print("files ->", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
