"""dbp-without-v1: the DBP's real forward record, descriptive. Reads the stored process issues (read-only GET
/api/desk-bias-process?dump=1, saved by hand to <DBP_PROD>/dbp_dump.json). Counts system calls, published calls and the
structure sides V1 vetoed (a structure side on a non-PRE-EVENT day that went Neutral because V1 had no macro side or the
opposite one).   DBP_PROD=<dir> python -X utf8 scripts/dbp-without-v1/forward.py"""
import json, os
from collections import Counter
from pathlib import Path
d = json.loads(Path(os.environ['DBP_PROD'], 'dbp_dump.json').read_text(encoding='utf8'))['records']
c = Counter(); rows = []
for r in d:
    for m, card in r['markets'].items():
        L = card['layers']; ev = L['event'].get('state'); ss = L['structure'].get('side'); ms = L['macro'].get('side')
        sysd, pub = card['system']['dir'], card['call']['dir']
        c['market_days'] += 1
        c['system_calls'] += sysd != 'NEUTRAL'
        c['published_calls'] += pub != 'NEUTRAL'
        c[f"by_{card['call'].get('by')}"] += 1
        gated = (not ev) or ev == 'PRE-EVENT'
        c['event_gated'] += gated
        if ss and not gated:
            c['structure_sides_open'] += 1
            if not ms: c['vetoed_v1_no_side'] += 1
            elif ms != ss: c['vetoed_v1_conflict'] += 1
            else: c['v1_agreed'] += 1
        if not ss and not gated and ms: c['v1_side_no_structure'] += 1
        rows.append({'date': r['date'], 'market': m, 'event': ev, 'structure': ss, 'macro': ms, 'system': sysd, 'published': pub, 'by': card['call'].get('by')})
out = {'issues': len(d), 'first': d[0]['date'], 'last': d[-1]['date'], **c}
Path('analysis/output/dbp-without-v1/forward.json').write_text(json.dumps({'summary': out, 'rows': rows}, indent=1))
print(json.dumps(out))
