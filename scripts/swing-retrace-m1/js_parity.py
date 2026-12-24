"""Does js/core/swings.js give the study's swings? Every market, 1-minute bars, full history: same time, same price, same side, in the same order; and the same sigma.
Then the live question: how many of the 1-minute swings does the function find when fed 5-minute bars?   python js_parity.py [SYM ...]"""
import sys, json, subprocess, tempfile, os; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
SZ = [.25, .3, .35, .5, 1., 2., 4.]
def node(f, mins):
    g = f + '.json'; subprocess.run(['node', str(ROOT/'scripts/swing-retrace-m1/js_parity.mjs'), f, g, ','.join(map(str, SZ)), str(mins)], check=True); r = json.load(open(g)); os.remove(g); return r
def one(sym):
    a = load(sym); sig = daily_state(a)[0]; t = a['t']; f = os.path.join(tempfile.gettempdir(), f'swing_parity_{sym}.bin'); np.concatenate([t.astype(float), a['h'], a['l'], a['c']]).tofile(f)
    try: J = node(f, 1); J5 = node(f, 5)
    finally: os.remove(f)
    first = np.r_[0, np.flatnonzero(np.diff(a['dayid'])) + 1]; js = np.array([np.nan if v is None else v for _, v in J['sig']]); assert len(js) == len(first), (len(js), len(first))
    ds = np.nanmax(np.abs(js/sig[first] - 1)); assert (np.isnan(js) == np.isnan(sig[first])).all(); R = []
    for k, z in enumerate(SZ):
        q = episodes(a['o'], a['h'], a['l'], a['c'], sig, z, LEVS, DEC, 101.0, 400000, True); assert not q[7]
        P = list(zip(t[q[4]].tolist(), q[5].tolist(), q[6].tolist())); G = [tuple(x[:3]) for x in J['res'][k]]
        diff = sum(x != y for x, y in zip(P, G)) + abs(len(P) - len(G)); late = sum(x[3] <= x[0] for x in J['res'][k])
        five = {(x[1], x[2], x[0]) for x in J5['res'][k]}; hit = sum((p, s, u - u % 300) in five for u, p, s in P)
        R.append([sym, z, len(P), len(G), diff, late, len(J5['res'][k]), hit, ds, J['depth']])
    return R
if __name__ == '__main__':
    F = pd.DataFrame([r for s in (sys.argv[1:] or INST) for r in one(s)], columns='sym size python js different known_not_after five_min five_same sigma_gap depth'.split())
    g = F.groupby('size')[['python', 'js', 'different', 'known_not_after', 'five_min', 'five_same']].sum(); g['five_same_pct'] = g.five_same/g.python*100
    print(g.to_string()); print('markets', F.sym.nunique(), 'largest sigma gap', F.sigma_gap.max(), 'deepest chain', F.depth.max())
    if F.different.sum(): print(F[F.different > 0].to_string())
    if not sys.argv[1:]: json.dump({'markets': int(F.sym.nunique()), 'largest_sigma_gap': float(F.sigma_gap.max()), 'by_size': json.loads(g.reset_index().to_json(orient='records'))}, open(OUT/'js_parity.json', 'w'), indent=1)
