"""es-strike-concentration. Rules: forge/ES_STRIKE_CONCENTRATION_PREREG.md
    python score.py --count    events and the noise level from WRONG-day prices only (allowed before registering); prints no real outcome
    python score.py            the registered run"""
import json, math, os, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path
import numpy as np, pandas as pd
COUNT = '--count' in sys.argv
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-strike-concentration'; STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
SEED, B = 20261230, 2000; COST = 0.75; CLOSED = {'2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25'}
NEAR, FAR, SCORE, LEAN, MINV, PAST, WARM = 0.10, 0.75, 3.0, 0.20, 100, 20, 10
V = pd.read_parquet(STORE / 'strike_minutes.parquet'); V = V[~V.day.isin(CLOSED)]
V = V.groupby(['day', 'm', 'K'], as_index=False)[['buy', 'sell']].sum().astype({'buy': 'int64', 'sell': 'int64'}); V['v'] = V.buy + V.sell; V['net'] = V.buy - V.sell
px = json.loads((STORE / 'spx_m1.json').read_text()); D = sorted(d for d in V.day.unique() if d in px); n = len(D)
def minute(d):
    t = pd.to_datetime([t for t, _ in px[d]], unit='s', utc=True).tz_convert('America/New_York'); s = pd.Series([c for _, c in px[d]], index=t.hour * 60 + t.minute)
    return s[~s.index.duplicated(keep='last')].reindex(range(565, 965)).ffill().values
P = np.array([minute(d) for d in D]); at = lambda i, m: P[i, m - 565]
basis = {}
for s in ('es-option-flow-month', 'es-option-flow-confirm'):
    for d, b in json.loads((ROOT / f'analysis/output/{s}/results.json').read_text())['basis'].items(): basis[d] = b[min(b, key=int)] if isinstance(b, dict) else b[0] if isinstance(b, list) else b
vol = {k: v['vol_annual'] for k, v in json.load(urllib.request.urlopen(urllib.request.Request(f'https://macrofxmodel-production.up.railway.app/api/vol-forecast/archive/range?from={D[0]}&to={D[-1]}&pair=spx500', headers={'User-Agent': 'research'}), timeout=120))['days'].items() if v.get('vol_annual')}
sig = np.array([at(i, 570) * vol[max([k for k in vol if k <= d], default=min(vol))] / 100 / math.sqrt(252) for i, d in enumerate(D)])
SLOTS = list(range(600, 901, 30)); rnd = lambda K: np.select([K % 100 == 0, K % 50 == 0, K % 25 == 0], [3, 2, 1], 0)
def band(i, e, W, untouched):       # the listed strikes 0.10 to 0.75 of a day away, on what is known at minute e
    F = at(i, e - 1) + basis[D[i]]; w = W.copy(); w['x'] = (w.K - F) / sig[i]; w = w[w.x.abs().between(NEAR, FAR)]
    if untouched: path = P[i, e - 31 - 565:e - 565] + basis[D[i]]; w = w[(w.K > path.max() + 2) | (w.K < path.min() - 2)]
    w['cell'] = (w.x > 0).astype(int) * 1000 + (w.x.abs() * 10).astype(int) * 10 + rnd(w.K.values); w['share'] = w.v / max(w.v.sum(), 1); return w
def events(hindsight):
    hist, ev = {e: [] for e in SLOTS}, []
    for i, d in enumerate(D):
        z = V[V.day == d]; full = z.groupby('K', as_index=False)[['v', 'net']].sum()
        for e in SLOTS:
            W = full if hindsight else z[(z.m >= e - 30) & (z.m < e)].groupby('K', as_index=False)[['v', 'net']].sum(); w = band(i, e, W, not hindsight)
            if len(hist[e]) >= WARM:
                past = pd.concat(hist[e][-PAST:]).groupby('cell').share.mean(); w['score'] = w.share / w.cell.map(past); q = w[(w.v >= MINV) & (w.score >= SCORE)]; ln = q.net / q.v
                for kind, k in (('bought', q[ln >= LEAN]), ('sold', q[ln <= -LEAN]), ('any', q)):
                    if len(k): r = k.loc[k.score.idxmax()]; ev.append(dict(day=d, i=i, e=e, kind=kind, K=r.K, x=r.x, v=r.v, lean=r.net / r.v, score=r.score, s=float(np.sign(r.x))))
            hist[e].append(w[['cell', 'share']])
    return pd.DataFrame(ev)
def move(i, e, h): return (at(i, min(e + h, 959)) if h else at(i, 959)) - at(i, e)
def outcome(g, idx, h): return np.array([s * move(j, e, h) / sig[j] for s, j, e in zip(g.s, idx, g.e)])
def shuffles(g, h):
    rng = np.random.default_rng(SEED); T = {e: np.array([move(j, e, h) / sig[j] for j in range(n)]) for e in SLOTS}; M = np.stack([T[e] for e in SLOTS]); es = (g.e.values - 600) // 30; s = g.s.values; i = g.i.values
    return np.array([(s * M[es, rng.permutation(n)[i]]).mean() for _ in range(B)])
E, H = events(False), events(True)
if COUNT:
    for k in ('bought', 'sold', 'any'):
        g = E[E.kind == k]; sh = shuffles(g, 60); print(k, 'events', len(g), 'days', g.day.nunique(), 'of', n, 'above price', round(float((g.s > 0).mean()), 2), 'median contracts', g.v.median(), 'median distance', round(float(g.x.abs().median()), 2), 'noise sd', round(float(sh.std()), 4), 'smallest effect seen', round(3.08 * float(sh.std()), 3))
    sys.exit()
def coef(y, x, *c): return float(np.linalg.lstsq(np.c_[tuple([x, *c, np.ones(len(x))])], y, rcond=None)[0][0])
BAR = json.loads((OUT / 'bar.json').read_text())
def read(g, h, gated=None):
    y = outcome(g, g.i, h); est = float(y.mean()); sh = shuffles(g, h); rng = np.random.default_rng(SEED); by = [y[g.i.values == j] for j in sorted(g.i.unique())]; bt = [np.concatenate([by[k] for k in rng.integers(0, len(by), len(by))]).mean() for _ in range(B)]; ci = [float(q) for q in np.quantile(bt, [.025, .975])]
    raw = y * g.s.values; own = np.array([(at(i, e - 1) - at(i, e - 31)) / sig[i] for i, e in zip(g.i, g.e)]); opn = np.array([(at(i, e - 1) - at(i, 569)) / sig[i] for i, e in zip(g.i, g.e)]); prv = np.array([(at(i, e - 1) - at(max(i - 1, 0), 959)) / sig[i] for i, e in zip(g.i, g.e)])
    sgn = 1 if est >= 0 else -1; day = pd.Series(sgn * y).groupby(g.i.values).sum().nlargest(3).index; rest = ~np.isin(g.i.values, day); half = g.i.values < n / 2
    o = dict(n=len(g), days=int(g.i.nunique()), est=est, ci=ci, beats_pct=float((sgn * (sh - sh.mean()) < sgn * (est - sh.mean())).mean() * 100), shuffled_mean=float(sh.mean()), half1=float(y[half].mean()), half2=float(y[~half].mean()), after_price=coef(raw, g.s.values, own, opn, prv), without_best3=float(y[rest].mean()), net_of_cost=float((sgn * y - COST / sig[g.i.values]).mean()), toward_pct=float((y > 0).mean() * 100), mde=float(3.08 * max(sh.std(), np.std(bt))))
    if gated:
        o['gates'] = dict(beats=o['beats_pct'] >= 98.75, interval=ci[0] > 0 or ci[1] < 0, halves=sgn * o['half1'] > 0 and sgn * o['half2'] > 0, after_price=sgn * o['after_price'] > 0, not_three_days=sgn * o['without_best3'] > 0, net=o['net_of_cost'] > 0)
        o['verdict'] = 'VALIDATED' if all(o['gates'].values()) else 'NULL' if o['mde'] <= BAR[gated] and max(abs(ci[0]), abs(ci[1])) < BAR[gated] else 'UNDERPOWERED'
    return o
def touches():                       # when does a strike's trading happen, relative to price first reaching it?
    a = np.zeros(4); full = V.groupby(['day', 'K']).v.sum(); c = 0
    for i, d in enumerate(D):
        F = P[i, 5:395] + basis[d]; z = V[V.day == d]
        for K in z.K.unique():
            hit = np.flatnonzero((np.minimum(F[1:], F[:-1]) <= K) & (np.maximum(F[1:], F[:-1]) >= K))
            if not len(hit) or hit[0] < 30: continue
            m = 571 + hit[0]; q = z[z.K == K]; a += [q.v[q.m < m - 30].sum(), q.v[q.m.between(m - 30, m - 1)].sum(), q.v[q.m.between(m, m + 29)].sum(), q.v[q.m >= m + 30].sum()]; c += 1
    return dict(strikes=c, pct_before=round(a[0] / a.sum() * 100, 1), pct_30_before=round(a[1] / a.sum() * 100, 1), pct_30_after=round(a[2] / a.sum() * 100, 1), pct_later=round(a[3] / a.sum() * 100, 1))
g = {k: E[E.kind == k].reset_index(drop=True) for k in ('bought', 'sold', 'any')}; h = {k: H[H.kind == k].reset_index(drop=True) for k in ('bought', 'sold', 'any')}
main = {'S1': read(g['bought'], 60, 'S1'), 'S2': read(g['sold'], 60, 'S2')}
out = dict(id='es-strike-concentration', ranAt=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/ES_STRIKE_CONCENTRATION_PREREG.md', days=n, verdicts={k: v['verdict'].lower() for k, v in main.items()}, cells=[dict(name=k, n=v['n'], est=v['est'], lo=v['ci'][0], hi=v['ci'][1], mde=v['mde'], bar=BAR[k], verdict=v['verdict'].lower()) for k, v in main.items()], main=main,
    described={**{f'{k}:{t}': read(g[k], m) for k in g for t, m in (('30', 30), ('60', 60), ('close', 0)) if (k, t) not in (('bought', '60'), ('sold', '60'))}}, hindsight={f'{k}:{t}': read(h[k], m) for k in h for t, m in (('60', 60), ('close', 0))}, touches=touches())
(OUT / 'results.json').write_text(json.dumps(out, indent=1)); E.to_csv(OUT / 'events.csv', index=False); print(json.dumps(out, indent=1))
