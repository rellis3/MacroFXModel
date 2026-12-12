"""The universe generator (plans/MULTIVERSE_ENGINE.md, "The universe generator").

An alternate history is a stationary bootstrap (Politis-Romano, mean block 10 sessions) of the COMMON date index:
one drawn date serves every instrument, so that date's cross-market moves come along unchanged, and blocks keep
vol clustering. Each drawn day keeps its real path. An edge can be injected: delta * sigma_pt on the days a signal
fires, spread linearly over the session, so the true answer in that universe is known.

    from multiverse import Panel, draw_dates, Universe
    panel = Panel.load(["EURUSD", "GOLD"])        # libraries from analysis/output/multiverse-engine/library
    u = Universe.draw(panel, rng)                 # same length as the real history
    u.inject(signal_fn, delta=0.10)               # optional
    u.write_bars(out_dir)                         # canonical bar files for any harness
"""
from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


@dataclass
class Panel:
    """Several libraries on one date index. Missing sessions are NaN rows (masked out per instrument)."""
    insts: list[str]
    dates: np.ndarray                      # sorted common date strings (union)
    has: np.ndarray                        # [n_inst, n_dates] bool
    r: np.ndarray                          # session log return open -> 22:00, [n_inst, n_dates]
    rv: np.ndarray
    C: np.ndarray                          # [n_inst, n_dates, SLOTS]
    H: np.ndarray
    L: np.ndarray
    dev: bool = False

    @classmethod
    def load(cls, insts: list[str] | None = None, end: str | None = C.LOCKBOX_END, dev: bool = False,
             lib_dir: Path = C.LIB_DIR) -> "Panel":
        suffix = "_dev" if dev else ""
        if insts is None:
            insts = sorted(p.stem.replace("_dev", "") for p in lib_dir.glob(f"*{suffix}.npz")
                           if dev == p.stem.endswith("_dev"))
        libs = {i: C.load_library(lib_dir / f"{i}{suffix}.npz") for i in insts}
        if end:
            for lib in libs.values():
                keep = lib["dates"] <= end
                for k, v in list(lib.items()):
                    if isinstance(v, np.ndarray) and len(v) == len(keep):
                        lib[k] = v[keep]
        dates = np.array(sorted(set().union(*[set(l["dates"]) for l in libs.values()])))
        pos = {d: j for j, d in enumerate(dates)}
        n, m = len(insts), len(dates)
        has = np.zeros((n, m), bool); r = np.full((n, m), np.nan); rv = np.full((n, m), np.nan)
        Cc = np.full((n, m, C.SLOTS), np.nan, dtype=np.float32); Hh = Cc.copy(); Ll = Cc.copy()
        for a, inst in enumerate(insts):
            lib = libs[inst]
            j = np.array([pos[d] for d in lib["dates"]])
            has[a, j] = True; r[a, j] = lib["C"][:, -1]; rv[a, j] = lib["rv"]
            Cc[a, j] = lib["C"]; Hh[a, j] = lib["H"]; Ll[a, j] = lib["L"]
        return cls(insts, dates, has, r, rv, Cc, Hh, Ll, dev=dev)


def draw_dates(n_dates: int, length: int, rng: np.random.Generator, mean_block: float = 10.0) -> np.ndarray:
    """Stationary bootstrap of indices 0..n_dates-1: each step continues the block with probability 1 - 1/mean_block,
    else jumps to a uniform random start. Wraps around at the end (Politis-Romano circular version)."""
    p = 1.0 / mean_block
    out = np.empty(length, dtype=np.int64)
    out[0] = rng.integers(n_dates)
    jumps = rng.random(length) < p
    starts = rng.integers(n_dates, size=length)
    for t in range(1, length):
        out[t] = starts[t] if jumps[t] else (out[t - 1] + 1) % n_dates
    return out


@dataclass
class Universe:
    panel: Panel
    idx: np.ndarray                                 # drawn date index per synthetic session
    drift: np.ndarray = field(default=None)         # [n_inst, length] injected session drift (log units)
    flip: np.ndarray = field(default=None)          # [length] +1 or -1: the whole date mirrored (every instrument)

    @classmethod
    def draw(cls, panel: Panel, rng: np.random.Generator, length: int | None = None, mean_block: float = 10.0,
             flip: bool = True) -> "Universe":
        """flip=True mirrors each drawn date at random (all instruments together): direction carries no information,
        so a zero-edge universe really has zero edge, while |r| clustering and cross-market co-movement are kept
        (prereg amendment A1). flip=False keeps the real signs (for describing real-sign structure only)."""
        L = length or len(panel.dates)
        idx = draw_dates(len(panel.dates), L, rng, mean_block)
        fl = rng.choice([-1.0, 1.0], size=L) if flip else np.ones(L)
        return cls(panel, idx, np.zeros((len(panel.insts), L)), fl)

    # views of the synthetic history, per instrument a = 0..n-1, sessions t = 0..L-1
    @property
    def has(self) -> np.ndarray:
        return self.panel.has[:, self.idx]

    @property
    def r(self) -> np.ndarray:
        return self.panel.r[:, self.idx] * self.flip + self.drift

    def r_at(self, t: int) -> np.ndarray:
        """Session returns of every instrument at synthetic session t (cheap; for signals)."""
        return self.panel.r[:, self.idx[t]] * self.flip[t] + self.drift[:, t]

    def chl(self, a: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Close/high/low paths of instrument a over the synthetic sessions, mirrored where flipped, without drift."""
        Cc, Hh, Ll = self.panel.C[a, self.idx], self.panel.H[a, self.idx], self.panel.L[a, self.idx]
        m = (self.flip < 0)[:, None]
        return np.where(m, -Cc, Cc), np.where(m, -Ll, Hh), np.where(m, -Hh, Ll)

    def rv(self) -> np.ndarray:
        """Session RV after injection (the linear drift adds drift/SLOTS to every slot return)."""
        base = self.panel.rv[:, self.idx]
        if not np.any(self.drift):
            return base
        Cs = self.panel.C[:, self.idx] * self.flip[None, :, None]
        r = np.diff(np.concatenate([np.zeros(Cs.shape[:2] + (1,)), Cs], axis=2), axis=2) + (self.drift / C.SLOTS)[..., None]
        return (r ** 2).sum(axis=2)

    def sigma_pt(self) -> np.ndarray:
        """sigma_pt recomputed on the synthetic sequence (previous 10 available sessions), as the library does."""
        rv = self.rv(); has = self.has
        out = np.full(rv.shape, np.nan)
        for a in range(rv.shape[0]):
            j = np.flatnonzero(has[a])
            s, _ = C.sigma_and_volmom(rv[a, j])
            out[a, j] = s
        return out

    def inject(self, signal_fn, delta: float) -> "Universe":
        """Add delta * sigma_pt * signal to each session, signal_fn(universe, t) -> array [n_inst] in {-1, 0, +1},
        computed from sessions before t only (the oracle checks that by calling it before session t is touched)."""
        if delta == 0:
            return self
        sig = self.sigma_pt()
        for t in range(len(self.idx)):
            s = np.asarray(signal_fn(self, t), float)
            d = delta * np.nan_to_num(sig[:, t]) * s
            self.drift[:, t] = np.where(self.has[:, t], d, 0.0)
        return self

    def write_bars(self, out_dir: Path, start: str = "2010-01-04") -> list[Path]:
        """Canonical 15-minute bar files (time UTC naive = bar open; open/high/low/close/volume), one per instrument,
        prices chained from 100.0, sessions on consecutive synthetic business days. Harnesses read them unchanged."""
        out_dir.mkdir(parents=True, exist_ok=True)
        days = pd.bdate_range(start, periods=len(self.idx))
        paths = []
        slot_off = pd.to_timedelta(np.arange(C.SLOTS) * C.SLOT_MIN, unit="m")
        for a, inst in enumerate(self.panel.insts):
            rows = []; price = 100.0
            for t, j in enumerate(self.idx):
                if not self.panel.has[a, j]:
                    continue
                ramp = self.drift[a, t] * (np.arange(1, C.SLOTS + 1) / C.SLOTS)
                Cj, Hj, Lj = self.panel.C[a, j], self.panel.H[a, j], self.panel.L[a, j]
                if self.flip[t] < 0:
                    Cj, Hj, Lj = -Cj, -Lj, -Hj
                c = price * np.exp(Cj + ramp)
                h = price * np.exp(Hj + ramp); lo = price * np.exp(Lj + ramp)
                o = np.concatenate([[price], c[:-1]])
                local = pd.Timestamp(days[t]).tz_localize("Europe/London") + slot_off
                rows.append(pd.DataFrame({"time": local.tz_convert("UTC").tz_localize(None), "open": o,
                                          "high": np.maximum.reduce([h, o, c]), "low": np.minimum.reduce([lo, o, c]),
                                          "close": c, "volume": 0}))
                price = float(c[-1])
            p = out_dir / f"{inst.lower()}_m15.parquet"
            pd.concat(rows, ignore_index=True).to_parquet(p, index=False)
            paths.append(p)
        return paths
