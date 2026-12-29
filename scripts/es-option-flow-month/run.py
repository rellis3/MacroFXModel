"""es-option-flow-month (EXPLORATORY; rules in analysis/output/es-option-flow-month/PLAN.md, committed first). python run.py"""
import json, math, os, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np, pandas as pd, databento as db
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception: pass
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-option-flow-month'
STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
SITE = 'https://macrofxmodel-production.up.railway.app'; SEED, B = 20261229, 2000
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(SITE + u, headers={'User-Agent': 'research'}), timeout=120))
cnt = {}
# ---- trades
fr = []
for f in sorted((STORE / 'raw').glob('*.zst')):
    d = db.DBNStore.from_file(f).to_df()[['ts_event', 'side', 'price', 'size', 'symbol']]; fr.append(d.reset_index(drop=True))
T = pd.concat(fr, ignore_index=True); cnt['trades'] = len(T)
x = T.symbol.str.extract(r'^(\S+) ([CP])(\d+)$'); T['code'], T['cp'], T['K'] = x[0], x[1], pd.to_numeric(x[2])
cnt['strategy_rows'] = int(T.cp.isna().sum()); cnt['strategy_contracts'] = int(T.loc[T.cp.isna(), 'size'].sum()); T = T[T.cp.notna()]
cnt['no_side'] = int((~T.side.isin(['A', 'B'])).sum()); T = T[T.side.isin(['A', 'B'])].copy()
codes = sorted(T.code.unique())
js = "import('file:///%s').then(m=>{const o={};for(const c of JSON.parse(process.argv[1]))o[c]=m.cmeCodeExpiry(c,'2026-12-10');console.log(JSON.stringify(o))})" % (ROOT / 'js/optionExpiry.js').as_posix().replace(' ', '%20')
exp = json.loads(subprocess.check_output(['node', '-e', js, json.dumps(codes)], text=True)); cnt['codes_without_expiry'] = [c for c in codes if not exp[c]]
T['exp'] = T.code.map(exp); T['ny'] = pd.to_datetime(T.ts_event, utc=True).dt.tz_convert('America/New_York')
T['day'] = T.ny.dt.strftime('%Y-%m-%d'); T['m'] = T.ny.dt.hour * 60 + T.ny.dt.minute
cnt['outside_0930_1600_new_york'] = int((~T.m.between(570, 959)).sum()); cnt['half_days_left_out'] = ['2026-11-27', '2026-12-24']; T = T[(T.m >= 570) & (T.m < 960)]; T['s'] = np.where(T.side == 'B', 1, -1)
# ---- price and sigma
days = [d for d in sorted(T.day.unique()) if d not in ('2026-11-27', '2026-12-24')]
cache = STORE / 'spx_m1.json'
px = json.loads(cache.read_text()) if cache.exists() else {}
for d in days:
    if d not in px: px[d] = [[v['t'], float(v['close'])] for v in get(f'/api/ohlc-range?symbol=SPX500_USD&from={d}&to={d}&granularity=M1')['values']]
cache.write_text(json.dumps(px))
vol = {k: v['vol_annual'] for k, v in get(f'/api/vol-forecast/archive/range?from={days[0]}&to={days[-1]}&pair=spx500')['days'].items()}
def minute(d):          # close[m] = last price at the END of New York minute m
    s = pd.Series({(pd.Timestamp(t, unit='s', tz='UTC').tz_convert('America/New_York')).hour * 60 + pd.Timestamp(t, unit='s', tz='UTC').tz_convert('America/New_York').minute: c for t, c in px[d]})
    return s.reindex(range(565, 965)).ffill()
from scipy.stats import norm
def bs(F, K, t, v, c):
    q = v * np.sqrt(t); d1 = np.log(F / K) / q + q / 2; p = F * norm.cdf(d1) - K * norm.cdf(d1 - q); return np.where(c, p, p - F + K), np.where(c, norm.cdf(d1), norm.cdf(d1) - 1), norm.pdf(d1) / (F * q)
rows, bal, basis = [], [], {}; used = []
for d in days:
    P = minute(d); z = T[(T.day == d)].copy(); same = z[z.exp == d]
    if not len(same) or P.isna().any() or d not in vol: cnt.setdefault('days_dropped', []).append(d); continue
    # parity: same strike, same minute, call and put -> the future's level; its median gap to the CFD is the day's basis
    g = same.groupby(['m', 'K', 'cp']).price.last().unstack().dropna(); near = g[(g.C < 40) & (g.P < 40)]
    b = (near.index.get_level_values('K') + near.C - near.P - P.reindex(near.index.get_level_values('m') - 1).values).median(); basis[d] = round(float(b), 2)
    sig = P[570] * vol[d] / 100 / math.sqrt(252)
    # audit fix: before 18 Dec, expiries from 18 Dec on (not ESZ6) sit on the MARCH future, about 60 points higher, so they get their own parity basis
    nxt = z[(d < '2026-12-18') & (z.exp >= '2026-12-18') & (z.code != 'ESZ6')]; b2 = b
    if len(nxt):
        g2 = nxt.groupby(['m', 'code', 'K', 'cp']).price.last().unstack().dropna(); g2 = g2[np.abs(g2.C - g2.P) < 80]; b2 = float((g2.index.get_level_values('K') + g2.C - g2.P - P.reindex(g2.index.get_level_values('m') - 1).values).median()); basis[d] = [basis[d], round(b2, 2)]
    def greeks(w):
        w = w.copy(); F = P.reindex(w.m - 1).values + np.where((d < '2026-12-18') & (w.exp >= '2026-12-18') & (w.code != 'ESZ6'), b2, b); K = w.K.values.astype(float); c = (w.cp == 'C').values
        ex = pd.to_datetime(w.exp + ' 16:00').dt.tz_localize('America/New_York'); t = np.maximum((ex - w.ny).dt.total_seconds().values, 300) / (365 * 86400)
        lo, hi = np.full(len(w), .02), np.full(len(w), 2.0)
        for _ in range(40):
            v = (lo + hi) / 2; up = bs(F, K, t, v, c)[0] < w.price.values; lo, hi = np.where(up, v, lo), np.where(up, hi, v)
        w['delta'] = bs(F, K, t, (lo + hi) / 2, c)[1]; w['iv'] = (lo + hi) / 2; return w
    same = greeks(same); allx = greeks(z[z.exp.notna() & (z.exp >= d)])
    for e in range(600, 901, 30):
        w = same[(same.m >= e - 30) & (same.m < e)]; a = allx[(allx.m >= e - 30) & (allx.m < e)]
        rows.append(dict(day=d, slot=e, n=int(w['size'].sum()), lean=(w.s * w['size'] * w.delta).sum() / w['size'].sum(), lean_all=(a.s * a['size'] * a.delta).sum() / a['size'].sum(),
            own=(P[e - 1] - P[e - 31]) / sig, f30=(P[e + 30] - P[e]) / sig, f60=(P[min(e + 60, 959)] - P[e]) / sig, close=(P[959] - P[e]) / sig))
    # the calls-against-puts balance from volume traded so far, re-priced each minute
    # audit fix: each strike's vol is the median of its trades SO FAR, not of the whole day
    vm = same.sort_values('ny').assign(iv=lambda q: q.groupby(['K', 'cp']).iv.transform(lambda i: i.expanding().median())).pivot_table(index='m', columns=['K', 'cp'], values='iv', aggfunc='last').reindex(range(570, 960)).ffill().clip(.04, 1)
    cum = same.pivot_table(index='m', columns=['K', 'cp'], values='size', aggfunc='sum').reindex(range(570, 960)).fillna(0).cumsum()
    Ks = np.array([k for k, _ in cum.columns], float); C = np.array([c == 'C' for _, c in cum.columns]); vm = vm[cum.columns].fillna(.2)
    for m in range(585, 950):
        gm = bs(P[m] + b, Ks, max(960 - m - 1, 5) / (365 * 1440), vm.loc[m].values, C)[2] * cum.loc[m].values; bal.append((d, m, P[m], np.log2(gm[C].sum() / gm[~C].sum())))
    used.append((d, sig, P))
R = pd.DataFrame(rows); cnt['days'] = R.day.nunique(); cnt['windows'] = len(R)
rng = np.random.default_rng(SEED); D = sorted(R.day.unique()); S = sorted(R.slot.unique())
M = lambda c: R.pivot(index='day', columns='slot', values=c).loc[D, S].values
L, Own = M('lean'), M('own'); half = np.arange(len(D)) < len(D) / 2
def top(l, y, mask=None):
    k = np.abs(l) >= np.quantile(np.abs(l), .8); k = k if mask is None else k & mask[:, None]; return float((np.sign(l) * y)[k].mean())
def slope(l, y): X = np.c_[np.ones(l.size), l.ravel(), Own.ravel()]; return float(np.linalg.lstsq(X, y.ravel(), rcond=None)[0][1])
def seen(l, y):          # audit fix: found by planting a move of known size on shuffled days and asking how often the 95% test sees it
    r = np.random.default_rng(SEED + 1); k = np.abs(l) >= np.quantile(np.abs(l), .8)
    for a in np.arange(.03, .4, .01):
        hit = 0
        for _ in range(100):
            q = r.permutation(len(D)); yy = y[q] + a * np.sign(l) * k; hit += np.mean([top(l[r.permutation(len(D))], yy) for _ in range(150)] < np.float64(top(l, yy))) >= .95
        if hit >= 80: return round(float(a), 2)
    return None
res = {}
for name, l in (('same_day', L), ('all_expiries', M('lean_all'))):
    for h in ('f30', 'f60', 'close'):
        y = M(h); real = top(l, y); sh = np.array([top(l[rng.permutation(len(D))], y) for _ in range(B)])
        boot = [];
        for _ in range(B): i = rng.integers(0, len(D), len(D)); boot.append(top(l[i], y[i]))
        k = np.abs(l) >= np.quantile(np.abs(l), .8)
        res[f'{name}:{h}'] = dict(n=int(k.sum()), move=round(real, 4), ci=[round(float(q), 4) for q in np.quantile(boot, [.025, .975])], shuffled_mean=round(float(sh.mean()), 4), beats_pct=round(float((sh < real).mean() * 100), 1),
            half1=round(top(l, y, half), 4), half2=round(top(l, y, ~half), 4), slope=round(slope(l, y), 4), right_pct=round(float(((np.sign(l) * y)[k] > 0).mean() * 100), 1), effect_seen_80pct=seen(l, y))
san = float(np.corrcoef(L.ravel(), Own.ravel())[0, 1]); Bl = pd.DataFrame(bal, columns=['day', 'm', 'px', 'bal'])
track = Bl.groupby('day').apply(lambda g: g.px.corr(g.bal), include_groups=False)
rule = {}
for X in (1, 2):
    mv = []
    for d, sig, P in used:
        g = Bl[(Bl.day == d) & (Bl.m <= 899)]; h = g[g.bal.abs() >= X]
        if len(h): r = h.iloc[0]; m = int(r.m) + 1; mv.append((np.sign(r.bal) * (P[min(m + 30, 959)] - P[m]) / sig, np.sign(r.bal) * (P[min(m + 60, 959)] - P[m]) / sig))
    a = np.array(mv); rule[f'{2**X}x'] = dict(days=len(a), m30=round(float(a[:, 0].mean()), 3), m60=round(float(a[:, 1].mean()), 3), right60=round(float((a[:, 1] > 0).mean() * 100), 0)) if len(a) else {}
ok = [h for h in ('f30', 'f60') if (q := res[f'same_day:{h}'])['beats_pct'] >= 95 and q['half1'] > 0 and q['half2'] > 0 and q['slope'] > 0]
out = dict(id='es-option-flow-month', status='exploratory', seed=SEED, B=B, counts=cnt, basis=basis, sanity_corr_lean_own_move=round(san, 3), decision='worth buying the year' if ok and san > 0 else 'nothing visible', passed=ok, main=res,
           traded_balance_tracks_price=dict(median=round(float(track.median()), 3), min=round(float(track.min()), 3), max=round(float(track.max()), 3)), video_rule=rule, lean_abs_top_fifth=round(float(np.quantile(np.abs(L), .8)), 4))
(OUT / 'results.json').write_text(json.dumps(out, indent=1, default=str)); R.to_csv(OUT / 'windows.csv', index=False); print(json.dumps(out, indent=1, default=str))
