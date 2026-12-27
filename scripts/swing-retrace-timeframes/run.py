"""python run.py null 40 [workers]  -> coin-toss copies only (never opens the real direction)      python run.py real [workers]  -> the scored data
One file per market: sums per source x month x group, from which every registered statistic is read."""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import pickle
from concurrent.futures import ProcessPoolExecutor
def one(job):
    sym, draws = job; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); real = draws is None; fn = CACHE/f"{'real' if real else 'null'}_{sym}.pkl"
    if fn.exists(): return sym
    a0 = load(sym); g = tick(a0); bk = buckets(a0['t']); mo = pd.to_datetime(a0['t'], unit='s'); month = (mo.year*12 + mo.month - 1 - Y0).to_numpy(); out = {'tick': g, 'S': [], 'P': [], 'drop': [], 'med': []}
    for d in ([None] if real else range(draws)):
        a = a0 if real else snap(flipped(a0, d), g); st = daily_state(a); S = []; P = []; D = []; M = []
        for i, s in enumerate(SRC):
            R, fr, dr = table(a, s, bk, st, g); S.append(agg(R, cols(R, fr), month, a['lh'])); D.append(dr); M.append([R['size'].median(), R.leg.median(), R.wait.median(), R.dep0.median(), (R.end - R.s).median()])
            if not real: P.append(agg(R, cols(R, fr, np.random.default_rng([SEED, d, i, INST.index(sym)])), month, a['lh']).sum((0, 1)))
        out['S'].append(np.stack(S)); out['P'].append(P); out['drop'].append(D); out['med'].append(M)
    pickle.dump(out, open(fn, 'wb')); print(sym, 'tick', g, flush=True); return sym
if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); CACHE.mkdir(exist_ok=True, parents=True); k = sys.argv[1]; n = int(sys.argv[2]) if k == 'null' else None; w = int(sys.argv[-1]) if len(sys.argv) > (3 if k == 'null' else 2) else 3
    with ProcessPoolExecutor(w) as ex: list(ex.map(one, [(s, n) for s in INST]))
