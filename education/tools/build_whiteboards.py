"""Builds every "Watch it" whiteboard and inserts it into its lesson and visual guide.

One scene file per board in whiteboards/ (anything not starting with "_"). Each defines
BOARD = dict(name, lesson, title, cfg, before, deck_after):
  lesson      slug; the board goes into lessons/<slug>.html and, if deck_after is set,
              as its own "▶ Watch it" slide in lessons/<slug>-micro.html
  before      exact text in the full lesson the board is inserted in front of
  deck_after  data-slide number the deck slide follows (None = no deck slide)
Also writes theory-lab/watch.html (an index of every board) and a ▶ badge on
the hub card of each lesson that has one.
Re-runnable: boards sit between <!-- WB:name:START/END --> markers and are replaced.
Run:  python3 education/tools/build_whiteboards.py [--no-index] [name …]
"""
import importlib, json, os, pkgutil, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
L = os.path.join(HERE, '..', '..', 'theory-lab', 'lessons') + '/'
import whiteboards


def block(name, title, cfg, indent='  ', anchor=''):
    js = json.dumps(cfg, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return (f'{indent}<!-- WB:{name}:START -->\n{indent}<div class="wb"{anchor} data-title="{title}">\n'
            f'{indent}  <script type="application/json">{js}</script>\n{indent}</div>\n{indent}<!-- WB:{name}:END -->\n')


SLIDE = r'<section class="sl-slide((?: [\w-]+)*)" data-slide="(\d+)"'


def renumber(s):
    n = [0]
    def bump(m):
        n[0] += 1
        return f'<section class="sl-slide{m.group(1)}" data-slide="{n[0]}"'
    return re.sub(SLIDE, bump, s), n[0]


def nth_lesson_slide(s, k):
    # deck_after counts the slides the deck had before its picture/listen and drill slides (class sl-vark) were added
    seen = 0
    for m in re.finditer(SLIDE, s):
        if 'sl-vark' in m.group(1).split():
            continue
        seen += 1
        if seen == k:
            return m
    return None


def ensure_assets(s, css_before):
    if 'assets/whiteboard.css' not in s:
        s = s.replace(css_before, '<link rel="stylesheet" href="../assets/whiteboard.css">\n' + css_before, 1)
    if 'assets/whiteboard.js' not in s:
        s = s.replace('</body>', '<script src="../assets/whiteboard.js" defer></script>\n</body>', 1)
    return s


def build(B):
    name, title, cfg = B['name'], B['title'], B['cfg']
    p = L + B['lesson'] + '.html'; s = open(p).read()
    s = re.sub(rf'  <!-- WB:{name}:START -->[\s\S]*?<!-- WB:{name}:END -->\n\n?', '', s)
    assert s.count(B['before']) == 1, (name, 'anchor found', s.count(B['before']), 'times')
    s = s.replace(B['before'], block(name, title, cfg, anchor=f' id="wb-{name}"') + '\n' + B['before'], 1)
    open(p, 'w').write(ensure_assets(s, '<link rel="stylesheet" href="../assets/theory.css'))
    msg = f'ok {name}: {len(cfg["steps"])} steps → {B["lesson"]}.html'
    if B.get('deck_after'):
        p = L + B['lesson'] + '-micro.html'; s = open(p).read()
        s = re.sub(rf'    <!-- WB:{name}-deck:START -->[\s\S]*?<!-- WB:{name}-deck:END -->\n\n', '', s)
        s, _ = renumber(s)
        m = nth_lesson_slide(s, B["deck_after"] + 1)
        assert m, (name, 'no slide after', B['deck_after'])
        at = s.rfind('\n', 0, m.start()) + 1
        slide = (f'    <!-- WB:{name}-deck:START -->\n    <section class="sl-slide" data-slide="0">\n'
                 f'      <div class="sl-kicker">▶ Watch it</div>\n      <h2 class="sl-h2">{title}</h2>\n'
                 + block(name, title, cfg, indent='      ')
                 + f'    </section>\n    <!-- WB:{name}-deck:END -->\n\n')
        s, total = renumber(s[:at] + slide + s[at:])
        s = re.sub(r'(<span id="sl-total">)\d+(</span>)', lambda m: m.group(1) + str(total) + m.group(2), s)
        open(p, 'w').write(ensure_assets(s, '<link rel="stylesheet" href="../assets/deck.css'))
        msg += f' + slide {B["deck_after"] + 1} of {total} in the visual guide'
    print(msg)


TL = os.path.join(HERE, '..', '..', 'theory-lab') + '/'
BADGE = '<span class="tl-card-wb-badge" title="Has a ▶ Watch it animation">▶</span>'


def hub_index():
    """Every hub card as (category heading, slug, card title), in hub order."""
    hub = open(TL + 'hub.html').read()
    out = []
    for cat in re.finditer(r'<div class="tl-cat"[^>]*>\s*<h2>(.*?)</h2>([\s\S]*?)(?=<div class="tl-cat"|<script)', hub):
        for card in re.finditer(r'data-slug="([^"]+)"[\s\S]*?<h3>(.*?)</h3>', cat.group(2)):
            out.append((cat.group(1), card.group(1), card.group(2)))
    return out


def badge_hub(slugs):
    """A ▶ badge on every hub card whose lesson has a board."""
    p = TL + 'hub.html'; s = s0 = open(p).read()
    s = s.replace(BADGE, '')
    def add(m):
        if m.group(1) not in slugs: return m.group(0)
        head = m.group(0); i = head.index('</div>', head.index('tl-card-toprow') + 1)
        # after the level pill / micro badge: just before the toprow's closing </div>
        j = head.index('</div>', i + 1) if 'tl-card-num' in head[:i + 6] else i
        return head[:j] + BADGE + head[j:]
    s = re.sub(r'<a class="tl-card"[^>]*data-slug="([^"]+)"[^>]*>\s*<div class="tl-card-toprow">[\s\S]*?</div>[\s\S]*?</div>', add, s)
    if s != s0: open(p, 'w').write(s)


# The first row of watch.html: boards someone new can follow, in order (lesson, board, what it answers).
START = [
    ('fx-market-basics', 'fxbasics', 'What a currency trade costs, before the price even moves.'),
    ('primer-returns-compounding', 'compounding', 'Why losing half needs more than a half to get back.'),
    ('primer-probability', 'primer_probability', 'What chance looks like when you roll it again and again.'),
    ('loss-aversion-prospect-theory', 'lossav', 'Why losing £100 hurts more than winning £100 feels good.'),
    ('process-vs-outcome-decision-journals', 'journal', 'How a good decision can lose, and a bad one win.'),
    ('vix-uncertainty-not-fear', 'vix', 'What the "fear index" is really measuring.'),
    ('options-four-positions', 'positions', 'The four things you can do with an option.'),
]


def write_index(boards):
    """theory-lab/watch.html: every board, grouped by the hub category of its lesson."""
    idx = hub_index(); where = {}
    for cat, slug, title in idx:
        where.setdefault(slug, (cat, title))
    groups = {}
    for B in boards:
        cat, ltitle = where.get(B['lesson'], ('More', B['lesson']))
        groups.setdefault(cat, []).append((B, ltitle))
    order = [c for c in dict.fromkeys(c for c, _, _ in idx) if c in groups] + [c for c in groups if c not in dict.fromkeys(c for c, _, _ in idx)]
    strip = lambda t: re.sub(r'<!-- DESK:START -->[\s\S]*?<!-- DESK:END -->', '', t)
    by = {(B['lesson'], B['name']): B['title'] for B in boards}
    first = ''.join(
        f'      <a class="tl-card" href="lessons/{l}.html#wb-{n}">\n'
        f'        <div class="tl-card-toprow"><div class="tl-card-num">▶ {i} of {len(START)}</div></div>\n'
        f'        <h3>{by[(l, n)]}</h3>\n        <p>{say}</p>\n      </a>\n'
        for i, (l, n, say) in enumerate(START, 1))
    body = [f'  <div class="tl-cat">\n    <h2>New here? Start with these six</h2>\n    <div class="tl-grid">\n{first}    </div>\n  </div>\n']
    for cat in order:
        cards = ''.join(
            f'      <a class="tl-card" href="lessons/{B["lesson"]}.html#wb-{B["name"]}">\n'
            f'        <div class="tl-card-toprow"><div class="tl-card-num">▶ {len(B["cfg"]["steps"])} steps</div></div>\n'
            f'        <h3>{B["title"]}</h3>\n        <p>{strip(lt)}</p>\n      </a>\n'
            for B, lt in groups[cat])
        body.append(f'  <div class="tl-cat">\n    <h2>{strip(cat)}</h2>\n    <div class="tl-grid">\n{cards}    </div>\n  </div>\n')
    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Watch It — Theory Lab — MacroFX</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/theory.css">
<script>try{{if(localStorage.getItem('theoryLabTheme')==='light')document.documentElement.setAttribute('data-theme','light')}}catch(e){{}}</script>
</head>
<body>
<!-- Generated by education/tools/build_whiteboards.py — edit the scene files, not this page. -->
<div id="page">
  <div class="tl-crumb"><a href="index.html">Theory Lab</a> · Watch it</div>
  <div class="tl-hub-hero">
    <div class="tl-kicker">Learn it by watching</div>
    <h1>▶ Watch It</h1>
    <p>Ideas drawn step by step on a whiteboard, {len(boards)} in all. Tap a card, then press play. Each takes a few minutes, and the lesson it belongs to is on the same page if you want more.</p>
  </div>
{''.join(body)}</div>
<script src="assets/vark.js?v=2" defer></script>
</body>
</html>
'''
    open(TL + 'watch.html', 'w').write(html)
    print(f'ok index: {len(boards)} boards → watch.html; ▶ badges on hub')


# --no-index: build only the named boards into their pages and skip watch.html and the hub
# badges, so several boards can be built at once without racing on the shared pages.
# Run once without it at the end to regenerate the index.
args = [a for a in sys.argv[1:] if a != '--no-index']
no_index = len(args) != len(sys.argv[1:])
only = set(args)
boards = []
for mod in sorted(m.name for m in pkgutil.iter_modules(whiteboards.__path__) if not m.name.startswith('_')):
    try:
        B = importlib.import_module('whiteboards.' + mod).BOARD
    except Exception as e:
        # A scene that fails to load must not stop the others from building. It still
        # fails loudly when it is the one being built, or on a full (index) run.
        if mod in only or not no_index:
            raise
        print(f'skip {mod}: {type(e).__name__}: {e}', file=sys.stderr)
        continue
    boards.append(B)
    if not only or B['name'] in only:
        build(B)
if not no_index:
    write_index(boards)
    badge_hub({B['lesson'] for B in boards})
