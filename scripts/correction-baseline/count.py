"""Correction baseline (owner, 2026-12-31: "count the correction").

How often the owner had to correct, repeat or push back, per Claude Code session on this laptop.
Rule fixed before the first run (commit order shows it):
  unit        an owner-typed message: type "user", not a tool result, not meta / compact summary / sidechain (agent prompt),
              with system tags (<system-reminder>, <ide_selection>, <command-...>) stripped; empty after stripping = not counted
  correction  the message matches any cue below (case-insensitive, whole words)
This is a text-match proxy, not a judgement: precision is checked by reading a sample (kept on the laptop only); misses are not measured.
Output: totals only (the repo is public). Per-session rows: date, owner messages, flagged, by kind.

  python scripts/correction-baseline/count.py <transcripts dir> <out.json> [--sample N <sample.txt>]
"""
import json, os, re, sys, glob, random
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception: pass
sys.stdout.reconfigure(encoding='utf8')

CUES = {
    'correct': r"\bno,|\bno\b(?= i\b| that| not| it| you)|\bwrong\b|\bnot what i\b|\bi said\b|\bi asked\b|\bi didn'?t ask\b|\byou didn'?t\b|\byou missed\b|\byou ignored\b|\bignoring\b|\bwhy did you\b|\bwhy have you\b|\bwhy are you\b|\bstop\b",
    'repeat': r"\bagain\b|\balready told\b|\bas i said\b|\blike i said\b|\bi already\b",
    'frustration': r"\bwtf\b|\bffs\b|\bfighting\b",
}
RX = {k: re.compile(v, re.I) for k, v in CUES.items()}
TAG = re.compile(r'<(system-reminder|ide_selection|ide_opened_file|command-[a-z-]+|local-command-[a-z-]+|bash-[a-z-]+|task-notification|user-prompt-submit-hook)[^>]*>.*?</\1>', re.S)

def owner_text(o):
    if o.get('type') != 'user' or o.get('isMeta') or o.get('isCompactSummary') or o.get('isSidechain'): return None
    c = (o.get('message') or {}).get('content')
    if isinstance(c, list):
        if any(isinstance(x, dict) and x.get('type') == 'tool_result' for x in c): return None
        c = ' '.join(x.get('text', '') for x in c if isinstance(x, dict) and x.get('type') == 'text')
    if not isinstance(c, str): return None
    t = TAG.sub(' ', c)
    if 'This session is being continued from a previous conversation' in t: return None
    t = re.sub(r'\s+', ' ', t).strip()
    return t or None

def main():
    d, out = sys.argv[1], sys.argv[2]
    nsample = int(sys.argv[sys.argv.index('--sample') + 1]) if '--sample' in sys.argv else 0
    rows, flagged_texts = [], []
    for fp in sorted(glob.glob(os.path.join(d, '*.jsonl'))):
        n = f = 0; kinds = {k: 0 for k in CUES}; first = None
        with open(fp, encoding='utf8', errors='ignore') as fh:
            for line in fh:
                if '"user"' not in line[:400] and '"type":"user"' not in line: continue
                try: o = json.loads(line)
                except Exception: continue
                t = owner_text(o)
                if t is None: continue
                first = first or (o.get('timestamp') or '')[:10]
                n += 1
                hit = [k for k, rx in RX.items() if rx.search(t)]
                if hit:
                    f += 1
                    for k in hit: kinds[k] += 1
                    flagged_texts.append(t[:300])
        if n: rows.append({'date': first, 'owner_messages': n, 'flagged': f, **kinds})
    rows.sort(key=lambda r: r['date'])
    tot = {k: sum(r[k] for r in rows) for k in ['owner_messages', 'flagged', *CUES]}
    res = {'rule': CUES, 'sessions': len(rows), 'totals': tot, 'rate': round(tot['flagged'] / max(1, tot['owner_messages']), 4), 'per_session': rows}
    json.dump(res, open(out, 'w', encoding='utf8'), indent=1)
    if nsample:
        random.seed(20261231); s = random.sample(flagged_texts, min(nsample, len(flagged_texts)))
        open(sys.argv[sys.argv.index('--sample') + 2], 'w', encoding='utf8').write('\n\n'.join(f'[{i+1}] {x}' for i, x in enumerate(s)))
    print(json.dumps({k: res[k] for k in ['sessions', 'totals', 'rate']}))
main()
