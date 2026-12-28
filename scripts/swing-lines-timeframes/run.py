"""python run.py null 40 [workers] -> coin-toss copies only (never opens the real direction)     python run.py real [workers] -> the scored data"""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import pickle, time
from concurrent.futures import ProcessPoolExecutor
def full_speed():        # stay below normal priority, but opt out of Windows' background power throttling (as swing-retrace-m1/power.py)
    import ctypes; from ctypes import wintypes as w
    k = ctypes.WinDLL('kernel32'); k.GetCurrentProcess.restype = w.HANDLE; k.SetProcessInformation.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    s = (w.ULONG*3)(1, 1, 0); k.SetProcessInformation(k.GetCurrentProcess(), 4, ctypes.byref(s), ctypes.sizeof(s))
def one(job):
    sym, draws = job; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); full_speed(); real = draws is None; fn = CACHE/f"{'real' if real else 'null'}_{sym}.pkl"
    if fn.exists(): return sym
    t0 = time.time(); a0 = load(sym); g = tick(a0); bk = buckets(a0['t']); mo = pd.to_datetime(a0['t'], unit='s'); month = (mo.year*12 + mo.month - 1 - Y0).to_numpy(); out = {'S': [], 'P': [], 'med': []}
    for d in ([None] if real else range(draws)):
        a = a0 if real else snap(flipped(a0, d), g); sig = daily_state(a)[0]; S = np.zeros((2, 5, NM, NG, NC), np.float32); P = np.zeros((2, 5, 2, 6)); M = []
        for i, kind in enumerate(KINDS):
            for j, tf in enumerate(TFS):
                R, Sg, F = table(a, tf, kind, bk, sig); S[i, j] = agg(R, cols(*F), month, a['lh'], kind); ok = F[0][:, 0] == 1
                if real: M.append([len(R), float((R[:, 5] >= (3 if kind == 'trend' else 2)).mean()), float(np.median(F[3][ok, 0])), float((F[0][:, 0] == 1).sum()/(F[0][:, 0] >= 0).sum())])
                else:      # planted: of the runs that get as far as the line, 1% / 2% more end within a couple of hundredths past it
                    rng = np.random.default_rng([SEED, d, i, j, INST.index(sym)])
                    for q, hx in enumerate((.01, .02)):
                        m = F[4].copy(); w = (m >= 0) & (rng.random(len(m)) < hx); m[w] = np.abs(rng.normal(size=int(w.sum())))*.01; P[i, j, q] = turn_cols(m).sum(0)
        out['S'].append(S); out['P'].append(P); out['med'].append(M)
    out['S'] = np.stack(out['S']); pickle.dump(out, open(fn, 'wb')); print(sym, round(time.time() - t0), 's', flush=True); return sym
if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); CACHE.mkdir(exist_ok=True, parents=True); k = sys.argv[1]; n = int(sys.argv[2]) if k == 'null' else None; w = int(sys.argv[3 if k == 'null' else 2])
    with ProcessPoolExecutor(w) as ex: list(ex.map(one, [(s, n) for s in INST]))
