"""noise-area-forward: daily forward paper record of noise-area momentum V3 on the NAS100 CFD (forge/NOISE_AREA_FORWARD_PREREG.md).

Fetches OANDA NAS100_USD M1 bid/ask since the last stored bar, rebuilds the cash-session day matrices, runs the frozen
engine (positions do not depend on cost), charges the quoted spread at every position change and at the 16:00 exit,
and rewrites ledger.csv (one row per scored day from 2026-08-24) and summary.json. Idempotent: a missed day is filled
from OANDA history on the next run. Paper only: it places no orders.

Usage: python record.py [--no-fetch]
"""
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/noise-area-momentum'))
import engine as E  # noqa: E402  (frozen; imported unchanged)

OUT = ROOT / 'analysis/output/noise-area-forward'
STORE = OUT / '_m1' / 'nas100_m1.parquet'          # git-ignored
SEED_FILES = [ROOT / 'VolRangeForecaster/data/m1_long/nq_m1.parquet', ROOT / 'data/m1_bidask/nq_m1.parquet']
SEED_FROM = '2026-06-01'
SCORE_FROM = '2026-08-24'
LOOK1, LOOK2 = 252, 756
KILL_BP = -0.49
BANKED_COST_PTS = 0.725
TOOLKIT_SCALE = 0.9864584964227636   # prop-all-systems noise-area-momentum-NQ scale: daily fraction at 1% risk = net x scale
NY = 'America/New_York'
COLS = ['time', 'open', 'high', 'low', 'close', 'volume', 'bid_c', 'ask_c']


def oanda_key():
    k = os.environ.get('OANDA_KEY')
    if not k:
        for line in (ROOT / 'RegimeV2/.env').read_text().splitlines():
            if line.startswith('OANDA_KEY='):
                k = line.split('=', 1)[1].strip().strip("\"'")
    return k


def load_store():
    if STORE.exists():
        return pd.read_parquet(STORE)
    parts = [pd.read_parquet(f, columns=COLS) for f in SEED_FILES if f.exists()]
    d = pd.concat(parts)
    d = d[d.time >= SEED_FROM].drop_duplicates('time', keep='first').sort_values('time').reset_index(drop=True)
    return d


def fetch_since(d, key):
    host = 'https://api-fxpractice.oanda.com'
    start = d.time.max() + pd.Timedelta(minutes=1)
    rows = []
    while True:
        r = None
        for attempt in range(5):
            try:
                r = requests.get(f'{host}/v3/instruments/NAS100_USD/candles',
                                 headers={'Authorization': f'Bearer {key}'},
                                 params={'granularity': 'M1', 'price': 'BAM', 'count': 5000,
                                         'from': start.strftime('%Y-%m-%dT%H:%M:%S.000000000Z')}, timeout=30)
                r.raise_for_status()
                break
            except requests.RequestException as e:
                print(f'  fetch attempt {attempt + 1}: {e}', flush=True)
                time.sleep(2 ** attempt)
        else:
            raise RuntimeError('OANDA fetch failed 5 times')
        cs = [c for c in r.json().get('candles', []) if c.get('complete') and c.get('mid') and c.get('bid') and c.get('ask')]
        for c in cs:
            rows.append(dict(time=pd.Timestamp(c['time'][:19]), open=float(c['mid']['o']), high=float(c['mid']['h']),
                             low=float(c['mid']['l']), close=float(c['mid']['c']), volume=int(c.get('volume', 0)),
                             bid_c=float(c['bid']['c']), ask_c=float(c['ask']['c'])))
        if len(cs) < 2:
            break
        nxt = pd.Timestamp(cs[-1]['time'][:19]) + pd.Timedelta(minutes=1)
        if nxt <= start:
            break
        start = nxt
    if rows:
        d = pd.concat([d, pd.DataFrame(rows)]).drop_duplicates('time', keep='last').sort_values('time').reset_index(drop=True)
    print(f'fetched {len(rows)} bars, store to {d.time.max()}', flush=True)
    return d


def build(d):
    """noise-area-nq-oot's builder (CFD only, engine rules), plus the quoted spread matrix. Only complete sessions."""
    start = d['time'].dt.tz_localize('UTC').dt.tz_convert(NY)
    mins = start.dt.hour * 60 + start.dt.minute - (9 * 60 + 30)
    keep = (mins >= 0) & (mins < E.NBAR) & (start.dt.dayofweek < 5)
    d = d[keep].copy()
    d['m'] = mins[keep].to_numpy()
    d['day'] = start[keep].dt.tz_localize(None).dt.normalize().to_numpy()
    now_ny = pd.Timestamp.now(tz=NY)
    done = now_ny.normalize().tz_localize(None) if now_ny.hour * 60 + now_ny.minute < 16 * 60 + 10 else now_ny.normalize().tz_localize(None) + pd.Timedelta(days=1)
    d = d[d['day'] < done].drop_duplicates(['day', 'm'], keep='last')
    days = np.array(sorted(d['day'].unique()))
    A = E._matrix(d, days)
    di = pd.Index(days)
    pos = di.get_indexer(d['day'])
    S = np.full((len(days), E.NBAR), np.nan)
    S[pos, d['m'].to_numpy()] = (d['ask_c'] - d['bid_c']).to_numpy(float)
    C = A['close']
    nn = ~np.isnan(C)
    last0 = np.where(nn.any(1), E.NBAR - 1 - np.argmax(nn[:, ::-1], axis=1), -1)
    valid = ~np.isnan(A['open'][:, 0]) & (nn.sum(1) >= 200) & (last0 >= 220)
    days, S = days[valid], S[valid]
    O, H, L, V, C = (A[k][valid] for k in ('open', 'high', 'low', 'volume', 'close'))
    last = np.array([np.max(np.nonzero(~np.isnan(r))[0]) for r in C])
    Cf = pd.DataFrame(C).ffill(axis=1).to_numpy()
    after = np.arange(E.NBAR)[None, :] > last[:, None]
    miss = np.isnan(C) & ~after
    H = np.where(miss, Cf, H)
    L = np.where(miss, Cf, L)
    V = np.where(miss, 0.0, V)
    C = np.where(after, np.nan, Cf)
    H[after] = L[after] = V[after] = np.nan
    O0 = O[:, 0].copy()
    dc = C[np.arange(len(last)), last]
    prev = np.full(len(O0), np.nan)
    prev[1:] = dc[:-1]
    dd = days.astype('datetime64[D]').astype('int64')
    gap = np.zeros(len(O0), bool)
    gap[1:] = np.diff(dd) > 5
    prev[gap] = np.nan
    Z = dict(days=dd, open=O0, close=C, high=H, low=L, vol=V, last=last, uopen=O0.copy(), src=np.ones(len(O0), int), prev=prev)
    return Z, S


def score(Z, S):
    F = E.features(Z, 14, 1.0)
    R = E.run_variant(Z, F, 'V3', 0.0, True)
    P, lev = R['P'], np.nan_to_num(R['lev'])
    D = len(lev)
    rows = np.arange(D)
    med = np.nanmedian(np.where(S > 0, S, np.nan), axis=1)
    flag = np.zeros(D, bool)
    cost_pts = np.zeros(D)
    prevP = np.concatenate([np.zeros((D, 1)), P], axis=1)
    for k, c in enumerate(E.CHECKS):
        dpos = np.abs(prevP[:, k + 1] - prevP[:, k])
        s = S[:, c]
        bad = (dpos > 0) & ~(s > 0)
        flag |= bad
        cost_pts += dpos * np.where(s > 0, s, med) / 2
    s_last = S[rows, Z['last']]
    bad = (np.abs(P[:, -1]) > 0) & ~(s_last > 0)
    flag |= bad
    cost_pts += np.abs(P[:, -1]) * np.where(s_last > 0, s_last, med) / 2
    cost = lev * cost_pts / Z['uopen']
    net = R['gross'] - cost
    led = pd.DataFrame(dict(date=pd.to_datetime(Z['days'], unit='D').strftime('%Y-%m-%d'), lev=lev.round(4), units=R['units'],
                            gross_bp=(R['gross'] * 1e4).round(3), cost_bp=(cost * 1e4).round(3), net_bp=(net * 1e4).round(3),
                            spread_med_pts=np.round(med, 3), banked_cost_bp=(lev * R['units'] * BANKED_COST_PTS / 2 / Z['uopen'] * 1e4).round(3),
                            quote_flag=flag.astype(int)))
    led = led[led.date >= SCORE_FROM].reset_index(drop=True)
    led['cum_net_pct'] = (led.net_bp / 100).cumsum().round(4)
    return led


def ftmo(net_frac):
    """Virtual FTMO 2-step at 1% risk (toolkit scale): sequential challenges; close-of-day P&L only (descriptive)."""
    r = net_frac * TOOLKIT_SCALE
    done, cur = [], dict(phase=1, start=0, eq=1.0, days=0)
    for i, x in enumerate(r):
        day0 = cur['eq']
        cur['eq'] += x            # static account: P&L in fractions of the initial 100k
        cur['days'] += 1
        tgt = 0.10 if cur['phase'] == 1 else 0.05
        if cur['eq'] - day0 <= -0.05 or cur['eq'] <= 0.90:
            done.append(dict(result='fail', phase=cur['phase'], start=cur['start'], end=i))
            cur = dict(phase=1, start=i + 1, eq=1.0, days=0)
        elif cur['eq'] >= 1 + tgt and cur['days'] >= 4:
            if cur['phase'] == 1:
                cur = dict(phase=2, start=cur['start'], eq=1.0, days=0)
            else:
                done.append(dict(result='pass', phase=2, start=cur['start'], end=i))
                cur = dict(phase=1, start=i + 1, eq=1.0, days=0)
    return dict(passed=sum(d['result'] == 'pass' for d in done), failed=sum(d['result'] == 'fail' for d in done),
                current=dict(phase=cur['phase'], equity_pct=round((cur['eq'] - 1) * 100, 3), days=cur['days']), history=done)


def main():
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    OUT.mkdir(parents=True, exist_ok=True)
    STORE.parent.mkdir(parents=True, exist_ok=True)
    d = load_store()
    if '--no-fetch' not in sys.argv:
        d = fetch_since(d, oanda_key())
    d.to_parquet(STORE, index=False)
    Z, S = build(d)
    led = score(Z, S)
    led.to_csv(OUT / 'ledger.csv', index=False)
    n = len(led)
    net = led.net_bp.to_numpy() / 1e4
    sh = float(net.mean() / net.std(ddof=1) * np.sqrt(252)) if n > 2 and net.std() > 0 else None
    summ = dict(study='noise-area-forward', prereg='forge/NOISE_AREA_FORWARD_PREREG.md', updated=datetime.now(timezone.utc).isoformat(timespec='seconds'),
                scored_from=SCORE_FROM, last_day=led.date.iloc[-1] if n else None, n_days=n,
                cum_net_pct=float(net.sum() * 100), mean_net_bp=float(net.mean() * 1e4) if n else None, sharpe=sh,
                mean_cost_bp=float(led.cost_bp.mean()) if n else None, mean_banked_cost_bp=float(led.banked_cost_bp.mean()) if n else None,
                median_spread_pts=float(led.spread_med_pts.median()) if n else None, quote_flag_days=int(led.quote_flag.sum()),
                look1=dict(at_days=LOOK1, days_to_go=max(0, LOOK1 - n), kill_line_bp=KILL_BP), look2=dict(at_days=LOOK2, days_to_go=max(0, LOOK2 - n)),
                dropped_weekdays=sorted(set(pd.bdate_range(SCORE_FROM, led.date.iloc[-1]).strftime('%Y-%m-%d')) - set(led.date)) if n else [],
                dropped_rule='engine rule: no 09:30 bar, < 200 cash bars, or last bar before 13:10 (exchange holidays and half days)',
                virtual_ftmo_1pct=ftmo(net), note='descriptive until look 1 (252 days, kill check only) and look 2 (756 days, the judgment)')
    if n >= LOOK1 and 'look1_result' not in summ:
        m1 = float(net[:LOOK1].mean() * 1e4)
        summ['look1_result'] = dict(mean_bp=m1, verdict='NULL' if m1 < KILL_BP else 'continue')
    json.dump(summ, open(OUT / 'summary.json', 'w'), indent=1, default=float)
    print(f"scored {n} days to {summ['last_day']}: cum net {summ['cum_net_pct']:+.2f}%, cost {summ['mean_cost_bp']} bp/day "
          f"(banked rule {summ['mean_banked_cost_bp']}), FTMO passed {summ['virtual_ftmo_1pct']['passed']} failed {summ['virtual_ftmo_1pct']['failed']}", flush=True)


if __name__ == '__main__':
    main()
