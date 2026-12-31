"""es-option-move-size, step 1: what the option trades show at each checkpoint, from trades BEFORE it only. Reads no price after a checkpoint.
Output: %LOCALAPPDATA%/MacroFXModel/es_options/size_features.csv"""
import json, os, subprocess
from pathlib import Path
import numpy as np, pandas as pd, databento as db, psutil
from scipy.stats import norm
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
CLOSED = {'2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25'}; SLOTS = [630, 690, 750, 810, 870]
fr = []
for f in sorted((STORE / 'raw').glob('*.trades.dbn.zst')):
    d = db.DBNStore.from_file(f).to_df()[['ts_event', 'side', 'price', 'size', 'symbol']]
    x = d.symbol.astype(str).str.extract(r'^(\S+) ([CP])(\d+)$'); d = d.assign(code=x[0], c=x[1] == 'C', K=pd.to_numeric(x[2])); d = d[x[0].notna() & d.side.isin(['A', 'B'])]
    codes = sorted(d.code.unique()); ref = '2026-12-10' if '_2026-11-27_' in f.name else '2026-07-15'
    js = "import('file:///%s').then(m=>{const o={};for(const c of JSON.parse(process.argv[1]))o[c]=m.cmeCodeExpiry(c,'%s');console.log(JSON.stringify(o))})" % ((ROOT / 'js/optionExpiry.js').as_posix().replace(' ', '%20'), ref)
    d['exp'] = d.code.map(json.loads(subprocess.check_output(['node', '-e', js, json.dumps(codes)], text=True)))
    ny = pd.to_datetime(d.ts_event, utc=True).dt.tz_convert('America/New_York'); d['day'] = ny.dt.strftime('%Y-%m-%d'); d['t'] = ny.dt.hour * 60 + ny.dt.minute + ny.dt.second / 60; d['m'] = d.t.astype(int)
    d = d[(d.exp == d.day) & (d.m >= 570) & (d.m < 870) & ~d.day.isin(CLOSED)]
    fr.append(d[['day', 't', 'm', 'code', 'c', 'K', 'price', 'size', 'side']].astype({'size': 'int64', 'K': float}))
T = pd.concat(fr, ignore_index=True); T['s'] = np.where(T.side == 'B', 1, -1)
px = json.loads((STORE / 'spx_m1.json').read_text())
def minute(d):
    t = pd.to_datetime([t for t, _ in px[d]], unit='s', utc=True).tz_convert('America/New_York'); s = pd.Series([c for _, c in px[d]], index=t.hour * 60 + t.minute)
    return s[~s.index.duplicated(keep='last')].reindex(range(565, 965)).ffill()
def bs(F, K, t, v, c):
    q = v * np.sqrt(t); d1 = np.log(F / K) / q + q / 2; p = F * norm.cdf(d1) - K * norm.cdf(d1 - q); return np.where(c, p, p - F + K), norm.pdf(d1) / (F * q)
def iv(F, K, t, p, c):
    lo, hi = np.full(len(K), .02), np.full(len(K), 2.0)
    for _ in range(40): v = (lo + hi) / 2; up = bs(F, K, t, v, c)[0] < p; lo, hi = np.where(up, v, lo), np.where(up, hi, v)
    return (lo + hi) / 2
rows = []
for d, z in T.groupby('day'):
    if d not in px: continue
    P = minute(d)
    for e in SLOTS:
        w = z[z.m < e]; r = w[w.m >= e - 30]                      # so far today; the last half hour
        g = r.groupby(['m', 'K', 'c']).price.last().unstack(); g = g.dropna(); g = g[(g[True] - g[False]).abs() < 80]
        b = float((g.index.get_level_values('K') + g[True] - g[False] - P.reindex(g.index.get_level_values('m') - 1).values).median()) if len(g) >= 10 else np.nan
        F = P[e - 1] + b; left = (960 - e) / (365 * 1440)
        near = w[(w.m >= e - 10) & ((w.K / F - 1).abs() < .003)]
        v = iv(P.reindex(near.m - 1).values + b, near.K.values, (960 - near.t.values) / (365 * 1440), near.price.values, near.c.values); atm = float(np.median(v)) if len(v) >= 10 else np.nan
        gam = bs(F, w.K.values, left, atm, w.c.values)[1] * w['size'].values; em = F * atm * np.sqrt(left)
        k = w.groupby('K')['size'].sum(); nearShare = k[(k.index - F).to_series().abs().values < em * .5].sum() / k.sum()
        rows.append(dict(day=d, slot=e, basis=b, atm_iv=atm, implied=em / F, n_atm=len(near), vol=int(w['size'].sum()), putcall=float(np.log2(gam[~w.c.values].sum() / gam[w.c.values].sum())), net=float((w.s.values * gam).sum() / gam.sum()), pin=float(nearShare)))
R = pd.DataFrame(rows); R.to_csv(STORE / 'size_features.csv', index=False); print(R.describe().T.to_string()); print(R.isna().sum().to_dict(), R.day.nunique())
