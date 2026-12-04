"""I1: intraday momentum into each market's close, a separate DIRECTION layer (book section 27; library: Gao, Han, Li
and Zhou 2014; Baltussen, Da, Lammers and Martens 2021). Market finding, exploratory; confirm only on the forward
holdout (from 2026-12-04).

Windows, New York time (so they follow US daylight saving, as the closes do):
  NQ      15:30-16:00 (cash close)          GOLD    13:00-13:30 (COMEX settlement)
  EURUSD / GBPUSD 14:30-15:00 (CME FX settlement 14:00 Chicago)
Rest of day (ROD) = log(close of the bar just before the window / close at the previous day's window end): known
before the window opens. Trade in the ROD direction at the window's first bar OPEN, paying the spread (long at the ask,
short at the bid), out at the window's last bar close on the other side. Nothing uses a bar that is not finished.

Layers (each a walk-forward OLS on the 3 years before each 6-month block from 2020-10-01, signed net return in bp on
features; trade the test day only when the prediction > 0):
  L0  every day, ROD direction (the paper's rule)
  L1  + size of the ROD move in sigma units
  L2  + vol state: yesterday's range percentile (terciles, as R1) and today's range so far / sigma
  L3  + C.OG regime (low / normal / high)
Placebo: the same rule on a random 30-minute window earlier the same day (03:00 ET to 60 minutes before the real
window), ROD measured to that window's start. 3-day reversal: the next 3 window-end-to-window-end returns, signed by ROD.
Bid/ask: data/m1_bidask (OANDA, to 2026-10-19) then data/m1_forward (to today); seam checked.

Writes tables/i1_momentum_<I>.json and layers/i1/<I>.csv (date, rod_bp, side, pred_L1..L3, trade_L3) + meta.json.

    python scripts/vol-term-structure/i1_intraday_momentum.py [INSTR ...]
"""
import json
import sys

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import layers as LY
import r1_residuals as R1

MAIN = LY.MAIN
KEYS = {"EURUSD": ("eurusd", "EURUSD", 1e4, "pips"), "GBPUSD": ("gbpusd", "GBPUSD", 1e4, "pips"),
        "GOLD": ("gold", "GOLD", 1.0, "$"), "NQ": ("nq", "NQ", 1.0, "points")}
WIN = {"NQ": (930, 960), "GOLD": (780, 810), "EURUSD": (870, 900), "GBPUSD": (870, 900)}     # ET minutes of day
TABLES = LY.HERE / "analysis" / "output" / "vol-term-structure-surface" / "tables"
OUTL = LY.LDIR / "i1"
RNG = np.random.default_rng(20261203)
HALF = pd.Timestamp("2023-01-01")
FWD_BETA = {}          # the forward block's fit (3 years before 2026-12-04), per layer, for the forward scorer (f1_forward.py)


def load(inst, cols=("open", "high", "low", "close", "bid_o", "bid_c", "ask_o", "ask_c")):
    key, fk, _, _ = KEYS[inst]
    a = pd.read_parquet(MAIN / "data" / "m1_bidask" / f"{key}_m1.parquet")
    a.index = pd.DatetimeIndex(pd.to_datetime(a.pop("time"), utc=True))
    cols = list(cols)
    a = a[cols]
    seam = None
    fp = MAIN / "data" / "m1_forward" / f"{fk}_m1.parquet"
    if fp.exists():
        b = pd.read_parquet(fp)[cols]
        b.index = b.index.tz_convert("UTC")
        ov = a.index.intersection(b.index)
        if len(ov):
            seam = {"overlap_bars": int(len(ov)), "max_rel_diff_bid_close": float((a.loc[ov, "bid_c"] / b.loc[ov, "bid_c"] - 1).abs().max())}
        a = pd.concat([a, b[b.index > a.index.max()]])
    a = a[~a.index.duplicated()].sort_index()
    return a, seam


def grids(a):
    et = a.index.tz_convert("America/New_York")
    day = pd.DatetimeIndex(et.date)
    keep = day.dayofweek < 5
    a, et, day = a[keep], et[keep], day[keep]
    days, di = np.unique(day.values, return_inverse=True)
    mod = et.hour * 60 + et.minute
    G = {}
    for c in ("open", "high", "low", "close", "bid_o", "bid_c", "ask_o", "ask_c"):
        g = np.full((len(days), 1440), np.nan)
        g[di, mod] = a[c].to_numpy(float)
        G[c] = g
    return pd.DatetimeIndex(days), G


def first_in(g, d, m, back=False, tol=2):
    """value at minute m, else the nearest within tol minutes (forward for an open, backward for a close)."""
    out = g[d, m].copy()
    for k in range(1, tol + 1):
        mm = m - k if back else m + k
        miss = ~np.isfinite(out)
        out[miss] = g[d[miss], mm[miss] if np.ndim(mm) else mm]
    return out


def window(G, ws, we):
    """per day: signal close (bar before ws), entry mid/bid/ask at ws open, exit at the bar we-1 close."""
    n = G["open"].shape[0]
    d = np.arange(n)
    ws, we = np.broadcast_to(ws, n).copy(), np.broadcast_to(we, n).copy()
    sig_c = first_in(G["close"], d, ws - 1, back=True)
    e_mid, e_bid, e_ask = first_in(G["open"], d, ws), first_in(G["bid_o"], d, ws), first_in(G["ask_o"], d, ws)
    x_mid, x_bid, x_ask = first_in(G["close"], d, we - 1, back=True), first_in(G["bid_c"], d, we - 1, back=True), first_in(G["ask_c"], d, we - 1, back=True)
    nbar = np.array([np.isfinite(G["close"][i, ws[i]:we[i]]).sum() for i in range(n)])
    return dict(sig_c=sig_c, e_mid=e_mid, e_bid=e_bid, e_ask=e_ask, x_mid=x_mid, x_bid=x_bid, x_ask=x_ask, nbar=nbar)


def trade(W, prev_close, dates):
    rod = np.log(W["sig_c"] / prev_close) * 1e4
    side = np.sign(rod)
    gross = side * np.log(W["x_mid"] / W["e_mid"]) * 1e4
    net = np.where(side > 0, np.log(W["x_bid"] / W["e_ask"]), np.where(side < 0, np.log(W["e_bid"] / W["x_ask"]), np.nan)) * 1e4
    spread = (W["e_ask"] - W["e_bid"]) / W["e_mid"] * 1e4
    ok = np.isfinite(rod) & np.isfinite(net) & (W["nbar"] >= 25) & (side != 0)
    return rod, side, gross, net, spread, ok


def boot(v):
    v = np.asarray(v, float)
    v = v[np.isfinite(v)]
    if len(v) < 30:
        return None
    bs = v[RNG.integers(0, len(v), (2000, len(v)))].mean(1)
    return [round(float(v.mean()), 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3), int(len(v))]


def summ(net, gross, side, rtn_dir, m, dates):
    hit = (gross[m] > 0).mean() if m.any() else np.nan
    return {"days": int(m.sum()), "share_in_ROD_direction": round(float(hit), 4) if m.any() else None,
            "gross_bp": boot(gross[m]), "net_bp": boot(net[m]),
            "net_2018_22": boot(net[m & (dates < HALF)]), "net_2023_26": boot(net[m & (dates >= HALF)])}


def ols_walk(X, y, dates, ok, nm=None):
    """walk-forward OLS: pred for test rows from the 3 years before each block."""
    pred = np.full(len(y), np.nan)
    last = dates.max()
    for s, e in LY.blocks(last) + [(LY.FWD, LY.FWD + pd.Timedelta(days=3650))]:
        cal = ok & (dates >= s - pd.DateOffset(years=3)) & (dates < s) & (dates < LY.FWD)
        te = ok & (dates >= s) & (dates < e)
        if cal.sum() < 200 or (not te.any() and s != LY.FWD):
            continue
        A = X[cal]
        beta = np.linalg.lstsq(A, y[cal], rcond=None)[0]
        if te.any():
            pred[te] = X[te] @ beta
        if s == LY.FWD and nm:
            FWD_BETA[nm] = [float(x) for x in beta]
    return pred


def run(inst):
    a, seam = load(inst)
    days, G = grids(a)
    del a
    ws, we = WIN[inst]
    W = window(G, ws, we)
    prev = np.concatenate([[np.nan], W["x_mid"][:-1]])
    gapd = np.concatenate([[99], np.diff(days.values).astype("timedelta64[D]").astype(int)])
    prev = np.where(gapd <= 4, prev, np.nan)
    rod, side, gross, net, spread, ok = trade(W, prev, days)
    # 3-day reversal: next 3 window-end to window-end returns, signed by ROD
    xm = W["x_mid"]
    nxt3 = np.full(len(xm), np.nan)
    nxt3[:-3] = np.log(xm[3:] / xm[:-3]) * 1e4
    rev3 = side * nxt3
    # features from the base and R1's labels (London date = same calendar date)
    f = R1.frame(inst).set_index("date")
    fx = f.reindex(days)
    sig = fx["pit_sig_daily"].to_numpy() * 100                       # % -> bp
    z = np.abs(rod) / sig
    hi_so_far = np.nanmax(np.where(np.arange(1440) < ws, G["high"], np.nan), axis=1)
    lo_so_far = np.nanmin(np.where(np.arange(1440) < ws, G["low"], np.nan), axis=1)
    rng_sofar = np.log(hi_so_far / lo_so_far) * 1e4 / sig
    v1, reg = fx["vol1d"].to_numpy(), fx["regime"].to_numpy()
    ok &= np.isfinite(z) & np.isfinite(rng_sofar) & (v1 >= 0) & (reg >= 0) & (days >= pd.Timestamp("2017-01-01"))
    one = np.ones(len(z))
    F1 = np.c_[one, z]
    F2 = np.c_[F1, (v1 == 0), (v1 == 2), rng_sofar, z * rng_sofar]
    F3 = np.c_[F2, (reg == 0), (reg == 2), z * (reg == 0), z * (reg == 2)]
    test = ok & (days >= LY.FIRST_TEST) & (days < LY.FWD)
    res = {"instrument": inst, "label": "I1 intraday momentum into the close, market finding, exploratory",
           "window_et": [f"{ws // 60:02d}:{ws % 60:02d}", f"{we // 60:02d}:{we % 60:02d}"], "units_bp": "1 bp = 0.01% of price",
           "data": [str(days[ok].min().date()), str(days[ok].max().date())], "seam": seam,
           "spread_at_entry_bp_median": round(float(np.nanmedian(spread[ok])), 3),
           "all_days_2017_on": summ(net, gross, side, None, ok, days),
           "test_days_from_2020_10": {"L0_every_day": summ(net, gross, side, None, test, days)}}
    preds = {}
    for nm, F in (("L1_size", F1), ("L2_vol_state", F2), ("L3_regime", F3)):
        p = ols_walk(F.astype(float), np.where(ok, net, 0.0), days, ok, nm)
        preds[nm] = p
        m = test & np.isfinite(p) & (p > 0)
        r = summ(net, gross, side, None, m, days)
        r["share_of_days_traded"] = round(float(m.sum() / max(test.sum(), 1)), 3)
        blk = []
        for s, e in LY.blocks(days.max()):
            k = m & (days >= s) & (days < e)
            if k.sum() >= 10:
                blk.append(round(float(net[k].sum()), 1))
        r["blocks_positive"] = f"{sum(b > 0 for b in blk)}/{len(blk)}"
        res["test_days_from_2020_10"][nm] = r
    # descriptive cuts (all days from 2017, gross and net)
    zt = pd.qcut(pd.Series(z[ok]), 3, labels=["small", "mid", "large"]).to_numpy()
    cut = {"ROD size": {k: summ(net[ok], gross[ok], None, None, zt == k, days[ok]) for k in ("small", "mid", "large")},
           "yesterday range (vol1d)": {R1.BANDS[k]: summ(net[ok], gross[ok], None, None, v1[ok] == k, days[ok]) for k in range(3)},
           "C.OG regime": {R1.BANDS[k]: summ(net[ok], gross[ok], None, None, reg[ok] == k, days[ok]) for k in range(3)}}
    rs = pd.qcut(pd.Series(rng_sofar[ok]), 3, labels=["quiet", "mid", "busy"]).to_numpy()
    cut["range so far today"] = {k: summ(net[ok], gross[ok], None, None, rs == k, days[ok]) for k in ("quiet", "mid", "busy")}
    res["cuts_all_days"] = cut
    res["reversal_next_3_days_bp"] = {"all": boot(rev3[ok]), "large ROD": boot(rev3[ok][zt == "large"])}
    # placebo: random earlier 30-minute window, same rule
    lo_m, hi_m = 180, ws - 60
    starts = RNG.integers(lo_m // 30, hi_m // 30, len(days)) * 30
    Wp = window(G, starts, starts + 30)
    rodp, sidep, grossp, netp, _, okp = trade(Wp, prev, days)
    okp &= days >= pd.Timestamp("2017-01-01")
    res["placebo_random_earlier_window"] = summ(netp, grossp, sidep, None, okp, days)
    # the layer file (direction layer: never touches the lines)
    OUTL.mkdir(parents=True, exist_ok=True)
    L = pd.DataFrame({"date": days.strftime("%Y-%m-%d"), "rod_bp": np.round(rod, 2), "side": side,
                      "pred_L1": np.round(preds["L1_size"], 3), "pred_L2": np.round(preds["L2_vol_state"], 3), "pred_L3": np.round(preds["L3_regime"], 3)})
    L["trade_L3"] = np.where(np.isfinite(preds["L3_regime"]) & (preds["L3_regime"] > 0), side, 0)
    L["net_bp"] = np.round(net, 3)                                    # realised after the window (for scoring only)
    for j in range(F3.shape[1]):
        L[f"x{j}"] = np.round(F3[:, j].astype(float), 6)              # L3 features x0.. (x0 = 1); pred_L3 = x . beta
    L[ok].to_csv(OUTL / f"{inst}.csv", index=False)
    (OUTL / f"beta_fit_{inst}.json").write_text(json.dumps({"forward_block_from": str(LY.FWD.date()), "fit_on": "3 years before, dates < forward start",
                                                             "data_last": str(days[ok].max().date()), "beta": FWD_BETA}, indent=1), encoding="utf-8")
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"i1_momentum_{inst}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    t = res["test_days_from_2020_10"]
    print(f"{inst} window {res['window_et']} spread {res['spread_at_entry_bp_median']}bp data {res['data']} seam {seam}", flush=True)
    print(f"   all days: in ROD direction {res['all_days_2017_on']['share_in_ROD_direction']} gross {res['all_days_2017_on']['gross_bp']} net {res['all_days_2017_on']['net_bp']}", flush=True)
    for k, v in t.items():
        print(f"   {k}: days {v['days']} dir {v['share_in_ROD_direction']} gross {v['gross_bp']} net {v['net_bp']} halves {v['net_2018_22'] and v['net_2018_22'][0]} / {v['net_2023_26'] and v['net_2023_26'][0]} blocks+ {v.get('blocks_positive')}", flush=True)
    for c, d in cut.items():
        print(f"   {c}: " + " | ".join(f"{k} dir {v['share_in_ROD_direction']} g {v['gross_bp'] and v['gross_bp'][0]}" for k, v in d.items()), flush=True)
    pl = res["placebo_random_earlier_window"]
    print(f"   placebo: dir {pl['share_in_ROD_direction']} gross {pl['gross_bp']} | 3-day reversal {res['reversal_next_3_days_bp']}", flush=True)
    return res


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    out = {n: run(n) for n in names}
    LY.write_meta("i1", {"layer": "i1", "type": "direction (never changes the lines)", "what": "intraday momentum into each market's close (Gao et al. 2014; Baltussen et al. 2021)",
                         "windows_et": {k: [f"{v[0] // 60:02d}:{v[0] % 60:02d}", f"{v[1] // 60:02d}:{v[1] % 60:02d}"] for k, v in WIN.items()},
                         "columns": "rod_bp (rest-of-day move), side (+1 long / -1 short), pred_L1..L3 (walk-forward predicted net bp), trade_L3 (side if pred_L3 > 0 else 0)",
                         "default": "off", "forward_holdout_from": "2026-12-04"})
