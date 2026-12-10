"""BE3: the Python reference for the live vol-distribution port (js/volDistribution.js). Tool, not a study.

The research chain it exports (book sections 11-14): A2 run 3 deseasonalised returns r~ (a2_seasonal.deseasonalise,
N = 60), A3 levels y_h and their trailing-252-session percentiles L|h (a3_state_vars), the slot-relative 5m level L|5m
(c1_calibration.features via A3.slot_rel) and the four gap percentiles G|pair (A3 pS).

Writes:
  analysis/output/vol-term-structure-surface/engine/be3_history/<I>.bin + <I>.json   (NOT committed; ~7 MB each)
      raw minute returns r for every session from ~May 2025 to 2026-12-01, the research r~ from the seed point on,
      the release-window masks of the pre-calendar-end sessions, the research weekday means (dmean) and factors W,
      the slot-relative history seed, and the research values at every 5-minute mark of the target sessions.
      js/volDistribution.test.mjs rolls the JS state forward from the seed through every session and must match.
  js/volDistribution.fixture.json  (committed, ~1.5 MB): GOLD 2026-12-01 building blocks (shape, weekday factor, r~,
      y_h, slot-relative 5m / 2h at every mark), DST offsets for every session date, and a percentile case.
Also prints the release-masking measurement: the same values when the whole chain is rebuilt with no calendar.

    PYTHONPATH=scripts/vol-term-structure python scripts/vol-term-structure/be3_distribution_fixture.py
"""
import base64
import json
import sys

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
import numpy as np
import pandas as pd

import a3_state_vars as A3          # sets A2.RUN = 3
import a2_seasonal as A2
from common import CAL_END, DATA, INSTRUMENTS, NMIN, ROOT, london_minutes_to_key

ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be3_history"
ENG.mkdir(parents=True, exist_ok=True)
(ENG / ".gitignore").write_text("# raw history for js/volDistribution.test.mjs (rebuild: be3_distribution_fixture.py)\n*\n!.gitignore\n")
FIX = ROOT / "js" / "volDistribution.fixture.json"
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
TARGETS = ["2026-09-16", "2026-12-01"]
HS = ["30m", "2h", "1d", "1w", "2w", "4w"]
PAIRS = ["5m-2h", "30m-1d", "2h-1w", "1d-4w"]
SP_BASE = {"30m": 30, "2h": 120, "1d": NMIN, "1w": 5 * NMIN, "4w": 20 * NMIN, "5m-2h": 5, "30m-1d": 30, "2h-1w": 120, "1d-4w": NMIN}
STEP, PER, YEAR = 5, NMIN // 5, 252
B = np.arange(0, NMIN, STEP)
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a, "<f8").tobytes()).decode()
fl = lambda a: [None if not np.isfinite(v) else float(v) for v in np.asarray(a, float).ravel()]


def load(name):
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    z = np.load(DATA / f"a2_rtilde_{name}_run3.npz", allow_pickle=True)
    zd = [str(x) for x in z["dates"]]
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[d] for d in zd])
    r, present, utc0 = np.nan_to_num(g["r"][gi]), g["present"][gi], g["utc0"][gi]
    dates = pd.DatetimeIndex(pd.to_datetime(zd))
    return r, present, utc0, dates, np.nan_to_num(z["rt"]), z["W"]


def chain(r, present, utc0, dates, rt, cur):
    """research values (float64) from a given r~ (A3 code paths)."""
    warm = np.arange(len(dates)) < A2.N_MAIN
    valid = (dates >= A3.STATS_FROM) & (dates <= A3.DATA_END) & (present.mean(1) >= 0.5)
    inp = A3.Inputs(r, rt, warm, dates, valid)
    out = {"y": inp.y, "rel": inp.rel, "valid": valid}
    L = {h: A3.trailing_pct(inp.y[h], valid) for h in HS}
    L["5m"] = A3.trailing_pct(np.log(np.maximum(inp.rel["5m"], 1e-300)), valid)
    G = {}
    for p in PAIRS:
        a, b = p.split("-")
        G[p] = A3.trailing_pct(inp.slope(a, b), valid)
    out["L"], out["G"] = L, G
    return out


def deseas(r, present, dates, utc0, cur):
    rt, _, info = A2.deseasonalise(r, present, dates, utc0, cur, A2.N_MAIN)
    absr = np.where(r != 0, np.abs(r), np.nan)
    rsd = np.nanmedian(absr, axis=1) * 1.4826
    rsd = np.where(np.isfinite(rsd), rsd, np.nanmedian(rsd))
    cap = 8 * rsd[:, None]
    z1 = np.minimum(np.abs(r), cap) ** 2 / info["shape"]
    dmean = np.nanmean(np.where(~info["evmask"], z1, np.nan), axis=1)
    return rt, info, dmean


def intervals(mask_row):
    m = np.concatenate([[False], mask_row, [False]]).astype(int)
    d = np.diff(m)
    return [[int(a), int(b)] for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0])]


def run(name, fix):
    cur = INSTRUMENTS[name][1]
    r, present, utc0, dates, rt_file, W_file = load(name)
    S = len(dates)
    rt, info, dmean = deseas(r, present, dates, utc0, cur)
    d_rt = float(np.max(np.abs(rt - rt_file)))
    print(f"[BE3] {name}: deseasonalise rerun vs a2 file max |diff| {d_rt:.3g}, W diff {np.nanmax(np.abs(info['W'] - W_file)):.3g}", flush=True)
    res = chain(r, present, utc0, dates, rt_file, cur)
    # sanity: float64 research values vs the stored float32 canon
    zc = np.load(DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    for h in HS:
        a, b = res["L"][h], zc[f"L_{h}"].astype(float)
        ok = np.isfinite(a) & np.isfinite(b)
        assert np.max(np.abs(a[ok] - b[ok])) < 1e-6 and (np.isfinite(a) == np.isfinite(b)).all(), h
    for p in PAIRS:
        a, b = res["G"][p], zc[f"pS_{p}"].astype(float)
        ok = np.isfinite(a) & np.isfinite(b)
        assert np.max(np.abs(a[ok] - b[ok])) < 1e-6, p
    valid = res["valid"]
    idx_v = np.where(valid)[0]
    tix = [int(np.searchsorted(dates, pd.Timestamp(t))) for t in TARGETS]
    assert all(str(dates[i].date()) == t for i, t in zip(tix, TARGETS)), "target session missing"
    p1 = int(np.searchsorted(idx_v, tix[0]))
    s_rel = int(idx_v[p1 - YEAR])                  # first pool session of the first target: JS computes from here
    s0 = s_rel - 20                                 # r~ needed from here (4-week window)
    d0 = int(np.searchsorted(dates, CAL_END, side="right"))      # first session after the calendar ends
    f0 = min(s0, d0 - 300) - 1
    off = london_minutes_to_key(dates)
    # slot-relative history seed: per clock key, the last 60 (v5, v2h) before s_rel (A3.slot_rel internals)
    rr = (r ** 2).ravel()
    v = {h: A3.nan_rolling_mean(rr, k).reshape(S, NMIN)[:, STEP - 1::STEP] for h, k in (("5m", 5), ("2h", 120))}
    keys = np.where(B[None, :] >= 720, B[None, :] + off[:, None], B[None, :])
    seed = {}
    for s in range(s_rel - 1, -1, -1):
        for b in range(PER):
            k = int(keys[s, b])
            e = seed.setdefault(k, [[], []])
            if len(e[0]) < 60:
                e[0].append(float(v["5m"][s, b]))
                e[1].append(float(v["2h"][s, b]))
        if s < s_rel - 4000:
            break
    seed = {k: [e[0][::-1], e[1][::-1]] for k, e in seed.items()}
    sl = slice(f0, S)
    rt_from = s0
    ENG.joinpath(f"{name}.bin").write_bytes(np.ascontiguousarray(np.concatenate([r[sl].ravel(), rt_file[rt_from:].ravel()]), "<f8").tobytes())
    tg = {}
    for t, i in zip(TARGETS, tix):
        rows = slice(i * PER, (i + 1) * PER)
        tg[t] = {"y": {h: fl(res["y"][h][rows]) for h in HS}, "rel5": fl(res["rel"]["5m"][rows]), "rel2h": fl(res["rel"]["2h"][rows]),
                 "L": {h: fl(res["L"][h][rows]) for h in ["5m"] + HS}, "G": {p: fl(res["G"][p][rows]) for p in PAIRS}}
    # --- speed (c1 FAM speed, read from the float32 A3 store as c1 does) ---
    xs = {h: zc[f"y_{h}"].astype(np.float64) for h in SP_BASE if "-" not in h}
    xs.update({p: zc[f"S_{p}"].astype(np.float64) for p in PAIRS})
    for h in HS:
        a, b = xs.get(h), np.float32(res["y"][h]).astype(np.float64)
        if a is not None:
            print(f"[BE3] {name}: canon y|{h} == float32(research y) on {np.mean((a == b) | (~np.isfinite(a) & ~np.isfinite(b))):.6f}", flush=True)
    spd_seed, spd_V, spd_P = {}, {}, {}
    cut = s_rel * PER
    for bn, hmin in SP_BASE.items():
        x = xs[bn]
        keep_n = A3.steps(max(A3.LAGS) * hmin)
        spd_seed[bn] = {"buf": fl(x[cut - keep_n:cut]), "ema": []}
        for lm in A3.LAGS:
            V, _, _ = A3.speed_acc(x, hmin, lm, 5)
            k = f"{'VG' if '-' in bn else 'V'}|{bn}|{lm}"
            spd_seed[bn]["ema"].append(None if not np.isfinite(V[cut - 1]) else float(V[cut - 1]))
            spd_V[k], spd_P[k] = V, A3.trailing_pct(V, valid)
    for t, i in zip(TARGETS, tix):
        rows = slice(i * PER, (i + 1) * PER)
        tg[t]["V"] = {k: fl(v[rows]) for k, v in spd_V.items()}
        tg[t]["VP"] = {k: fl(v[rows]) for k, v in spd_P.items()}
    meta = {"name": name, "speed_seed": spd_seed, "dates": [str(d.date()) for d in dates[sl]], "valid": [bool(x) for x in valid[sl]],
            "off": [int(x) for x in off[sl]], "n": S - f0, "rt_from": s0 - f0, "s_rel": s_rel - f0, "d0": d0 - f0,
            "masks": {str(s - f0): intervals(info["evmask"][s]) for s in range(f0, d0) if info["evmask"][s].any()},
            "dmean": fl(dmean[sl]), "W": fl(info["W"][sl]), "rel_seed": {str(k): e for k, e in seed.items()}, "targets": tg}
    # --- release-masking question: rebuild the whole chain with no calendar (no masks, no release factor anywhere) ---
    keep_le = A2.load_events
    A2.load_events = lambda c, include_standard=False: pd.DataFrame({"t": pd.Series([], dtype="datetime64[ns, UTC]"),
                                                                       "cls": pd.Series([], dtype=object)})
    try:
        rt_nc, info_nc, _ = deseas(r, present, dates, utc0, cur)
    finally:
        A2.load_events = keep_le
    nc = chain(r, present, utc0, dates, rt_nc, cur)
    meas = {}
    for t, i in zip(TARGETS, tix):
        rows = slice(i * PER, (i + 1) * PER)
        dl = {k: float(np.nanmax(np.abs(nc["L"][k][rows] - res["L"][k][rows]))) for k in ["5m"] + HS}
        dg = {p: float(np.nanmax(np.abs(nc["G"][p][rows] - res["G"][p][rows]))) for p in PAIRS}
        mean_all = float(np.nanmean(np.abs(np.concatenate([nc["L"][k][rows] - res["L"][k][rows] for k in ["5m"] + HS] +
                                                          [nc["G"][p][rows] - res["G"][p][rows] for p in PAIRS]))))
        meas[t] = {"W_research": float(info["W"][i]), "W_nocal": float(info_nc["W"][i]),
                   "rt_rel_diff_target": float(np.nanmax(np.abs(rt_nc[i] - rt_file[i]) / np.maximum(np.abs(rt_file[i]), 1e-300))),
                   "max_abs_L": dl, "max_abs_G": dg, "mean_abs_all": mean_all}
    meta["nocal"] = meas
    print(f"[BE3] {name}: no-calendar rebuild vs research: {json.dumps(meas)}", flush=True)
    ENG.joinpath(f"{name}.json").write_text(json.dumps(meta), encoding="utf-8")
    print(f"[BE3] {name}: history {S - f0} sessions from {dates[f0].date()} (r~ seed from {dates[s0].date()}, JS r~ from "
          f"{dates[d0].date()}), {ENG.joinpath(name + '.bin').stat().st_size / 1e6:.1f} MB", flush=True)

    if name == "GOLD":                      # committed building-block fixture: 2026-12-01
        i = tix[1]
        prev = np.arange(i - 60, i + 1)
        allw = list(range(i - 300, i))
        keys_i = keys[i]
        fix.update({
            "name": name, "date": TARGETS[1], "off": int(off[i]), "weekday": int(dates[i].weekday()),
            "r61": b64(r[prev]), "off61": [int(off[j]) for j in prev],
            "masks61": [intervals(info["evmask"][j]) for j in prev],
            "shape": b64(info["shape"][i]), "W": float(info["W"][i]), "dmean_i": float(dmean[i]),
            "dmean_prev300": fl(dmean[allw]), "wd_prev300": [int(dates[j].weekday()) for j in allw],
            "rt20": b64(rt_file[i - 19:i + 1]), "y": {h: fl(res["y"][h][i * PER:(i + 1) * PER]) for h in ("30m", "2h", "1d", "1w")},
        })
        # slot-relative: the last 60 values of each of this session's keys before it, and the research rel at each mark
        hist = {}
        for b in range(PER):
            k = int(keys_i[b])
            js, bs = [], []
            for j in range(i - 1, -1, -1):
                hit = np.where(keys[j] == k)[0]
                if len(hit):
                    js.append(j)
                    bs.append(int(hit[0]))
                if len(js) == 60:
                    break
            js, bs = js[::-1], bs[::-1]
            hist[str(k)] = [[float(v["5m"][j, bb]) for j, bb in zip(js, bs)], [float(v["2h"][j, bb]) for j, bb in zip(js, bs)]]
        fix["rel_hist"] = hist
        fix["r_prev_tail"] = b64(r[i - 1, -120:])
        fix["rel5"] = fl(res["rel"]["5m"][i * PER:(i + 1) * PER])
        fix["rel2h"] = fl(res["rel"]["2h"][i * PER:(i + 1) * PER])
        rng = np.random.default_rng(7)
        pool = np.round(rng.normal(size=600), 3)          # ties on purpose
        xs = np.concatenate([pool[:20], rng.normal(size=20), [np.nan]])
        ps = np.sort(pool)
        fix["pct_case"] = {"pool": fl(pool), "x": fl(xs), "p": fl(np.where(np.isfinite(xs), np.searchsorted(ps, np.nan_to_num(xs), side="right") / len(ps), np.nan))}
    return {str(d.date()): int(o) for d, o in zip(dates, off)}


if __name__ == "__main__":
    names = sys.argv[1:] or NAMES
    fix, offs = {}, {}
    for n in names:
        offs.update(run(n, fix))
    if fix:
        fix["dst_off"] = offs
        FIX.write_text(json.dumps(fix), encoding="utf-8")
        print(f"[BE3] fixture {FIX} {FIX.stat().st_size / 1e6:.2f} MB", flush=True)
