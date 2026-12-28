from ._wb import *

# ── The dollar smile and March 2020 (risk-on-risk-off-dollar-smile) ──────────
# The smile is a sketch (as in the lesson). March 2020 moves are the lesson's: 9 to 20 March, gold 9 to 19 March;
# the Australian dollar 66 to 58 US cents is about -12%.
SM = [[x / 10, round(8 * ((x - 50) / 50) ** 2 - 3 - (1.2 if x > 50 else 0) * ((x - 50) / 50), 2)] for x in range(0, 101, 5)]
CFG = dict(w=600, h=740, intro='Why the dollar can rise when things go well and when they go badly. Press play, or step through.', steps=[
    step('On a calm day, money goes looking for a better return. Investors sell dollars and buy shares, company bonds and higher-interest currencies around the world. People call this risk-on.',
         icon('us', 'bank', 20, 14, 0.75, 'green', 'dollars', sym='$'),
         icon('wd', 'globe', 500, 14, 0.75, 'blue', 'the world'),
         icon('m1', 'cash', 110, 26, 0.5, 'green', sym='$'),
         move('m1', 420, 26, 1500)),
    step('Something else happens at the same time: the whole world borrows in dollars, because it is the main currency for loans and trade.',
         box('db', 200, 100, 200, 56, 'loans owed in $', 'amber', size=20)),
    step('Then a shock. Lenders pull back, and everyone who owes dollars needs them at once. The dollar rises because it is scarce, not because America is doing well.',
         icon('f', 'bolt', 270, 14, 0.7, 'red'),
         move('m1', 110, 26, 900),
         dict(pulse='db')),
    step('Draw the dollar against how the world is doing. On the left, global stress: the dollar is strong, because cash is needed.',
         chart('s', (20, 184, 560, 230), 'The dollar smile (a sketch)', [0, 10], [-5.5, 7.5], [[0, '0']], [[1.4, 'global stress'], [5, 'calm'], [8.4, 'US ahead']], zero=True, pl=36, pr=24),
         series('sa', 's', SM[:7], 'red', ms=900)),
    step('In the middle, calm: the world is growing and money leaves the US to look for return. The dollar drifts lower.',
         series('sb', 's', SM[6:14], 'amber', ms=900)),
    step('On the right, the US is growing faster than everyone else and paying higher interest. Money comes in, and the dollar is strong again. Strong at both ends: a smile.',
         series('sc', 's', SM[13:], 'green', ms=900)),
    step('March 2020 was the left side. From 9 to 20 March shares fell about 16%, the Australian dollar about 12% and even gold about 12% by 19 March. The dollar index rose about 8%.',
         chart('b', (20, 432, 560, 210), 'March 2020, % change (approx.)', [0.4, 4.6], [-22, 14], [[0, '0']], [], zero=True, pl=36, pr=16),
         dict(bars='bb', chart='b', data=[[1, 8, '+8', 'green'], [2, -16, '−16', 'red'], [3, -12, '−12', 'red'], [4, -12, '−12', 'red']], bw=54, ms=1200),
         cnote('n1', 'b', [1, -4], 'dollar', 'green'), cnote('n2', 'b', [2, 4], 'S&P 500', 'red'),
         cnote('n3', 'b', [3, 4], 'Aussie $', 'red'), cnote('n4', 'b', [4, 4], 'gold', 'red')),
    step('It ended when the Federal Reserve lent dollars to other central banks, who passed them on. Once dollars could be had, the rush stopped and the dollar index slipped back under 100 by the end of the month.',
         note('fx', 300, 664, 'Fed lends dollars abroad → the rush ends', 'green', 19)),
    step('But this is a description, not a rule. In April 2025 shares fell hard and the dollar fell with them. Use the smile to make sense of a day, not to predict one.',
         note('en', 300, 706, 'April 2025: stress, and the dollar fell', 'red', 20)),
])
BOARD = dict(name='dollarsmile', lesson='risk-on-risk-off-dollar-smile', title='The dollar smile, drawn step by step', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=7)
