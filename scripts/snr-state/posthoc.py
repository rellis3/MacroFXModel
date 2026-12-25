"""POST-HOC, results seen: can only demote or describe. What is the driver state made of, and is it more than slow drift?"""
from lib import *; import lib as L
from run import blk
rng = np.random.default_rng(SEED); full = L.drivers
def keep(cols): return lambda s: (lambda D: D[['y'] + [c for c in D.columns[1:] if c in cols]])(full(s))
for tag, cols in (('all three', ['yield', 'dollar', 'risk']), ('yield + risk, no dollar', ['yield', 'risk']), ('yield only', ['yield']), ('dollar only', ['dollar']), ('risk only', ['risk'])):
    L.drivers = keep(cols)
    for h in ('month', 'quarter'):
        for nm, S in (('main', [s for s in MAIN if not (tag == 'yield only' and s == 'US10Y')]), ('held', HELD)):
            f = pd.concat([drv_rows(s, h) for s in S]); o = gap(f, 'hit', rng, blk(h)); q = gap(f, 'trend', rng, blk(h)); print(f"{tag:24s} {h:8s} {nm} high {o['clean']:.3f} low {o['noisy']:.3f} gap {o['est']:+.3f} [{o['lo']:+.3f},{o['hi']:+.3f}] rule {q['est']:+.3f} [{q['lo']:+.3f},{q['hi']:+.3f}] medR2 {f.u.median():.2f}", flush=True)
L.drivers = full
# slow drift: thirds taken from the last 3 years only, state and outcome alike; and how long a state lasts
for h in ('month', 'quarter'):
    R = []; far = {}
    for s in MAIN:
        f = drv_rows(s, h); w = 756; a, b = f.u.rolling(w), f.own.rolling(w); f = f.assign(st=np.where(f.u > a.quantile(2/3), 1, np.where(f.u < a.quantile(1/3), -1, 0)), hit=(f.un > b.quantile(2/3))*1.)[w:]; R.append(f)
    f = pd.concat(R); o = gap(f, 'hit', rng, blk(h)); print(f"thirds from last 3 years {h}: high {o['clean']:.3f} low {o['noisy']:.3f} gap {o['est']:+.3f} [{o['lo']:+.3f},{o['hi']:+.3f}]")
    c = []
    for s in MAIN:
        f = drv_rows(s, 'quarter')
        for k in (63, 126, 252, 504): c.append((k, f.u.corr(f.u.shift(-k)), f.u.diff(252).corr(f.u.diff(252).shift(-k)) if k > 252 else np.nan))
print(pd.DataFrame(c, columns=['later', 'corr', 'x']).groupby('later')['corr'].agg(['median', 'min', 'max']).round(2))
# does the state just restate volatility?
for h in ('month', 'quarter'):
    f = pd.concat([drv_rows(s, h).assign(v=lambda d: d.sd.rank(pct=True)) for s in MAIN]); f['vb'] = pd.cut(f.v, 3, labels=False); print(h, 'gap inside each third of the asset\'s own volatility:', [round(gap(g, 'hit')['est'], 3) for _, g in f.groupby('vb')])
A = pd.read_csv(OUT/'assets.csv'); print(A[A.part == 'drivers'][['hor', 'sym', 'n', 'held', 'persist', 'rule']].round(3).to_string())
