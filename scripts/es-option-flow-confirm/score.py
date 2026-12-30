"""es-option-flow-confirm. Rules: forge/ES_OPTION_FLOW_CONFIRM_PREREG.md (committed before this read the new months).
    python score.py --check    the bought December month only: must reproduce scripts/es-option-flow-month (no new data read)
    python score.py            the registered run on 29 Jun to 25 Nov 2026
"""
import json, math, os, re, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np, pandas as pd, databento as db
from scipy.stats import norm
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
CHECK = '--check' in sys.argv
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-option-flow-confirm'
STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
SITE = 'https://macrofxmodel-production.up.railway.app'; SEED, B = 20261230, 2000
WINDOW = '2026-11-27_2026-12-27' if CHECK else '2026-06-27_2026-11-27'
CLOSED = {'2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24'}
QUARTERS = ['2026-09-18', '2026-12-18', '2027-03-19', '2027-06-18', '2027-09-17', '2027-12-17']
BAR = {'H1': 0.10, 'H2': 0.06}; COST_POINTS = 0.75
cnt = {'trades': 0, 'strategy_rows': 0, 'no_side': 0, 'outside_hours_or_closed_day': 0}

def get(u):
    return json.load(urllib.request.urlopen(urllib.request.Request(SITE + u, headers={'User-Agent': 'research'}), timeout=120))

# ---- trades, cut down file by file
fr = []
for f in sorted((STORE / 'raw').glob(f'*_{WINDOW}.trades.dbn.zst')):
    d = db.DBNStore.from_file(f).to_df()[['ts_event', 'side', 'price', 'size', 'symbol']]
    cnt['trades'] += len(d)
    x = d.symbol.astype(str).str.extract(r'^(\S+) ([CP])(\d+)$')
    d = d.assign(code=x[0], cp=x[1], K=pd.to_numeric(x[2])).drop(columns='symbol')
    cnt['strategy_rows'] += int(d.cp.isna().sum()); d = d[d.cp.notna()]
    ok = d.side.isin(['A', 'B']); cnt['no_side'] += int((~ok).sum()); d = d[ok]
    d['ny'] = pd.to_datetime(d.ts_event, utc=True).dt.tz_convert('America/New_York')
    d['day'] = d.ny.dt.strftime('%Y-%m-%d'); d['m'] = d.ny.dt.hour * 60 + d.ny.dt.minute
    ok = (d.m >= 570) & (d.m < 960) & ~d.day.isin(CLOSED); cnt['outside_hours_or_closed_day'] += int((~ok).sum())
    fr.append(d[ok].drop(columns='ts_event').reset_index(drop=True))
T = pd.concat(fr, ignore_index=True); del fr
T['s'] = np.where(T.side == 'B', 1, -1)
codes = sorted(T.code.unique())
js = "import('file:///%s').then(m=>{const o={};for(const c of JSON.parse(process.argv[1]))o[c]=m.cmeCodeExpiry(c,'%s');console.log(JSON.stringify(o))})" % ((ROOT / 'js/optionExpiry.js').as_posix().replace(' ', '%20'), '2026-12-10' if CHECK else '2026-07-15')
exp = json.loads(subprocess.check_output(['node', '-e', js, json.dumps(codes)], text=True))
cnt['codes_without_expiry'] = [c for c in codes if not exp[c]]
T['exp'] = T.code.map(exp)
last = T.groupby('code').day.max()
cnt['codes_traded_after_their_expiry'] = [c for c in codes if exp[c] and last[c] > exp[c]]
def group(code):          # which quarterly future the option sits on: the quarterly itself expires INTO its own future, everything else from that Friday on is on the next
    e = exp[code]
    if not e: return -1
    return sum(e > q if re.match(r'^ES[HMUZ]\d$', code) else e >= q for q in QUARTERS)
T['g'] = T.code.map({c: group(c) for c in codes})
T = T[T.exp.notna() & (T.exp >= T.day)]

# ---- price and sigma
days = sorted(T.day.unique())
cache = STORE / 'spx_m1.json'; px = json.loads(cache.read_text()) if cache.exists() else {}
for d in days:
    if d not in px: px[d] = [[v['t'], float(v['close'])] for v in get(f'/api/ohlc-range?symbol=SPX500_USD&from={d}&to={d}&granularity=M1')['values']]
cache.write_text(json.dumps(px))
vol = {k: v['vol_annual'] for k, v in get(f'/api/vol-forecast/archive/range?from={days[0]}&to={days[-1]}&pair=spx500')['days'].items() if v.get('vol_annual')}
def minute(d):            # P[m] = last price at the END of New York minute m
    t = pd.to_datetime([t for t, _ in px[d]], unit='s', utc=True).tz_convert('America/New_York')
    s = pd.Series([c for _, c in px[d]], index=t.hour * 60 + t.minute); s = s[~s.index.duplicated(keep='last')]
    return s.reindex(range(565, 965)).ffill()
PX = {d: minute(d) for d in days}
PREV = {d: (PX[days[i - 1]][959] if i else PX[d][569]) for i, d in enumerate(days)}
first = next((d for d in days if d in vol), None)
cnt['sigma_from_first_forecast'] = [d for d in days if d not in vol]
def sigma(d):             # scale only: the archived forecast; a day before the archive takes the first archived value, a hole the last one before it
    if d in vol: v = vol[d]
    else: v = vol[max([k for k in vol if k < d], default=first)]
    return PX[d][570] * v / 100 / math.sqrt(252)

def bs(F, K, t, v, c):
    q = v * np.sqrt(t); d1 = np.log(F / K) / q + q / 2; p = F * norm.cdf(d1) - K * norm.cdf(d1 - q)
    return np.where(c, p, p - F + K), np.where(c, norm.cdf(d1), norm.cdf(d1) - 1), norm.pdf(d1) / (F * q)
def parity(z, P):         # same strike, same minute, call and put -> the future's level; median gap to the price
    g = z.groupby(['m', 'code', 'K', 'cp']).price.last().unstack()
    if 'C' not in g or 'P' not in g: return None
    g = g.dropna(); g = g[(g.C - g.P).abs() < 80]
    return float((g.index.get_level_values('K') + g.C - g.P - P.reindex(g.index.get_level_values('m') - 1).values).median()) if len(g) >= 20 else None

rows, trig, basis, prev = [], [], {}, {}; cnt['days_dropped'] = []; cnt['basis_carried'] = 0
for d in days:
    P = PX[d]; z = T[T.day == d]; same = z[z.exp == d]
    if not len(same) or P.isna().any(): cnt['days_dropped'].append(d); continue
    sig = sigma(d); g0 = int(same.g.mode()[0]); bz = {}
    for g in sorted(z.g.unique()):
        b = parity(same if g == g0 else z[z.g == g], P)
        if b is None:
            cnt['basis_carried'] += 1; b = prev[g] if g in prev else bz.get(g - 1, 0) + 60
        bz[g] = prev[g] = b
    basis[d] = {str(k): round(v, 1) for k, v in bz.items()}
    w = z.copy(); F = P.reindex(w.m - 1).values + w.g.map(bz).values; K = w.K.values.astype(float); c = (w.cp == 'C').values
    ex = pd.to_datetime(w.exp + ' 16:00').dt.tz_localize('America/New_York'); t = np.maximum((ex - w.ny).dt.total_seconds().values, 300) / (365 * 86400)
    lo, hi = np.full(len(w), .02), np.full(len(w), 2.0)
    for _ in range(40):
        v = (lo + hi) / 2; up = bs(F, K, t, v, c)[0] < w.price.values; lo, hi = np.where(up, v, lo), np.where(up, hi, v)
    w['iv'] = (lo + hi) / 2; w['delta'] = bs(F, K, t, w.iv.values, c)[1]; same = w[w.exp == d]
    for e in range(600, 901, 30):
        s, a = same[(same.m >= e - 30) & (same.m < e)], w[(w.m >= e - 30) & (w.m < e)]
        rows.append(dict(day=d, slot=e, lean=(s.s * s['size'] * s.delta).sum() / max(s['size'].sum(), 1), lean_all=(a.s * a['size'] * a.delta).sum() / max(a['size'].sum(), 1),
            own=(P[e - 1] - P[e - 31]) / sig, open_to=(P[e - 1] - P[569]) / sig, prev_to=(P[e - 1] - PREV[d]) / sig, f30=(P[e + 30] - P[e]) / sig, f60=(P[min(e + 60, 959)] - P[e]) / sig, close=(P[959] - P[e]) / sig, cost=COST_POINTS / sig))
    # calls against puts, from volume traded so far, each strike at the median vol of its trades so far, re-priced each minute
    vm = same.sort_values('ny').assign(iv=lambda q: q.groupby(['K', 'cp']).iv.transform(lambda i: i.expanding().median())).pivot_table(index='m', columns=['K', 'cp'], values='iv', aggfunc='last').reindex(range(570, 960)).ffill().clip(.04, 1)
    cum = same.pivot_table(index='m', columns=['K', 'cp'], values='size', aggfunc='sum').reindex(range(570, 960)).fillna(0).cumsum()
    Ks = np.array([k for k, _ in cum.columns], float); C = np.array([q == 'C' for _, q in cum.columns]); vm = vm[cum.columns].fillna(.2)
    for m in range(585, 900):
        gm = bs(P[m] + bz[g0], Ks, max(960 - m - 1, 5) / (365 * 1440), vm.loc[m].values, C)[2] * cum.loc[m].values; bal = np.log2(gm[C].sum() / gm[~C].sum())
        if abs(bal) >= 1:
            trig.append(dict(day=d, m=m + 1, sign=float(np.sign(bal)), y=(P[min(m + 61, 959)] - P[m + 1]) / sig, open_to=(P[m] - P[569]) / sig, prev_to=(P[m] - PREV[d]) / sig, cost=COST_POINTS / sig)); break

R = pd.DataFrame(rows); G = pd.DataFrame(trig); D = sorted(R.day.unique()); S = sorted(R.slot.unique()); n = len(D); cnt['days'] = n
if CHECK:
    old = pd.read_csv(ROOT / 'analysis/output/es-option-flow-month/windows.csv'); j = old.merge(R, on=['day', 'slot'], suffixes=('_o', ''))
    print(json.dumps(cnt, indent=1)); print('windows', len(old), len(R), 'joined', len(j))
    for k in ('lean', 'lean_all', 'own', 'close'): print(k, 'corr', round(j[k].corr(j[k + '_o']), 5), 'largest gap', round(float((j[k] - j[k + '_o']).abs().max()), 5))
    print('H2 days', len(G), 'move', round(float((G.sign * G.y).mean()), 4), 'right', round(float((G.sign * G.y > 0).mean() * 100), 1), '(first month: 17, 0.103, 82)'); sys.exit()

M = lambda c: R.pivot(index='day', columns='slot', values=c).loc[D, S].values
Own, Opn, Prv, half = M('own'), M('open_to'), M('prev_to'), np.arange(n) < n / 2
def pick(l): return np.abs(l) >= np.quantile(np.abs(l), .8)
def top(l, y, mask=None):
    k = pick(l); k = k if mask is None else k & mask[:, None]; return float((np.sign(l) * y)[k].mean())
def coef(x, y, *ctrl): return float(np.linalg.lstsq(np.c_[tuple([x.ravel()] + [c.ravel() for c in ctrl] + [np.ones(x.size)])], y.ravel(), rcond=None)[0][0])
def without_best(day_ids, val):     # the mean after the three days that add most are removed
    s = pd.Series(val).groupby(np.asarray(day_ids)).sum().nlargest(3).index; return float(val[~np.isin(day_ids, s)].mean())
def verdict(name, est, ci, gates):
    return 'VALIDATED' if all(gates.values()) else 'NULL' if ci[1] < BAR[name] else 'UNDERPOWERED'
def flow(lname, h, gated=None):
    rng = np.random.default_rng(SEED); l, y = M(lname), M(h); est = top(l, y); k = pick(l)
    sh = np.array([top(l[rng.permutation(n)], y) for _ in range(B)]); bt = [top(l[i], y[i]) for i in (rng.integers(0, n, n) for _ in range(B))]
    ci = [float(q) for q in np.quantile(bt, [.025, .975])]; v = (np.sign(l) * y)[k]; ids = np.repeat(np.array(D)[:, None], len(S), 1)[k]
    o = dict(n=int(k.sum()), days=len(set(ids)), est=est, ci=ci, beats_pct=float((sh < est).mean() * 100), shuffled_mean=float(sh.mean()), half1=top(l, y, half), half2=top(l, y, ~half), slope_after_price=coef(l, y, Own, Opn, Prv),
             without_best3=without_best(ids, v), net_of_cost=float((v - M('cost')[k]).mean()), right_pct=float((v > 0).mean() * 100), mde=float(2.8 * max(np.std(bt), np.std(sh))),
             by_month={m: round(float(v[[i[:7] == m for i in ids]].mean()), 3) for m in sorted({i[:7] for i in ids})})
    if gated:
        o['gates'] = dict(beats=o['beats_pct'] >= 97.5, ci_above_zero=ci[0] > 0, halves=o['half1'] > 0 and o['half2'] > 0, slope=o['slope_after_price'] > 0, not_three_days=o['without_best3'] > 0, net=o['net_of_cost'] > 0); o['verdict'] = verdict(gated, est, ci, o['gates'])
    return o
def balance():
    rng = np.random.default_rng(SEED); v = (G.sign * G.y).values; est = float(v.mean()); N = len(G); mat = np.array([PX[d].reindex(range(565, 965)).values for d in D]); sg = np.array([sigma(d) for d in D]); at = np.array([D.index(d) for d in G.day]); m = G.m.values
    def wrong():
        j = rng.permutation(n)[at]; return float((G.sign.values * (mat[j, np.minimum(m + 60, 959) - 565] - mat[j, m - 565]) / sg[j]).mean())
    sh = np.array([wrong() for _ in range(B)]); bt = [v[rng.integers(0, N, N)].mean() for _ in range(B)]; ci = [float(q) for q in np.quantile(bt, [.025, .975])]; h1 = at < n / 2
    o = dict(n=N, days=N, est=est, ci=ci, beats_pct=float((sh < est).mean() * 100), shuffled_mean=float(sh.mean()), half1=float(v[h1].mean()), half2=float(v[~h1].mean()), slope_after_price=coef(G.sign.values, G.y.values, G.open_to.values, G.prev_to.values),
             without_best3=without_best(G.day.values, v), net_of_cost=float((v - G.cost.values).mean()), right_pct=float((v > 0).mean() * 100), mde=float(2.8 * max(np.std(bt), np.std(sh))), call_side_days=int((G.sign > 0).sum()),
             by_month={k: round(float(v[G.day.str[:7] == k].mean()), 3) for k in sorted(G.day.str[:7].unique())})
    o['gates'] = dict(beats=o['beats_pct'] >= 97.5, ci_above_zero=ci[0] > 0, halves=o['half1'] > 0 and o['half2'] > 0, slope=o['slope_after_price'] > 0, not_three_days=o['without_best3'] > 0, net=o['net_of_cost'] > 0); o['verdict'] = verdict('H2', est, ci, o['gates']); return o
H1, H2 = flow('lean_all', 'close', 'H1'), balance()
from datetime import datetime, timezone
word = lambda v: v['verdict'].lower()
out = dict(id='es-option-flow-confirm', ranAt=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/ES_OPTION_FLOW_CONFIRM_PREREG.md', verdicts={'H1': word(H1), 'H2': word(H2)}, counts=cnt,
    cells=[dict(name=k, n=v['n'], est=v['est'], lo=v['ci'][0], hi=v['ci'][1], mde=v['mde'], bar=BAR[k], verdict=word(v)) for k, v in (('H1', H1), ('H2', H2))], H1=H1, H2=H2,
    sanity_corr_lean_own_move=float(np.corrcoef(M('lean').ravel(), Own.ravel())[0, 1]), described={f'{a}:{h}': flow(a, h) for a, h in (('lean', 'f30'), ('lean', 'f60'), ('lean', 'close'), ('lean_all', 'f30'), ('lean_all', 'f60'))}, basis=basis)
(OUT / 'results.json').write_text(json.dumps(out, indent=1, default=str)); R.to_csv(OUT / 'windows.csv', index=False); G.to_csv(OUT / 'balance_days.csv', index=False)
print(json.dumps({k: v for k, v in out.items() if k != 'basis'}, indent=1, default=str))
