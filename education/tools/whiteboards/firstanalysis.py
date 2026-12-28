from ._wb import *

# ── A blank is not a zero, and a signal cannot be paid for today (python-first-analysis) ──
# EUR/USD noon rates, 3 Jan 2005 to 31 Dec 2025: 5,478 rows, 217 blank. 20-day average rule: +40.6% a year unshifted, -1.8% shifted.
CFG = dict(w=600, h=730, intro='One file of exchange rates, two quiet mistakes, and what each of them does to the answer. Press play, or step through.', steps=[
    step('A file: the price of a euro in dollars at noon in New York, every weekday from 2005 to 2025. That is 5,478 rows.',
         icon('sc', 'scroll', 20, 14, 0.8, 'blue', 'eurusd.csv'),
         box('r', 130, 24, 200, 66, 'rows', 'blue', sub='5,478', size=20)),
    step('Look before you compute. 217 of the rows have no price: nearly all US holidays.',
         box('b', 360, 24, 210, 66, 'blank', 'amber', sub='217', size=20), arrow('r', 'b')),
    step('Take Christmas 2024. There is a price on the 24th and on the 26th, and nothing on the 25th.',
         chart('c', (20, 120, 560, 190), 'EUR/USD, December 2024', [0.5, 5.5], [-0.15, 1.35], [[1.04, '1.04'], [0, '0']], [[1, '23'], [2, '24'], [3, '25'], [4, '26'], [5, '27']], zero=True, pl=52, pr=16),
         series('s1', 'c', [[1, 1.0409], [2, 1.0388]], 'blue', ms=500), series('s2', 'c', [[4, 1.0423], [5, 1.0423]], 'blue', ms=500)),
    step('Fill the gap with a zero and the euro loses 100% on Christmas Day, then rises by infinity. The code still runs to the end. Leave the day out instead.',
         series('z', 'c', [[2, 1.0388], [3, 0], [4, 1.0423]], 'red', ms=1200)),
    step('Divide each price by the one before: that is a return. The typical size is 0.56% a day. Multiply by the square root of 252 trading days: 8.88% a year.',
         box('d', 40, 336, 220, 62, 'a normal day', 'blue', sub='0.56%', size=20),
         box('y', 350, 336, 220, 62, 'a year', 'green', sub='8.88%', size=20), arrow('d', 'y', '× √252')),
    step('Now a rule: hold euros above their 20-day average, bet against them below it. Multiply today\'s signal by today\'s return and it makes 40.6% a year.',
         chart('p', (20, 424, 560, 190), 'The same rule, % a year, no costs', [0.4, 2.6], [-17, 54], [[0, '0']], [[1, 'today\'s signal, today\'s return'], [2, 'yesterday\'s signal, today\'s return']], zero=True, pl=36, pr=16),
         dict(bars='b1', chart='p', data=[[1, 40.6, '+40.6', 'red']], bw=80, ms=1100)),
    step('But the signal uses today\'s price, and that price already contains today\'s move. The rule was paid for something it had already seen. This is lookahead.',
         icon('w', 'warn', 30, 634, 0.6, 'red'), note('la', 330, 668, 'lookahead: good news, no error message', 'red', 21)),
    step('Shift the signal by one day, so yesterday\'s knowledge earns today\'s return. The same rule now loses 1.8% a year. One word made the difference.',
         dict(bars='b2', chart='p', data=[[2, -1.8, '−1.8', 'green']], bw=80, ms=900),
         note('en', 330, 704, 'signal.shift(1)', 'green', 21)),
])
BOARD = dict(name='firstanalysis', lesson='python-first-analysis', title='A blank is not a zero, and the word that changes everything', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 07</span></div>\n  <h2>It actually happened', deck_after=7)
