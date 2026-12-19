"""Shared scoring for the ema9-vwap-cross-3m family: one implementation of the rule
pass, the date-clustered bootstrap, the summary block and the registered gate, used by
both `score.py` (the 95-session cloud run) and `run_oot.py` (the ten-year run).

Lego principle: the rule itself lives in engine.py / core.py; this module only runs it
over a session store and turns trades into numbers.
"""
import numpy as np
import pandas as pd

import core as K

COST_RT = 0.68      # bp, round trip (analysis/output/cost-verification/cost_table.json)
MDE_95_SESSIONS = 2.24


def sessions_from_bars(bars: pd.DataFrame) -> list:
    """Bar frame (engine.rth_3m_bars) -> list of per-session arrays."""
    out = []
    has_vol = "volume" in bars.columns
    for d, g in bars.groupby("session", sort=True):
        g = g.sort_values("slot")
        s = dict(date=pd.Timestamp(d), o=g["open"].to_numpy(float), h=g["high"].to_numpy(float),
                 l=g["low"].to_numpy(float), c=g["close"].to_numpy(float))
        if has_vol:
            s["v"] = g["volume"].to_numpy(float)
        out.append(s)
    return out


def run_rule(data: dict, fill="honest", exit_rule="close", vwap_mode="twap", ema_reset=True,
             shuffle=None, anchor=0, perfect=False, fast_ema=9, slow_ema=0, warmup=None, warm_sessions=0,
             reverse=False) -> pd.DataFrame:
    """One pass of the rule over every instrument/session in `data`.

    `slow_ema=0` is the EMA9 x session-VWAP rule (ema9-vwap-cross-3m). A positive
    `slow_ema` replaces the VWAP with a second EMA, i.e. the plain moving-average
    crossover (ema-9-20-cross-3m): the fast EMA is still the exit reference for
    `exit_rule="close"`, and `exit_rule="cross"` means always-in, reverse on the
    opposite cross."""
    rows = []
    for name, sess in data.items():
        carry = carry_slow = None
        for si, s in enumerate(sess):
            o, h, l, c = s["o"], s["h"], s["l"], s["c"]
            vol = s.get("v")
            if shuffle is not None:
                p = shuffle.permutation(len(c))
                o, h, l, c = o[p], h[p], l[p], c[p]
                if vol is not None:
                    vol = vol[p]
            if slow_ema:
                w = None                      # no VWAP in an EMA x EMA cross
            elif vwap_mode == "twap":
                w = None
            elif vwap_mode == "range":
                w = h - l
            elif vwap_mode == "volume":
                if vol is None or not np.isfinite(vol).all():
                    raise ValueError(f"{name}: vwap_mode='volume' needs a complete volume column")
                w = vol
            else:
                raise ValueError(vwap_mode)
            if w is not None:
                pos = w[w > 0]
                w = np.where(w > 0, w, np.median(pos) if pos.size else 1.0)
            if slow_ema:
                if anchor:
                    raise ValueError("anchor placebo is a VWAP control; use a random EMA pair instead")
                v = K.ema9(c, alpha=2.0 / (slow_ema + 1)) if (ema_reset or carry_slow is None) else \
                    K.ema9(np.concatenate(([carry_slow], c)), alpha=2.0 / (slow_ema + 1))[1:]
                carry_slow = v[-1]
            elif anchor:
                v = np.full(len(c), np.nan)
                p4 = (o + h + l + c) / 4.0
                if w is None:
                    v[anchor:] = np.cumsum(p4[anchor:]) / np.arange(1, len(c) - anchor + 1)
                else:
                    v[anchor:] = np.cumsum(p4[anchor:] * w[anchor:]) / np.cumsum(w[anchor:])
            else:
                v = K.vwap_ohlc4(o, h, l, c, w)
            af = 2.0 / (fast_ema + 1)
            e = K.ema9(c, alpha=af) if (ema_reset or carry is None) else \
                K.ema9(np.concatenate(([carry], c)), alpha=af)[1:]
            carry = e[-1]
            if warmup is not None:
                warm = warmup                 # caller's choice: 1 when the EMAs are carried in warm
            else:
                    warm = max(fast_ema, slow_ema, 9) if slow_ema else max(9, anchor + 9)
            if si < warm_sessions:
                # a leading session used ONLY to warm the EMA recursion: the carries above are
                # already updated, and no trade is booked from it (prereg: the first session's
                # EMAs are cold, so it must not be scored -- and dropping it before the
                # recursion, as run.py once did, left the first SCORED session cold instead)
                continue
            sides, px0, px1, i0, i1 = K.simulate(o, h, l, c, e, v, fill=fill, exit_rule=exit_rule,
                                                 warmup=warm, reverse=reverse)
            if len(sides) == 0:
                continue
            g = K.trade_bp(sides, px0, px1)
            if perfect:
                g = np.abs(g)
                sides = np.sign(np.log(px1 / px0))
            for k in range(len(sides)):
                rows.append((name, s["date"], float(sides[k]), int(i0[k]), int(i1[k]), float(g[k])))
    return pd.DataFrame(rows, columns=["inst", "date", "side", "i0", "i1", "gross_bp"])


def boot_mean(tr, cost=COST_RT, b=2000, seed=20261216):
    """Date-clustered bootstrap of the mean net bp per trade (clusters = session dates)."""
    net = tr["gross_bp"].to_numpy() - cost
    uniq, inv = np.unique(tr["date"].to_numpy(), return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed)
    # Same statistic as resampling clusters and taking the mean of the pooled trades, but
    # via each cluster's (sum, count): with ~2,600 session dates in the ten-year run the
    # per-replicate concatenate was the slowest thing in the study. The RNG is drawn in the
    # same order, so the picks -- and the numbers -- are the ones the loop produced.
    sums = np.array([net[ix].sum() for ix in by])
    cnts = np.array([len(ix) for ix in by], dtype=float)
    pick = r.integers(0, len(by), (b, len(by)))
    out = sums[pick].sum(axis=1) / cnts[pick].sum(axis=1)
    return float(net.mean()), float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5)), out


def summary(tr, n_sessions, n_inst, cost=COST_RT, label=""):
    net = tr["gross_bp"] - cost
    return dict(label=label, n=int(len(tr)), gross_bp=round(float(tr.gross_bp.mean()), 3),
                net_bp=round(float(net.mean()), 3), win_rate=round(float((net > 0).mean()), 4),
                median_bp=round(float(net.median()), 3),
                net_bp_per_session=round(float(net.sum() / n_sessions / n_inst), 2),
                breakeven_cost_bp=round(float(tr.gross_bp.mean()), 3),
                bars_held=round(float((tr.i1 - tr.i0).mean()), 2))


def decide(gate: dict, ci_hi: float, mde: float) -> str:
    """Protocol's rule: a cell whose interval still contains its pass bar (net > 0) is
    UNDERPOWERED, never null -- even when it rules out every effect large enough to matter.
    See Amendment A1 of forge/EMA9_VWAP_CROSS_3M_PREREG.md."""
    gate["mde_bp"] = mde
    gate["ci_top_below_mde"] = bool(ci_hi < mde)
    gate["ci_top_below_pass_bar_zero"] = bool(ci_hi < 0)
    gate["ruled_out_at_or_above_bp"] = round(ci_hi, 3)
    # Every computed gate is an enforced gate (owner's rule, 2026-12-13). Match any "<digit>_"
    # key, so a gate added later (7_holm, 8_majority_of_years_positive) cannot be computed,
    # printed beside a verdict and then silently left out of the pass rule.
    numbered = {k: v for k, v in gate.items() if len(k) > 1 and k[0].isdigit() and k[1] == "_"}
    gate["gates_enforced"] = sorted(numbered)
    gate["passed"] = bool(numbered) and all(numbered.values())
    if gate["passed"]:
        return "validated"
    return "null" if gate["ci_top_below_pass_bar_zero"] else "underpowered"
