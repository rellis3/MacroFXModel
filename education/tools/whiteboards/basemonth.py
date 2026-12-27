from ._wb import *

# ── Base effects, then the surprise (inflation-cpi-pce-data-releases) ────────
# Base effect as in the lesson's picture: one 1.0% month and eleven at 0.2% add to 3.2%; swap the 1.0 for 0.2 and it is 2.4%.
OLD = [[i, 1.0 if i == 1 else 0.2, '1.0' if i == 1 else '', 'red' if i == 1 else 'blue'] for i in range(1, 13)]
CFG = dict(w=600, h=720, intro='How inflation can fall when nothing happened this month, and how good news can sink the market. Press play, or step through.', steps=[
    step('Inflation is one shopping basket priced twice. If the same basket cost $100 last year and $103 now, inflation is 3%.',
         icon('b1', 'house', 24, 14, 0.62, 'blue'), icon('b2', 'barrel', 92, 14, 0.62, 'amber'), icon('b3', 'cash', 160, 14, 0.62, 'green', sym='$'),
         box('bk', 270, 22, 300, 60, 'the same basket', 'blue', sub='$100 → $103 = 3%', size=20)),
    step('The yearly figure is really the last twelve months stacked up. Say eleven quiet months at 0.2% and one bad one at 1.0%, a year ago.',
         chart('m', (20, 106, 560, 200), 'Price rise each month, %', [0.3, 13.7], [0, 1.45], [[0.2, '0.2'], [1, '1.0']], [[1, 'a year ago'], [12, 'last month']], pl=48, pr=14),
         dict(bars='o', chart='m', data=OLD, bw=26, ms=1000)),
    step('Added up, that is 3.2% for the year. (Simply added, to keep it easy.)',
         box('yy', 180, 322, 240, 62, 'inflation over the year', 'purple', sub='3.2%', size=19)),
    step('Next month comes in at an ordinary 0.2%. But the window moves along: the new month comes in and the bad old one drops out.',
         dict(line='x', points=[[72, 280], [104, 160]], tone='red', width=4, ms=500),
         dict(bars='n', chart='m', data=[[13, 0.2, 'new', 'green']], bw=26, ms=700)),
    step('Inflation falls to 2.4%, and nothing special happened this month. This is the base effect. You can see it coming a year ahead.',
         dict(count='yy', **{'from': 3.2, 'to': 2.4, 'dp': 1, 'suf': '%', 'ms': 1300})),
    step('Now the other half: what moves markets. Before a release, everyone has a forecast, and prices already contain it. Only the gap between the number and the forecast is news.',
         box('ex', 30, 410, 170, 62, 'expected', 'blue', size=20), box('ac', 400, 410, 170, 62, 'actual', 'amber', size=20),
         arrow('ex', 'ac', 'surprise', 'red')),
    step('13 September 2022. US inflation fell, from 8.5% to 8.3%. It sounds like good news.',
         dict(sub='ac', text='8.3%'),
         note('gn', 300, 500, '8.5% → 8.3%: lower than last month', 'green', 19)),
    step('But about 8.1% was expected. And prices without food and energy, the core, rose 0.6% in the month when 0.3% was expected: double.',
         dict(sub='ex', text='about 8.1%'),
         chart('k', (20, 524, 270, 180), 'Core, month, %', [0.4, 2.6], [0, 0.85], [[0.3, '0.3'], [0.6, '0.6']], [[1, 'expected'], [2, 'actual']], pl=48),
         dict(bars='kb', chart='k', data=[[1, 0.3, '', 'blue'], [2, 0.6, '', 'red']], bw=56, ms=1000)),
    step('Shares had their worst day in over two years: the S&P 500 fell 4.3%. Inflation was down, and it was still bad news, because it was higher than people had paid for.',
         icon('dn', 'down', 330, 532, 0.9, 'red'),
         note('sp', 445, 650, 'S&P 500  −4.3%\nin one day', 'red', 22)),
])
BOARD = dict(name='basemonth', lesson='inflation-cpi-pce-data-releases', title='The month that drops out, and the surprise', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 06</span></div>\n  <h2>It actually happened', deck_after=8)
