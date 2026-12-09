"""line-system-cfd-scan (forge/LINE_SYSTEM_CFD_SCAN_PREREG.md): Jordan's 8-line system on OANDA CFDs, the CFD twin of
line-system-portfolio-scan. Same engine (line-system-tick-3mkt arm `base`, Dukascopy tick paths), with:
  - OANDA M1 mid bars (start-stamped, no shift), session VWAP weighted by OANDA tick volume, sigma_v as the futures
    branch of gold-line-target-stop sessions() (median 20-session RMS of hlc3 - running VWAP);
  - CFD widths C_<SYM> from widths_c.py (same N7_ALL shadow calc, CFD per-line base arms);
  - costs = the real OANDA spread: the engine runs at zero cost, then net R = gross R - (half the spread at the fill
    minute + half the spread at the exit minute) / stop. Spread from data/m1_bidask (ask_c - bid_c); after the
    bid/ask file ends, the same London hour's median spread over its last 90 days.

    set LS_EXT_TO=2026-12-02
    python scripts/line-system-cfd-scan/run.py UK100 [1m 2m 3m]     (LS_NOFETCH=1 / LS_LIST_ONLY=1 as the futures scan)
    python scripts/line-system-cfd-scan/run.py summary
"""
import os, sys, json, types
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

os.environ.setdefault("LS_EXT_TO", "2026-12-02")
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-system-cfd-scan"
SEED, B, BLOCK = 20261210, 2000, 63
START, IS_END, END = pd.Timestamp("2021-01-01"), 2022, pd.Timestamp("2026-12-02")
HALF2 = pd.Timestamp("2025-01-01")
SEEN = ("GOLD", "NQ", "EURUSD")
SYMS = ("GOLD", "NQ", "EURUSD", "EURJPY", "SPX500", "US30", "US2000", "UK100", "DE30",
        "GBPUSD", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF", "USDJPY")
WINS = ("1m", "2m", "3m")
DK = {"GOLD": "XAUUSD", "NQ": "USATECHIDXUSD", "EURUSD": "EURUSD", "SPX500": "USA500IDXUSD", "US30": "USA30IDXUSD",
      "US2000": "USSC2000IDXUSD", "DE30": "DEUIDXEUR", "UK100": "GBRIDXGBP", "GBPUSD": "GBPUSD", "AUDUSD": "AUDUSD",
      "NZDUSD": "NZDUSD", "USDCAD": "USDCAD", "USDCHF": "USDCHF", "USDJPY": "USDJPY", "EURJPY": "EURJPY"}
BA = {"GOLD": "gold", "NQ": "nq", "SPX500": "spx", "US30": "dow", "DE30": "dax", "UK100": "uk100", "US2000": "us2000"}

sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402

L = extend.apply()
assert str(extend.NEW_LOCK.date()) == "2026-12-02", "set LS_EXT_TO=2026-12-02"
WDIR = extend.EXT / "widths"


def load_engine():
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
    s = s.replace(b, b + "                            FAKEX.setdefault((p, a), []).append("
                         "(d, float(r[6]), float(r[3]), int(um[f_m]), int(um[e_m])))\n")
    s = s.replace(c, "if False:")
    s = s.replace(d, d + "            si_, so, cm, floor = 0.0, 0.0, 0.0, 5 * _\n")      # zero cost: spread added after
    s = s.replace(e, "    UM, POCd = utc_minutes(sym), {}\n")
    m = types.ModuleType("lscs_engine"); m.__file__ = str(p); m.FAKEX = {}
    exec(compile(s, str(p), "exec"), m.__dict__)
    assert m.L is L
    m.ARMS = {"base": (False, 1)}
    m.SEED, m.START, m.END = SEED, START, END
    m.load_bias = lambda sym: {}
    m.DK = DK
    m.MISSING = set()
    if os.environ.get("LS_NOFETCH") == "1":
        def nofetch(self, hours, rounds=7, wait=600):
            m.MISSING.update(int(h) for h in hours); return {}
        m.Ticks.fetch = nofetch
    return m


M = load_engine()
S = M.S


def frame_c(sym):
    """OANDA M1 mid + tick volume, London 00:00-22:00 weekdays (start-stamped bars: no shift)."""
    mm = L.load_m1(sym, "C", "unadj")
    raw = pd.read_parquet(L.m1_paths(sym, "C", "unadj"))
    if "time" in raw.columns:
        t = pd.to_datetime(raw.pop("time")); raw.index = pd.DatetimeIndex(t.dt.tz_localize("UTC") if t.dt.tz is None else t)
    else:
        raw.index = pd.to_datetime(raw.index, utc=True)
    raw = raw[~raw.index.duplicated()]
    mm["volume"] = raw["volume"].reindex(mm.index).fillna(0).astype(float)
    lt = mm.index.tz_convert("Europe/London")
    keep = (lt.hour < 22) & (lt.dayofweek < 5)
    mm, lt = mm[keep], lt[keep]
    di = pd.Index(lt.tz_localize(None).normalize())
    starts = np.flatnonzero(np.r_[True, di[1:] != di[:-1]]); ends = np.r_[starts[1:], len(di)]
    return mm, di, starts, ends


def sessions_c(sym):
    """date -> (O, H, L, C, VB, sv, tick), as gold-line-target-stop sessions() track F, on OANDA tick volume."""
    mm, di, starts, ends = frame_c(sym)
    O, H, Lo, C, V = (mm[c].to_numpy(float) for c in ("open", "high", "low", "close", "volume"))
    tk = S.LT.tick_of(C[-200000:])
    hist, out = [], {}
    for s_, e_ in zip(starts, ends):
        h, l, c, o, v = H[s_:e_], Lo[s_:e_], C[s_:e_], O[s_:e_], V[s_:e_]
        sv = float(np.median(hist[-S.LT.NHIST:])) if len(hist) >= S.LT.NHIST else np.nan
        hl3 = (h + l + c) / 3; cv = np.cumsum(v)
        run_ = np.where(cv > 0, np.cumsum(hl3 * v) / np.maximum(cv, 1e-12), np.nan)
        ok = np.isfinite(run_)
        if ok.sum() > 1:
            hist.append(float(np.sqrt(np.mean((hl3[ok] - run_[ok]) ** 2))))
        vb = np.r_[np.nan, run_[:-1]]
        if e_ - s_ < 600: continue
        out[di[s_]] = tuple(np.ascontiguousarray(x) for x in (o, h, l, c, vb)) + (sv, tk)
    return out, tk


def utc_minutes(sym):
    mm, di, starts, ends = frame_c(sym)
    u = mm.index.as_unit("s").asi8 // 60
    return {di[s_]: u[s_:e_] for s_, e_ in zip(starts, ends)}


M.utc_minutes = utc_minutes


def make_load(sym):
    W = pd.read_parquet(WDIR / f"C_{sym}.parquet")
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    DV, tick_raw = sessions_c(sym)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
    return lambda _sym=sym: (W, DV, Dold, float(tick_raw)), DV


def spread_fn(sym):
    """UTC minute -> spread (price units). Real bid/ask at the minute; outside the file, the London hour's median over
    the file's last 90 days."""
    key = BA.get(sym, sym.lower())
    d = pd.read_parquet(ROOT / f"data/m1_bidask/{key}_m1.parquet", columns=["time", "bid_c", "ask_c"])
    t = pd.to_datetime(d["time"]); u = (t.astype("int64") // 60_000_000_000).to_numpy()
    sp = (d["ask_c"] - d["bid_c"]).to_numpy(float)
    ok = np.isfinite(sp) & (sp > 0); u, sp = u[ok], sp[ok]
    o = np.argsort(u); u, sp = u[o], sp[o]
    last = u.max(); tail = u >= last - 90 * 1440
    hrs = pd.DatetimeIndex(pd.to_datetime(u[tail] * 60, unit="s", utc=True)).tz_convert("Europe/London").hour
    byh = pd.Series(sp[tail]).groupby(np.asarray(hrs)).median().to_dict()
    med = float(np.median(sp[tail]))

    def f(minutes):
        minutes = np.asarray(minutes, np.int64)
        i = np.clip(np.searchsorted(u, minutes), 0, len(u) - 1)
        hit = u[i] == minutes
        outv = np.where(hit, sp[i], np.nan)
        miss = ~hit
        if miss.any():
            hh = pd.DatetimeIndex(pd.to_datetime(minutes[miss] * 60, unit="s", utc=True)).tz_convert("Europe/London").hour
            outv[miss] = [byh.get(h, med) for h in hh]
        return outv, hit
    return f, int(last)


def run(sym, wins):
    loader, DV = make_load(sym)
    M.J.load = loader
    if os.environ.get("LS_LIST_ONLY") == "1":
        M.NFAKE = 0
    sp, last = spread_fn(sym)
    print(f"-- {sym}: CFD sessions {len(DV)}, tick {loader()[3]:.6g}, bid/ask to "
          f"{pd.Timestamp(last * 60, unit='s').date()}", flush=True)
    for w in wins:
        od = OUT / sym / w; od.mkdir(parents=True, exist_ok=True)
        M.OUT = od; M.WIN = {sym: w}; M.FAKEX.clear(); M.MISSING.clear()
        print(f"-- {sym} window {w} --", flush=True)
        M.main(sym)
        (od / "missing_hours.txt").write_text("\n".join(map(str, sorted(M.MISSING))), encoding="utf-8")
        X = pd.read_parquet(od / f"trades_{sym}_base.parquet")
        s1, h1 = sp(X.fill_u.to_numpy()); s2, h2 = sp(X.exit_u.to_numpy())
        X["spread_cost"] = 0.5 * (s1 + s2); X["spread_real"] = h1 & h2
        X["R"] = X["gR"] - X["spread_cost"] / X["S"]
        X.to_parquet(od / f"trades_{sym}_base.parquet")
        rows = [(p, *v) for (p, a), vv in M.FAKEX.items() for v in vv]
        Fk = pd.DataFrame(rows, columns=["perm", "date", "gR", "S", "fill_u", "exit_u"])
        if len(Fk):
            f1, _ = sp(Fk.fill_u.to_numpy()); f2, _ = sp(Fk.exit_u.to_numpy())
            Fk["R"] = Fk["gR"] - 0.5 * (f1 + f2) / Fk["S"]
        Fk.to_parquet(od / "fakes.parquet")
        print(f"   coverage {X['cov'].mean() * 100:.1f}% ({len(X)} trades), missing hours {len(M.MISSING)}, "
              f"real spread {X.spread_real.mean() * 100:.0f}% of trades, mean cost {(X.gR - X.R).mean():.3f}R", flush=True)


def summary():
    """Same statistics as line-system-portfolio-scan.summary, on the CFD outputs; plus H3 (the futures P_sel's twins)."""
    import importlib.util
    sp_ = importlib.util.spec_from_file_location("lsps", ROOT / "scripts/line-system-portfolio-scan/run.py")
    PS = importlib.util.module_from_spec(sp_); sp_.loader.exec_module(PS)
    PS.OUT, PS.SYMS, PS.SEEN, PS.SEED = OUT, SYMS, SEEN, SEED
    PS.NEW = tuple(s for s in SYMS if s not in SEEN)
    fut = json.loads((ROOT / "analysis/output/line-system-portfolio-scan/results.json").read_text())
    PS.EXTRA_PORTFOLIOS = [("H3 futures P_sel twins on CFDs", list(fut["H1"]["markets"]))]
    PS.summary()


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "summary": summary()
    else: run(a[0], a[1:] or list(WINS))
