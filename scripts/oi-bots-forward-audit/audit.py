"""OI bots forward audit (exploratory, not pre-registered), 2026-12-02.
Input: th_*.json in the script folder = GET /api/trade-history?from=2026-09-20&to=2026-10-31 and ?from=2026-11-01&to=2026-12-02
(read-only, the MT5 closed-trade rows the executors push, with sl_at_entry). Prints R and $ summaries; only R goes in the repo.
"""
import json, glob, re, collections, os
import numpy as np, pandas as pd
os.chdir(os.path.dirname(os.path.abspath(__file__)))
rows = []
for f in glob.glob('th_*.json'):
    rows += json.load(open(f)).get('trades', [])
df = pd.DataFrame(rows)
df = df[df.bot_key.isin(['oi_bot_status', 'oi_vol_bot_status', 'oi_conf_bot_status'])].copy()
df['bot'] = df.bot_key.map({'oi_bot_status': 'OI Gamma', 'oi_vol_bot_status': 'OI-Vol', 'oi_conf_bot_status': 'OI-Conf'})
print('raw rows', len(df))
dup = df.duplicated(['bot', 'position_id']).sum()
print('duplicate (bot,position_id):', dup)
df = df.drop_duplicates(['bot', 'position_id'], keep='last')
m = df.comment.fillna('').str.extract(r'\[(\w+?)_(buy|sell)_([\d.]+)\]')
df['mode'], df['zside'], df['level'] = m[0], m[1], pd.to_numeric(m[2], errors='coerce')
df['paperlike'] = df.position_id < 1_000_000
print('paper-like ids:', df.groupby('bot').paperlike.sum().to_dict())
sgn = np.where(df.direction == 'BUY', 1, -1)
risk = (df.open_price - df.sl_at_entry) * sgn
df['risk_px'] = risk
df['r_calc'] = np.where(risk > 0, (df.close_price - df.open_price) * sgn / risk, np.nan)
df['stop_wrong_side'] = risk <= 0
print('has sl_at_entry:', df.groupby('bot').sl_at_entry.apply(lambda s: s.notna().mean()).round(2).to_dict())
print('stop on wrong side of fill:', df.groupby('bot').stop_wrong_side.sum().to_dict())
both = df.dropna(subset=['r', 'r_calc'])
print('r vs r_calc max abs diff', (both.r - both.r_calc).abs().describe().round(3).to_dict())
# entry slippage vs level for fades/react (entry planned at level)
df['slip_px'] = (df.open_price - df.level) * sgn  # + = worse (bought above / sold below level)
df['slip_R'] = df.slip_px / df.risk_px
df['open_dt'] = pd.to_datetime(df.time_open - df.tz_offset_sec.fillna(0), unit='s', utc=True)
df['close_dt'] = pd.to_datetime(df.time_close - df.tz_offset_sec.fillna(0), unit='s', utc=True)
df['hold_min'] = (df.close_dt - df.open_dt).dt.total_seconds() / 60
df['ldn_hour'] = df.open_dt.dt.tz_convert('Europe/London').dt.hour
df['cost'] = df.commission.fillna(0) + df.swap.fillna(0)
df['R'] = df.r.where(df.r.notna(), df.r_calc)
df.to_parquet('oi_bots_trades.parquet')

rng = np.random.default_rng(20261202)
def boot(x, B=2000):
    x = np.asarray(x, float); x = x[np.isfinite(x)]
    if len(x) < 5: return (np.nan, np.nan)
    b = rng.choice(x, (B, len(x))).mean(1); return tuple(np.round(np.percentile(b, [2.5, 97.5]), 3))
def summ(g):
    R = g.R.dropna()
    tp_rr = ((g.tp_at_entry - g.open_price) * np.where(g.direction == 'BUY', 1, -1) / g.risk_px).replace([np.inf, -np.inf], np.nan)
    rr = tp_rr[(tp_rr > 0) & (tp_rr < 20)].median()
    return pd.Series({'n': len(g), 'nR': len(R), 'win%': round(100 * (g.profit > 0).mean(), 1),
                      'avgR': round(R.mean(), 3), 'CI': boot(R), 'medTP_R': round(rr, 2) if pd.notna(rr) else None,
                      'BE_win%': round(100 / (1 + rr), 1) if pd.notna(rr) and rr > 0 else None,
                      'net$': round(g.profit.sum()), 'top3$share': round(g.profit.nlargest(3).sum() / g.profit.sum(), 2) if g.profit.sum() else None,
                      'from': g.open_dt.min().date(), 'to': g.open_dt.max().date()})
pd.set_option('display.width', 250); pd.set_option('display.max_columns', 30)
print('\n== by bot'); print(df.groupby('bot').apply(summ))
print('\n== by bot x mode'); print(df.groupby(['bot', 'mode']).apply(summ))
print('\n== by bot x instrument'); print(df.assign(sym=df.symbol.str.upper()).groupby(['bot', 'sym']).apply(summ))
print('\n== exit reasons'); print(pd.crosstab(df.bot, df.reason.fillna('?')))
print('\n== manual exits R'); print(df[df.reason == 'manual'].groupby('bot').R.describe().round(2))
print('\n== slippage at entry (fade/react/maxpain excluded), in R of planned risk')
s = df[df['mode'].isin(['fade', 'react'])]
print(s.groupby('bot').slip_R.describe(percentiles=[.1, .5, .9]).round(2))
print('\n== session (London open hour bucket)')
df['sess'] = pd.cut(df.ldn_hour, [-1, 6, 12, 16, 23], labels=['Asia 00-07', 'London 07-13', 'US am 13-17', 'US pm 17-24'])
print(df.groupby(['sess']).apply(summ)[['n', 'win%', 'avgR', 'CI', 'net$']])
print('\n== break mode, all bots, by session'); print(df[df['mode'] == 'break'].groupby('sess').apply(summ)[['n', 'win%', 'avgR', 'CI', 'net$']])
print('\n== R per $ consistency: $ per 1R by bot (median, p10, p90)')
df['usd_per_R'] = df.profit / df.R
print(df[df.R.abs() > 0.5].groupby('bot').usd_per_R.describe(percentiles=[.1, .5, .9]).round(0))
print('\n== hold minutes'); print(df.groupby('bot').hold_min.describe(percentiles=[.5, .9]).round(0))
print('\n== costs $'); print(df.groupby('bot').cost.sum().round(0))
print('\n== monthly R by bot'); print(df.groupby(['bot', df.open_dt.dt.strftime('%Y-%m')]).R.agg(['count', 'mean', 'sum']).round(2))
