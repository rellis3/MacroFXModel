"""The technical engines' starting point: every bar engine run over the full 1-minute history of the study's markets (research cache, laptop only), last state kept.
The server needs it only when it has no saved book, or when an engine is new or changed its stateVersion.   python scripts/technical/build_seed.py
Writes js/core/technicalSeed.json. Needs the cache built by scripts/swing-retrace-m1 (see its README lines in lib.py)."""
import sys, json, subprocess, tempfile, os; from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT/'scripts/swing-retrace-m1')); from lib import *
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
M = {}
for s in INST:
    a = load(s); f = os.path.join(tempfile.gettempdir(), f'tech_seed_{s}.bin'); np.concatenate([a['t'].astype(float), a['h'], a['l'], a['c']]).tofile(f)
    try: subprocess.run(['node', str(ROOT/'scripts/technical/build_seed.mjs'), f, f + '.json'], check=True); M[s] = json.load(open(f + '.json')); os.remove(f + '.json')
    finally: os.remove(f)
    # the frame's last swings against the study's own (strict) function, whole history behind both
    for z, q in M[s]['eng']['tech-structure']['s'].items():
        r = episodes(a['o'], a['h'], a['l'], a['c'], daily_state(a)[0], float(z), LEVS, DEC, 101.0, 400000, True); k = len(q['done'])
        P = [(int(a['t'][i]), float(p), int(d)) for i, p, d in zip(r[4][-k:], r[5][-k:], r[6][-k:])]; G = [(w['at'], w['price'], 1 if w['side'] == 'high' else -1) for w in q['done']]
        if P != G: print('DIFFERS', s, z, P, G)
    print(s, pd.to_datetime(M[s]['last'], unit='s'), round(M[s]['sigma']*100, 3), flush=True)
json.dump({'v': 1, 'markets': M}, open(ROOT/'js/core/technicalSeed.json', 'w', newline='\n'), separators=(',', ':'))
