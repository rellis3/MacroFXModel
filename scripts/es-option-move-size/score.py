"""es-option-move-size. Rules: forge/ES_OPTION_MOVE_SIZE_PREREG.md
    python score.py --count    sample size and the noise level from shuffled days only (allowed before registering); prints no real effect
    python score.py            the registered run"""
import json, os, sys
from datetime import datetime, timezone
from pathlib import Path
import numpy as np, pandas as pd
COUNT = '--count' in sys.argv
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-option-move-size'; STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
SEED, B, ALPHA, BAR, START = 20261230, 2000, 0.05 / 5, 0.10, 50
SLOTS = [630, 690, 750, 810, 870]; FOMC = {'2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09'}
# ---- price: New York minute closes 09:29 to 15:59
def day_px(s):
    s = s[~s.index.duplicated(keep='last')].reindex(range(565, 960)).ffill(); return s
px = json.loads((STORE / 'spx_m1.json').read_text()); PX = {}
h = pd.read_parquet(ROOT / 'VolRangeForecaster/data/m1/spx500_m1.parquet', columns=['close']).loc['2026-05-15':'2026-06-29']; ny = h.index.tz_convert('America/New_York')
for d, g in pd.Series(h.close.values, index=pd.MultiIndex.from_arrays([ny.strftime('%Y-%m-%d'), ny.hour * 60 + ny.minute])).groupby(level=0):
    g = g.droplevel(0); g = g[(g.index >= 565) & (g.index < 960)]
    if len(g) > 350 and d not in px: PX[d] = day_px(g)
for d in px:
    t = pd.to_datetime([t for t, _ in px[d]], unit='s', utc=True).tz_convert('America/New_York'); PX[d] = day_px(pd.Series([c for _, c in px[d]], index=t.hour * 60 + t.minute))
def rv(s): r = np.diff(np.log(s.values)); return float(np.sqrt((r ** 2).sum()))
def five(P, a, b): return rv(P.loc[list(range(a, b, 5)) + [b]])       # 5-minute returns from close a to close b
alld = sorted(PX); full = {d: five(PX[d], 569, 959) for d in alld}
F = pd.read_csv(STORE / 'size_features.csv'); F = F[F.day.isin(PX)]; rows = []
for r in F.itertuples():
    P, e, i = PX[r.day], r.slot, alld.index(r.day); past = [full[x] for x in alld[max(0, i - 20):i]]
    a = P.loc[e:959]                                                          # outcome window starts one minute after the last trade used
    rows.append(dict(day=r.day, slot=e, y=np.log((a.max() - a.min()) / P[e]), move=(P[959] - P[e]) / P[e], prev1=np.log(past[-1]), prev5=np.log(np.mean(past[-5:])), prev20=np.log(np.mean(past)), n_past=len(past),
        so_far=np.log(five(P, 569, e - 1 - (e - 1 - 569) % 5)), last_hour=np.log(max(five(P, e - 61, e - 1), 1e-5)), range_so_far=np.log((P.loc[569:e - 1].max() - P.loc[569:e - 1].min()) / P[e - 1]), fomc=float(r.day in FOMC),
        implied=np.log(r.implied) if r.implied > 0 else np.nan, vol=r.vol, putcall=r.putcall, net=r.net, pin=r.pin))
R = pd.DataFrame(rows).sort_values(['day', 'slot']).reset_index(drop=True)
R['volume'] = np.log(R.vol) - np.log(R.groupby('slot').vol.transform(lambda s: s.shift(1).rolling(20, min_periods=10).mean()))
R = R[np.isfinite(R[['y', 'implied', 'putcall', 'net', 'pin']]).all(axis=1)]
CHART = ['prev1', 'prev5', 'prev20', 'so_far', 'last_hour', 'range_so_far', 'fomc']
CELLS = {'H1 implied': ('implied', CHART), 'H2 volume': ('volume', CHART + ['implied']), 'H3 putcall': ('putcall', CHART + ['implied']), 'H4 net': ('net', CHART + ['implied']), 'H5 pin': ('pin', CHART + ['implied'])}
def frame(x):
    q = R[np.isfinite(R[x])]; k = q.groupby('day').slot.transform('size') == len(SLOTS); return q[k].reset_index(drop=True)       # days with all five checkpoints
def design(q, cols): return np.c_[pd.get_dummies(q.slot).values.astype(float), q[cols].values]
def resid(A, v): return v - A @ np.linalg.lstsq(A, v, rcond=None)[0]
def eff(A, x, y): rx, ry = resid(A, x), resid(A, y); return float((rx @ ry) / (rx @ rx) * rx.std())     # log change in the range per one-sd surprise in x
def read(name, x, cols, y='y'):
    q = frame(x); A, X, Y = design(q, cols), q[x].values, q[y].values; n = len(q) // 5; ix = np.arange(len(q)).reshape(n, 5); rng = np.random.default_rng(SEED)
    rx, ry = resid(A, X), resid(A, Y); M = rx.reshape(n, 5)
    sh = np.array([eff(A, M[rng.permutation(n)].ravel(), ry) for _ in range(B)])
    if COUNT: print(name, 'days', n, 'range noise sd', round(float(ry.std()), 3), 'predictor left after controls', round(float(rx.var() / X.var()), 2), 'shuffle sd', round(float(sh.std()), 4), 'MDE', round((2.576 + .842) * float(sh.std()), 3)); return
    est = eff(A, X, Y); bt = []
    for _ in range(B): j = ix[rng.integers(0, n, n)].ravel(); bt.append(eff(A[j], X[j], Y[j]))
    ci = [float(v) for v in np.quantile(bt, [.025, .975])]; sg = 1 if est >= 0 else -1; day = np.repeat(np.arange(n), 5)
    part = lambda k: eff(A[k][:, A[k].std(0) + np.abs(A[k]).max(0) * (A[k].std(0) == 0) > 0], X[k], Y[k])
    top3 = np.argsort(-(sg * rx * ry).reshape(n, 5).sum(1))[:3]; e0, e1 = [], []
    for d in range(START, n):                                            # walk forward: fit on earlier days only
        tr, te = day < d, day == d; Z = np.c_[A, X]
        e0.append(np.abs(Y[te] - A[te] @ np.linalg.lstsq(A[tr], Y[tr], rcond=None)[0]).mean()); e1.append(np.abs(Y[te] - Z[te] @ np.linalg.lstsq(Z[tr], Y[tr], rcond=None)[0]).mean())
    e0, e1 = np.array(e0), np.array(e1); g = lambda k: float(1 - e1[k].mean() / e0[k].mean()); wf = [g(rng.integers(0, len(e0), len(e0))) for _ in range(B)]
    o = dict(n=n, est=est, ci=ci, p_shuffle=float((np.abs(sh - sh.mean()) >= abs(est - sh.mean())).mean()), shuffled_mean=float(sh.mean()), half1=part(day < n / 2), half2=part(day >= n / 2), without_best3=part(~np.isin(day, top3)),
        walk_forward_cut=g(slice(None)), walk_forward_ci=[float(v) for v in np.quantile(wf, [.025, .975])], base_error=float(e0.mean()), mde=float(3.418 * max(np.std(bt), sh.std())), by_slot={int(s): round(eff(np.c_[np.ones(n), q.loc[q.slot == s, cols].values], X[q.slot == s], Y[q.slot == s]), 3) for s in SLOTS})
    o['gates'] = dict(shuffles=o['p_shuffle'] <= ALPHA, interval=ci[0] > 0 or ci[1] < 0, halves=sg * o['half1'] > 0 and sg * o['half2'] > 0, not_three_days=sg * o['without_best3'] > 0, walk_forward=o['walk_forward_cut'] > 0)
    o['verdict'] = 'VALIDATED' if all(o['gates'].values()) else 'NULL' if o['mde'] <= BAR and max(abs(ci[0]), abs(ci[1])) < BAR else 'UNDERPOWERED'; return o
res = {k: read(k, *v) for k, v in CELLS.items()}
if not COUNT:      # amendment A1 (demotes only): the repo's QA gate lets "validated" stand only when the whole interval clears the bar
    for v in res.values():
        if v['verdict'] == 'VALIDATED' and v['ci'][0] < BAR: v['registered_verdict'], v['verdict'] = v['verdict'], 'CONTEXT'
if COUNT: print('puts double calls at', int((R.putcall >= 1).sum()), 'of', len(R), 'checkpoints;', R[R.putcall >= 1].day.nunique(), 'days'); sys.exit()
def flag(k):                                                               # the video: puts at least double the calls, now and at the checkpoint before
    q = R.copy(); q['f'] = ((q.putcall >= 1) & (q.groupby('day').putcall.shift(1) >= 1)).astype(float); q = q[q.slot > 630]; A = design(q, k); b = np.linalg.lstsq(np.c_[A, q.f], q.y, rcond=None)[0][-1]; rng = np.random.default_rng(SEED); G = [g for _, g in q.groupby('day')]; bt = []
    for _ in range(B): z = pd.concat([G[i] for i in rng.integers(0, len(G), len(G))]); bt.append(np.linalg.lstsq(np.c_[design(z, k), z.f], z.y, rcond=None)[0][-1])
    f = q[q.f == 1]; return dict(checkpoints=len(f), days=int(f.day.nunique()), range_ratio=float(np.exp(b)), ci=[float(np.exp(v)) for v in np.quantile(bt, [.025, .975])], fell_to_close_pct=float((f.move < 0).mean() * 100), fell_otherwise_pct=float((q[q.f == 0].move < 0).mean() * 100), mean_move_pct=float(f.move.mean() * 100), mean_move_otherwise_pct=float(q[q.f == 0].move.mean() * 100))
desc = {**{f'{k} without the option price': read(k, v[0], CHART) for k, v in CELLS.items() if k[:2] != 'H1'}, 'video rule, chart controls': flag(CHART), 'video rule, chart and option price': flag(CHART + ['implied'])}
for v in desc.values(): v.pop('verdict', None)       # described cells carry no verdict word
out = dict(id='es-option-move-size', ranAt=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/ES_OPTION_MOVE_SIZE_PREREG.md', days=int(R.day.nunique()), verdicts={k: v['verdict'].lower() for k, v in res.items()},
    cells=[dict(name=k, n=v['n'], est=v['est'], lo=v['ci'][0], hi=v['ci'][1], mde=v['mde'], bar=BAR, verdict=v['verdict'].lower()) for k, v in res.items()], main=res, described=desc)
(OUT / 'results.json').write_text(json.dumps(out, indent=1)); R.to_csv(OUT / 'rows.csv', index=False); print(json.dumps(out, indent=1))
