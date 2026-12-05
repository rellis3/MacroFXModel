from ._wb import *

# ── Checking a macro research page: the four usual suspects ──────────────────
# (reading-macro-research). Every number is the lesson's: levels r 0.89, gold vs time
# 0.86, yearly changes 0.16 from 20 points (noise band ±0.44, the exact 5% cut-off);
# five daily SOFR-IORB readings 5, 8, 13, 12, 9 bp averaging 9.4; premium 4.05x with
# model -17% and gold -21% -> 4.05*0.79/0.83 = 3.85x. The two level paths are drawn
# shapes (two series that both drift up), not the page's data.
R = (10, 160, 580, 365)
PAGE = (15, 14)
A = [[1, 1.0], [3, 1.3], [5, 1.5], [7, 2.0], [9, 2.2], [11, 2.9], [13, 3.3], [15, 4.0], [17, 4.6], [19, 5.4], [20, 5.9]]
B = [[1, 1.2], [3, 1.4], [5, 1.9], [7, 2.1], [9, 2.7], [11, 3.0], [13, 3.6], [15, 4.1], [17, 4.9], [19, 5.3], [20, 5.6]]
T = [[1, 0.9], [20, 5.6]]
CRIT20 = 0.44
DAYS = [5, 8, 13, 12, 9]
NEW = round(4.05 * 0.79 / 0.83, 2)   # 3.85
assert abs(sum(DAYS) / 5 - 9.4) < 1e-9 and NEW == 3.85

C1 = ['c1', 'sa', 'sb', 'la', 'lb', 'r89', 'st', 'lt', 'r86']
C2 = ['c2', 'band', 'zero', 'd16', 'd89', 'bl']
C3 = ['c3', 'bars', 'avg', 'cal']

RR = dict(w=600, h=540, intro='A research page with three strong-looking numbers, checked one suspect at a time: a trending correlation, too few points, the calendar, and a premium that is really the model\'s leftovers.', steps=[
    step('A research page arrives with three strong-looking numbers: gold tracks a debt model at 0.89, funding is "Scarce", and gold trades at 4.05 times the model.',
         box('page', *PAGE, 190, 110, 'Research page', 'blue', sub='three numbers'),
         chip('k1', 330, 22, 'r = 0.89', 'amber'),
         chip('k2', 330, 66, 'funding: Scarce', 'amber'),
         chip('k3', 330, 110, 'gold = 4.05× model', 'amber')),
    step('Two questions for each number: compared with what? And how many independent points? Start with the correlation.',
         note('q', 505, 60, 'compared with what?\nhow many points?', 'green', 17),
         dict(pulse='k1')),
    step('Both series drift upward over twenty years, so their levels move together. The page reads that as a correlation of 0.89.',
         chart('c1', R, 'Two series, yearly levels (shape sketch)', [1, 20], [0.5, 6.2], [[1, '1'], [3, '3'], [5, '5']], [[1, 'yr 1'], [10, 'yr 10'], [20, 'yr 20']], pl=48, pr=28),
         series('sa', 'c1', A, 'amber', ms=1200),
         series('sb', 'c1', B, 'blue', ms=1200),
         cnote('r89', 'c1', [6, 5.2], 'levels: r = 0.89', 'amber', 19)),
    step('The boring rival: a plain straight line of years. Gold against time alone scores 0.86. The debt model adds just 0.03 over the passage of time.',
         series('st', 'c1', T, None, dash=True),
         cnote('r86', 'c1', [6, 4.4], 'gold vs time: r = 0.86', 'red', 19)),
    step('The fair test is the changes: in years when debt grew faster, did gold grow faster? On twenty yearly changes the correlation is 0.16.',
         *[dict(hide=i) for i in C1],
         chart('c2', R, 'Correlation of yearly changes, 20 points', [-1, 1], [0, 1], [], [[-1, '−1'], [-0.44, '−0.44'], [0, '0'], [0.44, '+0.44'], [1, '+1']], pl=30, pr=30),
         series('zero', 'c2', [[0, 0.1], [0, 0.84]], None, dash=True),
         dot('d16', 'c2', [0.16, 0.5], 'changes: 0.16', 'amber', dx=12, dy=0, anchor='start')),
    step('Twenty points produce correlations up to about plus or minus 0.44 by pure chance. 0.16 sits well inside that band: noise. The 0.89 was the shared drift.',
         dict(gap='band', chart='c2', top=[[-CRIT20, 0.85], [CRIT20, 0.85]], bot=[[-CRIT20, 0.15], [CRIT20, 0.15]], tone='red', op=0.18),
         cnote('bl', 'c2', [0, 0.92], 'what chance gives from 20 points', 'red', 17),
         dict(cross='k1')),
    step('Next, the Scarce badge. It averaged five days of SOFR over IORB: 5, 8, 13, 12 and 9 basis points, an average of 9.4.',
         *[dict(hide=i) for i in C2],
         dict(pulse='k2'),
         chart('c3', R, 'SOFR minus IORB, bp, the five days', [0.4, 5.6], [0, 18], [[0, '0'], [5, '5'], [10, '10'], [15, '15']], [[1, 'd1'], [2, 'd2'], [3, 'd3'], [4, 'd4'], [5, 'd5']], pl=44, pr=28),
         dict(bars='bars', chart='c3', data=[[i + 1, v, str(v), 'amber'] for i, v in enumerate(DAYS)], bw=46),
         series('avg', 'c3', [[0.6, 9.4], [5.4, 9.4]], 'blue', dash=True)),
    step('But those five days spanned the Thanksgiving holiday and the month-end turn, and month-ends lift this spread every time. The fair baseline is the same window around earlier month-ends.',
         cnote('cal', 'c3', [3, 16.6], 'holiday + month-end: compare with other month-ends', 'green', 17),
         dict(cross='k2')),
    step('Last, the premium: gold divided by the model. It holds everything the model can\'t explain, so the model\'s mistakes live in it too.',
         *[dict(hide=i) for i in C3],
         dict(pulse='k3'),
         box('prem', 150, 200, 300, 100, 'premium = gold ÷ model', 'amber', sub='4.05×', size=24)),
    step('The model fell 17% and gold fell 21%. The premium moves from 4.05 to about 3.85: 4.05 times 0.79 over 0.83. Both fell about a fifth, so gold did roughly what the model said.',
         dict(count='prem', **{'from': 4.05}, to=NEW, dp=2, suf='×'),
         note('pm', 300, 350, 'model −17%   gold −21%', 'blue', 20),
         note('pr', 300, 400, 'the label "debt premium" is a hypothesis', 'red', 19)),
    step('So the routine: name the boring rival, count the real points, check the calendar, and ask what the residual holds. Then turn the idea into a dated prediction the market can grade.',
         dict(hide='pm'), dict(hide='pr'),
         note('fin', 300, 450, 'a dated prediction beats a state badge', 'green', 21)),
])


BOARD = dict(name='readresearch', lesson='reading-macro-research',
             title='Checking a research page, one suspect at a time', cfg=RR,
             before='  <div class="tl-section-mark"><span>Section 06</span></div>\n  <h2>It actually happened: the nonsense',
             deck_after=7)
