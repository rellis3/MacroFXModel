"""kronos-zero-shot-range: exploratory screen, NOT pre-registered (register row 2026-12-18).

Does the open-weights Kronos K-line foundation model (github.com/shiyu-coder/Kronos, MIT), used zero-shot on CPU,
forecast the rest of the London session better than the plain clock and the Multiverse cloud?

Scored exactly as the Multiverse walk-forward (scripts/multiverse-engine/walkforward.py): for every session and
checkpoint (07:00 / 12:00 / 15:00 London = 28 / 48 / 60 completed 15-minute slots) the 22:00 close and the remaining
range, in sigma_pt units, CRPS, 90% coverage, PIT. Cloud and clock come from walkforward.score_inst unchanged; Kronos is
added as a third forecaster on the SAME rows. Kronos gets the last CONTEXT 15-minute OHLCV bars that closed at or before
the checkpoint (tick volume from OANDA), London-time stamps, and returns SAMPLES sampled paths to 22:00. A row where the
market has no closed bar in the 15 minutes before the checkpoint is dropped for all three forecasters.

    .venvs/kronos/Scripts/python scripts/kronos-zero-shot-range/screen.py --insts NQ --limit 6      # smoke / timing
    .venvs/kronos/Scripts/python scripts/kronos-zero-shot-range/screen.py --all                      # the screen
    .venvs/kronos/Scripts/python scripts/kronos-zero-shot-range/screen.py --summarise-only

Requires: a venv with torch (CPU is fine), einops, huggingface_hub, safetensors and the Kronos repo cloned at
KRONOS_SRC (default C:/Users/relli/.venvs/kronos-src). Weights download from Hugging Face on first use.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "multiverse-engine"))
import common as C  # noqa: E402
import walkforward as WF  # noqa: E402

KRONOS_SRC = Path(os.environ.get("KRONOS_SRC", "C:/Users/relli/.venvs/kronos-src"))
OUT = ROOT / "analysis" / "output" / "kronos-zero-shot-range"
CACHE = OUT / "_bars"                       # 15-minute bars, git-ignored
PATHS = OUT / "_paths"                      # sampled paths in sigma units (--save-paths), git-ignored
SEED = 20261218
INSTS = ["NQ", "DE30", "US2000", "EURUSD", "GOLD"]
M1 = {"NQ": "nq", "DE30": "de30", "US2000": "us2000", "EURUSD": "eurusd", "GOLD": "gold"}
START, END = "2025-09-01", "2026-12-11"
MODELS = {"small": ("NeoQuasar/Kronos-Tokenizer-base", "NeoQuasar/Kronos-small", 512),
          "mini": ("NeoQuasar/Kronos-Tokenizer-2k", "NeoQuasar/Kronos-mini", 2048),
          "base": ("NeoQuasar/Kronos-Tokenizer-base", "NeoQuasar/Kronos-base", 512)}


# ── bars ─────────────────────────────────────────────────────────────────────────────────────────────────────────

def bars15(inst: str) -> pd.DataFrame:
    """15-minute OHLCV bars (UTC bar open, quarter-hour aligned) from the research M1 store, cached."""
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / f"{inst}_15m.parquet"
    if p.exists():
        return pd.read_parquet(p)
    df = pd.read_parquet(ROOT / "VolRangeForecaster" / "data" / "m1" / f"{M1[inst]}_m1.parquet")
    if "datetime" in df.columns:
        df = df.set_index("datetime")
    df.index = pd.to_datetime(df.index, utc=True)
    df = df[df.index >= "2024-06-01"]
    b = df.resample("15min", label="left", closed="left").agg(open=("open", "first"), high=("high", "max"),
                                                               low=("low", "min"), close=("close", "last"),
                                                               volume=("volume", "sum")).dropna(subset=["open"])
    b = b.reset_index().rename(columns={"datetime": "time", "index": "time"})
    b.to_parquet(p)
    return b


# ── Kronos ───────────────────────────────────────────────────────────────────────────────────────────────────────

def load_kronos(name: str, threads: int):
    import torch
    torch.set_num_threads(threads)
    sys.path.insert(0, str(KRONOS_SRC))
    from model import Kronos, KronosTokenizer  # noqa
    tok_id, mod_id, max_ctx = MODELS[name]
    tok = KronosTokenizer.from_pretrained(tok_id).eval()
    mod = Kronos.from_pretrained(mod_id).eval()
    return tok, mod, max_ctx


def sample_paths(tok, mod, x_norm: np.ndarray, x_stamp: np.ndarray, y_stamp: np.ndarray, max_ctx: int,
                 pred_len: int, samples: int, T: float, top_p: float, seed: int) -> np.ndarray:
    """The repo's auto_regressive_inference WITHOUT the final mean over samples: returns [B, samples, pred_len, 6]
    (normalised units). Everything else (clip, buffers, nucleus sampling) is the repo's code, unchanged."""
    import torch
    from model.kronos import sample_from_logits
    torch.manual_seed(seed)
    with torch.no_grad():
        x = torch.from_numpy(x_norm.astype(np.float32)); xs = torch.from_numpy(x_stamp.astype(np.float32))
        ys = torch.from_numpy(y_stamp.astype(np.float32))
        x = torch.clip(x, -5, 5)
        B = x.size(0)
        x = x.unsqueeze(1).repeat(1, samples, 1, 1).reshape(-1, x.size(1), x.size(2))
        xs = xs.unsqueeze(1).repeat(1, samples, 1, 1).reshape(-1, xs.size(1), xs.size(2))
        ys = ys.unsqueeze(1).repeat(1, samples, 1, 1).reshape(-1, ys.size(1), ys.size(2))
        x_token = tok.encode(x, half=True)
        L0 = x.size(1); bs = x_token[0].size(0); full_stamp = torch.cat([xs, ys], dim=1)
        gen_pre = x_token[0].new_empty(bs, pred_len); gen_post = x_token[1].new_empty(bs, pred_len)
        pre = x_token[0].new_zeros(bs, max_ctx); post = x_token[1].new_zeros(bs, max_ctx)
        bl = min(L0, max_ctx); s0 = max(0, L0 - max_ctx)
        pre[:, :bl] = x_token[0][:, s0:s0 + bl]; post[:, :bl] = x_token[1][:, s0:s0 + bl]
        for i in range(pred_len):
            cur = L0 + i; wl = min(cur, max_ctx)
            inp = [pre[:, :wl], post[:, :wl]] if cur <= max_ctx else [pre, post]
            st = full_stamp[:, max(0, cur - max_ctx):cur, :].contiguous()
            s1_logits, ctx = mod.decode_s1(inp[0], inp[1], st)
            sp = sample_from_logits(s1_logits[:, -1, :], temperature=T, top_k=0, top_p=top_p, sample_logits=True)
            s2_logits = mod.decode_s2(ctx, sp)
            spo = sample_from_logits(s2_logits[:, -1, :], temperature=T, top_k=0, top_p=top_p, sample_logits=True)
            gen_pre[:, i] = sp.squeeze(-1); gen_post[:, i] = spo.squeeze(-1)
            if cur < max_ctx:
                pre[:, cur] = sp.squeeze(-1); post[:, cur] = spo.squeeze(-1)
            else:
                pre.copy_(torch.roll(pre, shifts=-1, dims=1)); post.copy_(torch.roll(post, shifts=-1, dims=1))
                pre[:, -1] = sp.squeeze(-1); post[:, -1] = spo.squeeze(-1)
        full_pre = torch.cat([x_token[0], gen_pre], dim=1); full_post = torch.cat([x_token[1], gen_post], dim=1)
        tot = L0 + pred_len; cs = max(0, tot - max_ctx)
        z = tok.decode([full_pre[:, cs:tot].contiguous(), full_post[:, cs:tot].contiguous()], half=True)
        z = z.reshape(B, samples, z.size(1), z.size(2))[:, :, -pred_len:, :]
        return z.cpu().numpy()


def stamps(ts: pd.DatetimeIndex) -> np.ndarray:
    lt = ts.tz_convert("Europe/London")
    return np.stack([lt.minute, lt.hour, lt.weekday, lt.day, lt.month], axis=1).astype(np.float32)


# ── scoring ──────────────────────────────────────────────────────────────────────────────────────────────────────

def fair_crps(x: np.ndarray, y: float) -> float:
    """Ferro's fair CRPS of an m-member ensemble: mean|x-y| - sum|xi-xj| / (2 m (m-1))."""
    m = len(x)
    return float(np.abs(x - y).mean() - np.abs(x[:, None] - x[None, :]).sum() / (2 * m * (m - 1)))


def kronos_row(paths: np.ndarray, base: float, sigma: float, y_close: float, y_range: float) -> dict:
    """paths [samples, pred_len, 6] in price. Outcomes in sigma units from the checkpoint close, like C.futures."""
    close = np.log(paths[:, -1, 3] / base) / sigma
    up = np.log(paths[:, :, 1].max(1) / base) / sigma; dn = np.log(paths[:, :, 2].min(1) / base) / sigma
    up = np.maximum(up, np.maximum(close, 0)); dn = np.minimum(dn, np.minimum(close, 0))
    rng_ = up - dn
    w = np.ones(len(close))
    q05, q95 = np.quantile(close, 0.05), np.quantile(close, 0.95)
    return dict(crps_close=C.wcrps(close, w, y_close), crps_range=C.wcrps(rng_, w, y_range),
                fcrps_close=fair_crps(close, y_close), fcrps_range=fair_crps(rng_, y_range),
                cover90=bool(q05 <= y_close <= q95), pit=float((close <= y_close).mean()),
                med_close=float(np.median(close)), med_range=float(np.median(rng_)), ess=float(len(close)),
                bad=int((~np.isfinite(paths)).sum()))


def run_inst(inst: str, args, tok, mod, max_ctx) -> list[dict]:
    lib = C.load_library(C.LIB_DIR / f"{inst}.npz")
    rows = WF.score_inst(lib, args.start, args.end)                      # cloud + clock, unchanged
    if args.stride > 1:                                                   # every Nth session (compute budget)
        dates = sorted({r["date"] for r in rows})
        keep = {d for i, d in enumerate(dates) if i % args.stride == args.offset}
        rows = [r for r in rows if r["date"] in keep]
    bars = bars15(inst)
    bt = pd.DatetimeIndex(pd.to_datetime(bars["time"], utc=True))
    arr = bars[["open", "high", "low", "close", "volume"]].to_numpy(np.float64)
    arr = np.concatenate([arr, (arr[:, 4] * arr[:, :4].mean(1))[:, None]], axis=1)       # amount, as the repo does
    pos = {d: j for j, d in enumerate(lib["dates"])}
    out, jobs = [], {}
    for r in rows:
        j = pos[r["date"]]; k = r["k"]
        T = pd.Timestamp(r["date"], tz="Europe/London") + pd.Timedelta(minutes=k * C.SLOT_MIN)
        T = T.tz_convert("UTC")
        e = int(bt.searchsorted(T))                                    # bars with open < T
        if e == 0 or bt[e - 1] != T - pd.Timedelta(minutes=15):
            r["dropped"] = "no closed bar before checkpoint"; continue
        s = max(0, e - args.context)
        if e - s < args.context:
            r["dropped"] = "short context"; continue
        r["_ctx"] = (s, e); r["_sigma"] = float(lib["sigma"][j]); r["_base"] = float(arr[e - 1, 3])
        jobs.setdefault(k, []).append(r)
    if args.limit:
        for k in jobs:
            jobs[k] = jobs[k][:args.limit]
        keep = {id(r) for k in jobs for r in jobs[k]}
        rows = [r for r in rows if id(r) in keep]
    n_done = 0; t0 = time.time(); saved = []
    for k, rs in jobs.items():
        pred_len = C.SLOTS - k
        for b0 in range(0, len(rs), args.batch):
            batch = rs[b0:b0 + args.batch]
            X, XS, YS, mean, std = [], [], [], [], []
            for r in batch:
                s, e = r["_ctx"]; x = arr[s:e]
                m, sd = x.mean(0), x.std(0); mean.append(m); std.append(sd)
                X.append((x - m) / (sd + 1e-5)); XS.append(stamps(bt[s:e]))
                T = bt[e - 1] + pd.Timedelta(minutes=15)
                YS.append(stamps(pd.date_range(T, periods=pred_len, freq="15min", tz="UTC")))
            z = sample_paths(tok, mod, np.stack(X), np.stack(XS), np.stack(YS), max_ctx, pred_len, args.samples,
                             args.T, args.top_p, SEED + k * 100000 + b0)
            for i, r in enumerate(batch):
                paths = z[i] * (std[i] + 1e-5) + mean[i]
                paths[..., :4] = np.maximum(paths[..., :4], 1e-9)
                r["kronos"] = kronos_row(paths, r["_base"], r["_sigma"], r["y_close"], r["y_range"])
                if args.save_paths:                                   # sigma-unit path per sample: [S, pred_len, 3] c/h/l
                    pc = np.log(paths[:, :, [3, 1, 2]] / r["_base"]) / r["_sigma"]
                    saved.append((r["date"], k, pc.astype(np.float32)))
            n_done += len(batch)
            print(f"  {inst} k={k} {n_done}/{sum(len(v) for v in jobs.values())} {time.time() - t0:.0f}s", flush=True)
    for r in rows:
        for key in ("_ctx", "_sigma", "_base"):
            r.pop(key, None)
    if args.save_paths and saved:
        PATHS.mkdir(parents=True, exist_ok=True)
        L = max(p.shape[1] for _, _, p in saved); S = saved[0][2].shape[0]
        arr = np.full((len(saved), S, L, 3), np.nan, np.float32)
        for i, (_, _, p) in enumerate(saved):
            arr[i, :, :p.shape[1]] = p
        np.savez_compressed(PATHS / f"{args.tag or args.model}_{inst}.npz", date=np.array([d for d, _, _ in saved]),
                            k=np.array([k for _, k, _ in saved]), paths=arr)
    return rows


def summarise(all_rows: dict, rng) -> dict:
    scored = {i: [r for r in rs if "kronos" in r] for i, rs in all_rows.items()}
    out = dict(n_rows={i: len(v) for i, v in scored.items()},
               n_dropped={i: sum(1 for r in rs if "dropped" in r) for i, rs in all_rows.items()},
               kronos_vs_clock=WF.summarise(scored, rng, names=("kronos", "clock"), halves=("2026-04-30",)),
               kronos_vs_cloud=WF.summarise(scored, rng, names=("kronos", "cloud"), halves=("2026-04-30",)),
               cloud_vs_clock=WF.summarise(scored, rng, names=("cloud", "clock"), halves=("2026-04-30",)))
    # fair CRPS (ensemble-size corrected) skill, pooled, with the same block bootstrap
    for tgt in ("range", "close"):
        for bench in ("clock", "cloud"):
            pooled = {}
            for rs in scored.values():
                for r in rs:
                    q = pooled.setdefault(r["date"], [0.0, 0.0]); q[0] += r["kronos"][f"fcrps_{tgt}"]; q[1] += r[bench][f"crps_{tgt}"]
            out[f"fair_skill_{tgt}_vs_{bench}"] = dict(zip(("skill", "lo", "hi"), WF.block_ci(pooled, rng))) if pooled else None
    # by checkpoint
    byk = {}
    for rs in scored.values():
        for r in rs:
            d = byk.setdefault(r["k"], {"kr": 0.0, "clock": 0.0, "cloud": 0.0, "n": 0})
            d["kr"] += r["kronos"]["crps_range"]; d["clock"] += r["clock"]["crps_range"]; d["cloud"] += r["cloud"]["crps_range"]; d["n"] += 1
    out["range_skill_by_k"] = {k: dict(n=v["n"], vs_clock=1 - v["kr"] / v["clock"], vs_cloud=1 - v["kr"] / v["cloud"]) for k, v in byk.items()}
    out["kronos_bias"] = {i: dict(med_range_over_y=float(np.median([r["kronos"]["med_range"] / max(r["y_range"], 1e-9) for r in rs])),
                                  mean_pit=float(np.mean([r["kronos"]["pit"] for r in rs])),
                                  bad_values=int(sum(r["kronos"]["bad"] for r in rs))) for i, rs in scored.items() if rs}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--insts", nargs="*", default=None)
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--start", default=START); ap.add_argument("--end", default=END)
    ap.add_argument("--model", default="small", choices=list(MODELS))
    ap.add_argument("--context", type=int, default=512)
    ap.add_argument("--samples", type=int, default=20)
    ap.add_argument("--batch", type=int, default=8, help="forecasts per forward batch (x samples sequences)")
    ap.add_argument("--T", type=float, default=1.0); ap.add_argument("--top_p", type=float, default=0.9)
    ap.add_argument("--threads", type=int, default=6)
    ap.add_argument("--limit", type=int, default=0, help="first N sessions per checkpoint (timing)")
    ap.add_argument("--stride", type=int, default=1, help="score every Nth session only (CPU budget)")
    ap.add_argument("--offset", type=int, default=0)
    ap.add_argument("--tag", default="")
    ap.add_argument("--summarise-only", action="store_true")
    ap.add_argument("--save-paths", action="store_true", help="store every sampled path (sigma units) in _paths/")
    args = ap.parse_args()
    insts = INSTS if (args.all or not args.insts) else args.insts
    tag = args.tag or args.model
    OUT.mkdir(parents=True, exist_ok=True)
    rows_path = OUT / f"rows_{tag}.json"
    if args.summarise_only:
        all_rows = json.loads(rows_path.read_text())
    else:
        tok, mod, max_ctx = load_kronos(args.model, args.threads)
        all_rows = json.loads(rows_path.read_text()) if rows_path.exists() and not args.limit else {}
        for inst in insts:
            if inst in all_rows and not args.limit:
                print(inst, "already scored, skipping"); continue
            t0 = time.time()
            all_rows[inst] = run_inst(inst, args, tok, mod, max_ctx)
            print(inst, "done", f"{time.time() - t0:.0f}s", flush=True)
            if not args.limit:
                rows_path.write_text(json.dumps(all_rows))
    rng = np.random.default_rng(SEED)
    summ = summarise(all_rows, rng)
    summ["config"] = dict(model=args.model, context=args.context, samples=args.samples, T=args.T, top_p=args.top_p,
                          start=args.start, end=args.end, seed=SEED, limit=args.limit, insts=insts,
                          stride=args.stride, offset=args.offset, bars_min=C.SLOT_MIN,
                          checkpoints=list(WF.CHECKPOINTS), note="exploratory, not pre-registered")
    (OUT / f"summary_{tag}{'_limit' if args.limit else ''}.json").write_text(json.dumps(summ, indent=1, default=float))
    print(json.dumps({k: summ[k] for k in ("n_rows", "n_dropped", "range_skill_by_k", "kronos_bias")}, indent=1, default=float))
    for name in ("kronos_vs_clock", "kronos_vs_cloud", "cloud_vs_clock"):
        p = summ[name]["pooled"]
        print(name, "range", {k: (round(v, 4) if isinstance(v, float) else v) for k, v in p["crps_range"].items()},
              "| close", {k: (round(v, 4) if isinstance(v, float) else v) for k, v in p["crps_close"].items()},
              "| cover90", round(summ[name]["coverage90_pooled"], 3))
    for tgt in ("range", "close"):
        for bench in ("clock", "cloud"):
            print(f"fair CRPS skill {tgt} vs {bench}:", summ[f"fair_skill_{tgt}_vs_{bench}"])


if __name__ == "__main__":
    main()
