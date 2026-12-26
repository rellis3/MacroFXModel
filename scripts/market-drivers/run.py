"""The registered run: seven cells, five gates, the fakes, the descriptive cuts (the planted control is power.py)."""
from datetime import datetime, timezone
from mdlib import *
from scipy.stats import norm, beta
power = json.load(open(OUT/'power.json')); R = {}; BAR = .02
cut = lambda k: float(beta.ppf(.95, k/2, (FIT - 1 - k)/2))                 # luck line: 95% of fits of k useless drivers on 63 sessions fall below it
word = lambda r, k: np.where(r <= cut(k), 'noise', np.where(r < .5, 'part-led', 'driver-led'))
for j, (sym, (cand, _, held)) in enumerate(CELLS.items()):
    rng = np.random.default_rng([SEED, 100 + j]); T = table(sym, cand); w = score(T, None); g = gain(w); bs = boot(w, rng); f = np.array([gain(score(fake(T, rng), None)) for _ in range(DRAWS)]); se = max(bs.std(), f.std())
    n = len(w)//2; hw = {h: score(table(h, cand), None) for h in held}; hp = pd.concat(hw.values()); hd = pd.concat(hw.values()).groupby(level=0).sum()
    M = T.to_numpy()/T.std().to_numpy(); r3, r4 = S.r2(M[:, :-1], FIT)[FIT-1:], S.r2(M, FIT)[FIT-1:]; a, b = word(r3, 3 if sym != 'US10Y' else 2), word(r4, 4)
    R[sym] = dict(cand=cand, gain=g, se=float(se), lo=float(g - 1.96*se), hi=float(g + 1.96*se), boot=[float(x) for x in np.quantile(bs, [.025, .975])], p=float(2*norm.sf(abs(g)/se)), mde=3.53*se, windows=len(w), sessions=len(T), first=str(T.index[0])[:10], last=str(T.index[-1])[:10],
      generic=float(1 - w.old.sum()/w.tot.sum()), withOwn=float(1 - w.new.sum()/w.tot.sum()), fakeMean=float(f.mean()), fake95=float(np.quantile(f, .95)), beats=float((g > f).mean()), h1=gain(w[:n]), h2=gain(w[n:]), heldPooled=gain(hp), heldSe=float(boot(hd, rng).std()), held={h: gain(x) for h, x in hw.items()},
      swap=gain(score(T, dict(real10='yield', vix='risk', oil='risk', copper='risk')[cand])), slices={f'{y}-{y+4}': gain(w[(w.index.year >= y) & (w.index.year < y + 5)]) for y in range(2002, 2027, 5) if ((w.index.year >= y) & (w.index.year < y + 5)).sum() > 11},
      noise3=float((a == 'noise').mean()), noise4=float((b == 'noise').mean()), led3=float((a == 'driver-led').mean()), led4=float((b == 'driver-led').mean()), changed=float((a != b).mean()), coefSign=float((np.array([np.linalg.lstsq(np.c_[np.ones(FIT), M[i-FIT:i, 1:]], M[i-FIT:i, 0], rcond=None)[0][-1] for i in range(FIT, len(M), NEXT)]) > 0).mean()))
o = sorted(R, key=lambda k: R[k]['p']); m = 0
for i, k in enumerate(o): m = max(m, min(1, R[k]['p']*(len(o) - i))); R[k]['holm'] = m
for k, r in R.items():
    r['gates'] = dict(holm=r['holm'] < .05 and r['gain'] > 0, bar=r['gain'] >= BAR, fakes=r['beats'] >= .95, halves=min(r['h1'], r['h2']) > 0, held=r['heldPooled'] > 0)
    r['verdict'] = 'VALIDATED' if all(r['gates'].values()) else 'NULL' if r['hi'] < BAR and r['mde'] <= BAR else 'UNDERPOWERED'
    r['registered'] = r['verdict']
    if r['verdict'] == 'VALIDATED' and r['lo'] <= BAR: r['verdict'] = 'UNDERPOWERED'      # A1, post hoc, demotes only: the interval itself must clear the bar (research_qa WRONG_TEST)
    print(k, r['cand'], r['verdict'], f"gain {100*r['gain']:+.1f} [{100*r['lo']:+.1f}, {100*r['hi']:+.1f}] generic {100*r['generic']:.1f} -> {100*r['withOwn']:.1f} holm {r['holm']:.4f} mde {100*r['mde']:.1f} fake95 {100*r['fake95']:+.1f} halves {100*r['h1']:+.1f} {100*r['h2']:+.1f} held {100*r['heldPooled']:+.1f} {({h: round(100*x, 1) for h, x in r['held'].items()})} swap {100*r['swap']:+.1f} slices {({h: round(100*x, 1) for h, x in r['slices'].items()})} noise {r['noise3']:.2f}->{r['noise4']:.2f} led {r['led3']:.2f}->{r['led4']:.2f} sign+ {r['coefSign']:.2f} {[g for g, v in r['gates'].items() if not v]}", flush=True)
json.dump(dict(id='market-drivers', ranAt=datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'), seed=SEED, B=B, prereg='forge/MARKET_DRIVERS_PREREG.md', branch='main', verdict='underpowered', bar=BAR, luck={3: cut(3), 4: cut(4)}, cells=[dict(name=k, scored=True, est=r['gain'], bar=BAR, **{**r, 'verdict': r['verdict'].lower()}) for k, r in R.items()]), open(OUT/'results.json', 'w'), indent=1, default=float)
