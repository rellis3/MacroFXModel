"""day-bias-replay step 13: the day bias as the ENTRY, held while it stays, out when it flips (owner 2026-12-08:
"I was asking a 1 day trade to enter the trade, we may hold that trade for days and weeks if the bias stays ... if day bias flips being out").

python scripts/day-bias-replay/hold_replay.py <dataDir>    (scores.parquet from replay.py SCORES=, daily.parquet, session.parquet)
EXPLORATORY, rules fixed before the first run. Score s = the midnight 1-day engine (fitted 2016-2021). Rules per market:
  ALWAYS  in every day on sign(s); a flip closes and reverses
  ENTER_M enter when |s| >= 0.5 (medium or strong) in its direction; hold while sign(s) is unchanged; out (flat) on a flip;
          re-enter only on a new medium-or-strong call
  ENTER_S the same with |s| >= 1 (strong only)
Fills: decided at 00:00 D, filled at D's 00:00 open (MID) or at D's 07:00 open (AT07); a trade's P&L runs open to open.
Cost 0.015 sigma per side (0.03 a round trip), charged only on entries and exits. P&L in sigma (sigma at entry).
Controls with the same holding pattern: MIRROR (every side flipped), RANDOM (each trade's side a coin), LONG (every trade long).
Per trade: count, mean holding days, win rate, mean P&L. Portfolio: equal-weight daily P&L across markets, annual sigma P&L and Sharpe.
Scored 2022 to the last day. Writes analysis/output/day-bias-replay/hold_results.json.
"""
import json, sys
import numpy as np, pandas as pd

DIR = sys.argv[1]; SEED, HALF = 20261208, 0.015
rng = np.random.default_rng(SEED)
import os; sc = pd.read_parquet(os.environ.get('SCORESF', f'{DIR}/scores.parquet')); sc['date'] = sc.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
dl['sig'] = dl.groupby('asset').o.transform(lambda o: np.log(o / o.shift(1)).rolling(20, min_periods=20).std())
ss = pd.read_parquet(f'{DIR}/session.parquet')[['asset', 'date', 'p07']]; ss['date'] = ss.date.astype('datetime64[ns]')
x = dl.merge(sc, on=['asset', 'date']).merge(ss, on=['asset', 'date'], how='left').dropna(subset=['s', 'sig']).sort_values(['asset', 'date'])
x = x[x.date >= '2022-01-01'].reset_index(drop=True)
IDX = ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100')


def positions(s, thr):
    """position each day from the scores: thr None = always in; else enter at |s| >= thr, hold while the sign holds, flat on a flip."""
    sg = np.sign(s); pos = np.zeros(len(s)); cur = 0.0
    for i in range(len(s)):
        if thr is None: cur = sg[i]
        elif cur != 0 and sg[i] != cur: cur = sg[i] if abs(s[i]) >= thr else 0.0   # flip: out, or straight into a new strong-enough call
        elif cur == 0 and abs(s[i]) >= thr: cur = sg[i]
        pos[i] = cur
    return pos


def trades(g, pos, px):
    """split a position path into trades; P&L open-to-open in sigma at entry, cost per side."""
    p = g[px].values; sig = g.sig.values; d = g.date.values; out = []; i = 0; n = len(pos)
    while i < n:
        if pos[i] == 0: i += 1; continue
        j = i
        while j + 1 < n and pos[j + 1] == pos[i]: j += 1
        if j + 1 >= n: break                                  # still open at the end: not counted
        if not (p[i] > 0 and p[j + 1] > 0): i = j + 1; continue
        pnl = pos[i] * np.log(p[j + 1] / p[i]) / sig[i] - 2 * HALF
        out.append({'asset': g.asset.iloc[0], 'entry': d[i], 'exit': d[j + 1], 'side': pos[i], 'days': j + 1 - i, 'gross': pnl + 2 * HALF, 'pnl': pnl})
        i = j + 1
    return out


def run(rule, thr, px, ctl):
    allt = []
    for a, g in x.groupby('asset'):
        g = g.dropna(subset=[px]).reset_index(drop=True)
        pos = positions(g.s.values, thr)
        t = trades(g, pos, px)
        for r in t:
            if ctl == 'MIRROR': r['pnl'] = -r['gross'] - 2 * HALF
            elif ctl == 'RANDOM': r['pnl'] = (rng.choice([-1, 1]) * r['gross']) - 2 * HALF
            elif ctl == 'LONG': r['pnl'] = (r['side'] * r['gross']) - 2 * HALF
        allt += t
    t = pd.DataFrame(allt)
    t['cls'] = np.where(t.asset.isin(IDX), 'IDX', np.where(t.asset == 'XAUUSD', 'GOLD', 'FX'))
    yrs = (x.date.max() - x.date.min()).days / 365.25
    # portfolio: each trade's P&L booked on its exit date, equal weight per market, summed per month
    mon = t.groupby(t.exit.dt.to_period('M')).pnl.sum() / x.asset.nunique()
    res = {'trades': int(len(t)), 'avgDays': round(float(t.days.mean()), 2), 'win': round(float((t.pnl > 0).mean()), 4),
           'meanPnl': round(float(t.pnl.mean()), 4), 'grossMean': round(float(t.gross.mean() * (1 if ctl in (None, 'LONG') else 1)), 4),
           'perMarketSigmaPerYear': round(float(t.pnl.sum() / x.asset.nunique() / yrs), 3),
           'monthlySharpe': round(float(mon.mean() / mon.std() * np.sqrt(12)), 3) if mon.std() > 0 else None,
           'monthsUp': round(float((mon > 0).mean()), 3),
           'byClass': {c: {'trades': int(len(v)), 'win': round(float((v.pnl > 0).mean()), 4), 'meanPnl': round(float(v.pnl.mean()), 4)} for c, v in t.groupby('cls')},
           'byYear': {str(y): round(float(v.pnl.sum() / x.asset.nunique()), 2) for y, v in t.groupby(t.exit.dt.year)}}
    return res


res = {}
for rule, thr in (('ALWAYS', None), ('ENTER_M', 0.5), ('ENTER_S', 1.0)):
    for px in ('o', 'p07'):
        for ctl in (None, 'MIRROR', 'RANDOM', 'LONG'):
            k = f'{rule}/{"MID" if px == "o" else "AT07"}/{ctl or "BIAS"}'
            res[k] = run(rule, thr, px, ctl)
            r = res[k]
            print(f"{k:24s} trades {r['trades']:6d} hold {r['avgDays']:5.2f}d win {r['win']:.3f} mean {r['meanPnl']:+.4f} sig/mkt/yr {r['perMarketSigmaPerYear']:+.2f} "
                  f"Sharpe {r['monthlySharpe']} monthsUp {r['monthsUp']}")
        print()
json.dump(res, open(os.environ.get('HOLDOUT', 'analysis/output/day-bias-replay/hold_results.json'), 'w'), indent=1, default=str)
for k in ('ALWAYS/MID/BIAS', 'ENTER_S/MID/BIAS', 'ENTER_S/AT07/BIAS'): print(k, res[k]['byClass'], res[k]['byYear'])
