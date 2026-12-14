"""prop-all-systems: load every pass-1 system's stored trades as one table (forge/PROP_ALL_SYSTEMS_PREREG.md section 3).

Each loader returns a DataFrame with columns: date (YYYY-MM-DD, exit date where stored, else the trade date), R (result
in the system's own units: R for stop systems, a return for no-stop systems), mae (same units, <= 0, NaN where not
stored). SYSTEMS maps id -> (loader, kind, note); kind 'R' = sized by risk per trade, 'nostop' = scaled so the per-trade
SD equals the risk setting. Nothing is re-run; every number is the stored file's.
"""
import gzip
import json
from pathlib import Path

import sys

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
AO = ROOT / 'analysis/output'
LDN = 'Europe/London'
sys_path = str(ROOT / 'scripts/noise-area-momentum')


def _std_system(sid):
    """A standard system file written by scripts/systems/backfill.mjs (trades.json or trades.json.gz)."""
    d = AO / 'systems' / sid
    f = d / 'trades.json'
    j = json.load(open(f)) if f.exists() else json.load(gzip.open(d / 'trades.json.gz', 'rt'))
    t = j['trades'] if isinstance(j, dict) else j
    df = pd.DataFrame(t)
    date = pd.to_datetime(df.exitMs, unit='ms', utc=True).dt.tz_convert(LDN).dt.strftime('%Y-%m-%d')
    mae = pd.to_numeric(df.get('maeR'), errors='coerce') if 'maeR' in df else np.nan
    return pd.DataFrame({'date': date, 'R': df.R.astype(float), 'mae': mae})


def _std(sid):
    return lambda: _std_system(sid)


def _qlike_b():
    d = pd.read_parquet(AO / 'futures-qlike-trades/trades_abc.parquet')
    d = d[(d.part == 'B') & (~d.skip)]
    return pd.DataFrame({'date': d.date.astype(str).str[:10], 'R': d.net.astype(float), 'mae': np.nan})


def _octp_p75():
    d = pd.read_parquet(AO / 'futures-oc-tp-fade/trades.parquet')
    d = d[(d.cell == 'p75') & (~d.skip.astype(bool))]
    return pd.DataFrame({'date': d.date.astype(str).str[:10], 'R': d.net.astype(float), 'mae': np.nan})


def _night_range():
    d = pd.read_csv(AO / 'gold-night-range-breakout/trades_V0.csv')
    return pd.DataFrame({'date': d.date.astype(str).str[:10], 'R': d.R_honest.astype(float), 'mae': np.nan})


def _oi_close_entry():
    d = pd.read_parquet(AO / 'oi-line-close-entry/trades.parquet')
    d = d[(d.set == 'real') & (d['shift'] == 0) & (d.rule == 'A') & d.skip.isna() & d.R.notna()]
    return pd.DataFrame({'date': d.date.astype(str).str[:10], 'R': d.R.astype(float), 'mae': np.nan})


def _gold_line_tick():
    d = pd.read_parquet(AO / 'gold-line-system-base/a4_trades_tick.parquet')
    return pd.DataFrame({'date': d.date.astype(str).str[:10], 'R': d.R.astype(float), 'mae': np.nan})


def _jordan_line_F():
    out = []
    for s in ('GOLD', 'NQ', 'EURUSD'):
        j = json.load(open(AO / f'jordan-line-system/trades_F_{s}.json'))
        d = pd.DataFrame(j['rows'], columns=j['cols'])
        out.append(pd.DataFrame({'date': d.date.astype(str), 'R': d.R.astype(float), 'mae': np.nan}))
    return pd.concat(out, ignore_index=True)


def _checks():
    if sys_path not in sys.path:
        sys.path.insert(0, sys_path)
    from engine import CHECKS
    return CHECKS


def _noise(sym):
    def f():
        CHECKS = _checks()
        t = json.load(open(AO / f'noise-area-momentum/trades_{sym}.json'))
        # 'day' indexes the study's day list from its start (run.py: t[0] - i0); days_<SYM>.json is only a viewer sample,
        # so the dates come from the cached day list (NQ v3, ES v2: both give the study's 2,675 days from 2015-12-28)
        z = np.load(AO / f'noise-area-momentum/_cache/{sym}_days_{"v3" if sym == "NQ" else "v2"}.npz', allow_pickle=True)['days']
        st = json.load(open(AO / 'noise-area-momentum/results.json'))['instruments'][sym]['start']
        i0 = int(np.searchsorted(z, pd.Timestamp(st).value // 86_400_000_000_000))
        assert len(z) - i0 == json.load(open(AO / 'noise-area-momentum/results.json'))['instruments'][sym]['n_days']
        d = pd.DataFrame(t['rows'], columns=t['cols'])
        date = pd.to_datetime(z[i0 + d.day.astype(int).to_numpy()], unit='D').strftime('%Y-%m-%d')
        ret = d.net_bp_1x.astype(float) * d.lev_v3.astype(float) / 100.0   # % of account at the study's vol target
        # worst point while open, from the study's own minute bars (engine.trades: entry at the close of CHECKS[k], exit
        # at CHECKS[exit] or the last bar); lows for longs, highs for shorts, half the cost at entry
        Z = np.load(AO / f'noise-area-momentum/_cache/{sym}_days_{"v3" if sym == "NQ" else "v2"}.npz', allow_pickle=True)
        C, H, L, O, last = Z['close'], Z['high'], Z['low'], Z['open'], Z['last']
        mae = []
        for dd, k, ek, side, net, g, lev in zip(i0 + d.day.astype(int), d.entry_slot, d.exit_slot, d.side, d.net_bp_1x, d.gross_bp_1x, d.lev_v3):
            a0 = CHECKS[int(k)]
            a1 = CHECKS[int(ek)] if int(ek) < 12 else int(last[dd])
            px0 = C[dd, a0]
            path = L[dd, a0:a1 + 1] if side > 0 else H[dd, a0:a1 + 1]
            worst = side * (np.nanmin(path) - px0 if side > 0 else np.nanmax(path) - px0) / O[dd] * 1e4 - (g - net) / 2
            mae.append(min(worst, net, 0) * lev / 100.0)
        return pd.DataFrame({'date': date, 'R': ret, 'mae': mae})
    return f


def _analog(fname):
    def f():
        a = json.load(open(ROOT / 'AnalogML/data' / fname))
        d = pd.DataFrame(a['trades'])
        date = pd.to_datetime(d.exit_date, utc=True).dt.tz_convert(LDN).dt.strftime('%Y-%m-%d')
        return pd.DataFrame({'date': date, 'R': d.r.astype(float), 'mae': -d.mae_r.astype(float).abs()})
    return f


def _forge_gold():
    d = pd.read_csv(ROOT / 'forge/out/gold_oos_trades.csv')
    date = pd.to_datetime(d.time, utc=True).dt.tz_convert(LDN).dt.strftime('%Y-%m-%d')
    return pd.DataFrame({'date': date, 'R': d.r.astype(float), 'mae': np.nan})


BACKFILL = ['daily-open-fib-retest', 'gamma-regime-trades', 'gamma-regime-trades-fx', 'short-vx-rule', 'rule-a-pre2020',
            'range-edge-limit-fade', 'line-touch-limit-unseen', 'nq-continuation-execution', 'cog-setup-a', 'cog-setup-b',
            'rates-residual-catchup', 'jordan-atr-band', 'jordan-atr-band-cont']
NOSTOP_BACKFILL = ['overnight-hold', 'portfolio-book', 'portfolio-book-prop', 'nq-forecast-target-ev']

SYSTEMS = {**{s: (_std(s), 'R', 'backfill adapter') for s in BACKFILL},
           **{s: (_std(s), 'nostop', 'backfill adapter; no stop') for s in NOSTOP_BACKFILL},
           'futures-qlike-p90-follow': (_qlike_b, 'R', 'part B, net'),
           'futures-oc-tp-fade-p75': (_octp_p75, 'R', 'cell p75, net'),
           'gold-night-range-breakout': (_night_range, 'R', 'V0, R_honest'),
           'oi-line-close-entry': (_oi_close_entry, 'R', 'real lines, shift 0, rule A, honest R'),
           'gold-line-system-tick': (_gold_line_tick, 'R', 'a4 real tick order (retired 2026-12-13)'),
           'jordan-line-F': (_jordan_line_F, 'R', 'F files, GOLD+NQ+EURUSD pooled'),
           'noise-area-momentum-NQ': (_noise('NQ'), 'nostop', 'net bp x lev_v3'),
           'noise-area-momentum-ES': (_noise('ES'), 'nostop', 'net bp x lev_v3'),
           'analogml-pattern': (_analog('backtest_export.json'), 'R', 'params chosen on OOS (file caveat)'),
           'analogml-motif': (_analog('motif_backtest_export.json'), 'R', 'motif touch'),
           'forge-gold-oos': (_forge_gold, 'R', 'walk-forward OOS folds, market entry')}

EXCLUDED = {s: 'vote-engine backtest carries the backtest-artifacts lookahead' for s in
            ['vote-atlas', 'vote-atlas-v2', 'vote-atlas-earlyexit', 'vote-atlas-p90-fade', 'daily-open-vote']}
