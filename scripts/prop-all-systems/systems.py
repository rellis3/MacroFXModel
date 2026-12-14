"""prop-all-systems: load every pass-1 system's stored trades as one table (forge/PROP_ALL_SYSTEMS_PREREG.md section 3).

Each loader returns a DataFrame with columns: date (YYYY-MM-DD, exit date where stored, else the trade date), R (result
in the system's own units: R for stop systems, a return for no-stop systems), mae (same units, <= 0, NaN where not
stored). SYSTEMS maps id -> (loader, kind, note); kind 'R' = sized by risk per trade, 'nostop' = scaled so the per-trade
SD equals the risk setting. Nothing is re-run; every number is the stored file's.
"""
import gzip
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
AO = ROOT / 'analysis/output'
LDN = 'Europe/London'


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


def _noise(sym):
    def f():
        t = json.load(open(AO / f'noise-area-momentum/trades_{sym}.json'))
        days = json.load(open(AO / f'noise-area-momentum/days_{sym}.json'))
        d = pd.DataFrame(t['rows'], columns=t['cols'])
        date = d.day.map(lambda i: days[int(i)]['date'])
        ret = d.net_bp_1x.astype(float) * d.lev_v3.astype(float) / 100.0   # % of account at the study's vol target
        return pd.DataFrame({'date': date, 'R': ret, 'mae': np.nan})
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
