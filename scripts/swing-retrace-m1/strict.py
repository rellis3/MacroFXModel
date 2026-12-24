"""swing-retrace-m1 sensitivity (post-hoc, 2026-12-24): the pullback cells (Q1-Q3) again with the corrected swing function, same controls and bars.
The coin-toss control draws are the registered ones. Q4/Q5 not rerun: only 273 of 423,004 half-sigma swing points are affected.   python strict.py"""
import sys, json; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0])
import lib; lib.STRICT = True
from score import *
from pulls import check_pulls, check_swings
if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); assert lib.STRICT and run.__globals__['STRICT']
    old = {c['name']: c for c in json.load(open(OUT/'partA.json'))['cells']}; out = {'cells': [], 'check': {}}
    for th in THETAS[::-1]:
        F = np.zeros(7, np.int64)
        for s in INST:
            a = load(s); sig = daily_state(a)[0]; ev, fr, dc, nt, pi, pp, pk, ov = episodes(a['o'], a['h'], a['l'], a['c'], sig, th, LEVS, DEC, MIND, 400000, True); assert not ov
            b = ev[:, 0].astype(np.int64); f, _ = check_pulls(a['h'], a['l'], b - ev[:, 3].astype(np.int64), b, ev[:, 6].astype(np.int64), ev[:, 1], ev[:, 7], ev[:, 8], ev[:, 4], ev[:, 5].astype(np.int64))[:2]
            F += np.r_[len(b), f, check_swings(a['h'], a['l'], pi, pp, pk)]
        del ev, fr, dc, a
        out['check'][f'{th:g}'] = dict(zip('pulls start_bad end_bad passed_early close_bad deepest_bad swing_bad'.split(), map(int, F))); print(th, out['check'][f'{th:g}'], flush=True)
        _, cells = partA(th)
        for c in cells:
            o = old[c['name']]; row = {'name': c['name'], 'n': c['n'], 'n_banked': o['n'], 'est': c['est'], 'banked': o['est'], 'lo': c['lo'], 'hi': c['hi'], 'null_mean': c['null_mean'], 'bar': c['bar'], 'mde': c['mde'], 'still_null': bool(c['hi'] < c['bar'] and c['mde'] <= c['bar'] - c['ref'])}
            out['cells'].append(row); print(row, flush=True)
        json.dump(out, open(OUT/'strict.json', 'w'), indent=1)
