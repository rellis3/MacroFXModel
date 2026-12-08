"""Gold 'by the numbers' facts for the Helix podcast (Market Profiles: gold). EXPLORATORY, descriptive, not pre-registered.

Data: VolRangeForecaster/data/m1/gold_m1.parquet (OANDA XAU/USD M1, 2016-01-04 -> 2026-12-03). All data used (owner: analysis shows all data).
Sessions: London calendar date, 00:00-22:00 London (london22), weekdays. Asia = 00:00-06:00 London (owner ruling 2026-12-04).
Daily returns for tail/clustering/correlation: NY-close (17:00 New York) daily bars built from M1, n >= 60 (data-rules item 2).
Real yield: FRED DFII10 (10-year TIPS), latest vintage via the keyless fredgraph CSV (descriptive only, not point-in-time).
Payrolls days: calendar_events.csv (latin-1, to 2026-07-02) + calendar_events_nasdaq.csv (after), USD non-farm payrolls rows.
Run:  python analysis/podcast-gold-facts/gold_facts.py   (writes facts.json beside this file)
"""
import io, json, math, sys, urllib.request
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / 'facts.json'
m = pd.read_parquet(ROOT / 'VolRangeForecaster/data/m1/gold_m1.parquet')
m = m[~m.index.duplicated()].sort_index()
lon = m.index.tz_convert('Europe/London')
m['ldate'] = lon.date; m['lmin'] = lon.hour * 60 + lon.minute; m['lhour'] = lon.hour; m['wd'] = lon.weekday
s = m[(m.wd < 5) & (m.lmin < 22 * 60)].copy()
F = {'data': {'first': str(m.index[0]), 'last': str(m.index[-1]), 'm1_rows': int(len(m))}}

# sessions
g = s.groupby('ldate')
sess = pd.DataFrame({'open': g.open.first(), 'high': g.high.max(), 'low': g.low.min(), 'close': g.close.last(), 'n': g.size()})
sess = sess[sess.n >= 600]                       # full trading days only (drops holidays / stubs)
sess['hl'] = (sess.high - sess.low) / sess.open * 100
F['sessions'] = int(len(sess))

# 1. hour of the session high and low (London)
hi_t = s.lhour.loc[g.high.idxmax().reindex(sess.index).tolist()].values
lo_t = s.lhour.loc[g.low.idxmin().reindex(sess.index).tolist()].values
ext = pd.Series(np.concatenate([hi_t, lo_t])).value_counts(normalize=True).sort_index()
F['1_extreme_hour_share'] = {int(h): round(float(v) * 100, 1) for h, v in ext.items()}
F['1_extreme_top3'] = [(int(h), round(float(v) * 100, 1)) for h, v in ext.sort_values(ascending=False).head(3).items()]
F['1_extreme_asia_share'] = round(float(ext[ext.index < 6].sum() * 100), 1)

# 2. each segment's own range as a share of the session range (median over days)
def seg_range(a, b):
    x = s[(s.lmin >= a * 60) & (s.lmin < b * 60)].groupby('ldate').agg(h=('high', 'max'), l=('low', 'min'))
    return ((x.h - x.l).reindex(sess.index) / (sess.high - sess.low))
segs = {'asia_00_06': seg_range(0, 6), 'london_06_13': seg_range(6, 13), 'newyork_13_22': seg_range(13, 22)}
F['2_segment_share_of_day_range_median_pct'] = {k: round(float(v.median() * 100), 1) for k, v in segs.items()}

# 3. minute volatility profile: mean |1-min return| by London minute, vs the median minute of 07:00-21:00
s['r'] = np.log(s.close).groupby(s.ldate).diff().abs()
prof = s.groupby('lmin').r.mean()
base = prof[(prof.index >= 7 * 60) & (prof.index < 21 * 60)].median()
F['3_minute_vol_vs_typical'] = {t: round(float(prof.get(hh * 60 + mm, np.nan) / base), 2) for t, (hh, mm) in
                                {'10:30 AM auction': (10, 30), '13:30 US data': (13, 30), '14:30': (14, 30), '15:00 PM auction': (15, 0), '15:30': (15, 30), '03:00 Asia': (3, 0)}.items()}
F['3_top_minutes'] = [(f'{int(k)//60:02d}:{int(k)%60:02d}', round(float(v / base), 2)) for k, v in prof.sort_values(ascending=False).head(5).items()]

# 4. payrolls days vs other weekdays (session HL)
def load_nfp():
    days = set()
    a = pd.read_csv(ROOT / 'calendar_events.csv', encoding='latin-1', usecols=['date', 'ccy', 'event'])
    a = a[(a.ccy == 'USD') & a.event.isin(['Payroll Jobs Growth', 'Non-Farm Employment Change', 'Nonfarm Payrolls'])]   # not productivity, ADP or revisions
    days |= set(pd.to_datetime(a.date, errors='coerce').dt.date.dropna())
    p = ROOT / 'calendar_events_nasdaq.csv'
    if p.exists():
        b = pd.read_csv(p, encoding='utf-8-sig')
        col = 'country' if 'country' in b else None
        b = b[(b.event == 'Nonfarm Payrolls') & (b[col] == 'United States')] if col else b[b.event == 'Nonfarm Payrolls']
        days |= set(pd.to_datetime(b.date, errors='coerce').dt.date.dropna())
    return days
nfp = load_nfp()
is_nfp = sess.index.isin(nfp)
F['4_payrolls'] = {'days': int(is_nfp.sum()), 'median_hl_pct_payrolls': round(float(sess.hl[is_nfp].median()), 2),
                   'median_hl_pct_other_weekdays': round(float(sess.hl[~is_nfp].median()), 2),
                   'ratio': round(float(sess.hl[is_nfp].median() / sess.hl[~is_nfp].median()), 2)}

# NY-close daily bars (17:00 New York)
ny = m.index.tz_convert('America/New_York')
key = (ny - pd.Timedelta(hours=17)).tz_localize(None).normalize() + pd.Timedelta(days=1)   # after 17:00 NY = next trading day
d = m.assign(k=key).groupby('k').agg(open=('open', 'first'), high=('high', 'max'), low=('low', 'min'), close=('close', 'last'), n=('close', 'size'))
d = d[d.n >= 60]
d['ret'] = np.log(d.close).diff() * 100
d['hl'] = (d.high - d.low) / d.open * 100
d = d.dropna()

# 5. fat tails: |return| above 3 x the trailing 60-day standard deviation (prior days only)
sd = d.ret.rolling(60).std().shift(1)
z = (d.ret / sd).dropna()
F['5_tails'] = {'days': int(len(z)), 'over_3sd': int((z.abs() > 3).sum()), 'share_pct': round(float((z.abs() > 3).mean() * 100), 2),
                'bell_curve_share_pct': 0.27, 'times_more': round(float((z.abs() > 3).mean() / 0.0027), 1),
                'over_4sd': int((z.abs() > 4).sum()), 'bell_curve_expected_over_4sd': round(len(z) * 6.33e-5, 2)}

# 6. clustering: next day's range after a top-decile range day (decile from the trailing 250 days, no lookahead)
thr = d.hl.rolling(250).quantile(0.9).shift(1)
big = (d.hl > thr)
nxt = d.hl.shift(-1)
med = d.hl.rolling(250).median().shift(1)
ok = big & nxt.notna() & med.notna()
F['6_clustering'] = {'big_days': int(ok.sum()), 'next_day_range_vs_trailing_median': round(float((nxt[ok] / med[ok]).median()), 2),
                     'after_normal_days': round(float((nxt[~big & nxt.notna() & med.notna()] / med[~big & nxt.notna() & med.notna()]).median()), 2)}

# 7. correlation with US 10y real yield changes, by year
try:
    raw = urllib.request.urlopen('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII10', timeout=60).read().decode()
    ry = pd.read_csv(io.StringIO(raw)); ry.columns = ['date', 'ry']
    ry['date'] = pd.to_datetime(ry.date); ry['ry'] = pd.to_numeric(ry.ry, errors='coerce')
    ry = ry.dropna().set_index('date').ry.diff() * 100           # basis points
    j = pd.DataFrame({'g': d.ret, 'dry': ry.reindex(d.index)}).dropna()
    F['7_corr_with_real_yield_changes'] = {int(y): round(float(x.g.corr(x.dry)), 2) for y, x in j.groupby(j.index.year)}
    F['7_join_match_pct'] = round(len(j) / len(d) * 100, 1)
    beta = {int(y): round(float(np.polyfit(x.dry, x.g, 1)[0] * 10), 2) for y, x in j.groupby(j.index.year)}
    F['7_gold_pct_per_10bp_rise'] = beta
except Exception as e:
    F['7_error'] = str(e)

# 8. weekend gaps: Friday's last price to the first price of the new week
wk = m.index.tz_convert('UTC')
gap = pd.Series(m.open.values, index=wk)
dt = pd.Series(wk, index=wk).diff().dt.total_seconds() / 3600
starts = dt[dt > 36].index                                     # first bar after a 36h+ break = weekend reopen
gaps = []
for t in starts:
    i = m.index.get_loc(t)
    gaps.append(abs(m.open.iloc[i] / m.close.iloc[i - 1] - 1) * 100)
gaps = pd.Series(gaps)
F['8_weekend_gaps'] = {'weekends': int(len(gaps)), 'median_gap_pct': round(float(gaps.median()), 3), 'share_over_0_5pct': round(float((gaps > 0.5).mean() * 100), 1),
                       'share_over_1pct': round(float((gaps > 1).mean() * 100), 1), 'largest_pct': round(float(gaps.max()), 2),
                       'median_session_hl_pct': round(float(sess.hl.median()), 2)}
OUT.write_text(json.dumps(F, indent=1, default=str), encoding='utf-8')
print(json.dumps(F, indent=1, default=str))
