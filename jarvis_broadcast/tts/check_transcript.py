# check_transcript.py: diff what Whisper heard against the script. usage: python check_transcript.py script.txt transcript.json
import json, re, sys, difflib
tr = json.load(open(sys.argv[2], encoding='utf-8'))
script = re.sub(r'^##.*$', '', re.sub(r'Speaker \d+:\s*', '', open(sys.argv[1], encoding='utf-8').read()), flags=re.M)
W = {'zero':'0','one':'1','two':'2','three':'3','four':'4','five':'5','six':'6','seven':'7','eight':'8','nine':'9','ten':'10'}
norm = lambda t: [w for w in re.sub(r"[^a-z0-9' ]", ' ', t.lower()).split()]
words = [(w, s['start']) for s in tr for w in norm(s['text'])]
a, b = norm(script), [w for w, _ in words]
sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
print('script', len(a), 'heard', len(b), 'match', round(sm.ratio(), 3))
for op, i1, i2, j1, j2 in sm.get_opcodes():
    if op == 'equal': continue
    sa, sb = ' '.join(a[i1:i2]), ' '.join(b[j1:j2])
    if re.fullmatch(r"[a-z' ]*", sa + sb) is None and len(sa.split()) <= 5 and len(sb.split()) <= 3: continue   # number words vs digits
    if max(i2 - i1, j2 - j1) < 2: continue
    t = words[j1][1] if j1 < len(words) else words[-1][1]
    print(f'{int(t//60)}:{int(t%60):02d} {op} | SCRIPT: {sa[:110]} | HEARD: {sb[:110]}')
