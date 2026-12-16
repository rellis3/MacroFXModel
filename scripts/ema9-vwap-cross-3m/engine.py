"""EMA9 x session-VWAP cross on 3-minute RTH bars (study ema9-vwap-cross-3m).

Rule as described in the clip (YouTube/Vela, owner 2026-12-16):
  - 3-minute chart, regular trading hours only (09:30-16:00 America/New_York)
  - EMA9 of close; VWAP anchored at the session open, source OHLC4
  - EMA9 closes above VWAP -> long ("calls"); closes below -> short ("puts")
  - exit when a candle closes back through the EMA9 against the position
  - flat at the cash close

Bars: built here from OANDA M1 mid OHLC. A 3-minute bar's high/low is the max/min
of its three M1 highs/lows (owner's rule 2026-12-13: say where highs and lows come
from). No volume column exists in the cloud M1 cache, so VWAP is unweighted OHLC4
by default (`vwap_mode='twap'`); `vwap_mode='range'` weights each bar by its range
as a volume proxy.

No lookahead: a cross is known only at the close of bar t. The headline fill is the
OPEN of bar t+1 ('honest'); 'optimistic' fills at bar t's close, which is what a
chart replay shows.
"""
import numpy as np
import pandas as pd
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
CACHE = "analysis/output/oi-wall-building-forward/_cache/m1_{}.parquet"
INSTRUMENTS = {"NQ": "NAS100_USD", "SPX500": "SPX500_USD", "DOW": "US30_USD", "RUT": "US2000_USD"}
RTH_START, RTH_END = 9 * 60 + 30, 16 * 60          # minutes past NY midnight
BARS_PER_SESSION = (RTH_END - RTH_START) // 3      # 130

# The cash session a retail chart's "RTH" switch shows, per market. The US row is the one
# the banked runs used (ema9-vwap-cross-3m and -oot); DE and UK were added 2026-12-16 for
# ema9-vwap-20bar, which scores the 20-bar cell on markets the cell was not found on.
SESSIONS = {
    "US": dict(tz="America/New_York", start=9 * 60 + 30, end=16 * 60),     # 09:30-16:00, 130 bars
    "DE": dict(tz="Europe/Berlin", start=9 * 60, end=17 * 60 + 30),        # Xetra 09:00-17:30, 170 bars
    "UK": dict(tz="Europe/London", start=8 * 60, end=16 * 60 + 30),        # LSE 08:00-16:30, 170 bars
}


def session_bars(name: str) -> int:
    s = SESSIONS[name]
    return (s["end"] - s["start"]) // 3


def load_m1(key: str) -> pd.DataFrame:
    """The cloud cache used by the first run (OHLC only, 2026-07-26 -> 2026-12-10)."""
    df = pd.read_parquet(CACHE.format(key))
    df.index = pd.to_datetime(df.index).tz_localize("UTC")
    return df.sort_index()


def load_m1_root(pair: str, root: str) -> pd.DataFrame:
    """A ten-year store, through the canonical loader (`forge.bars.load_m1`): handles the
    RangeIndex+`time` layout, drops duplicate minutes, and leaves `volume` NaN when the
    feed has none. `pair`/`root` are forge keys, e.g. ("nq", "portfolioBacktest/cache")."""
    import sys
    from pathlib import Path
    repo = str(Path(__file__).resolve().parents[2])
    if repo not in sys.path:
        sys.path.insert(0, repo)
    from forge.bars import load_m1 as _forge_load_m1
    df = _forge_load_m1(pair, root)
    if df.index.tz is None:
        df.index = df.index.tz_localize("UTC")
    return df.sort_index()


def rth_3m_bars(df: pd.DataFrame, min_bars: int | None = None, session: str = "US") -> pd.DataFrame:
    """3-minute cash-session bars, stamped by bar start in the market's own clock, only from
    complete sessions. `session` is a key of SESSIONS; "US" reproduces the banked runs."""
    spec = SESSIONS[session]
    tz = NY if session == "US" else ZoneInfo(spec["tz"])
    start, end = spec["start"], spec["end"]
    if min_bars is None:
        min_bars = (end - start) // 3
    ny = df.index.tz_convert(tz)
    mins = ny.hour * 60 + ny.minute
    keep = (mins >= start) & (mins < end) & (ny.dayofweek < 5)
    d = df.loc[keep].copy()
    ny = ny[keep]
    d["session"] = pd.Index(ny.date)
    d["slot"] = ((ny.hour * 60 + ny.minute) - start) // 3
    g = d.groupby(["session", "slot"])
    cols = {
        "open": g["open"].first(),
        "high": g["high"].max(),
        "low": g["low"].min(),
        "close": g["close"].last(),
        "n_m1": g["close"].size(),
    }
    if "volume" in d.columns:
        cols["volume"] = g["volume"].sum(min_count=1)
    bars = pd.DataFrame(cols).reset_index()
    full = bars.groupby("session")["slot"].size()
    good = set(full[full >= min_bars].index)
    bars = bars[bars["session"].isin(good)].sort_values(["session", "slot"]).reset_index(drop=True)
    return bars


def add_indicators(bars: pd.DataFrame, vwap_mode: str = "twap", ema_reset: bool = True,
                   ema_len: int = 9) -> pd.DataFrame:
    """EMA9 of close and session-anchored VWAP of OHLC4, per session."""
    out = []
    alpha = 2.0 / (ema_len + 1)
    carry = None
    for sess, d in bars.groupby("session", sort=True):
        d = d.sort_values("slot").copy()
        ohlc4 = (d["open"] + d["high"] + d["low"] + d["close"]) / 4.0
        if vwap_mode == "twap":
            w = np.ones(len(d))
        elif vwap_mode == "volume":
            if "volume" not in d.columns or not np.isfinite(d["volume"].to_numpy(float)).all():
                raise ValueError("vwap_mode='volume' needs a volume column with no gaps")
            w = d["volume"].to_numpy(float)
            if (w <= 0).any():                       # a halted/illiquid 3-minute bar
                pos = w[w > 0]
                w = np.where(w > 0, w, np.median(pos) if pos.size else 1.0)
        elif vwap_mode == "range":
            w = (d["high"] - d["low"]).to_numpy()
            w = np.where(w > 0, w, np.nanmedian(w[w > 0]) if (w > 0).any() else 1.0)
        else:
            raise ValueError(vwap_mode)
        d["vwap"] = np.cumsum(ohlc4.to_numpy() * w) / np.cumsum(w)
        c = d["close"].to_numpy()
        e = np.empty(len(c))
        seed = c[0] if (ema_reset or carry is None) else carry + alpha * (c[0] - carry)
        e[0] = seed
        for i in range(1, len(c)):
            e[i] = e[i - 1] + alpha * (c[i] - e[i - 1])
        carry = e[-1]
        d["ema"] = e
        out.append(d)
    return pd.concat(out, ignore_index=True)


def session_trades(d: pd.DataFrame, fill: str = "honest", exit_rule: str = "close",
                   warmup: int = 9, cost_bp_rt: float = 0.68) -> list:
    """Trades for one session. d must hold open/high/low/close/ema/vwap sorted by slot."""
    o = d["open"].to_numpy(); h = d["high"].to_numpy(); l = d["low"].to_numpy()
    c = d["close"].to_numpy(); e = d["ema"].to_numpy(); v = d["vwap"].to_numpy()
    n = len(c)
    diff = np.sign(e - v)
    pos, entry_px, entry_i, trades = 0, np.nan, -1, []

    def close_at(i, px, reason):
        nonlocal pos, entry_px, entry_i
        gross = pos * np.log(px / entry_px) * 1e4
        trades.append(dict(session=d["session"].iloc[0], side=pos, entry_slot=int(entry_i),
                           exit_slot=int(i), entry_px=float(entry_px), exit_px=float(px),
                           bars_held=int(i - entry_i), gross_bp=float(gross),
                           net_bp=float(gross - cost_bp_rt), reason=reason))
        pos, entry_px, entry_i = 0, np.nan, -1

    for t in range(1, n):
        last = t == n - 1
        # --- exits decided on the close of bar t, filled per `fill` ---
        if pos != 0 and not last:
            hit = False
            if exit_rule == "close":
                hit = (pos == 1 and c[t] < e[t]) or (pos == -1 and c[t] > e[t])
                px = c[t] if fill == "optimistic" else o[t + 1]
            else:  # 'wick': intrabar touch of the EMA against the position
                hit = (pos == 1 and l[t] <= e[t]) or (pos == -1 and h[t] >= e[t])
                px = e[t]
            if hit:
                close_at(t, px, "ema_" + exit_rule)
        # --- entries: cross confirmed at the close of bar t ---
        if (not last) and t >= warmup and diff[t] != 0 and diff[t] != diff[t - 1]:
            side = int(diff[t])
            if pos == side:
                pass
            else:
                if pos != 0:
                    close_at(t, c[t] if fill == "optimistic" else o[t + 1], "flip")
                px = c[t] if fill == "optimistic" else o[t + 1]
                pos, entry_px, entry_i = side, px, t
        if last and pos != 0:
            close_at(t, c[t], "session_close")
    return trades


def run(bars: pd.DataFrame, **kw) -> pd.DataFrame:
    rows = []
    for _, d in bars.groupby("session", sort=True):
        rows += session_trades(d.sort_values("slot").reset_index(drop=True), **kw)
    return pd.DataFrame(rows)
