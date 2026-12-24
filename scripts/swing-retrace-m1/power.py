"""Coin-toss paths only (every minute's direction randomised): the noise in each registered statistic, and what a planted
effect looks like. Never reads a real-direction outcome."""
import sys, pickle, numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent)); from lib import *
import psutil
CACHE = DATA/'draws'; CACHE.mkdir(exist_ok=True)
def full_speed():        # stay below normal priority, but opt out of Windows' background power throttling
    import ctypes; from ctypes import wintypes as w
    k = ctypes.WinDLL('kernel32'); k.GetCurrentProcess.restype = w.HANDLE; k.SetProcessInformation.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    s = (w.ULONG*3)(1, 1, 0); k.SetProcessInformation(k.GetCurrentProcess(), 4, ctypes.byref(s), ctypes.sizeof(s))
def slim(E, D):          # same numbers, a third of the memory
    for k in E.columns:
        if E[k].dtype == np.float64: E[k] = E[k].astype(np.float32) if k != 'maxd' else E[k]
    for k in ('size', 'speed', 'tratio', 'mom', 'pbspeed', 'trend', 'vr', 'up', 'x', 'y'): D[k] = D[k].astype(np.float32)
    return E.drop(columns=['inst', 'b', 'end', 'legbars']), D.drop(columns=['inst', 'eid'])
def one(d):
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); full_speed(); fn = CACHE/f'{d}.pkl'
    if fn.exists(): return pickle.load(open(fn, 'rb'))
    acc = {th: [[], [], [], 0] for th in THETAS}
    for s in INST:
        a = flipped(load(s), d); stt = daily_state(a)
        for th in THETAS:
            E, f, D = run(s, th, a=a, state=stt); v = acc[th]; v[3] += E.attrs['ntot']; E, D = slim(E, D); v[0].append(E); v[1].append(f); v[2].append(D)
    r = []
    for th in THETAS: r.append(summarise(th, *acc.pop(th), draw=d))
    pickle.dump(r, open(fn, 'wb')); print('draw', d, 'done', flush=True, file=sys.stderr); return r
if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    N = int(sys.argv[1]); W = int(sys.argv[2]) if len(sys.argv) > 2 else 6
    with ProcessPoolExecutor(W) as ex: R = list(ex.map(one, range(N)))
    pickle.dump(R, open(OUT/'null_draws.pkl', 'wb'))
    for i, th in enumerate(THETAS):
        g = lambda k: np.array([r[i][k] for r in R]); print('theta', th, 'pullbacks', int(g('n').mean()), 'of', int(g('ntot').mean()), 'new extremes;', N, 'draws')
        for k, nm in (('turn', 'turn ratio'), ('gap', 'bounce gap'), ('skill0', 'skill vs depth'), ('skill', 'skill vs depth+drift'), ('excess', 'resume-(1-d)')):
            print(f'  {nm:22s} mean {g(k).mean():+.4f} sd {g(k).std(ddof=1):.4f}')
        p = g('plant'); print('  planted 1% / 2%: mean', p.mean(0).round(3), 'sd', p.std(0, ddof=1).round(3))
        print('  per-fib turn sd', g('turn_f').std(0, ddof=1).round(3), 'gap sd', g('gap_f').std(0, ddof=1).round(4), 'bounce level', g('lvl_f').mean(0).round(3))
        print('  state gap mean', g('state').mean(0).round(4), 'sd', g('state').std(0, ddof=1).round(4))
