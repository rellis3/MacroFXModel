"""Writes js/core/swings.fixture.json: 90 days of 15-minute bars for 5 markets with the swings the study's function finds in them (js/core/swings.test.mjs)."""
import sys, json; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
SZ = [.35, .5, 1., 2., 4.]; F = {'by': 'scripts/swing-retrace-m1/js_fixture.py', 'sizes': SZ, 'markets': {}}
for s, dec in (('EURUSD', 5), ('USDJPY', 3), ('GOLD', 2), ('NQ', 1), ('DE30', 1)):
    a = load(s); sig = daily_state(a)[0]; w = a['t'] >= a['t'][-1] - 90*86400; t = a['t'][w]; k = t - t % 900; ix = np.r_[0, np.flatnonzero(np.diff(k)) + 1]; e = np.r_[ix[1:], len(t)] - 1
    T = k[ix]; H = np.round(np.maximum.reduceat(a['h'][w], ix), dec); L = np.round(np.minimum.reduceat(a['l'][w], ix), dec); C = np.round(a['c'][w][e], dec); G = np.round(sig[w][ix], 8)
    r = [episodes(C, H, L, C, G, z, LEVS, DEC, 101.0, 100000, True) for z in SZ]; ch = np.r_[0, np.flatnonzero(np.diff(G)) + 1]; m = 10**dec; I = lambda x: np.rint(x*m).astype(int)
    F['markets'][s] = {'dec': dec, 't0': int(T[0]), 'dt': (np.diff(T, prepend=T[0])//900).tolist(), 'c': np.diff(I(C), prepend=0).tolist(), 'up': (I(H) - I(C)).tolist(), 'dn': (I(C) - I(L)).tolist(),
        'sigma': [[int(T[i]), float(G[i])] for i in ch], 'swings': [[[int(T[i]), int(I(p)), int(q)] for i, p, q in zip(x[4], x[5], x[6])] for x in r]}
    print(s, len(T), [len(x[4]) for x in r])
json.dump(F, open(ROOT/'js/core/swings.fixture.json', 'w'), separators=(',', ':'))
